/* GLX-PFOLEY (v__VER__, Muzic): player foley. Footsteps on grass, stone, wood, sand, snow and water, a kilt and cloth rustle,
   a quiet sporran and buckle jingle, jump (push-off, cloth and a short breath of effort), landings (thud scaled by how far you
   fell, the surface, and the second foot settling) and breathing that builds the longer you sprint and calms down after.
   How it is built (the way big games layer foley): every step is a surface layer (6 recorded takes per surface, never the same
   take twice in a row, pitch +-5% and level +-2 dB jitter, panned a touch left or right per foot) + a soft heel weight layer
   (harder on stone and wood, more when running) + a kilt rustle that lags the foot by 20-60 ms + the odd jingle. Walk / run speed
   drives level, brightness (playback rate) and how often the cloth and jingle join in; crouching is quieter. On wet ground after
   rain a faint splash joins; in shallow water you wade.
   Sounds: CC0 recordings (Fantozzi stone and sand steps, Kenney wood steps, cloth, coins and belt, Corsica_S snow steps,
   rubberduck water splashes; see CREDITS.md) plus layers rendered in code (grass blade crush, heel weight, landing thud,
   breaths); one small mono OGG sprite (tools/playerfoley-source, sfx/foley) embedded here so it works offline, decoded once
   on the first move. No ripped game audio.
   Light on the phone: no per-frame work (one 100 ms timer), at most 8 voices (6 on low-end devices), the oldest voice is cut
   when full, cloth / jingle are skipped before a surface layer is, nothing plays while hidden, paused, on menus, in
   GlenTheftAuto or with the SFX volume at 0.
   Triggers: window.__glxAniHooks 'footstep' (one per foot from the Animations gait clock, so it carries over to the new rig)
   and 'land'. When the hooks are not giving footsteps (no gait / older rig), the game's own 1.6 m step timer drives it instead.
   The old step / jump / land sounds (playSound 'step', 'jump', 'land', REAL_MAT) are not deleted: they are skipped only while
   this runs and come straight back with the off switches, while it is still loading, or in mud (the mud squelch keeps its own).
   Off: window.__noPlayerFoley = 1 (any time), ?noPlayerFoley=1, or localStorage.noPlayerFoley = '1'.
   Stats / test: window.__playerFoley.status(), .test.step(surface, speed), .test.jump(), .test.land(impact), .test.exert(0-1). */
