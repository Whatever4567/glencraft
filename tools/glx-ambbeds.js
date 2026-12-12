/* GLX-AMBBED (v1.2.260): place ambience beds, made in code (no recordings, no files): wind in the leaves under trees, sea waves on the shore,
   a babbling stream or river near flowing water, and a low room tone in caves. Each bed fades in and out with what is around you (a cheap
   scan of nearby blocks twice a second), is softened (low-passed) indoors and under cover, and steps back in heavy rain. Plays through the
   game SFX volume, so the GLX-UKS room reverb applies to it too. It also finishes the weather mix: while the GLX-WAMB weather ambience is
   running, the older snow hush (GLX-C201), desert storm wind (GLX-C243) and UK soundscape wind (GLX-UKS) are turned down under it instead of
   playing on top (they are not deleted, and come back in full with any off switch).
   One shared context (the game's), about 20 nodes, two small stereo noise buffers (about 1.4 MB), everything asleep when hidden, paused, on menus or
   with the SFX volume at 0. Off: window.__noAmbBeds = 1 before load, ?noambbeds, or localStorage.noAmbBeds = '1'.
   Test helpers: window.__ambBeds.status(), .force({leaves, sea, stream, cave, out, rain}), .disable(). */
(function ambBeds(WIN) {
  'use strict';
  const VER = '1.2.260';
  let lsOff = false; try { lsOff = !!(WIN.localStorage && WIN.localStorage.getItem('noAmbBeds') === '1'); } catch (_) {}
  const qs = (typeof location !== 'undefined' && location.search) || '';
  const OFF = !!(WIN.__noAmbBeds || /[?&]noambbeds\b/i.test(qs) || lsOff);
  const U = WIN.__ambBeds = {ver: VER, on: 0, off: OFF ? 1 : 0, err: null, why: 'init', S: null, lv: {}, scans: 0, scanMs: 0, awake: 0, ducks: 0};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 300); };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // pink noise loop (stereo-decorrelated pair from one buffer) and a white loop, both seamless; 22.05 kHz
  function mkNoise(ctx, secs, pink, seed) { const sr = 22050, N = Math.round(sr * secs), F = Math.round(sr * 0.25), b = ctx.createBuffer(2, N, sr);   // two independent channels: a wide, natural stereo image
    for (let c = 0; c < 2; c++) { const R = rng(seed + c * 7919), O = new Float32Array(N + F); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < N + F; i++) { const w = R() * 2 - 1; if (!pink) { O[i] = w * 0.25; continue; } b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; O[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.05; b6 = w * 0.115926; }
      const d = b.getChannelData(c); for (let i = 0; i < N; i++) d[i] = O[i]; for (let i = 0; i < F; i++) { const k = i / F; d[i] = d[i] * Math.sqrt(k) + O[N + i] * Math.sqrt(1 - k); } }
    return b; }
  // levels relative to the SFX master; calibrated against the GLX-WAMB rain (qa/overnight-glencraft)
  const LV = {leaves: 0.09, sea: 0.28, foam: 0.1, stream: 0.11, gurgle: 0.16, cave: 0.13, caveAir: 0.05};
  U.LV = LV;
  /* ---------------- the engine (also runs on an OfflineAudioContext for previews) ---------------- */
  function Engine(ctx, dest, opt) {
    opt = opt || {}; const R = rng((opt.seed || 3) * 2654435761 >>> 0);
    const E = {ctx, awake: false, lv: {}, wave: 0, nextW: 0, wv: [], gT: 0.5, g: 0.5, nextG: 0, nextB: 0};
    const out = ctx.createGain(); out.gain.value = 1; const occ = ctx.createBiquadFilter(); occ.type = 'lowpass'; occ.frequency.value = 16000; occ.Q.value = 0.5; occ.connect(out); out.connect(dest); E.out = out; E.occ = occ;
    let B = null; const bufs = () => B || (B = {pink: mkNoise(ctx, 5.3, true, 17), white: mkNoise(ctx, 3.1, false, 29)});
    const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const gn = v => { const g = ctx.createGain(); g.gain.value = v || 0; return g; };
    const pan = (v, dst) => { if (!ctx.createStereoPanner) return dst; const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(dst); return p; };
    const tgt = (p, v, t, tc) => { try { p.setTargetAtTime(v, t, tc); } catch (_) { p.value = v; } };
    let L = null;
    E.wake = () => { if (L) return L; const b = bufs(); const src = (k, rate, off) => { const s = ctx.createBufferSource(); s.buffer = b[k]; s.loop = true; s.playbackRate.value = rate; s.start(ctx.currentTime, off); return s; };
      const sP1 = src('pink', 1, 0), sP2 = src('pink', 0.83, 2.1), sW = src('white', 1, 0.7);
      // leaves: bright rustle from the white loop, two bands, swaying with the gusts
      const lvBP = filt('bandpass', 2400, 0.5), lvHS = filt('highpass', 900, 0.5), gLv = gn(); sW.connect(lvHS); lvHS.connect(lvBP); lvBP.connect(gLv); gLv.connect(pan(-0.2, occ));
      // sea: low swell through a sweeping low-pass, a bright foam wash behind each wave
      const seaLP = filt('lowpass', 500, 0.7), gSea = gn(), foHP = filt('highpass', 1800, 0.5), gFoam = gn(); sP1.connect(seaLP); seaLP.connect(gSea); gSea.connect(pan(0.25, occ)); sW.connect(foHP); foHP.connect(gFoam); gFoam.connect(pan(0.3, occ));
      // stream: a soft hiss bed plus two resonant 'gurgle' bands whose pitch hops every 60-220 ms (running water over stones)
      const stBP = filt('bandpass', 1500, 0.5), gSt = gn(), gu1 = filt('bandpass', 900, 5), gu2 = filt('bandpass', 1600, 6), gG1 = gn(), gG2 = gn(); sP2.connect(stBP); stBP.connect(gSt); gSt.connect(occ);
      sP2.connect(gu1); gu1.connect(gG1); gG1.connect(pan(-0.35, occ)); sW.connect(gu2); gu2.connect(gG2); gG2.connect(pan(0.35, occ));
      // cave: a low room tone (felt more than heard) and a faint moving air band
      const cvLP = filt('lowpass', 140, 0.7), gCv = gn(), caBP = filt('bandpass', 420, 1.2), gCa = gn(); sP2.connect(cvLP); cvLP.connect(gCv); gCv.connect(out); sP1.connect(caBP); caBP.connect(gCa); gCa.connect(out);
      L = {src: [sP1, sP2, sW], gLv, lvBP, seaLP, gSea, gFoam, gSt, gu1, gu2, gG1, gG2, gCv, gCa, caBP}; E.awake = true; return L; };
    E.sleep = () => { if (!L) return; for (const s of L.src) { try { s.stop(); s.disconnect(); } catch (_) {} } L = null; E.awake = false; };
    // S = {leaves 0-1, sea 0-1, stream 0-1, cave 0-1, out 0-1 (outdoors), shel 0-1 (cover overhead), rain 0-1, gust 0-1 (optional)}
    E.update = (S, t, dt) => { if (!L) E.wake(); E.S = S;
      if (typeof S.gust === 'number') E.g = S.gust; else { if (t >= E.nextG) { E.gT = 0.15 + 0.85 * R(); E.nextG = t + 1.5 + R() * 4; } E.g += (E.gT - E.g) * Math.min(1, dt / (E.gT > E.g ? 1 : 2.4)); }
      const g = clamp(E.g, 0, 1), out = clamp(S.out == null ? 1 : S.out, 0, 1), shel = clamp(S.shel || 0, 0, 1), rain = clamp(S.rain || 0, 0, 1), cave = clamp(S.cave || 0, 0, 1);
      const rk = 1 - 0.55 * rain, openK = out * (1 - cave);
      tgt(E.occ.frequency, 16000 * Math.pow(900 / 16000, clamp(Math.max(shel * 0.7, 1 - out), 0, 1)), t, 0.5);   // indoors / under cover: muffled
      const lv = LV.leaves * clamp(S.leaves || 0, 0, 1) * openK * rk * (0.25 + 0.75 * g * g) * (0.9 + 0.1 * Math.sin(t * 7.3 + Math.sin(t * 2.1) * 3));
      tgt(L.gLv.gain, lv, t, 0.25); tgt(L.lvBP.frequency, 1700 + 1700 * g, t, 0.4);
      // waves: each arrives over 2-3.5 s, breaks, then washes back for 3-5 s; a new one every 6-11 s (sometimes a pair)
      const sea = clamp(S.sea || 0, 0, 1) * Math.max(openK, 0.35 * (1 - cave));
      if (sea > 0.01 && t >= E.nextW) { const pair = R() < 0.25; E.wv.push({t0: t, up: 2 + R() * 1.5, dn: 3 + R() * 2, a: 0.6 + 0.4 * R()}); if (pair) E.wv.push({t0: t + 1.6 + R(), up: 1.5 + R(), dn: 2.5 + R() * 1.5, a: 0.4 + 0.3 * R()}); E.nextW = t + 6 + R() * 5; }
      let w = 0, f = 0; E.wv = E.wv.filter(v => t < v.t0 + v.up + v.dn * 3); for (const v of E.wv) { const u = t - v.t0; if (u < 0) continue; const k = u < v.up ? Math.pow(u / v.up, 2) : Math.exp(-(u - v.up) / v.dn); w += v.a * k; f += v.a * (u < v.up ? 0 : Math.exp(-(u - v.up) / (v.dn * 0.6))); }
      w = Math.min(1.2, w); f = Math.min(1, f);
      tgt(L.gSea.gain, LV.sea * sea * (0.18 + 0.82 * w), t, 0.25); tgt(L.seaLP.frequency, 320 + 1500 * w, t, 0.3); tgt(L.gFoam.gain, LV.foam * sea * f, t, 0.2);
      // stream: the gurgle bands hop to new pitches at random (not a rhythm), the hiss stays steady
      const st = clamp(S.stream || 0, 0, 1) * Math.max(openK, 0.4 * (1 - cave)) * (1 - 0.3 * rain);
      tgt(L.gSt.gain, LV.stream * st, t, 0.4);
      if (st > 0.01) { for (let k = 0; k < 3 && E.nextB < t + 0.12; k++) { const tb = Math.max(t, E.nextB); L.gu1.frequency.setTargetAtTime(500 + Math.pow(R(), 1.3) * 1300, tb, 0.025); L.gu2.frequency.setTargetAtTime(1100 + Math.pow(R(), 1.2) * 1900, tb + 0.03, 0.02);
          L.gG1.gain.setTargetAtTime(LV.gurgle * st * (0.25 + 0.75 * R()), tb, 0.03); L.gG2.gain.setTargetAtTime(LV.gurgle * 0.7 * st * (0.2 + 0.8 * R()), tb + 0.03, 0.03); E.nextB = tb + 0.06 + R() * 0.16; } }
      else { tgt(L.gG1.gain, 0, t, 0.3); tgt(L.gG2.gain, 0, t, 0.3); E.nextB = t; }
      tgt(L.gCv.gain, LV.cave * cave, t, 1); tgt(L.gCa.gain, LV.caveAir * cave * (0.5 + 0.5 * g), t, 0.8); tgt(L.caBP.frequency, 300 + 260 * g, t, 1);
      E.lv = {leaves: +lv.toFixed(3), sea: +(LV.sea * sea).toFixed(3), wave: +w.toFixed(2), stream: +(LV.stream * st).toFixed(3), cave: +(LV.cave * cave).toFixed(3), occ: Math.round(E.occ.frequency.value)};
      E.silent = !(lv > 0.001 || sea > 0.01 || st > 0.01 || cave > 0.01); };
    return E;
  }
  U.Engine = Engine;
  if (OFF) return;

  /* ---------------- runtime ---------------- */
  const GET = {}; const g = k => { try { return (GET[k] || (GET[k] = Function('return typeof ' + k + " !== 'undefined' ? " + k + ' : undefined;')))(); } catch (_) { return undefined; } };
  const scrOn = id => { try { const el = document.getElementById(id); return !!(el && el.classList.contains('on')); } catch (_) { return false; } };
  function gate() { if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return 'hidden'; if (!g('started')) return 'menu'; if (g('paused')) return 'paused'; if (g('dead')) return 'dead';
    if (scrOn('scr-pick') || scrOn('scr-title')) return 'menu'; const SET = g('SET'); if (!SET || !(Number(SET.sfx) > 0)) return 'sfx0'; try { if (WIN.__vac && WIN.__vac()) return 'space'; } catch (_) {} const D = g('DIM'); if (D && D.cur) return 'dim'; return ''; }
  // finishing the weather mix: older weather layers step back under GLX-WAMB while it runs (read by three one-line guards in the old code)
  const DUCK = {hush: 0.3, sand: 0.35, uks: 0.45};
  WIN.__ambDuckK = k => { try { if (U.off || WIN.__noAmbBeds || WIN.__noAmbDuck || !(WIN.__weatherAmb && WIN.__weatherAmb.oldQuiet)) return 1; U.ducks++; return DUCK[k] != null ? DUCK[k] : 1; } catch (_) { return 1; } };
  // what is around you: a coarse scan of nearby blocks (about 700 reads, twice a second)
  let LEAF = null, scanT = 0, SC = {leaves: 0, sea: 0, stream: 0};
  function scan() { const t0 = performance.now(); try { const T = g('T'), P = g('P'), getB = g('getB'), SEA = g('SEA'); if (!T || !P || typeof getB !== 'function') return;
      if (!LEAF) { LEAF = new Set(); for (const k in T) if (/LEAVES|LEAF/.test(k)) LEAF.add(T[k]); }
      const px = Math.floor(P.x), py = Math.floor(P.y), pz = Math.floor(P.z), WA = T.WATER; let lf = 0, sea = 0, st = 0;
      for (let dx = -12; dx <= 12; dx += 3) for (let dz = -12; dz <= 12; dz += 3) { const d = Math.hypot(dx, dz), wd = 1 / (1 + d / 6);
        for (let dy = -6; dy <= 9; dy += 3) { const y = py + dy, b = getB(px + dx, y, pz + dz); if (!b) continue;
          if (LEAF.has(b) && dy >= 0 && d < 10) lf += wd;
          else if (b === WA) { if (y <= SEA) sea += wd; else st += wd; } } }
      SC = {leaves: clamp(lf / 6, 0, 1), sea: clamp(sea / 14, 0, 1), stream: clamp(st / 5, 0, 1)};
    } catch (e) { ERR('scan', e); } U.scans++; U.scanMs = Math.max(U.scanMs * 0.9, performance.now() - t0); }
  function sense() { const S = Object.assign({}, SC); const K = WIN.__uks, A = WIN.__weatherAmb && WIN.__weatherAmb.S;
    S.out = K && typeof K.out === 'number' ? K.out : 1; S.cave = K && K.cave ? 1 : clamp(+g('caveK') || 0, 0, 1);
    if (A) { S.shel = A.shel || 0; S.rain = A.type === 'rain' ? A.inten : A.type === 'snow' || A.type === 'sand' ? 0.6 * A.inten : 0; } else { S.shel = clamp(+g('rainCover') || 0, 0, 1); S.rain = 0; }
    try { const E2 = WIN.__weatherAmb && WIN.__weatherAmb.E; if (E2 && typeof E2.g === 'number') S.gust = E2.g; } catch (_) {}
    if (U.forced) Object.assign(S, U.forced); return S; }
  let E = null, eAC = null, idle = 0, last = 0;
  function tick() { try { const now = performance.now() / 1000, dt = last ? Math.min(0.5, now - last) : 0.1; last = now;
      const why = gate(); U.why = why; const AC = g('AC'), master = g('master'); if (!AC || !master || AC.state !== 'running') return;
      if (!E || eAC !== AC) { E = Engine(AC, master, {seed: (Date.now() & 0xffff) + 3}); eAC = AC; U.E = E; }
      if (why) { E.out.gain.setTargetAtTime(0, AC.currentTime, 0.15); if (E.awake && (idle += dt) > 1.5) { E.sleep(); U.awake = 0; } return; }
      if ((scanT -= dt) <= 0) { scanT = 0.5; scan(); }
      const S = sense(); U.S = S;
      if (!E.awake && S.leaves + S.sea + S.stream + S.cave < 0.02) { U.awake = 0; return; }
      E.out.gain.setTargetAtTime(1, AC.currentTime, 0.5); E.update(S, AC.currentTime + 0.02, dt); U.lv = E.lv; U.awake = 1;
      if (E.silent) { if ((idle += dt) > 8) { E.sleep(); U.awake = 0; } } else idle = 0;
    } catch (e) { ERR('tick', e); } }
  U.force = o => { U.forced = o ? Object.assign({}, U.forced || {}, o) : null; return U.forced; };
  U.status = () => ({ver: VER, on: U.on, off: U.off, why: U.why, awake: U.awake, S: U.S, lv: U.lv, scans: U.scans, scanMs: +U.scanMs.toFixed(3), ducks: U.ducks, err: U.err});
  U.disable = () => { try { clearInterval(U.iv); } catch (_) {} try { if (E) { E.out.gain.setTargetAtTime(0, E.ctx.currentTime, 0.1); setTimeout(() => { try { E.sleep(); } catch (_) {} }, 400); } } catch (_) {} WIN.__noAmbBeds = 1; U.on = 0; };
  U.tick = tick; U.on = 1; U.iv = setInterval(tick, 100);
  try { document.addEventListener('visibilitychange', tick); } catch (_) {}
})(typeof window !== 'undefined' ? window : this);
