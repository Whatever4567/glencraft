/* GLX-WAMB (v1.2.239, round 2 in v1.2.251): weather ambience, made in code (no recordings, no audio files).
   Round 2: rain is a smooth dense wash with no pitched plinks (the pitched bubble drops and low thuds are gone from the textures);
   drips (after rain, under eaves, in mist) are soft unpitched taps, sparse and never rhythmic, about 14 dB quieter, and the old
   pitched-sine rain drip of GLX-C241 is held back while this runs; thunderstorms have their own voice: wind-driven rain sheets that
   surge and pan with the wind, a strong roaring and howling wind, a constant far rumble bed, and thunder composed fresh for every
   strike (near: tearing crackle, sharp boom, long rolling rumble with irregular swells; far: soft very low roll, no crack).
   Layers: rain (light / heavy / storm) built from dense granular drop textures (ticks on ground and leaves,
   bubble plinks in puddles, heavier thuds) over a soft noise wash; sheltered rain (under a roof) is low-passed and
   gets a resonant roof-drumming layer; wind with slow gust envelopes; Highland wind (cold whistle / howl band that
   rises with each gust) on high ground and in snow; snow hush; sandstorm (gritty sand hiss + roaring wind); thunder
   rendered from a physical model (N-wave pulses from a winding lightning channel, so near strikes crack then roll and
   far ones only rumble), with a delay that grows with distance; drips after the rain that fade with window.__rainWet;
   clear-weather insects (night crickets and a tree-cricket trill, the odd grasshopper by day) and the existing day
   birds kept to clear weather.
   Driven by GLX-RAIN1500 when present: window.__weatherState {type 'clear'|'rain'|'storm'|'snow'|'sandstorm'|'mist', intensity 0-1,
   wind 0-1, windDir (radians, pans the gust band), sheltered, snow} (read every 100 ms, eased), the 'glencraft-lightning' event
   {distance in blocks, intensity} (thunder distance / 340 s after the flash; near < 80 cracks then rumbles, far rolls low) and
   window.__rainWet; mist gets a soft damp bed (quiet wind and hiss, the odd drip, insects and birds muted). Without it (or with
   window.__noRain1500) the game's own weather / snow / desert / rainCover / caveK state drives everything.
   One AudioContext (the game's), through the game master gain (the SFX volume), a handful of nodes, noise textures
   generated once and reused, everything stopped while the tab is hidden, paused, on menus, on the Choose a game
   screen, in GlenTheftAuto or with the SFX volume at 0. The older rain bus is held at 0 while this runs (not deleted),
   and its recorded thunder is replaced by the synthesised one; rain never ducks for thunder.
   Off: window.__noWeatherAmb = 1 before load, ?noweatheramb, or localStorage.noWeatherAmb = '1'.
   Test helpers: window.__weatherAmb.force({type, intensity, wind, sheltered, wet, night}), .thunder(distance), .status(). */