(function playerFoley(WIN) {
  'use strict';
  const VER = '__VER__';
  let lsOff = false;
  try { lsOff = !!(WIN.localStorage && WIN.localStorage.getItem('noPlayerFoley') === '1'); } catch (_) {}
  const qs = (typeof location !== 'undefined' && location.search) || '';
  const OFF = !!(WIN.__noPlayerFoley || /[?&]noPlayerFoley(=1|=true|&|$)/i.test(qs) || lsOff);
  const U = WIN.__playerFoley = {ver: VER, on: 0, off: OFF ? 1 : 0, err: null, ready: 0, why: 'init', src: 'none', voices: 0, maxVoices: 0, peakVoices: 0,
    n: {step: 0, hookStep: 0, fallbackStep: 0, jump: 0, land: 0, breath: 0, cloth: 0, jingle: 0, swallowed: 0, passed: 0, stolen: 0}, exert: 0, decodeMs: 0, last: null};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 300); };
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const BANK_MAP = __BANK_MAP__;
  const BANK_B64 = '__BANK_B64__';
  U.map = BANK_MAP;

  /* ---------------- engine: plays sprite slices; works in an AudioContext or an OfflineAudioContext (previews, tests) ---------------- */
  function Engine(ctx, dest, opt) {
    opt = opt || {};
    let R = opt.rand || Math.random;
    const MAX = opt.max || 8, E = {ctx, buf: null, n: 0, max: MAX, act: [], stolen: 0, peak: 0};
    const out = ctx.createGain(); out.gain.value = opt.gain == null ? 0.22 : opt.gain; out.connect(dest); E.out = out;   // 0.22: about 2-3 dB above the old REAL_MAT steps at the same SFX volume
    const pans = {};
    function bus(p) { if (!p || !ctx.createStereoPanner) return out; const k = p > 0 ? 'r' : 'l'; if (!pans[k]) { const s = ctx.createStereoPanner(); s.pan.value = p > 0 ? 0.08 : -0.08; s.connect(out); pans[k] = s; } return pans[k]; }
    const FAM = {}; for (const k in BANK_MAP) { const f = k.replace(/\d+$/, ''); (FAM[f] || (FAM[f] = [])).push(k); }
    const lastPick = {};
    function pick(fam) { const a = FAM[fam]; if (!a || !a.length) return null; if (a.length === 1) return a[0]; let i = (R() * a.length) | 0; if (a[i] === lastPick[fam]) i = (i + 1 + ((R() * (a.length - 1)) | 0)) % a.length; lastPick[fam] = a[i]; return a[i]; }
    function prune(now) { const a = E.act; for (let i = a.length - 1; i >= 0; i--) if (a[i].end <= now) a.splice(i, 1); }
    // prio 2 = surface / land, 1 = heel / breath, 0 = cloth / jingle (skipped first when the pool is nearly full)
    function play(fam, when, gain, rate, pan, prio) {
      if (!E.buf || !(gain > 0.002)) return null;
      const name = pick(fam); if (!name) return null; const seg = BANK_MAP[name];
      const t = Math.max(ctx.currentTime, when); prune(t);   // voices that will have ended by the time this one starts are free
      if (E.act.length >= MAX - (prio === 0 ? 2 : prio === 1 ? 1 : 0)) {
        if (prio === 0) return null;
        const v = E.act.shift(); try { v.g.gain.setTargetAtTime(0, t, 0.008); v.s.stop(t + 0.04); } catch (_) {} E.stolen++;
      }
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = E.buf; s.playbackRate.value = rate; g.gain.value = gain;
      s.connect(g); g.connect(bus(pan)); s.start(t, seg[0], seg[1]);
      const v = {s, g, end: t + seg[1] / rate + 0.01}; E.act.push(v); s.onended = () => { try { g.disconnect(); } catch (_) {} };
      E.n++; if (E.act.length > E.peak) E.peak = E.act.length; return v;
    }
    const J = (db) => Math.pow(10, ((R() * 2 - 1) * db) / 20);   // level jitter
    const P = (c) => 1 + (R() * 2 - 1) * c;                       // pitch jitter
    // surface balance (calibrated in tests/vpfoley-foley.mjs against the old REAL_MAT step at the same SFX volume)
    const SURF = {grass: 0.62, stone: 0.5, wood: 0.56, sand: 0.6, snow: 0.6, water: 0.6};
    const HARD = {stone: 1, wood: 0.9, grass: 0.45, sand: 0.3, snow: 0.35, water: 0.15};
    E.step = (surf, speed, foot, when, o) => {
      o = o || {}; surf = SURF[surf] ? surf : 'stone';
      const k = clamp((speed - 1.5) / 4.3, 0, 1), crouch = 1 - 0.55 * (o.crouch || 0), lvl = (0.55 + 0.45 * k) * crouch * (o.vol == null ? 1 : o.vol);
      const pan = foot ? -1 : 1, t = when;
      play(surf, t, SURF[surf] * lvl * J(2), P(0.05) * (1 + 0.035 * k), pan, 2);
      play('heel', t, 0.42 * HARD[surf] * (0.45 + 0.75 * k) * crouch * J(2.5), P(0.06), 0, 1);
      if (o.wade) play('water', t + 0.01, (0.5 + 0.35 * k) * J(2), P(0.06) * 0.92, pan, 2);
      else if (o.wet > 0.35 && surf !== 'water' && surf !== 'snow' && R() < 0.75) play('water', t + 0.004, 0.13 * o.wet * lvl * J(3), P(0.08) * 1.15, pan, 0);
      if (R() < 0.45 + 0.5 * k) { play('cloth', t + 0.02 + R() * 0.04, (0.13 + 0.2 * k) * crouch * J(3), P(0.08), 0, 0); E.cloth = (E.cloth || 0) + 1; }
      if (R() < 0.2 + 0.4 * k) { play('jingle', t + 0.03 + R() * 0.05, (0.05 + 0.06 * k) * J(4), P(0.07), 0, 0); E.jingle = (E.jingle || 0) + 1; }
    };
    E.jump = (surf, when, ex) => {
      surf = SURF[surf] ? surf : 'stone';
      play(surf, when, SURF[surf] * 0.75 * J(2), P(0.04) * 1.04, 0, 2);
      play('cloth', when + 0.015, 0.45 * J(2), P(0.06) * 1.05, 0, 0);
      if (R() < 0.45 + 0.5 * (ex || 0)) play('eff', when + 0.01, (0.24 + 0.2 * (ex || 0)) * J(2), P(0.04), 0, 1);
    };
    E.land = (surf, impact, when, o) => {
      o = o || {}; surf = SURF[surf] ? surf : 'stone'; const im = clamp(impact, 0, 1), L = 1.8;
      play(surf, when, L * SURF[surf] * (0.6 + 0.55 * im) * J(1.5), P(0.03) * (0.96 - 0.06 * im), 0, 2);
      play('heel', when, L * 0.5 * (0.5 + 0.8 * im) * J(2), P(0.05) * 0.9, 0, 1);
      if (im > 0.3) play('landb', when, L * 0.85 * Math.pow((im - 0.3) / 0.7, 1.1) * J(1.5), P(0.04), 0, 2);
      if (o.wade) play('water', when + 0.005, L * 0.8 * (0.6 + 0.4 * im), P(0.05) * 0.85, 0, 2);
      play('cloth', when + 0.03, L * (0.22 + 0.2 * im) * J(2), P(0.06) * 0.95, 0, 0);
      if (R() < 0.4 + 0.5 * im) play('jingle', when + 0.04, L * (0.06 + 0.08 * im) * J(3), P(0.06), 0, 0);
      // the second foot settles a beat later
      play(surf, when + 0.07 + R() * 0.05, L * SURF[surf] * (0.22 + 0.15 * im) * J(2), P(0.05), 1, 2);
    };
    E.breath = (inhale, when, ex) => play(inhale ? 'bin' : 'bout', when, (inhale ? 0.55 : 1) * (0.05 + 0.2 * Math.pow(ex, 1.3)) * J(1.5), P(0.04) * (1 + 0.03 * ex), 0, 1);
    E.setRand = f => { R = f; };
    E.play = play;
    E.voices = () => { prune(ctx.currentTime); return E.act.length; };
    E.families = FAM;
    return E;
  }
  U.Engine = Engine;
  U.bankBytes = () => { const bin = atob(BANK_B64), n = bin.length, b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = bin.charCodeAt(i); return b.buffer; };
  if (OFF) { U.why = 'off'; return; }

  /* ---------------- runtime: read the game, drive the engine ---------------- */
  const LOW = (() => { try { return !!((typeof touchMode !== 'undefined' && touchMode) || (typeof PERF !== 'undefined' && PERF) || (navigator.deviceMemory && navigator.deviceMemory <= 3)); } catch (_) { return false; } })();
  U.low = LOW ? 1 : 0; U.maxVoices = LOW ? 6 : 8;
  const GET = {}; const g = k => { try { return (GET[k] || (GET[k] = Function('return typeof ' + k + " !== 'undefined' ? " + k + ' : undefined;')))(); } catch (_) { return undefined; } };
  const scrOn = id => { try { const el = document.getElementById(id); return !!(el && el.classList.contains('on')); } catch (_) { return false; } };
  function inGta() { try { const G = WIN.__gta1524; if (G && (G.choice === 'gta' || G.active || G.paused)) return true; } catch (_) {} return scrOn('scr-gta') || scrOn('scr-gta-load') || !!(document.body && document.body.classList.contains('gta1524')); }
  function gate() {
    if (WIN.__noPlayerFoley) return 'off';
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return 'hidden';
    if (inGta()) return 'gta'; if (!g('started')) return 'menu'; if (g('paused')) return 'paused'; if (g('dead')) return 'dead';
    const SET = g('SET'); if (!SET || !(Number(SET.sfx) > 0)) return 'sfx0';
    return '';
  }
  let E = null, eAC = null, decoding = 0, failed = 0;
  function engine() {
    const AC = g('AC'), master = g('master'); if (!AC || !master) return null;
    if (E && eAC === AC) return E.buf ? E : null;
    if (decoding || failed > 2) return null;
    try {
      const e = Engine(AC, master, {max: U.maxVoices}); decoding = 1; const t0 = performance.now();
      const done = b => { decoding = 0; e.buf = b; E = e; eAC = AC; U.ready = 1; U.decodeMs = Math.round(performance.now() - t0); U.E = e; };
      const fail = er => { decoding = 0; failed++; ERR('decode', er); };
      const p = AC.decodeAudioData(U.bankBytes(), done, fail); if (p && p.catch) p.catch(fail);
    } catch (er) { decoding = 0; failed++; ERR('engine', er); }
    return null;
  }
  // which surface is under the feet (and is the player wading)
  const T0 = () => g('T') || {};
  let SURF_OF = null;
  function buildSurf() {
    const T = T0(); const m = Object.create(null);
    for (const k in T) { const id = T[k]; if (typeof id !== 'number') continue;
      if (/SNOW|POWDER/.test(k)) m[id] = 'snow';
      else if (/WATER/.test(k)) m[id] = 'water';
      else if (/^(SAND|REDSAND|RED_SAND|GRAVEL|SOULSAND)$/.test(k)) m[id] = 'sand'; }
    SURF_OF = m;
  }
  function surfOf(id) {
    if (!SURF_OF) buildSurf(); const s = SURF_OF[id]; if (s) return s;
    try { const mo = g('matOf'); if (typeof mo === 'function') { const t = mo(id);
      if (t === 'grass' || t === 'dirt' || t === 'leaves' || t === 'wool') return 'grass';
      if (t === 'wood') return 'wood'; if (t === 'sand') return 'sand'; return 'stone'; } } catch (_) {}
    return 'stone';
  }
  function blk(x, y, z) { try { const gb = g('getB'); return typeof gb === 'function' ? gb(Math.floor(x), Math.floor(y), Math.floor(z)) | 0 : 0; } catch (_) { return 0; } }
  function here() {
    const P = g('P'), T = T0(); const o = {id: 0, surf: 'stone', wade: 0, mud: 0};
    if (!P) return o;
    o.id = blk(P.x, P.y - 0.15, P.z); const feet = blk(P.x, P.y + 0.1, P.z);
    if (T.WATER != null && (feet === T.WATER || feet === T.WATERB)) o.wade = 1;
    if (T.MUD != null && o.id === T.MUD) o.mud = 1;
    o.surf = surfOf(o.id); if (o.surf === 'water') { o.surf = 'sand'; o.wade = 1; }
    return o;
  }
  function wet() { try { const w = +WIN.__rainWet; return isFinite(w) ? clamp(w, 0, 1) : 0; } catch (_) { return 0; } }
  function crouch() { try { const S = WIN.__aniState; return S && S.crouch ? S.crouch : (g('sneakHeld') ? 1 : 0); } catch (_) { return 0; } }
  function speedNow() { try { const S = WIN.__aniState; if (S && S.speed > 0) return S.speed; } catch (_) {} return g('sprinting') ? 5.8 : 4.3; }
  function tpVol() { try { const S = WIN.__aniState; if (S && S.fp === 0 && WIN.__aniStateMeta && WIN.__aniStateMeta.on) return 0.85; } catch (_) {} return 1; }

  let lastHookStep = -1e9, lastStep = -1e9, lastLand = -1e9, exert = 0, nextBreath = 0, inhaleNext = 0;
  const nowS = () => performance.now() / 1000;
  function live() { if (WIN.__noPlayerFoley) { U.why = 'off'; return null; } const why = gate(); U.why = why || 'live'; if (why) return null; const e = engine(); if (!e || e.ctx.state !== 'running') return null; return e; }
  function doStep(e, speed, foot, src) {
    const t = nowS(); if (t - lastStep < 0.12) return true; const h = here(); if (h.mud) return false;
    lastStep = t; e.step(h.surf, speed, foot, e.ctx.currentTime + 0.005, {crouch: crouch(), wade: h.wade, wet: wet(), vol: tpVol()});
    U.n.step++; U.n[src]++; U.last = {surf: h.surf, wade: h.wade, speed: +(+speed).toFixed(2), src}; return true;
  }
  function doLand(e, impact) {
    const t = nowS(); if (t - lastLand < 0.25) return true; const h = here(); if (h.mud) return false;
    lastLand = t; lastStep = t; e.land(h.surf, impact, e.ctx.currentTime + 0.004, {wade: h.wade}); U.n.land++; return true;
  }
  // hooks: one footstep per foot from the gait clock, and landings with their impact
  let hooked = 0;
  function hook() {
    if (hooked) return; const H = WIN.__glxAniHooks; if (!H || typeof H.on !== 'function') return; hooked = 1; U.src = 'hooks';
    H.on('footstep', function (p) { try { lastHookStep = nowS(); const e = live(); if (!e) return; doStep(e, p && p.speed > 0 ? p.speed : speedNow(), p && p.foot, 'hookStep'); } catch (er) { ERR('hstep', er); } });
    H.on('land', function (p) { try { const e = live(); if (!e) return; const im = p ? +p.impact || 0 : 0; if (im > 0.15) doLand(e, Math.max(im * 0.3, clamp((Math.min(1, im * 10 / 14) - 0.25) / 0.75, 0, 1))); } catch (er) { ERR('hland', er); } });   // same scale as the game's land call (impact = fall speed / 10, land volume = fall speed / 14)
  }
  // the old sounds: skipped only while this plays the new one
  function wrap() {
    try { const ps = WIN.playSound || (typeof playSound === 'function' ? playSound : null);
      if (!ps || ps.__pfoley) return !!ps;
      const w = function (kind, vol, pan, mat) {
        try { if (kind === 'step' || kind === 'jump' || kind === 'land') { const e = live();
          if (e) {
            if (kind === 'step') { if (nowS() - lastHookStep < 1.0) { U.n.swallowed++; return; } if (doStep(e, speedNow(), (U.n.step & 1), 'fallbackStep')) { U.n.swallowed++; return; } }
            else if (kind === 'jump') { const h = here(); if (!h.mud) { e.jump(h.surf, e.ctx.currentTime + 0.004, exert); exert = Math.min(1, exert + 0.03); U.n.jump++; U.n.swallowed++; return; } }
            else { if (doLand(e, vol == null ? 0.45 : clamp((+vol - 0.25) / 0.75, 0.05, 1))) { U.n.swallowed++; return; } }
          }
          U.n.passed++; } } catch (er) { ERR('ps', er); }
        return ps.apply(this, arguments);
      };
      w.__pfoley = 1; w.__orig = ps;
      try { playSound = w; } catch (_) {} try { WIN.playSound = w; } catch (_) {}
      return true;
    } catch (er) { ERR('wrap', er); return false; }
  }
  // breathing: exertion builds over ~14 s of sprinting and settles over ~9 s after; breaths quicken and deepen with it
  let lastT = 0;
  function tick() {
    try {
      hook(); if (!U.wrapped) U.wrapped = wrap() ? 1 : 0;
      const t = nowS(), dt = lastT ? clamp(t - lastT, 0, 0.5) : 0.1; lastT = t;
      const e = live(); U.voices = E ? E.voices() : 0; U.peakVoices = E ? E.peak : 0; U.n.stolen = E ? E.stolen : 0; if (E) { U.n.cloth = E.cloth || 0; U.n.jingle = E.jingle || 0; }
      const P = g('P'); let run = 0;
      try { run = g('sprinting') && P && P.onGround && !g('flying') && !g('swimming') ? 1 : 0; } catch (_) {}
      if (U.forceEx != null) exert = U.forceEx; else exert = clamp(exert + (run ? dt / 14 : -dt / 9), 0, 1);
      U.exert = +exert.toFixed(3);
      if (!e) { nextBreath = 0; return; }
      if (exert > 0.18) {
        const ct = e.ctx.currentTime; if (!nextBreath || nextBreath < ct - 1) nextBreath = ct + 0.05;
        if (nextBreath < ct + 0.15) { const per = 1.6 - 0.88 * exert;
          e.breath(inhaleNext, nextBreath, exert); U.n.breath++;
          nextBreath += inhaleNext ? per * 0.52 : per * 0.48; inhaleNext = inhaleNext ? 0 : 1; }
      } else { nextBreath = 0; inhaleNext = 0; }
    } catch (er) { ERR('tick', er); }
  }
  U.status = () => ({ver: VER, on: U.on, off: U.off, why: U.why, ready: U.ready, src: U.src, hooked, wrapped: U.wrapped, low: U.low, voices: U.voices, maxVoices: U.maxVoices, peakVoices: U.peakVoices, exert: U.exert, decodeMs: U.decodeMs, n: U.n, last: U.last, err: U.err});
  U.test = {
    step: (s, sp) => { const e = live(); if (!e) return false; e.step(s || 'grass', sp == null ? 4.3 : sp, U.n.step & 1, e.ctx.currentTime + 0.01, {}); U.n.step++; return true; },
    jump: (s) => { const e = live(); if (!e) return false; e.jump(s || 'grass', e.ctx.currentTime + 0.01, exert); return true; },
    land: (im, s) => { const e = live(); if (!e) return false; e.land(s || 'grass', im == null ? 0.6 : im, e.ctx.currentTime + 0.01, {}); return true; },
    exert: v => { U.forceEx = v == null ? null : clamp(+v, 0, 1); return U.forceEx; }
  };
  U.disable = () => { WIN.__noPlayerFoley = 1; U.on = 0; };
  U.on = 1; U.iv = setInterval(tick, 100); U.tick = tick; tick();
})(typeof window !== 'undefined' ? window : this);
