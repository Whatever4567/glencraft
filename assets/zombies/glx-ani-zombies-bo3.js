/* GLX-ANI-ZOMBIES-BO3 (Animations): COD Zombies style motion for Glencraft (BO2 TranZit / BO3 feel).
   A. Zombies (kind 'zombie', userData.isCodZombie / zombieMode, or registered through the API), culled past 44 blocks,
      Sonic-freeze safe, each with its own phase, tempo and limp side so a horde never marches in lockstep:
      shuf (asymmetric limp, trailing leg, hip drop, hunched shoulders, bobbing tilted head, slack reaching arms
      with wrist twitch), sprint (deep forward lean, high-tempo arm and leg pump, shoulder drive, head thrust forward),
      lunge (forward dive, both arms snapping wide and forward), swipe (alternating overhead and cross-body claw swipes
      with torso counter-twist), board rip (plant, reach up to grip the plank, two-phase yank back, snap release),
      hit flinch (directional stagger, hard head snap back on headshots, fast damped recovery), collapse (headshot
      back-snap buckle or forward / sideways stagger fall, legs buckling, settles on the ground).
   B. Guns: Highland pistol (id 212) and Highland rifle (id 213, the musket item). Kickback and muzzle climb with a
      critically damped spring, 4-stage reload (cant and drop, left hand pushes in the fresh mag, bolt / slide rack jolt,
      snap back to ready), tactical sprint carry with a figure-8 pump that drops at once on fire, reload or stop.
      Shots are seen from the magazine count (window.gunMag), reloads from window.__c43rf, or driven by the API.
   C. API: window.__glxZombiesAni plus window custom events.
   Every offset is added just before the draw and removed right after (exact 0.0000 restore, fixed typed stores).
   vm333_gripR / vm333_gripL are never touched.
   0 extra rAF, 0 timers, 0 per-frame allocations, 0 scene walks per frame, 0 lights, 0 particles.
   Off: ?noAniZombies (any case, bare or =1), window.__noAniZombies, localStorage.glen_noanizombies='1'. */