(function weatherAmb(WIN) {
  'use strict';
  const VER = '1.2.251';
  let lsOff = false;
  try { lsOff = !!(WIN.localStorage && WIN.localStorage.getItem('noWeatherAmb') === '1'); } catch (_) {}
  const qs = (typeof location !== 'undefined' && location.search) || '';
  const OFF = !!(WIN.__noWeatherAmb || /[?&]noweatheramb\b/i.test(qs) || lsOff);
  const U = WIN.__weatherAmb = {ver: VER, on: 0, off: OFF ? 1 : 0, err: null, src: 'none', active: 0, awake: 0, gen: [], thunders: 0, swallowed: 0,
    lightningEv: 0, drips: 0, chirps: 0, buzz: 0, birds: 0, birdSkip: 0, ducked: 0, forced: null, S: null, lv: {}};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 300); };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  /* ---------------- seeded generators (pure JS, run once, small buffers) ---------------- */
  function rng(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function soft(chs, lim) { for (const c of chs) for (let i = 0; i < c.length; i++) c[i] = lim * Math.tanh(c[i] / lim); return chs; }
  function norm(chs, rms) { let s = 0, n = 0; for (const c of chs) { for (let i = 0; i < c.length; i++) s += c[i] * c[i]; n += c.length; } const k = rms / Math.sqrt(s / n + 1e-12); for (const c of chs) for (let i = 0; i < c.length; i++) c[i] *= k; return chs; }
  // a 2-pole resonator rung by an excitation, added into out (wrapping, so loops are seamless)
  function ring(out, gl, gr, outR, t0, f, q, sr, ex, exLen, amp, maxLen) {
    const N = out.length, w = 2 * Math.PI * f / sr, r = Math.exp(-Math.PI * (f / q) / sr), c1 = 2 * r * Math.cos(w), c2 = -r * r, g = (1 - r) * 2 * amp;
    const len = Math.min(maxLen, exLen + Math.ceil(6.9 / (1 - r + 1e-9)));
    let y1 = 0, y2 = 0;
    for (let i = 0; i < len; i++) { const x = i < exLen ? ex[i] : 0, y = x + c1 * y1 + c2 * y2; y2 = y1; y1 = y; const v = y * g, j = (t0 + i) % N; out[j] += v * gl; if (outR) outR[j] += v * gr; }
  }
  const EX = new Float32Array(256);
  function excite(R, n, tau) { for (let i = 0; i < n; i++) EX[i] = (R() * 2 - 1) * Math.exp(-i / tau); return n; }
  // rain drop texture: P = {rate, amp, pow, plink, thud, bed}
  function* genDrops(sr, secs, P, seed) {
    const R = rng(seed), N = Math.round(sr * secs), L = new Float32Array(N), Rt = new Float32Array(N), n = Math.round(P.rate * secs);
    for (let k = 0; k < n; k++) { if ((k & 127) === 127) yield;
      const t0 = (R() * N) | 0, a = P.amp * (P.floor ? P.floor + (1 - P.floor) * Math.pow(R() + 1e-3, P.pow) : Math.pow(R() + 1e-3, P.pow)), pan = R() * 2 - 1, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4), u = R();
      if (u < P.plink) { // drop into a puddle: Minnaert bubble, a decaying sine that glides up
        const f0 = 900 + R() * 2600, tau = (0.002 + R() * 0.007) * sr, len = Math.min(1400, Math.ceil(tau * 5)), rise = 0.5 + R() * 1.6; let ph = 0;
        for (let i = 0; i < len; i++) { ph += 2 * Math.PI * f0 * (1 + rise * i / len) / sr; const v = Math.sin(ph) * Math.exp(-i / tau) * Math.min(1, i / 3) * a * 0.55, j = (t0 + i) % N; L[j] += v * gl; Rt[j] += v * gr; }
        const m = excite(R, 12, 2); ring(L, gl, gr, Rt, t0, 4000 + R() * 3000, 1.2, sr, EX, m, a * 0.4, 200);
      } else if (u < P.plink + P.thud) { // a heavy drop on leaves or soft ground
        const m = excite(R, 40, 6 + R() * 10); ring(L, gl, gr, Rt, t0, 260 + R() * 700, P.soft ? 0.7 + R() * 0.5 : 2 + R() * 3, sr, EX, m, a * (P.soft ? 0.8 : 1.1), 900);
        const m2 = excite(R, 16, 2); ring(L, gl, gr, Rt, t0, 1800 + R() * 2500, 1.5, sr, EX, m2, a * 0.5, 240);
      } else { // a tick on stone, grass and leaves
        const m = excite(R, 8 + ((R() * 40) | 0), 0.6 + R() * 3); ring(L, gl, gr, Rt, t0, 1100 + Math.pow(R(), 0.8) * 6500, P.soft ? 0.6 + R() * 0.7 : 1 + R() * 2.5, sr, EX, m, a, 600);
      }
    }
    if (P.bed) { // the far wash of countless drops: white noise, high-passed ~350 Hz, gently low-passed ~8 kHz
      let h1 = 0, x1 = 0, l1 = 0, h2 = 0, x2 = 0, l2 = 0; const ah = Math.exp(-2 * Math.PI * 350 / sr), al = 1 - Math.exp(-2 * Math.PI * 8000 / sr);
      const tmpL = new Float32Array(N), tmpR = new Float32Array(N);
      yield; for (let pass = 0; pass < 2; pass++) for (let i = 0; i < N; i++) { const wl = R() * 2 - 1, wr = R() * 2 - 1;
        h1 = ah * (h1 + wl - x1); x1 = wl; l1 += al * (h1 - l1); h2 = ah * (h2 + wr - x2); x2 = wr; l2 += al * (h2 - l2); if (pass) { tmpL[i] = l1; tmpR[i] = l2; } }
      yield; norm([tmpL, tmpR], 1); let sd = 0; for (let i = 0; i < N; i++) sd += L[i] * L[i]; sd = Math.sqrt(sd / N); const k = P.bed * sd;
      for (let i = 0; i < N; i++) { L[i] += tmpL[i] * k; Rt[i] += tmpR[i] * k; }
    }
    norm([L, Rt], 0.12); return {sr, ch: norm(soft([L, Rt], 0.6), 0.12)};
  }
  // roof drumming: resonant thuds of drops on slates / boards, muffled ticks and a low rumble, mono
  function* genRoof(sr, secs, seed) {
    const R = rng(seed), N = Math.round(sr * secs), O = new Float32Array(N);
    for (let k = 0, n = Math.round(170 * secs); k < n; k++) { if ((k & 127) === 127) yield; const a = 0.25 + 0.75 * Math.pow(R() + 1e-3, 1.8); const m = excite(R, 24, 3 + R() * 6); ring(O, 1, 0, null, (R() * N) | 0, 170 + R() * 520, 0.9 + R() * 1.1, sr, EX, m, a, 1200); }   // round 2: low Q, so it patters instead of ringing a tone
    for (let k = 0, n = Math.round(420 * secs); k < n; k++) { if ((k & 127) === 127) yield; const a = 0.35 * Math.pow(R() + 1e-3, 2.2); const m = excite(R, 10, 1.5); ring(O, 1, 0, null, (R() * N) | 0, 700 + R() * 1800, 1.2, sr, EX, m, a, 500); }
    yield; let b = 0; const rum = new Float32Array(N); for (let p = 0; p < 2; p++) for (let i = 0; i < N; i++) { b = (b + (R() * 2 - 1) * 0.02) * 0.995; if (p) rum[i] = b; }
    yield; norm([rum], 1); let sd = 0; for (let i = 0; i < N; i++) sd += O[i] * O[i]; sd = Math.sqrt(sd / N); for (let i = 0; i < N; i++) O[i] += rum[i] * sd * 0.5;
    norm([O], 0.12); return {sr, ch: norm(soft([O], 0.6), 0.12)};
  }
  // blown sand: dense tiny grain impacts, high band, with a flutter, stereo
  function* genGrit(sr, secs, seed) {
    const R = rng(seed), N = Math.round(sr * secs), L = new Float32Array(N), Rt = new Float32Array(N);
    for (let k = 0, n = Math.round(4200 * secs); k < n; k++) { if ((k & 127) === 127) yield; const a = Math.pow(R() + 1e-3, 2.6), pan = R() * 2 - 1, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4), m = excite(R, 3, 0.7);
      ring(L, gl, gr, Rt, (R() * N) | 0, 2800 + R() * 8500, 0.8 + R() * 1.6, sr, EX, m, a, 120); }
    const ph = [R() * 6, R() * 6, R() * 6]; let h = 0, x1 = 0; const ah = Math.exp(-2 * Math.PI * 2500 / sr);
    yield; for (let i = 0; i < N; i++) { const t = i / sr, fl = 0.55 + 0.25 * Math.sin(2 * Math.PI * 3.1 * t + ph[0]) * Math.sin(2 * Math.PI * 0.7 * t + ph[1]) + 0.2 * Math.sin(2 * Math.PI * 7.3 * t + ph[2]), w = R() * 2 - 1;
      h = ah * (h + w - x1); x1 = w; const v = h * fl * 0.05; L[i] += v; Rt[i] += v * (0.7 + 0.3 * R()); }
    norm([L, Rt], 0.12); return {sr, ch: norm(soft([L, Rt], 0.55), 0.12)};
  }
  // pink noise (Paul Kellet), seamless loop, mono
  function* genPink(sr, secs, seed) {
    const R = rng(seed), N = Math.round(sr * secs), F = Math.round(sr * 0.3), O = new Float32Array(N + F); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < N + F; i++) { const w = R() * 2 - 1; b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; O[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926; }
    const out = O.slice(0, N); for (let i = 0; i < F; i++) { const k = i / F; out[i] = out[i] * Math.sqrt(k) + O[N + i] * Math.sqrt(1 - k); }
    return {sr, ch: norm([out], 0.15)};
  }

  // low rolling rumble for composed thunder and the storm bed: brown + low-passed noise (50-300 Hz), slowly and irregularly modulated; a seamless loop, 4 kHz, mono
  function* genRoll(sr, secs, seed) {
    const R = rng(seed), N = Math.round(sr * secs), F = Math.round(sr * 1.2), M = N + F, O = new Float32Array(M), W = new Float32Array(M);
    let br = 0, l1 = 0, l2 = 0, h = 0, hx = 0; const al = 1 - Math.exp(-2 * Math.PI * 190 / sr), ah = Math.exp(-2 * Math.PI * 38 / sr);
    for (let i = 0; i < M; i++) { if ((i & 8191) === 8191) yield; const w = R() * 2 - 1; br = br * 0.996 + w * 0.05; l1 += al * (w - l1); l2 += al * (l1 - l2); const v = br * 3.2 + l2 * 2.2; h = ah * (h + v - hx); hx = v; O[i] = h; }
    // slow irregular modulation (three incommensurate waves plus a random walk), so even the plain loop never sits still
    const f = [0.23 + R() * 0.2, 0.61 + R() * 0.3, 1.3 + R() * 0.7], ph = [R() * 6.28, R() * 6.28, R() * 6.28]; let rw = 0.5;
    for (let i = 0; i < M; i++) { const t = i / sr; if ((i & 255) === 0) rw += (R() - 0.5) * 0.18; rw = clamp(rw, 0.15, 1); const m = 0.5 + 0.22 * Math.sin(2 * Math.PI * f[0] * t + ph[0]) + 0.16 * Math.sin(2 * Math.PI * f[1] * t + ph[1]) + 0.08 * Math.sin(2 * Math.PI * f[2] * t + ph[2]); W[i] = O[i] * (0.45 + m * rw * 1.1); }
    const out = W.slice(0, N); for (let i = 0; i < F; i++) { const k = i / F; out[i] = out[i] * Math.sqrt(k) + W[N + i] * Math.sqrt(1 - k); }
    return {sr, ch: norm([out], 0.15)};
  }
  // tearing crackle for a close strike: dense random clicks in clusters (bright, 0.5-7 kHz), 16 kHz, mono
  function* genCrack(sr, secs, seed) {
    const R = rng(seed), N = Math.round(sr * secs), O = new Float32Array(N); let dens = 0.5;
    for (let i = 0; i < N; i++) { if ((i & 15) === 0) dens = clamp(dens + (R() - 0.5) * 0.35, 0.05, 1); if ((i & 4095) === 4095) yield;
      if (R() < 0.012 + 0.07 * dens * dens) { const a = Math.pow(R() + 1e-3, 2.4) * (R() < 0.5 ? 1 : -1), len = 3 + ((R() * 10) | 0), dk = 1 + R() * 3; for (let k = 0; k < len && i + k < N; k++) O[i + k] += a * Math.exp(-k / dk) * (k & 1 ? -0.7 : 1); } }
    let h = 0, x1 = 0; const ah = Math.exp(-2 * Math.PI * 500 / sr); for (let i = 0; i < N; i++) { const v = O[i]; h = ah * (h + v - x1); x1 = v; O[i] = h; }
    return {sr, ch: soft(norm(soft([O], 0.9), 0.14), 0.95)};
  }
  // thunder from a physical model: N-wave pulses from each segment of a winding channel, delayed by path length
  function* genThunder(sr, secs, near, seed) {
    const R = rng(seed), N = Math.round(sr * secs), O = new Float32Array(N);
    const D = near ? 90 + R() * 160 : 2600 + R() * 4200, az = R() * 6.283, Hc = 2200 + R() * 1800;
    const main = []; let x = D * Math.cos(az), y = 0, z = D * Math.sin(az), dx = 0, dz = 0; const step = Hc / 240;
    main.push([x, y, z]);
    for (let i = 0; i < 240; i++) { dx = 0.6 * dx + (R() - 0.5) * step * 1.6; dz = 0.6 * dz + (R() - 0.5) * step * 1.6; x += dx; z += dz; y += step * (0.5 + R()); main.push([x, y, z]); }
    const paths = [main];   // the stroke, then a few branches wandering through the cloud base (the long far rumble)
    for (let br = 0; br < 3; br++) { let bx = x, by = y, bz = z; const ba = R() * 6.283, pth = [[bx, by, bz]]; for (let i = 0; i < 70; i++) { bx += Math.cos(ba) * step * 1.4 + (R() - 0.5) * step * 2; bz += Math.sin(ba) * step * 1.4 + (R() - 0.5) * step * 2; by += (R() - 0.5) * step; pth.push([bx, by, bz]); } paths.push(pth); }
    const segs = []; let rmin = 1e9;
    for (const pts of paths) for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - 1.7, mz = (a[2] + b[2]) / 2, sx = b[0] - a[0], sy = b[1] - a[1], sz = b[2] - a[2];
      const l = Math.hypot(sx, sy, sz) + 1e-6, r = Math.hypot(mx, my, mz), cs = (sx * mx + sy * my + sz * mz) / (l * r); segs.push([r, l, 0.06 + Math.pow(1 - cs * cs, 3)]); if (r < rmin) rmin = r; }
    // each segment sends an N-wave (a sharp compression then rarefaction); a segment side-on to you is loudest, so the
    // channel's wiggles give the claps and rolls; the pulses widen with range (air takes the highs first)
    const pre = 0.04;
    for (const [r, l, e] of segs) { const t0 = Math.round((pre + (r - rmin) / 343) * sr); if (t0 >= N) continue;
      const T = Math.max(3, Math.round(clamp((0.0022 + 0.004 * R()) * (1 + r / 2500), 0.002, near ? 0.02 : 0.014) * sr)), amp = l * e / Math.sqrt(r * rmin) * (0.6 + 0.8 * R());
      for (let i = 0; i < T && t0 + i < N; i++) { const p = i / T, w = 0.5 - 0.5 * Math.cos(2 * Math.PI * Math.min(1, p * 1.05)); O[t0 + i] += amp * (1 - 2 * p) * (0.35 + 0.65 * w); } }
    // rolling body: low noise (50-250 Hz, where phone and TV speakers still play) following the pulse energy, with slow swells
    yield; const env = new Float32Array(N); let e1 = 0; const ae = 1 - Math.exp(-2 * Math.PI * 4 / sr); for (let i = 0; i < N; i++) { e1 += ae * (Math.abs(O[i]) - e1); env[i] = e1; }
    let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, env[i]);
    yield; { let a1 = 0, a2 = 0; const al = 1 - Math.exp(-2 * Math.PI * (near ? 260 : 240) / sr), f1 = 0.35 + R() * 0.5, f2 = 0.9 + R() * 0.8, p1 = R() * 6, p2 = R() * 6, ns = new Float32Array(N); let s2 = 0;
      for (let i = 0; i < N; i++) { a1 += al * ((R() * 2 - 1) - a1); a2 += al * (a1 - a2); ns[i] = a2; s2 += a2 * a2; } const k = 1 / Math.sqrt(s2 / N + 1e-12);
      for (let i = 0; i < N; i++) { const t = i / sr, roll = 0.55 + 0.3 * Math.sin(2 * Math.PI * f1 * t + p1) + 0.15 * Math.sin(2 * Math.PI * f2 * t + p2); O[i] += ns[i] * k * Math.pow(env[i] / (pk + 1e-9), 0.6) * roll * pk * (near ? 1.3 : 2.2); } }
    if (near) { // the ripping crack of a close strike: a few big sharp pulses and bright crackle bursts over the first few tenths of a second
      yield; const c0 = Math.round(pre * sr), cl = Math.round((0.25 + R() * 0.25) * sr); let hp = 0, x1 = 0, mx = 0; for (let i = 0; i < N; i++) mx = Math.max(mx, Math.abs(O[i]));
      for (let k = 0; k < 7; k++) { const t0 = c0 + Math.round(R() * R() * 0.12 * sr), T = Math.round((0.0008 + R() * 0.002) * sr), a = mx * (1.6 - k * 0.15) * (R() < 0.5 ? 1 : -1); for (let i = 0; i < T; i++) O[t0 + i] += a * (1 - 2 * i / T); }
      for (let i = 0; i < cl; i++) { const p = i / cl, burst = R() < 0.07 ? 1 : 0.12, w = (R() * 2 - 1) * burst; hp = 0.55 * (hp + w - x1); x1 = w; O[c0 + i] += hp * mx * 2.2 * Math.pow(1 - p, 1.6) * Math.min(1, i / 12); } }
    // air absorbs the highs with distance
    yield; let l1 = 0, l2 = 0; const al = 1 - Math.exp(-2 * Math.PI * (near ? 5000 : 950) / sr); for (let i = 0; i < N; i++) { l1 += al * (O[i] - l1); l2 += al * (l1 - l2); O[i] = near ? l1 : l2; }
    // a Schroeder reverb for the valley: four combs, two all-passes
    const wet = new Float32Array(N), kk = sr / 44100, CD = [1557, 1617, 1491, 1422].map(v => Math.round(v * kk * (near ? 1.6 : 2.2))), fb = near ? 0.8 : 0.86;
    yield; for (const d of CD) { const buf = new Float32Array(d); let p = 0, lp = 0; for (let i = 0; i < N; i++) { const o = buf[p]; lp = o * 0.6 + lp * 0.4; buf[p] = O[i] + lp * fb; p = (p + 1) % d; wet[i] += o * 0.25; } yield; }
    yield; for (const d of [225, 556].map(v => Math.round(v * kk * 1.5))) { const buf = new Float32Array(d); let p = 0; for (let i = 0; i < N; i++) { const b = buf[p], v = wet[i] + b * 0.5; buf[p] = v; wet[i] = b - v * 0.5; p = (p + 1) % d; } }
    const wm = near ? 0.35 : 0.5; let h1 = 0, hx1 = 0, h2 = 0, hx2 = 0; const ad = Math.exp(-2 * Math.PI * 45 / sr);
    yield; for (let i = 0; i < N; i++) { const v = O[i] * (1 - wm * 0.5) + wet[i] * wm; h1 = ad * (h1 + v - hx1); hx1 = v; h2 = ad * (h2 + h1 - hx2); hx2 = h1; O[i] = h2; }
    const fo = Math.round(sr * (near ? 2.6 : 2)); for (let i = 0; i < fo; i++) O[N - 1 - i] *= Math.pow(i / fo, 1.5); for (let i = 0; i < 16; i++) O[i] *= i / 16;
    // level: the body to a set loudness, the crack kept by a soft clip rather than a hard peak normalise
    yield; let s = 0; const n4 = Math.min(N, Math.round(sr * 4)); for (let i = 0; i < n4; i++) s += O[i] * O[i]; const k = (near ? 0.12 : 0.15) / Math.sqrt(s / n4 + 1e-12);
    for (let i = 0; i < N; i++) O[i] = 0.95 * Math.tanh(O[i] * k / 0.95);
    return {sr, ch: [O]};
  }
  const run = it => { let r; do { r = it.next(); } while (!r.done); return r.value; };
  const GENI = {
    pink: () => genPink(22050, 6.1, 11),
    patter: () => genDrops(32000, 3.7, {rate: 260, amp: 1, pow: 2.2, plink: 0, thud: 0.04, bed: 0.5, soft: 1, floor: 0.22}, 21),
    wash: () => genDrops(32000, 4.3, {rate: 2600, amp: 0.5, pow: 1.8, plink: 0, thud: 0, bed: 1.1, soft: 1, floor: 0.3}, 31),
    // round 1 textures (pitched bubble plinks and resonant thuds), kept for the previews that compare against them
    patterR1: () => genDrops(32000, 3.7, {rate: 95, amp: 1, pow: 2.4, plink: 0.18, thud: 0.12, bed: 0.35}, 21),
    washR1: () => genDrops(32000, 4.3, {rate: 1900, amp: 0.5, pow: 2.0, plink: 0.06, thud: 0.04, bed: 1.1}, 31),
    roof: () => genRoof(22050, 3.9, 41),
    grit: () => genGrit(32000, 3.3, 51),
    thNear: () => genThunder(22050, 8.5, true, 61),
    thFar: () => genThunder(16000, 9, false, 71),
    thFar2: () => genThunder(16000, 9, false, 83),
    roll: () => genRoll(4000, 14, 91),
    crack: () => genCrack(16000, 1.6, 97)
  };
  const GEN = {}; for (const k in GENI) GEN[k] = () => run(GENI[k]());   // whole buffer at once (previews, tests)
  // the round 1 physical-model thunder buffers (thFar, thNear, thFar2) stay defined in GENI but are no longer built: round 2 composes each strike
  const ORDER = ['pink', 'wash', 'patter', 'roof', 'grit', 'roll', 'crack'];
  U.GEN = GEN; U.GENI = GENI; U.ORDER = ORDER;

  /* ---------------- the engine: one small graph on a given context (also OfflineAudioContext for previews) ---------------- */
  // levels calibrated against the old rain (see tests/v239-weather-amb.mjs and qa/weather-amb): every layer is relative to the SFX master
  const LV = {patter: 0.10, wash: 0.088, roof: 0.11, windLo: 0.24, howl: 0.16, hiss: 0.15, grit: 0.15, thunder: 0.36, drip: 0.065, sheet: 0.10, roar: 0.4, howl2: 0.2, rumble: 0.12, mutter: 0.12, cricket: 0.022, trill: 0.008, buzz: 0.02, bird: 0.04};
  U.LV = LV;
  function Engine(ctx, dest, opt) {
    opt = opt || {}; const low = !!opt.low, R = rng((opt.seed || 7) * 2654435761);
    const E = {ctx, B: {}, awake: false, S: null, g: 0.4, gT: 0.4, nextG: 0, nextDrip: 0, sg: 0.6, sgT: 0.6, nextS: 0, rw: 0.5, mus: [], nextMu: 0, nextBuzz: 0, nextBird: 0, voices: 0, n: {thunder: 0, drips: 0, chirps: 0, buzz: 0, birds: 0}, cr: null, inten: 0, lv: {}};
    const out = ctx.createGain(); out.gain.value = 1; out.connect(dest); E.out = out;
    const bus = n => { const g = ctx.createGain(); g.gain.value = 1; g.connect(out); return g; };
    const rainB = bus(), windB = bus(), thB = bus(), fxB = bus(), natB = bus(); E.thB = thB; E.rainB = rainB;
    const buf = k => { if (E.B[k]) return E.B[k]; const d = GEN[k](), b = ctx.createBuffer(d.ch.length, d.ch[0].length, d.sr); d.ch.forEach((c, i) => b.getChannelData(i).set(c)); E.B[k] = b; return b; };
    E.prep = k => { try { buf(k); return true; } catch (e) { ERR('gen ' + k, e); return false; } };
    // build one texture in slices of about budget ms; true when it is done
    let it = null, itK = null;
    E.prepSlice = (k, budget) => { try { if (E.B[k]) return true; if (itK !== k) { it = GENI[k](); itK = k; } const t0 = performance.now(); let r;
        do { r = it.next(); } while (!r.done && performance.now() - t0 < budget);
        if (r.done) { const d = r.value, b = ctx.createBuffer(d.ch.length, d.ch[0].length, d.sr); d.ch.forEach((c, i) => b.getChannelData(i).set(c)); E.B[k] = b; it = null; itK = null; return true; } return false; } catch (e) { ERR('slice ' + k, e); it = null; itK = null; return true; } };
    E.ready = () => ['pink', 'patter', 'wash', 'roof', 'grit'].every(k => E.B[k]);
    const tgt = (p, v, t, tc) => { try { p.setTargetAtTime(v, t, tc || 0.25); } catch (_) { p.value = v; } };
    const loop = (k, rate, off) => { const s = ctx.createBufferSource(); s.buffer = buf(k); s.loop = true; s.playbackRate.value = rate || 1; s.start(ctx.currentTime, off || 0); return s; };
    const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const gn = v => { const g = ctx.createGain(); g.gain.value = v || 0; return g; };
    let L = null;
    E.wake = () => { if (L) return L; if (!E.ready()) return null;
      const sP = loop('patter'), sP2 = loop('patter', 0.89, 1.7), sW = loop('wash', 1, 1.3), sR = loop('roof'), sN1 = loop('pink'), sN2 = loop('pink', 0.93, 2.7), sG = loop('grit');
      // two copies of the near-drop loop at different speeds, slowly cross-faded, so the pattern never audibly repeats
      const gP1 = gn(1), gP2 = gn(0); sP.connect(gP1); sP2.connect(gP2);
      const gPat = gn(), gWash = gn(), shel = filt('lowpass', 16000, 0.6), gRoof = gn(), roofLP = filt('lowpass', 3000, 0.7);
      gP1.connect(gPat); gP2.connect(gPat); sW.connect(gWash); gPat.connect(shel); gWash.connect(shel); const rainPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (rainPan) { shel.connect(rainPan); rainPan.connect(rainB); } else shel.connect(rainB); sR.connect(roofLP); roofLP.connect(gRoof); gRoof.connect(rainB);
      const wLP = filt('lowpass', 320, 0.8), gWlo = gn(), howl = filt('bandpass', 600, 7), gHowl = gn(), hiss = filt('bandpass', 1800, 0.7), gHiss = gn(), wShel = filt('lowpass', 16000, 0.5);
      sN1.connect(wLP); wLP.connect(gWlo); gWlo.connect(wShel); sN2.connect(howl); howl.connect(gHowl); sN2.connect(hiss); hiss.connect(gHiss);
      let pan = null; if (ctx.createStereoPanner) { pan = ctx.createStereoPanner(); gHowl.connect(pan); pan.connect(wShel); } else gHowl.connect(wShel);
      gHiss.connect(wShel); wShel.connect(windB);
      const gHP = filt('highpass', 2200, 0.6), gGrit = gn(); sG.connect(gHP); gHP.connect(gGrit); gGrit.connect(windB);
      L = {src: [sP, sP2, sW, sR, sN1, sN2, sG], rainPan, st: null, sN2, sN1, wShelN: wShel, sR, gP1, gP2, gPat, gWash, shel, gRoof, wLP, gWlo, howl, gHowl, pan, hiss, gHiss, wShel, gGrit};
      E.awake = true; return L; };
    E.sleep = keepNat => { if (!keep(L)) { if (!keepNat) E.stopCrickets(ctx.currentTime); return; } stormDown(); for (const s of L.src) { try { s.stop(); s.disconnect(); } catch (_) {} } try { L.wShel.disconnect(); L.shel.disconnect(); L.gRoof.disconnect(); L.gGrit.disconnect(); } catch (_) {} L = null; E.awake = false; if (!keepNat) E.stopCrickets(ctx.currentTime); };
    function keep(x) { return !!x; }

    // storm voice (built only while a thunderstorm is on): rain sheets that surge and swing with the wind, a roaring and howling wind,
    // a far rumble bed with now-and-then mutters; torn down again a few seconds after the storm
    function stormUp() { if (!L || L.st) return L.st;
      const sS = loop('wash', 1.13, 2.2), sK = loop('pink', 0.8, 3.3), sQ = loop('pink', 1.07, 1.1);
      const sHP = filt('highpass', 1100, 0.5), sLP = filt('lowpass', 9000, 0.5), gSheet = gn(), sPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      sS.connect(sHP); sHP.connect(sLP); sLP.connect(gSheet); if (sPan) { gSheet.connect(sPan); sPan.connect(L.shel); } else gSheet.connect(L.shel);
      const rLP = filt('lowpass', 230, 0.9), gRum = gn(), mBP = filt('bandpass', 400, 0.8), gMut = gn(); sK.connect(rLP); rLP.connect(gRum); gRum.connect(windB); sK.connect(mBP); mBP.connect(gMut); gMut.connect(windB);
      const roarBP = filt('bandpass', 520, 0.9), gRoar = gn(), howl2 = filt('bandpass', 900, 8), gHowl2 = gn(), rPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      sQ.connect(roarBP); roarBP.connect(gRoar); sQ.connect(howl2); howl2.connect(gHowl2); if (rPan) { gRoar.connect(rPan); gHowl2.connect(rPan); rPan.connect(L.wShelN); } else { gRoar.connect(L.wShelN); gHowl2.connect(L.wShelN); }
      L.src.push(sS, sK, sQ);
      L.st = {src: [sS, sK, sQ], gSheet, sPan, gRum, gMut, roarBP, gRoar, howl2, gHowl2, rPan, out: [gSheet, gRum, gMut, gRoar, gHowl2], idle: 0}; return L.st; }
    E.hasStorm = () => !!(L && L.st);
    function stormDown() { if (!L || !L.st) return; const st = L.st; for (const x of st.src) { try { x.stop(); x.disconnect(); } catch (_) {} const i = L.src.indexOf(x); if (i >= 0) L.src.splice(i, 1); } for (const n of st.out) { try { n.disconnect(); } catch (_) {} } if (st.sPan) try { st.sPan.disconnect(); } catch (_) {} if (st.rPan) try { st.rPan.disconnect(); } catch (_) {} L.st = null; }
    // ---------- per tick: S = {type: clear|rain|snow|sand, inten, wind, shel, cave, wet, night, highland, nature}
    E.update = (S, t, dt, loops) => { E.S = S; if (loops !== false && !L) E.wake();
      const I = S.inten, sh = clamp(S.shel, 0, 1), cave = clamp(S.cave || 0, 0, 1), dry = 1 - cave;
      // gusts: a slow random walk towards new targets, quick to rise, slow to fall, plus a flutter
      if (t >= E.nextG) { E.gT = 0.12 + 0.88 * Math.pow(R(), 0.8 - 0.4 * S.wind); E.nextG = t + 1.2 + R() * (5.5 - 3 * S.wind); }
      E.g += (E.gT - E.g) * Math.min(1, dt / (E.gT > E.g ? 0.9 : 2.6)); const g = clamp(E.g * (0.88 + 0.12 * Math.sin(t * 2.3 + Math.sin(t * 0.7) * 2)), 0, 1);
      const rain = S.type === 'rain', snow = S.type === 'snow', sand = S.type === 'sand', mist = S.type === 'mist';
      const sk = rain ? clamp(S.storm || 0, 0, 1) : 0;   // thunderstorm: 0 for plain rain, up to 1
      // sheets of rain surge every few seconds (a random walk towards new targets, quick to rise, slower to fall)
      if (t >= E.nextS) { E.sgT = R() < 0.22 ? 0.12 + 0.2 * R() : 0.55 + 0.45 * R(); E.nextS = t + 2 + R() * 3.8; }
      E.sg += (E.sgT - E.sg) * Math.min(1, dt / (E.sgT > E.sg ? 0.9 : 1.8)); const sg = E.sg;
      if (L) {
      if (sk > 0.03 && !L.st) stormUp(); else if (L.st) { if (sk < 0.01) { if ((L.st.idle += dt) > 8) stormDown(); } else L.st.idle = 0; }
      // rain: patter for the near drops, a wash that thickens with intensity; under a roof the patter is low-passed and the roof drums
      const sgk = 1 - sk * 0.45 * (1 - sg);   // in a storm the open rain swells and thins with the surges
      const pat = rain ? LV.patter * Math.sqrt(I) * (1 - 0.35 * sm(0.6, 1, I)) * sgk * (1 - 0.25 * sk) : 0, wash = rain ? LV.wash * sm(0.12, 1, I) * (0.75 + 0.25 * I) * sgk * (1 - 0.25 * sk) : 0;
      const openK = 1 - 0.62 * sh;
      tgt(L.gPat.gain, pat * openK * dry * (0.9 + 0.1 * g), t, 0.5); tgt(L.gWash.gain, wash * openK * dry * (0.85 + 0.15 * g), t, 0.5);
      { const x = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 23); tgt(L.gP1.gain, Math.sqrt(x), t, 0.5); tgt(L.gP2.gain, Math.sqrt(1 - x), t, 0.5); tgt(L.sR.playbackRate, 1 + 0.06 * Math.sin(t * 0.17), t, 0.5); }
      tgt(L.shel.frequency, 16000 * Math.pow(1500 / 16000, sh), t, 0.35);
      tgt(L.gRoof.gain, rain ? LV.roof * Math.pow(I, 0.8) * sh * dry : 0, t, 0.5);
      // wind: low body always (rises in storms), the Highland howl band rides each gust, a cold hiss in snow and sandstorms
      const w = clamp(S.wind + 0.25 * sk * (1 - S.wind), 0, 1), hl = clamp(S.highland || 0, 0, 1);
      const lo = LV.windLo * Math.pow(w, 1.25) * (0.45 + 0.55 * g) * (snow ? 0.8 : 1) * (1 - 0.6 * sk);
      const hw = LV.howl * Math.pow(w, 1.4) * Math.max(hl, snow ? 0.85 : sand ? 0.35 : rain ? 0.25 + 0.55 * sk : 0.15) * g * g;
      const hs = LV.hiss * w * (snow ? 0.9 : sand ? 0.6 : rain ? 0.3 : mist ? 1.8 : 0.25) * (0.5 + 0.5 * g);
      tgt(L.gWlo.gain, lo * dry, t, 0.3); tgt(L.wLP.frequency, (snow ? 420 : sand ? 650 : 560) + 700 * g, t, 0.4);
      tgt(L.gHowl.gain, hw * dry * (1 - 0.6 * sh), t, 0.3); tgt(L.howl.frequency, (snow || hl > 0.5 ? 520 : 420) + 820 * g * (0.55 + 0.45 * w), t, 0.45); tgt(L.howl.Q, 5 + 6 * hl, t, 1);
      if (L.pan) tgt(L.pan.pan, typeof S.windPan === 'number' ? 0.65 * S.windPan * (0.6 + 0.4 * g) : 0.6 * Math.sin(t * 0.11 + 1.3), t, 0.8);
      tgt(L.gHiss.gain, hs * dry, t, 0.4); tgt(L.hiss.frequency, snow ? 1300 + 700 * g : 2400 + 1200 * g, t, 0.5);
      tgt(L.wShel.frequency, 16000 * Math.pow(900 / 16000, sh), t, 0.4);
      tgt(L.gGrit.gain, sand ? LV.grit * I * (0.35 + 0.65 * g) * dry * (1 - 0.7 * sh) : 0, t, 0.25);
      tgt(thB.gain, 1, t, 0.1);
      if (L.rainPan) tgt(L.rainPan.pan, sk * 0.4 * clamp(typeof S.windPan === 'number' ? S.windPan : Math.sin(t * 0.09 + 0.7), -1, 1), t, 0.8);   // the whole storm leans downwind
      if (L.st) { const st = L.st, flut = 0.82 + 0.18 * Math.sin(t * 1.9 + Math.sin(t * 0.6) * 2.4), wp = typeof S.windPan === 'number' ? S.windPan : Math.sin(t * 0.09 + 0.7);
        tgt(st.gSheet.gain, LV.sheet * sk * Math.pow(sg, 1.3) * openK * dry, t, 0.4); if (st.sPan) tgt(st.sPan.pan, clamp(0.85 * wp + 0.35 * Math.sin(t * 0.31), -1, 1), t, 0.5);
        tgt(st.gRoar.gain, LV.roar * sk * Math.pow(w, 1.1) * (0.1 + 0.9 * g) * flut * dry * (1 - 0.65 * sh), t, 0.25); tgt(st.roarBP.frequency, 380 + 560 * g, t, 0.35);
        tgt(st.gHowl2.gain, LV.howl2 * sk * Math.pow(w, 1.4) * g * g * flut * dry * (1 - 0.7 * sh), t, 0.3); tgt(st.howl2.frequency, 780 + 1100 * g * (0.5 + 0.5 * w), t, 0.4); if (st.rPan) tgt(st.rPan.pan, clamp(0.6 * wp, -1, 1), t, 0.8);
        E.rw = clamp(E.rw + (R() - 0.5) * 0.22 * dt * 5, 0.25, 1); if (t >= E.nextMu) { E.mus.push({t0: t, a: 0.5 + 0.5 * R(), att: 1 + R() * 1.4, dec: 3 + R() * 4}); E.nextMu = t + 5 + R() * 10; }
        let mu = 0; E.mus = E.mus.filter(m => t < m.t0 + m.att + m.dec * 4); for (const m of E.mus) { const u = t - m.t0; mu += m.a * (u < m.att ? u / m.att : Math.exp(-(u - m.att) / m.dec)); }
        tgt(st.gRum.gain, LV.rumble * sk * (0.55 + 0.45 * E.rw), t, 0.5); tgt(st.gMut.gain, LV.mutter * sk * Math.min(1, mu) * (1 - 0.3 * sh), t, 0.35); }
      E.lv = {pat: +(pat * openK).toFixed(3), wash: +(wash * openK).toFixed(3), roof: +(rain ? LV.roof * Math.pow(I, 0.8) * sh : 0).toFixed(3), wind: +lo.toFixed(3), howl: +hw.toFixed(3), grit: +(sand ? LV.grit * I : 0).toFixed(3), gust: +g.toFixed(2)};
      }
      // drips after the rain, and from the eaves while you shelter
      // (round 2) soft unpitched taps, sparse and irregular: after the rain (fading with __rainWet), off the eaves while you shelter in rain, the odd one in mist
      const dr = (rain ? 0 : 0.5 * Math.pow(clamp(S.wet || 0, 0, 1), 1.6)) + (rain ? 0.5 * I * sm(0.45, 0.95, sh) : 0) + (mist ? 0.04 + 0.08 * I : 0);
      if (dr > 0.01 && cave < 0.6) { const hz = Math.max(0.5, Math.min(2.5, dt * 1.1)); if (E.nextDrip < t - hz) E.nextDrip = t + 0.3 + R() * 1.2; while (E.nextDrip < t + hz) { drip(Math.max(E.nextDrip, t), rain ? 0.8 : 0.55 + 0.45 * (S.wet || 0)); E.nextDrip += 0.45 + (-Math.log(R() + 1e-6)) * (0.5 + R()) / dr; } } else E.nextDrip = t;
      // clear-weather nature
      const nat = (S.type === 'clear' || mist) && (S.nature || 0) > 0.3 && sh < 0.4 && cave < 0.3;
      if (natB.__m !== mist) { natB.__m = mist; tgt(natB.gain, mist ? 0.45 : 1, t, 1.5); }   // a damp mist mutes the insects and birds
      if (nat && S.night) E.crickets(t); else E.stopCrickets(t);
      if (nat && !S.night && t >= E.nextBuzz) { if (E.nextBuzz) buzz(t + 0.05); E.nextBuzz = t + 7 + R() * 20; }
      if (nat && !S.night && S.synthBirds && t >= E.nextBird) { if (E.nextBird) bird(t + 0.05); E.nextBird = t + 9 + R() * 26; }
    };
    // a drip is a soft unpitched tap: a short burst of noise through a low-pass that sweeps down (a dull 'tp', no tone to hear as a plink),
    // now and then followed by a smaller second tap; round 1 used a gliding sine, which read as a loud pitched bloop
    let nz = null;
    function drip(t, v) { try { if (!nz) { const r2 = rng(4242), n = Math.round(ctx.sampleRate * 0.6); nz = ctx.createBuffer(1, n, ctx.sampleRate); const d = nz.getChannelData(0); for (let i = 0; i < n; i++) d[i] = r2() * 2 - 1; }
        const nT = R() < 0.35 ? 2 : 1, pn = R() * 1.6 - 0.8;
        for (let k = 0; k < nT; k++) { const tk = t + (k ? 0.07 + R() * 0.09 : 0), s = ctx.createBufferSource(), lp = filt('lowpass', 1300 + R() * 900, 0.4), g = ctx.createGain(), a = LV.drip * v * (0.35 + 0.65 * Math.pow(R(), 1.5)) * (k ? 0.4 : 1), dk = 0.012 + R() * 0.02;
          s.buffer = nz; lp.frequency.setValueAtTime(lp.frequency.value, tk); lp.frequency.exponentialRampToValueAtTime(380 + R() * 150, tk + 0.06);
          g.gain.setValueAtTime(0.0001, tk); g.gain.linearRampToValueAtTime(a, tk + 0.002); g.gain.setTargetAtTime(0, tk + 0.002, dk);
          s.connect(lp); lp.connect(g); let p = g; if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = clamp(pn + (R() - 0.5) * 0.2, -1, 1); g.connect(p); } p.connect(fxB); s.start(tk, R() * 0.4); s.stop(tk + 0.2); }
        E.n.drips++; } catch (e) { ERR('drip', e); } }
    // field crickets (regular 3-4 pulse chirps near 4.5 kHz) and a distant tree-cricket trill
    E.crickets = t => { if (!E.cr) { E.cr = []; const n = low ? 2 : 3;
        for (let i = 0; i < n; i++) { const o = ctx.createOscillator(), g = ctx.createGain(), f = 4200 + R() * 700; o.type = 'sine'; o.frequency.value = f; g.gain.value = 0; o.connect(g); let p = g; if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = (i / Math.max(1, n - 1)) * 1.4 - 0.7; g.connect(p); } p.connect(natB); o.start(t);
          E.cr.push({o, g, next: t + R() * 0.8, per: 0.42 + R() * 0.35, np: 3 + (R() < 0.5 ? 1 : 0), a: LV.cricket * (0.4 + 0.6 * R()), rest: 0}); }
        const o = ctx.createOscillator(), am = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); o.frequency.value = 2750 + R() * 300; lfo.frequency.value = 42 + R() * 8; lg.gain.value = 0.5; am.gain.value = 0.5; g.gain.value = 0;
        o.connect(am); lfo.connect(lg); lg.connect(am.gain); am.connect(g); g.connect(natB); o.start(t); lfo.start(t); tgt(g.gain, LV.trill, t, 3); E.tr = {o, lfo, g}; }
      for (const c of E.cr) { while (c.next < t + 0.6) { const t0 = Math.max(c.next, t + 0.01);
          if (R() < 0.04) c.next = t0 + 2 + R() * 6; // a rest now and then
          else { for (let k = 0; k < c.np; k++) { const tp = t0 + k * 0.034, a = c.a * (0.85 + 0.3 * R()); c.g.gain.setValueAtTime(0, tp); c.g.gain.linearRampToValueAtTime(a, tp + 0.003); c.g.gain.linearRampToValueAtTime(a * 0.7, tp + 0.014); c.g.gain.linearRampToValueAtTime(0, tp + 0.019); }
            E.n.chirps++; c.next = t0 + c.per * (0.95 + 0.1 * R()); } } } };
    E.stopCrickets = t => { if (!E.cr) return; for (const c of E.cr) { try { c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, 0.3); c.o.stop(t + 1.5); } catch (_) {} }
      try { E.tr.g.gain.setTargetAtTime(0, t, 0.5); E.tr.o.stop(t + 2.5); E.tr.lfo.stop(t + 2.5); } catch (_) {} E.cr = null; E.tr = null; };
    function buzz(t) { try { if (!E.B.grit) return; const s = ctx.createBufferSource(), bp = filt('bandpass', 6000 + R() * 2500, 3), g = gn(0), d = 0.8 + R() * 1.8, rate = 18 + R() * 14, a = LV.buzz * (0.4 + 0.6 * R());
        s.buffer = E.B.grit; s.connect(bp); bp.connect(g); let p = g; if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = R() * 1.6 - 0.8; g.connect(p); } p.connect(natB);
        for (let tp = t; tp < t + d; tp += 1 / rate) { const k = Math.sin(Math.PI * (tp - t) / d); g.gain.setValueAtTime(0, tp); g.gain.linearRampToValueAtTime(a * k, tp + 0.4 / rate); g.gain.linearRampToValueAtTime(0, tp + 0.9 / rate); }
        s.start(t, R() * 2); s.stop(t + d + 0.1); E.n.buzz++; } catch (e) { ERR('buzz', e); } }
    // synthesised songbird, only used when the recorded birds module is not there
    function bird(t) { try { const o = ctx.createOscillator(), g = gn(0); o.type = 'sine'; let p = g; if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = R() * 1.6 - 0.8; g.connect(p); } o.connect(g); p.connect(natB);
        let tp = t; const n = 6 + ((R() * 7) | 0), base = 3200 + R() * 1500, a = LV.bird * (0.4 + 0.6 * R());
        for (let k = 0; k < n; k++) { const f1 = base * (1 - k * 0.035) * (0.95 + 0.1 * R()), f2 = f1 * (0.7 + 0.25 * R()), d = 0.045 + R() * 0.04;
          o.frequency.setValueAtTime(f1, tp); o.frequency.exponentialRampToValueAtTime(f2, tp + d); g.gain.setValueAtTime(0, tp); g.gain.linearRampToValueAtTime(a, tp + 0.008); g.gain.linearRampToValueAtTime(0, tp + d); tp += d + 0.02 + R() * 0.03; }
        const f3 = base * 1.25; o.frequency.setValueAtTime(f3, tp); o.frequency.exponentialRampToValueAtTime(f3 * 0.55, tp + 0.18); g.gain.setValueAtTime(0, tp); g.gain.linearRampToValueAtTime(a * 1.1, tp + 0.02); g.gain.linearRampToValueAtTime(0, tp + 0.2);
        o.start(t); o.stop(tp + 0.25); E.n.birds++; } catch (e) { ERR('bird', e); } }
    // thunder, composed fresh for every strike from seeded random draws (no two alike).
    //  near (< ~80 blocks): a tearing crackle of dense random clicks (100-300 ms) into a sharp boom, then a long rolling rumble (6-15 s)
    //  with several irregular swells; far: a soft, very low, long roll with no crack. It has its own bus, so the rain never ducks.
    const swells = (dur, n, first) => { const out = [], sp = (dur * 0.85 - first) / Math.max(1, n - 1); for (let i = 0; i < n; i++) out.push({t: i === 0 ? first : first + (i - 0.35 + 0.7 * R()) * sp, a: i === 0 ? 1 : 0.3 + 0.7 * R(), att: 0.3 + R() * 0.7, dec: 0.8 + R() * 1.4}); return out; };
    const curve = (dur, sw, rate, tail) => { const n = Math.max(8, Math.round(dur * rate)), c = new Float32Array(n); let mx = 1e-6;
      for (let i = 0; i < n; i++) { const u = i / rate; let v = 0; for (const m of sw) { const d = u - m.t; v += m.a * (d < 0 ? 0 : d < m.att ? Math.sin(0.5 * Math.PI * d / m.att) : Math.exp(-(d - m.att) / m.dec)); } v = (Math.pow(v, 0.85) * 0.8 + 0.3 * Math.exp(-u / (dur * 0.42))) * Math.exp(-u / (dur * tail)); c[i] = v; if (v > mx) mx = v; }
      for (let i = 0; i < n; i++) c[i] /= mx; c[n - 1] = 0; return c; };
    E.thunder = (dist, when, o) => { try { o = o || {}; const t = Math.max(ctx.currentTime, when || ctx.currentTime); if (E.voices >= 3) return false; const near = o.near != null ? !!o.near : dist < 80;
        const inten = o.inten != null ? clamp(o.inten, 0, 1) : 0.85, lvl = LV.thunder * (o.vol != null ? clamp(o.vol, 0.15, 1) : near ? clamp(1.12 - dist / 180, 0.5, 1) : clamp(0.95 - dist / 640, 0.3, 0.85) * 1.3) * (0.45 + 0.55 * inten);
        const sh = E.S ? clamp(E.S.shel, 0, 1) : 0, air = clamp(1 - dist / 700, 0.4, 1);
        const dur = near ? 6.5 + R() * 8.5 : 7.5 + R() * 7, bRoll = buf('roll'), bCrack = buf('crack');
        const vg = gn(lvl), fin = filt('lowpass', 18000 * Math.pow(1400 / 18000, sh * 0.8), 0.5); vg.connect(fin); fin.connect(thB);
        const srcs = [], add = (s, st, en) => { s.start(st, R() * 12); s.stop(en); srcs.push(s); return s; };
        const lp = (f, q) => filt('lowpass', f, q || 0.6), ldr = () => { const s = ctx.createBufferSource(); s.buffer = bRoll; s.loop = true; return s; };
        const onsetD = near ? 0.1 + R() * 0.2 : 0;   // the crackle tears for 100-300 ms, then the boom lands
        if (near) { // tearing crackle: dense clicks, amplitude in a few ragged bursts, then a sparser tail
          const s = ctx.createBufferSource(), hp = filt('highpass', 600 + R() * 500, 0.6), l2 = lp((3600 + R() * 2600) * air, 0.5), g = gn(0); s.buffer = bCrack; s.loop = true; s.playbackRate.value = 0.8 + R() * 0.5;
          const rate = 200, n = Math.round(1.3 * rate), c = new Float32Array(n), nb = 3 + ((R() * 4) | 0); const bu = []; for (let i = 0; i < nb; i++) bu.push({t: R() * onsetD, w: 0.015 + R() * 0.05, a: 0.4 + 0.6 * R()});
          for (let i = 0; i < n; i++) { const u = i / rate; let v = 0; if (u < onsetD) { for (const b of bu) v = Math.max(v, b.a * Math.exp(-Math.pow((u - b.t) / b.w, 2))); v = Math.max(v, 0.3) * (0.6 + 0.4 * R()); } else { const k = u - onsetD; v = (R() < 0.5 ? 0.18 : 0.05) * Math.exp(-k / 0.28) * (0.4 + 0.6 * R()) + (k < 0.04 ? 0.9 * (1 - k / 0.04) : 0); } c[i] = v * 2.5; } c[n - 1] = 0;
          s.connect(hp); hp.connect(l2); l2.connect(g); g.connect(vg); g.gain.setValueCurveAtTime(c, t, 1.3); add(s, t, t + 1.4);
          // the boom: a sharp low thump the moment the crackle ends
          const bs = ldr(), bl = lp(420 * air + 120, 0.7), bg = gn(0), tb = t + onsetD; bs.playbackRate.value = 1.5 + R() * 0.5; bs.connect(bl); bl.connect(bg); bg.connect(vg);
          bg.gain.setValueAtTime(0, tb); bg.gain.linearRampToValueAtTime(1.15 * (0.7 + 0.3 * inten), tb + 0.004); bg.gain.setTargetAtTime(0, tb + 0.01, 0.16 + R() * 0.12); add(bs, tb, tb + 1.6);
          const o2 = ctx.createOscillator(), og = gn(0); o2.type = 'sine'; o2.frequency.setValueAtTime(88 + R() * 30, tb); o2.frequency.exponentialRampToValueAtTime(34, tb + 0.5); o2.connect(og); og.connect(vg);
          og.gain.setValueAtTime(0, tb); og.gain.linearRampToValueAtTime(0.55, tb + 0.006); og.gain.setTargetAtTime(0, tb + 0.02, 0.14); o2.start(tb); o2.stop(tb + 1.2); srcs.push(o2); }
        // the long rolling rumble: low noise with several irregular swells, darkening as it fades; a mid layer (the crackly echo) with its own swells
        const t1 = t + onsetD, rd = dur - onsetD, rs = ldr(), rl = lp((near ? 520 : 300) * air + 90, 0.8), rg = gn(0), nsw = Math.max(3, Math.round(rd / (near ? 2.3 : 3.2)) + ((R() * 2) | 0));
        rs.playbackRate.value = 0.82 + R() * 0.3; rl.frequency.setValueAtTime(rl.frequency.value, t1); rl.frequency.exponentialRampToValueAtTime(Math.max(110, rl.frequency.value * 0.35), t1 + rd);
        rs.connect(rl); rl.connect(rg); rg.connect(vg); rg.gain.setValueCurveAtTime(curve(rd, swells(rd, nsw, near ? 0.05 : 0.5 + R() * 1.0), 50, near ? 0.9 : 0.8), t1, rd); add(rs, t1, t1 + rd + 0.1);
        const ms = ctx.createBufferSource(), mb = filt('bandpass', 200 + R() * 260, 0.6), mg = gn(0), mA = near ? 0.9 : 0.5; ms.buffer = buf('pink'); ms.loop = true; ms.playbackRate.value = 0.8 + R() * 0.4; ms.connect(mb); mb.connect(mg); mg.connect(vg);
        mg.gain.setValueCurveAtTime(curve(rd, swells(rd, nsw, 0.12 + R() * 0.4), 50, 0.7).map(v => v * mA), t1, rd); add(ms, t1, t1 + rd + 0.1);
        E.voices++; const last = srcs[srcs.length - 1]; last.onended = () => { E.voices = Math.max(0, E.voices - 1); try { vg.disconnect(); } catch (_) {} };
        E.n.thunder++; E.lastTh = {near, dur: +dur.toFixed(1), swells: nsw, onset: +onsetD.toFixed(2)}; return true; } catch (e) { ERR('thunder', e); return false; } };
    return E;
  }
  U.Engine = Engine;
  if (OFF) return;

  /* ---------------- runtime: read the game, drive the engine ---------------- */
  const LOW = (() => { try { return !!((typeof touchMode !== 'undefined' && touchMode) || (typeof PERF !== 'undefined' && PERF) || (navigator.deviceMemory && navigator.deviceMemory <= 3)); } catch (_) { return false; } })();
  U.low = LOW ? 1 : 0;
  let prevType = 'clear', stormK = 0, E = null, eAC = null, inten = 0, last = 0, genI = 0, idleT = 0, ev = null, swallowUntil = 0, roofCut = 0, rbOrig = null;
  const GET = {}; const g = k => { try { return (GET[k] || (GET[k] = Function('return typeof ' + k + " !== 'undefined' ? " + k + ' : undefined;')))(); } catch (_) { return undefined; } };   // read the game's script-level lets
  const scrOn = id => { try { const el = document.getElementById(id); return !!(el && el.classList.contains('on')); } catch (_) { return false; } };
  function inGta() { try { const G = WIN.__gta1524; if (G && (G.choice === 'gta' || G.active || G.paused)) return true; } catch (_) {} return scrOn('scr-gta') || scrOn('scr-gta-load') || (document.body && document.body.classList.contains('gta1524')); }
  function gate() { // why the ambience is silent, or '' when it may play
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return 'hidden';
    if (inGta()) return 'gta'; if (!g('started')) return 'menu'; if (g('paused')) return 'paused'; if (g('dead')) return 'dead';
    if (scrOn('scr-pick') || scrOn('scr-title')) return 'menu';
    const SET = g('SET'); if (!SET || !(Number(SET.sfx) > 0)) return 'sfx0';
    try { if (WIN.__vac && WIN.__vac()) return 'space'; } catch (_) {}
    return ''; }
  // GLX-RAIN1500 types: 'clear' | 'rain' | 'storm' | 'snow' | 'sandstorm' | 'mist' (storm is heavy rain here; thunder comes from the lightning event)
  function mapType(s) { s = String(s || '').toLowerCase(); if (/snow|blizzard/.test(s)) return 'snow'; if (/sand|dust/.test(s)) return 'sand'; if (/mist|fog|haar/.test(s)) return 'mist'; if (!s || /clear|none|sun|dry|fair|cloud/.test(s)) return 'clear'; return 'rain'; }
  function sense(dt) {
    const S = {type: 'clear', inten: 0, wind: 0.12, shel: 0, cave: 0, wet: 0, night: false, highland: 0, nature: 1, synthBirds: false};
    const weather = g('weather'), WEATHER = g('WEATHER'), DIM = g('DIM'), P = g('P'), SEA = g('SEA');
    const dim = DIM && DIM.cur; let ty = 'clear', I0 = 0, wind = null, shel = null, stormT = 0;
    try { if (weather && WEATHER && !dim) { const w = WEATHER[weather.type]; if (w && w.drops) { ty = 'rain'; stormT = weather.type === 'thunder' ? 1 : 0; I0 = (weather.type === 'light' ? 0.35 : weather.type === 'thunder' ? 1 : 0.72) * clamp(weather.dark / Math.max(0.01, w.dark) + 0.15, 0, 1); } } } catch (_) {}
    try { if (ty === 'rain' && WIN.__snowWx && WIN.__snowWx()) ty = 'snow'; } catch (_) {}
    try { const c = WIN.__c243; if (c && !dim && c.isDesert && c.isDesert()) { const st = +c.storm || 0; if (st > 0.02) { ty = 'sand'; I0 = clamp(st, 0, 1); } else if (ty !== 'clear') { ty = 'clear'; I0 = 0; } } } catch (_) {}
    U.src = 'game';
    const ws = WIN.__weatherState;   // Dezign's visual pass, when it is there
    if (ws && typeof ws === 'object') { U.src = 'weatherState';
      if (ws.type != null) { ty = mapType(ws.type); stormT = String(ws.type).toLowerCase() === 'storm' ? 1 : 0; } if (ws.snow === true && ty === 'rain') ty = 'snow';
      if (typeof ws.intensity === 'number' && isFinite(ws.intensity)) I0 = ty === 'clear' ? 0 : clamp(ws.intensity, 0, 1);
      if (typeof ws.windDir === 'number' && isFinite(ws.windDir)) S.windDir = ws.windDir;
      if (ws.snow === true) S.snowLine = 1;
      if (typeof ws.wind === 'number' && isFinite(ws.wind)) wind = ws.wind > 1.5 ? clamp(ws.wind / 20, 0, 1) : clamp(Math.abs(ws.wind), 0, 1);
      if (ws.sheltered != null) shel = typeof ws.sheltered === 'number' ? clamp(ws.sheltered, 0, 1) : (ws.sheltered ? 1 : 0); }
    if (dim && !(ws && ws.type != null && dim === 'egypt')) { ty = 'clear'; I0 = 0; S.nature = 0; }
    if (U.forced) { const f = U.forced; if (f.type != null) { ty = mapType(f.type); stormT = String(f.type).toLowerCase() === 'storm' || String(f.type).toLowerCase() === 'thunder' ? 1 : 0; } if (typeof f.intensity === 'number') I0 = clamp(f.intensity, 0, 1); if (typeof f.wind === 'number') wind = clamp(f.wind, 0, 1); if (f.sheltered != null) shel = +f.sheltered; S.src = 'forced'; U.src = 'forced'; }
    if (ty === 'clear') I0 = 0;
    // ease intensity so rain swells and fades over a few seconds instead of switching
    inten += (I0 - inten) * Math.min(1, dt / (I0 > inten ? 3 : 3.2)); if (ty === 'clear' && inten < 0.01) inten = 0;
    if (ty !== 'rain') stormT = 0; stormK += (stormT - stormK) * Math.min(1, dt / (stormT > stormK ? 4 : 6)); if (stormK < 0.005) stormK = 0; S.storm = stormK;   // eased: a storm builds over a few seconds and eases back to plain rain
    S.type = ty === 'clear' && inten > 0.02 ? prevType : ty; S.inten = S.type === 'clear' ? 0 : inten; if (S.type !== 'clear') prevType = S.type;
    try { const y = P ? P.y : 0, sea = typeof SEA === 'number' ? SEA : 41; S.highland = clamp((y - sea - 14) / 40, 0, 1); } catch (_) {}
    if (ty === 'snow' || S.snowLine) S.highland = Math.max(S.highland, ty === 'snow' ? 0.75 : 0.6);
    const typeWind = ty === 'mist' ? 0.08 + 0.12 * inten : ty === 'rain' ? 0.22 + 0.6 * inten + 0.15 * stormT : ty === 'snow' ? 0.3 + 0.65 * inten : ty === 'sand' ? 0.55 + 0.45 * inten : 0.1 + 0.3 * S.highland;
    S.wind = wind != null ? wind : typeWind;
    if (shel == null) { const rc = g('rainCover'); shel = typeof rc === 'number' ? rc : (WIN.__c216 && WIN.__c216.cov) || 0; }
    S.shel = clamp(+shel || 0, 0, 1);
    const ck = g('caveK'); S.cave = typeof ck === 'number' ? clamp(ck, 0, 1) : 0;
    const wet = WIN.__rainWet; S.wet = typeof wet === 'number' && isFinite(wet) ? clamp(wet, 0, 1) : 0;
    const isNight = g('isNight'), daylight = g('daylight'); S.night = U.forced && U.forced.night != null ? !!U.forced.night : (typeof isNight === 'boolean' ? isNight : typeof daylight === 'number' ? daylight < 0.3 : false);
    if (U.forced && typeof U.forced.wet === 'number') S.wet = clamp(U.forced.wet, 0, 1);
    if (typeof S.windDir === 'number') { try { const cam = g('camera'); if (cam && cam.getWorldDirection) { const v = cam.getWorldDirection(new (g('THREE').Vector3)()), h = Math.hypot(v.x, v.z) || 1;
        // windDir is where the wind blows to (atan2(z, x)); the gust is heard from where it comes from; your right is (-fz, fx)
        S.windPan = clamp((Math.cos(S.windDir) * v.z - Math.sin(S.windDir) * v.x) / h, -1, 1); } } catch (_) {} }
    S.synthBirds = !WIN.__bird1377 || !!WIN.__bird1377.off || !!WIN.__noBird1377;
    return S; }
  // the older rain layers: held at 0 while this runs (the code stays; turning this off gives them back)
  function duckOld(on) { U.oldQuiet = on ? 1 : 0; try { const W = WIN.__wx1222; if (W && typeof W.RB_LEVEL === 'number') { if (on) { if (rbOrig == null) rbOrig = W.RB_LEVEL; if (W.RB_LEVEL !== 0) { W.RB_LEVEL = 0; U.ducked++; } } else if (rbOrig != null) { W.RB_LEVEL = rbOrig; rbOrig = null; } } } catch (e) { ERR('duck', e); }
    try { const ro = g('roofOut'), master = g('master'); if (ro) { if (on && !roofCut) { ro.disconnect(); roofCut = 1; } else if (!on && roofCut && master) { ro.connect(master); roofCut = 0; } } } catch (e) { ERR('roof', e); } }
  function engine() { const AC = g('AC'), master = g('master'); if (!AC || !master) return null; if (E && eAC === AC) return E;
    try { E = Engine(AC, master, {low: LOW, seed: (Date.now() & 0xffff) + 1}); eAC = AC; U.E = E; } catch (e) { ERR('engine', e); E = null; } return E; }
  let fadeOut = 0, pumping = 0;
  // build the noise textures in small slices (about 8 ms every 40 ms) so a phone never stalls; not while hidden, muted or in GlenTheftAuto
  function pump() { try { if (genI >= ORDER.length || !E) { pumping = 0; return; } const why = U.why;
      if (why === '' || why === 'paused' || why === 'menu' || why === 'dead') { const k = ORDER[genI], t0 = performance.now(); if (E.prepSlice(k, LOW ? 6 : 8)) { U.gen.push(k); genI++; } U.genMs = Math.max(U.genMs || 0, Math.round(performance.now() - t0)); }
    } catch (e) { ERR('pump', e); genI++; } setTimeout(pump, 40); }
  function tick() {
    try {
      const now = performance.now() / 1000, dt = last ? Math.min(0.5, now - last) : 0.1; last = now;
      const why = gate(); U.why = why;
      const S = sense(dt); U.S = S;
      const e = engine(); if (!e) return;
      const AC = e.ctx; if (AC.state !== 'running') return;
      duckOld(true);
      // build the noise textures a piece at a time so a phone never stalls
      if (!pumping && genI < ORDER.length) { pumping = 1; pump(); }
      if (why) { U.active = 0; e.out.gain.setTargetAtTime(0, AC.currentTime, 0.12); if (e.awake || e.cr) { fadeOut += dt; if (fadeOut > 1.2) { e.sleep(); U.awake = 0; } } return; }
      fadeOut = 0; if (!e.ready()) return;
      // the looping beds (rain, wind, sand) only run when they have something to say; drips and insects are one-shots
      const needLoops = !((S.type === 'clear' || (S.type === 'mist' && S.inten < 0.01)) && S.inten < 0.01 && S.highland < 0.25 && S.wind < 0.25);
      if (needLoops) idleT = 0; else idleT += dt;
      if (idleT > 6 && e.awake) e.sleep(true);
      if (!e.awake && idleT <= 6) { if (!e.wake()) return; }
      if (e.out.gain.value < 0.99) e.out.gain.setTargetAtTime(1, AC.currentTime, 0.6);
      e.update(S, AC.currentTime + 0.02, dt, idleT <= 6); U.active = 1; U.awake = e.awake ? 1 : 0; U.lv = e.lv; U.n = e.n;
    } catch (e) { ERR('tick', e); } }
  // thunder: the synthesised one replaces the recorded one while this runs (the old code stays and plays when this is off)
  function thunderAt(dist, delay, o) { const e = engine(); if (!e || gate()) return false; const AC = e.ctx; if (AC.state !== 'running') return false;
    if (!e.awake && e.ready()) { e.wake(); e.out.gain.setValueAtTime(1, AC.currentTime); }
    const ok = e.thunder(dist, AC.currentTime + Math.max(0, delay || 0), o); if (ok) U.thunders++; return ok; }
  try { const ps = WIN.playSound || (typeof playSound === 'function' ? playSound : null);
    if (ps && !ps.__wamb) { const wrapped = function (kind, vol) { try { if (kind === 'thunder' && !WIN.__noWeatherAmb) {
            if (performance.now() < swallowUntil) { U.swallowed++; return; }   // already played from the lightning event
            const v = vol == null ? 1 : +vol, d = clamp((1.2 - v) * 60, 2, 70); if (thunderAt(d, 0, {near: v > 0.7, vol: v})) return; } } catch (e) { ERR('ps', e); } return ps.apply(this, arguments); };
      wrapped.__wamb = 1; playSound = wrapped; try { WIN.playSound = wrapped; } catch (_) {} } } catch (e) { ERR('wrap', e); }
  // GLX-RAIN1500 lightning event {distance (blocks = metres, ~20-400), intensity 0-1}: the flash is now, the thunder comes distance / 340 s later;
  // near (< 80) cracks then rumbles, far rolls low; the game's own thunder call for the same strike is skipped
  try { WIN.addEventListener('glencraft-lightning', ev = function (e) { try { U.lightningEv++; const dt0 = (e && e.detail) || {}, d = clamp(+dt0.distance || 120, 1, 600), inI = typeof dt0.intensity === 'number' ? clamp(dt0.intensity, 0, 1) : 0.8;
      const delay = d / 340; U.lastEv = {d: Math.round(d), delay: +delay.toFixed(2), inten: inI}; if (thunderAt(d, delay, {near: d < 80, inten: inI})) swallowUntil = performance.now() + 1000 * (Math.max(delay, 2.6) + 3); } catch (er) { ERR('ev', er); } }); } catch (e) { ERR('listen', e); }
  // the recorded day birds keep to clear weather (no song in a downpour, a blizzard or a sandstorm)
  let bw = 0; function wrapBirds() { try { const B = WIN.__bird1377; if (!B || bw || typeof B.play !== 'function') return; const p0 = B.play; bw = 1;
      B.play = function () { try { const S = U.S; if (S && !WIN.__noWeatherAmb && (S.type === 'snow' || S.type === 'sand' || (S.type === 'rain' && S.inten > 0.3) || (S.type === 'mist' && Math.random() < 0.5))) { U.birdSkip++; return; } } catch (_) {} return p0.apply(this, arguments); }; } catch (e) { ERR('birds', e); } }
  U.force = o => { U.forced = o ? Object.assign({}, U.forced || {}, o) : null; return U.forced; };
  U.thunder = (d, delay) => thunderAt(d == null ? 10 : d, delay || 0);
  U.status = () => ({ver: VER, on: U.on, off: U.off, why: U.why, src: U.src, active: U.active, awake: U.awake, S: U.S && {type: U.S.type, inten: +U.S.inten.toFixed(2), wind: +U.S.wind.toFixed(2), shel: +U.S.shel.toFixed(2), wet: +U.S.wet.toFixed(2), night: U.S.night, highland: +U.S.highland.toFixed(2)}, lv: U.lv, n: U.n, storm: U.S ? +(U.S.storm || 0).toFixed(2) : 0, stormLayers: E && E.hasStorm ? +E.hasStorm() : 0, lastTh: E && E.lastTh || null, oldQuiet: U.oldQuiet, gen: U.gen.slice(), thunders: U.thunders, swallowed: U.swallowed, ducked: U.ducked, birdSkip: U.birdSkip, err: U.err});
  U.disable = () => { U.forced = null; try { clearInterval(U.iv); } catch (_) {} try { if (E) { E.out.gain.setTargetAtTime(0, E.ctx.currentTime, 0.1); setTimeout(() => { try { E.sleep(); } catch (_) {} }, 500); } } catch (_) {} duckOld(false); WIN.__noWeatherAmb = 1; U.on = 0; U.oldQuiet = 0; };
  U.on = 1; U.iv = setInterval(() => { wrapBirds(); tick(); }, 100); U.tick = tick;
  try { document.addEventListener('visibilitychange', tick); } catch (_) {}
})(typeof window !== 'undefined' ? window : this);
