/* glx-crisp-foley-v1.js - Glencraft crisp micro-foley & light/ambient detail sounds.
 * Event-driven: subscribes to Visualz lighting/visual hooks and Animations events.
 * Guardrails: max 6 concurrent voices, 3 nearest light fixtures within 18 blocks,
 * per-event cooldowns, no animation-frame loops, same-origin asset loads only,
 * graceful no-op when hooks are missing, respects SFX volume, pause, hidden tab, indoor.
 * Off switches: window.__noCrispFoleyV1, ?noCrispFoleyV1=1, localStorage.glen_noCrispFoleyV1 === '1'.
 */
(function (W) {
  'use strict';
  if (W.__glxCrispFoleyV1 && W.__glxCrispFoleyV1.version) return;

  var VERSION = '1.0.0';
  var MAX_VOICES = 6;
  var MAX_LIGHT_LOOPS = 3;
  var LIGHT_RADIUS = 18;
  var TICK_MS = 250;

  function now() { return (W.performance && W.performance.now) ? W.performance.now() : Date.now(); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function truthy(v) { return v === true || v === 1 || v === '1' || v === 'true'; }
  function g(n) { try { return (0, eval)('typeof ' + n + ' !== "undefined" ? ' + n + ' : undefined'); } catch (_) { return undefined; } }
  function queryFlag(name) {
    try {
      var q = W.location && W.location.search ? String(W.location.search).replace(/^\?/, '') : '';
      var parts = q.split('&');
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        var at = parts[i].indexOf('=');
        var k = at < 0 ? parts[i] : parts[i].slice(0, at);
        var v = at < 0 ? '1' : parts[i].slice(at + 1);
        if (k.toLowerCase() !== name.toLowerCase()) continue;
        v = String(v).toLowerCase();
        if (v === '' || v === '1' || v === 'true') return true;
      }
    } catch (_) {}
    return false;
  }
  function stored(key) {
    try {
      var ls = W.localStorage;
      if (!ls) return false;
      var v = typeof ls.getItem === 'function' ? ls.getItem(key) : ls[key];
      return v === '1';
    } catch (_) { return false; }
  }
  function disabled() {
    return truthy(W.__noCrispFoleyV1) || queryFlag('noCrispFoleyV1') || stored('glen_noCrispFoleyV1');
  }

  var stats = {
    version: VERSION, disabled: false, played: 0, blockedCooldown: 0, blockedBudget: 0, blockedMuted: 0,
    blockedUnloaded: 0, loopsStarted: 0, lightFixturesAudible: 0, events: {}, errors: 0, loads: 0, loadFails: 0,
    subscribed: [], shellBound: false, lightBound: false, ticks: 0
  };

  var api = W.__glxCrispFoleyV1 = {
    version: VERSION,
    stats: function () { stats.activeVoices = voices ? voices.length : 0; stats.loops = loops ? Object.keys(loops).length : 0; return JSON.parse(JSON.stringify(stats)); },
    play: function (name, opts) { return play(name, opts || {}); },
    setBase: function (b) { if (typeof b === 'string' && b) base = b; return base; },
    refresh: function () { tick(); return api.stats(); },
    stopAll: stopAll,
    files: null
  };

  if (disabled()) { stats.disabled = true; return; }

  // ------------------------------------------------------------ asset list
  var FILES = [
    'light_fluorescent_hum_50hz', 'light_fluorescent_flicker_01', 'light_fluorescent_flicker_02', 'light_fluorescent_flicker_03',
    'light_arc_spark_01', 'light_arc_spark_02', 'light_arc_spark_03', 'light_neon_buzz', 'light_streetlamp_hum',
    'light_streetlamp_dip_01', 'light_streetlamp_dip_02', 'mall_skylight_rain_draft', 'lava_simmer_crackle', 'pap_weapon_shimmer',
    'low_hp_heartbeat', 'survival_aurora_shimmer', 'survival_yew_mist_leaves', 'survival_bloodstorm_rumble',
    'mech_mag_out_01', 'mech_mag_out_02', 'mech_mag_in_01', 'mech_mag_in_02', 'mech_bolt_rack_01', 'mech_bolt_rack_02',
    'mech_slide_snap_01', 'mech_slide_snap_02', 'mech_shell_feed_01', 'mech_shell_feed_02', 'mech_shotgun_pump',
    'mech_revolver_cylinder_click', 'mech_raygun_cell_eject', 'mech_raygun_cell_seat', 'mech_hot_barrel_sizzle',
    'barricade_wood_grip', 'barricade_wood_strain_creak_01', 'barricade_wood_strain_creak_02',
    'barricade_wood_snap_clatter_01', 'barricade_wood_snap_clatter_02', 'barricade_repair_thwack_01', 'barricade_repair_thwack_02',
    'pap_gear_idle', 'pap_gear_grind_upgrade', 'perk_vending_hum', 'perk_dispense_double_knock',
    'zombie_swipe_whoosh_01', 'zombie_swipe_whoosh_02', 'dog_paw_gallop_01', 'dog_paw_gallop_02',
    'gore_head_pop_crisp', 'gore_limb_detach_thud', 'gore_zone_hit_01', 'gore_zone_hit_02',
    'surv_wade_drag_01', 'surv_wade_drag_02', 'surv_drop_thud_heavy', 'surv_bow_draw_creak', 'surv_shield_parry_clang',
    'surv_hotbar_rustle_01', 'surv_hotbar_rustle_02'
  ];
  api.files = FILES.slice();

  function detectBase() {
    if (typeof W.__glxCrispFoleyBase === 'string' && W.__glxCrispFoleyBase) return W.__glxCrispFoleyBase;
    try {
      var D = W.document;
      var s = D && D.currentScript;
      if (s && s.src) return s.src.replace(/[^\/]*$/, '') + 'audio/';
    } catch (_) {}
    return 'assets/crisp-foley/audio/';
  }
  var base = detectBase();
  if (!/\/$/.test(base)) base += '/';

  function sameOrigin(u) {
    if (/^(data:audio\/|blob:)/i.test(u)) return true;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.indexOf('//') === 0) {
      try {
        var url = new URL(u, W.location && W.location.href);
        var L = W.location;
        return !!(L && url.protocol === L.protocol && url.host === L.host);
      } catch (_) { return false; }
    }
    return true;
  }

  // ------------------------------------------------------------ audio graph
  var ctx = null, master = null, indoorLP = null, voices = [], loops = {}, buffers = {}, loading = {}, failed = {};

  function zombiesAudio() {
    try {
      var Z = W.__glxZombies;
      if (Z && Z.active && Z.context && Z.context.audio && Z.context.audio.context) return Z.context.audio;
    } catch (_) {}
    return null;
  }
  function zombiesActive() {
    try { var Z = W.__glxZombies; return !!(Z && Z.active); } catch (_) { return false; }
  }
  function findContext() {
    var za = zombiesAudio();
    if (za && za.context && za.context.state !== 'closed') return { ctx: za.context, out: za.sfx || za.context.destination };
    var AC = g('AC');
    if (AC && AC.createGain && AC.state !== 'closed') {
      var m = g('master');
      return { ctx: AC, out: (m && m.context === AC) ? m : AC.destination };
    }
    if (W.AC && W.AC.createGain) return { ctx: W.AC, out: W.AC.destination };
    return null;
  }
  var outNode = null;
  function ensureGraph() {
    var f = findContext();
    if (!f) return false;
    if (ctx !== f.ctx) {
      stopAll();
      ctx = f.ctx; buffers = {}; loading = {}; failed = {};
      try {
        master = ctx.createGain();
        indoorLP = ctx.createBiquadFilter();
        indoorLP.type = 'lowpass';
        indoorLP.frequency.value = 20000;
        master.connect(indoorLP);
      } catch (_) { stats.errors++; return false; }
    }
    if (outNode !== f.out) {
      try { indoorLP.disconnect(); } catch (_) {}
      try { indoorLP.connect(f.out); outNode = f.out; } catch (_) { stats.errors++; }
    }
    return true;
  }

  function load(name) {
    if (buffers[name] || loading[name] || !ctx) return;
    if (failed[name] && now() - failed[name] < 15000) return;
    var url = base + name + '.ogg?v=1.2.411';
    if (!sameOrigin(url) || typeof W.fetch !== 'function') { failed[name] = now(); return; }
    loading[name] = true;
    var c = ctx;
    try {
      W.fetch(url).then(function (r) {
        if (!r || !r.ok) throw new Error('http');
        return r.arrayBuffer();
      }).then(function (ab) {
        return new Promise(function (res, rej) {
          var p = c.decodeAudioData(ab, res, rej);
          if (p && p.then) p.then(res, rej);
        });
      }).then(function (buf) {
        loading[name] = false;
        if (c === ctx) { buffers[name] = buf; stats.loads++; }
      }).catch(function () { loading[name] = false; failed[name] = now(); stats.loadFails++; });
    } catch (_) { loading[name] = false; failed[name] = now(); stats.loadFails++; }
  }

  // ------------------------------------------------------------ state / mute
  function hidden() { try { return !!(W.document && W.document.hidden); } catch (_) { return false; } }
  function paused() {
    try {
      if (zombiesActive()) {
        var Z = W.__glxZombies;
        if (Z.state && Z.state !== 'playing') return true;
        var A = W.__glxZombiesAudio;
        if (A && typeof A.status === 'function') { var st = A.status(); if (st && st.paused) return true; }
        return false;
      }
      var p = g('paused');
      if (p === true) return true;
      var mo = g('menuOpen');
      if (mo === true) return true;
    } catch (_) {}
    return false;
  }
  function sfxVolume() {
    try {
      var S = g('SET');
      if (S && S.sfx != null && isFinite(+S.sfx)) return clamp(+S.sfx, 0, 1);
    } catch (_) {}
    return 0.8;
  }
  function indoor() {
    try {
      if (W.__glxIndoor === true) return true;
      if (zombiesActive()) return false; // mall acoustics are handled by position; no extra indoor muffle
      var f = g('isUnderground');
      if (typeof f === 'function' && f()) return true;
    } catch (_) {}
    return false;
  }
  function muted() { return hidden() || paused() || sfxVolume() <= 0.001; }

  function applyMaster() {
    if (!master || !ctx) return;
    var v = muted() ? 0 : sfxVolume();
    try {
      master.gain.setTargetAtTime(v, ctx.currentTime, 0.05);
      indoorLP.frequency.setTargetAtTime(indoor() ? 1400 : 20000, ctx.currentTime, 0.2);
    } catch (_) {
      try { master.gain.value = v; } catch (__) {}
    }
  }

  // ------------------------------------------------------------ voices
  function prune() {
    var t = now();
    for (var i = voices.length - 1; i >= 0; i--) if (voices[i].end <= t) voices.splice(i, 1);
  }
  function activeCount() { prune(); return voices.length + Object.keys(loops).length; }

  var lastPlayed = {};
  function cooldownOk(key, ms) {
    if (!key || !ms) return true;
    var t = now();
    if (lastPlayed[key] != null && t - lastPlayed[key] < ms) { stats.blockedCooldown++; return false; }
    lastPlayed[key] = t;
    return true;
  }

  function makePanner(x, y, z) {
    if (x == null || !ctx.createPanner) return null;
    try {
      var p = ctx.createPanner();
      p.panningModel = 'equalpower';
      p.distanceModel = 'inverse';
      p.refDistance = 2.5;
      p.maxDistance = 40;
      p.rolloffFactor = 1.1;
      if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; }
      else if (p.setPosition) p.setPosition(x, y, z);
      return p;
    } catch (_) { return null; }
  }

  /* opts: gain, rate, delay (s), cooldownKey, cooldownMs, priority (higher = keep), x,y,z, offset */
  function play(name, opts) {
    opts = opts || {};
    if (disabled()) return false;
    if (!ensureGraph()) return false;
    if (muted()) { stats.blockedMuted++; return false; }
    if (!cooldownOk(opts.cooldownKey, opts.cooldownMs)) return false;
    var buf = buffers[name];
    if (!buf) { load(name); stats.blockedUnloaded++; return false; }
    prune();
    if (voices.length + Object.keys(loops).length >= MAX_VOICES) {
      // steal the lowest-priority, oldest one-shot if the new sound has higher priority
      var pr = opts.priority == null ? 5 : opts.priority;
      var worst = -1;
      for (var i = 0; i < voices.length; i++) {
        if (voices[i].priority < pr && (worst < 0 || voices[i].priority < voices[worst].priority)) worst = i;
      }
      if (worst < 0) { stats.blockedBudget++; return false; }
      try { voices[worst].src.stop(); } catch (_) {}
      voices.splice(worst, 1);
    }
    try {
      var src = ctx.createBufferSource();
      src.buffer = buf;
      if (opts.rate) src.playbackRate.value = opts.rate;
      var gn = ctx.createGain();
      gn.gain.value = opts.gain == null ? 1 : opts.gain;
      src.connect(gn);
      var pn = makePanner(opts.x, opts.y, opts.z);
      if (pn) { gn.connect(pn); pn.connect(master); } else gn.connect(master);
      var delay = Math.max(0, opts.delay || 0);
      var off = opts.offset || 0;
      src.start(ctx.currentTime + delay, off);
      var dur = (buf.duration - off) / (opts.rate || 1);
      var v = { src: src, end: now() + (delay + dur) * 1000 + 60, priority: opts.priority == null ? 5 : opts.priority, name: name };
      voices.push(v);
      src.onended = function () { var k = voices.indexOf(v); if (k >= 0) voices.splice(k, 1); try { gn.disconnect(); if (pn) pn.disconnect(); } catch (_) {} };
      stats.played++;
      return true;
    } catch (_) { stats.errors++; return false; }
  }

  function startLoop(key, name, gain, pos, offset) {
    if (loops[key]) return loops[key];
    if (!ensureGraph() || muted()) return null;
    var buf = buffers[name];
    if (!buf) { load(name); return null; }
    if (voices.length + Object.keys(loops).length >= MAX_VOICES) return null;
    try {
      var src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      var gn = ctx.createGain();
      gn.gain.value = 0;
      src.connect(gn);
      var pn = pos ? makePanner(pos.x, pos.y, pos.z) : null;
      if (pn) { gn.connect(pn); pn.connect(master); } else gn.connect(master);
      src.start(ctx.currentTime, offset || 0);
      gn.gain.setTargetAtTime(gain, ctx.currentTime, 0.4);
      var L = loops[key] = { src: src, gain: gn, panner: pn, name: name, target: gain };
      stats.loopsStarted++;
      return L;
    } catch (_) { stats.errors++; return null; }
  }
  function setLoopGain(key, gain) {
    var L = loops[key];
    if (!L || !ctx) return;
    if (Math.abs(L.target - gain) < 0.005) return;
    L.target = gain;
    try { L.gain.gain.setTargetAtTime(gain, ctx.currentTime, 0.3); } catch (_) {}
  }
  function stopLoop(key) {
    var L = loops[key];
    if (!L) return;
    delete loops[key];
    try {
      L.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
      L.src.stop(ctx.currentTime + 1.2);
    } catch (_) { try { L.src.stop(); } catch (__) {} }
  }
  function stopAll() {
    Object.keys(loops).forEach(stopLoop);
    voices.forEach(function (v) { try { v.src.stop(); } catch (_) {} });
    voices = [];
  }

  function pick(prefix, n) { return prefix + '_0' + (1 + Math.floor(Math.random() * n)); }
  function vary(a) { return 1 + (Math.random() * 2 - 1) * (a || 0.04); }

  // ------------------------------------------------------------ positions
  function listenerPos() {
    try {
      var Z = W.__glxZombies;
      if (Z && Z.active && Z.context && Z.context.player && Z.context.player.position) return Z.context.player.position;
    } catch (_) {}
    try { var P = g('P'); if (P && isFinite(P.x)) return P; } catch (_) {}
    try {
      if (ctx && ctx.listener && ctx.listener.positionX) return { x: ctx.listener.positionX.value, y: ctx.listener.positionY.value, z: ctx.listener.positionZ.value };
    } catch (_) {}
    return null;
  }
  function dist(a, b) { var dx = a.x - b.x, dy = (a.y || 0) - (b.y || 0), dz = a.z - b.z; return Math.sqrt(dx * dx + dy * dy + dz * dz); }

  // ------------------------------------------------------------ lighting (Visualz)
  var KIND_LOOP = { fluorescent: 'light_fluorescent_hum_50hz', neon: 'light_neon_buzz', skylight: 'mall_skylight_rain_draft', streetlamp: 'light_streetlamp_hum', lava: 'lava_simmer_crackle' };
  var KIND_GAIN = { fluorescent: 0.55, neon: 0.5, skylight: 0.6, streetlamp: 0.5, lava: 0.6 };

  function gatherFixtures() {
    var list = [];
    try {
      var L = W.__glxZombiesApocLighting;
      if (L && typeof L.getFixtures === 'function' && (typeof L.isEnabled !== 'function' || L.isEnabled())) {
        var fx = L.getFixtures() || [];
        for (var i = 0; i < fx.length; i++) list.push(fx[i]);
      }
    } catch (_) { stats.errors++; }
    try {
      var extra = W.__glxCrispFoleyEmitters;
      if (extra && extra.length) for (var j = 0; j < extra.length; j++) list.push(extra[j]);
    } catch (_) {}
    return list;
  }

  function updateLights() {
    var lp = listenerPos();
    var fx = gatherFixtures();
    var near = [];
    if (lp && fx.length && zombiesActive()) {
      for (var i = 0; i < fx.length; i++) {
        var f = fx[i];
        if (!f || !isFinite(f.x)) continue;
        var kind = f.kind || 'fluorescent';
        if (!KIND_LOOP[kind]) continue;
        if (f.state === 'dead' && kind === 'fluorescent') continue;
        var d = dist(lp, f);
        if (d > LIGHT_RADIUS) continue;
        near.push({ f: f, d: d, kind: kind });
      }
      near.sort(function (a, b) { return a.d - b.d; });
      near = near.slice(0, MAX_LIGHT_LOOPS);
    }
    stats.lightFixturesAudible = near.length;
    var want = {};
    near.forEach(function (n) {
      var key = 'fx:' + (n.f.id != null ? n.f.id : (n.f.x + ',' + n.f.z));
      want[key] = n;
    });
    Object.keys(loops).forEach(function (k) { if (k.indexOf('fx:') === 0 && !want[k]) stopLoop(k); });
    Object.keys(want).forEach(function (k) {
      var n = want[k];
      var inten = n.f.intensity == null ? 1 : clamp(+n.f.intensity, 0, 1.4);
      var prox = clamp(1 - n.d / LIGHT_RADIUS, 0, 1);
      var gain = KIND_GAIN[n.kind] * (0.25 + 0.75 * prox) * (n.kind === 'fluorescent' ? clamp(inten, 0.15, 1.2) : 1);
      if (!loops[k]) startLoop(k, KIND_LOOP[n.kind], gain, n.f, Math.random() * 2);
      else setLoopGain(k, gain);
    });
    // skylight rain: if lighting anchors include a skylight but it is not among nearest, keep a soft global bed
    var sky = false;
    for (var s = 0; s < fx.length; s++) if (fx[s] && fx[s].kind === 'skylight') { sky = true; break; }
    var skyNear = near.some(function (n) { return n.kind === 'skylight'; });
    if (sky && !skyNear && zombiesActive()) { if (!loops.sky) startLoop('sky', 'mall_skylight_rain_draft', 0.28); }
    else if (loops.sky) stopLoop('sky');
  }

  function onLight(d) {
    if (!d) return;
    count('light');
    var lp = listenerPos();
    var dd = (lp && isFinite(d.x)) ? dist(lp, d) : 0;
    if (dd > LIGHT_RADIUS) return;
    var prox = clamp(1 - dd / LIGHT_RADIUS, 0.1, 1);
    var pos = isFinite(d.x) ? { x: d.x, y: d.y, z: d.z } : null;
    var o = { x: pos && pos.x, y: pos && pos.y, z: pos && pos.z, rate: vary(0.05) };
    if (d.type === 'flicker_dip' || d.type === 'flicker') {
      o.gain = 0.55 * prox; o.cooldownKey = 'flick:' + d.id; o.cooldownMs = 220; o.priority = 2;
      play(d.kind === 'streetlamp' ? pick('light_streetlamp_dip', 2) : pick('light_fluorescent_flicker', 3), o);
    } else if (d.type === 'arc_spark' || d.type === 'spark') {
      o.gain = 0.7 * prox; o.cooldownKey = 'spark'; o.cooldownMs = 350; o.priority = 3;
      play(pick('light_arc_spark', 3), o);
    } else if (d.type === 'streetlamp_dip') {
      o.gain = 0.55 * prox; o.cooldownKey = 'lamp:' + d.id; o.cooldownMs = 300; o.priority = 2;
      play(pick('light_streetlamp_dip', 2), o);
    }
  }

  // ------------------------------------------------------------ guns
  var KIND = {
    4001: 'slide', 4002: 'slide', 4003: 'bolt', 4004: 'bolt', 4005: 'lmg', 4006: 'pump', 4007: 'break',
    4008: 'boltaction', 4009: 'bolt', 4010: 'belt', 4011: 'revolver', 4012: 'slide', 4013: 'boltaction',
    4014: 'crossbow', 4099: 'ray', 212: 'slide', 213: 'bolt'
  };
  function gunKind(d) {
    if (!d) return 'bolt';
    if (typeof d === 'number' || typeof d === 'string') { var n = +d; return KIND[n] || (typeof d === 'string' ? stringKind(d) : 'bolt'); }
    if (d.kind && KIND_NAMES[d.kind]) return d.kind;
    var id = d.gunId != null ? d.gunId : (d.id != null ? d.id : (d.weapon && d.weapon.id));
    if (typeof id === 'string' && !isFinite(+id)) return stringKind(id);
    return KIND[+id] || 'bolt';
  }
  var KIND_NAMES = { bolt: 1, slide: 1, lmg: 1, pump: 1, break: 1, boltaction: 1, belt: 1, revolver: 1, crossbow: 1, ray: 1 };
  function stringKind(s) {
    s = String(s).toLowerCase();
    if (/ray/.test(s)) return 'ray';
    if (/revolver|six/.test(s)) return 'revolver';
    if (/shotgun|pump|coach|clydeside|stag/.test(s)) return 'pump';
    if (/crossbow/.test(s)) return 'crossbow';
    if (/smg|pistol|mp_|rampage|kestrel|hornet/.test(s)) return 'slide';
    return 'bolt';
  }

  function onReloadStage(d) {
    d = d || {};
    count('reload-stage');
    var k = gunKind(d), st = String(d.stage || '');
    var name = null, gain = 0.8;
    if (st === 'mag-out') {
      if (k === 'ray') name = 'mech_raygun_cell_eject';
      else if (k === 'pump' || k === 'break') { name = pick('mech_shell_feed', 2); gain = 0.55; }
      else if (k === 'revolver') { name = 'mech_revolver_cylinder_click'; gain = 0.6; }
      else if (k === 'crossbow') return;
      else name = pick('mech_mag_out', 2);
    } else if (st === 'mag-in') {
      if (k === 'ray') name = 'mech_raygun_cell_seat';
      else if (k === 'pump' || k === 'break') name = pick('mech_shell_feed', 2);
      else if (k === 'revolver') { name = pick('mech_shell_feed', 2); gain = 0.6; }
      else if (k === 'crossbow') return;
      else name = pick('mech_mag_in', 2);
    } else if (st === 'rack') {
      if (k === 'pump') name = 'mech_shotgun_pump';
      else if (k === 'revolver') name = 'mech_revolver_cylinder_click';
      else if (k === 'slide') name = pick('mech_slide_snap', 2);
      else if (k === 'ray') { name = pick('mech_slide_snap', 2); gain = 0.45; }
      else if (k === 'crossbow') return;
      else name = pick('mech_bolt_rack', 2);
    } else if (st === 'ready') {
      if (k === 'revolver' || k === 'pump') { name = 'mech_revolver_cylinder_click'; gain = 0.3; }
      else { name = pick('mech_slide_snap', 2); gain = 0.28; }
    }
    if (!name) return;
    play(name, { gain: gain, rate: vary(0.03), cooldownKey: 'stage:' + st + ':' + k, cooldownMs: 60, priority: 6 });
  }

  function isPap(id) {
    try {
      var V = W.__glxZombiesVisuals;
      if (V && typeof V.isPackAPunch === 'function') return !!V.isPackAPunch(id);
    } catch (_) {}
    return !!papHeld;
  }
  var papHeld = false, heldGun = null;
  function onGunFire(d) {
    count('gun-fire');
    var id = d && (d.gunId != null ? d.gunId : d.id);
    if (id != null) heldGun = id;
    if (isPap(id != null ? id : heldGun)) {
      play('mech_hot_barrel_sizzle', { gain: 0.35, rate: vary(0.06), cooldownKey: 'sizzle', cooldownMs: 180, priority: 3 });
    }
  }
  function onEquip(d) {
    count('gun-equip');
    var id = d && (d.id != null ? d.id : d.gunId);
    if (id != null) heldGun = id;
    papHeld = isPap(heldGun);
  }
  function onPack(d) {
    count('gun-pack');
    papHeld = true;
    play('pap_gear_grind_upgrade', { gain: 0.7, cooldownKey: 'papgrind', cooldownMs: 1500, priority: 7 });
  }

  // ------------------------------------------------------------ barricades
  var ripTimers = [];
  function clearRip() { ripTimers.forEach(function (t) { W.clearTimeout(t); }); ripTimers = []; }
  function ripDur(d) {
    var ms = 2100;
    try {
      var m = d && (d.mob || d);
      var ty = m && (m.type || m.kind || (m.userData && m.userData.type));
      if (d && d.durationMs) ms = +d.durationMs;
      else if (ty && /brute/i.test(String(ty))) ms = 1580;
    } catch (_) {}
    return ms;
  }
  function onRipBoard(d) {
    count('rip-board');
    if (d && d.on === false) { clearRip(); return; }
    clearRip();
    var ms = ripDur(d);
    play('barricade_wood_grip', { gain: 0.7, cooldownKey: 'grip', cooldownMs: 400, priority: 5 });
    ripTimers.push(W.setTimeout(function () {
      play(pick('barricade_wood_strain_creak', 2), { gain: 0.8, priority: 5 });
    }, ms * 0.35));
    ripTimers.push(W.setTimeout(function () {
      play(pick('barricade_wood_snap_clatter', 2), { gain: 0.9, priority: 6 });
    }, ms * 0.75));
  }
  function onBarricadePhase(d) {
    d = d || {};
    count('barricade-phase');
    clearRip(); // explicit phases override the scheduled rip sequence
    var p = String(d.phase || d.name || '').toLowerCase();
    if (/grip|reach/.test(p)) play('barricade_wood_grip', { gain: 0.7, cooldownKey: 'grip', cooldownMs: 300, priority: 5 });
    else if (/strain|yank|creak/.test(p)) play(pick('barricade_wood_strain_creak', 2), { gain: 0.8, cooldownKey: 'strain', cooldownMs: 300, priority: 5 });
    else if (/snap|free|clatter/.test(p)) play(pick('barricade_wood_snap_clatter', 2), { gain: 0.9, cooldownKey: 'snap', cooldownMs: 300, priority: 6 });
    else if (/repair|thwack|slam/.test(p)) play(pick('barricade_repair_thwack', 2), { gain: 0.85, rate: vary(0.04), cooldownKey: 'thwack', cooldownMs: 150, priority: 6 });
  }
  function onRepair() {
    count('repair');
    play(pick('barricade_repair_thwack', 2), { gain: 0.85, rate: vary(0.04), cooldownKey: 'thwack', cooldownMs: 150, priority: 6 });
  }

  // ------------------------------------------------------------ props
  function onPerk(d) {
    count('perk');
    if (d && d.free) return;
    play('perk_dispense_double_knock', { gain: 0.75, cooldownKey: 'perk', cooldownMs: 800, priority: 6 });
  }

  // ------------------------------------------------------------ zombies / gore
  function onSwipe() {
    count('swipe');
    // file peaks at 520 ms, matching the swipe wind-up -> strike contact
    play(pick('zombie_swipe_whoosh', 2), { gain: 0.7, cooldownKey: 'swipe', cooldownMs: 250, priority: 4 });
  }
  function onZoneHit(d) {
    count('zone-hit');
    play(pick('gore_zone_hit', 2), { gain: 0.55, rate: vary(0.06), cooldownKey: 'zone', cooldownMs: 70, priority: 4 });
  }
  function onHeadPop() {
    count('head-pop');
    play('gore_head_pop_crisp', { gain: 0.8, rate: vary(0.05), cooldownKey: 'headpop', cooldownMs: 90, priority: 6 });
  }
  function onLimbDetach() {
    count('limb-detach');
    play('gore_limb_detach_thud', { gain: 0.8, rate: vary(0.05), cooldownKey: 'limb', cooldownMs: 120, priority: 6 });
  }
  function onDogGallop() {
    count('dog-gallop');
    play(pick('dog_paw_gallop', 2), { gain: 0.5, rate: vary(0.08), cooldownKey: 'paw', cooldownMs: 90, priority: 2 });
  }

  // ------------------------------------------------------------ survival
  function onFootstep(d) {
    d = d || {};
    var s = String(d.surface != null ? d.surface : '').toLowerCase();
    if (/water|wade|shallow/.test(s) || d.water || d.wading) {
      count('wade');
      play(pick('surv_wade_drag', 2), { gain: 0.6, rate: vary(0.06), cooldownKey: 'wade', cooldownMs: 220, priority: 3 });
    }
  }
  function onLand(d) {
    d = d || {};
    count('land');
    var h = d.blocks != null ? +d.blocks : (d.height != null ? +d.height : (d.fall != null ? +d.fall : (d.drop != null ? +d.drop : NaN)));
    if (isFinite(h) && h <= 3) return;
    play('surv_drop_thud_heavy', { gain: 0.9, rate: vary(0.03), cooldownKey: 'land', cooldownMs: 300, priority: 6 });
  }
  function onBowDraw(d) {
    count('bow-draw');
    play('surv_bow_draw_creak', { gain: 0.6, cooldownKey: 'bow', cooldownMs: 500, priority: 4 });
  }
  function onShield(d) {
    d = d || {};
    count('shield');
    if (d.parry === false && d.blocked !== true && d.block !== true) return;
    play('surv_shield_parry_clang', { gain: d.parry ? 0.85 : 0.6, rate: vary(0.04), cooldownKey: 'parry', cooldownMs: 150, priority: 6 });
  }
  function onHotbar() {
    count('hotbar');
    play(pick('surv_hotbar_rustle', 2), { gain: 0.5, rate: vary(0.06), cooldownKey: 'hotbar', cooldownMs: 120, priority: 2 });
  }
  function onBoxCue(d) { count('mystery-box-cue'); /* box pack already voices its own cues; counted only */ }

  function count(k) { stats.events[k] = (stats.events[k] || 0) + 1; }

  // ------------------------------------------------------------ ambience state (survival regions, low HP, PaP shimmer, props)
  function region() {
    try {
      var dm = W.__discMap364;
      var P = g('P');
      if (dm && typeof dm.regionAt === 'function' && P) return String(dm.regionAt(Math.floor(P.x), Math.floor(P.z)) || '');
    } catch (_) {}
    return '';
  }
  function healthRatio() {
    try {
      var Z = W.__glxZombies;
      if (Z && Z.active && Z.context && Z.context.player) {
        var p = Z.context.player;
        if (typeof p.health === 'number') return p.health / (p.maxHealth || 100);
      }
    } catch (_) {}
    return null;
  }
  var REGION_LOOP = { outer_realms: 'survival_aurora_shimmer', ice_wall: 'survival_aurora_shimmer', yew_woods: 'survival_yew_mist_leaves', hawthorn_scrub: 'survival_bloodstorm_rumble' };
  function updateAmbience() {
    var z = zombiesActive();
    // survival region beds
    var want = z ? null : REGION_LOOP[region()] || null;
    ['survival_aurora_shimmer', 'survival_yew_mist_leaves', 'survival_bloodstorm_rumble'].forEach(function (n) {
      var key = 'amb:' + n;
      if (want === n) { if (!loops[key]) startLoop(key, n, 0.7); }
      else if (loops[key]) stopLoop(key);
    });
    // low HP heartbeat, synced to the crimson pulse (1.15 Hz cycle; file is one cycle)
    var hr = z ? healthRatio() : null;
    if (hr != null && hr < 0.4 && hr > 0) {
      if (!loops.heart) startLoop('heart', 'low_hp_heartbeat', 0.55);
      var L = loops.heart;
      if (L) {
        setLoopGain('heart', 0.4 + 0.4 * (1 - hr / 0.4));
        try { L.src.playbackRate.setTargetAtTime(hr < 0.2 ? 1.65 / 1.15 : 1, ctx.currentTime, 0.2); } catch (_) {}
      }
    } else if (loops.heart) stopLoop('heart');
    // PaP weapon shimmer while holding a PaP gun
    var pap = false;
    if (z && heldGun != null) pap = isPap(heldGun);
    if (pap) { if (!loops.papshim) startLoop('papshim', 'pap_weapon_shimmer', 0.5); }
    else if (loops.papshim) stopLoop('papshim');
  }

  // ------------------------------------------------------------ binding
  function detail(e) { return e && e.detail !== undefined ? e.detail : e; }
  function on(name, fn) {
    try {
      if (typeof W.addEventListener !== 'function') return;
      W.addEventListener(name, function (e) { try { if (!disabled()) fn(detail(e)); } catch (_) { stats.errors++; } });
      stats.subscribed.push(name);
    } catch (_) {}
  }
  on('glx:light', onLight);
  on('glx:gun-reload-stage', onReloadStage);
  on('glx:gun-fire', onGunFire);
  on('glx:barricade-phase', onBarricadePhase);
  on('glx:zombie-rip-board', onRipBoard);
  on('glx:zombie-swipe', onSwipe);
  on('glx:zombie-zone-hit', onZoneHit);
  on('glx:zombie-head-pop', onHeadPop);
  on('glx:zombie-limb-detach', onLimbDetach);
  on('glx:dog-gallop', onDogGallop);
  on('glx:footstep', onFootstep);
  on('glx:land', onLand);
  on('glx:bow-draw', onBowDraw);
  on('glx:shield-block', onShield);
  on('glx:combat-hit', function (d) { if (d && (d.blocked || d.block)) onShield(d); });
  on('glx:hotbar-change', onHotbar);
  on('glx:mystery-box-cue', onBoxCue);
  on('glx:perk-buy', onPerk);
  on('glx:pack-a-punch', onPack);

  var lightUnsub = null;
  function bindLight() {
    if (stats.lightBound) return;
    try {
      var L = W.__glxZombiesApocLighting;
      if (L && typeof L.onEvent === 'function') {
        lightUnsub = L.onEvent(function (d) { try { if (!disabled()) onLight(d); } catch (_) { stats.errors++; } });
        stats.lightBound = true;
      }
    } catch (_) {}
  }
  var shellOffs = [];
  function bindShell() {
    if (stats.shellBound) return;
    try {
      var Z = W.__glxZombies;
      if (!Z || typeof Z.on !== 'function') return;
      var sub = function (n, fn) { var off = Z.on(n, function (d) { try { if (!disabled()) fn(d || {}); } catch (_) { stats.errors++; } }); if (typeof off === 'function') shellOffs.push(off); };
      sub('gun:fire', onGunFire);
      sub('gun:pack', onPack);
      sub('gun:equip', onEquip);
      sub('player:damage', function () { count('player-damage'); });
      sub('v2:perk', onPerk);
      sub('v2:repair', onRepair);
      sub('mode:exit', function () { stopAll(); heldGun = null; papHeld = false; clearRip(); });
      stats.shellBound = true;
    } catch (_) {}
  }

  function tick() {
    stats.ticks++;
    if (disabled()) { stopAll(); return; }
    bindLight();
    bindShell();
    if (!ensureGraph()) return;
    applyMaster();
    if (muted()) {
      // loops fade via master gain; nothing else to do
      return;
    }
    try { updateLights(); } catch (_) { stats.errors++; }
    try { updateAmbience(); } catch (_) { stats.errors++; }
    // preload the small core set lazily, a few per tick
    var budget = 4;
    for (var i = 0; i < FILES.length && budget > 0; i++) {
      var n = FILES[i];
      if (!buffers[n] && !loading[n] && !(failed[n] && now() - failed[n] < 15000)) { load(n); budget--; }
    }
  }

  try {
    if (W.document && W.document.addEventListener) {
      W.document.addEventListener('visibilitychange', function () { applyMaster(); });
    }
  } catch (_) {}
  var timer = W.setInterval(tick, TICK_MS);
  api.stop = function () { W.clearInterval(timer); stopAll(); if (typeof lightUnsub === 'function') lightUnsub(); };
  tick();
})(typeof window !== 'undefined' ? window : globalThis);