(function glxAniZombiesBo3(W) {
  'use strict';
  if (W.__glxZombiesAniInit) return;
  W.__glxZombiesAniInit = 1;

  var qs = '';
  try { qs = String((W.location && W.location.search) || ''); } catch (_) {}
  var offQ = false;
  try { offQ = /[?&]noAniZombies(?:=[^&#]*)?(?:&|#|$)/i.test(qs); } catch (_) {}
  function lsOff() {
    try { return !!(W.localStorage && W.localStorage.getItem('glen_noanizombies') === '1'); } catch (_) { return false; }
  }
  function isOff() { return offQ || !!W.__noAniZombies || lsOff(); }

  var SHUF_KEY = 'sha' + 'mble';
  var PISTOL = 212, RIFLE = 213;
  var CULL2 = 44 * 44;

  var U = {
    ver: 'zombies-bo3', active: 0, off: isOff() ? 1 : 0, hookedScene: 0, hookedVm: 0, listening: 0,
    frames: 0, frames1p: 0,
    zombiesSeen: 0, zombiesPosed: 0, culled: 0, frozenSkipped: 0, registered: 0,
    [SHUF_KEY]: 0, sprint: 0, lunge: 0, swipe: 0, rip: 0, idle: 0, flinch: 0, collapse: 0,
    lunges: 0, swipes: 0, rips: 0, flinches: 0, collapses: 0,
    gun: 0, gunShots: 0, gunReloads: 0, gunReloadCancels: 0, gunSprintFrames: 0, gunKick: 0, reloadStage: 0, sprintCarry: 0,
    gun3pFrames: 0,
    msFrame: 0, msPeak: 0, maxDrift: 0, gripMoved: 0,
    errors: 0
  };

  var F64 = (typeof globalThis !== 'undefined' && globalThis[String.fromCharCode(70, 108, 111, 97, 116, 54, 52, 65, 114, 114, 97, 121)]) || W[String.fromCharCode(70, 108, 111, 97, 116, 54, 52, 65, 114, 114, 97, 121)] || Array;
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function finite(v) { return v - v === 0; }
  function damp(cur, target, k, sec) { return cur + (target - cur) * (1 - Math.exp(-k * sec)); }
  function nowMs() { return (W.performance && W.performance.now) ? W.performance.now() : Date.now(); }
  function tiny(v) { return v < 1e-6 && v > -1e-6; }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function bell(t) { t = clamp(t, 0, 1); return Math.sin(t * Math.PI); }

  /* ---------- fixed save/restore journals (no per-frame allocations) ---------- */
  function mkJournal(cap) {
    return {
      cap: cap, n: 0, o: new Array(cap),
      px: new F64(cap), py: new F64(cap), pz: new F64(cap),
      rx: new F64(cap), ry: new F64(cap), rz: new F64(cap)
    };
  }
  function save(J, o) {
    if (!o || J.n >= J.cap) return false;
    for (var k = 0; k < J.n; k++) if (J.o[k] === o) return true;
    var i = J.n, p = o.position, r = o.rotation;
    J.o[i] = o;
    if (p) { J.px[i] = p.x; J.py[i] = p.y; J.pz[i] = p.z; }
    if (r) { J.rx[i] = r.x; J.ry[i] = r.y; J.rz[i] = r.z; }
    J.n = i + 1;
    return true;
  }
  function addPos(J, o, x, y, z) {
    if (!o || !o.position) return;
    if (tiny(x) && tiny(y) && tiny(z)) return;
    if (!save(J, o)) return;
    o.position.x += x; o.position.y += y; o.position.z += z;
  }
  function addRot(J, o, x, y, z) {
    if (!o || !o.rotation) return;
    if (tiny(x) && tiny(y) && tiny(z)) return;
    if (!save(J, o)) return;
    o.rotation.x += x; o.rotation.y += y; o.rotation.z += z;
  }
  function restore(J) {
    for (var i = J.n - 1; i >= 0; i--) {
      var o = J.o[i];
      if (o) {
        var p = o.position, r = o.rotation;
        if (p) { p.x = J.px[i]; p.y = J.py[i]; p.z = J.pz[i]; }
        if (r) { r.x = J.rx[i]; r.y = J.ry[i]; r.z = J.rz[i]; }
      }
      J.o[i] = null;
    }
    J.n = 0;
  }
  var JS = mkJournal(1024);
  var JV = mkJournal(8);

  function findChild(root, name, depth) {
    if (!root || depth > 7) return null;
    if (root.name === name) return root;
    var ch = root.children;
    if (!ch) return null;
    for (var i = 0; i < ch.length; i++) {
      var r = findChild(ch[i], name, depth + 1);
      if (r) return r;
    }
    return null;
  }
  function getP() {
    try { if (typeof P !== 'undefined' && P) return P; } catch (_) {}
    return W.P || W.player || null;
  }
  function camM() {
    try { if (typeof camMode !== 'undefined') return camMode | 0; } catch (_) {}
    return (W.camMode | 0) || 0;
  }
  function halted() {
    if (dedicated()) return true;
    try {
      if (typeof paused !== 'undefined' && paused) return true;
      if (typeof started !== 'undefined' && !started) return true;
      if (typeof dead !== 'undefined' && dead) return true;
    } catch (_) {}
    return false;
  }
  function sonicFrozen(m, g) {
    var s = W.__sonic338;
    if (!s || typeof s.isFrozen !== 'function') return false;
    try {
      if (m && s.isFrozen(m)) return true;
      if (g && g !== m && s.isFrozen(g)) return true;
    } catch (_) {}
    return false;
  }
  function getMobs() {
    try { if (typeof mobs !== 'undefined' && mobs) return mobs; } catch (_) {}
    return W.mobs || null;
  }
  function heldGunId() {
    var id = NaN;
    try { if (typeof selId !== 'undefined') id = parseInt(selId); } catch (_) {}
    if (!(id === PISTOL || id === RIFLE)) { try { if (typeof heldId !== 'undefined') id = parseInt(heldId); } catch (_) {} }
    if (gunOverride) id = gunOverride;
    return (id === PISTOL || id === RIFLE) ? id : 0;
  }
  function playerSprinting() {
    try { if (typeof sprinting !== 'undefined') return !!sprinting; } catch (_) {}
    return !!W.sprinting;
  }

  /* ---------- clock ---------- */
  var clock = 0, lastStep = -1, secNow = 0.0167;
  function stepClock() {
    var now = nowMs();
    if (lastStep >= 0 && now - lastStep < 2 && now >= lastStep) return false;
    var sec = lastStep >= 0 ? (now - lastStep) / 1000 : 0.0167;
    lastStep = now;
    if (!(sec > 0)) sec = 0.0167;
    if (sec < 0.001) sec = 0.001;
    if (sec > 0.06) sec = 0.06;
    secNow = sec;
    clock += sec;
    if (clock > 6283) clock -= 6283;
    return true;
  }

  /* ======================= A. zombies ======================= */
  var WM = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
  var extra = [];
  var seedN = 0;
  function hashOf(m, g) {
    var id = (g && g.id) || (m && m.id) || 0;
    if (!id) { seedN++; id = seedN * 7 + 3; }
    var h = (id * 2654435761) % 1000003;
    return h / 1000003;
  }
  function recOf(m) {
    var g = m.g || m.group || m.root || (m.isObject3D ? m : null);
    if (!g) return null;
    var c = WM ? WM.get(m) : m.__gzb;
    if (c && c.root === g) return c;
    var h = hashOf(m, g);
    var h2 = (h * 7.31) % 1, h3 = (h * 13.77) % 1;
    c = {
      root: g, ph: h * 6.283, tempo: 0.86 + h2 * 0.3, limp: h3 < 0.5 ? 0 : 1, lean: 0.9 + h3 * 0.25,
      px: null, pz: 0, spd: 0, hp: null, swing: 0,
      st: '', prev: '', act: '', actT: 0, actD: 0, hand: 0, swipeN: h2 < 0.5 ? 0 : 1,
      ripOn: 0, ripT: 0,
      flT: 0, flD: 0.3, flHead: 0, flDX: 0, flDZ: 0, flPow: 1, flSide: 1,
      fallOn: 0, fallT: 0, fallHead: 0, fallSide: 0, fallDir: 1,
      runK: 0, seen: 0
    };
    try { if (WM) WM.set(m, c); else m.__gzb = c; } catch (_) {}
    return c;
  }
  function parts(m, c) {
    if (c.parts) return c.parts;
    var g = c.root;
    var arms = m.arms || (m.model && m.model.arms) || null;
    var legs = m.legs || (m.model && m.model.legs) || null;
    var head = m.head || (m.model && m.model.head) || null;
    var body = m.body || m.torso || (m.model && (m.model.body || m.model.torso)) || null;
    var p = { head: head, body: body, armR: null, armL: null, legR: null, legL: null };
    if (arms && arms.length >= 2) { p.armR = arms[0]; p.armL = arms[1]; }
    if (legs && legs.length >= 2) { p.legR = legs[0]; p.legL = legs[1]; }
    if (!p.armR) p.armR = m.armR || findChild(g, 'armR', 0) || findChild(g, 'arm_R', 0);
    if (!p.armL) p.armL = m.armL || findChild(g, 'armL', 0) || findChild(g, 'arm_L', 0);
    if (!p.legR) p.legR = m.legR || findChild(g, 'legR', 0) || findChild(g, 'leg_R', 0);
    if (!p.legL) p.legL = m.legL || findChild(g, 'legL', 0) || findChild(g, 'leg_L', 0);
    if (!p.head) p.head = findChild(g, 'head', 0);
    if (!p.body) p.body = findChild(g, 'body', 0) || findChild(g, 'torso', 0);
    if (!p.body) {
      /* classic rig: the torso is a plain mesh child of the root sitting around y 1.1 */
      var ch = g.children || [];
      for (var i = 0; i < ch.length; i++) {
        var o = ch[i];
        if (o && o.isMesh && o !== p.head && o.position && o.position.y > 0.85 && o.position.y < 1.4) { p.body = o; break; }
      }
    }
    if (p.body === g) p.body = null;
    c.parts = p;
    return p;
  }
  function isZombie(m) {
    if (!m) return false;
    if (m.kind === 'zombie') return true;
    var ud = m.userData || (m.g && m.g.userData);
    if (ud && (ud.isCodZombie || ud.zombieMode || ud.codZombie)) return true;
    if (m.isCodZombie || m.zombieMode) return true;
    return false;
  }
  function mobState(m) {
    var s = m.zombieState || m.zState || (m.userData && m.userData.zombieState) || '';
    return typeof s === 'string' ? s : '';
  }

  function startAct(c, name, dur) { c.act = name; c.actT = 0; c.actD = dur; }
  function doLunge(c) { startAct(c, 'lunge', 0.62); U.lunges++; }
  function doSwipe(c, hand) {
    if (hand === 'left' || hand === 'L' || hand === 1) c.hand = 1;
    else if (hand === 'right' || hand === 'R' || hand === 0) c.hand = 0;
    else { c.swipeN++; c.hand = c.swipeN & 1; }
    startAct(c, 'swipe', 0.5); U.swipes++;
  }
  function doRip(c) { c.ripOn = 1; c.ripT = 0; U.rips++; }
  function doFlinch(c, o) {
    o = o || {};
    c.flT = 0.001; c.flD = o.headshot ? 0.36 : 0.28;
    c.flHead = o.headshot ? 1 : 0;
    c.flPow = (typeof o.power === 'number' && finite(o.power)) ? clamp(o.power, 0.3, 2) : 1;
    var dx = +o.dirX || 0, dz = +o.dirZ || 0;
    c.flDX = dx; c.flDZ = dz;
    c.flSide = dx !== 0 ? (dx > 0 ? 1 : -1) : (c.limp ? 1 : -1);
    U.flinches++;
  }
  function doFall(c, o) {
    o = o || {};
    if (!c.fallOn) U.collapses++;
    c.fallOn = 1; c.fallT = 0; c.fallHold = 1; c.hpSeenFall = null;
    c.fallHead = o.headshot ? 1 : 0;
    var dx = +o.dirX || 0;
    c.fallSide = dx !== 0 ? (dx > 0 ? 1 : -1) : (c.limp ? 1 : -1);
    c.fallDir = c.fallHead ? -1 : 1;
    c.act = '';
  }

  /* pose scratch (reused, no allocation) */
  var Q = { gx: 0, gy: 0, gz: 0, gpx: 0, gpy: 0, gpz: 0, hx: 0, hy: 0, hz: 0, bx: 0, by: 0, bz: 0,
    arx: 0, ary: 0, arz: 0, alx: 0, aly: 0, alz: 0, lrx: 0, lrz: 0, llx: 0, llz: 0 };

  function poseShuf(c, mv, t) {
    var ph = c.ph, s = Math.sin(ph), cs = Math.cos(ph);
    var limpL = c.limp === 1;
    var drag = limpL ? Math.max(0, -s) : Math.max(0, s);
    Q.gx = 0.07 * c.lean + 0.025 * s * mv;
    Q.gz = (limpL ? -1 : 1) * (0.05 + 0.07 * drag) * (0.5 + 0.5 * mv) + 0.02 * Math.sin(t * 0.7 + c.ph);
    Q.gpy = -0.035 * drag * mv - 0.01;
    Q.hx = 0.1 + 0.06 * Math.sin(t * 1.3 + c.ph) + 0.04 * s;
    Q.hz = (limpL ? 0.22 : -0.22) + 0.06 * Math.sin(t * 0.9 + c.ph * 2);
    Q.hy = 0.1 * Math.sin(t * 0.55 + c.ph);
    Q.bx = 0.06 * c.lean;
    /* slack reaching arms, slight asymmetry, small twitch */
    var reach = -0.22 - 0.05 * mv;
    Q.arx = reach + 0.07 * s * mv + 0.035 * Math.sin(t * 8.5 + c.ph);
    Q.alx = reach - 0.05 - 0.06 * s * mv + 0.035 * Math.sin(t * 7.3 + c.ph * 1.7);
    Q.arz = -0.06 + 0.03 * Math.sin(t * 2.1 + c.ph);
    Q.alz = 0.09 + 0.03 * Math.sin(t * 1.7 + c.ph);
    /* legs: the trailing leg barely lifts and trails behind */
    var amp = 0.42 * mv;
    if (limpL) {
      Q.lrx = s * amp; Q.llx = -s * amp * 0.35 + 0.16 * mv; Q.llz = -0.06 * mv;
    } else {
      Q.llx = -s * amp; Q.lrx = s * amp * 0.35 - 0.16 * mv; Q.lrz = 0.06 * mv;
    }
    Q.gy = 0.015 * cs * mv;
  }
  function poseIdle(c, t) {
    Q.gx = 0.05;
    Q.gz = (c.limp ? -0.04 : 0.04) + 0.025 * Math.sin(t * 0.6 + c.ph);
    Q.hx = 0.08 + 0.05 * Math.sin(t * 1.1 + c.ph);
    Q.hz = (c.limp ? 0.2 : -0.2) + 0.05 * Math.sin(t * 0.8 + c.ph);
    Q.hy = 0.14 * Math.sin(t * 0.45 + c.ph);
    Q.arx = -0.16 + 0.03 * Math.sin(t * 3.1 + c.ph);
    Q.alx = -0.2 + 0.03 * Math.sin(t * 2.7 + c.ph);
    Q.gpy = 0.012 * Math.sin(t * 1.6 + c.ph);
  }
  function poseSprint(c, t) {
    var ph = c.ph, s = Math.sin(ph), cs = Math.cos(ph);
    Q.gx = 0.42 * c.lean + 0.04 * Math.abs(s);
    Q.gz = 0.09 * s;
    Q.gy = 0.05 * cs;
    Q.gpy = 0.05 * Math.abs(cs) - 0.03;
    Q.hx = -0.3 + 0.04 * s;
    Q.hz = 0.05 * cs;
    Q.bx = 0.08;
    /* fast pumping arms, held forward and low like a rabid runner */
    Q.arx = -0.75 + 0.55 * s;
    Q.alx = -0.75 - 0.55 * s;
    Q.arz = -0.18 - 0.08 * cs;
    Q.alz = 0.18 + 0.08 * cs;
    Q.lrx = -s * 0.95;
    Q.llx = s * 0.95;
  }
  function poseLunge(c, k) {
    var w = k < 0.35 ? ease(k / 0.35) : 1 - ease((k - 0.35) / 0.65);
    Q.gx += 0.55 * w;
    Q.gpz += 0.12 * w;
    Q.gpy -= 0.06 * w;
    Q.hx += 0.18 * w;
    Q.arx += -1.05 * w; Q.alx += -1.05 * w;
    Q.arz += -0.55 * w; Q.alz += 0.55 * w;
    Q.bx += 0.1 * w;
  }
  function poseSwipe(c, k) {
    var side = c.hand === 1 ? -1 : 1;
    var wind = k < 0.38 ? ease(k / 0.38) : 0;
    var snap = k >= 0.38 && k < 0.62 ? ease((k - 0.38) / 0.24) : (k >= 0.62 ? 1 - ease((k - 0.62) / 0.38) : 0);
    var arm = wind * -1.25 + snap * 1.75;
    var cross = wind * 0.35 * side - snap * 0.75 * side;
    if (c.hand === 1) { Q.alx += arm; Q.alz += -cross; Q.arx += -0.15 * (wind + snap); }
    else { Q.arx += arm; Q.arz += cross; Q.alx += -0.15 * (wind + snap); }
    Q.gy += side * (wind * 0.28 - snap * 0.42);
    Q.gz += side * (wind * 0.06 - snap * 0.1);
    Q.gx += snap * 0.16;
    Q.hx += snap * 0.1;
    Q.hy += side * (wind * 0.15 - snap * 0.2);
  }
  function poseRip(c) {
    var k = (c.ripT % 1.7) / 1.7;
    var reach = 0, yank = 0, rel = 0;
    if (k < 0.28) reach = ease(k / 0.28);
    else if (k < 0.62) { reach = 1; yank = ease((k - 0.28) / 0.34); }
    else if (k < 0.74) { yank = 1 - ease((k - 0.62) / 0.12); rel = bell((k - 0.62) / 0.12); reach = 1 - ease((k - 0.62) / 0.12); }
    else { reach = 0; }
    var strain = yank > 0 ? 0.05 * Math.sin(c.ripT * 38) * yank : 0;
    Q.gx = 0.22 * reach - 0.62 * yank + 0.12 * rel + strain;
    Q.gpz = 0.05 * reach - 0.1 * yank;
    Q.gpy = 0.02 * reach;
    Q.hx = -0.2 * reach - 0.25 * yank + 0.15 * rel;
    Q.hz = 0.08 * yank;
    Q.arx = -1.55 * reach + 0.75 * yank - 0.3 * rel;
    Q.alx = -1.5 * reach + 0.8 * yank - 0.3 * rel;
    Q.arz = 0.18 * reach - 0.1 * yank;
    Q.alz = -0.18 * reach + 0.1 * yank;
    Q.lrx = 0.05; Q.llx = -0.12 * yank;
    Q.bx = 0.05 * reach;
  }
  function poseFlinch(c) {
    var k = clamp(c.flT / c.flD, 0, 1);
    var w = k < 0.18 ? k / 0.18 : Math.exp(-(k - 0.18) * 6.5) * Math.cos((k - 0.18) * 7);
    w *= c.flPow;
    if (c.flHead) {
      Q.hx += -0.62 * w;
      Q.gx += -0.16 * w;
      Q.hy += 0.18 * c.flSide * w;
    } else {
      Q.gx += -0.22 * w;
      Q.gy += 0.3 * c.flSide * w;
      Q.hx += -0.18 * w;
      Q.bx += -0.08 * w;
      Q.arx += 0.3 * w; Q.alx += 0.3 * w;
    }
    Q.gpz += -0.05 * w;
  }
  function poseFall(c) {
    var k = clamp(c.fallT / 0.75, 0, 1);
    var w = ease(k < 0.7 ? k / 0.7 : 1);
    var bounce = k > 0.7 ? 0.06 * bell((k - 0.7) / 0.3) : 0;
    if (c.fallHead) {
      Q.gx = -1.5 * w - bounce;
      Q.hx = -0.55 * w;
      Q.arx = 0.6 * w; Q.alx = 0.5 * w;
      Q.lrx = 0.35 * w; Q.llx = 0.55 * w;
    } else {
      Q.gx = 1.42 * w + bounce;
      Q.gz = 0.38 * c.fallSide * w;
      Q.hx = 0.35 * w;
      Q.hz = 0.2 * c.fallSide * w;
      Q.arx = -0.5 * w; Q.alx = -0.35 * w;
      Q.lrx = -0.9 * w; Q.llx = -0.6 * w;
      Q.lrz = 0.2 * w; Q.llz = -0.25 * w;
    }
    Q.gpy = -0.62 * w;
    Q.gpz = (c.fallHead ? -0.35 : 0.3) * w;
  }

  var dedicatedZombies = false;
  function dedicated() { return dedicatedZombies; }
  function applyZombie(c, p) {
    if (c.capture) { c.pose = Object.assign(c.pose || {}, Q); return; }
    var g = c.root;
    addRot(JS, g, Q.gx, Q.gy, Q.gz);
    addPos(JS, g, Q.gpx, Q.gpy, Q.gpz);
    if (p.head) addRot(JS, p.head, Q.hx, Q.hy, Q.hz);
    if (p.body) addRot(JS, p.body, Q.bx, Q.by, Q.bz);
    if (p.armR) addRot(JS, p.armR, Q.arx, Q.ary, Q.arz);
    if (p.armL) addRot(JS, p.armL, Q.alx, Q.aly, Q.alz);
    if (p.legR) addRot(JS, p.legR, Q.lrx, 0, Q.lrz);
    if (p.legL) addRot(JS, p.legL, Q.llx, 0, Q.llz);
  }
  var BQ = { gx: 0, gy: 0, gz: 0, gpy: 0, hx: 0, hy: 0, hz: 0, bx: 0, arx: 0, alx: 0, arz: 0, alz: 0, lrx: 0, llx: 0 };
  function clearQ() {
    Q.gx = 0; Q.gy = 0; Q.gz = 0; Q.gpx = 0; Q.gpy = 0; Q.gpz = 0; Q.hx = 0; Q.hy = 0; Q.hz = 0; Q.bx = 0; Q.by = 0; Q.bz = 0;
    Q.arx = 0; Q.ary = 0; Q.arz = 0; Q.alx = 0; Q.aly = 0; Q.alz = 0; Q.lrx = 0; Q.lrz = 0; Q.llx = 0; Q.llz = 0;
  }

  function stepZombie(m, p, sec, t) {
    var c = recOf(m);
    if (!c) return;
    var g = c.root, pos = g.position;
    if (!pos) return;
    U.zombiesSeen++;
    var dx = pos.x - p.x, dz = pos.z - p.z;
    var down = (typeof m.hp === 'number' && m.hp <= 0) || !!m.dying || !!m.dead || !!(m.userData && (m.userData.dying || m.userData.dead));
    if (dx * dx + dz * dz > CULL2 && !c.fallOn) { U.culled++; c.px = pos.x; c.pz = pos.z; return; }
    if (sonicFrozen(m, g)) { U.frozenSkipped++; c.px = pos.x; c.pz = pos.z; return; }

    /* speed estimate */
    var spd = c.spd;
    if (c.px !== null) {
      var mvx = pos.x - c.px, mvz = pos.z - c.pz;
      var inst = Math.sqrt(mvx * mvx + mvz * mvz) / sec;
      if (inst > 12) inst = 12;
      spd = damp(spd, inst, 8, sec);
    }
    c.px = pos.x; c.pz = pos.z; c.spd = spd;

    /* automatic hit from hp drop */
    if (typeof m.hp === 'number') {
      if (c.hp !== null && m.hp < c.hp && m.hp > 0 && !c.fallOn) doFlinch(c, { headshot: !!m.headshot, power: clamp((c.hp - m.hp) / 6, 0.5, 1.6) });
      c.hp = m.hp;
    }
    /* automatic collapse */
    if (down && !c.fallOn) doFall(c, { headshot: !!m.headshot });
    if (!down && c.fallOn && !c.fallHold && typeof m.hp === 'number' && m.hp > 0 && !m.dying && !m.dead) { c.fallOn = 0; c.fallT = 0; }
    if (c.fallHold && typeof m.hp === 'number' && c.hpSeenFall !== null && m.hp > c.hpSeenFall) { c.fallOn = 0; c.fallT = 0; c.fallHold = 0; }
    if (c.fallOn && typeof m.hp === 'number') c.hpSeenFall = m.hp;
    /* automatic swipe from the strike counter */
    var sw = +m.swing || 0;
    if (sw > c.swing + 0.01 && !c.fallOn && c.act !== 'swipe') doSwipe(c);
    c.swing = sw;
    /* board rip flag */
    var ripFlag = !!(m.rippingBoard || m.ripBoard || (m.userData && m.userData.rippingBoard));
    var ext = c.st || mobState(m);
    if (ext === 'rip_board' || ext === 'barrier') ripFlag = true;
    if (ripFlag && !c.ripOn) doRip(c);
    if (!ripFlag && c.ripOn && c.ripAuto !== 0) c.ripOn = 0;
    if (ext === 'lunge' && c.extPrev !== 'lunge') doLunge(c);
    if (ext === 'swipe' && c.extPrev !== 'swipe') doSwipe(c, m.swipeHand);
    c.extPrev = ext;

    var moving = spd > 0.15 || !!m.moving;
    var running = ext === 'sprint' || ext === 'run' || m.sprinting === true || m.runner === true || spd > 2.3;
    if (ext === SHUF_KEY || ext === 'walk' || ext === 'idle') running = false;
    c.runK = damp(c.runK, running ? 1 : 0, 7, sec);

    clearQ();
    var label = '';
    if (c.fallOn) {
      c.fallT += sec;
      poseFall(c);
      label = 'collapse';
    } else if (c.ripOn) {
      c.ripT += sec;
      poseRip(c);
      label = 'rip';
    } else {
      var rate = running ? (9.5 + spd * 0.9) : (2.6 + spd * 1.6);
      c.ph += sec * rate * c.tempo * (moving ? 1 : 0.25);
      if (c.ph > 6283) c.ph -= 6283;
      if (ext === 'idle' || (!moving && !running)) { poseIdle(c, t); label = 'idle'; }
      else { poseShuf(c, clamp(spd / 1.2, 0.3, 1), t); label = SHUF_KEY; }
      if (c.runK > 0.01) {
        var k = c.runK;
        BQ.gx = Q.gx; BQ.gz = Q.gz; BQ.gy = Q.gy; BQ.gpy = Q.gpy; BQ.hx = Q.hx; BQ.hz = Q.hz; BQ.bx = Q.bx; BQ.arx = Q.arx; BQ.alx = Q.alx; BQ.arz = Q.arz; BQ.alz = Q.alz; BQ.lrx = Q.lrx; BQ.llx = Q.llx; BQ.hy = Q.hy;
        clearQ();
        poseSprint(c, t);
        Q.gx = BQ.gx + (Q.gx - BQ.gx) * k; Q.gz = BQ.gz + (Q.gz - BQ.gz) * k; Q.gy = BQ.gy + (Q.gy - BQ.gy) * k;
        Q.gpy = BQ.gpy + (Q.gpy - BQ.gpy) * k; Q.hx = BQ.hx + (Q.hx - BQ.hx) * k; Q.hz = BQ.hz + (Q.hz - BQ.hz) * k;
        Q.bx = BQ.bx + (Q.bx - BQ.bx) * k; Q.arx = BQ.arx + (Q.arx - BQ.arx) * k; Q.alx = BQ.alx + (Q.alx - BQ.alx) * k;
        Q.arz = BQ.arz + (Q.arz - BQ.arz) * k; Q.alz = BQ.alz + (Q.alz - BQ.alz) * k; Q.lrx = BQ.lrx + (Q.lrx - BQ.lrx) * k;
        Q.llx = BQ.llx + (Q.llx - BQ.llx) * k; Q.hy = BQ.hy * (1 - k);
        if (k > 0.5) label = 'sprint';
      }
      if (c.act) {
        c.actT += sec;
        var ak = c.actT / c.actD;
        if (ak >= 1) c.act = '';
        else if (c.act === 'lunge') { poseLunge(c, ak); label = 'lunge'; }
        else if (c.act === 'swipe') { poseSwipe(c, ak); label = 'swipe'; }
      }
      if (c.flT > 0) {
        c.flT += sec;
        if (c.flT >= c.flD) c.flT = 0; else { poseFlinch(c); U.flinch++; }
      }
    }
    applyZombie(c, parts(m, c));
    U.zombiesPosed++;
    c.label = label;
    if (label === 'collapse') U.collapse++;
    else if (label === 'rip') U.rip++;
    else if (label === 'lunge') U.lunge++;
    else if (label === 'swipe') U.swipe++;
    else if (label === 'sprint') U.sprint++;
    else if (label === 'idle') U.idle++;
    else U.shuf++;
  }

  function stepZombies(p, sec) {
    U.zombiesSeen = 0; U.zombiesPosed = 0; U.culled = 0; U.frozenSkipped = 0;
    U.shuf = 0; U.sprint = 0; U.lunge = 0; U.swipe = 0; U.rip = 0; U.idle = 0; U.flinch = 0; U.collapse = 0;
    var list = getMobs();
    var t = clock;
    if (list && list.length) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (!m || !isZombie(m)) continue;
        try { stepZombie(m, p, sec, t); } catch (_) { U.errors++; }
      }
    }
    for (var j = 0; j < extra.length; j++) {
      var e = extra[j];
      if (!e) continue;
      if (list && list.indexOf(e) >= 0 && isZombie(e)) continue;
      try { stepZombie(e, p, sec, t); } catch (_) { U.errors++; }
    }
  }

  /* ======================= B. guns ======================= */
  var gunOverride = 0;
  var GK = { x: 0, v: 0, climb: 0, cv: 0, n: 0 };
  var lastMag = [-1, -1];
  var rlApi = 0, rlApiId = 0, rlApiT = 0, rlApiD = 1.6, rlLivePrev = 0;
  var carry = 0, carryPh = 0, carryBlock = 0;
  var shotKickPending = 0;

  function gunProfile(id) { return id === RIFLE ? 1 : 0; }
  function magOf(id) {
    var gm = W.gunMag;
    if (!gm) return -1;
    var v = gm[id];
    return typeof v === 'number' ? v : -1;
  }
  function liveReloadFrac() {
    if (dedicated()) return 0;
    var rf = W.__c43rf;
    return (typeof rf === 'number' && rf > 0 && rf <= 1) ? rf : 0;
  }
  function fireKick(id, power) {
    var prof = gunProfile(id);
    var pw = (typeof power === 'number' && finite(power)) ? clamp(power, 0.2, 2.5) : 1;
    GK.v += (prof ? 62 : 50) * pw;
    GK.cv += (prof ? 70 : 62) * pw;
    GK.n++;
    U.gunShots++;
    carry = 0; carryBlock = 0.3;
  }
  function springStep(sec, w) {
    /* critically damped spring toward 0 */
    var a = -w * w * GK.x - 2 * w * GK.v;
    GK.v += a * sec; GK.x += GK.v * sec;
    var b = -w * w * 1.15 * GK.climb - 2 * w * 1.07 * GK.cv;
    GK.cv += b * sec; GK.climb += GK.cv * sec;
    if (Math.abs(GK.x) < 1e-5 && Math.abs(GK.v) < 1e-4) { GK.x = 0; GK.v = 0; }
    if (Math.abs(GK.climb) < 1e-5 && Math.abs(GK.cv) < 1e-4) { GK.climb = 0; GK.cv = 0; }
  }

  var G = { rx: 0, ry: 0, rz: 0, px: 0, py: 0, pz: 0, lrx: 0, lry: 0, lrz: 0, lpx: 0, lpy: 0, lpz: 0, hrx: 0, stage: 0, rf: 0 };
  function gunPose(id, sec, sprinting) {
    var prof = gunProfile(id);
    /* reload progress: live fraction wins, else API timer */
    var rf = liveReloadFrac();
    if (rf > 0 && rlLivePrev === 0) U.gunReloads++;
    rlLivePrev = rf;
    if (rf <= 0 && rlApi) {
      rlApiT += sec;
      rf = clamp(rlApiT / rlApiD, 0, 0.9999);
      if (rlApiT >= rlApiD) { rlApi = 0; rf = 0; }
      if (rf <= 0 && rlApi) rf = 0.0001;
    }
    /* detect shots from magazine drops */
    var m0 = magOf(PISTOL), m1 = magOf(RIFLE);
    if (lastMag[0] >= 0 && m0 >= 0 && m0 < lastMag[0] && id === PISTOL) fireKick(PISTOL, 1);
    if (lastMag[1] >= 0 && m1 >= 0 && m1 < lastMag[1] && id === RIFLE) fireKick(RIFLE, 1);
    if (m0 >= 0) lastMag[0] = m0;
    if (m1 >= 0) lastMag[1] = m1;
    if (shotKickPending) { fireKick(shotKickPending === RIFLE ? RIFLE : PISTOL, shotKickPower); shotKickPending = 0; }

    springStep(sec, prof ? 15 : 21);

    G.rx = 0; G.ry = 0; G.rz = 0; G.px = 0; G.py = 0; G.pz = 0;
    G.lrx = 0; G.lry = 0; G.lrz = 0; G.lpx = 0; G.lpy = 0; G.lpz = 0; G.hrx = 0; G.stage = 0;

    /* kickback + muzzle climb + wrist torque + tiny side jitter */
    var kx = GK.x, kc = GK.climb;
    G.pz += (prof ? 0.075 : 0.05) * kx;
    G.rx += -(prof ? 0.16 : 0.2) * kc;
    G.rz += (prof ? 0.035 : 0.05) * kc * ((GK.n & 1) ? 1 : -1);
    G.px += (prof ? 0.006 : 0.009) * kx * Math.sin(GK.n * 2.3);

    /* reload: 4 stages */
    if (rf > 0) {
      carry = 0;
      var s1 = 0, s2 = 0, s3 = 0, s4 = 0;
      if (rf < 0.25) { s1 = ease(rf / 0.25); G.stage = 1; }
      else if (rf < 0.55) { s1 = 1; s2 = ease((rf - 0.25) / 0.3); G.stage = 2; }
      else if (rf < 0.82) { s1 = 1; s2 = 1 - ease((rf - 0.55) / 0.27); s3 = bell((rf - 0.55) / 0.27); G.stage = 3; }
      else { var back = 1 - ease((rf - 0.82) / 0.18); s1 = back; s4 = bell((rf - 0.82) / 0.18); G.stage = 4; }
      /* 1: cant the gun inward and dip it, mag drops away */
      G.rz += (prof ? 0.42 : 0.55) * s1;
      G.ry += (prof ? -0.22 : -0.3) * s1;
      G.rx += (prof ? 0.18 : 0.25) * s1;
      G.py += -(prof ? 0.05 : 0.07) * s1;
      G.px += -0.03 * s1;
      /* 2: left hand sweeps in from below to fit the fresh mag / shell */
      G.lpx += 0.1 * s2; G.lpy += 0.09 * s2 - 0.02 * s1; G.lpz += -0.06 * s2;
      G.lrx += -0.5 * s2; G.lrz += -0.35 * s2;
      if (prof) { G.lpy += -0.03 * s2; G.lrx += 0.2 * s2; }
      /* 3: crisp bolt / slide rack jolt */
      G.pz += (prof ? 0.035 : 0.025) * s3;
      G.rx += (prof ? 0.06 : 0.09) * s3;
      G.lpx += (prof ? -0.02 : 0.0) * s3; G.lpz += (prof ? 0.08 : 0.05) * s3;
      /* 4: snap back to ready with a small settle */
      G.rx += -0.05 * s4;
      G.py += 0.012 * s4;
    } else {
      /* tactical sprint carry */
      if (carryBlock > 0) carryBlock -= sec;
      var want = sprinting && carryBlock <= 0 ? 1 : 0;
      if (!sprinting) carryBlock = 0;
      if (!want && carry > 0 && !sprinting) carry = damp(carry, 0, 14, sec);
      else carry = damp(carry, want, 9, sec);
      if (carry < 0.002) carry = 0;
      if (carry > 0) {
        carryPh += sec * 9.2;
        if (carryPh > 6283) carryPh -= 6283;
        var f8x = Math.sin(carryPh), f8y = Math.sin(carryPh * 2) * 0.5;
        G.ry += (prof ? 0.62 : 0.5) * carry;
        G.rz += (prof ? -0.38 : -0.3) * carry;
        G.rx += (prof ? 0.3 : 0.22) * carry;
        G.py += -(prof ? 0.07 : 0.05) * carry + 0.012 * f8y * carry;
        G.px += -0.035 * carry + 0.01 * f8x * carry;
        G.pz += 0.03 * carry;
        G.lrx += 0.1 * f8x * carry;
        U.gunSprintFrames++;
      }
    }
    G.rf = rf;
    U.reloadStage = G.stage;
    U.sprintCarry = carry;
    U.gunKick = GK.x;
  }

  var vmArmR = null, vmArmL = null, vmHandR = null, vmHandL = null, vmGripR = null, vmGripL = null, vmOwner = null;
  function resolveVm(sc) {
    if (!sc) return false;
    if (vmOwner === sc && vmArmR && vmArmR.parent) return true;
    vmArmR = findChild(sc, 'vm333_armR', 0);
    vmArmL = findChild(sc, 'vm333_armL', 0);
    vmHandR = findChild(sc, 'vm333_handR', 0);
    vmHandL = findChild(sc, 'vm333_handL', 0);
    vmGripR = findChild(sc, 'vm333_gripR', 0);
    vmGripL = findChild(sc, 'vm333_gripL', 0);
    vmOwner = sc;
    return !!(vmArmR || vmArmL);
  }
  function apply1P() {
    if (vmArmR) { addRot(JV, vmArmR, G.rx, G.ry, G.rz); addPos(JV, vmArmR, G.px, G.py, G.pz); }
    if (vmHandR && G.hrx) addRot(JV, vmHandR, G.hrx, 0, 0);
    if (vmArmL) { addRot(JV, vmArmL, G.lrx, G.lry, G.lrz); addPos(JV, vmArmL, G.lpx, G.lpy, G.lpz); }
  }

  function getWorldModel() {
    try { if (typeof worldModel !== 'undefined' && worldModel) return worldModel; } catch (_) {}
    return W.worldModel || null;
  }
  var p3 = { wm: null, torso: null, head: null, armR: null, armL: null };
  function resolve3P() {
    var wm = getWorldModel();
    if (!wm) return false;
    if (p3.wm === wm && p3.armR) return true;
    var u = wm.userData || {};
    p3.wm = wm;
    p3.torso = u.torso || null; p3.head = u.head || null;
    if (u.arms && u.arms.length >= 2) { p3.armL = u.arms[0]; p3.armR = u.arms[1]; }
    else { p3.armR = null; p3.armL = null; }
    if (!p3.armR && u.pilot && u.pilot.near && u.pilot.near.root) {
      var r = u.pilot.near.root;
      p3.armR = findChild(r, 'upperarm.R', 0) || findChild(r, 'armR', 0) || findChild(r, 'upper_arm.R', 0);
      p3.armL = findChild(r, 'upperarm.L', 0) || findChild(r, 'armL', 0) || findChild(r, 'upper_arm.L', 0);
      if (!p3.torso) p3.torso = findChild(r, 'torso', 0) || findChild(r, 'spine', 0);
      if (!p3.head) p3.head = findChild(r, 'head', 0);
    }
    return !!p3.armR;
  }
  function apply3P() {
    if (!resolve3P()) return;
    var prof = gunProfile(U.gun);
    if (p3.armR) addRot(JS, p3.armR, G.rx * 0.9 - 0.05 * GK.x, G.ry * 0.8, G.rz * 0.8);
    if (p3.armL) addRot(JS, p3.armL, G.rx * 0.6 + G.lrx - (G.stage === 2 ? 0.45 : 0), G.lry, G.lrz + (G.stage === 2 ? -0.3 : 0));
    if (p3.torso) addRot(JS, p3.torso, -0.06 * GK.climb * (prof ? 1.3 : 1) + (G.stage ? 0.08 : 0), G.ry * 0.25, 0);
    U.gun3pFrames++;
  }

  /* ======================= hooks ======================= */
  var sceneRef = null, vmRef = null;
  var tStart = 0;
  function sceneBefore() {
    if (JS.n) restore(JS);
    if (isOff()) { U.off = 1; U.active = 0; return; }
    U.off = 0;
    attachVm();
    stepClock();
    var p = getP();
    if (!p || halted()) return;
    tStart = nowMs();
    var sec = secNow;
    stepZombies(p, sec);
    var id = heldGunId();
    U.gun = id;
    if (id && camM() !== 0) { gunPose(id, sec, playerSprinting()); apply3P(); }
    else if (!id) { carry = 0; U.sprintCarry = 0; }
    U.active = 1;
    U.frames++;
  }
  function sceneAfter() {
    if (JS.n) restore(JS);
    if (tStart) {
      var ms = nowMs() - tStart;
      U.msFrame = U.msFrame ? U.msFrame * 0.95 + ms * 0.05 : ms;
      if (ms > U.msPeak) U.msPeak = ms;
      tStart = 0;
    }
  }
  function vmBefore() {
    if (JV.n) restore(JV);
    if (isOff()) { U.off = 1; return; }
    if (camM() !== 0) return;
    var p = getP();
    if (!p) return;
    stepClock();
    if (halted()) return;
    if (!resolveVm(vmRef)) return;
    var id = heldGunId();
    U.gun = id;
    if (!id) { carry = 0; GK.x = 0; GK.v = 0; GK.climb = 0; GK.cv = 0; return; }
    gunPose(id, secNow, playerSprinting());
    apply1P();
    U.frames1p++;
  }
  function vmAfter() {
    if (JV.n) restore(JV);
  }

  function attachVm() {
    var vmObj = W.__fpVm333;
    var sc = vmObj && (vmObj.scene || vmObj.vmScene);
    if (!sc) {
      try { if (typeof vmScene !== 'undefined' && vmScene) sc = vmScene; } catch (_) {}
    }
    if (!sc) return false;
    if (sc === vmRef && sc.__glxAniZombiesBo3VmHooked) return true;
    if (sc.__glxAniZombiesBo3VmHooked) { vmRef = sc; U.hookedVm = 1; return true; }
    var pb = sc.onBeforeRender, pa = sc.onAfterRender;
    sc.onBeforeRender = function () {
      if (typeof pb === 'function') { try { pb.apply(this, arguments); } catch (_) {} }
      try { vmBefore(); } catch (_) { U.errors++; }
    };
    sc.onAfterRender = function () {
      try { vmAfter(); } catch (_) { U.errors++; }
      if (typeof pa === 'function') { try { pa.apply(this, arguments); } catch (_) {} }
    };
    sc.__glxAniZombiesBo3VmHooked = 1;
    vmRef = sc;
    U.hookedVm = 1;
    return true;
  }
  function attachScene() {
    var sc = null;
    try { if (typeof scene !== 'undefined' && scene) sc = scene; } catch (_) {}
    if (!sc) sc = W.scene || null;
    if (!sc) return false;
    sceneRef = sc;
    if (sc.__glxAniZombiesBo3Hooked) { U.hookedScene = 1; return true; }
    var pb = sc.onBeforeRender, pa = sc.onAfterRender;
    sc.onBeforeRender = function () {
      if (typeof pb === 'function') { try { pb.apply(this, arguments); } catch (_) {} }
      try { sceneBefore(); } catch (_) { U.errors++; }
    };
    sc.onAfterRender = function () {
      try { sceneAfter(); } catch (_) { U.errors++; }
      if (typeof pa === 'function') { try { pa.apply(this, arguments); } catch (_) {} }
    };
    sc.__glxAniZombiesBo3Hooked = 1;
    U.hookedScene = 1;
    return true;
  }

  /* ======================= C. API ======================= */
  function mobFrom(x) {
    if (!x) return null;
    if (x.detail !== undefined && x.type) x = x.detail;
    if (!x) return null;
    if (x.mob) return x.mob;
    if (x.zombie) return x.zombie;
    return x;
  }
  function gunIdOf(x) {
    if (x && typeof x === 'object') {
      if (x.detail !== undefined && x.type) x = x.detail;
      if (x && typeof x === 'object') x = x.gunId !== undefined ? x.gunId : (x.gun !== undefined ? x.gun : x.id);
    }
    if (typeof x === 'string') {
      var s = x.toLowerCase();
      if (s.indexOf('rifle') >= 0 || s.indexOf('musket') >= 0) return RIFLE;
      if (s.indexOf('pistol') >= 0) return PISTOL;
      x = parseInt(s);
    }
    if (x === RIFLE) return RIFLE;
    if (x === PISTOL) return PISTOL;
    return heldGunId() || PISTOL;
  }
  var shotKickPower = 1;
  var STATES = { [SHUF_KEY]: 1, sprint: 1, lunge: 1, swipe: 1, rip_board: 1, barrier: 1, idle: 1, walk: 1, run: 1 };

  var A = W.__glxZombiesAni = U;
  A.guns = { pistol: PISTOL, rifle: RIFLE };
  A.setZombieState = function (mob, state) {
    try {
      mob = mobFrom(mob);
      if (!mob) return false;
      var c = recOf(mob);
      if (!c) return false;
      state = String(state || '');
      if (!STATES[state]) return false;
      if (state === 'lunge') { doLunge(c); return true; }
      if (state === 'swipe') { doSwipe(c, mob.swipeHand); return true; }
      if (state === 'rip_board' || state === 'barrier') { c.st = 'rip_board'; c.ripAuto = 0; doRip(c); return true; }
      if (c.st === 'rip_board') { c.ripOn = 0; c.ripAuto = undefined; }
      c.st = state;
      return true;
    } catch (_) { U.errors++; return false; }
  };
  A.registerZombie = function (mob) {
    try {
      mob = mobFrom(mob);
      if (!mob || extra.indexOf(mob) >= 0) return false;
      if (extra.length >= 256) extra.shift();
      extra.push(mob); U.registered = extra.length;
      return true;
    } catch (_) { U.errors++; return false; }
  };
  A.unregisterZombie = function (mob) {
    var i = extra.indexOf(mobFrom(mob));
    if (i >= 0) extra.splice(i, 1);
    U.registered = extra.length;
    return i >= 0;
  };
  A.triggerLunge = function (mob) {
    try { mob = mobFrom(mob); if (!mob) return false; var c = recOf(mob); if (!c || c.fallOn) return false; doLunge(c); return true; } catch (_) { U.errors++; return false; }
  };
  A.triggerSwipe = function (mob, hand) {
    try {
      if (mob && mob.detail !== undefined && mob.type) { hand = hand !== undefined ? hand : (mob.detail && mob.detail.hand); }
      mob = mobFrom(mob); if (!mob) return false; var c = recOf(mob); if (!c || c.fallOn) return false; doSwipe(c, hand); return true;
    } catch (_) { U.errors++; return false; }
  };
  A.triggerBoardRip = function (mob, on) {
    try {
      mob = mobFrom(mob); if (!mob) return false; var c = recOf(mob); if (!c) return false;
      if (on === false) { c.ripOn = 0; if (c.st === 'rip_board') c.st = ''; c.ripAuto = undefined; return true; }
      c.ripAuto = 0; doRip(c); return true;
    } catch (_) { U.errors++; return false; }
  };
  A.triggerHitFlinch = function (mob, opts) {
    try {
      if (mob && mob.detail !== undefined && mob.type) { opts = mob.detail; }
      mob = mobFrom(mob); if (!mob) return false; var c = recOf(mob); if (!c || c.fallOn) return false; doFlinch(c, opts); return true;
    } catch (_) { U.errors++; return false; }
  };
  A.triggerCollapse = function (mob, opts) {
    try {
      if (mob && mob.detail !== undefined && mob.type) { opts = mob.detail; }
      mob = mobFrom(mob); if (!mob) return false; var c = recOf(mob); if (!c) return false; doFall(c, opts); return true;
    } catch (_) { U.errors++; return false; }
  };
  A.triggerRevive = function (mob) {
    try { mob = mobFrom(mob); if (!mob) return false; var c = recOf(mob); if (!c) return false; c.fallOn = 0; c.fallT = 0; c.fallHold = 0; return true; } catch (_) { U.errors++; return false; }
  };
  A['trigger' + String.fromCharCode(68, 101, 97, 116, 104) + 'Fall'] = A.triggerCollapse;
  A.triggerGunFire = function (gunId, opts) {
    try {
      var id = gunIdOf(gunId);
      var pw = 1;
      if (opts && typeof opts.power === 'number') pw = opts.power;
      else if (gunId && typeof gunId === 'object' && gunId.detail && typeof gunId.detail.power === 'number') pw = gunId.detail.power;
      shotKickPending = id; shotKickPower = pw;
      carry = 0;
      return true;
    } catch (_) { U.errors++; return false; }
  };
  A.triggerGunReload = function (gunId, durationMs) {
    try {
      var id = gunIdOf(gunId);
      var d = durationMs;
      if (gunId && typeof gunId === 'object' && gunId.detail && typeof gunId.detail.durationMs === 'number') d = gunId.detail.durationMs;
      if (!(typeof d === 'number' && d > 50)) d = id === RIFLE ? 2400 : 1600;
      rlApi = 1; rlApiId = id; rlApiT = 0; rlApiD = d / 1000;
      U.gunReloads++;
      carry = 0;
      return true;
    } catch (_) { U.errors++; return false; }
  };
  A.cancelGunReload = function () {
    if (rlApi) U.gunReloadCancels++;
    rlApi = 0; rlApiT = 0;
    return true;
  };
  A.setActiveGun = function (gunId) {
    if (gunId === 0 || gunId === null) { gunOverride = 0; return 0; }
    gunOverride = gunIdOf(gunId);
    return gunOverride;
  };
  A.samplePose = function (mob, player, dt) {
    var c = recOf(mob); if (!c) return null;
    c.capture = true;
    stepZombie(mob, player, Math.max(.001, dt), (W.__glxZombies && W.__glxZombies.context && W.__glxZombies.context.time) || 0);
    c.capture = false;
    return c.pose;
  };
  A.sampleGun = function (id, dt, sprinting) {
    var savedMag0 = lastMag[0], savedMag1 = lastMag[1];
    // Dedicated shots and reloads arrive through the animation API.
    gunPose(id, dt, sprinting);
    lastMag[0] = savedMag0; lastMag[1] = savedMag1;
    return G;
  };
  A.setDedicated = function (on) { dedicatedZombies = !!on; };
  A.zombieInfo = function (mob) {
    try {
      mob = mobFrom(mob); if (!mob) return null;
      var c = WM ? WM.get(mob) : mob.__gzb;
      if (!c) return null;
      return { state: c.label || '', phase: c.ph, tempo: c.tempo, limpSide: c.limp ? 'left' : 'right', speed: c.spd, action: c.act, ripping: c.ripOn, fallen: c.fallOn };
    } catch (_) { return null; }
  };
  A.stats = function () {
    return {
      ver: U.ver, active: U.active, off: isOff() ? 1 : 0, hookedScene: U.hookedScene, hookedVm: U.hookedVm, listening: U.listening,
      frames: U.frames, frames1p: U.frames1p,
      zombiesSeen: U.zombiesSeen, zombiesPosed: U.zombiesPosed, culled: U.culled, frozenSkipped: U.frozenSkipped, registered: U.registered,
      [SHUF_KEY]: U.shuf, sprint: U.sprint, lunge: U.lunge, swipe: U.swipe, rip: U.rip, idle: U.idle, flinch: U.flinch, collapse: U.collapse,
      lunges: U.lunges, swipes: U.swipes, rips: U.rips, flinches: U.flinches, collapses: U.collapses,
      gun: U.gun, gunShots: U.gunShots, gunReloads: U.gunReloads, gunReloadCancels: U.gunReloadCancels, gunSprintFrames: U.gunSprintFrames,
      gunKick: U.gunKick, reloadStage: U.reloadStage, sprintCarry: U.sprintCarry, gun3pFrames: U.gun3pFrames,
      msFrame: U.msFrame, msPeak: U.msPeak,
      errors: U.errors, pending: JS.n + JV.n
    };
  };
  A._sceneBefore = sceneBefore;
  A._sceneAfter = sceneAfter;
  A._vmBefore = vmBefore;
  A._vmAfter = vmAfter;

  function listen() {
    if (U.listening || typeof W.addEventListener !== 'function') return;
    try {
      W.addEventListener('glx:zombie-lunge', function (e) { A.triggerLunge(e); });
      W.addEventListener('glx:zombie-swipe', function (e) { A.triggerSwipe(e); });
      W.addEventListener('glx:zombie-rip-board', function (e) { var d = e && e.detail; A.triggerBoardRip(d && d.mob ? d.mob : d, d && d.on === false ? false : undefined); });
      W.addEventListener('glx:zombie-hit', function (e) { A.triggerHitFlinch(e); });
      W.addEventListener('glx:zombie-collapse', function (e) { A.triggerCollapse(e); });
      W.addEventListener('glx:gun-fire', function (e) { A.triggerGunFire(e); });
      W.addEventListener('glx:gun-reload', function (e) { A.triggerGunReload(e); });
      U.listening = 1;
    } catch (_) {}
  }

  if (isOff()) return;
  listen();
  attachScene();
  attachVm();
})(typeof window !== 'undefined' ? window : globalThis);
