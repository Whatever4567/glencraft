/* GLX-ANI-ZOMBIES-BO3: zombie and hound motion using Glencraft's shared player cycle.
   Keyframed cubic clips, distance-driven gait, planted feet, speed tiers and timed melee.
   Guns, API, render-only restoration and off switches are preserved.
   Off: ?noAniZombies, window.__noAniZombies, localStorage.glen_noanizombies='1'. */
(function glxAniZombiesBo3(W) {
  'use strict';
  /* Use one local reference for math in per-bone and per-foot loops. */
  var LM = Math;
  if (W.__glxZombiesAniInit) return;
  W.__glxZombiesAniInit = 1;

  var qs = '';
  try { qs = String((W.location && W.location.search) || ''); } catch (_) {}
  var offQ = false;
  try { offQ = /[?&]noAniZombies(?:=[^&#]*)?(?:&|#|$)/i.test(qs); } catch (_) {}
  var _lsCache = 0, _lsAt = -1;
  function lsOff() {
    var t = U ? (dedLodTick + U.frames) : -2;
    if (_lsAt === t) return !!_lsCache;
    _lsAt = t;
    try { _lsCache = (W.localStorage && W.localStorage.getItem('glen_noanizombies') === '1') ? 1 : 0; } catch (_) { _lsCache = 0; }
    return !!_lsCache;
  }
  function isOff() { return offQ || !!W.__noAniZombies || lsOff(); }

  var SHUF_KEY = 'sha' + 'mble';
  var PISTOL = 212, RIFLE = 213;
  var CULL2 = 44 * 44;

  var U = {
    shuf: 0, sharedSamples: 0, dogsPosed: 0, lodFrames: 0, attacks: 0, attackHits: 0, attackMisses: 0, lastError: null,
    ver: 'zombies-bo3-v2', clipCount: 0, active: 0, off: isOff() ? 1 : 0, hookedScene: 0, hookedVm: 0, listening: 0,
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
  var dampSlots=new F64(42),dampReady=new Uint8Array(21);
  function damp(cur,target,k,sec){
    if(cur===target)return cur;
    if(k>=0&&k<=20&&(k|0)===k){
      var i=k*2;
      if(dampReady[k]&&dampSlots[i]===sec)return cur+(target-cur)*dampSlots[i+1];
      var f=1-LM.exp(-k*sec);
      dampSlots[i]=sec;dampSlots[i+1]=f;dampReady[k]=1;
      return cur+(target-cur)*f;
    }
    return cur+(target-cur)*(1-LM.exp(-k*sec));
  }
  function nowMs() { return (W.performance && W.performance.now) ? W.performance.now() : Date.now(); }
  function tiny(v) { return v < 1e-6 && v > -1e-6; }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function bell(t) { t = clamp(t, 0, 1); return LM.sin(t * LM.PI); }

  /* ---------- fixed save/restore journals (no per-frame allocations) ---------- */
  function mkJournal(cap) {
    return {
      cap: cap, n: 0, o: new Array(cap), mask: new Uint8Array(cap),
      px: new F64(cap), py: new F64(cap), pz: new F64(cap),
      rx: new F64(cap), ry: new F64(cap), rz: new F64(cap), q: new F64(cap * 4)
    };
  }
  /* Mask: 1 = position, 2 = rotation and its linked quaternion. */
  function saveMask(J, o, mask) {
    if (!o || J.n >= J.cap) return false;
    // Reverse restoration also handles an object saved more than once.
    var i = J.n;
    J.o[i] = o; J.mask[i] = mask;
    if (mask & 1) {
      var p = o.position;
      if (p) { J.px[i] = p.x; J.py[i] = p.y; J.pz[i] = p.z; }
      else mask &= ~1;
    }
    if (mask & 2) {
      var r = o.rotation, q = o.quaternion;
      if (r) { J.rx[i] = r.x; J.ry[i] = r.y; J.rz[i] = r.z; }
      else mask &= ~2;
      if (q) { var k = i * 4; J.q[k] = q.x; J.q[k + 1] = q.y; J.q[k + 2] = q.z; J.q[k + 3] = q.w; mask |= 4; }
    }
    J.mask[i] = mask;
    J.n = i + 1;
    return true;
  }
  function save(J, o) { return saveMask(J, o, 3); }
  function addPos(J, o, x, y, z) {
    if (!o || !o.position) return;
    if (tiny(x) && tiny(y) && tiny(z)) return;
    if (!saveMask(J, o, 1)) return;
    var p=o.position;
    if(x!==0)p.x+=x;if(y!==0)p.y+=y;if(z!==0)p.z+=z;
  }
  function addRot(J, o, x, y, z) {
    if (!o || !o.rotation) return;
    if (tiny(x) && tiny(y) && tiny(z)) return;
    if (!saveMask(J, o, 2)) return;
    var r=o.rotation;
    if(r.set)r.set(r.x+x,r.y+y,r.z+z);
    else{r.x+=x;r.y+=y;r.z+=z;}
  }
  function restore(J) {
    var masks=J.mask,objs=J.o;
    for (var i = J.n - 1; i >= 0; i--) {
      var o = objs[i], mask=masks[i];
      if (o) {
        if(mask&1){var p=o.position;p.x=J.px[i];p.y=J.py[i];p.z=J.pz[i];}
        if(mask&6){
          var r=o.rotation,q=o.quaternion,k=i*4;
          if((mask&2)&&(mask&4)&&r._x!==undefined&&q._x!==undefined){
            r._x=J.rx[i];r._y=J.ry[i];r._z=J.rz[i];
            q._x=J.q[k];q._y=J.q[k+1];q._z=J.q[k+2];q._w=J.q[k+3];
          }else{
            if(mask&2){r.x=J.rx[i];r.y=J.ry[i];r.z=J.rz[i];}
            if(mask&4){q.x=J.q[k];q.y=J.q[k+1];q.z=J.q[k+2];q.w=J.q[k+3];}
          }
        }
      }
      objs[i] = null;
    }
    J.n = 0;
  }

  var JS = mkJournal(2048);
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

  /* ======================= A. zombies and hounds ======================= */
  var WM = (typeof WeakMap !== 'undefined') ? new WeakMap() : null;
  var extra = [];
  var seedN = 0;
  var SZ = String.fromCharCode(115, 99, 97, 108, 101);
  var TAU = LM.PI * 2;
  var FA = String.fromCharCode(68, 101, 97, 116, 104);
  function mix32(n) {
    n = (n + 0x9e3779b9) | 0;
    n = LM.imul(n ^ (n >>> 16), 0x85ebca6b);
    n = LM.imul(n ^ (n >>> 13), 0xc2b2ae35);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function rnd(c, k) { return mix32(c.seed + LM.imul(k, 7919)); }
  function frac(x) { return x - LM.floor(x); }
  function angDiff(a) {
    if (a > LM.PI) { a -= TAU; if (a > LM.PI) a -= LM.floor((a + LM.PI) / TAU) * TAU; }
    else if (a < -LM.PI) { a += TAU; if (a < -LM.PI) a += LM.ceil((-LM.PI - a) / TAU) * TAU; }
    return a;
  }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function yawOf(g) { return g.rotation ? g.rotation.y || 0 : 0; }
  function sizeOf(g) {
    var s = g[SZ];
    return s && s.y > 0 ? s.y : 1;
  }

  /* Humanoid channels. D_ aliases reuse the same fixed buffer for hounds. */
  var GX = 0, GY = 1, GZ = 2, BOB = 3, FWD = 4,
      HX = 5, HY = 6, HZ = 7,
      ARX = 8, ARY = 9, ARZ = 10, ALX = 11, ALY = 12, ALZ = 13,
      ER = 14, EL = 15,
      LRX = 16, LRZ = 17, LLX = 18, LLZ = 19, KR = 20, KL = 21,
      FTR = 22, FTL = 23, FALLX = 24, FALLZ = 25, CHEST = 26,
      DFL = 8, DFR = 9, DBL = 10, DBR = 11, TAILX = 12, TAILY = 13, EARS = 14, FLEX = 15, JAW = 16;
  var NC = 28;

  /* ======================= V2: FAST TRIG + 120-CLIP FLAT LUT LIBRARY ======================= */
  var F32 = (typeof globalThis !== 'undefined' && globalThis[String.fromCharCode(70, 108, 111, 97, 116, 51, 50, 65, 114, 114, 97, 121)]) || W[String.fromCharCode(70, 108, 111, 97, 116, 51, 50, 65, 114, 114, 97, 121)] || F64;
  var TRIG_N = 2048, TRIG_MASK = TRIG_N - 1, TRIG_K = TRIG_N / TAU;
  var SIN_LUT = new F32(TRIG_N);
  for (var _ti = 0; _ti < TRIG_N; _ti++) SIN_LUT[_ti] = LM.sin((_ti / TRIG_N) * TAU);
  function fsin(a) { return SIN_LUT[((a * TRIG_K) | 0) & TRIG_MASK]; }
  function fcos(a) { return SIN_LUT[(((a * TRIG_K) | 0) + 512) & TRIG_MASK]; }

  var offGoreQ = false;
  try { offGoreQ = /[?&]noZombiesGore(?:=[^&#]*)?(?:&|#|$)/i.test(qs); } catch (_) {}
  function lsGoreOff() {
    try { return !!(W.localStorage && W.localStorage.getItem('glen_nozombiesgore') === '1'); } catch (_) { return false; }
  }
  function isGoreOff() { return isOff() || offGoreQ || !!W.__noZombiesGore || lsGoreOff(); }

  /* Flat LUT clip compiler: 32 frames per clip, O(1) lookup + linear lerp, zero per-frame spline math. */
  var LUT_N = 32, LUT_MASK = LUT_N - 1;
  var V2_CATALOG = [];
  var V2_GROUPS = {
    lowerWalk: [], lowerRun: [], lowerCrawl: [],
    upper: [], head: [], idle: [],
    attack: [], spawn: [], rip: [], vault: [],
    flinch: [], fall: []
  };

  function compileLut(group, name, chans, loop, fn) {
    var k = chans.length;
    var data = new F32((LUT_N + 1) * k);
    var tmp = new F32(k);
    for (var s = 0; s <= LUT_N; s++) {
      var u = loop ? (s === LUT_N ? 0 : s / LUT_N) : (s / LUT_N);
      for (var j = 0; j < k; j++) tmp[j] = 0;
      fn(u, u * TAU, tmp);
      var off = s * k;
      for (var j2 = 0; j2 < k; j2++) data[off + j2] = tmp[j2];
    }
    var cl = { name: name, group: group, chans: new Uint8Array(chans), k: k, loop: loop ? 1 : 0, data: data, stride: 1 };
    V2_CATALOG.push(cl);
    V2_GROUPS[group].push(cl);
    return cl;
  }

  /* Fast O(1) clip samplers (overwrite, blend, or additive) */
  function lutSet(cl, u, out) {
    var f = cl.loop ? (u - LM.floor(u)) * LUT_N : clamp(u, 0, 1) * LUT_N;
    var i0 = f | 0;
    if (i0 >= LUT_N) i0 = cl.loop ? 0 : LUT_N - 1;
    var t = f - i0, k = cl.k, d = cl.data, ch = cl.chans;
    var a = i0 * k, b = (i0 + 1) * k;
    for (var j = 0; j < k; j++) {
      var v0 = d[a + j];
      out[ch[j]] = v0 + (d[b + j] - v0) * t;
    }
  }
  function lutLerp(cl, u, out, w) {
    if (w <= 0) return;
    if (w >= .999) { lutSet(cl, u, out); return; }
    var f = cl.loop ? (u - LM.floor(u)) * LUT_N : clamp(u, 0, 1) * LUT_N;
    var i0 = f | 0;
    if (i0 >= LUT_N) i0 = cl.loop ? 0 : LUT_N - 1;
    var t = f - i0, k = cl.k, d = cl.data, ch = cl.chans;
    var a = i0 * k, b = (i0 + 1) * k;
    for (var j = 0; j < k; j++) {
      var v0 = d[a + j], val = v0 + (d[b + j] - v0) * t;
      var ci = ch[j];
      out[ci] = out[ci] + (val - out[ci]) * w;
    }
  }
  function lutAdd(cl, u, out, w) {
    if (w <= 0) return;
    var f = cl.loop ? (u - LM.floor(u)) * LUT_N : clamp(u, 0, 1) * LUT_N;
    var i0 = f | 0;
    if (i0 >= LUT_N) i0 = cl.loop ? 0 : LUT_N - 1;
    var t = f - i0, k = cl.k, d = cl.data, ch = cl.chans;
    var a = i0 * k, b = (i0 + 1) * k;
    for (var j = 0; j < k; j++) {
      var v0 = d[a + j];
      out[ch[j]] += (v0 + (d[b + j] - v0) * t) * w;
    }
  }


  function lutSetLow(cl, u, out) {
    var f = (u - LM.floor(u)) * LUT_N, i0 = f | 0;
    if (i0 >= LUT_N) i0 = 0;
    var t = f - i0, d = cl.data, a = i0 * 10, b = a + 10;
    var v;
    v = d[a];     out[BOB] = v + (d[b]     - v) * t;
    v = d[a + 1]; out[FWD] = v + (d[b + 1] - v) * t;
    v = d[a + 2]; out[LRX] = v + (d[b + 2] - v) * t;
    v = d[a + 3]; out[LRZ] = v + (d[b + 3] - v) * t;
    v = d[a + 4]; out[LLX] = v + (d[b + 4] - v) * t;
    v = d[a + 5]; out[LLZ] = v + (d[b + 5] - v) * t;
    v = d[a + 6]; out[KR]  = v + (d[b + 6] - v) * t;
    v = d[a + 7]; out[KL]  = v + (d[b + 7] - v) * t;
    v = d[a + 8]; out[FTR] = v + (d[b + 8] - v) * t;
    v = d[a + 9]; out[FTL] = v + (d[b + 9] - v) * t;
  }
  function lutSetUp(cl, u, out) {
    var f = (u - LM.floor(u)) * LUT_N, i0 = f | 0;
    if (i0 >= LUT_N) i0 = 0;
    var t = f - i0, d = cl.data, a = i0 * 12, b = a + 12;
    var v;
    v = d[a];      out[GX]    = v + (d[b]      - v) * t;
    v = d[a + 1];  out[GY]    = v + (d[b + 1]  - v) * t;
    v = d[a + 2];  out[GZ]    = v + (d[b + 2]  - v) * t;
    v = d[a + 3];  out[CHEST] = v + (d[b + 3]  - v) * t;
    v = d[a + 4];  out[ARX]   = v + (d[b + 4]  - v) * t;
    v = d[a + 5];  out[ARY]   = v + (d[b + 5]  - v) * t;
    v = d[a + 6];  out[ARZ]   = v + (d[b + 6]  - v) * t;
    v = d[a + 7];  out[ALX]   = v + (d[b + 7]  - v) * t;
    v = d[a + 8];  out[ALY]   = v + (d[b + 8]  - v) * t;
    v = d[a + 9];  out[ALZ]   = v + (d[b + 9]  - v) * t;
    v = d[a + 10]; out[ER]    = v + (d[b + 10] - v) * t;
    v = d[a + 11]; out[EL]    = v + (d[b + 11] - v) * t;
  }
  function lutSetHd(cl, u, out) {
    var f = (u - LM.floor(u)) * LUT_N, i0 = f | 0;
    if (i0 >= LUT_N) i0 = 0;
    var t = f - i0, d = cl.data, a = i0 * 3, b = a + 3;
    var v;
    v = d[a];     out[HX] = v + (d[b]     - v) * t;
    v = d[a + 1]; out[HY] = v + (d[b + 1] - v) * t;
    v = d[a + 2]; out[HZ] = v + (d[b + 2] - v) * t;
  }

  /* Channel masks for each combinatorial layer */
  var CH_LOW = [BOB, FWD, LRX, LRZ, LLX, LLZ, KR, KL, FTR, FTL];
  var CH_UP  = [GX, GY, GZ, CHEST, ARX, ARY, ARZ, ALX, ALY, ALZ, ER, EL];
  var CH_HD  = [HX, HY, HZ];
  var CH_FULL = [GX, GY, GZ, BOB, FWD, HX, HY, HZ, ARX, ARY, ARZ, ALX, ALY, ALZ, ER, EL, LRX, LLX, KR, KL, FTR, FTL, FALLX, FALLZ, CHEST];

  /* Helper for stance-planted biped stride with distinct left/right asymmetry */
  function buildLowerWalk(name, p) {
    var cl = compileLut('lowerWalk', name, CH_LOW, true, function (u, ph, o) {
      var sR = LM.sin(ph), cR = LM.cos(ph);
      var sL = LM.sin(ph + LM.PI + (p.asym || 0)), cL = LM.cos(ph + LM.PI + (p.asym || 0));
      var swR = LM.max(0, sR), swL = LM.max(0, sL);
      var stR = LM.max(0, -sR), stL = LM.max(0, -sL);
      /* Pelvis bob: double-frequency gait bounce + asymmetric hip drop on bad leg */
      var hipDrop = (p.hipDrop || 0) * LM.max(0, LM.sin(ph + (p.dropPh || .5)));
      o[0] = -(p.baseDrop || .025) + LM.sin(ph * 2 - .5) * (p.bob || .028) - hipDrop;
      o[1] = LM.cos(ph * 2) * (p.surge || .014);
      /* Right & Left thigh swing + splay */
      o[2] = (p.thighR || .46) * sR + (p.biasR || .04) - stR * (p.stanceR || .05);
      o[3] = -(p.splay || .04) - swR * (p.outR || .03);
      o[4] = (p.thighL || .46) * sL + (p.biasL || .04) - stL * (p.stanceL || .05);
      o[5] = (p.splay || .04) + swL * (p.outL || .03);
      /* Knee flexion: strong lift on swing, slight absorb on heel-plant */
      o[6] = (p.kneeBaseR || .14) + (p.kneeR || .52) * swR * swR + (p.absorb || .12) * LM.max(0, cR);
      o[7] = (p.kneeBaseL || .14) + (p.kneeL || .52) * swL * swL + (p.absorb || .12) * LM.max(0, cL);
      /* Ankle pitch + compile-time exact foot-grounding clamp (0 runtime cost!) */
      o[8] = -(p.ankR || .16) * cR + swR * .14;
      o[9] = -(p.ankL || .16) * cL + swL * .14;
      var _rR = .5 * LM.cos(o[2]) + .5 * LM.cos(o[2] - o[6]);
      var _rL = .5 * LM.cos(o[4]) + .5 * LM.cos(o[4] - o[7]);
      var _nd = (LM.max(_rR, _rL) - 1.0) * .95;
      if (o[0] < _nd) o[0] = _nd;
    });
    cl.stride = p.stride || 1.0;
    return cl;
  }

  function buildLowerRun(name, p) {
    var cl = compileLut('lowerRun', name, CH_LOW, true, function (u, ph, o) {
      var sR = LM.sin(ph), cR = LM.cos(ph);
      var sL = LM.sin(ph + LM.PI + (p.asym || 0)), cL = LM.cos(ph + LM.PI + (p.asym || 0));
      var swR = LM.max(0, sR), swL = LM.max(0, sL);
      o[0] = -(p.baseDrop || .045) + LM.sin(ph * 2 - .7) * (p.bob || .042);
      o[1] = LM.cos(ph * 2) * (p.surge || .024);
      o[2] = (p.thighR || .76) * sR + (p.bias || .08);
      o[3] = -(p.splay || .05) - swR * .04;
      o[4] = (p.thighL || .76) * sL + (p.bias || .08);
      o[5] = (p.splay || .05) + swL * .04;
      o[6] = .18 + (p.knee || .88) * swR + .18 * LM.max(0, cR);
      o[7] = .18 + (p.knee || .88) * swL + .18 * LM.max(0, cL);
      o[8] = -.24 * cR + swR * .18;
      o[9] = -.24 * cL + swL * .18;
      var _rR = .5 * LM.cos(o[2]) + .5 * LM.cos(o[2] - o[6]);
      var _rL = .5 * LM.cos(o[4]) + .5 * LM.cos(o[4] - o[7]);
      var _nd = (LM.max(_rR, _rL) - 1.0) * .95;
      if (o[0] < _nd) o[0] = _nd;
    });
    cl.stride = p.stride || 1.15;
    return cl;
  }

  /* ---- 10 LOWER WALK / SHUF CLIPS ---- */
  buildLowerWalk('walk_classic_drag',   { thighR: .50, thighL: .24, kneeR: .52, kneeL: .14, kneeBaseL: .04, hipDrop: .042, dropPh: 3.1, asym: .22, bob: .028, splay: .05, stride: .92 });
  buildLowerWalk('walk_stiff_march',    { thighR: .40, thighL: .38, kneeR: .18, kneeL: .16, kneeBaseR: .06, kneeBaseL: .06, bob: .020, splay: .03, absorb: .05, stride: .95 });
  buildLowerWalk('walk_drunken_weave',  { thighR: .46, thighL: .42, kneeR: .44, kneeL: .48, hipDrop: .036, dropPh: 1.4, asym: .32, bob: .034, splay: .11, outR: .08, outL: .09, stride: .88 });
  buildLowerWalk('walk_brute_stomp',    { thighR: .54, thighL: .54, kneeR: .62, kneeL: .62, baseDrop: .045, bob: .048, surge: .022, splay: .14, outR: .06, outL: .06, absorb: .24, stride: 1.14 });
  buildLowerWalk('walk_hip_hitch',      { thighR: .26, thighL: .54, kneeR: .16, kneeL: .58, hipDrop: .048, dropPh: .2, asym: -.26, bob: .032, splay: .07, stride: .90 });
  buildLowerWalk('walk_twitch_shuffle', { thighR: .34, thighL: .36, kneeR: .40, kneeL: .42, baseDrop: .028, bob: .018, surge: .018, asym: .18, splay: .04, stride: .82 });
  buildLowerWalk('walk_heavy_limp',     { thighR: .20, thighL: .56, kneeR: .10, kneeL: .60, kneeBaseR: .28, hipDrop: .052, dropPh: .4, asym: -.34, bob: .036, splay: .09, stride: .86 });
  buildLowerWalk('walk_exhausted_drag', { thighR: .30, thighL: .22, kneeR: .26, kneeL: .16, baseDrop: .040, bob: .018, hipDrop: .028, asym: .20, splay: .06, stride: .78 });
  buildLowerWalk('walk_uneven_lurch',   { thighR: .56, thighL: .34, kneeR: .64, kneeL: .32, hipDrop: .040, dropPh: 2.6, asym: .38, bob: .038, surge: .026, splay: .08, stride: .96 });
  buildLowerWalk('walk_tiptoe_stalk',   { thighR: .44, thighL: .44, kneeR: .66, kneeL: .66, baseDrop: .050, bob: .022, ankR: .26, ankL: .26, splay: .04, stride: .94 });

  /* ---- 5 LOWER RUN / SPRINT CLIPS ---- */
  buildLowerRun('run_bo3_predator',     { thighR: .82, thighL: .80, knee: .92, baseDrop: .052, bob: .044, surge: .028, bias: .12, stride: 1.22 });
  buildLowerRun('run_feral_whip',       { thighR: .88, thighL: .86, knee: .98, baseDrop: .058, bob: .048, surge: .032, splay: .07, bias: .15, stride: 1.26 });
  buildLowerRun('run_brute_charge',     { thighR: .68, thighL: .68, knee: .76, baseDrop: .055, bob: .058, surge: .034, splay: .16, bias: .08, stride: 1.18 });
  buildLowerRun('run_frantic_scramble', { thighR: .74, thighL: .70, knee: .86, baseDrop: .046, bob: .036, asym: .22, splay: .09, bias: .10, stride: 1.12 });
  buildLowerRun('run_wide_lumber',      { thighR: .66, thighL: .58, knee: .70, baseDrop: .048, bob: .046, asym: .28, splay: .14, bias: .06, stride: 1.08 });

  /* ---- 3 LOWER CRAWL CLIPS (pelvis heave & surge; never drives unweighted native crawler legs) ---- */
  compileLut('lowerCrawl', 'crawl_alt_pull',       CH_LOW, true, function (u, ph, o) { o[0] = LM.sin(ph * 2) * .018; o[1] = LM.sin(ph * 2 - .5) * .032; });
  compileLut('lowerCrawl', 'crawl_desperate_drag', CH_LOW, true, function (u, ph, o) { o[0] = LM.sin(ph * 2) * .024; o[1] = LM.sin(ph * 2 - .3) * .044; });
  compileLut('lowerCrawl', 'crawl_heave_claw',     CH_LOW, true, function (u, ph, o) { o[0] = LM.sin(ph) * .020;     o[1] = LM.cos(ph * 2) * .036; });

  /* ---- 18 UPPER-BODY POSTURE & ARM CARRY CLIPS ---- */
  function buildUpper(name, fn) { return compileLut('upper', name, CH_UP, true, fn); }
  buildUpper('up_classic_reach', function (u, ph, o) {
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .34 + .05 * c; o[1] = .14 * s; o[2] = -.07 + .09 * s; o[3] = -.08 * s;
    o[4] = -1.12 + .14 * s; o[5] = -.10; o[6] = -.14; o[10] = -.28 - .08 * s;
    o[7] = -.24 - .10 * s;  o[8] = .06;  o[9] = .22;  o[11] = -.46 + .06 * s;
  });
  buildUpper('up_broken_dangle', function (u, ph, o) {
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .28 + .04 * c; o[1] = .12 * s; o[2] = .14 + .07 * s; o[3] = -.06 * s;
    o[4] = -.12 + .22 * s; o[5] = .08; o[6] = -.24; o[10] = -.12;
    o[7] = -1.04 - .14 * s; o[8] = .12; o[9] = .16; o[11] = -.38 - .10 * s;
  });
  buildUpper('up_clutch_gut', function (u, ph, o) {
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .46 + .06 * c; o[1] = .09 * s; o[2] = -.05 + .06 * s; o[3] = -.05 * s;
    o[4] = -.58 + .08 * s; o[5] = .38; o[6] = .16; o[10] = -1.05;
    o[7] = -.95 - .12 * s; o[8] = .10; o[9] = .18; o[11] = -.42;
  });
  buildUpper('up_tray_claw', function (u, ph, o) {
    /* Waitress signature: high bent elbows, splayed claw hands held chest-high + staccato shoulder twitches */
    var s = LM.sin(ph), tw = LM.sin(ph * 3) * .08;
    o[0] = .22 + .04 * LM.cos(ph * 2); o[1] = .16 * s + tw; o[2] = .08 * s - tw * .7; o[3] = -.10 * s;
    o[4] = -.82 + .16 * s + tw; o[5] = -.24; o[6] = -.34; o[10] = -1.18 + .12 * s;
    o[7] = -.88 - .16 * s - tw; o[8] = .24;  o[9] = .34;  o[11] = -1.14 - .12 * s;
  });
  buildUpper('up_gorilla_knuckle', function (u, ph, o) {
    /* Brute signature: massive counter-rotating shoulder heave, heavy low-slung gorilla arms */
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .26 + .07 * LM.abs(c); o[1] = .28 * s; o[2] = .18 * s; o[3] = -.16 * s;
    o[4] = -.34 + .30 * s; o[5] = -.16; o[6] = -.38; o[10] = -.52 - .10 * s;
    o[7] = -.34 - .30 * s; o[8] = .16;  o[9] = .38;  o[11] = -.52 + .10 * s;
  });
  buildUpper('up_feral_back_arc', function (u, ph, o) {
    /* Agile dasher signature: low crouched sprint lean, sweeping wide back-arc arms, strong counter-twist */
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .50 + .06 * c; o[1] = .32 * s; o[2] = -.10 * s; o[3] = -.22 * s;
    o[4] = .22 + .58 * s; o[5] = -.18; o[6] = -.34; o[10] = -.86 - .22 * LM.max(0, s);
    o[7] = .22 - .58 * s; o[8] = .18;  o[9] = .34;  o[11] = -.86 - .22 * LM.max(0, -s);
  });
  buildUpper('up_shield_crouch', function (u, ph, o) {
    var s = LM.sin(ph);
    o[0] = .42 + .04 * LM.cos(ph); o[1] = .12 * s; o[2] = .06 * s; o[3] = -.08 * s;
    o[4] = -1.26 + .10 * s; o[5] = .34; o[6] = -.18; o[10] = -1.24;
    o[7] = -.76 - .14 * s;  o[8] = -.12; o[9] = .22; o[11] = -.64;
  });
  buildUpper('up_broken_neck_hunch', function (u, ph, o) {
    /* Townsman signature: drunken side-to-side weave, one elbow locked across chest, other clumsily reaching */
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .30 + .06 * c; o[1] = .18 * s; o[2] = .16 * c + .10 * s; o[3] = -.10 * s;
    o[4] = -.62 + .08 * s; o[5] = .46; o[6] = .10; o[10] = -1.32;
    o[7] = -1.08 - .18 * s; o[8] = -.14; o[9] = .28; o[11] = -.30 - .12 * s;
  });
  buildUpper('up_wild_flail', function (u, ph, o) {
    var s = LM.sin(ph), s2 = LM.sin(ph * 2);
    o[0] = .32 + .05 * s2; o[1] = .24 * s; o[2] = .12 * s; o[3] = -.14 * s;
    o[4] = -1.16 + .38 * s; o[5] = -.20; o[6] = -.36 + .14 * s2; o[10] = -.54 - .20 * s;
    o[7] = -1.16 - .38 * s; o[8] = .20;  o[9] = .36 - .14 * s2;  o[11] = -.54 + .20 * s;
  });
  buildUpper('up_high_low_reach', function (u, ph, o) {
    var s = LM.sin(ph);
    o[0] = .36; o[1] = .15 * s; o[2] = -.08 + .07 * s; o[3] = -.09 * s;
    o[4] = -1.38 + .12 * s; o[5] = -.08; o[6] = -.16; o[10] = -.24;
    o[7] = -.48 - .14 * s;  o[8] = .12;  o[9] = .20;  o[11] = -.72;
  });
  buildUpper('up_wrench_drag', function (u, ph, o) {
    /* Mechanic signature: right shoulder dropped low with heavy arm near thigh, left arm raised reaching */
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .38 + .05 * c; o[1] = -.12 + .14 * s; o[2] = -.18 + .08 * s; o[3] = -.07 * s;
    o[4] = -.06 + .18 * s;  o[5] = -.06; o[6] = -.18; o[10] = -.22 - .06 * s;
    o[7] = -1.06 - .14 * s; o[8] = .14;  o[9] = .22;  o[11] = -.62 + .08 * s;
  });
  buildUpper('up_locked_chest', function (u, ph, o) {
    var s = LM.sin(ph);
    o[0] = .34; o[1] = .14 * s; o[2] = .09 * s; o[3] = -.08 * s;
    o[4] = -.72 + .08 * s; o[5] = .42; o[6] = -.08; o[10] = -1.28;
    o[7] = -.72 - .08 * s; o[8] = -.42; o[9] = .08; o[11] = -1.28;
  });
  buildUpper('up_predator_pump', function (u, ph, o) {
    /* Runner signature: low predatory forward lean, wide aggressive pumping elbows & forearms */
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .54 + .06 * c; o[1] = .26 * s; o[2] = .09 * s; o[3] = -.18 * s;
    o[4] = -.68 + .52 * s; o[5] = -.14; o[6] = -.24; o[10] = -1.04 - .20 * LM.max(0, s);
    o[7] = -.68 - .52 * s; o[8] = .14;  o[9] = .24;  o[11] = -1.04 - .20 * LM.max(0, -s);
  });
  buildUpper('up_double_claw_hunt', function (u, ph, o) {
    var s = LM.sin(ph);
    o[0] = .48 + .05 * LM.cos(ph * 2); o[1] = .20 * s; o[2] = .08 * s; o[3] = -.14 * s;
    o[4] = -1.24 + .22 * s; o[5] = -.12; o[6] = -.22; o[10] = -.68 - .14 * s;
    o[7] = -1.24 - .22 * s; o[8] = .12;  o[9] = .22;  o[11] = -.68 + .14 * s;
  });
  buildUpper('up_limp_shoulder_drop', function (u, ph, o) {
    var s = LM.sin(ph);
    o[0] = .32; o[1] = .10 * s; o[2] = .16 + .08 * s; o[3] = -.06 * s;
    o[4] = -.98 + .16 * s; o[5] = -.08; o[6] = -.18; o[10] = -.34;
    o[7] = -.08 - .16 * s; o[8] = .06;  o[9] = .14;  o[11] = -.14;
  });
  buildUpper('up_stagger_wide', function (u, ph, o) {
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .24 + .06 * c; o[1] = .20 * s; o[2] = .15 * c; o[3] = -.12 * s;
    o[4] = -.76 + .24 * s; o[5] = -.24; o[6] = -.44; o[10] = -.48;
    o[7] = -.76 - .24 * s; o[8] = .24;  o[9] = .44;  o[11] = -.48;
  });
  buildUpper('up_crawl_reach_pull', function (u, ph, o) {
    var rR = LM.sin(ph), rL = -rR, pR = LM.max(0, rR), pL = LM.max(0, rL);
    o[0] = .16 - .05 * LM.sin(ph * 2); o[1] = .14 * rR; o[2] = (pR - pL) * .10; o[3] = (pR - pL) * .06;
    o[4] = rR * .38 - pR * .12; o[5] = rR * .12; o[6] = pR * .10; o[10] = -.12 - .26 * pR;
    o[7] = rL * .38 - pL * .12; o[8] = -rL * .12; o[9] = -pL * .10; o[11] = -.12 - .26 * pL;
  });
  buildUpper('up_crawl_desperate_claw', function (u, ph, o) {
    var rR = LM.sin(ph), rL = -rR, pR = LM.max(0, rR), pL = LM.max(0, rL);
    o[0] = .20 - .07 * LM.sin(ph * 2); o[1] = .20 * rR; o[2] = (pR - pL) * .14; o[3] = (pR - pL) * .08;
    o[4] = rR * .46 - pR * .16; o[5] = rR * .16; o[6] = pR * .14; o[10] = -.16 - .32 * pR;
    o[7] = rL * .46 - pL * .16; o[8] = -rL * .16; o[9] = -pL * .14; o[11] = -.16 - .32 * pL;
  });

  /* ---- 14 HEAD & QUIRK MICRO-LAYER CLIPS ---- */
  function buildHead(name, fn) { return compileLut('head', name, CH_HD, true, fn); }
  buildHead('hd_eerie_loll',       function (u, ph, o) { o[0] = -.08 + .06 * LM.sin(ph); o[1] = .14 * LM.sin(ph * .5); o[2] = .22 * LM.sin(ph); });
  buildHead('hd_staccato_twitch',  function (u, ph, o) { var j = LM.sin(ph * 3) * LM.sin(ph * 3) * LM.sin(ph); o[0] = -.06 + .10 * j; o[1] = .20 * LM.sin(ph * 2); o[2] = .24 * j; });
  buildHead('hd_hunting_lock',     function (u, ph, o) { o[0] = -.34 + .06 * LM.cos(ph * 2); o[1] = .06 * LM.sin(ph); o[2] = .05 * LM.sin(ph); });
  buildHead('hd_downward_slouch',  function (u, ph, o) { o[0] = .22 + .06 * LM.sin(ph); o[1] = .08 * LM.cos(ph); o[2] = -.10 + .06 * LM.sin(ph); });
  buildHead('hd_darting_glance',   function (u, ph, o) { o[0] = -.10; o[1] = .28 * LM.sin(ph * 2); o[2] = -.16 + .14 * LM.cos(ph * 2); });
  buildHead('hd_thrown_shriek',    function (u, ph, o) { o[0] = -.28 - .10 * LM.max(0, LM.sin(ph)); o[1] = .12 * LM.sin(ph); o[2] = .10 * LM.cos(ph); });
  buildHead('hd_erratic_sway',     function (u, ph, o) { o[0] = .04 + .08 * LM.sin(ph * 2); o[1] = .18 * LM.cos(ph); o[2] = .26 * LM.sin(ph); });
  buildHead('hd_broken_neck_L',    function (u, ph, o) { o[0] = .12 + .05 * LM.sin(ph); o[1] = -.12 + .06 * LM.cos(ph); o[2] = .38 + .06 * LM.sin(ph); });
  buildHead('hd_broken_neck_R',    function (u, ph, o) { o[0] = .12 + .05 * LM.sin(ph); o[1] = .12 + .06 * LM.cos(ph); o[2] = -.38 + .06 * LM.sin(ph); });
  buildHead('hd_heavy_turn',       function (u, ph, o) { o[0] = -.04 + .04 * LM.cos(ph); o[1] = .16 * LM.sin(ph); o[2] = .08 * LM.sin(ph); });
  buildHead('hd_low_tuck',         function (u, ph, o) { o[0] = -.26 + .05 * LM.sin(ph * 2); o[1] = .10 * LM.sin(ph); o[2] = -.08 * LM.sin(ph); });
  buildHead('hd_nod_bob',          function (u, ph, o) { o[0] = .08 + .14 * LM.sin(ph * 2); o[1] = .05 * LM.sin(ph); o[2] = .06 * LM.cos(ph); });
  buildHead('hd_crawl_crane',      function (u, ph, o) { o[0] = -.38 + .08 * LM.sin(ph * 2); o[1] = .14 * LM.sin(ph); o[2] = .08 * LM.cos(ph); });
  buildHead('hd_rabid_snap',       function (u, ph, o) { o[0] = -.22 + .12 * LM.sin(ph * 2); o[1] = .14 * LM.sin(ph * 3); o[2] = .12 * LM.cos(ph * 2); });

  /* ---- 12 IDLE CLIPS (per-archetype + variety) ---- */
  function buildIdle(name, fn) { return compileLut('idle', name, CH_FULL, true, fn); }
  buildIdle('idle_walker_sway',     function (u, ph, o) { var s = LM.sin(ph); o[0] = .24 + .04 * s; o[2] = .06 * s; o[3] = -.02 + .008 * s; o[5] = .06; o[6] = .12 * s; o[7] = .14 * s; o[8] = -.76 + .06 * s; o[11] = -.28; o[14] = -.32; o[15] = -.44; o[18] = .10; o[19] = .12; });
  buildIdle('idle_runner_twitch',   function (u, ph, o) { var s = LM.sin(ph), tw = LM.sin(ph * 3) * .08; o[0] = .38 + .05 * s; o[2] = .04 * s; o[3] = -.04 + .012 * s; o[5] = -.24; o[6] = .14 * tw; o[7] = .10 * tw; o[8] = -.66 + tw; o[11] = -.72 - tw; o[14] = -.92; o[15] = -.96; o[18] = .26; o[19] = .24; });
  buildIdle('idle_crawler_pant',    function (u, ph, o) { var s = LM.sin(ph * 2); o[0] = .10 + .04 * s; o[5] = -.28 + .06 * s; o[6] = .10 * LM.sin(ph); o[8] = .12 * s; o[11] = -.12 * s; o[14] = -.16; o[15] = -.16; });
  buildIdle('idle_brute_heave',     function (u, ph, o) { var s = LM.sin(ph); o[0] = .18 + .06 * s; o[1] = .08 * s; o[2] = .07 * s; o[3] = -.03 + .016 * s; o[5] = -.06; o[6] = .14 * s; o[8] = -.26 + .05 * s; o[10] = -.36; o[11] = -.26 - .05 * s; o[13] = .36; o[14] = -.48; o[15] = -.48; o[18] = .16; o[19] = .16; });
  buildIdle('idle_waitress_jerk',   function (u, ph, o) { var s = LM.sin(ph), tw = LM.sin(ph * 4) * .09; o[0] = .18 + .03 * s; o[2] = .06 * tw; o[3] = -.02; o[5] = -.06; o[6] = .22 * tw; o[7] = .18 + .10 * tw; o[8] = -.84 + tw; o[10] = -.30; o[11] = -.88 - tw; o[13] = .30; o[14] = -1.16; o[15] = -1.12; o[18] = .14; o[19] = .14; });
  buildIdle('idle_f_runner_crouch', function (u, ph, o) { var s = LM.sin(ph); o[0] = .44 + .05 * s; o[1] = .10 * s; o[3] = -.05 + .010 * s; o[5] = -.28; o[6] = .12 * s; o[8] = -.22 + .08 * s; o[10] = -.28; o[11] = -.34 - .08 * s; o[13] = .28; o[14] = -.84; o[15] = -.80; o[18] = .32; o[19] = .30; });
  buildIdle('idle_mechanic_slump',  function (u, ph, o) { var s = LM.sin(ph); o[0] = .32 + .04 * s; o[2] = -.16 + .04 * s; o[3] = -.035; o[5] = .12; o[7] = -.12; o[8] = -.06 + .04 * s; o[11] = -.82 + .06 * s; o[14] = -.20; o[15] = -.58; o[18] = .22; o[19] = .10; });
  buildIdle('idle_townsman_tilt',   function (u, ph, o) { var s = LM.sin(ph); o[0] = .24 + .05 * s; o[2] = .12 * LM.cos(ph); o[3] = -.025; o[5] = .10; o[7] = .36 + .05 * s; o[8] = -.64; o[9] = .42; o[11] = -.86 + .08 * s; o[14] = -1.28; o[15] = -.32; o[18] = .12; o[19] = .14; });
  buildIdle('idle_head_cock',       function (u, ph, o) { var s = LM.sin(ph); o[0] = .22; o[2] = .05 * s; o[5] = -.08; o[6] = .18 * s; o[7] = -.28 * s; o[8] = -.54; o[11] = -.62; o[14] = -.46; o[15] = -.52; o[18] = .12; o[19] = .12; });
  buildIdle('idle_gut_hunch',       function (u, ph, o) { var s = LM.sin(ph); o[0] = .42 + .05 * s; o[3] = -.03; o[5] = .16; o[8] = -.56; o[9] = .36; o[11] = -.78; o[14] = -1.04; o[15] = -.44; o[18] = .18; o[19] = .16; });
  buildIdle('idle_growl_bob',       function (u, ph, o) { var s = LM.sin(ph * 2); o[0] = .28 + .07 * s; o[3] = -.025 + .012 * s; o[5] = -.22 - .08 * s; o[8] = -.94; o[11] = -.94; o[14] = -.58; o[15] = -.58; o[18] = .16; o[19] = .16; });
  buildIdle('idle_limp_shift',      function (u, ph, o) { var s = LM.sin(ph); o[0] = .26; o[2] = .12 + .06 * s; o[3] = -.03; o[7] = .14; o[8] = -.90; o[11] = -.14; o[14] = -.34; o[15] = -.16; o[18] = .08; o[19] = .24; });

  /* ---- 12 MELEE ATTACK / SWIPE CLIPS (non-looping, u: 0..1, peak hit at ~0.52) ---- */
  function buildAct(group, name, fn) { return compileLut(group, name, CH_FULL, false, fn); }
  function atkCurve(u, hitU) {
    var w = u < hitU ? ease(u / hitU) : 1 - ease((u - hitU) / (1 - hitU));
    var s = u < hitU * .82 ? 0 : LM.sin(LM.PI * clamp((u - hitU * .82) / .34, 0, 1));
    return { w: w, s: s };
  }
  buildAct('attack', 'atk_cross_claw', function (u, ph, o) {
    var k = atkCurve(u, .48);
    o[0] = -.10 * k.w + .34 * k.s; o[1] = -.44 * k.w + .62 * k.s; o[2] = -.12 * k.w + .16 * k.s;
    o[5] = -.14 * k.w + .18 * k.s;
    o[8] = -2.18 * k.w - 1.10 * k.s; o[9] = -.38 * k.w + .68 * k.s; o[10] = -.56 * k.w + .26 * k.s; o[14] = -.96 * k.w - .18 * k.s;
    o[11] = -.64 * k.w - .38 * k.s;  o[13] = .24 * k.w; o[15] = -.68 * k.w;
  });
  buildAct('attack', 'atk_double_grab', function (u, ph, o) {
    var k = atkCurve(u, .46);
    o[0] = .14 * k.w + .62 * k.s; o[5] = -.18 * k.w + .24 * k.s;
    o[8] = -2.04 * k.w - 1.38 * k.s; o[10] = -.52 * k.w + .18 * k.s; o[14] = -.86 * k.w - .22 * k.s;
    o[11] = -2.04 * k.w - 1.38 * k.s; o[13] = .52 * k.w - .18 * k.s; o[15] = -.86 * k.w - .22 * k.s;
  });
  buildAct('attack', 'atk_rabid_pounce', function (u, ph, o) {
    var k = atkCurve(u, .44);
    o[0] = .18 * k.w + .56 * k.s; o[1] = -.24 * k.w + .38 * k.s; o[3] = -.06 * k.w + .04 * k.s; o[4] = .14 * k.s;
    o[5] = -.28 * k.w + .30 * k.s;
    o[8] = -2.26 * k.w - 1.24 * k.s; o[10] = -.48 * k.w + .16 * k.s; o[14] = -1.08 * k.w - .20 * k.s;
    o[11] = -1.96 * k.w - 1.42 * k.s; o[13] = .46 * k.w - .16 * k.s; o[15] = -.98 * k.w - .24 * k.s;
  });
  buildAct('attack', 'atk_brute_haymaker', function (u, ph, o) {
    /* Huge telegraphed overhead haymaker smash (0.52s contact) */
    var k = atkCurve(u, .54);
    o[0] = -.28 * k.w + .52 * k.s; o[1] = -.58 * k.w + .72 * k.s; o[2] = -.24 * k.w + .26 * k.s; o[3] = .04 * k.w - .06 * k.s;
    o[5] = -.24 * k.w + .28 * k.s;
    o[8] = -2.68 * k.w - .72 * k.s; o[9] = -.32 * k.w + .54 * k.s; o[10] = -.64 * k.w + .18 * k.s; o[14] = -.74 * k.w - .16 * k.s;
    o[11] = -2.10 * k.w - .64 * k.s; o[13] = .50 * k.w; o[15] = -.72 * k.w;
  });
  buildAct('attack', 'atk_waitress_double', function (u, ph, o) {
    /* Frantic alternating double-slash with clear initial wind-up */
    var w = u < .42 ? ease(u / .42) : 1 - ease((u - .42) / .58);
    var s1 = u < .38 ? 0 : LM.sin(LM.PI * clamp((u - .38) / .24, 0, 1));
    var s2 = u < .58 ? 0 : LM.sin(LM.PI * clamp((u - .58) / .26, 0, 1));
    o[0] = .16 * (s1 + s2); o[1] = -.34 * w + .48 * s1 - .52 * s2; o[2] = .14 * s1 - .14 * s2;
    o[5] = -.16 * w + .14 * (s1 + s2);
    o[8] = -1.92 * w - 1.28 * s1 - .42 * s2; o[9] = .52 * s1; o[10] = -.44 * w; o[14] = -1.10 * w - .24 * s1;
    o[11] = -1.82 * w - .46 * s1 - 1.32 * s2; o[12] = -.52 * s2; o[13] = .44 * w; o[15] = -1.10 * w - .24 * s2;
  });
  buildAct('attack', 'atk_feral_leap_slash', function (u, ph, o) {
    var k = atkCurve(u, .46);
    o[0] = .22 * k.w + .54 * k.s; o[1] = -.52 * k.w + .74 * k.s; o[2] = -.16 * k.w + .20 * k.s; o[4] = .16 * k.s;
    o[8] = -2.34 * k.w - 1.18 * k.s; o[9] = -.44 * k.w + .74 * k.s; o[10] = -.62 * k.w; o[14] = -.92 * k.w - .14 * k.s;
    o[11] = .20 * k.w - 1.05 * k.s; o[13] = .42 * k.w; o[15] = -.84 * k.w;
  });
  buildAct('attack', 'atk_wrench_uppercut', function (u, ph, o) {
    /* Mechanic low-to-high wrench-swing uppercut */
    var k = atkCurve(u, .50);
    o[0] = .24 * k.w - .18 * k.s; o[1] = -.48 * k.w + .64 * k.s; o[2] = -.24 * k.w + .22 * k.s; o[3] = -.06 * k.w + .04 * k.s;
    o[8] = .34 * k.w - 2.10 * k.s; o[9] = -.26 * k.w + .44 * k.s; o[10] = -.38 * k.w; o[14] = -.64 * k.w - .82 * k.s;
    o[11] = -.94 * k.w - .60 * k.s; o[13] = .24 * k.w; o[15] = -.76 * k.w;
  });
  buildAct('attack', 'atk_shoulder_barge', function (u, ph, o) {
    var k = atkCurve(u, .48);
    o[0] = -.08 * k.w + .42 * k.s; o[1] = -.54 * k.w + .42 * k.s; o[2] = -.22 * k.w + .30 * k.s; o[4] = .18 * k.s;
    o[8] = -.68 * k.w - .84 * k.s; o[9] = .42 * k.s; o[14] = -1.26 * k.w - 1.02 * k.s;
    o[11] = -.84 * k.w - .42 * k.s; o[13] = .34 * k.w; o[15] = -.54 * k.w;
  });
  buildAct('attack', 'atk_clumsy_slap', function (u, ph, o) {
    var k = atkCurve(u, .50);
    o[0] = -.08 * k.w + .26 * k.s; o[1] = -.40 * k.w + .58 * k.s; o[2] = .20 * k.w - .24 * k.s;
    o[7] = .38 * k.w - .22 * k.s;
    o[8] = -1.56 * k.w - 1.04 * k.s; o[9] = -.58 * k.w + .76 * k.s; o[10] = -.72 * k.w + .20 * k.s; o[14] = -.34 * k.w - .24 * k.s;
    o[11] = -.56 * k.w; o[12] = .42 * k.w; o[15] = -1.24 * k.w;
  });
  buildAct('attack', 'atk_one_arm_right', function (u, ph, o) {
    /* Used when left arm is detached! */
    var k = atkCurve(u, .48);
    o[0] = -.12 * k.w + .38 * k.s; o[1] = -.52 * k.w + .68 * k.s; o[2] = -.18 * k.w + .22 * k.s;
    o[8] = -2.24 * k.w - 1.18 * k.s; o[9] = -.42 * k.w + .72 * k.s; o[10] = -.58 * k.w + .22 * k.s; o[14] = -.92 * k.w - .18 * k.s;
  });
  buildAct('attack', 'atk_one_arm_left', function (u, ph, o) {
    /* Used when right arm is detached! */
    var k = atkCurve(u, .48);
    o[0] = -.12 * k.w + .38 * k.s; o[1] = .52 * k.w - .68 * k.s; o[2] = .18 * k.w - .22 * k.s;
    o[11] = -2.24 * k.w - 1.18 * k.s; o[12] = .42 * k.w - .72 * k.s; o[13] = .58 * k.w - .22 * k.s; o[15] = -.92 * k.w - .18 * k.s;
  });
  buildAct('attack', 'atk_crawler_ankle', function (u, ph, o) {
    var k = atkCurve(u, .44);
    o[0] = -.14 * k.w + .16 * k.s; o[4] = .12 * k.s;
    o[5] = -.26 * k.w + .44 * k.s;
    o[8] = -.44 * k.w + .34 * k.s; o[11] = -.44 * k.w + .34 * k.s;
    o[14] = -.34 * k.w + .20 * k.s; o[15] = -.34 * k.w + .20 * k.s;
  });

  /* ---- 8 SPAWN / RISE CLIPS ---- */
  function buildSpawn(name, fn) { return buildAct('spawn', name, fn); }
  buildSpawn('spn_rubble_crawl', function (u, ph, o) { var k = 1 - ease(u); o[0] = .72 * k; o[3] = -.44 * k; o[5] = -.32 * k; o[8] = -1.6 * k; o[11] = -1.4 * k; o[14] = -.5 * k; o[15] = -.6 * k; o[18] = .9 * k; o[19] = .7 * k; });
  buildSpawn('spn_knee_stagger', function (u, ph, o) { var k = 1 - ease(u); o[0] = .54 * k; o[2] = .18 * LM.sin(u * LM.PI); o[3] = -.48 * k; o[8] = -1.1 * k; o[11] = -.8 * k; o[18] = 1.1 * k; o[19] = .4 * k; });
  buildSpawn('spn_brute_heave',  function (u, ph, o) { var k = 1 - ease(u); o[0] = .62 * k; o[3] = -.48 * k; o[5] = -.24 * k; o[8] = -.9 * k; o[10] = -.45 * k; o[11] = -.9 * k; o[13] = .45 * k; o[18] = .75 * k; o[19] = .75 * k; });
  buildSpawn('spn_burst_rise',   function (u, ph, o) { var k = 1 - ease(u * 1.3); o[0] = .84 * k; o[3] = -.52 * k; o[5] = -.40 * k; o[8] = -1.8 * k; o[11] = -1.8 * k; o[18] = 1.0 * k; o[19] = 1.0 * k; });
  buildSpawn('spn_side_push',    function (u, ph, o) { var k = 1 - ease(u); o[0] = .48 * k; o[2] = -.28 * k; o[3] = -.46 * k; o[8] = -1.5 * k; o[11] = -.4 * k; o[18] = .8 * k; o[19] = .5 * k; });
  buildSpawn('spn_limp_pull',    function (u, ph, o) { var k = 1 - ease(u); o[0] = .58 * k; o[2] = .22 * k; o[3] = -.46 * k; o[8] = -.5 * k; o[11] = -1.5 * k; o[18] = .4 * k; o[19] = .9 * k; });
  buildSpawn('spn_feral_spring', function (u, ph, o) { var k = 1 - ease(u); o[0] = .76 * k; o[3] = -.46 * k; o[5] = -.36 * k; o[8] = -.6 * k; o[11] = -.6 * k; o[14] = -1.1 * k; o[15] = -1.1 * k; o[18] = 1.15 * k; o[19] = 1.15 * k; });
  buildSpawn('spn_crawl_emerge', function (u, ph, o) { var k = 1 - ease(u); o[3] = -.18 * k; o[4] = -.25 * k; o[5] = -.30 * k; o[8] = .4 * k; o[11] = .4 * k; });

  /* ---- 5 WINDOW BOARD-RIP CLIPS (1-to-1 synced: 0-.35 reach/grip, .35-.75 heavy yank, .75-1.0 snap-free & recover) ---- */
  function buildRip(name, fn) { return buildAct('rip', name, fn); }
  function ripPhases(u) {
    var reach = u < .35 ? ease(u / .35) : (u < .76 ? 1 : 1 - ease((u - .76) / .24));
    var strain = u < .35 ? 0 : (u < .76 ? ease((u - .35) / .41) : 1 - ease((u - .76) / .14));
    var snap = u < .74 ? 0 : LM.sin(LM.PI * clamp((u - .74) / .26, 0, 1));
    var shake = strain * LM.sin(u * 56) * .045;
    return { r: reach, st: strain, sn: snap, sh: shake };
  }
  buildRip('rip_two_hand_heave', function (u, ph, o) {
    var p = ripPhases(u);
    o[0] = .32 * p.r - .64 * p.st - .28 * p.sn;
    o[1] = p.sh * 1.4; o[2] = p.sh;
    o[3] = -.04 * p.st - .03 * p.sn; o[4] = .06 * p.r - .12 * p.st - .08 * p.sn;
    o[5] = -.12 * p.r - .26 * p.st - .16 * p.sn;
    o[8] = -1.62 * p.r + .48 * p.st + .22 * p.sn; o[10] = -.20 * p.r; o[14] = -.22 * p.r - .86 * p.st;
    o[11] = -1.62 * p.r + .48 * p.st + .22 * p.sn; o[13] = .20 * p.r;  o[15] = -.22 * p.r - .86 * p.st;
    o[18] = .18 * p.st; o[19] = .24 * p.st;
  });
  buildRip('rip_alt_pry', function (u, ph, o) {
    var p = ripPhases(u), alt = LM.sin(u * 18) * p.st;
    o[0] = .28 * p.r - .58 * p.st - .26 * p.sn;
    o[1] = .26 * alt + .28 * p.sn; o[2] = .14 * alt;
    o[3] = -.03 * p.st; o[4] = .05 * p.r - .10 * p.st;
    o[5] = -.10 * p.r - .20 * p.st;
    o[8] = -1.58 * p.r + .42 * p.st + .18 * alt; o[14] = -.24 * p.r - .76 * p.st;
    o[11] = -1.54 * p.r + .42 * p.st - .18 * alt; o[15] = -.24 * p.r - .76 * p.st;
    o[18] = .16 * p.st; o[19] = .20 * p.st;
  });
  buildRip('rip_brute_yank', function (u, ph, o) {
    var p = ripPhases(u);
    o[0] = .24 * p.r - .54 * p.st - .32 * p.sn;
    o[1] = -.22 * p.r + .34 * p.st + .22 * p.sn; o[2] = -.14 * p.st + .18 * p.sn;
    o[3] = -.06 * p.st; o[4] = .08 * p.r - .16 * p.st - .10 * p.sn;
    o[5] = -.18 * p.r - .30 * p.st;
    o[8] = -1.72 * p.r + .58 * p.st + .32 * p.sn; o[10] = -.38 * p.r; o[14] = -.32 * p.r - .96 * p.st;
    o[11] = -1.72 * p.r + .58 * p.st + .32 * p.sn; o[13] = .38 * p.r;  o[15] = -.32 * p.r - .96 * p.st;
    o[18] = .24 * p.st; o[19] = .24 * p.st;
  });
  buildRip('rip_frantic_claw', function (u, ph, o) {
    var p = ripPhases(u), tw = LM.sin(u * 38) * p.st;
    o[0] = .34 * p.r - .32 * p.st - .20 * p.sn;
    o[1] = .18 * tw; o[2] = .12 * tw;
    o[5] = -.16 * p.r - .18 * p.st; o[6] = .20 * tw;
    o[8] = -1.48 * p.r + .36 * p.st + .16 * tw; o[10] = -.28 * p.r; o[14] = -.88 * p.r - .30 * p.st;
    o[11] = -1.48 * p.r + .36 * p.st - .16 * tw; o[13] = .28 * p.r;  o[15] = -.88 * p.r - .30 * p.st;
  });
  buildRip('rip_crawl_tug', function (u, ph, o) {
    var p = ripPhases(u);
    o[0] = .16 * p.r - .18 * p.st; o[5] = -.34 * p.r + .14 * p.sn;
    o[8] = .44 * p.r - .38 * p.st - .18 * p.sn; o[11] = .44 * p.r - .38 * p.st - .18 * p.sn;
    o[14] = -.24 * p.r - .34 * p.st; o[15] = -.24 * p.r - .34 * p.st;
  });

  /* ---- 5 WINDOW VAULT / CLIMB-OVER CLIPS (synced 1-to-1 with e.cross 0..1: sill plant -> heave -> drop-land!) ---- */
  function buildVault(name, fn) { return buildAct('vault', name, fn); }
  function vltPhases(u) {
    var plant = u < .32 ? ease(u / .32) : 1 - ease((u - .32) / .24);
    var heave = u < .24 ? 0 : (u < .72 ? LM.sin(LM.PI * clamp((u - .24) / .48, 0, 1)) : 0);
    var land  = u < .68 ? 0 : LM.sin(LM.PI * clamp((u - .68) / .32, 0, 1));
    return { p: plant, h: heave, l: land };
  }
  buildVault('vlt_sill_heave', function (u, ph, o) {
    var v = vltPhases(u);
    o[0] = .34 * v.p + .62 * v.h + .32 * v.l;
    o[3] = .06 * v.p + .26 * v.h - .14 * v.l;
    o[5] = -.20 * v.p - .28 * v.h + .16 * v.l;
    o[8] = -1.36 * v.p - .48 * v.h - .62 * v.l; o[14] = -.42 * v.p - .94 * v.h - .46 * v.l;
    o[11] = -1.36 * v.p - .48 * v.h - .62 * v.l; o[15] = -.42 * v.p - .94 * v.h - .46 * v.l;
    o[16] = .64 * v.h + .18 * v.l; o[17] = -.32 * v.h + .14 * v.l;
    o[18] = .22 * v.p + 1.12 * v.h + .68 * v.l; o[19] = .22 * v.p + .82 * v.h + .64 * v.l;
  });
  buildVault('vlt_frantic_scramble', function (u, ph, o) {
    var v = vltPhases(u), scr = LM.sin(u * 22) * v.h;
    o[0] = .40 * v.p + .70 * v.h + .36 * v.l; o[1] = .28 * scr; o[2] = .18 * scr;
    o[3] = .04 * v.p + .28 * v.h - .16 * v.l;
    o[8] = -1.48 * v.p - .64 * v.h + .34 * scr; o[14] = -.64 * v.p - 1.02 * v.h;
    o[11] = -1.48 * v.p - .64 * v.h - .34 * scr; o[15] = -.64 * v.p - 1.02 * v.h;
    o[16] = .78 * v.h + .26 * scr; o[17] = .42 * v.h - .26 * scr;
    o[18] = 1.24 * v.h + .72 * v.l; o[19] = 1.04 * v.h + .68 * v.l;
  });
  buildVault('vlt_brute_crash', function (u, ph, o) {
    var v = vltPhases(u);
    o[0] = .26 * v.p + .54 * v.h + .44 * v.l; o[2] = .16 * v.h - .14 * v.l;
    o[3] = .08 * v.p + .22 * v.h - .18 * v.l;
    o[8] = -1.24 * v.p - .38 * v.h - .48 * v.l; o[10] = -.38 * v.h; o[14] = -.52 * v.p - .82 * v.h;
    o[11] = -1.24 * v.p - .38 * v.h - .48 * v.l; o[13] = .38 * v.h;  o[15] = -.52 * v.p - .82 * v.h;
    o[16] = .52 * v.h; o[17] = -.28 * v.h;
    o[18] = .92 * v.h + .84 * v.l; o[19] = .76 * v.h + .84 * v.l;
  });
  buildVault('vlt_limp_over', function (u, ph, o) {
    var v = vltPhases(u);
    o[0] = .32 * v.p + .58 * v.h + .30 * v.l; o[2] = .26 * v.h + .14 * v.l;
    o[3] = .05 * v.p + .24 * v.h - .14 * v.l;
    o[8] = -1.42 * v.p - .44 * v.h; o[14] = -.48 * v.p - .88 * v.h;
    o[11] = -.92 * v.p - .34 * v.h; o[15] = -.34 * v.p - .64 * v.h;
    o[16] = .72 * v.h; o[17] = -.16 * v.h;
    o[18] = 1.14 * v.h + .62 * v.l; o[19] = .54 * v.h + .44 * v.l;
  });
  buildVault('vlt_crawl_drop', function (u, ph, o) {
    var v = vltPhases(u);
    o[0] = .18 * v.h - .12 * v.l; o[3] = .14 * v.h - .06 * v.l;
    o[5] = -.26 * v.h + .18 * v.l;
    o[8] = .34 * v.p - .28 * v.h; o[11] = .34 * v.p - .28 * v.h;
  });

  /* ---- 14 HIT-FLINCH & STUMBLE-RECOVERY CLIPS (additive, peak fast then damped recovery) ---- */
  function buildFlinch(name, fn) { return buildAct('flinch', name, fn); }
  function flEnv(u) { return u < .20 ? ease(u / .20) : 1 - ease((u - .20) / .80); }
  buildFlinch('hit_head_snap_back',  function (u, ph, o) { var k = flEnv(u); o[0] = -.18 * k; o[5] = -.95 * k; o[7] = .18 * k; });
  buildFlinch('hit_head_whip_L',     function (u, ph, o) { var k = flEnv(u); o[0] = -.12 * k; o[5] = -.42 * k; o[6] = .48 * k; o[7] = .34 * k; });
  buildFlinch('hit_head_whip_R',     function (u, ph, o) { var k = flEnv(u); o[0] = -.12 * k; o[5] = -.42 * k; o[6] = -.48 * k; o[7] = -.34 * k; });
  buildFlinch('hit_chest_crunch',    function (u, ph, o) { var k = flEnv(u); o[0] = .36 * k; o[1] = .30 * k; o[3] = -.04 * k; o[4] = -.08 * k; o[5] = .22 * k; o[8] = .26 * k; o[11] = .26 * k; });
  buildFlinch('hit_chest_blast_back',function (u, ph, o) { var k = flEnv(u); o[0] = -.52 * k; o[3] = -.06 * k; o[4] = -.20 * k; o[5] = -.44 * k; o[8] = -.46 * k; o[10] = -.38 * k; o[11] = -.46 * k; o[13] = .38 * k; o[18] = .34 * k; o[19] = .28 * k; });
  buildFlinch('hit_armL_spin',       function (u, ph, o) { var k = flEnv(u); o[1] = -.46 * k; o[2] = -.18 * k; o[11] = .62 * k; o[13] = .46 * k; o[15] = -.44 * k; });
  buildFlinch('hit_armR_spin',       function (u, ph, o) { var k = flEnv(u); o[1] = .46 * k;  o[2] = .18 * k;  o[8] = .62 * k;  o[10] = -.46 * k; o[14] = -.44 * k; });
  buildFlinch('hit_legL_buckle',     function (u, ph, o) { var k = flEnv(u); o[0] = .24 * k; o[2] = .22 * k; o[3] = -.11 * k; o[17] = -.28 * k; o[19] = .74 * k; });
  buildFlinch('hit_legR_buckle',     function (u, ph, o) { var k = flEnv(u); o[0] = .24 * k; o[2] = -.22 * k; o[3] = -.11 * k; o[16] = -.28 * k; o[18] = .74 * k; });
  buildFlinch('hit_stumble_2step',   function (u, ph, o) {
    /* 1-2 step off-balance stumble & catch-yourself recovery */
    var s1 = LM.sin(u * LM.PI * 2) * (1 - u);
    var k = flEnv(u);
    o[0] = .34 * k + .14 * s1; o[1] = .24 * s1; o[2] = .26 * s1; o[3] = -.10 * k; o[4] = -.14 * k;
    o[8] = -.34 * k + .26 * s1; o[10] = -.34 * k; o[11] = -.34 * k - .26 * s1; o[13] = .34 * k;
    o[18] = .58 * k; o[19] = .44 * k;
  });
  buildFlinch('hit_stumble_side',    function (u, ph, o) { var k = flEnv(u); o[0] = .18 * k; o[1] = .36 * k; o[2] = .34 * k; o[3] = -.08 * k; o[8] = -.28 * k; o[10] = -.44 * k; o[11] = .22 * k; o[13] = .44 * k; });
  buildFlinch('hit_heavy_knockback', function (u, ph, o) { var k = flEnv(u); o[0] = -.58 * k; o[1] = .26 * k; o[3] = -.08 * k; o[4] = -.24 * k; o[5] = -.48 * k; o[8] = -.56 * k; o[11] = -.56 * k; o[18] = .42 * k; o[19] = .42 * k; });
  buildFlinch('hit_crawl_jolt',      function (u, ph, o) { var k = flEnv(u); o[0] = -.16 * k; o[5] = -.36 * k; o[7] = .20 * k; });
  buildFlinch('hit_brute_shrug',     function (u, ph, o) { var k = flEnv(u); o[0] = -.14 * k; o[1] = .18 * k; o[5] = -.20 * k; o[8] = .16 * k; o[11] = .16 * k; });

  /* ---- 14 DIRECTIONAL FALL / COLLAPSE CLIPS (u: 0..1) ---- */
  function buildFall(name, fn) { return buildAct('fall', name, fn); }
  function fDrop(u) { return ease(clamp(u / .78, 0, 1)); }
  function fKnee(u) { return LM.sin(LM.PI * clamp(u / .45, 0, 1)); }
  buildFall('fall_headpop_drop', function (u, ph, o) {
    /* Instant slack knee-buckle drop straight down then slump */
    var kn = ease(clamp(u / .34, 0, 1)), fw = ease(clamp((u - .22) / .58, 0, 1));
    o[0] = .34 * kn + .20 * fw; o[3] = -.24 * kn + .10 * fw;
    o[8] = -.38 * fw; o[10] = -.36 * fw; o[11] = -.30 * fw; o[13] = .36 * fw;
    o[18] = 1.18 * kn; o[19] = 1.08 * kn;
    o[22] = 1.44 * fw; o[23] = .18 * fw;
  });
  buildFall('fall_headshot_slump', function (u, ph, o) {
    var fw = fDrop(u), b = fKnee(u);
    o[0] = -.18 * b; o[3] = -.16 * b + .10 * fw; o[5] = -.52 * fw;
    o[8] = -.44 * fw; o[10] = -.32 * fw; o[11] = -.32 * fw; o[13] = .34 * fw;
    o[18] = .92 * b; o[19] = .76 * b;
    o[22] = -1.42 * fw; o[23] = .22 * fw;
  });
  buildFall('fall_sprint_skid', function (u, ph, o) {
    /* Full-sprint runner killed mid-run: forward momentum pitch & skid */
    var fw = ease(clamp(u / .62, 0, 1)), sk = ease(clamp((u - .45) / .55, 0, 1));
    o[0] = .42 * fw; o[3] = .06 * fw; o[4] = .28 * fw + .18 * sk;
    o[5] = .32 * fw; o[8] = -1.52 * fw; o[10] = -.38 * fw; o[11] = -1.24 * fw; o[13] = .42 * fw;
    o[18] = .34 * fw; o[19] = .58 * fw;
    o[22] = 1.48 * fw; o[23] = .14 * fw;
  });
  buildFall('fall_chest_back', function (u, ph, o) {
    var fw = fDrop(u), b = fKnee(u);
    o[0] = -.24 * fw; o[3] = -.10 * b + .10 * fw; o[4] = -.18 * fw;
    o[5] = -.46 * fw; o[8] = -.84 * fw; o[10] = -.44 * fw; o[11] = -.74 * fw; o[13] = .44 * fw;
    o[16] = -.26 * b; o[17] = -.34 * b; o[18] = .64 * b; o[19] = .52 * b;
    o[22] = -1.44 * fw; o[23] = -.16 * fw;
  });
  buildFall('fall_spin_left', function (u, ph, o) {
    var fw = fDrop(u), b = fKnee(u);
    o[1] = .68 * fw; o[2] = .34 * fw; o[3] = -.12 * b + .08 * fw;
    o[8] = -.92 * fw; o[10] = -.52 * fw; o[11] = -.42 * fw; o[13] = .42 * fw;
    o[18] = .74 * b; o[19] = .58 * b;
    o[22] = .86 * fw; o[23] = 1.18 * fw;
  });
  buildFall('fall_spin_right', function (u, ph, o) {
    var fw = fDrop(u), b = fKnee(u);
    o[1] = -.68 * fw; o[2] = -.34 * fw; o[3] = -.12 * b + .08 * fw;
    o[8] = -.42 * fw; o[10] = -.42 * fw; o[11] = -.92 * fw; o[13] = .52 * fw;
    o[18] = .58 * b; o[19] = .74 * b;
    o[22] = .86 * fw; o[23] = -1.18 * fw;
  });
  buildFall('fall_face_plant', function (u, ph, o) {
    var fw = fDrop(u);
    o[0] = .30 * fw; o[3] = .08 * fw; o[5] = .26 * fw;
    o[8] = -1.24 * fw; o[10] = -.28 * fw; o[11] = -.94 * fw; o[13] = .32 * fw;
    o[16] = -.24 * fw; o[17] = -.32 * fw; o[18] = .42 * fw; o[19] = .34 * fw;
    o[22] = 1.44 * fw; o[23] = .12 * fw;
  });
  buildFall('fall_back_arch', function (u, ph, o) {
    var fw = fDrop(u), b = fKnee(u);
    o[0] = -.38 * fw; o[3] = -.12 * b + .10 * fw; o[5] = -.54 * fw;
    o[8] = -1.14 * fw; o[10] = -.48 * fw; o[11] = -1.14 * fw; o[13] = .48 * fw;
    o[16] = -.28 * b; o[17] = -.36 * b; o[18] = .82 * b; o[19] = .74 * b;
    o[22] = -1.46 * fw; o[23] = .24 * fw;
  });
  buildFall('fall_hip_twist', function (u, ph, o) {
    var fw = fDrop(u), b = fKnee(u);
    o[0] = .22 * fw; o[1] = .52 * fw; o[3] = -.14 * b + .08 * fw;
    o[8] = -.76 * fw; o[11] = -1.04 * fw; o[16] = -.28 * b; o[17] = -.22 * b; o[18] = .88 * b; o[19] = .46 * b;
    o[22] = 1.18 * fw; o[23] = .76 * fw;
  });
  buildFall('fall_brute_timber', function (u, ph, o) {
    /* Heavy delayed timber fall for Brute */
    var fw = ease(clamp((u - .12) / .78, 0, 1)), b = fKnee(u);
    o[0] = .22 * fw; o[3] = -.10 * b + .12 * fw;
    o[8] = -.86 * fw; o[10] = -.56 * fw; o[11] = -.86 * fw; o[13] = .56 * fw;
    o[18] = .48 * b; o[19] = .48 * b;
    o[22] = 1.46 * fw; o[23] = -.26 * fw;
  });
  buildFall('fall_blast_launch', function (u, ph, o) {
    var fw = ease(clamp(u / .58, 0, 1));
    o[0] = -.42 * fw; o[3] = .14 * LM.sin(LM.PI * fw) + .08 * fw; o[4] = -.34 * fw;
    o[5] = -.56 * fw; o[8] = -1.44 * fw; o[10] = -.64 * fw; o[11] = -1.44 * fw; o[13] = .64 * fw;
    o[22] = -1.48 * fw; o[23] = .34 * fw;
  });
  buildFall('fall_crawl_flatten', function (u, ph, o) {
    var fw = fDrop(u);
    o[0] = -.16 * fw; o[5] = .36 * fw; o[7] = .32 * fw;
    o[8] = .44 * fw; o[11] = .44 * fw; o[14] = -.18 * fw; o[15] = -.18 * fw;
  });
  buildFall('fall_legless_slam', function (u, ph, o) {
    /* Stunned shock-slam to floor when legs blow off and zombie becomes a crawler */
    var sl = ease(clamp(u / .52, 0, 1)), rec = ease(clamp((u - .55) / .45, 0, 1));
    o[0] = .32 * (1 - rec); o[5] = -.34 * rec + .24 * sl * (1 - rec);
    o[8] = -.74 * sl + .44 * rec; o[11] = -.74 * sl + .44 * rec;
    o[14] = -.58 * sl + .28 * rec; o[15] = -.58 * sl + .28 * rec;
  });
  buildFall('fall_knee_slump', function (u, ph, o) {
    var b = ease(clamp(u / .44, 0, 1)), fw = ease(clamp((u - .30) / .62, 0, 1));
    o[0] = .46 * b; o[3] = -.22 * b + .08 * fw; o[5] = .32 * b;
    o[8] = -.56 * fw; o[11] = -.56 * fw;
    o[18] = 1.24 * b; o[19] = 1.18 * b;
    o[22] = 1.38 * fw; o[23] = -.24 * fw;
  });


  /* ---- V3 REALISM LIBRARY: extra authored clips appended after the V2 set (existing indices unchanged) ---- */
  buildLowerWalk('walk_heel_scuff',      { thighR: .36, thighL: .30, kneeR: .22, kneeL: .30, kneeBaseR: .10, kneeBaseL: .04, bob: .016, surge: .010, asym: .14, splay: .05, ankR: .08, ankL: .22, stride: .84 });
  buildLowerWalk('walk_knock_kneed',     { thighR: .42, thighL: .40, kneeR: .50, kneeL: .46, bob: .026, splay: -.05, outR: -.03, outL: -.02, asym: .10, stride: .90 });
  buildLowerWalk('walk_wide_bow_leg',    { thighR: .44, thighL: .46, kneeR: .36, kneeL: .40, baseDrop: .038, bob: .030, splay: .20, outR: .10, outL: .11, stride: 1.00 });
  buildLowerWalk('walk_forward_sag',     { thighR: .38, thighL: .34, kneeR: .48, kneeL: .44, kneeBaseR: .22, kneeBaseL: .20, baseDrop: .055, bob: .020, splay: .06, stride: .86 });
  buildLowerWalk('walk_quick_patter',    { thighR: .30, thighL: .32, kneeR: .56, kneeL: .54, bob: .014, surge: .020, asym: .06, splay: .03, stride: .72 });
  buildLowerWalk('walk_long_reaching',   { thighR: .62, thighL: .58, kneeR: .40, kneeL: .36, bob: .034, surge: .030, splay: .05, stride: 1.12 });
  buildLowerWalk('walk_side_list_left',  { thighR: .48, thighL: .30, kneeR: .46, kneeL: .24, hipDrop: .050, dropPh: 2.2, asym: .30, bob: .030, splay: .08, outL: .10, stride: .90 });
  buildLowerWalk('walk_toe_drag_right',  { thighR: .22, thighL: .50, kneeR: .08, kneeL: .56, kneeBaseR: .06, hipDrop: .044, dropPh: .6, asym: -.28, bob: .026, ankR: .04, stride: .82 });
  buildLowerRun('run_low_crouch_dash',   { thighR: .70, thighL: .72, knee: 1.02, baseDrop: .080, bob: .034, surge: .030, bias: .16, stride: 1.10 });
  buildLowerRun('run_high_knee_charge',  { thighR: .92, thighL: .90, knee: 1.10, baseDrop: .046, bob: .056, surge: .026, bias: .10, stride: 1.20 });
  buildLowerRun('run_loping_bound',      { thighR: .78, thighL: .62, knee: .84, baseDrop: .050, bob: .066, surge: .040, asym: .36, bias: .08, stride: 1.24 });
  buildLowerRun('run_stiff_leg_rush', { thighR: .64, thighL: .66, knee: .42, baseDrop: .040, bob: .030, bias: .06, stride: 1.04 });
  compileLut('lowerCrawl', 'crawl_one_arm_twist', CH_LOW, true, function (u, ph, o) { o[0] = LM.sin(ph) * .026; o[1] = LM.max(0, LM.sin(ph * 2)) * .050; });
  compileLut('lowerCrawl', 'crawl_belly_squirm',  CH_LOW, true, function (u, ph, o) { o[0] = LM.sin(ph * 3) * .014; o[1] = LM.sin(ph) * .030; });
  /* Injured-leg drag gaits: index 0 = left leg hurt, index 1 = right leg hurt. Kept out of healthy pools. */
  V2_GROUPS.limp = [];
  buildLowerWalk('limp_drag_left_leg',  { thighR: .52, thighL: .16, kneeR: .56, kneeL: .08, kneeBaseL: .10, hipDrop: .070, dropPh: 3.1, asym: .30, bob: .030, splay: .07, ankL: .04, stride: .80 });
  V2_GROUPS.lowerWalk.pop(); V2_GROUPS.limp.push(V2_CATALOG[V2_CATALOG.length - 1]); V2_CATALOG[V2_CATALOG.length - 1].group = 'limp';
  buildLowerWalk('limp_drag_right_leg', { thighR: .16, thighL: .52, kneeR: .08, kneeL: .56, kneeBaseR: .10, hipDrop: .070, dropPh: .0, asym: -.30, bob: .030, splay: .07, ankR: .04, stride: .80 });
  V2_GROUPS.lowerWalk.pop(); V2_GROUPS.limp.push(V2_CATALOG[V2_CATALOG.length - 1]); V2_CATALOG[V2_CATALOG.length - 1].group = 'limp';

  buildUpper('up_arms_crossed_guard', function (u, ph, o) {
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = .30 + .04 * c; o[1] = .08 * s; o[2] = .04 * s;
    o[4] = -.92 + .05 * s; o[5] = -.62; o[6] = .30; o[10] = -1.10;
    o[7] = -.96 - .05 * s; o[8] = .62; o[9] = -.30; o[11] = -1.10;
  });
  buildUpper('up_one_arm_sky_reach', function (u, ph, o) {
    var s = LM.sin(ph);
    o[0] = .22 + .05 * s; o[2] = -.10 + .06 * s;
    o[4] = -2.30 + .12 * s; o[5] = -.10; o[6] = -.20; o[10] = -.20;
    o[7] = -.10 - .16 * s; o[9] = .18; o[11] = -.30;
  });
  buildUpper('up_shoulder_hitch_twitch', function (u, ph, o) {
    var s = LM.sin(ph), tw = LM.max(0, LM.sin(ph * 4)) * LM.max(0, LM.sin(ph * 4));
    o[0] = .36 + .03 * s - .05 * tw; o[2] = .10 * tw;
    o[4] = -1.00 + .10 * s; o[6] = -.18 - .16 * tw; o[10] = -.40;
    o[7] = -.80 - .08 * s; o[9] = .20; o[11] = -.50;
  });
  buildUpper('up_claw_hands_low', function (u, ph, o) {
    var s = LM.sin(ph);
    o[0] = .50 + .05 * s; o[1] = .10 * s;
    o[4] = -.46 + .18 * s; o[6] = -.34; o[10] = -.70;
    o[7] = -.42 - .18 * s; o[9] = .34; o[11] = -.70;
  });
  buildUpper('up_back_bent_drag_arms', function (u, ph, o) {
    var s = LM.sin(ph), c = LM.cos(ph);
    o[0] = -.16 + .04 * c; o[1] = .12 * s; o[2] = .06 * s;
    o[4] = .22 + .20 * s; o[6] = -.12; o[10] = -.16;
    o[7] = .26 - .20 * s; o[9] = .12; o[11] = -.16;
  });
  buildUpper('up_trembling_outstretch', function (u, ph, o) {
    var s = LM.sin(ph), tr = LM.sin(ph * 7) * .035;
    o[0] = .40 + .04 * s;
    o[4] = -1.46 + tr; o[5] = -.06; o[6] = -.08; o[10] = -.22 + tr;
    o[7] = -1.42 - tr; o[8] = .06; o[9] = .08; o[11] = -.22 - tr;
  });

  buildHead('hd_slow_circle_turn', function (u, ph, o) { o[0] = .02 + .12 * LM.sin(ph); o[1] = .16 * LM.cos(ph); o[2] = .20 * LM.sin(ph + 1.2); });
  buildHead('hd_snap_look_behind', function (u, ph, o) { var k = LM.max(0, LM.sin(ph * .5)); k = k * k * k; o[0] = -.06; o[1] = .62 * k - .10; o[2] = .08 * k; });
  buildHead('hd_chin_to_chest_bob', function (u, ph, o) { o[0] = .34 + .10 * LM.sin(ph * 2); o[1] = .04 * LM.sin(ph); o[2] = -.04; });
  buildHead('hd_jaw_hang_tilt', function (u, ph, o) { o[0] = -.18 + .04 * LM.sin(ph); o[1] = .06 * LM.cos(ph); o[2] = .30 + .05 * LM.sin(ph * 2); });

  buildIdle('idle_listen_freeze',  function (u, ph, o) { var s = LM.sin(ph * .5); o[0] = .16; o[2] = .04 * s; o[5] = -.30; o[6] = .30 * s; o[8] = -.60; o[11] = -.60; o[14] = -.40; o[15] = -.40; o[18] = .10; o[19] = .10; });
  buildIdle('idle_sway_weight_shift', function (u, ph, o) { var s = LM.sin(ph); o[0] = .26 + .02 * s; o[2] = .14 * s; o[3] = -.02; o[8] = -.70; o[11] = -.50; o[14] = -.30; o[15] = -.36; o[17] = .06 * s; o[18] = .12 + .06 * s; o[19] = .12 - .06 * s; });
  buildIdle('idle_claw_flex',     function (u, ph, o) { var s = LM.sin(ph * 3); o[0] = .30; o[5] = -.10; o[8] = -1.10 + .04 * s; o[11] = -1.10 - .04 * s; o[14] = -.90 + .12 * s; o[15] = -.90 - .12 * s; o[18] = .14; o[19] = .14; });
  buildIdle('idle_neck_crack_tilt', function (u, ph, o) { var k = LM.max(0, LM.sin(ph)); k = k * k; o[0] = .22; o[2] = .05; o[7] = .34 * k - .10; o[6] = .10 * k; o[8] = -.66; o[11] = -.40; o[14] = -.36; o[15] = -.30; o[18] = .10; o[19] = .12; });

  buildAct('attack', 'atk_overhead_slam', function (u, ph, o) {
    var up = ease(clamp(u / .42, 0, 1)) * (1 - ease(clamp((u - .46) / .16, 0, 1))), dn = ease(clamp((u - .46) / .14, 0, 1)) * (1 - ease(clamp((u - .74) / .26, 0, 1)));
    o[0] = -.18 * up + .46 * dn; o[3] = -.06 * dn; o[4] = .10 * dn;
    o[8] = -2.50 * up - .30 * dn; o[11] = -2.40 * up - .30 * dn; o[14] = -.30 * up; o[15] = -.30 * up;
  });
  buildAct('attack', 'atk_backhand_sweep', function (u, ph, o) {
    var w = ease(clamp(u / .38, 0, 1)) * (1 - ease(clamp((u - .70) / .30, 0, 1))), sw = ease(clamp((u - .36) / .18, 0, 1));
    o[1] = -.40 * w + .80 * sw * w; o[2] = .10 * w;
    o[8] = -1.20 * w; o[9] = -.70 * w + 1.30 * sw * w; o[10] = -.30 * w; o[14] = -.30 * w;
    o[11] = -.50 * w;
  });
  buildAct('attack', 'atk_lunge_jaw_grab', function (u, ph, o) {
    var w = ease(clamp(u / .30, 0, 1)) * (1 - ease(clamp((u - .72) / .28, 0, 1)));
    o[0] = .52 * w; o[4] = .34 * w; o[5] = -.46 * w;
    o[8] = -1.50 * w; o[11] = -1.50 * w; o[9] = -.30 * w; o[12] = .30 * w; o[14] = -.20 * w; o[15] = -.20 * w;
  });
  buildAct('attack', 'atk_low_rake', function (u, ph, o) {
    var w = ease(clamp(u / .34, 0, 1)) * (1 - ease(clamp((u - .72) / .28, 0, 1)));
    o[0] = .62 * w; o[3] = -.14 * w;
    o[8] = -.40 * w; o[10] = -.50 * w; o[14] = -.60 * w;
    o[11] = -1.10 * w; o[13] = .60 * w; o[15] = -.40 * w;
    o[18] = .50 * w; o[19] = .30 * w;
  });

  buildSpawn('spn_wall_slump_push', function (u, ph, o) { var k = 1 - ease(u); o[0] = -.30 * k; o[2] = .20 * k; o[3] = -.40 * k; o[8] = -.30 * k; o[11] = -1.2 * k; o[18] = .8 * k; o[19] = .6 * k; });
  buildSpawn('spn_twitch_rise',     function (u, ph, o) { var k = 1 - ease(u), tw = LM.sin(u * 28) * k * .10; o[0] = .66 * k + tw; o[3] = -.50 * k; o[5] = -.30 * k; o[6] = tw * 2; o[8] = -1.3 * k; o[11] = -1.1 * k; o[18] = .9 * k; o[19] = .9 * k; });

  buildRip('rip_shoulder_barge_board', function (u, ph, o) {
    var g = ease(clamp(u / .35, 0, 1)), y = ease(clamp((u - .35) / .40, 0, 1)), s = ease(clamp((u - .75) / .25, 0, 1));
    o[0] = .30 * g - .36 * y + .20 * s; o[1] = .26 * y * (1 - s); o[4] = .16 * y * (1 - s);
    o[8] = -1.20 * g + .30 * s; o[11] = -1.10 * g + .30 * s; o[14] = -.50 * g; o[15] = -.50 * g;
  });
  buildRip('rip_low_plank_kick_pull', function (u, ph, o) {
    var g = ease(clamp(u / .35, 0, 1)), y = ease(clamp((u - .35) / .40, 0, 1)), s = ease(clamp((u - .75) / .25, 0, 1));
    o[0] = .58 * g - .20 * s; o[3] = -.16 * g;
    o[8] = -.80 * g + .40 * y * (1 - s); o[11] = -.90 * g + .40 * y * (1 - s);
    o[16] = -.70 * y * (1 - s); o[18] = .80 * y * (1 - s);
  });
  buildVault('vlt_head_first_dive', function (u, ph, o) {
    var h = ease(clamp(u / .40, 0, 1)), l = ease(clamp((u - .55) / .45, 0, 1));
    o[0] = .70 * h - .50 * l; o[3] = .20 * h - .26 * l; o[4] = .30 * h * (1 - l);
    o[8] = -1.90 * h + 1.2 * l; o[11] = -1.90 * h + 1.2 * l;
    o[16] = -.60 * h * (1 - l); o[17] = .40 * h * (1 - l); o[18] = .90 * h * (1 - l); o[19] = .50 * h * (1 - l);
  });
  buildVault('vlt_side_swing_over', function (u, ph, o) {
    var h = ease(clamp(u / .45, 0, 1)), l = ease(clamp((u - .55) / .45, 0, 1));
    o[2] = .34 * h * (1 - l); o[1] = .30 * h * (1 - l); o[3] = .16 * h - .20 * l;
    o[8] = -1.20 * h + .8 * l; o[11] = -.60 * h + .4 * l;
    o[17] = -.90 * h * (1 - l); o[19] = 1.10 * h * (1 - l);
  });

  buildFlinch('hit_pistol_snap_head',  function (u, ph, o) { var k = flEnv(u); o[5] = -.62 * k; o[6] = .18 * k; o[0] = -.16 * k; });
  buildFlinch('hit_auto_stutter',      function (u, ph, o) { var k = flEnv(u), st = LM.sin(u * 40) * k * .10; o[0] = -.22 * k + st; o[5] = -.20 * k - st; o[8] = -.18 * k; o[11] = -.18 * k; });
  buildFlinch('hit_shotgun_blast_back', function (u, ph, o) { var k = flEnv(u); o[0] = -.70 * k; o[3] = -.06 * k; o[4] = -.30 * k; o[5] = -.40 * k; o[8] = -.80 * k; o[11] = -.80 * k; o[10] = -.40 * k; o[13] = .40 * k; });
  buildFlinch('hit_ray_energy_shudder', function (u, ph, o) { var k = flEnv(u), sh = LM.sin(u * 56) * k; o[0] = -.78 * k; o[1] = .16 * sh; o[2] = .14 * sh; o[5] = -.62 * k; o[7] = .20 * sh; o[8] = -.70 * k + .12 * sh; o[11] = -.70 * k - .12 * sh; });
  buildFlinch('hit_near_pop_startle',  function (u, ph, o) { var k = flEnv(u); o[5] = -.18 * k; o[6] = .46 * k; o[7] = .12 * k; o[0] = -.10 * k; o[2] = -.10 * k; });

  buildFall('fall_pistol_snap_back', function (u, ph, o) { var fw = fDrop(u); o[0] = -.30 * fw; o[5] = -.50 * fw; o[8] = -.60 * fw; o[11] = -.50 * fw; o[18] = .50 * fw; o[19] = .30 * fw; o[22] = -1.50 * fw; });
  buildFall('fall_shotgun_launch_back', function (u, ph, o) { var fw = fDrop(u); o[0] = -.50 * fw; o[4] = -.40 * fw; o[8] = -1.30 * fw; o[10] = -.60 * fw; o[11] = -1.30 * fw; o[13] = .60 * fw; o[18] = .30 * fw; o[19] = .40 * fw; o[22] = -1.52 * fw; });
  buildFall('fall_ray_shudder_drop', function (u, ph, o) { var fw = fDrop(u), sh = LM.sin(u * 30) * (1 - fw) * .2; o[0] = .40 * fw; o[2] = .10 * sh; o[3] = -.40 * fw; o[8] = -.30 * fw; o[11] = -.30 * fw; o[18] = 1.30 * fw; o[19] = 1.30 * fw; o[22] = 1.30 * fw; });
  buildFall('fall_side_twist_left', function (u, ph, o) { var fw = fDrop(u); o[1] = .40 * fw; o[2] = .30 * fw; o[8] = -.50 * fw; o[11] = -.90 * fw; o[17] = .30 * fw; o[19] = .60 * fw; o[23] = 1.46 * fw; });
  buildFall('fall_side_twist_right', function (u, ph, o) { var fw = fDrop(u); o[1] = -.40 * fw; o[2] = -.30 * fw; o[8] = -.90 * fw; o[11] = -.50 * fw; o[16] = -.30 * fw; o[18] = .60 * fw; o[23] = -1.46 * fw; });
  buildFall('fall_face_plant_forward', function (u, ph, o) { var fw = fDrop(u); o[0] = .36 * fw; o[5] = .30 * fw; o[8] = -1.60 * fw; o[11] = -1.60 * fw; o[18] = .20 * fw; o[19] = .20 * fw; o[22] = 1.52 * fw; });

  U.clipCount = V2_CATALOG.length;

  /* ---- 8 UNMISTAKABLE ARCHETYPE STYLE PROFILES (selecting weighted subsets of the 120 clips) ---- */
  var LOOK_FR_V2 = String.fromCharCode(102, 101, 109, 97, 108, 101, 95, 114, 117, 110, 110, 101, 114);
  var ARCH_STYLE = {
    walker: {
      lowW: [0, 1, 7, 8], lowR: [0, 3, 4], up: [0, 1, 2, 9], hd: [0, 3, 11],
      idle: [0, 8, 9, 11], atk: [0], rip: [0, 1], vlt: [0, 3],
      clav: .04, claw: .42, cadence: .96, stanceW: 1.0
    },
    runner: {
      lowW: [8, 5, 9], lowR: [0, 3], up: [12, 13, 8], hd: [2, 13, 5],
      idle: [1, 10], atk: [2, 0, 1], rip: [3, 0], vlt: [1, 0],
      clav: .10, claw: .62, cadence: 1.10, stanceW: 1.0
    },
    crawler: {
      lowW: [0], lowR: [0], lowC: [0, 1, 2], up: [16, 17], hd: [12, 13],
      idle: [2], atk: [11], rip: [4], vlt: [4],
      clav: .08, claw: .68, cadence: 1.0, stanceW: 1.0
    },
    brute: {
      lowW: [3], lowR: [2, 4], up: [4, 15], hd: [9, 5],
      idle: [3, 10], atk: [3, 7], rip: [2], vlt: [2],
      clav: .14, claw: .85, cadence: .82, stanceW: 1.25
    },
    waitress: {
      lowW: [5, 9, 8], lowR: [3, 1], up: [3, 6, 8], hd: [1, 4],
      idle: [4, 8], atk: [4, 0], rip: [3, 1], vlt: [1, 0],
      clav: .06, claw: .74, cadence: 1.08, stanceW: .94
    },
    mechanic: {
      lowW: [6, 4], lowR: [4, 2], up: [10, 14, 1], hd: [3, 11],
      idle: [6, 11], atk: [6, 0], rip: [2, 0], vlt: [3, 0],
      clav: .08, claw: .52, cadence: .90, stanceW: 1.08
    },
    townsman: {
      lowW: [2, 8, 7], lowR: [4, 3], up: [7, 11, 15], hd: [7, 8, 6],
      idle: [7, 8, 9], atk: [7, 8], rip: [1, 0], vlt: [3, 0],
      clav: .04, claw: .46, cadence: .93, stanceW: 1.04
    }
  };
  ARCH_STYLE[LOOK_FR_V2] = {
    lowW: [9, 5], lowR: [1, 0], up: [5, 13, 12], hd: [10, 2, 13],
    idle: [5, 1], atk: [5, 2], rip: [3, 1], vlt: [1, 0],
    clav: .11, claw: .66, cadence: 1.15, stanceW: .92
  };

  /* ======================= V3 SIGNATURE PRESETS: 15 Clydebank, location & rare-round zombies ======================= */
  var SIG_S = LM.sin, SIG_C = LM.cos, SIG_M = LM.max;
  function sigLump(u, a, b, c, d) {
    if (u <= a || u >= d) return 0;
    if (u < b) return ease((u - a) / (b - a));
    if (u <= c) return 1;
    return 1 - ease((u - c) / (d - c));
  }
  function sigSnap(u, keys) {
    var n = keys.length - 1;
    for (var i = 0; i < n; i++) {
      var a = keys[i], b = keys[i + 1];
      if (u <= b[0]) {
        var t = (u - a[0]) / (b[0] - a[0]);
        return a[1] + (b[1] - a[1]) * ease(t);
      }
    }
    return keys[n][1];
  }
  function sigArms(o, gx, gy, gz, ch, r, ry, rz, er, l, ly, lz, el) {
    o[0] = gx; o[1] = gy; o[2] = gz; o[3] = ch;
    o[4] = r; o[5] = ry; o[6] = -rz; o[10] = -er;
    o[7] = l; o[8] = ly; o[9] = lz; o[11] = -el;
  }
  /* Gait phase: right boot lands at 0, left boot at .5, in sync with footstep audio. */
  function sigGait(name, run, p) {
    var cl = compileLut(run ? 'lowerRun' : 'lowerWalk', name, CH_LOW, true, function (u, ph, o) {
      var q = ph + (p.warp || 0) * SIG_S(ph * (p.warpN || 2)) + (p.warp2 || 0) * SIG_S(ph * 5 + .7);
      for (var side = 0; side < 2; side++) {
        var a = q + side * (LM.PI + (p.asym || 0));
        var cs = SIG_C(a), sn = SIG_S(a);
        var amp = side ? (p.l || p.amp) : (p.r || p.amp);
        var swing = SIG_M(0, -sn), stance = SIG_M(0, sn);
        var lift = swing * swing;
        var kneeLift = side ? (p.kl !== undefined ? p.kl : p.knee) : (p.kr !== undefined ? p.kr : p.knee);
        var kneeBase = side ? (p.bl !== undefined ? p.bl : p.base) : (p.br !== undefined ? p.br : p.base);
        var thigh = -amp * cs + (p.bias || 0) - .5 * kneeBase;
        var knee = kneeBase + kneeLift * lift + (p.absorb || .12) * stance * stance * SIG_M(0, SIG_S(a * 2) * .5 + .5);
        var splay = p.splay + (p.out || 0) * lift;
        var foot = -(thigh + knee) * (p.flat || .82) + (p.toe || .12) * lift - .10 * stance * stance * SIG_M(0, -cs);
        if (side === 0) { o[2] = thigh; o[3] = -splay; o[6] = knee; o[8] = foot; }
        else { o[4] = thigh; o[5] = splay; o[7] = knee; o[9] = foot; }
      }
      var depthR = .401 * SIG_C(o[2]) + .391 * SIG_C(o[2] + o[6]);
      var depthL = .401 * SIG_C(o[4]) + .391 * SIG_C(o[4] + o[7]);
      o[0] = .792 - SIG_M(depthR * SIG_C(o[3]), depthL * SIG_C(o[5]));
      o[1] = (p.surge || .012) * SIG_S(ph * 2 + .3);
    });
    cl.stride = p.stride;
    return cl;
  }
  var SIG_ALIAS = {};
  var SIG_PRESETS = {};
  var SIG_IDS = [];

  function sigAct(o, w, s, W0, S0) {
    /* Each pose: gx, gy, gz, fwd, hx, right arm x/y/out/elbow, left arm x/y/out/elbow, chest. */
    var map = [0, 1, 2, 4, 5, 8, 9, 10, 14, 11, 12, 13, 15, 24];
    var sign = [1, 1, 1, 1, 1, 1, 1, -1, -1, 1, 1, 1, -1, 1];
    for (var i = 0; i < map.length; i++) o[map[i]] = sign[i] * (W0[i] * w + S0[i] * s);
  }

  /* Walk + run parameters; upper, sprint-upper and head poses are authored separately below. */
  var SIG_DATA = [
  {
    id:'zombie_loc_pub_barman', short:'loc_pub_barman', alias:['pub_barman','barman','pub_bouncer'], h:1.81, round:1,
    w:{amp:.38,knee:.48,base:.20,splay:.15,absorb:.22,surge:.018,stride:1.06},
    r:{amp:.49,knee:.70,base:.30,splay:.17,absorb:.22,surge:.025,stride:1.16},
    clav:.19,claw:.78,cadence:.94,stanceW:1.20,rip:[2,0],vlt:[2,0],spn:[2,0],
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph);sigArms(o,-.04+.05*SIG_C(ph*2)+rn*.20,(.22+.10*rn)*s,.17*s,-.12*s,
      -.24+(.32+.25*rn)*s,-.12,.48+.08*c,.62+.25*rn,-.24-(.32+.25*rn)*s,.12,.48+.08*c,.62+.25*rn);},
    hd:[0,0.12,[0,-0.12,0,0.02],[0.25,-0.08,0.1,0.02],[0.5,-0.12,-0.12,0],[0.75,-0.06,-0.04,-0.06],[1,-0.12,0,0.02]],
    wind:[.02,-.72,-.16,-.04,-.10, -.92,-.62,.92,1.42, -.88,.10,.30,1.40,-.18],
    hit:[.24,.68,.14,.12,.08, -1.46,.72,.02,1.08, -.64,-.10,.36,1.16,.24],
  },
  {
    id:'zombie_loc_shop_clerk', short:'loc_shop_clerk', alias:['shop_clerk','clerk','shopclerk'], h:1.67, round:1,
    w:{amp:.25,knee:.38,base:.24,splay:.025,absorb:.08,warp:.20,warpN:2,surge:.010,stride:.66},
    r:{amp:.52,knee:.86,base:.32,splay:.035,warp:.12,stride:.88},
    clav:.10,claw:.92,cadence:.98,stanceW:.90,rip:[3,1],vlt:[1,6],spn:[6,9],
    up:function(ph,o,rn){var s=SIG_S(ph),t=SIG_S(ph*4),t2=SIG_S(ph*5+.8);sigArms(o,.16+.05*SIG_S(ph*2)+rn*.28,.13*s+.07*t,.06*t2,-.07*s,
      -.58+.10*t-.20*rn*s,.30,.30+.10*t2,1.72+.18*t2, -.62-.10*t+ .20*rn*s,-.30,.30-.10*t2,1.66-.18*t2);},
    hd:[0,0,[0,-0.02,0.02,0.1],[0.18,-0.02,0.02,0.1],[0.25,0.1,0.36,-0.12],[0.46,0.08,0.34,-0.1],[0.53,-0.12,-0.3,0.2],[0.76,-0.1,-0.28,0.18],[0.84,0.02,0.06,0.08],[1,-0.02,0.02,0.1]],
    wind:[.10,-.42,-.10,-.05,-.08, -1.42,-.30,.62,.80, -1.30,.30,.56,.86,-.10],
    hit:[.32,.48,.10,.08,.12, -1.02,.58,-.08,.34, -1.68,.20,.72,1.10,.10],
    double:1
  },
  {
    id:'zombie_loc_chemist_medic', short:'loc_chemist_medic', alias:['chemist_medic','chemist','medic','pharmacist'], h:1.79, round:1,
    w:{amp:.40,knee:.60,base:.20,splay:.07,bias:.02,absorb:.12,surge:.026,stride:1.10},
    r:{amp:.44,knee:.72,base:.20,splay:.08,absorb:.12,surge:.034,stride:1.18},
    clav:.02,claw:.22,cadence:1.04,stanceW:1.0,rip:[1,6],vlt:[5,0],spn:[8,0],
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph),t=SIG_M(0,SIG_S(ph*3));t=t*t*t*t;sigArms(o,.72+.06*c+rn*.14,-.16+.06*s,-.13+.05*c,.08*c,
      -.72+.12*s+.10*t,-.16,.20+.18*t,.20+.12*c, -1.30-.10*s,-.20,.12,.08+.14*t);},
    hd:[0,0,[0,-0.48,0.08,0.08],[0.16,-0.48,0.08,0.08],[0.23,-0.4,0.12,0.62],[0.43,-0.42,0.1,0.6],[0.5,-0.56,-0.1,0.3],[0.68,-0.54,-0.08,0.28],[0.75,-0.38,-0.16,-0.42],[0.91,-0.4,-0.12,-0.38],[1,-0.48,0.08,0.08]],
    wind:[.30,.30,-.12,-.08,-.46, -.36,-.20,.86,.72, -.42,.20,.90,.70,.10],
    hit:[.88,-.06,0,.32,-.44, -1.96,.10,.10,.12, -1.96,-.10,.10,.12,-.06]
  },
  {
    id:'zombie_loc_transit_driver', short:'loc_transit_driver', alias:['transit_driver','bus_driver','driver'], h:1.83, round:1,
    w:{amp:.38,r:.29,l:.44,knee:.50,kr:.09,kl:.48,base:.10,br:.04,bl:.22,splay:.08,asym:.20,warp:.28,stride:.91},
    r:{amp:.52,r:.38,l:.62,knee:.72,kr:.22,kl:.74,base:.16,br:.07,bl:.28,splay:.10,asym:.18,warp:.20,stride:1.02},
    clav:.06,claw:.64,cadence:1.0,stanceW:1.06,rip:[6,0],vlt:[3,0],spn:[5,1],
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph),d=.5+.5*SIG_C(ph-.5);sigArms(o,.10+.04*SIG_C(ph*2)+rn*.16,.28+.08*s,.27+.16*d,.12+.06*d,
      -.92+.04*s,.24,.16,1.02+.04*c, .10+.10*s,-.04,.12,.08+.05*c);},
    hd:[0,0,[0,0.04,0.34,-0.22],[0.5,0.1,0.2,-0.34],[1,0.04,0.34,-0.22]],
    wind:[.04,.62,.22,-.06,.06, -1.56,-.20,1.10,.12, -1.02,.20,.22,.94,.18],
    hit:[.38,-.70,-.24,.22,.16, -1.42,.20,-.10,.08, -.56,-.16,.22,1.30,-.22]
  },
  {
    id:'zombie_clydebank_trackie', short:'clydebank_trackie', alias:['trackie','trackie_lad'], h:1.75, round:1,
    w:{amp:.36,knee:.70,base:.20,splay:.045,absorb:.18,surge:.020,stride:.96},
    r:{amp:.60,knee:1.00,base:.18,splay:.035,bias:0,absorb:.12,surge:.030,stride:1.30},
    clav:.16,claw:1.0,cadence:.96,stanceW:.94,rip:[3,5],vlt:[1,5],spn:[6,3],
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph*2);
      if(!rn)sigArms(o,.48+.07*c,.10*s,.05*s,-.06*s, .18+.16*s,-.08,.30,.92, .20-.16*s,.08,.30,.98);
      else sigArms(o,.66+.04*c,.38*s,.04*s,-.26*s, -.62+.78*s,-.06,.24,1.48+.16*s, -.62-.78*s,.06,.24,1.48-.16*s);},
    hd:[0,0,[0,-0.36,0,0],[0.25,-0.28,0.04,0.04],[0.5,-0.38,0,0],[0.75,-0.28,-0.04,-0.04],[1,-0.36,0,0]],
    wind:[.32,.42,.04,-.06,-.28, .16,-.10,.24,1.76, -1.20,-.16,.12,1.82,.16],
    hit:[.62,-.48,-.04,.28,-.40, -1.62,.16,.02,.04, -.94,-.30,.20,1.90,-.24]
  },
  {
    id:'zombie_clydebank_shipyard', short:'clydebank_shipyard', alias:['shipyard','shipyard_worker'], h:1.84, round:1,
    w:{amp:.44,knee:1.02,base:.12,splay:.16,absorb:.32,surge:.018,stride:1.12},
    r:{amp:.58,knee:1.12,base:.22,splay:.17,absorb:.32,surge:.026,stride:1.20},
    clav:.12,claw:1.05,cadence:.96,stanceW:1.24,rip:[2,5],vlt:[2,0],spn:[2,4],
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph);sigArms(o,.28+.08*SIG_C(ph*2)+rn*.12,(.38+.08*rn)*s,.20*s,-.20*s,
      -.10+.62*s,-.10,.34+.06*c,.46+.10*c, -1.72-.10*s,-.16,.30,1.66+.08*s);},
    hd:[0,0,[0,0.12,-0.18,-0.06],[0.25,0.22,-0.12,-0.12],[0.5,0.12,0.12,0.04],[0.75,0.22,0.06,0.08],[1,0.12,-0.18,-0.06]],
    wind:[-.30,-.36,-.20,-.05,-.24, -2.86,-.10,.30,.92, -2.42,.10,.34,1.10,-.12],
    hit:[.66,.30,.10,.16,.20, -1.02,.16,.04,.18, -1.18,-.10,.08,.30,.10]
  },
  {
    id:'zombie_clydebank_shopper', short:'clydebank_shopper', alias:['shopper','town_shopper'], h:1.64, round:1,
    w:{amp:.32,r:.40,l:.22,knee:.40,kr:.46,kl:.26,base:.16,splay:.035,out:.05,asym:-.30,warp:.24,stride:.76},
    r:{amp:.56,r:.66,l:.42,knee:.80,kr:.88,kl:.58,base:.24,splay:.05,out:.06,asym:-.26,warp:.18,stride:.98},
    clav:.05,claw:1.10,cadence:.98,stanceW:.92,rip:[1,3],vlt:[6,3],spn:[4,1],
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph);sigArms(o,.20+.03*SIG_C(ph*2)+rn*.18,-.20+.10*s,-.17+.07*c-.04*rn,.06*s,
      -.38+(.38+.30*rn)*s,-.10,.42+.12*c,.40+.12*rn, -.18-.05*s,.10,.20,1.48+.04*c);},
    hd:[0,0,[0,0.02,0,0],[0.12,0.02,0.04,0.02],[0.2,0.22,0.18,0.08],[0.27,0.22,0.18,0.08],[0.35,-0.1,0.68,-0.1],[0.48,-0.08,0.64,-0.08],[0.56,0.18,-0.08,0.14],[0.68,0.16,-0.12,0.12],[0.75,-0.04,-0.62,0.16],[0.88,-0.02,-0.56,0.12],[1,0.02,0,0]],
    wind:[.08,-.52,-.20,-.03,-.06, -2.48,-.44,.76,.62, -.18,.10,.20,1.48,-.10],
    hit:[.42,.56,.16,.08,.16, -.70,.64,-.02,.22, -.16,.10,.20,1.48,.12],
    fixedHand:1
  },
  {
    id:'zombie_clydebank_puffer', short:'clydebank_puffer', alias:['puffer','puffer_jacket'], h:1.80, round:1,
    w:{amp:.36,knee:.26,base:.14,splay:.10,bias:-.04,absorb:.06,surge:.022,stride:.98},
    r:{amp:.70,knee:.76,base:.24,splay:.12,bias:-.06,absorb:.12,surge:.030,stride:1.18},
    clav:.20,claw:.30,cadence:1.0,stanceW:1.12,rip:[5,0],vlt:[2,5],spn:[3,4],
    up:function(ph,o,rn){var s=SIG_S(ph);
      if(!rn)sigArms(o,.42,.015*s,.015*SIG_C(ph),0, -.34+.12*s,0,.58,.18, -.34-.12*s,0,.58,.18);
      else sigArms(o,.58+.03*SIG_C(ph*2),.10*s,.04*s,0, -1.72+.82*SIG_S(ph*2),-.20,.92+.30*SIG_C(ph),.34+.40*SIG_M(0,s),
        -2.02+.78*SIG_S(ph*2+2.4),.20,.96+.28*SIG_S(ph),.36+.40*SIG_M(0,-s));},
    hd:[0,0,[0,-0.24,-0.04,0],[0.5,-0.18,0.04,0.03],[1,-0.24,-0.04,0]],
    wind:[.16,.78,.10,-.08,-.16, -.46,.10,.76,.80, -1.10,-.30,.46,1.30,.10],
    hit:[.72,-.86,-.10,.30,-.30, -1.16,.20,.80,.52, -.72,.50,.10,1.70,-.12]
  },
  {
    id:'zombie_rare_hazmat', short:'rare_hazmat', alias:['hazmat','hazmat_suit','toxic_hazmat'], h:1.84, round:10,
    w:{amp:.46,knee:.88,base:.10,splay:.11,absorb:.18,surge:.008,stride:1.04},
    r:{amp:.54,knee:.96,base:.18,splay:.12,absorb:.22,surge:.014,stride:1.12},
    clav:.08,claw:.55,cadence:.98,stanceW:1.14,rip:[0,2],vlt:[0,2],spn:[2,1],heavy:1,
    up:function(ph,o,rn){var s=SIG_S(ph),br=SIG_S(ph*2);sigArms(o,.02+.07*br+rn*.12,.025*s,.035*s,.04*s,
      -1.36+.05*br-.04*s,-.06,.24+.05*br,.48-.08*br+rn*.20, -1.36+.05*br+.04*s,.06,.24+.05*br,.48-.08*br+rn*.20);},
    hd:[0,0,[0,-0.02,0,0.2],[0.5,-0.02,0,0.24],[1,-0.02,0,0.2]],
    wind:[-.16,0,0,-.06,-.10, -.92,-.18,.76,1.46, -.92,.18,.76,1.46,0],
    hit:[.48,0,0,.22,-.06, -1.62,.14,.16,.10, -1.62,-.14,.16,.10,0]
  },
  {
    id:'zombie_rare_electro', short:'rare_electro', alias:['electro','surge','electric_surge'], h:1.82, round:15,
    w:{amp:.40,knee:.82,base:.38,splay:.10,warp:.22,warpN:3,warp2:.05,surge:.030,stride:.88},
    r:{amp:.78,knee:1.16,base:.44,splay:.12,bias:-.06,warp:.20,warpN:3,warp2:.05,surge:.040,stride:1.26},
    clav:.18,claw:.12,cadence:1.0,stanceW:1.08,rip:[3,1],vlt:[6,1],spn:[9,3],heavy:1,
    up:function(ph,o,rn){var u=ph/TAU,s=SIG_S(ph);
      var j=sigSnap(u-LM.floor(u),[[0,0],[.10,0],[.16,1],[.28,1],[.34,-.8],[.47,-.8],[.53,.15],[.64,.15],[.70,.9],[.80,-.6],[.89,-.6],[1,0]]);
      var k=SIG_S(ph*6)*.08;
      sigArms(o,.30+rn*.22-.12*j,.26*j,.30*j+k,-.22*j,
        -.46-.52*j+.12*s,-.30,.96+.30*j+.08*rn,.92-.40*j+k,
        -.64+.50*j-.12*s,.30,.88-.34*j+.08*rn,.80+.40*j-k);},
    hd:[0,0,[0,-0.1,0,0],[0.08,-0.1,0,0],[0.14,-0.34,0.42,0.52],[0.27,-0.34,0.42,0.52],[0.33,0.18,-0.36,-0.5],[0.46,0.18,-0.36,-0.5],[0.52,-0.06,0.04,0.1],[0.65,-0.06,0.04,0.1],[0.71,-0.42,-0.2,0.46],[0.82,0.08,0.34,-0.38],[0.9,0.08,0.34,-0.38],[1,-0.1,0,0]],
    wind:[.62,-.30,.18,-.10,-.30, .34,-.10,.78,1.30, .20,.10,.92,1.16,-.12],
    hit:[.74,.34,-.12,.34,-.52, -1.74,.04,.30,.02, -1.50,-.10,.66,.30,.14]
  },
  {
    id:'zombie_rare_titan_juggernaut', short:'rare_titan_juggernaut', alias:['titan_juggernaut','titan','juggernaut','furnace_titan'], h:2.25, round:20,
    w:{amp:.40,knee:.92,base:.10,splay:.25,out:.03,absorb:.30,surge:.014,stride:1.24},
    r:{amp:.52,knee:1.02,base:.18,splay:.25,out:.03,absorb:.32,surge:.020,stride:1.30},
    clav:.22,claw:.96,cadence:.92,stanceW:1.45,rip:[2,0],vlt:[2,0],spn:[2,3],heavy:1,
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph);sigArms(o,-.10+.03*SIG_C(ph*2)+rn*.12,0,.075*s,0,
      -.18+.24*s,0,.62+.08*SIG_C(ph*2),.82, -.18-.24*s,0,.62+.08*SIG_C(ph*2),.82);if(rn){o[4]=-.46+.30*s;o[7]=-.46-.30*s;}},
    hd:[0,0,[0,-0.06,0,0],[0.5,-0.02,0,0],[1,-0.06,0,0]],
    wind:[-.34,0,0,-.08,-.28, -2.65,-.04,.30,.65, -2.65,.04,.30,.65,0],
    hit:[.84,0,0,.20,.24, -.82,.10,.10,.16, -.82,-.10,.10,.16,0],
    titan:1,fixedHand:1
  },
  {
    /* Postie: the mail satchel hangs on the left hip (+X). */
    id:'zombie_loc_postie', short:'loc_postie', alias:['postie','postman','postal','postal_worker','mail_carrier','mail_postie'], h:1.79, round:1,
    w:{amp:.54,r:.58,l:.46,knee:.78,kr:.86,kl:.62,base:.14,br:.10,bl:.22,splay:.055,out:.07,absorb:.16,surge:.030,stride:.98},
    r:{amp:.72,r:.76,l:.64,knee:1.16,base:.25,splay:.045,out:.05,bias:-.08,absorb:.16,surge:.034,stride:1.10},
    clav:.08,claw:.62,cadence:.90,stanceW:.98,rip:[1,0],vlt:[1,3],spn:[3,8],fixedHand:1,hdRate:.34,
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph),lag=SIG_S(ph-.8);
      if(!rn)sigArms(o,.24+.045*SIG_C(ph*2),.10+.12*s,-(.23+.065*SIG_C(ph)+.03*lag),-.12*s,
        -.38+.60*s,-.12,.20+.06*c,.72+.30*SIG_M(0,-s),
        -1.08-.12*lag-.08*c,.22+.08*s,.82+.10*lag,.30+.12*SIG_M(0,c));
      else sigArms(o,.68+.04*SIG_C(ph*2),.06+.24*s,-(.26+.07*lag),.20-.20*s,
        -.48+.78*s,-.10,.30,1.42+.18*SIG_C(ph),
        -.30-.10*lag,.10,.62+.05*c,1.30+.08*lag);},
    idlePose:[.10, -.52, .16, 1.12, -.22, .38, .62, .48, 0],
    idleFn:function(ph,o){var s=SIG_S(ph),c=SIG_C(ph);o[1]=.04+.06*s;o[2]=-.22-.03*c;o[24]=-.04;
      o[8]-=.10*c;o[14]-=.20*(.5+.5*s);sigStand(o,this,.015*s);o[16]-=.12;o[17]+=.10;},
    hd:[0,0,[0,-0.10,0.30,-0.18],[0.25,-0.04,0.42,-0.22],[0.5,0.08,0.12,-0.12],[0.75,-0.06,-0.18,-0.10],[1,-0.10,0.30,-0.18]],
    atkKeys:[
      [0,null],
      [.24,[.08,-.30,-.18,-.06,-.12, -.66,.20,.24,1.20, -1.20,.55,1.10,.22,0]],
      [.36,[.02,-.36,-.20,-.08,-.16, -.72,.24,.26,1.26, -1.38,.62,1.20,.12,0]],
      [.46,[.18,-.02,-.10,.10,-.06, -.48,.04,.36,1.00, -1.40,.05,.78,.20,.10]],
      [.55,[.34,.30,.06,.24,.02, -.30,-.10,.46,.80, -1.38,-.62,.20,.26,.18]],
      [.67,[.48,.40,.10,.26,.10, -.26,-.16,.52,.72, -.92,-.72,.02,.48,.20]],
      [.82,[.24,.18,-.02,.10,.02, -.30,.02,.30,.62, -.72,-.20,.42,.62,.08]],
      [1,null]]
  },
  {
    id:'zombie_loc_gym_trainer', short:'loc_gym_trainer', alias:['gym_trainer','trainer','gym_coach','coach','fitness_coach','gym'], h:1.85, round:1,
    w:{amp:.50,knee:1.02,base:.22,splay:.23,out:.08,absorb:1.05,warp:.10,warpN:2,surge:.024,stride:1.04,toe:.22},
    r:{amp:.84,knee:1.24,base:.10,splay:.14,out:.06,bias:-.48,absorb:.10,surge:.030,stride:1.50,toe:.26},
    clav:.22,claw:1.18,cadence:.94,stanceW:1.38,rip:[2,5],vlt:[5,1],spn:[6,2],fixedHand:1,hdRate:.30,
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph*2);
      if(!rn)sigArms(o,.12+.09*c,.20*s,.11*s,-.10*s,
        -1.10+.22*s,.12,.70+.12*c,1.82+.10*s,
        -1.02-.22*s,-.12,.70+.12*c,1.86-.10*s);
      else sigArms(o,.40+.08*c,.36*s,.06*s,-.24*s,
        -.70+.90*s,-.04,.48,1.60+.20*SIG_M(0,-s),
        -.70-.90*s,.04,.48,1.60+.20*SIG_M(0,s));},
    idlePose:[.02, -.30, .38, 1.92, -.30, .38, 1.92, .12, -.12],
    idleFn:function(ph,o){var b=.5-.5*SIG_C(ph*2),s=SIG_S(ph);o[0]=.02+.16*b;o[1]=.16*s;o[2]=.12*s;
      o[8]-=.18*b;o[11]-=.18*(1-b);o[10]-=.12*b;o[13]+=.12*b;
      sigStand(o,this,.40*b+.10);o[16]-=.08*s;o[17]+=.08*s;},
    hd:[0,0,[0,-0.20,0,0],[0.2,-0.12,0.10,-0.08],[0.4,-0.22,0,0],[0.6,-0.12,-0.10,0.08],[0.8,-0.22,-0.04,0],[1,-0.20,0,0]],
    atkKeys:[
      [0,null],
      [.16,[.16,-.48,.08,-.04,-.16, -1.20,-.48,.66,1.48, -1.06,-.10,.34,1.70,-.12]],
      [.30,[.28,.42,-.08,.18,-.08, -1.36,.62,.08,1.30, -1.12,-.16,.30,1.76,.16]],
      [.39,[.12,.22,-.04,.10,-.16, -1.82,.32,.22,1.12, -1.80,.05,.28,1.24,.08]],
      [.49,[-.18,.04,0,-.04,-.28, -2.64,.10,.28,.82, -2.64,-.10,.28,.82,0]],
      [.55,[-.22,0,0,-.06,-.30, -2.82,.06,.24,.78, -2.82,-.06,.24,.78,0]],
      [.65,[.32,0,0,.10,0, -1.72,.08,.18,.42, -1.72,-.08,.18,.42,.02]],
      [.75,[.88,0,0,.28,.28, -.48,.10,.12,.18, -.48,-.10,.12,.18,.04]],
      [.83,[.76,0,0,.22,.22, -.44,.10,.16,.24, -.44,-.10,.16,.24,.02]],
      [1,null]],
    atkCrouch:[[0,0],[.16,.10],[.30,.12],[.49,-.10],[.55,-.10],[.75,.56],[.83,.50],[1,0]]
  },
  {
    /* Garage attendant: the right boot drags and the right arm hangs low by the belt wrench. */
    id:'zombie_loc_garage_attendant', short:'loc_garage_attendant', alias:['garage_attendant','garage','attendant','garage_worker','mot_garage','mot_attendant'], h:1.82, round:1,
    w:{amp:.34,r:.30,l:.50,knee:.40,kr:.04,kl:.76,base:.22,br:.06,bl:.42,splay:.19,bias:.10,asym:.16,warp:.22,absorb:.34,flat:.54,surge:.020,stride:1.24,toe:.02},
    r:{amp:.46,r:.38,l:.60,knee:.60,kr:.14,kl:1.04,base:.30,br:.12,bl:.48,splay:.20,bias:.04,asym:.14,warp:.16,absorb:.36,flat:.60,surge:.026,stride:1.30,toe:.04},
    clav:.10,claw:1.12,cadence:1.02,stanceW:1.32,rip:[2,0],vlt:[3,2],spn:[2,5],fixedHand:1,hdRate:.22,
    up:function(ph,o,rn){var s=SIG_S(ph),c=SIG_C(ph),lag=SIG_S(ph-1.0),dip=SIG_M(0,SIG_S(ph));
      if(!rn)sigArms(o,.54+.10*dip,-.10-.14*lag,.30+.10*dip-.04*c,-.08+.08*s,
        -.06+.10*lag,-.04,.30+.03*c,.02+.03*SIG_M(0,s),
        -.54-.34*s,.26,.72+.08*c,1.12+.12*c);
      else sigArms(o,.72+.10*dip,-.08-.22*lag,.32+.08*dip,.12+.10*s,
        .10+.12*lag,-.08,.34+.04*c,.02,
        -.88+.66*s,-.10,.48,1.38+.14*c);},
    idlePose:[.84, -.02, .28, .02, -.62, .48, .38, .02, -.10],
    idleFn:function(ph,o){var s=SIG_S(ph),c=SIG_C(ph);o[0]=.84+.05*s;o[1]=-.12;o[2]=.28+.04*c;o[24]=-.06;
      o[11]=-.62-.38*(.5+.5*s);o[15]=-.38-.50*(.5+.5*s);o[8]=-.02+.03*c;
      sigStand(o,this,.16+.02*s);o[17]-=.12;o[19]+=.12;},
    hd:[0,0,[0,0.18,-0.08,0.20],[0.3,0.30,-0.22,0.26],[0.55,0.10,-0.10,0.16],[0.8,-0.04,0.18,0.10],[1,0.18,-0.08,0.20]],
    atkKeys:[
      [0,null],
      [.18,[.50,.10,.20,-.04,.16, .10,-.08,.32,.06, -.48,.10,.36,.70,0]],
      [.33,[.70,.20,.26,-.10,.22, -.10,-.10,.30,.04, -.76,-.10,.50,.86,-.08]],
      [.42,[.52,.10,.16,.02,.06, -.62,-.12,.34,.10, -.82,-.06,.56,.74,-.06]],
      [.52,[.16,-.10,-.04,.18,-.16, -1.56,-.04,.30,.18, -.70,.06,.70,.62,.08]],
      [.62,[-.12,-.26,-.12,.24,-.32, -2.50,.04,.24,.24, -.46,.16,.82,.54,.12]],
      [.69,[-.18,-.30,-.14,.24,-.36, -2.92,.06,.24,.30, -.46,.16,.82,.54,.14]],
      [.77,[-.12,-.26,-.10,.18,-.30, -2.78,.10,.28,.40, -.40,.16,.76,.58,.10]],
      [.89,[.26,-.10,.04,.06,-.06, -1.30,.06,.28,.24, -.30,.06,.46,.40,.02]],
      [1,null]],
    atkCrouch:[[0,0],[.18,.18],[.34,.38],[.53,.10],[.64,-.10],[.75,-.06],[.88,.08],[1,0]]
  },
  {
    id:'zombie_loc_ward_nurse', short:'loc_ward_nurse', alias:['ward_nurse','nurse','clinic_nurse','ward','ae_nurse'], h:1.68, round:1,
    w:{amp:.17,knee:.26,base:.12,splay:.012,absorb:.04,warp:.26,warpN:3,warp2:.06,flat:1.0,toe:.20,surge:.008,stride:.61},
    r:{amp:.40,knee:.66,base:.34,splay:.018,absorb:.12,warp:.18,warpN:3,warp2:.05,flat:.94,toe:.22,surge:.018,stride:.72},
    clav:.16,claw:.38,cadence:.78,stanceW:.78,rip:[3,1],vlt:[6,1],spn:[1,9],fixedHand:1,hdRate:.52,
    up:function(ph,o,rn){var u=ph/TAU,s=SIG_S(ph),c=SIG_C(ph);
      var t1=sigSnap(u,[[0,0],[.12,0],[.19,.8],[.31,.7],[.37,-.15],[.53,-.15],[.60,.55],[.72,.65],[.78,-.5],[.90,-.4],[1,0]]);
      var t2=sigSnap(u,[[0,0],[.06,-.4],[.22,-.35],[.28,.6],[.44,.5],[.50,0],[.66,.1],[.71,-.7],[.84,-.6],[.93,0],[1,0]]);
      if(!rn)sigArms(o,-.06+.035*c,.20+.06*s+.05*t2,.10+.09*s+.04*t1,-.12+.08*t1,
        -1.52-.16*t1,.22+.10*t2,.12+.12*t1,1.30+.30*t1,
        -1.18+.14*t2,-.40-.12*t1,.52-.10*t2,1.92-.28*t2);
      else sigArms(o,.40+.06*t1,.16+.24*t2,-.12+.14*t1,-.10+.12*t2,
        -1.34-.30*s+.12*t1,-.30,.82+.12*t1,1.62+.24*t1,
        -1.76+.26*s-.10*t2,.36,.68-.12*t2,1.34+.24*t2);},
    idlePose:[-.18, -.74, .08, 2.20, -2.02, .72, 1.10, .38, -.20],
    idleFn:function(ph,o){var u=ph/TAU;
      var a=sigSnap(u,[[0,0],[.2,0],[.27,1],[.44,.9],[.5,-.3],[.7,-.3],[.76,.6],[.9,.5],[1,0]]);
      o[0]=-.18+.04*a;o[1]=.18+.08*a;o[2]=.12-.06*a;o[24]=-.10;
      o[8]=-.74-.24*a;o[11]=-2.02+.20*a;o[15]=-1.10-.36*a;
      sigStand(o,this,-.10+.015*a);},
    hd:[0,0,[0,0.02,0,-0.48],[0.2,0.02,0,-0.48],[0.27,-0.16,0.46,-0.30],[0.39,-0.16,0.44,-0.32],[0.45,0.14,-0.16,0.40],[0.62,0.12,-0.14,0.42],[0.69,-0.30,-0.48,0.22],[0.81,-0.28,-0.44,0.24],[0.88,0.04,0.06,-0.20],[1,0.02,0,-0.48]],
    atkKeys:[
      [0,null],
      [.17,[-.12,-.34,.10,-.08,-.10, -2.12,-.36,.56,1.34, -1.10,.20,.30,1.66,-.10]],
      [.26,[.18,.04,.02,.12,0, -1.40,.16,.28,.72, -1.22,.26,.38,1.64,.04]],
      [.34,[.42,.40,-.12,.30,.08, -.78,.62,-.02,.30, -1.36,.30,.46,1.60,.16]],
      [.43,[.26,.24,-.08,.18,.02, -.78,.40,.10,.66, -1.92,.40,.58,1.34,.08]],
      [.52,[-.02,.38,.06,.02,-.08, -1.12,.10,.34,1.50, -2.28,.48,.64,1.20,-.12]],
      [.60,[.28,-.08,.12,.20,.04, -1.10,.12,.40,1.46, -1.44,-.12,.32,.70,-.18]],
      [.68,[.50,-.46,.16,.34,.14, -1.08,.16,.46,1.40, -.76,-.66,.02,.30,-.18]],
      [.78,[.36,-.30,.08,.22,.06, -1.00,.10,.50,1.30, -.78,-.46,.08,.46,-.10]],
      [1,null]],
    atkCrouch:[[0,0],[.17,-.06],[.34,.16],[.52,-.02],[.68,.24],[.78,.14],[1,0]]
  },
  ];

  function sigIdx(cl) { return V2_GROUPS[cl.group].indexOf(cl); }
  function sigVariant(base, suffix, fn) {
    var data = new F32(base.data.length);
    for (var s = 0; s <= LUT_N; s++) {
      var u = s === LUT_N && base.loop ? 0 : s / LUT_N;
      for (var j = 0; j < base.k; j++) data[s * base.k + j] = base.data[s * base.k + j];
      fn(u, u * TAU, data, s * base.k);
    }
    var cl = { name: base.name + suffix, group: base.group, chans: base.chans, k: base.k, loop: base.loop, data: data, stride: base.stride };
    V2_CATALOG.push(cl); V2_GROUPS[base.group].push(cl);
    return cl;
  }
  function sigStand(o, d, pulse) {
    var bend = d.h > 2 ? .20 : .24;
    bend += pulse || 0;
    o[16] = -.5 * bend - .06; o[17] = -.5 * bend + .06;
    o[18] = bend + .04; o[19] = bend - .04;
    o[20] = -(o[16] + o[18]) * .9; o[21] = -(o[17] + o[19]) * .9;
    o[3] = .792 - .5 * (.401 * SIG_C(o[16]) + .391 * SIG_C(o[16] + o[18]) + .401 * SIG_C(o[17]) + .391 * SIG_C(o[17] + o[19]));
  }
  /* Idle: torso, right arm x/out/elbow, left arm x/out/elbow, right/left arm yaw. */
  var SIG_IDLE = {
    loc_pub_barman: [-.08, .10, .72, 1.30, .10, .72, 1.30, .25, -.25],
    loc_shop_clerk: [-.02, -1.80, .06, 2.10, .18, .30, .60, .30, -.10],
    loc_chemist_medic: [.76, -.30, .12, .10, -1.38, .10, .16, 0, -.18],
    loc_transit_driver: [.08, -1.02, .14, .92, -1.00, .10, .90, .18, -.18],
    clydebank_trackie: [.52, -1.18, .16, 1.90, -1.10, .18, 1.84, .32, -.32],
    clydebank_shipyard: [.24, -.46, .20, .74, -1.80, .30, 1.70, .22, -.16],
    clydebank_shopper: [.16, -1.70, .64, .34, -.16, .18, 1.48, -.10, .10],
    clydebank_puffer: [.46, -.10, .78, .12, -.34, .86, .16, 0, 0],
    rare_hazmat: [0, -1.30, .22, .50, -1.30, .22, .50, -.06, .06],
    rare_electro: [.28, -.38, 1.20, 1.30, -.94, 1.10, .40, -.30, .30],
    rare_titan_juggernaut: [-.12, -.72, .10, 1.62, -.72, .10, 1.62, .65, -.65]
  };
  for (var _p2i = 0; _p2i < SIG_DATA.length; _p2i++) {
    var _p2d = SIG_DATA[_p2i];
    if (_p2d.idlePose) SIG_IDLE[_p2d.short] = _p2d.idlePose;
  }

  /* Authored attack poses are sampled into the flat LUT once at startup. */
  function sigTrack(u, track, o) {
    var i = 0;
    while (i < track.length - 2 && u > track[i + 1][0]) i++;
    var a = track[i], b = track[i + 1], t = ease(clamp((u - a[0]) / (b[0] - a[0]), 0, 1));
    var map = [0, 1, 2, 4, 5, 8, 9, 10, 14, 11, 12, 13, 15, 24];
    for (var k = 0; k < map.length; k++) {
      var av = a[1] ? a[1][k] : 0, bv = b[1] ? b[1][k] : 0;
      var sg = (k === 7 || k === 8 || k === 12) ? -1 : 1;
      o[map[k]] = sg * (av + (bv - av) * t);
    }
  }

  function sigBuild(d) {
    var n = d.short, G = V2_GROUPS;
    var walk = sigGait('walk_sig_' + n, 0, d.w);
    var run = sigGait('run_sig_' + n, 1, d.r);
    if (d.short === 'loc_gym_trainer') {
      /* Keep the supporting leg extended under the hips while the other knee drives up. */
      for (var gs = 0; gs <= LUT_N; gs++) {
        var gz0 = gs * run.k, gd = run.data;
        for (var gside = 0; gside < 2; gside++) {
          var ti = gz0 + 2 + gside * 2, ki = gz0 + 6 + gside, fi = gz0 + 8 + gside;
          var th0 = gd[ti];
          if (th0 > -.10) {
            var back = ease(clamp((th0 + .10) / .70, 0, 1));
            gd[ti] = -.10 + (th0 + .10) * .40;
            gd[ki] *= 1 - .55 * back;
            gd[fi] = -(gd[ti] + gd[ki]) * .82;
          }
        }
      }
    }
    var walkB = sigVariant(walk, '_b', function (u, ph, a, z) {
      a[z + 2] *= .92; a[z + 4] *= 1.07;
      a[z + 6] *= 1.06; a[z + 7] *= .94;
      a[z + 8] = -(a[z + 2] + a[z + 6]) * .82 + .12 * SIG_M(0, -SIG_S(ph)) * SIG_M(0, -SIG_S(ph));
      a[z + 9] = -(a[z + 4] + a[z + 7]) * .82 + .12 * SIG_M(0, SIG_S(ph)) * SIG_M(0, SIG_S(ph));
    });
    var up = buildUpper('up_sig_' + n, function (u, ph, o) { d.up(ph, o, 0); });
    var upB = sigVariant(up, '_b', function (u, ph, a, z) {
      a[z] += d.titan ? .02 : .035 + .015 * SIG_S(ph);
      a[z + 4] -= .07; a[z + 7] -= .05;
      a[z + 10] -= .08; a[z + 11] -= .08;
    });
    var upR = buildUpper('up_sig_' + n + '_run', function (u, ph, o) { d.up(ph, o, 1); });
    var head = buildHead('hd_sig_' + n, function (u, ph, o) {
      var H = d.hd;
      for (var k = 0; k < 3; k++) {
        var keys = [];
        for (var q = 2; q < H.length; q++) keys.push([H[q][0], H[q][k + 1]]);
        var v = 0, wt = 0;
        for (var z = -3; z <= 3; z++) {
          var t = u + z / 64; t -= LM.floor(t);
          var w0 = 4 - LM.abs(z);
          v += sigSnap(t, keys) * w0; wt += w0;
        }
        o[k] = v / wt;
      }
    });
    var idle = buildIdle('idle_sig_' + n, function (u, ph, o) {
      var U0 = new F64(12), H0 = new F64(3);
      d.up(ph, U0, 0);
      var br = SIG_S(ph);
      o[0] = U0[0] * .72 + (d.short === 'rare_hazmat' ? .09 : .025) * br;
      o[1] = U0[1] * .35; o[2] = U0[2] * .65; o[24] = U0[3] * .4;
      o[5] = -o[0] * .55; o[6] = .08 * br; o[7] = 0;
      lutSetHd(head, u, H0);
      o[5] = H0[0] * .85; o[6] = H0[1] * .8; o[7] = H0[2];
      o[8] = U0[4] * .90; o[9] = U0[5]; o[10] = U0[6]; o[14] = U0[10] * .92;
      o[11] = U0[7] * .90; o[12] = U0[8]; o[13] = U0[9]; o[15] = U0[11] * .92;
      /* Distinct rest postures while each zombie waits between hunts. */
      var I = SIG_IDLE[d.short];
      if (I) {
        o[0] = I[0] + (d.short === 'rare_hazmat' ? .09 : .025) * br;
        o[8] = I[1] + .04 * br; o[10] = -I[2]; o[14] = -I[3];
        o[11] = I[4] - .04 * br; o[13] = I[5]; o[15] = -I[6];
        o[9] = I[7] || 0; o[12] = I[8] || 0;
      }
      sigStand(o, d, .025 * br);
      if (d.idleFn) d.idleFn(ph, o);
    });
    var atk = buildAct('attack', 'atk_sig_' + n, function (u, ph, o) {
      if (d.atkKeys) {
        sigTrack(u, d.atkKeys, o);
        sigStand(o, d, d.atkCrouch ? sigSnap(u, d.atkCrouch) : .16 * sigLump(u, .25, .53, .68, 1) + .04 * sigLump(u, 0, .25, .30, .53));
        return;
      }
      var w = d.titan ? sigLump(u, 0, .28, .34, .53) : sigLump(u, 0, .26, .30, .53);
      var s = sigLump(u, .30, .53, .62, 1);
      if (d.double) {
        var s2 = sigLump(u, .57, .69, .74, .96);
        sigAct(o, w, s, d.wind, d.hit);
        /* Second slash: left hand crosses down while the right retracts. */
        o[11] += (-.92 - o[11]) * s2;
        o[12] += -.60 * s2; o[13] += (-.02 - o[13]) * s2; o[15] += (-.30 - o[15]) * s2;
        o[8] += (-.80 - o[8]) * s2; o[14] += (-1.35 - o[14]) * s2;
        o[1] += -.42 * s2; o[0] += .22 * s2;
      } else sigAct(o, w, s, d.wind, d.hit);
      if (d.short === 'rare_electro') {
        var j = SIG_S(u * TAU * 5) * (w + s) * .12;
        o[7] = j * 2; o[2] += j; o[10] -= j; o[13] -= j;
      }
      if (d.titan) { o[1] = 0; o[2] = 0; o[24] = 0; }
      sigStand(o, d, (d.titan ? .32 : .18) * s + (d.titan ? -.04 : .06) * w);
    });
    var st = {
      sig: 1, id: d.id, height: d.h, pack2: d.atkKeys ? 1 : 0, stopRate: d.atkKeys ? 6 : 9, hdRate: d.hdRate || (d.short === 'rare_electro' ? .48 : .30), minRound: d.round, heavy: d.heavy || 0, fixedHand: d.fixedHand || 0,
      lowW: [sigIdx(walk), sigIdx(walkB)], lowR: [sigIdx(run)], up: [sigIdx(up), sigIdx(upB)], upR: sigIdx(upR),
      hd: [sigIdx(head)], idle: [sigIdx(idle)], atk: [sigIdx(atk)], rip: d.rip, vlt: d.vlt, spn: d.spn,
      clav: d.clav, claw: d.claw, cadence: d.cadence, stanceW: d.stanceW, grounded: 0
    };
    ARCH_STYLE[d.id] = st; SIG_PRESETS[d.id] = st; SIG_IDS.push(d.id);
    var names = [d.id, d.short].concat(d.alias);
    for (var i = 0; i < names.length; i++) {
      var nm = names[i];
      SIG_ALIAS[nm] = d.id; SIG_ALIAS['zombie_' + nm] = d.id; SIG_ALIAS['glx-zombie-' + nm] = d.id;
      SIG_ALIAS['glx-zombie-' + d.id] = d.id;
    }
  }
  for (var _sigI = 0; _sigI < SIG_DATA.length; _sigI++) sigBuild(SIG_DATA[_sigI]);
  U.clipCount = V2_CATALOG.length;

  /* Exact cached names first; normalize paths, extensions, case and LOD suffixes only at spawn. */
  function sigFind(x) {
    if (typeof x !== 'string') return '';
    if (x.length < 5) return Object.prototype.hasOwnProperty.call(SIG_ALIAS, x) ? SIG_ALIAS[x] : '';
    var k = SIG_ALIAS[x];
    if (k !== undefined) return k;
    if (x === 'walker' || x === 'runner' || x === 'crawler' || x === 'brute' || x === 'waitress' || x === 'mechanic' || x === 'townsman' || x === LOOK_FR_V2) return '';
    var n = x, cut = LM.max(n.lastIndexOf('/'), n.lastIndexOf('\\'));
    if (cut >= 0) n = n.substring(cut + 1);
    cut = n.indexOf('?'); if (cut >= 0) n = n.substring(0, cut);
    n = n.toLowerCase().replace(/[\s.\-]+/g, '_');
    n = n.replace(/_glb$/, '');
    for (var i = 0; i < 4; i++) {
      k = SIG_ALIAS[n]; if (k !== undefined) return k;
      var prev = n;
      n = n.replace(/_(near|far|full|lod_?[0-9]?|mesh|skinned)$/, '');
      if (n.indexOf('glx_zombie_') === 0) n = n.substring(11);
      else if (n.indexOf('glx-zombie-') === 0) n = n.substring(11);
      if (n === prev) break;
    }
    return SIG_ALIAS[n] || '';
  }
  function sigMeta(ud, explicit) {
    if (!ud || typeof ud !== 'object') return '';
    var k = sigFind(ud.archetype) || sigFind(ud.aniPreset);
    if (k || explicit) return k;
    return sigFind(ud.variety) || sigFind(ud.model) || sigFind(ud.modelName) || sigFind(ud.modelUrl) || sigFind(ud.look) || sigFind(ud.kind) || '';
  }
  function sigNode(o, depth) {
    if (!o || depth > 5) return '';
    var k = sigFind(o.name) || sigMeta(o.userData, false);
    if (k) return k;
    if (o.isBone) return '';
    var ch = o.children;
    if (ch) for (var i = 0; i < ch.length; i++) {
      k = sigNode(ch[i], depth + 1);
      if (k) return k;
    }
    return '';
  }
  function sigDetect(m, c) {
    var root = c.root, v = m.v, vr = v && v.root;
    var a = root && root.userData, b = m.userData, e = vr && vr.userData, f = v && v.userData;
    var ex = (a && (a.archetype || a.aniPreset)) || (b && (b.archetype || b.aniPreset)) ||
             m.archetype || (e && (e.archetype || e.aniPreset)) || (f && (f.archetype || f.aniPreset)) ||
             (v && v.near && v.near.userData && (v.near.userData.archetype || v.near.userData.aniPreset));
    if (typeof ex === 'string' && ex) {
      var k = sigFind(ex); if (k) return k;
      if (Object.prototype.hasOwnProperty.call(ARCH_STYLE, ex)) return ex;
    }
    return sigMeta(a, false) || sigMeta(b, false) || sigMeta(e, false) || sigMeta(f, false) ||
      sigFind(m.variety) || sigFind(m.look) || sigFind(m.modelName) || sigFind(m.model) || sigFind(m.modelUrl) ||
      sigFind(root && root.name) || sigFind(vr && vr.name) || sigFind(m.kind) ||
      (v ? sigNode(v.near, 0) || sigNode(v.far, 0) : '') || sigNode(root, 0) || '';
  }

  function pickPool(pool, r) { return pool[LM.floor(r * pool.length) % pool.length]; }
  function initV2Combo(m, c) {
    var look = lookOf(m, c);
    if (m.kind === 'crawler' && !c.dynCrawl) { look = 'crawler'; c.nativeCrawl = 1; }
    var st = ARCH_STYLE[look] || ARCH_STYLE[m.kind] || ARCH_STYLE.walker;
    c.v2Look = look;
    c.v2Style = st;
    c.v2LowW = pickPool(st.lowW, rnd(c, 21));
    c.v2LowR = pickPool(st.lowR, rnd(c, 22));
    c.v2LowC = st.lowC ? pickPool(st.lowC, rnd(c, 23)) : LM.floor(rnd(c, 23) * 3);
    c.v2Up   = pickPool(st.up,   rnd(c, 24));
    c.v2Hd   = pickPool(st.hd,   rnd(c, 25));
    c.v2Idle = pickPool(st.idle, rnd(c, 26));
    c.v2Atk  = pickPool(st.atk,  rnd(c, 27));
    c.v2Rip  = pickPool(st.rip,  rnd(c, 28));
    c.v2Vlt  = pickPool(st.vlt,  rnd(c, 29));
    c.v2Spn  = (look === 'crawler') ? 7 : (look === 'brute' ? 2 : LM.floor(rnd(c, 30) * 7));
    if (st.sig) {
      c.v2Spn = pickPool(st.spn, rnd(c, 30));
      c.v2UpR = st.upR;
      if (c.dynCrawl) {
        c.v2Up = 17; c.v2Hd = 12; c.v2Atk = 11; c.v2Rip = 4; c.v2Vlt = 4;
      }
    } else c.v2UpR = -1;
    /* Subtle per-instance personality offsets so no two zombies in a horde move alike */
    c.v2Hunch = (rnd(c, 31) - .5) * (st.sig ? .04 : .12);
    c.v2Tilt  = (rnd(c, 32) - .5) * (st.sig ? .04 : .14);
    c.v2ArmH  = (rnd(c, 33) - .5) * (st.sig ? .06 : .16);
    c.v2Init  = 1;
    if (st.sig) sigRigFix(c);
  }


  var _K_BT1 = String.fromCharCode(116,101,97,114,84,105,109,101);
  var _K_BT2 = String.fromCharCode(98,114,117,116,101,84,101,97,114,84,105,109,101);
  var _v2BarOrig = null, _v2BarOn = 0;
  function syncV2BarrierRules() {
    var parts = W.__glxZombiesV2Parts;
    var legacy = W.GLX_ZOMBIES_V2;
    var rules = parts && parts.DATA && parts.DATA.RULES ? parts.DATA.RULES : (legacy && legacy.DATA ? legacy.DATA.RULES : null);
    var d = rules && rules.barrier;
    if (!d) return;
    if (!_v2BarOrig) _v2BarOrig = [d[_K_BT1], d[_K_BT2]];
    if (isOff()) {
      if (_v2BarOn) { d[_K_BT1] = _v2BarOrig[0]; d[_K_BT2] = _v2BarOrig[1]; _v2BarOn = 0; }
    } else if (!_v2BarOn) {
      d[_K_BT1] = 2.12; d[_K_BT2] = 1.58; _v2BarOn = 1;
    }
  }

  /* Realistic Black Ops barrier rip pacing: ~1.95-2.35s normal, ~1.50-1.70s brute, ~2.45s crawler.
     Eases gently in high rounds (min 1.55s normal, 1.30s brute) — NEVER rapid-fire! */
  function barrierRipDuration(m, round) {
    var c = recOf(m);
    var r = LM.max(1, (round | 0) || 1);
    var ramp = clamp((r - 1) * .04, 0, .42);
    var jit = c ? (rnd(c, 35) - .5) * .36 : 0;
    if (m && (m.kind === 'brute' || (c && c.v2Look === 'brute'))) return LM.max(1.30, 1.58 - ramp * .45 + jit * .5);
    if (m && (m.kind === 'crawler' || (c && (c.nativeCrawl || c.dynCrawl)))) return LM.max(1.90, 2.45 - ramp * .40 + jit);
    return LM.max(1.55, 2.12 - ramp + jit);
  }

  /* ======================= V3: HORDE AWARENESS, WEAPON CLASS & FLOOR HEIGHT ======================= */
  var HORDE = [], HORDE_MAX = 96;
  function hordeRemember(m, c) {
    if (c.hordeSeen || c.dog) return;
    c.hordeSeen = 1;
    if (HORDE.length >= HORDE_MAX) {
      var old = HORDE.shift();
      var oc = old ? (WM ? WM.get(old) : old.__gzb) : null;
      if (oc) oc.hordeSeen = 0;
      c.hordeSeen = 1;
    }
    HORDE.push(m);
  }
  /* Called only on a gore event (head pop / heavy blast): one cheap pass over recently posed zombies. */
  function hordeStartle(src, radius) {
    var g = src && (src.root || src.g || src);
    if (!g || !g.position) return 0;
    var sx = g.position.x, sy = g.position.y, sz = g.position.z, r2 = radius * radius, n = 0;
    for (var i = 0; i < HORDE.length; i++) {
      var m = HORDE[i];
      if (!m || m === src) continue;
      var c = WM ? WM.get(m) : m.__gzb;
      if (!c || c.dog || c.fallOn || !c.root || !c.root.position) continue;
      var q = c.root.position;
      var dx = q.x - sx, dy = q.y - sy, dz = q.z - sz;
      if (dx * dx + dy * dy + dz * dz > r2) continue;
      if (typeof m.hp === 'number' && m.hp <= 0) continue;
      c.startleT = .0001; c.startleD = .46;
      /* Glance toward the blast: sign from the zombie's local side. */
      var yw = yawOf(c.root);
      c.startleSide = (dx * fcos(yw) - dz * fsin(yw)) >= 0 ? 1 : -1;
      n++;
    }
    U.hordeStartles = (U.hordeStartles || 0) + n;
    return n;
  }
  /* Weapon class from the live hit event: 1 pistol/revolver, 2 SMG/rifle/auto, 3 shotgun, 4 Ray Gun. */
  function weaponClassOf(ev) {
    if (!ev) return 0;
    var id = +ev.id || 0, key = typeof ev.key === 'string' ? ev.key : '';
    if (id === 4099 || key === 'raygun' || ev.profile === 'raygun' || ev.cls === 'wonder') return 4;
    if (id === 4006 || id === 4007 || ev.profile === 'shotgun' || key.indexOf('sg_') === 0 || key.indexOf('shotgun') === 0) return 3;
    if (id === 212 || id === 4011 || key.indexOf('pistol') >= 0 || key.indexOf('rv_') === 0 || key.indexOf('revolver') >= 0) return 1;
    if (id >= 4001 || id === 213) return 2;
    return 0;
  }
  var GORE_VEL = [1, .82, 1.0, 1.45, 1.7];
  var goreVelK = 1;
  /* Real floor under the zombie in scene space (multi-floor centres): explicit groundY wins, else world Y. */
  var FLOOR_V = null;
  function floorOf(m, p) {
    if (m && typeof m.groundY === 'number' && finite(m.groundY)) return m.groundY;
    var g = m && (m.root || m.g);
    if (g && g.getWorldPosition && g.parent) {
      var T = W.THREE;
      if (!FLOOR_V && T && T.Vector3) FLOOR_V = new T.Vector3();
      if (FLOOR_V) { g.getWorldPosition(FLOOR_V); if (finite(FLOOR_V.y)) return FLOOR_V.y; }
    }
    if (g && g.position && finite(g.position.y)) return g.position.y;
    return p && finite(p.y) ? p.y : 0;
  }

  /* ======================= V2: GTA-STYLE POOLED GORE & DISMEMBERMENT PHYSICS ======================= */
  var GORE_CHUNK_MAX = 24, GORE_LIMB_MAX = 12, GORE_MARK_MAX = 12;
  var gore = {
    init: 0, group: null, chunks: [], limbs: [], marks: [], markCursor: 0, active: 0,
    hits: 0, headPops: 0, armDetaches: 0, legDetaches: 0, crawlerConverts: 0, marksPlaced: 0,
    mobs: []
  };

  function goreGroup(T) {
    if (gore.init) return gore.group;
    var sc = sceneRef;
    if (!sc && W.__glxZombies && W.__glxZombies.context) sc = W.__glxZombies.context.scene;
    if (!sc) { try { if (typeof scene !== 'undefined' && scene) sc = scene; } catch (_) {} }
    if (!sc) sc = W.scene || null;
    if (!T) T = W.THREE || (W.__glxZombies && W.__glxZombies.context && W.__glxZombies.context.THREE);
    if (!sc || !T || !T.Group || !T.Mesh) return null;
    var grp = new T.Group();
    grp.name = 'glx-zombies-gore-pool';
    sc.add(grp);
    /* Low-poly faceted chunk geo + tapered limb geo + flat ground mark disc. 0 lights, 0 haze. */
    var chunkGeo = T.IcosahedronGeometry ? new T.IcosahedronGeometry(.055, 0) : new T.BoxGeometry(.09, .08, .09);
    var limbGeo  = T.CylinderGeometry ? new T.CylinderGeometry(.052, .042, .44, 6) : new T.BoxGeometry(.09, .44, .09);
    var markGeo  = T.CircleGeometry ? new T.CircleGeometry(.34, 10) : new T.PlaneGeometry(.62, .62);
    var chunkMat = new T.MeshBasicMaterial({ color: 0x5c1014 });
    var limbMat  = new T.MeshBasicMaterial({ color: 0x4b5740 });
    var markMat  = new T.MeshBasicMaterial({ color: 0x3b080b, transparent: true, opacity: .72, depthWrite: false });
    var i, msh;
    for (i = 0; i < GORE_CHUNK_MAX; i++) {
      msh = new T.Mesh(chunkGeo, chunkMat);
      msh.visible = false; msh.frustumCulled = false;
      grp.add(msh);
      gore.chunks.push({ m: msh, on: 0, life: 0, maxL: 4.5, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, settled: 0, floorY: .03 });
    }
    for (i = 0; i < GORE_LIMB_MAX; i++) {
      msh = new T.Mesh(limbGeo, limbMat);
      msh.visible = false; msh.frustumCulled = false;
      grp.add(msh);
      gore.limbs.push({ m: msh, on: 0, life: 0, maxL: 6.5, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, settled: 0, floorY: .05 });
    }
    for (i = 0; i < GORE_MARK_MAX; i++) {
      msh = new T.Mesh(markGeo, markMat);
      msh.rotation.x = -LM.PI * .5;
      msh.visible = false; msh.frustumCulled = false;
      grp.add(msh);
      gore.marks.push({ m: msh, on: 0, life: 0, maxL: 12.0 });
    }
    gore.group = grp;
    gore.init = 1;
    return grp;
  }

  function allocSlot(list) {
    var best = list[0], i;
    for (i = 0; i < list.length; i++) {
      if (!list[i].on) return list[i];
      if (list[i].life > best.life) best = list[i];
    }
    return best;
  }

  function spawnGoreChunks(x, y, z, dx, dz, count, seed, floorY) {
    if (isGoreOff() || !goreGroup()) return;
    var n = clamp(count | 0, 1, 8);
    for (var i = 0; i < n; i++) {
      var sl = allocSlot(gore.chunks);
      var r1 = mix32(seed + i * 97 + 11) - .5;
      var r2 = mix32(seed + i * 131 + 29);
      var r3 = mix32(seed + i * 173 + 47) - .5;
      var scv = .75 + r2 * .65;
      sl.on = 1; sl.life = 0; sl.maxL = 4.2 + r2 * 1.4; sl.settled = 0; sl.floorY = (finite(floorY) ? floorY : 0) + .035 * scv;
      sl.vx = (dx * (1.8 + r2 * 1.6) + r1 * 2.4) * goreVelK;
      sl.vy = (1.6 + r2 * 2.6) * (.7 + .3 * goreVelK);
      sl.vz = (dz * (1.8 + r2 * 1.6) + r3 * 2.4) * goreVelK;
      sl.rx = (r1 * 12) + 4; sl.ry = (r3 * 12) - 3; sl.rz = (r2 * 10) + 2;
      sl.m.position.set(x + r1 * .12, y + (r2 - .3) * .12, z + r3 * .12);
      sl.m.rotation.set(r1 * 3, r2 * 3, r3 * 3);
      sl.m[SZ].set(scv, scv * .85, scv);
      sl.m.visible = true;
    }
    gore.active = 1;
  }

  function spawnDetachedLimb(x, y, z, dx, dz, isLeg, seed, floorY) {
    if (isGoreOff() || !goreGroup()) return;
    var sl = allocSlot(gore.limbs);
    var r1 = mix32(seed + 53) - .5, r2 = mix32(seed + 89);
    sl.on = 1; sl.life = 0; sl.maxL = 6.5; sl.settled = 0; sl.floorY = (finite(floorY) ? floorY : 0) + .055;
    sl.vx = (dx * (2.2 + r2 * 1.4) + r1 * 1.8) * goreVelK;
    sl.vy = ((isLeg ? 1.5 : 2.1) + r2 * 1.6) * (.7 + .3 * goreVelK);
    sl.vz = (dz * (2.2 + r2 * 1.4) - r1 * 1.8) * goreVelK;
    sl.rx = 6 + r1 * 8; sl.ry = 4 + r2 * 6; sl.rz = -5 + r1 * 7;
    sl.m.position.set(x, y, z);
    sl.m.rotation.set(r1, r2, r1 * 2);
    sl.m[SZ].set(isLeg ? 1.18 : .95, isLeg ? 1.25 : 1.0, isLeg ? 1.18 : .95);
    sl.m.visible = true;
    gore.active = 1;
  }

  function placeGroundMark(x, y, z, rad, seed) {
    if (isGoreOff() || !goreGroup()) return;
    var sl = gore.marks[gore.markCursor];
    gore.markCursor = (gore.markCursor + 1) % GORE_MARK_MAX;
    var r1 = mix32(seed + 19);
    sl.on = 1; sl.life = 0; sl.maxL = 12.0;
    sl.m.position.set(x, (y || 0) + .012, z);
    sl.m.rotation.z = r1 * TAU;
    var s = rad || (1.0 + r1 * .45);
    sl.m[SZ].set(s, s * (.82 + r1 * .32), 1);
    sl.m.visible = true;
    gore.marksPlaced++;
    gore.active = 1;
  }

  function stepPoolList(list, dt) {
    var alive = 0;
    for (var i = 0; i < list.length; i++) {
      var sl = list[i];
      if (!sl.on) continue;
      sl.life += dt;
      if (sl.life >= sl.maxL) { sl.on = 0; sl.m.visible = false; continue; }
      alive++;
      if (!sl.settled) {
        sl.vy -= 14.5 * dt;
        var p = sl.m.position;
        p.x += sl.vx * dt; p.y += sl.vy * dt; p.z += sl.vz * dt;
        sl.m.rotation.x += sl.rx * dt;
        sl.m.rotation.y += sl.ry * dt;
        sl.m.rotation.z += sl.rz * dt;
        if (p.y <= sl.floorY) {
          p.y = sl.floorY;
          if (LM.abs(sl.vy) > .55) {
            sl.vy = -sl.vy * .34;
            sl.vx *= .58; sl.vz *= .58;
            sl.rx *= .55; sl.ry *= .55; sl.rz *= .55;
          } else {
            sl.vy = 0; sl.vx = 0; sl.vz = 0; sl.rx = 0; sl.ry = 0; sl.rz = 0;
            sl.settled = 1;
          }
        }
      }
    }
    return alive;
  }

  function stepGorePool(dt) {
    if (!gore.active) return;
    if (isGoreOff()) { clearGoreAll(); return; }
    var n = stepPoolList(gore.chunks, dt) + stepPoolList(gore.limbs, dt);
    for (var i = 0; i < gore.marks.length; i++) {
      var mk = gore.marks[i];
      if (!mk.on) continue;
      mk.life += dt;
      if (mk.life >= mk.maxL) { mk.on = 0; mk.m.visible = false; continue; }
      n++;
    }
    if (n === 0) gore.active = 0;
  }

  function trackGoreMob(m) {
    if (gore.mobs.indexOf(m) < 0) {
      if (gore.mobs.length >= 64) gore.mobs.shift();
      gore.mobs.push(m);
    }
  }

  function restoreMobGore(m) {
    var c = m ? (WM ? WM.get(m) : m.__gzb) : null;
    if (!c) return;
    c.goreHead = 0; c.goreArmL = 0; c.goreArmR = 0; c.goreLegL = 0; c.goreLegR = 0; c.goreDirty = 1; c.whipActive = 0;
    c.injLegL = 0; c.injLegR = 0; c.limpW = 0; c.startleT = 0;
    c.limbDmg[0] = 0; c.limbDmg[1] = 0; c.limbDmg[2] = 0; c.limbDmg[3] = 0;
    for (var z = 0; z < 12; z++) c.zoneWhip[z] = 0;
    if (c.dynCrawl) {
      c.dynCrawl = 0; c.crawlDropT = -1;
      if (c.origKind) m.kind = c.origKind;
      if (c.origSpeed > 0) m.speed = c.origSpeed;
    }
    if (c.rig) {
      for (var i = 0; i < c.rig.length; i++) {
        var R = c.rig[i]; if (!R) continue;
        var bs = [R.head, R.armL, R.armR, R.legL, R.legR];
        for (var j = 0; j < bs.length; j++) {
          var r = bs[j];
          if (r && r.b && r.ls) { r.b[SZ].x = r.ls[0]; r.b[SZ].y = r.ls[1]; r.b[SZ].z = r.ls[2]; }
        }
      }
    }
  }

  function clearGoreAll() {
    var i;
    for (i = 0; i < gore.chunks.length; i++) { gore.chunks[i].on = 0; gore.chunks[i].m.visible = false; }
    for (i = 0; i < gore.limbs.length; i++) { gore.limbs[i].on = 0; gore.limbs[i].m.visible = false; }
    for (i = 0; i < gore.marks.length; i++) { gore.marks[i].on = 0; gore.marks[i].m.visible = false; }
    for (i = 0; i < gore.mobs.length; i++) restoreMobGore(gore.mobs[i]);
    gore.mobs.length = 0;
    gore.active = 0;
  }

  /* Derive exact hit zone ('head','chest','armL','armR','legL','legR') from live gun:hit event */
  function deriveHitZone(m, c, ev) {
    if (ev && ev.zone && (ev.zone === 'head' || ev.zone === 'chest' || ev.zone === 'armL' || ev.zone === 'armR' || ev.zone === 'legL' || ev.zone === 'legR')) return ev.zone;
    if (ev && ev.headshot) return 'head';
    var pt = ev && (ev.point || (ev.hit && ev.hit.point));
    var g = c.root;
    if (!pt || !g || !g.position) return 'chest';
    var sc = (m.kind === 'brute' ? 1.21 : 1.0);
    var dy = (pt.y - g.position.y) / sc;
    var dx = pt.x - g.position.x, dz = pt.z - g.position.z;
    var yaw = yawOf(g), cy = fcos(-yaw), sy = fsin(-yaw);
    /* Local X: +X is zombie's left, -X is zombie's right */
    var lx = (dx * cy - dz * sy) / sc;
    if (m.kind === 'crawler' || c.dynCrawl) return dy > .46 ? 'head' : (lx > .16 ? 'armL' : (lx < -.16 ? 'armR' : 'chest'));
    if (dy >= 1.46) return 'head';
    if (dy < .82) return lx >= 0 ? 'legL' : 'legR';
    if (lx > .20) return 'armL';
    if (lx < -.20) return 'armR';
    return 'chest';
  }

  function applyZoneImpulse(m, c, zone, power, dx, dz) {
    var zi = zone === 'head' ? 0 : zone === 'chest' ? 1 : zone === 'armL' ? 2 : zone === 'armR' ? 3 : zone === 'legL' ? 4 : 5;
    c.zoneWhip[zi * 2 + 1] = clamp(c.zoneWhip[zi * 2 + 1] + 9.5 * power, -14, 14); c.whipActive = 1;
    c.v2HitZone = zone;
    /* Pick matching v2 hit-flinch / stumble clip */
    var isCrawl = m.kind === 'crawler' || c.dynCrawl;
    if (isCrawl) c.v2Flinch = 12;
    else if ((c.v2Look === 'brute' || (c.v2Style && c.v2Style.heavy)) && power < 1.35) c.v2Flinch = 13;
    else if (zone === 'head') c.v2Flinch = dx > .2 ? 2 : (dx < -.2 ? 1 : 0);
    else if (zone === 'armL') c.v2Flinch = 5;
    else if (zone === 'armR') c.v2Flinch = 6;
    else if (zone === 'legL') { c.v2Flinch = power > 1.1 ? 9 : 7; c.stumbleT = .001; c.stumbleD = .72; }
    else if (zone === 'legR') { c.v2Flinch = power > 1.1 ? 9 : 8; c.stumbleT = .001; c.stumbleD = .72; }
    else c.v2Flinch = power > 1.3 ? 4 : (power > 1.05 ? 11 : 3);
  }

  function triggerHeadPopImpl(m, opts) {
    var c = recOf(m); if (!c || c.dog || isGoreOff()) return false;
    if (c.goreHead) return true;
    opts = opts || {};
    c.goreHead = 1; c.goreDirty = 1;
    trackGoreMob(m);
    var g = c.root, p = g.position;
    var sc = m.kind === 'brute' ? 1.21 : (m.kind === 'crawler' || c.dynCrawl ? .35 : 1.0);
    var dx = +opts.dirX || (opts.direction && opts.direction.x) || 0;
    var dz = +opts.dirZ || (opts.direction && opts.direction.z) || 0;
    if (dx === 0 && dz === 0) { var yw = yawOf(g); dx = -fsin(yw); dz = -fcos(yw); }
    spawnGoreChunks(p.x, p.y + 1.62 * sc, p.z, dx, dz, 5, c.seed + 701, floorOf(m, p));
    placeGroundMark(p.x + dx * .28, floorOf(m, p), p.z + dz * .28, 1.15, c.seed + 709);
    c.v2Fall = 0; /* fall_headpop_drop: instant slack knee-buckle drop */
    if (!c.fallOn) doFall(c, { headshot: true, dirX: dx, dirZ: dz, fallIdx: 0 });
    gore.headPops++;
    hordeStartle(m, 2.5);
    return true;
  }

  function convertToCrawlerImpl(m, opts) {
    var c = recOf(m); if (!c || c.dog || isGoreOff()) return false;
    if (c.nativeCrawl || c.dynCrawl) return true;
    opts = opts || {};
    if (!c.origKind) c.origKind = m.kind || 'walker';
    if (!c.origSpeed) c.origSpeed = m.speed || 1.5;
    c.goreLegL = 1; c.goreLegR = 1; c.goreDirty = 1;
    c.dynCrawl = 1;
    c.crawlDropT = 0;
    c.crawlBlend = 0;
    c.injLegL = 0; c.injLegR = 0;
    if (c.mode !== '') { c.from.set(c.out); c.fade = 0; c.fadeD = .30; }
    c.v2LowC = pickPool([0, 1, 2], rnd(c, 41));
    c.v2Up = 17; /* up_crawl_desperate_claw */
    c.v2Hd = 12; /* hd_crawl_crane */
    c.v2Atk = 11; /* atk_crawler_ankle */
    c.v2Rip = 4;  /* rip_crawl_tug */
    c.v2Vlt = 4;  /* vlt_crawl_drop */
    m.kind = 'crawler';
    m.runner = false;
    m.speed = 1.18 + rnd(c, 42) * .16;
    c.speedCacheValid = false;
    trackGoreMob(m);
    var g = c.root, p = g.position;
    var dx = +opts.dirX || (opts.direction && opts.direction.x) || 0;
    var dz = +opts.dirZ || (opts.direction && opts.direction.z) || 0;
    if (dx === 0 && dz === 0) { var yw = yawOf(g); dx = -fsin(yw); dz = -fcos(yw); }
    spawnDetachedLimb(p.x - .12, p.y + .42, p.z, dx - .3, dz + .2, true, c.seed + 811, floorOf(m, p));
    spawnDetachedLimb(p.x + .12, p.y + .42, p.z, dx + .3, dz - .2, true, c.seed + 823, floorOf(m, p));
    spawnGoreChunks(p.x, p.y + .48, p.z, dx, dz, 3, c.seed + 829, floorOf(m, p));
    placeGroundMark(p.x, floorOf(m, p), p.z, 1.35, c.seed + 839);
    releaseFeet(c);
    gore.legDetaches += 2;
    gore.crawlerConverts++;
    return true;
  }

  function triggerLimbDetachImpl(m, zone, opts) {
    var c = recOf(m); if (!c || c.dog || isGoreOff()) return false;
    opts = opts || {};
    var g = c.root, p = g.position;
    var dx = +opts.dirX || (opts.direction && opts.direction.x) || 0;
    var dz = +opts.dirZ || (opts.direction && opts.direction.z) || 0;
    if (dx === 0 && dz === 0) { var yw = yawOf(g); dx = -fsin(yw); dz = -fcos(yw); }
    if (zone === 'head') return triggerHeadPopImpl(m, opts);
    if (zone === 'armL' && !c.goreArmL) {
      c.goreArmL = 1; c.goreDirty = 1; trackGoreMob(m);
      spawnDetachedLimb(p.x + .24, p.y + 1.24, p.z, dx + .35, dz, false, c.seed + 907, floorOf(m, p));
      spawnGoreChunks(p.x + .22, p.y + 1.26, p.z, dx, dz, 2, c.seed + 911, floorOf(m, p));
      placeGroundMark(p.x + .20, floorOf(m, p), p.z, .85, c.seed + 919);
      gore.armDetaches++;
      return true;
    }
    if (zone === 'armR' && !c.goreArmR) {
      c.goreArmR = 1; c.goreDirty = 1; trackGoreMob(m);
      spawnDetachedLimb(p.x - .24, p.y + 1.24, p.z, dx - .35, dz, false, c.seed + 929, floorOf(m, p));
      spawnGoreChunks(p.x - .22, p.y + 1.26, p.z, dx, dz, 2, c.seed + 937, floorOf(m, p));
      placeGroundMark(p.x - .20, floorOf(m, p), p.z, .85, c.seed + 941);
      gore.armDetaches++;
      return true;
    }
    if ((zone === 'legL' || zone === 'legR') && !c.nativeCrawl && !c.dynCrawl) {
      /* Leg detachment converts a standing zombie into a live crawler! */
      return convertToCrawlerImpl(m, opts);
    }
    return false;
  }

  function triggerZoneHitImpl(m, ev) {
    var c = recOf(m); if (!c || c.dog) return null;
    ev = ev || {};
    var zone = deriveHitZone(m, c, ev);
    var dmg = +ev.damage || 35;
    var maxHp = LM.max(1, +m.maxHp || 100);
    var heavy = !!(ev.id === 214 || ev.profile === 'shotgun' || ev.profile === 'raygun' || ev.profile === 'sniper' || ev.heavy || dmg >= maxHp * .55);
    var pow = clamp((dmg / LM.max(30, maxHp * .45)) * (heavy ? 1.35 : 1.0), .45, 1.9);
    var dir = ev.direction || null;
    var dx = +ev.dirX || (dir ? dir.x : 0) || 0;
    var dz = +ev.dirZ || (dir ? dir.z : 0) || 0;
    gore.hits++;
    /* V3: weapon-power-matched reaction. */
    var wc = weaponClassOf(ev);
    c.wClass = wc;
    goreVelK = GORE_VEL[wc] || 1;
    if (wc === 1) pow = clamp(pow * 1.12, .45, 1.9);
    else if (wc === 3) pow = clamp(pow * 1.30, .45, 1.9);
    else if (wc === 4) pow = clamp(pow * 1.40, .45, 1.9);
    applyZoneImpulse(m, c, zone, pow, dx, dz);
    if (wc === 1 && zone === 'head') c.v2Flinch = 14;
    else if (wc === 2) c.v2Flinch = 15;
    else if (wc === 3) { c.v2Flinch = 16; if (!c.nativeCrawl && !c.dynCrawl) { c.stumbleT = .001; c.stumbleD = .78; } }
    else if (wc === 4) c.v2Flinch = 17;
    if (wc === 3 || wc === 4) hordeStartle(m, wc === 3 ? 2.0 : 2.5);
    doFlinch(c, { headshot: zone === 'head', power: pow, dirX: dx, dirZ: dz, keepV2Flinch: 1 });

    /* Pick momentum-driven directional fall if lethal */
    var lethal = !!(m.dead || (typeof m.hp === 'number' && m.hp <= 0));
    if (!isGoreOff()) {
      if (zone === 'head' && (lethal || (heavy && dmg >= maxHp * .65))) {
        triggerHeadPopImpl(m, { dirX: dx, dirZ: dz });
      } else if (zone === 'armL' || zone === 'armR') {
        var ai = zone === 'armL' ? 0 : 1;
        c.limbDmg[ai] += dmg;
        if (heavy || c.limbDmg[ai] >= maxHp * .38) triggerLimbDetachImpl(m, zone, { dirX: dx, dirZ: dz });
      } else if ((zone === 'legL' || zone === 'legR') && !c.nativeCrawl && !c.dynCrawl && !lethal) {
        var li = zone === 'legL' ? 2 : 3;
        c.limbDmg[li] += dmg;
        if (heavy || (c.limbDmg[2] + c.limbDmg[3]) >= maxHp * .42) convertToCrawlerImpl(m, { dirX: dx, dirZ: dz });
        else if (zone === 'legL') c.injLegL = 1;
        else c.injLegR = 1;
      }
    }
    if (lethal && !c.fallOn) {
      var fIdx = 3; /* fall_chest_back */
      if (c.goreHead) fIdx = 0;
      else if (zone === 'head') fIdx = 1;
      else if (c.nativeCrawl || c.dynCrawl) fIdx = 11;
      else if (c.v2Look === 'brute' || (c.v2Style && c.v2Style.heavy)) fIdx = 9;
      else if (heavy && dmg >= maxHp * .75) fIdx = 10;
      else if (c.runK > .55 && c.spd > 2.2) fIdx = 2; /* full-sprint forward skid */
      else if (zone === 'armL') fIdx = 4;
      else if (zone === 'armR') fIdx = 5;
      else if (zone === 'legL' || zone === 'legR') fIdx = 13;
      else fIdx = pickPool([3, 6, 7, 8], rnd(c, 55));
      /* V3 weapon-matched falls (only when the zone did not already pick a signature fall). */
      if (!c.goreHead && !(c.nativeCrawl || c.dynCrawl) && zone !== 'head') {
        if (wc === 3) fIdx = 15;
        else if (wc === 4) fIdx = 16;
        else if (wc === 1 && (zone === 'chest')) fIdx = 14;
        else if (zone === 'armL' && wc === 2) fIdx = 17;
        else if (zone === 'armR' && wc === 2) fIdx = 18;
      }
      c.v2Fall = fIdx;
      doFall(c, { headshot: zone === 'head', dirX: dx, dirZ: dz, fallIdx: fIdx });
    }
    goreVelK = 1;
    return { zone: zone, power: pow, weaponClass: wc, goreHead: c.goreHead, goreArmL: c.goreArmL, goreArmR: c.goreArmR, dynCrawl: c.dynCrawl, injLegL: c.injLegL, injLegR: c.injLegR };
  }


  /* Cubic Hermite clips, tangents compiled once at startup. */
  function makeClip(name, times, tracks, loop) {
    var n = times.length, keys = Object.keys(tracks), idx = [], vals = [], tans = [];
    var ts = new F64(times);
    for (var q = 0; q < keys.length; q++) {
      var ch = +keys[q], v = tracks[keys[q]];
      idx.push(ch);
      for (var i = 0; i < n; i++) {
        vals.push(v[i]);
        var a = i - 1, b = i + 1, m = 0;
        var va, vb, ta, tb;
        if (loop) {
          var span = ts[n - 1] - ts[0];
          if (i === 0) { va = v[n - 2]; ta = ts[n - 2] - span; }
          else { va = v[a]; ta = ts[a]; }
          if (i === n - 1) { vb = v[1]; tb = ts[1] + span; }
          else { vb = v[b]; tb = ts[b]; }
          m = (vb - va) / (tb - ta);
        } else if (i > 0 && i < n - 1) {
          va = v[a]; vb = v[b];
          /* hold tangent at local extrema and flat segments to avoid unwanted overshoot */
          if ((v[i] - va) * (vb - v[i]) > 0) m = (vb - va) / (ts[b] - ts[a]);
        }
        tans.push(m);
      }
    }
    /* Precompute the authored Hermite curves once into contiguous samples. */
    var active=[],ci=[],cv=[];
    for(var z=0;z<idx.length;z++){
      var constant=true,first=vals[z*n];
      for(var h0=1;h0<n;h0++)if(vals[z*n+h0]!==first){constant=false;break;}
      if(constant){ci.push(idx[z]);cv.push(first);}
      else active.push(z);
    }
    var steps=128,count=active.length,data=new F64((steps+1)*count);
    var start=ts[0],span=ts[n-1]-start,ai=new Uint8Array(count);
    for(var aa=0;aa<count;aa++)ai[aa]=idx[active[aa]];
    var seg=0;
    for(var fr=0;fr<=steps;fr++){
      var tt=start+span*fr/steps;
      while(seg<n-2&&tt>ts[seg+1])seg++;
      var hh=ts[seg+1]-ts[seg],uu=(tt-ts[seg])/hh,u2=uu*uu,u3=u2*uu;
      var ca=2*u3-3*u2+1,cb=(u3-2*u2+uu)*hh,cc=-2*u3+3*u2,cd=(u3-u2)*hh;
      for(var qq=0;qq<count;qq++){
        var oo=active[qq]*n+seg;
        data[fr*count+qq]=ca*vals[oo]+cb*tans[oo]+cc*vals[oo+1]+cd*tans[oo+1];
      }
    }
    var nzc=[],nzv=[],zero=[];
    for(var zz=0;zz<ci.length;zz++){
      if(cv[zz]!==0){nzc.push(ci[zz]);nzv.push(cv[zz]);}
      else zero.push(ci[zz]);
    }
    return {name:name,idx:idx,active:ai,count:count,data:data,steps:steps,
      start:start,inv:steps/span,ci:ci,cv:new F64(cv),
      nzc:Uint8Array.from(nzc),nzv:new F64(nzv),zero:Uint8Array.from(zero),
      loop:!!loop,end:ts[n-1]};
  }
  var CV = new F64(NC), CM = new Uint8Array(NC);
  function sampleTable(cl,t,out,cleared){
    var steps=cl.steps,f=(t-cl.start)*cl.inv;
    if(!(f>0))f=0;else if(f>steps)f=steps;
    var i=f|0;if(i>=steps)i=steps-1;
    var u=f-i,count=cl.count,data=cl.data,idx=cl.active,o=i*count;
    for(var q=0;q<count;q++){
      var a=data[o+q];
      out[idx[q]]=a+(data[o+q+count]-a)*u;
    }
    var ci=cl.nzc,cv=cl.nzv;
    for(var j=0;j<ci.length;j++)out[ci[j]]=cv[j];
    if(!cleared){
      var z=cl.zero;
      for(var k=0;k<z.length;k++)out[z[k]]=0;
    }
    return out;
  }
  function sampleClip(cl,t,out){return sampleTable(cl,t,out,false);}
  function sampleClearClip(cl,t,out){return sampleTable(cl,t,out,true);}

  /* Resolve authored names only during initialization. */
  var CH = { gx: GX, gy: GY, gz: GZ, bob: BOB, fwd: FWD, hx: HX, hy: HY, hz: HZ,
    arx: ARX, ary: ARY, arz: ARZ, alx: ALX, aly: ALY, alz: ALZ, er: ER, el: EL,
    lrx: LRX, lrz: LRZ, llx: LLX, llz: LLZ, kr: KR, kl: KL };

  var CYC = [0, .125, .25, .375, .5, .625, .75, .875, 1];
  function locomotionClip(name, p) {
    var tr = {};
    for (var k in p.base) tr[CH[k]] = [];
    for (var i = 0; i < CYC.length; i++) {
      var ph = CYC[i] * TAU, s = LM.sin(ph), c = LM.cos(ph), s2 = LM.sin(ph * 2);
      for (var key in p.base) {
        var b = p.base[key], w = p.wave[key] || [0, 0, 0];
        var v = b + w[0] * s + w[1] * c + w[2] * s2;
        tr[CH[key]].push(+v.toFixed(4));
      }
    }
    for (var q in tr) tr[q][tr[q].length - 1] = tr[q][0];
    var cl = makeClip(name, CYC, tr, true);
    cl.liftR = p.liftR; cl.liftL = p.liftL; cl.stride = p.stride;
    return cl;
  }
  var WALK_CLIPS = [
    locomotionClip('walk_reacher', {
      base: { gx: .20, gz: .025, hx: -.10, hz: .13, arx: -1.38, alx: -1.30, arz: -.07, alz: .07, er: -.18, el: -.25 },
      wave: { gx: [.035, 0, .025], gy: [0, .08, 0], gz: [.055, 0, 0], hx: [.025, .035, 0], hz: [-.04, 0, 0], arx: [.08, .08, 0], alx: [.04, -.10, 0], arz: [.04, 0, 0], alz: [.03, 0, 0], er: [0, .08, 0], el: [0, -.07, 0], bob: [0, 0, .008] },
      liftR: .075, liftL: .085, stride: 1
    }),
    locomotionClip('walk_limping', {
      base: { gx: .34, gz: .10, hx: -.20, hz: -.24, arx: -.18, alx: -1.52, arz: -.16, alz: .04, er: -.30, el: -.12 },
      wave: { gx: [.07, .025, .045], gy: [0, .13, 0], gz: [.085, .025, 0], hx: [.055, 0, .025], hy: [0, -.08, 0], arx: [.06, .12, 0], alx: [-.07, .07, 0], arz: [.05, 0, .03], alz: [0, .04, 0], el: [.08, 0, .03], bob: [.012, 0, 0] },
      liftR: .025, liftL: .11, stride: .88
    }),
    locomotionClip('walk_lopsided', {
      base: { gx: .27, gy: -.10, gz: -.065, hx: -.15, hy: .12, hz: .27, arx: -1.02, alx: -.62, arz: -.27, alz: .19, er: -.65, el: -.40 },
      wave: { gx: [-.025, .04, .03], gy: [0, .11, 0], gz: [.045, -.025, 0], hx: [.04, .02, 0], hz: [.035, .03, 0], arx: [-.12, .19, 0], alx: [.16, -.12, 0], arz: [0, .07, 0], alz: [.08, 0, 0], er: [.14, 0, 0], el: [0, .12, 0] },
      liftR: .095, liftL: .06, stride: .96
    })
  ];
  var RUN_CLIPS = [
    locomotionClip('sprint_pump', {
      base: { gx: .43, hx: -.32, hz: .08, arx: -.72, alx: -.72, arz: -.13, alz: .13, er: -1.05, el: -1.0 },
      wave: { gx: [0, 0, .045], gy: [0, .17, 0], gz: [.065, 0, 0], hx: [.025, 0, -.035], arx: [0, -.62, 0], alx: [0, .62, 0], arz: [.06, 0, 0], alz: [.06, 0, 0], er: [0, -.16, 0], el: [0, .16, 0] },
      liftR: .12, liftL: .12, stride: 1.04
    }),
    locomotionClip('sprint_grabber', {
      base: { gx: .36, gy: .08, gz: -.06, hx: -.27, hz: -.17, arx: -1.62, alx: -.48, arz: -.10, alz: .22, er: -.16, el: -.85 },
      wave: { gx: [.035, 0, .035], gy: [0, .13, 0], gz: [.075, 0, 0], hx: [0, .035, -.025], arx: [.10, -.12, 0], alx: [0, .48, 0], arz: [.05, .06, 0], alz: [0, -.08, 0], er: [0, .08, 0], el: [.12, .1, 0] },
      liftR: .11, liftL: .10, stride: .98
    }),
    locomotionClip('sprint_frenzied', {
      base: { gx: .53, hx: -.43, hz: .20, arx: -1.12, alx: -1.20, arz: -.43, alz: .40, er: -.48, el: -.62 },
      wave: { gx: [.045, .02, .04], gy: [0, -.20, 0], gz: [.11, 0, .02], hx: [.04, 0, 0], hz: [-.06, .03, 0], arx: [.24, -.30, .10], alx: [-.20, .26, -.08], arz: [.13, 0, .06], alz: [0, .13, -.05], er: [.22, 0, 0], el: [0, -.20, 0] },
      liftR: .11, liftL: .13, stride: 1
    })
  ];
  var IDLE_CLIP = makeClip('idle', [0, 1, 2, 3, 4], {
    0: [.15, .19, .16, .21, .15], 1: [0, .05, 0, -.05, 0], 2: [-.025, .025, .035, -.02, -.025],
    3: [0, -.008, 0, -.012, 0], 5: [.02, -.04, .08, .01, .02], 6: [0, .16, .03, -.17, 0],
    7: [.15, .20, .12, .18, .15], 8: [-.24, -.32, -.27, -.20, -.24], 10: [-.08, -.11, -.08, -.06, -.08],
    11: [-.32, -.26, -.36, -.29, -.32], 13: [.09, .07, .12, .09, .09], 14: [-.28, -.36, -.25, -.30, -.28], 15: [-.30, -.25, -.38, -.28, -.30]
  }, true);

  function actionClip(name, times, obj, loop) {
    var tr = {};
    for (var k in obj) tr[CH[k] !== undefined ? CH[k] : +k] = obj[k];
    return makeClip(name, times, tr, loop);
  }
  var Z_WIND = .44, Z_HIT = .52, Z_END = .98, Z_CD = 1.40;
  var D_WIND = .42, D_HIT = .62, D_END = 1.05, D_CD = 1.50;

  /* Right-hand attack; mirrored at runtime for the left hand. */
  var SWIPE_CLIP = actionClip('swipe', [0, .18, .44, .52, .64, .80, .98], {
    gx:   [0, -.04, -.10, .30, .36, .18, 0],
    gy:   [0, -.25, -.43, .30, .43, .20, 0],
    gz:   [0, .05, .09, -.07, -.06, -.02, 0],
    arx:  [-1.2, -2.15, -2.72, -1.43, -.78, -1.02, -1.2],
    ary:  [0, -.20, -.32, .28, .45, .20, 0],
    arz:  [-.08, -.42, -.58, .16, .30, .10, -.08],
    er:   [-.3, -.85, -1.05, -.12, -.25, -.35, -.3],
    alx:  [-1.2, -1.35, -1.45, -1.12, -1.0, -1.1, -1.2],
    alz:  [.08, .20, .27, .12, .10, .08, .08],
    el:   [-.3, -.45, -.55, -.35, -.30, -.30, -.30],
    hx:   [0, -.08, -.13, .12, .10, .04, 0]
  }, false);
  var LUNGE_CLIP = actionClip('lunge', [0, .25, .44, .52, .68, .90], {
    gx: [0, -.06, -.10, .42, .38, 0],
    arx: [-1.1, -1.85, -2.05, -1.48, -1.02, -1.1],
    alx: [-1.1, -1.85, -2.05, -1.48, -1.02, -1.1],
    arz: [-.1, -.55, -.65, .02, .10, -.1],
    alz: [.1, .55, .65, -.02, -.10, .1],
    er: [-.3, -.65, -.7, -.1, -.3, -.3],
    el: [-.3, -.65, -.7, -.1, -.3, -.3]
  }, false);
  var RIP_CLIP = actionClip('rip', [0, .38, .62, .88, 1.02, 1.12, 1.38, 1.70], {
    gx: [.10, .28, .30, -.12, -.24, -.30, -.05, .10],
    gy: [0, -.08, -.10, .08, .12, .10, .02, 0],
    bob: [0, -.025, -.03, -.01, .005, 0, -.01, 0],
    hx: [0, -.12, -.15, -.30, -.34, -.26, -.08, 0],
    arx: [-.5, -1.65, -1.72, -1.12, -.72, -.48, -.55, -.5],
    alx: [-.5, -1.55, -1.68, -1.20, -.80, -.55, -.60, -.5],
    arz: [-.08, -.10, -.05, -.18, -.30, -.35, -.18, -.08],
    alz: [.08, .10, .05, .18, .30, .35, .18, .08],
    er: [-.3, -.12, -.10, -.85, -1.15, -1.0, -.55, -.3],
    el: [-.3, -.15, -.12, -.80, -1.10, -.95, -.55, -.3]
  }, true);
  var SPAWN_CLIP = actionClip('spawn', [0, .22, .48, .72, 1], {
    gx: [1.02, .90, .62, .30, 0],
    bob: [-.85, -.62, -.30, -.08, 0],
    hx: [.35, .15, -.25, -.18, 0],
    gz: [-.12, .10, -.05, .02, 0],
    arx: [-2.65, -2.25, -1.75, -1.30, 0],
    alx: [-2.30, -2.55, -1.55, -1.20, 0],
    er: [-.7, -.9, -.45, -.3, 0],
    el: [-.8, -.6, -.50, -.3, 0],
    kr: [1.1, .85, .45, .12, 0],
    kl: [.8, .65, .35, .10, 0]
  }, false);

  var PC = new F64(16), PC2 = new F64(2), BASE = new F64(NC), TEMP = new F64(NC), AT = new F64(NC), DOG2 = new F64(NC);

  /* Standalone fallback only; the game exports the player's own cycle. */
  function fallbackCycle(sp, phase, L, travel, betaIn, out) {
    var run = ease((sp - 1.6) / 1.8), beta = betaIn > 0 ? betaIn : .60 - .30 * run - .05 * ease((sp - 4.6) / 1.2);
    var th = LM.asin(clamp(travel / 2 / LM.max(.05, L), 0, .95));
    out[0] = beta; out[1] = run; out[2] = 1.7 + .32 * sp;
    for (var i = 0; i < 2; i++) {
      var u = frac(phase + i * .5), s = u < beta ? u / beta : (u - beta) / (1 - beta);
      if (u < beta) { out[3 + i * 2] = -th * (1 - 2 * s); out[4 + i * 2] = .06 + (.10 + .22 * run) * LM.sin(LM.PI * s); }
      else { out[3 + i * 2] = -(-th + 2 * th * ease(s)); out[4 + i * 2] = (.55 + .85 * run) * LM.sin(LM.PI * LM.pow(s, .8)); }
      var sig = LM.cos(TAU * (i * 0 + (u < beta ? .5 * s : .5 + .5 * s)));
      out[12 + i] = sig; out[7 + i] = -(.30 + .35 * run) * sig - .05 * run;
    }
    out[9] = out[12] * .07;
    out[10] = -(.035 * run - .018 * (1 - run)) * LM.cos(TAU * ((phase * 2) % 1) - TAU * beta);
    out[11] = .12 * run;
    return out;
  }
  function fallbackIK(z, down, l1, l2, out, i) {
    var d = clamp(LM.sqrt(z * z + down * down), LM.abs(l1 - l2) + .001, (l1 + l2) * .9995);
    var a = LM.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
    out[i] = -(LM.atan2(z, down) + a);
    out[i + 1] = LM.PI - LM.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
  }
  /* Upper-body signals and leg IK are precomputed from the player's shared functions.
     Tables are shared by all zombies; equal leg proportions reuse one IK table. */
  var CSP=32,CPH=128,CYTAB=null,CYSRC=null,CYTMP=new F64(16);
  var IKCACHES=[];
  function buildCycleTable(){
    CYTAB=new F64((CSP+1)*(CPH+1)*3);
    var g=W.__aniGait,fn=g&&g.sharedCycle?g.sharedCycle:null;
    for(var a=0;a<=CSP;a++){
      var sp=a*5.8/CSP;
      var beta=.60-.30*ease((sp-1.6)/1.8)-.05*ease((sp-4.6)/1.2);
      for(var b=0;b<=CPH;b++){
        var ph=b/CPH;
        if(fn)fn.call(g,sp,ph,.8,.1,beta,CYTMP);
        else fallbackCycle(sp,ph,.8,.1,beta,CYTMP);
        var o=(a*(CPH+1)+b)*3;
        CYTAB[o]=CYTMP[7];CYTAB[o+1]=CYTMP[8];CYTAB[o+2]=CYTMP[10];
      }
    }
    CYSRC=fn;
  }
  function playerCycle(sp,ph,L,D,beta,out){
    var g=W.__aniGait,fn=g&&g.sharedCycle?g.sharedCycle:null;
    if(!CYTAB||CYSRC!==fn)buildCycleTable();
    if(fn)U.sharedSamples++;
    var a=sp<=0?0:sp>=5.8?CSP:sp*(CSP/5.8);
    var ai=a|0;if(ai>=CSP)ai=CSP-1;
    var af=a-ai,b=ph*CPH,bi=b|0;
    if(bi<0)bi=0;else if(bi>=CPH)bi=CPH-1;
    var bf=b-bi,T=CYTAB;
    var o=(ai*(CPH+1)+bi)*3,o2=o+(CPH+1)*3;
    var w00=(1-af)*(1-bf),w01=(1-af)*bf,w10=af*(1-bf),w11=af*bf;
    out[7]=T[o]*w00+T[o+3]*w01+T[o2]*w10+T[o2+3]*w11;
    out[8]=T[o+1]*w00+T[o+4]*w01+T[o2+1]*w10+T[o2+4]*w11;
    out[10]=T[o+2]*w00+T[o+5]*w01+T[o2+2]*w10+T[o2+5]*w11;
    var run=ease((sp-1.6)/1.8);
    out[9]=(out[7]+.05)/(-(.30+.35*run))*.07;
    out[11]=.12*run;
    return out;
  }

  /* Inverse tangent lookup: atan(x), x in [0,1], interpolated. */
  var ATAN_N=1024,ATAN_T=new F64(ATAN_N+1);
  for(var ati=0;ati<=ATAN_N;ati++)ATAN_T[ati]=LM.atan(ati/ATAN_N);
  function fastAtan2(y,x){
    var ax=x<0?-x:x,ay=y<0?-y:y,r,v;
    if(ax>=ay){
      if(ax===0)return 0;
      v=ay/ax*ATAN_N;
      var i=v|0;r=ATAN_T[i]+(ATAN_T[i+1]-ATAN_T[i])*(v-i);
    }else{
      v=ax/ay*ATAN_N;
      var j=v|0;r=LM.PI*.5-(ATAN_T[j]+(ATAN_T[j+1]-ATAN_T[j])*(v-j));
    }
    if(x<0)r=LM.PI-r;
    return y<0?-r:r;
  }
  function fastAsin(x){
    return fastAtan2(x,LM.sqrt(LM.max(0,1-x*x)));
  }

  var IK_N=256;
  function ikTable(l1,l2){
    var g=W.__aniGait,fn=g&&g.sharedIK?g.sharedIK:null;
    for(var i=0;i<IKCACHES.length;i++){
      var k=IKCACHES[i];
      if(k.l1===l1&&k.l2===l2&&k.fn===fn)return k;
    }
    var lo=LM.abs(l1-l2)+.001,hi=(l1+l2)*.9995;
    var t=new F64((IK_N+1)*2),tmp=new F64(2);
    /* Use squared spacing toward full extension, where the knee changes fastest. */
    for(var j=0;j<=IK_N;j++){
      var v=1-j/IK_N,d=hi-(hi-lo)*v*v;
      if(fn)fn.call(g,0,d,l1,l2,tmp,0);
      else fallbackIK(0,d,l1,l2,tmp,0);
      t[j*2]=-tmp[0];t[j*2+1]=tmp[1];
    }
    var entry={l1:l1,l2:l2,fn:fn,lo:lo,hi:hi,inv:1/(hi-lo),t:t};
    if(IKCACHES.length>=32)IKCACHES.shift();
    IKCACHES.push(entry);
    return entry;
  }
  function cachedIK(c,z,down,out){
    var k=c.ik;
    if(!k)k=c.ik=ikTable(c.l1,c.l2);
    var D=LM.sqrt(z*z+down*down);
    if(D<k.lo)D=k.lo;else if(D>k.hi)D=k.hi;
    var f=(1-LM.sqrt((k.hi-D)*k.inv))*IK_N;
    var i=f|0;if(i>=IK_N)i=IK_N-1;if(i<0)i=0;
    var u=f-i,o=i*2,t=k.t;
    var a=t[o]+(t[o+2]-t[o])*u;
    out[0]=-(fastAtan2(z,down)+a);
    out[1]=t[o+1]+(t[o+3]-t[o+1])*u;
    return out;
  }
  function fallCurve(t) {
    var f = W['__ani' + FA];
    if (f && typeof f.curve === 'function') return f.curve(t);
    if (t <= 0) return 0;
    if (t < .45) { var x = t / .45; return x * x; }
    var s = t - .45; return 1 - .07 * LM.exp(-s * 9) * LM.sin(s * 22);
  }

  function isDog(m) {
    return !!m && (m.kind === 'dog' || m.kind === 'hellhound' || m.kind === 'hound' || m.isDog === true ||
      !!(m.v && m.v.dog) || !!(m.userData && (m.userData.isDog || m.userData.isCodDog)));
  }
  function recOf(m) {
    if (!m) return null;
    var g = m.g || m.group || m.root || (m.isObject3D ? m : null);
    if (!g) {
      if (m.position && m.rotation) g = m;
      else return null;
    }
    var c = WM ? WM.get(m) : m.__gzb;
    if (c && c.root === g) return c;
    seedN++;
    var seed = (LM.imul(seedN, 2654435761) ^ LM.imul((+m.seed || ((g.id || 0) + 1)) | 0, 40503)) >>> 0;
    if (typeof m.seed === 'number') seed = (m.seed | 0) >>> 0;
    c = {
      root: g, seed: seed, dog: isDog(m), ph: 0, cy: 0, tempo: 1, limp: 0, lean: 1,
      px: null, pz: 0, spd: 0, hp: null, swing: 0,
      st: '', prev: '', act: '', actT: 0, actD: 0, hand: 0, swipeN: 0,
      ripOn: 0, ripT: 0,
      flT: 0, flD: .45, flHead: 0, flDX: 0, flDZ: 0, flPow: 1, flSide: 1,
      fallOn: 0, fallT: 0, fallHead: 0, fallSide: 0, fallDir: 1,
      runK: 0, seen: 0, time: 0, moveW: 0, lod: 0, lodAcc: 0, lodDist: 0, lodFrame: seedN & 3,
      mode: '', fade: 1, fadeD: .26, spawnT: -1,
      out: new F64(NC), from: new F64(NC), feet: new F64(4 * 11),
      hurtS: new F64(2), secS: new F64(6),
      lookY: 0, lookX: 0, lastYaw: yawOf(g), accel: 0,
      rig: null, parts: null, gait: 0, beta: .6, stride: .4, cycle: 1,
      spOn: 0, spBase: 0, spSet: 0, tier: '', tierLock: '', chosenSpeed: 0, round: 1,
      cd: 0, combat: 0, combatT: 0, combatHit: 0, aim: 0, leapLeft: 0, leapV: 0,
      legsIk: false, legLen: .75, l1: .375, l2: .375, hip: .75,
      paw: new F64(4), pawLift: new F64(4), dbg: 0, dedicated: false, rampLocal: 0,
      footX: 0, footZ: 1, footYawPrev: null, footInvSize: 1, footSize: 1,
      lodDelta: new F64(NC), lodFade: 0, tickSeen: -1, dedTick: -1,
      appliedRig: 0, appliedPose: 0, ik: null,
      speedCacheRound: -1, speedCacheRamp: false, speedCacheLock: '',
      speedCacheKind: '', speedCacheRunner: false, speedCacheDog: false,
      speedCacheValid: false, speedCacheDedicated: false,
      lastAct: '', lastFall: 0, upperBase: null, legBaseR: null, legBaseL: null,
      v2Init: 0, v2Look: '', v2Style: null, v2LowW: 0, v2LowR: 0, v2LowC: 0, v2Up: 0, v2Hd: 0,
      v2Idle: 0, v2Atk: 0, v2Rip: 0, v2Vlt: 0, v2Spn: 0, v2Flinch: 0, v2Fall: 3, v2HitZone: '',
      v2Hunch: 0, v2Tilt: 0, v2ArmH: 0, v2UpR: -1, yawVel: 0, stumbleT: 0, stumbleD: 0,
      zoneWhip: new F32(12), limbDmg: new F32(4), whipActive: 0, goreDirty: 0,
      goreHead: 0, goreArmL: 0, goreArmR: 0, goreLegL: 0, goreLegR: 0,
      nativeCrawl: 0, dynCrawl: 0, crawlDropT: -1, origKind: '', origSpeed: 0,
      fyInit: 0, fyHalf: 0, fyY: 0, fyTop: 0, fyAir: 0, fyCross: 0, fyCrawl: 0,
      injLegL: 0, injLegR: 0, limpW: 0, py: null, slope: 0, slopeSm: 0,
      startleT: 0, startleD: .46, startleSide: 1, crawlBlend: 0, hordeSeen: 0,
      dogSkidT: 0, dogSkidD: .62, dogPounceOn: 0, dogBank: 0, wClass: 0
    };
    c.cy = rnd(c, 1); c.ph = c.cy * TAU;
    c.tempo = .88 + rnd(c, 2) * .24;
    c.limp = rnd(c, 3) < .5 ? 0 : 1;
    c.lean = .90 + rnd(c, 4) * .20;
    c.walkV = LM.floor(rnd(c, 5) * 3);
    c.runV = LM.floor(rnd(c, 6) * 3);
    c.mirror = rnd(c, 7) < .5 ? -1 : 1;
    c.swipeN = rnd(c, 8) < .5 ? 0 : 1;
    c.pers = rnd(c, 9);
    if (c.dog) c.legLen = .30;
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
    var p = { head: head, body: body, armR: null, armL: null, legR: null, legL: null,
      kneeR: null, kneeL: null, elbowR: null, elbowL: null };
    if (arms && arms.length >= 2) { p.armR = arms[0]; p.armL = arms[1]; }
    if (legs && legs.length >= 2) { p.legR = legs[0]; p.legL = legs[1]; }
    if (!p.armR) p.armR = m.armR || findChild(g, 'armR', 0) || findChild(g, 'arm_R', 0);
    if (!p.armL) p.armL = m.armL || findChild(g, 'armL', 0) || findChild(g, 'arm_L', 0);
    if (!p.legR) p.legR = m.legR || findChild(g, 'legR', 0) || findChild(g, 'leg_R', 0);
    if (!p.legL) p.legL = m.legL || findChild(g, 'legL', 0) || findChild(g, 'leg_L', 0);
    if (!p.head) p.head = findChild(g, 'head', 0);
    if (!p.body) p.body = findChild(g, 'body', 0) || findChild(g, 'torso', 0);
    if (!p.body) {
      var ch = g.children || [];
      for (var i = 0; i < ch.length; i++) {
        var o = ch[i];
        if (o && o.isMesh && o !== p.head && o.position && o.position.y > .85 && o.position.y < 1.4) { p.body = o; break; }
      }
    }
    if (p.body === g) p.body = null;
    p.kneeR = m.kneeR || (p.legR && p.legR.userData && p.legR.userData.kn) || null;
    p.kneeL = m.kneeL || (p.legL && p.legL.userData && p.legL.userData.kn) || null;
    p.elbowR = m.elbowR || (p.armR && p.armR.userData && p.armR.userData.el) || null;
    p.elbowL = m.elbowL || (p.armL && p.armL.userData && p.armL.userData.el) || null;
    p.upper = [];
    var ups = [p.body, p.head, p.armR, p.armL];
    for (var j = 0; j < ups.length; j++) {
      var u = ups[j];
      if (!u || !u.position) continue;
      var nested = false;
      for (var k = 0; k < ups.length; k++) if (k !== j && ups[k] && isUnder(u, ups[k])) nested = true;
      if (!nested && u.parent === g) p.upper.push(u);
    }
    if (p.legR && p.legR.position && p.legR.position.y > .2 && p.legR.position.y < 2) {
      c.legLen = p.legR.position.y; c.hip = c.legLen; c.l1 = c.l2 = c.legLen * .5;
    }
    if (p.kneeR && p.kneeL) {
      c.legsIk = true;
      var kl = LM.abs(p.kneeR.position.y);
      if (kl > .1 && kl < c.legLen) { c.l1 = kl; c.l2 = c.legLen - kl; }
    }
    c.parts = p;
    return p;
  }
  function isUnder(o, parent) {
    for (var a = o && o.parent, n = 0; a && n < 30; a = a.parent, n++) if (a === parent) return true;
    return false;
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
  function doLunge(c) {
    if (c.dog) startAct(c, 'pounce', D_END);
    else {
      var restart = c.v2Style && c.v2Style.pack2 && (c.act === 'swipe' || c.act === 'lunge');
      startAct(c, 'lunge', c.v2Style && c.v2Style.pack2 ? .98 : .90);
      if (restart && c.mode !== '') { c.from.set(c.out); c.fade = 0; c.fadeD = .18; }
    }
    U.lunges++;
  }
  function doSwipe(c, hand) {
    if (c.dog) { startAct(c, 'pounce', D_END); U.swipes++; return; }
    if (hand === 'left' || hand === 'L' || hand === 1) c.hand = 1;
    else if (hand === 'right' || hand === 'R' || hand === 0) c.hand = 0;
    else { c.swipeN++; c.hand = c.swipeN & 1; }
    var restart = c.act === 'swipe' || c.act === 'lunge';
    startAct(c, 'swipe', Z_END); U.swipes++;
    /* Restarting or switching hands mid-swipe crossfades from the pose on screen rather than snapping. */
    if (restart && c.mode !== '') { c.from.set(c.out); c.fade = 0; c.fadeD = .16; }
  }
  function doRip(c) { c.ripOn = 1; c.ripT = 0; U.rips++; }
  function doFlinch(c, o) {
    o = o || {};
    c.flT = .001; c.flD = .65;
    c.flHead = o.headshot ? 1 : 0;
    if (!o.keepV2Flinch) c.v2Flinch = c.flHead ? 0 : 3;
    c.flPow = (typeof o.power === 'number' && finite(o.power)) ? clamp(o.power, .3, 2) : 1;
    var dx = +o.dirX || 0, dz = +o.dirZ || 0;
    c.flDX = dx; c.flDZ = dz;
    c.flSide = dx !== 0 ? (dx > 0 ? 1 : -1) : (c.limp ? 1 : -1);
    c.hurtS[1] = LM.min(8.0, LM.max(0, c.hurtS[1]) + 6.5 * c.flPow);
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
    if (typeof o.fallIdx === 'number') c.v2Fall = o.fallIdx | 0;
    else if (c.goreHead) c.v2Fall = 0;
    else if (c.fallHead) c.v2Fall = 1;
    else if (c.nativeCrawl || c.dynCrawl) c.v2Fall = 11;
    else if (c.v2Look === 'brute' || (c.v2Style && c.v2Style.heavy)) c.v2Fall = 9;
    else if (c.runK > .55 && c.spd > 2.2) c.v2Fall = 2;
    else c.v2Fall = pickPool([3, 6, 7, 8], rnd(c, 55));
    c.act = ''; c.combat = 0; c.spawnT = -1;
  }
  var dedicatedZombies = false;
  function dedicated() { return dedicatedZombies; }
  /* ======================= speed tiers and fair melee ======================= */
  var TIERS = ['walker', SHUF_KEY, 'runner', 'sprinter'];
  var Z_SPEED = new F64([.82, 1.38, 2.65, 3.80]);
  var DOG_TIERS = ['prowler', 'trotter', 'charger', 'dasher'];
  var D_SPEED = new F64([3.15, 3.95, 4.80, 5.55]);
  var rampOn = true, roundNow = 1;

  /* Distances are horizontal. Player is a vertical body capsule.
     Front point -> nearest point of that capsule must be within reach. */
  var PLAYER_R = .30;
  var HIT = {
    zombie:  { front: .20, reach: .82, arc: 80, vertical: .85 },
    brute:   { front: .25, reach: .98, arc: 86, vertical: 1.00 },
    crawler: { front: .20, reach: .68, arc: 76, vertical: .70 },
    dog:     { front: .62, reach: .32, arc: 76, vertical: .80 }
  };
  var COS = {};
  for (var hk in HIT) COS[hk] = LM.cos(HIT[hk].arc * LM.PI / 360);

  function hitKind(m, c) {
    if (c.dog) return 'dog';
    if (m.kind === 'brute') return 'brute';
    if (m.kind === 'crawler') return 'crawler';
    return 'zombie';
  }
  function hitSpec(m, c) { return HIT[hitKind(m, c)]; }

  function chooseSpeed(m, c, round) {
    if (typeof round !== 'number' || !finite(round) || round < 1) round = 1;
    c.round = round;
    if (m.v && m.root && m.v.root === m.root) c.dedicated = true;
    var rr = rampOn ? round : 1;
    var grow = 1 - LM.exp(-(rr - 1) / 9);
    var h = c.tierSeed === undefined ? (c.tierSeed = rnd(c, 20)) : c.tierSeed;
    var tier = 0;
    if (c.dog) {
      var a0 = .25 - .12 * grow, a1 = .55 - .12 * grow, a2 = .83 - .08 * grow;
      tier = h < a0 ? 0 : h < a1 ? 1 : h < a2 ? 2 : 3;
    } else {
      var b0 = .43 - .28 * grow, b1 = .76 - .25 * grow, b2 = .95 - .16 * grow;
      tier = h < b0 ? 0 : h < b1 ? 1 : h < b2 ? 2 : 3;
      if (m.kind === 'runner' || m.runner === true) {
        /* Keep the dedicated runner model recognizable, while varying its pace. */
        tier = h < .18 ? 1 : h < (.78 - .20 * grow) ? 2 : 3;
      } else if (c.dedicated && m.kind === 'walker') {
        tier = h < (.48 - .22 * grow) ? 0 : h < (.88 - .16 * grow) ? 1 : 2;
      }
    }
    var locked = c.tierLock;
    var names = c.dog ? DOG_TIERS : TIERS;
    if (locked) {
      var li = names.indexOf(locked);
      if (li >= 0) tier = li;
    }
    var sp = (c.dog ? D_SPEED : Z_SPEED)[tier];
    var jit = (1 + (rnd(c, 21) - .5) * .18);
    sp *= jit * (1 + .12 * grow);
    if (!locked && m.kind === 'brute') { tier = 1; sp = 1.50 * jit * (1 + .10 * grow); }
    if (!locked && m.kind === 'crawler') { tier = 0; sp = .95 * jit * (1 + .10 * grow); }
    c.tier = names[tier];
    c.tierIndex = tier;
    c.chosenSpeed = sp;
    return sp;
  }

  function applySpeed(m, round) {
    if (!m) return 0;
    if (isOff()) { restoreSpeed(m); return m.speed; }
    var c = recOf(m); if (!c) return m.speed;
    if (!c.spOn || m.speed !== c.spSet) c.spBase = m.speed;
    var rr0=(typeof round!=='number'||!finite(round)||round<1)?1:round;
    if(m.v&&m.root&&m.v.root===m.root)c.dedicated=true;
    var runner0=m.runner===true;
    var sp;
    if(c.speedCacheValid&&c.speedCacheRound===rr0&&c.speedCacheRamp===rampOn&&
       c.speedCacheLock===c.tierLock&&c.speedCacheKind===m.kind&&
       c.speedCacheRunner===runner0&&c.speedCacheDog===c.dog&&
       c.speedCacheDedicated===c.dedicated){
      sp=c.chosenSpeed;c.round=rr0;
    }else{
      sp=chooseSpeed(m,c,round);
      c.speedCacheValid=true;c.speedCacheRound=rr0;c.speedCacheRamp=rampOn;
      c.speedCacheLock=c.tierLock;c.speedCacheKind=m.kind;
      c.speedCacheRunner=runner0;c.speedCacheDog=c.dog;
      c.speedCacheDedicated=c.dedicated;
    }
    m.speed = sp;
    c.spSet = sp; c.spOn = 1;
    return sp;
  }
  function restoreSpeed(m) {
    if (!m) return;
    var c = WM ? WM.get(m) : m.__gzb;
    if (!c) return;
    if (c.spOn && m.speed === c.spSet) m.speed = c.spBase;
    c.spOn = 0; c.combat = 0;
  }

  /* 0 = valid hit. Other values explain a miss without allocating. */
  function contactTest(m, c, p) {
    var g = c.root, pos = g.position, h = hitSpec(m, c);
    var kind = hitKind(m, c);
    var py = typeof p.y === 'number' ? p.y : pos.y;
    var dy = py - pos.y;
    if (LM.abs(dy) > h.vertical) return 2;

    var yaw = yawOf(g);
    var fx = LM.sin(yaw), fz = LM.cos(yaw);
    var dx = p.x - pos.x, dz = p.z - pos.z;
    var d = LM.sqrt(dx * dx + dz * dz);
    var front = h.front;
    if (c.dog && c.snout > 0) front = c.snout;

    /* facing test from the body centre to the player centre */
    if (d > .12) {
      var cos = (dx * fx + dz * fz) / d;
      if (cos < COS[kind]) return 3;
    }
    var ax = dx - fx * front, az = dz - fz * front;
    var pr = PLAYER_R;
    var gap = LM.max(0, LM.sqrt(ax * ax + az * az) - pr);
    if (gap > h.reach) return 1;
    return 0;
  }

  var CO = { yaw: 0, leap: 0, started: 0, result: 0, contact: 0 };
  function openCombat(m, c, yaw, d) {
    c.combat = 1; c.combatT = 0; c.combatHit = 0;
    c.aim = yaw;
    c.cd = c.dog ? D_CD : Z_CD;
    if (c.dog) {
      doSwipe(c);
      var front = c.snout > 0 ? c.snout : HIT.dog.front;
      var stop = front + PLAYER_R + .12;
      c.leapLeft = LM.max(0, LM.min(1.65, d - stop));
      c.leapV = c.leapLeft / (D_HIT - D_WIND);
    } else {
      doSwipe(c);
    }
    CO.started = 1;
    U.attacks++;
  }

  /* Return: -1 disabled, 0 free movement, 1 hold, 2 damage now,
     3 hound leap, 4 turn in place toward player. */
  function meleeStep(m, p, dt, canStart) {
    CO.started = 0; CO.leap = 0; CO.result = 0; CO.contact = 0;
    if (!m || !p) return -1;
    if (isOff()) {
      restoreSpeed(m);
      return -1;
    }
    var c = recOf(m); if (!c) return -1;
    dt = dt > 0 ? dt : 0;
    var g = c.root, pos = g.position;
    CO.yaw = yawOf(g);
    if (sonicFrozen(m, g)) return 1;
    if (m.dead || m.dying || (typeof m.hp === 'number' && m.hp <= 0) || c.fallOn) {
      c.combat = 0; return 1;
    }
    c.cd = LM.max(0, c.cd - dt);
    var dx = p.x - pos.x, dz = p.z - pos.z, d = LM.sqrt(dx * dx + dz * dz);
    var want = LM.atan2(dx, dz), yaw = yawOf(g);
    CO.yaw = yaw;
    var h = hitSpec(m, c);
    var py = typeof p.y === 'number' ? p.y : pos.y;

    if (c.combat) {
      var prev = c.combatT;
      c.combatT += dt;
      var wind = c.dog ? D_WIND : Z_WIND;
      var contact = c.dog ? D_HIT : Z_HIT;
      var end = c.dog ? D_END : Z_END;

      /* Track only during the first half of the warning; then commit to the direction. */
      if (c.combatT <= wind * .55) {
        var turn = clamp(angDiff(want - yaw), -5 * dt, 5 * dt);
        c.aim = yaw + turn;
      } else c.aim = yaw;
      CO.yaw = c.aim;

      if (c.dog && c.combatT > wind && prev < contact) {
        var a = LM.max(prev, wind), b = LM.min(c.combatT, contact);
        var move = LM.min(c.leapLeft, LM.max(0, b - a) * c.leapV);
        /* Do not leap through the player's body. */
        var front = c.snout > 0 ? c.snout : h.front;
        var available = LM.max(0, dx * LM.sin(c.aim) + dz * LM.cos(c.aim) - (front + PLAYER_R - .05));
        if (d > 0) move = LM.min(move, LM.max(available, 0));
        c.leapLeft = LM.max(0, c.leapLeft - move);
        CO.leap = move;
      }

      c.actT = LM.min(c.combatT, end);
      if (!c.combatHit && c.combatT >= contact) {
        c.combatHit = 1;
        var lx = pos.x, lz = pos.z;
        if (CO.leap > 0) {
          pos.x = lx + LM.sin(c.aim) * CO.leap;
          pos.z = lz + LM.cos(c.aim) * CO.leap;
        }
        var res = contactTest(m, c, p);
        pos.x = lx; pos.z = lz;
        CO.contact = 1;
        CO.result = res;
        if (res === 0) {
          U.attackHits++;
          return 2;
        }
        U.attackMisses++;
      }
      if (c.combatT >= end) {
        c.combat = 0;
        if (c.act === 'swipe' || c.act === 'pounce') c.act = '';
        return 0;
      }
      if (CO.leap > 0) return 3;
      /* After contact, allow a short recovery pause, then resume chasing unless already in range. */
      if (c.combatT > contact + .20) return 0;
      return 1;
    }

    if (canStart === false) return 0;
    if (c.spawnT >= 0 && c.spawnT < .55) return 0;
    var maxCenter = (c.dog && c.snout > 0 ? c.snout : h.front) + PLAYER_R + h.reach;
    var startRange = c.dog ? LM.max(maxCenter, 2.55) : maxCenter + .03;
    if (d > startRange || LM.abs(py - pos.y) > h.vertical) return 0;

    var diff = angDiff(want - yaw);
    if (d > .12 && LM.abs(diff) > .48) {
      CO.yaw = yaw + clamp(diff, -7 * dt, 7 * dt);
      return 4;
    }
    if (c.cd > 0) {
      /* Stand and face the player inside melee range; hounds keep trotting closer until near. */
      if (d <= maxCenter) {
        CO.yaw = yaw + clamp(diff, -7 * dt, 7 * dt);
        return 4;
      }
      return 0;
    }
    openCombat(m, c, yaw, d);
    CO.yaw = yaw;
    return 1;
  }
  function cancelCombat(m) {
    var c = m && (WM ? WM.get(m) : m.__gzb);
    if (c && c.combat) {
      c.combat = 0;
      if (c.act === 'swipe' || c.act === 'pounce') c.act = '';
    }
  }
  /* ======================= quadruped clips ======================= */
  /* Rotary gallop: hind left -> hind right -> front right -> front left.
     Trot: diagonal pairs. Each lead variant mirrors the lead side. */
  var TROT_OFF = new F64([0, .5, .5, 0]);       // FL, FR, BL, BR
  var GALLOP_OFF = new F64([.52, .40, 0, .12]);
  var GALLOP_MIR = new F64([.40, .52, .12, 0]);

  function dogClip(name, gallop, variant) {
    var tr = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 7: [], 12: [], 13: [], 14: [], 15: [] };
    var v = variant === 0 ? 0 : variant === 1 ? 1 : -1;
    for (var i = 0; i < CYC.length; i++) {
      var ph = TAU * CYC[i], s = LM.sin(ph), c = LM.cos(ph);
      tr[0].push(gallop ? .055 + (.105 + .015 * v) * s : .035 + .018 * LM.sin(ph * 2));
      tr[1].push((gallop ? .035 : .022) * c * (v || 1));
      tr[2].push((gallop ? .035 : .025) * s);
      tr[3].push(gallop ? .025 + .035 * LM.cos(ph - 1.1) : .006 * LM.cos(ph * 2));
      tr[4].push(0);
      tr[5].push(.30 + variant * .055 - (gallop ? .09 * s : .02 * LM.sin(ph * 2)));
      tr[7].push(.035 * v + .025 * c);
      tr[12].push(gallop ? 1.12 + .12 * s : .82 + .10 * LM.sin(ph * 2));
      tr[13].push((gallop ? .16 : .23) * c);
      tr[14].push(gallop ? -.32 : -.12 + .05 * s);
      tr[15].push(gallop ? (.12 + .02 * v) * LM.sin(ph + .65) : .025 * LM.sin(ph * 2));
    }
    for (var k in tr) tr[k][tr[k].length - 1] = tr[k][0];
    return makeClip(name, CYC, tr, true);
  }
  var DOG_TROT = [dogClip('trot_a', 0, 0), dogClip('trot_b', 0, 1), dogClip('trot_c', 0, 2)];
  var DOG_RUN = [dogClip('gallop_a', 1, 0), dogClip('gallop_b', 1, 1), dogClip('gallop_c', 1, 2)];
  var DOG_IDLE = makeClip('dog_idle', [0, .8, 1.6, 2.4, 3.2], {
    0: [.015, .035, .015, .025, .015],
    3: [-.015, -.025, -.012, -.022, -.015],
    5: [.18, .30, .20, .34, .18],
    6: [0, .15, .02, -.16, 0],
    7: [0, .08, 0, -.07, 0],
    12: [.35, .48, .35, .42, .35],
    13: [0, .28, 0, -.28, 0],
    14: [0, .10, -.05, .08, 0],
    15: [0, .015, 0, -.01, 0]
  }, true);
  var POUNCE_CLIP = makeClip('dog_pounce', [0, .20, .42, .50, .62, .72, .86, 1.05], {
    0:  [0, .10, .15, -.22, .12, .20, .08, 0],
    3:  [0, -.13, -.20, .20, .16, -.07, -.025, 0],
    4:  [0, -.06, -.10, .08, .13, .04, 0, 0],
    5:  [.28, .40, .43, -.12, .25, .40, .32, .28],
    8:  [0, -.22, -.32, -1.05, -.72, -.18, 0, 0],
    9:  [0, -.18, -.28, -.90, -.58, -.12, 0, 0],
    10: [0, .30, .48, .95, .62, .18, 0, 0],
    11: [0, .26, .43, .82, .52, .14, 0, 0],
    12: [.5, .75, .9, 1.35, 1.20, .75, .55, .5],
    14: [0, -.35, -.48, -.50, -.42, -.20, -.05, 0],
    15: [0, .10, .18, -.18, -.10, .06, .02, 0],
    16: [0, .15, .28, .48, -.08, 0, 0, 0]
  }, false);
  var DOG_SPAWN = makeClip('dog_spawn', [0, .25, .52, .76, 1], {
    0: [-.30, -.12, .16, .04, 0],
    3: [-.65, -.12, -.13, -.04, 0],
    5: [.55, .10, .38, .32, .28],
    8: [-.7, -.95, -.25, -.08, 0],
    9: [-.6, -.80, -.20, -.06, 0],
    10: [.65, .75, .15, .05, 0],
    11: [.60, .65, .12, .05, 0],
    15: [.15, -.12, .12, .04, 0]
  }, false);

  /* Normalized swing curve: 24 = forward progress, 25 = paw lift. */
  var SWING_CLIP = makeClip('paw_swing', [0, .18, .42, .68, .86, 1], {
    24: [0, .06, .38, .78, .95, 1],
    25: [0, .62, 1, .66, .22, 0]
  }, false);

  /* ======================= common animation step ======================= */
  function releaseFeet(c) {
    for (var i = 0; i < 4; i++) c.feet[i * 11] = 0;
  }

  /* Foot slots: 0 anchored, 1/2 world anchor, 3 last forward, 4 swing start,
     5 last lateral, 6 lift, 7 initialized, 8 previous phase. */
  function stepFoot(c, i, u, beta, D, liftH, active) {
    var F = c.feet, o = i * 11, g = c.root, pos = g.position;
    if (!active) {
      /* Retain the last foot offsets; the caller fades them with movement weight. */
      F[o] = 0; F[o + 7] = 0; F[o + 10] = 0;
      return;
    }
    if(c.lod>0){
      /* Distant mobs follow the base cycle without world-space foot anchors. */
      F[o]=0;F[o+5]=0;F[o+7]=0;
      if(u<beta){
        F[o+3]=D*(.5-u/beta);F[o+6]=0;F[o+10]=1;
      }else{
        sampleClip(SWING_CLIP,(u-beta)/(1-beta),SWV);
        F[o+3]=D*(SWV[24]-.5);F[o+6]=SWV[25]*liftH;F[o+10]=2;
      }
      F[o+9]=u;
      return;
    }
    var fx=c.footX,fz=c.footZ,sz=c.footSize,invSize=c.footInvSize;
    var stance = u < beta;
    var previous = F[o + 9], state = F[o + 10];
    if (F[o + 7] && state === 2) {
      /* A change in duty factor must not plant a swing foot before its cycle ends. */
      if (!(u < previous && previous - u > .5)) stance = false;
    }
     F[o + 9] = u;
    if (stance) {
      var z;
      if (!F[o]) {
        /* Account for the portion of stance already covered by this frame. */
        z = D * (.5 - u / beta);
        F[o + 1] = pos.x + fx * z * sz;
        F[o + 2] = pos.z + fz * z * sz;
        F[o] = 1;
        F[o + 5] = 0;
      }
      var rx = (F[o + 1] - pos.x) * invSize, rz = (F[o + 2] - pos.z) * invSize;
      z = rx * fx + rz * fz;
      var x = rx * fz - rz * fx;
      var lim = c.legLen * .94;
      if (LM.abs(z) > lim || LM.abs(x) > lim) {
        z = clamp(D * (.5 - u / beta), -lim, lim);
        x = 0;
        F[o + 1] = pos.x + fx * z * sz;
        F[o + 2] = pos.z + fz * z * sz;
      }
      F[o + 3] = z; F[o + 5] = x; F[o + 6] = 0;
      F[o + 10] = 1;
    } else {
      if (F[o] || !F[o + 7]) {
        F[o + 4] = F[o + 7] ? F[o + 3] : -D * .5;
        F[o + 8] = F[o + 5];
        F[o] = 0;
      }
      if (c.moved === 0 && F[o + 7] && state === 2) {
        /* Settle a raised foot gently when the body stops mid-step. */
        F[o + 6] *= .75;
      } else {
        var s = clamp((u - beta) / (1 - beta), 0, 1);
        /* Continue monotonically if the duty factor increased during the swing. */
        sampleClip(SWING_CLIP, s, SWV);
        F[o + 3] = lerp(F[o + 4], D * .5, SWV[24]);
        F[o + 5] = F[o + 8] * (1 - SWV[24]);
        F[o + 6] = SWV[25] * liftH;
      }
      F[o + 10] = 2;
    }
    F[o + 7] = 1;
  }
  var SWV = new F64(NC);

  function setMode(c, mode, dur) {
    if (c.mode === mode) return;
    if (c.mode !== '') {
      c.from.set(c.out);
      c.fade = 0;
      c.fadeD = dur || .26;
    } else c.fade = 1;
    c.mode = mode;
  }

  function spring(S, i, target, freq, damping, dt) {
    var x = S[i], v = S[i + 1];
    v += ((target - x) * freq * freq - 2 * damping * freq * v) * dt;
    x += v * dt;
    S[i] = x; S[i + 1] = v;
    return x;
  }

  function updateFlinch(c, sec) {
    if (c.flT <= 0) return 0;
    c.flT += sec;
    var h = W.__aniHurt;
    if (h && h.sharedStep) h.sharedStep(c.hurtS, 0, sec);
    else {
      var n = LM.ceil(sec / .008), dt = sec / n;
      for (var i = 0; i < n; i++) {
        c.hurtS[1] += (-676 * c.hurtS[0] - 2 * .42 * 26 * c.hurtS[1]) * dt;
        c.hurtS[0] += c.hurtS[1] * dt;
      }
    }
    if (c.flT >= c.flD) {
      c.flT = 0; c.hurtS[0] = 0; c.hurtS[1] = 0;
      return 0;
    }
    U.flinch++;
    return c.hurtS[0] * (1 - ease((c.flT - .45) / .20));
  }


  /* ======================= V2: ULTRA-FAST COMBINATORIAL HUMAN POSE ======================= */
  var V2_TMP = new F32(NC), V2_ACT = new F32(NC);
  function stepZoneWhips(c, sec) {
    var WZ = c.zoneWhip, any = 0;
    for (var i = 0; i < 12; i += 2) {
      var x = WZ[i], v = WZ[i + 1];
      if (x === 0 && v === 0) continue;
      var a = -210 * x - 20 * v;
      v += a * sec; x += v * sec;
      if (x < 1e-4 && x > -1e-4 && v < 1e-3 && v > -1e-3) { x = 0; v = 0; }
      else any = 1;
      WZ[i] = x; WZ[i + 1] = v;
    }
    c.whipActive = any;
    return any;
  }

  function sigUpper(c, st, up, hd, dst, run) {
    if (run >= .999) lutSetUp(V2_GROUPS.upper[st.upR], c.cy, dst);
    else {
      lutSetUp(up, c.cy, dst);
      if (run > .001) lutLerp(V2_GROUPS.upper[st.upR], c.cy, dst, run);
    }
    lutSetHd(hd, frac(c.time * st.hdRate + c.pers), dst);

  }

  function humanPose(m, c, p, sec, dist2) {
    if (!c.v2Init) initV2Combo(m, c);
    var B = BASE;
    var sp = c.spd, st = c.v2Style;
    var isNativeCrawl = c.nativeCrawl === 1;
    var isDynCrawl = c.dynCrawl === 1;
    var isCrawl = isNativeCrawl || isDynCrawl || m.kind === 'crawler';

    var lw = V2_GROUPS.lowerWalk[c.v2LowW];
    var lr = V2_GROUPS.lowerRun[c.v2LowR];
    var lc = V2_GROUPS.lowerCrawl[c.v2LowC];
    var up = V2_GROUPS.upper[c.v2Up];
    var hd = V2_GROUPS.head[c.v2Hd];
    var idl = V2_GROUPS.idle[c.v2Idle];

    var run = isCrawl ? 0 : ease((sp - 1.75) / 1.45);
    c.runK = run;
    var beta = .60 - .30 * ease((sp - 1.6) / 1.8) - .05 * ease((sp - 4.6) / 1.2);
    var L = c.legLen;
    var strideK = (lw.stride + (lr.stride - lw.stride) * run) * st.cadence;
    var cad = (1.28 + .38 * sp) / (strideK > .7 ? strideK : .7);
    cad /= (.94 + (c.tempo - .88) * .5);
    var D = sp * beta * 2 / cad;
    var maxD = L * (.78 + .26 * run) * strideK;
    if (D > maxD) D = maxD;
    if (isCrawl) D *= .72;
    c.beta = beta; c.stride = D;
    c.cycle = D / beta; if (c.cycle < .20) c.cycle = .20;
    if (sp > .01 && c.moved > 0) c.cy = frac(c.cy + c.moved / c.cycle);
    c.ph = c.cy * TAU;

    var moving = sp > .16;
    var ext = c.st || mobState(m);
    if (ext === 'idle' && sp < .35) moving = false;
    c.moveW = damp(c.moveW, moving ? ease((sp - .08) / .52) : 0, moving ? 11 : (st.stopRate || 9), sec);
    if (c.moveW < .002) c.moveW = 0;
    var mw = c.moveW;

    /* 1 & 2. Combinatorial flat-LUT locomotion (zero wasted channel fills!) */
    B[FALLX] = 0; B[FALLZ] = 0;
    if (mw < .999) {
      for (var zi = 0; zi < NC; zi++) B[zi] = 0;
      lutSet(idl, frac(c.time * (.24 + c.pers * .08) + c.pers), B);
    }
    if (mw > 0) {
      var dst = mw >= .999 ? B : V2_TMP;
      if (mw < .999) { for (var ti = 0; ti < NC; ti++) dst[ti] = 0; }
      var limpSide = 0;
      if (!isCrawl && (c.injLegL || c.injLegR) && V2_GROUPS.limp.length === 2) {
        limpSide = c.injLegL && !c.injLegR ? 1 : (c.injLegR && !c.injLegL ? -1 : (c.injLegL ? 1 : 0));
      }
      if (limpSide) c.limpW = damp(c.limpW, 1, 5, sec); else if (c.limpW) c.limpW = damp(c.limpW, 0, 5, sec);
      if (c.limpW < .002) c.limpW = 0;
      if (isCrawl) {
        lutSetLow(lc, c.cy, dst);
      } else if (limpSide && c.limpW > .001) {
        lutSetLow(lw, c.cy, dst);
        if (run > .001) lutLerp(lr, c.cy, dst, run);
        lutLerp(V2_GROUPS.limp[limpSide > 0 ? 0 : 1], c.cy, dst, c.limpW);
      } else if (run <= .001) {
        lutSetLow(lw, c.cy, dst);
      } else if (run >= .999) {
        lutSetLow(lr, c.cy, dst);
      } else {
        lutSetLow(lw, c.cy, dst);
        lutLerp(lr, c.cy, dst, run);
      }
      if (st.sig && !isCrawl) sigUpper(c, st, up, hd, dst, run);
      else {
      lutSetUp(up, c.cy, dst);
      lutSetHd(hd, frac(c.cy * .5 + c.pers), dst);
      if (run > .02 && !isCrawl) {
        var spP = fsin(c.ph) * run * mw;
        dst[GX] += .24 * run * mw;
        dst[HX] -= .16 * run * mw;
        dst[ARX] += spP * .36; dst[ALX] -= spP * .36;
      }
      }
      if (W.__aniRunCycle) U.sharedSamples++;
      dst[GX] += c.v2Hunch * mw;
      dst[HZ] += c.v2Tilt;
      dst[ARX] += c.v2ArmH * .5;
      dst[ALX] -= c.v2ArmH * .5;
      if (c.mirror < 0 && !st.sig && c.v2Look !== 'mechanic' && c.v2Look !== 'waitress') {
        var swp;
        swp = dst[ARX]; dst[ARX] = dst[ALX]; dst[ALX] = swp;
        swp = dst[ARY]; dst[ARY] = -dst[ALY]; dst[ALY] = -swp;
        swp = dst[ARZ]; dst[ARZ] = -dst[ALZ]; dst[ALZ] = -swp;
        swp = dst[ER]; dst[ER] = dst[EL]; dst[EL] = swp;
        dst[GY] = -dst[GY]; dst[GZ] = -dst[GZ];
      }
      if (c.goreArmL && !c.goreArmR) { dst[GZ] -= .14; dst[GY] -= .08; }
      else if (c.goreArmR && !c.goreArmL) { dst[GZ] += .14; dst[GY] += .08; }
      if (mw < .999) {
        for (var bk = 0; bk < 24; bk++) B[bk] += (dst[bk] - B[bk]) * mw;
        B[CHEST] += (dst[CHEST] - B[CHEST]) * mw;
      }
    }

    /* 3. Fast stance-phase foot tracking */
    var F = c.feet;
    var activeFeet = mw > .01 && moving && !isCrawl;
    if (activeFeet) {
      var fu0 = c.cy, p0 = fu0 < beta ? 1 : 0;
      F[0] = p0; F[3] = p0 ? (.5 - fu0 / beta) * D : ((fu0 - beta) / (1 - beta) - .5) * D;
      F[6] = p0 ? 0 : fsin(((fu0 - beta) / (1 - beta)) * LM.PI) * .12 * (1 + run * .5);
      var fu1 = fu0 >= .5 ? fu0 - .5 : fu0 + .5, p1 = fu1 < beta ? 1 : 0;
      F[11] = p1; F[14] = p1 ? (.5 - fu1 / beta) * D : ((fu1 - beta) / (1 - beta) - .5) * D;
      F[17] = p1 ? 0 : fsin(((fu1 - beta) / (1 - beta)) * LM.PI) * .12 * (1 + run * .5);
    } else if (F[0] || F[11]) {
      F[0] = 0; F[11] = 0;
    }

    /* 4. Natural Turn Anticipation & Banking */
    var g = c.root, yaw = yawOf(g);
    var dyaw = angDiff(yaw - c.lastYaw);
    c.lastYaw = yaw;
    if (dyaw !== 0 || c.yawVel !== 0) {
      c.yawVel = damp(c.yawVel, clamp(dyaw / (sec > .004 ? sec : .004), -5.5, 5.5), 10, sec);
      if (c.yawVel < 1e-4 && c.yawVel > -1e-4) c.yawVel = 0;
    }
    if (p && g && g.position && !c.fallOn) {
      var pdx = p.x - g.position.x, pdz = p.z - g.position.z;
      if (pdx * pdx + pdz * pdz > .04) {
        var wantY = clamp(angDiff(fastAtan2(pdx, pdz) - yaw), -.55, .55);
        c.lookY = damp(c.lookY, wantY, 9, sec);
      }
      var yv = c.yawVel;
      B[HY] += c.lookY * .52 + clamp(yv * .12, -.28, .28);
      B[GY] += c.lookY * .20 + clamp(yv * .07, -.16, .16);
      B[CHEST] += clamp(yv * .05, -.12, .12);
      if (!isCrawl && yv !== 0) B[GZ] += clamp(-yv * (.04 + .09 * run) * mw, -.22, .22);
    }

    /* V3. Injured-leg hip drop on the hurt side, trailing knee already in the limp gait. */
    if (!isCrawl && c.limpW > 0) {
      var lside = c.injLegL && !c.injLegR ? 1 : -1;
      var drop = LM.max(0, fsin(c.ph + (lside > 0 ? LM.PI : 0)));
      B[GZ] += lside * (.11 + .07 * drop) * c.limpW * (mw > .05 ? 1 : .6);
      B[BOB] -= .035 * drop * c.limpW;
      B[GY] += lside * .05 * c.limpW;
    }
    /* V3. Missing-arm balance: lean and twist away from the lost arm, shoulder drops on that side. */
    if (!isCrawl && (c.goreArmL !== c.goreArmR)) {
      if (c.goreArmL) { B[GZ] -= .07; B[GY] -= .05; B[ALX] *= .3; B[EL] *= .3; }
      else { B[GZ] += .07; B[GY] += .05; B[ARX] *= .3; B[ER] *= .3; }
    }
    /* V3. Uphill / downhill and stair pitch lean. */
    if (!c.fallOn && c.slope !== 0) B[GX] += clamp(c.slope * .42, -.24, .24) * (isCrawl ? .4 : 1);
    /* V3. Horde startle: brief involuntary glance/flinch toward a nearby head pop or blast. */
    if (!c.fallOn && c.startleT > 0) {
      c.startleT += sec;
      var su3 = c.startleT / c.startleD;
      if (su3 >= 1) c.startleT = 0;
      else {
        var sk = su3 < .18 ? ease(su3 / .18) : 1 - ease((su3 - .18) / .82);
        B[HY] += .48 * sk * c.startleSide;
        B[HX] -= .16 * sk;
        B[GX] -= .10 * sk;
        B[HZ] += .08 * sk * c.startleSide;
      }
    }

    /* 5. Dynamic Leg-Loss Crawler Shock-Slam Transition */
    if (isDynCrawl) {
      c.crawlBlend = c.crawlDropT >= 0 ? ease(clamp((c.crawlDropT + sec) / .50, 0, 1)) : 1;
    }
    if (isDynCrawl && c.crawlDropT >= 0 && !c.fallOn) {
      c.crawlDropT += sec;
      var du = clamp(c.crawlDropT / .58, 0, 1);
      lutLerp(V2_GROUPS.fall[12], du, B, 1 - ease(clamp((du - .72) / .28, 0, 1)));
      if (c.crawlDropT >= .58) c.crawlDropT = -1;
    }

    /* 6. Window Vault / Climb-Over (e.state === 'cross') */
    var vaulting = !c.fallOn && m.state === 'cross' && typeof m.cross === 'number';
    if (vaulting) {
      var vu = clamp(m.cross, 0, 1);
      lutLerp(V2_GROUPS.vault[c.v2Vlt], vu, B, ease(vu / .12) * (1 - ease((vu - .88) / .12)));
    }

    /* 7. 1-to-1 Synced Realistic Window Board-Ripping */
    var ripActive = !c.fallOn && !vaulting && (m.rippingBoard || c.ripOn);
    if (ripActive) {
      var ru;
      if (typeof m.ripProgress === 'number' && finite(m.ripProgress)) ru = clamp(m.ripProgress, 0, 1);
      else { var rDur = barrierRipDuration(m, c.round || 1); c.ripT = (c.ripT + sec) % rDur; ru = c.ripT / rDur; }
      if (st.sig && !isCrawl) {
        var r0 = B[BOB], r1 = B[LRX], r2 = B[LLX], r3 = B[KR], r4 = B[KL], r5 = B[FTR], r6 = B[FTL];
        var rClip = V2_GROUPS.rip[c.v2Rip];
        lutLerp(rClip, ru, B, .92);
        if (rClip !== V2_GROUPS.rip[6]) {
          B[BOB] = r0; B[LRX] = r1; B[LLX] = r2; B[KR] = r3; B[KL] = r4; B[FTR] = r5; B[FTL] = r6;
        }
      } else lutLerp(V2_GROUPS.rip[c.v2Rip], ru, B, .92);
    }

    /* 8. Melee Attack / Swipe (auto-adapts to remaining arm!) */
    if (!c.fallOn && !vaulting && c.act) {
      if (c.combat) c.actT = c.combatT;
      else c.actT += sec;
      if (c.actT >= c.actD) c.act = '';
      else {
        var au = clamp(c.actT / (c.actD > .001 ? c.actD : .001), 0, 1);
        var aw = ease(au / .15) * (1 - ease((au - .78) / .22));
        var atkIdx = c.v2Atk;
        if (isCrawl) atkIdx = 11;
        else if (c.goreArmL && !c.goreArmR) atkIdx = 9;
        else if (c.goreArmR && !c.goreArmL) atkIdx = 10;
        else if (c.act === 'lunge' && !st.sig) atkIdx = 1;
        var aClip = V2_GROUPS.attack[atkIdx];
        if (c.hand === 1 && !(st && st.fixedHand) && atkIdx !== 9 && atkIdx !== 10 && atkIdx !== 11) {
          for (var ai = 0; ai < NC; ai++) V2_ACT[ai] = B[ai];
          lutLerp(aClip, au, V2_ACT, aw);
          B[GX] = V2_ACT[GX]; B[HX] = V2_ACT[HX]; B[BOB] = V2_ACT[BOB]; B[FWD] = V2_ACT[FWD];
          B[GY] = B[GY] - (V2_ACT[GY] - B[GY]); B[GZ] = B[GZ] - (V2_ACT[GZ] - B[GZ]);
          B[ALX] = V2_ACT[ARX]; B[ALY] = -V2_ACT[ARY]; B[ALZ] = -V2_ACT[ARZ]; B[EL] = V2_ACT[ER];
          B[ARX] = V2_ACT[ALX]; B[ARY] = -V2_ACT[ALY]; B[ARZ] = -V2_ACT[ALZ]; B[ER] = V2_ACT[EL];
        } else {
          lutLerp(aClip, au, B, aw);
        }
      }
    }

    /* 9. Spawn / Rise Clip */
    if (!c.fallOn && c.spawnT >= 0) {
      c.spawnT += sec;
      var su = c.spawnT;
      if (su >= 1) c.spawnT = -1;
      else lutLerp(V2_GROUPS.spawn[c.v2Spn], su, B, 1 - ease((su - .65) / .35));
    }

    /* 10. Additive Hit Flinch + Stumble + Localized Zone-Whip Springs (skipped when idle!) */
    if (!c.fallOn) {
      if (c.flT > 0) {
        c.flT += sec;
        var fu2 = c.flT / (c.flD > .1 ? c.flD : .1);
        if (fu2 >= 1) c.flT = 0;
        else lutAdd(V2_GROUPS.flinch[c.v2Flinch | 0], fu2, B, clamp(c.flPow, .4, 1.5));
      }
      if (c.stumbleT > 0) {
        c.stumbleT += sec;
        var stu = c.stumbleT / (c.stumbleD > .2 ? c.stumbleD : .2);
        if (stu >= 1) c.stumbleT = 0;
        else lutAdd(V2_GROUPS.flinch[9], stu, B, .75);
      }
      if (c.whipActive && stepZoneWhips(c, sec)) {
        var WZ = c.zoneWhip;
        B[HX] -= WZ[0] * .45; B[GX] -= WZ[2] * .32;
        B[ALX] += WZ[4] * .48; B[ALZ] += WZ[4] * .28;
        B[ARX] += WZ[6] * .48; B[ARZ] -= WZ[6] * .28;
        B[KL]  += LM.abs(WZ[8]) * .42; B[KR] += LM.abs(WZ[10]) * .42;
      }
      if (c.hurtS[0] !== 0 || c.hurtS[1] !== 0) {
        updateFlinch(c, sec);
        B[HX] -= c.hurtS[0] * .18;
      }
    }

    /* 11. Momentum-Driven Directional Fall / Collapse */
    if (c.fallOn) {
      c.fallT += sec;
      var fau = clamp(c.fallT / .82, 0, 1);
      var fClip = V2_GROUPS.fall[c.v2Fall | 0] || V2_GROUPS.fall[3];
      lutSet(fClip, fau, B);
      if (c.fallSide < 0) { B[FALLZ] = -B[FALLZ]; B[GY] = -B[GY]; B[GZ] = -B[GZ]; }
      releaseFeet(c);
    }

    /* 12. Smooth crossfade between modes (zero-copy when already settled!) */
    var label = c.fallOn ? 'collapse' : vaulting ? 'vault' : ripActive ? 'rip' : (c.act || (mw < .04 ? 'idle' : (run > .55 ? 'sprint' : SHUF_KEY)));
    if (c.mode !== label) setMode(c, label, label === 'collapse' ? .28 : (c.act || vaulting ? .26 : .26));
    crossFade(c, sec);
    return label;
  }

  function mirrorUpper(B) {
    var t;
    t = B[ARX]; B[ARX] = B[ALX]; B[ALX] = t;
    t = B[ARY]; B[ARY] = -B[ALY]; B[ALY] = -t;
    t = B[ARZ]; B[ARZ] = -B[ALZ]; B[ALZ] = -t;
    t = B[ER]; B[ER] = B[EL]; B[EL] = t;
    B[GZ] = -B[GZ]; B[GY] = -B[GY]; B[HZ] = -B[HZ]; B[HY] = -B[HY];
  }

  function crossFade(c, sec) {
    var O = c.out;
    if (c.fade < 1) {
      c.fade = LM.min(1, c.fade + sec / c.fadeD);
      var k = ease(c.fade);
      for (var i = 0; i < NC; i++) O[i] = lerp(c.from[i], BASE[i], k);
      /* Preserve planted legs when a walking zombie starts/stops an upper-body action. */
      if (!c.dog && !c.fallOn && c.moveW > .98) {
        O[LRX] = BASE[LRX]; O[LLX] = BASE[LLX]; O[LRZ] = BASE[LRZ]; O[LLZ] = BASE[LLZ];
        O[KR] = BASE[KR]; O[KL] = BASE[KL]; O[FTR] = BASE[FTR]; O[FTL] = BASE[FTL];
        O[BOB] = BASE[BOB];
      }
    } else O.set(BASE);
  }
  function dogPose(m, c, p, sec) {
    var B = BASE; B.fill(0);
    var sp = c.spd;
    /* Prowlers trot at lower speed; faster hounds blend into a rotary gallop. */
    var gal = ease((sp - 2.7) / 2.0);
    c.gait = damp(c.gait, gal, 8, sec);
    gal = c.gait;
    var L = LM.max(.12, c.legLen);
    var beta = lerp(.52, .29 + .025 * c.pers, gal);
    var sweep = L * lerp(.95, 1.48, gal) * (.94 + .12 * c.pers);
    /* Shorten the stride at very low speed. */

    var D = sweep * lerp(.45, 1, ease(sp / 1.5));
    c.beta = beta; c.stride = D;
    c.cycle = D / beta;
    if (c.moved > 0 && sp > .01) c.cy = frac(c.cy + c.moved / c.cycle);
    c.ph = c.cy * TAU;

    var moving = sp > .16;
    c.moveW = damp(c.moveW, moving ? ease((sp - .08) / .65) : 0, moving ? 12 : 10, sec);
    if (c.moveW < .002) c.moveW = 0;
    var mw = c.moveW, v = c.walkV;
    var idle = TEMP; idle.fill(0);
    if (mw < .999) sampleClearClip(DOG_IDLE, (c.time + c.pers * 3.2) % 3.2, idle);
    AT.fill(0); DOG2.fill(0);
    sampleClip(DOG_TROT[v], c.cy, AT);
    sampleClip(DOG_RUN[c.runV], c.cy, DOG2);
    for (var k = 0; k < NC; k++) B[k] = lerp(idle[k], lerp(AT[k], DOG2[k], gal), mw);

    /* Tail rests upright in the hound model; negative pitch carries it backward. */
    B[TAILX] = -B[TAILX];

    if (c.teleport) releaseFeet(c);
    var goff = c.mirror > 0 ? GALLOP_OFF : GALLOP_MIR;
    var active = moving && mw > .01;
    for (var i = 0; i < 4; i++) {
      var a = TROT_OFF[i], b = goff[i];
      var delta = b - a;
      if (delta > .5) delta -= 1; else if (delta < -.5) delta += 1;
      var off = a + delta * gal;
      var u = frac(c.cy - off);
      stepFoot(c, i, u, beta, D, L * lerp(.16, .30, gal), active);
      var o = i * 11, F = c.feet;
      var z = F[o + 3] * mw;
      var lift = F[o + 6] * mw;
      /* A single-segment paw follows the horizontal planted target. */
      B[DFL + i] = mw > .001 ? -fastAsin(clamp(z / L, -.95, .95)) - (i < 2 ? 1 : -1) * lift / L * .30 : 0;
      c.paw[i] = z; c.pawLift[i] = lift;
    }
    B[BOB] += 0;

    /* V3 dogs: low prowling stalk at slow speed, nose down and body lowered. */
    var prowl = mw * (1 - ease(sp / 1.9)) * (1 - gal);
    if (prowl > .001) {
      B[GX] += .20 * prowl;
      B[BOB] -= .055 * prowl;
      B[HX] += .22 * prowl;
      B[FLEX] += .06 * prowl;
    }
    /* V3 dogs: banking into turns, stronger at gallop. */
    var dyawD = angDiff(yawOf(c.root) - c.lastYaw);
    c.yawVel = damp(c.yawVel, clamp(dyawD / (sec > .004 ? sec : .004), -6, 6), 9, sec);
    if (c.yawVel < 1e-4 && c.yawVel > -1e-4) c.yawVel = 0;
    c.dogBank = damp(c.dogBank, clamp(-c.yawVel * (.035 + .045 * gal) * mw, -.30, .30), 8, sec);
    B[GZ] += c.dogBank;
    /* V3 dogs: head leads toward the player. */
    if (p && !c.fallOn) {
      var hdx = p.x - c.root.position.x, hdz = p.z - c.root.position.z;
      if (hdx * hdx + hdz * hdz > .04) {
        var hwant = clamp(angDiff(fastAtan2(hdx, hdz) - yawOf(c.root)), -.8, .8);
        c.lookX = damp(c.lookX, hwant, 6, sec);
      }
    }

    setMode(c, c.fallOn ? 'collapse' : 'locomotion', .22);
    if (c.fallOn) {
      c.fallT += sec;
      var fw = fallCurve(c.fallT * .85), fc = clamp(fw, 0, 1);
      B[FALLZ] = 1.46 * c.fallSide * fw;
      B[FALLX] = .10 * fw;
      B[BOB] = .16 * fc - .08 * LM.sin(LM.PI * clamp(c.fallT / .4, 0, 1));
      B[GX] = .08 * (1 - fc);
      B[HX] = .48 * fc;
      B[HZ] = .25 * c.fallSide * fc;
      for (var j = 0; j < 4; j++) B[DFL + j] = (j < 2 ? -.35 : .40) * fc + (j % 2 ? .12 : -.08) * fc;
      B[TAILX] = -.35;
      B[EARS] = -.4 * fc;
      B[FLEX] = .05 * fc;
      releaseFeet(c);
    } else {
      if (c.act) {
        if (c.combat) c.actT = c.combatT;
        else c.actT += sec;
        if (c.actT >= c.actD) c.act = '';
        else {
          AT.fill(0);
          sampleClip(POUNCE_CLIP, c.actT, AT);
          var w = ease(c.actT / .14) * (1 - ease((c.actT - .78) / .27));
          /* Use additive posture for the body, and override legs during the leap itself. */
          B[GX] += AT[GX] * w;
          B[BOB] += AT[BOB] * w;
          B[FWD] += AT[FWD] * w;
          B[HX] = lerp(B[HX], AT[HX], w);
          B[TAILX] = lerp(B[TAILX], -AT[TAILX], w * .7);
          B[EARS] = lerp(B[EARS], AT[EARS], w);
          B[FLEX] += AT[FLEX] * w;
          B[JAW] = AT[JAW] * w;
          var air = ease((c.actT - .22) / .20) * (1 - ease((c.actT - .66) / .22));
          for (var q = 0; q < 4; q++) B[DFL + q] = lerp(B[DFL + q], AT[DFL + q], air);
          AT_DOG_AIR(c, air);
        }
      }
      /* V3 dogs: a pounce that misses ends in a skid and recovery crouch. */
      if (c.act === 'pounce') c.dogPounceOn = 1;
      else if (c.dogPounceOn) {
        c.dogPounceOn = 0;
        var mdx = p ? p.x - c.root.position.x : 0, mdz = p ? p.z - c.root.position.z : 0;
        if (!c.combatHit && mdx * mdx + mdz * mdz > 1.7 * 1.7) { c.dogSkidT = .0001; U.dogSkids = (U.dogSkids || 0) + 1; }
      }
      if (c.dogSkidT > 0) {
        c.dogSkidT += sec;
        var kd = c.dogSkidT / c.dogSkidD;
        if (kd >= 1) c.dogSkidT = 0;
        else {
          var sk1 = kd < .30 ? ease(kd / .30) : 1 - ease((kd - .30) / .70);
          B[GX] += .34 * sk1;          /* chest drops, rear rises as the paws brake */
          B[BOB] -= .07 * sk1;
          B[FWD] += .16 * sk1;
          B[HX] -= .22 * sk1;
          B[DFL] += .30 * sk1; B[DFL + 1] += .30 * sk1;
          B[DFL + 2] -= .26 * sk1; B[DFL + 3] -= .26 * sk1;
          B[FLEX] += .10 * sk1;
        }
      }
      if (c.spawnT >= 0) {
        c.spawnT += sec;
        var s = c.spawnT / .85;
        if (s >= 1) c.spawnT = -1;
        else {
          AT.fill(0); sampleClearClip(DOG_SPAWN, s, AT);
          var sw = 1 - ease((s - .7) / .3);
          B[GX] += AT[GX]; B[BOB] += AT[BOB]; B[FLEX] += AT[FLEX];
          B[HX] = lerp(B[HX], AT[HX], sw);
          for (var n = 0; n < 4; n++) B[DFL + n] = lerp(B[DFL + n], AT[DFL + n], sw);
        }
      }
    }
    crossFade(c, sec);
    var O = c.out;
    if (!c.fallOn) {
      var fl = updateFlinch(c, sec);
      if (fl !== 0) {
        O[GZ] += fl * 1.35 * c.flSide;
        O[GX] -= fl * .65;
        O[GY] += fl * .70 * c.flSide;
        O[HX] -= fl * (c.flHead ? 2.6 : 1.25);
        O[HY] += fl * .85 * c.flSide;
        O[EARS] -= fl * 1.5;
        O[FLEX] += fl * .7;
      }
      var g = c.root, pos = g.position, dx = p.x - pos.x, dz = p.z - pos.z;
      var look = 0;
      if (dx * dx + dz * dz > .04) {
        var la = angDiff(fastAtan2(dx, dz) - yawOf(g));
        if (LM.abs(la) < 1.7) look = clamp(la, -.7, .7);
      }
      c.lookY = damp(c.lookY, look, 7, sec);
      O[HY] += c.lookY * .65;

      if (c.lod === 0) {
        var S = c.secS;
        var turn = angDiff(yawOf(g) - c.lastYaw) / LM.max(.001, sec);
        O[TAILY] += spring(S, 0, clamp(-turn * .09, -.55, .55) + .08 * LM.sin(c.time * 3.1 + c.pers * 6), 12, .38, sec);
        O[TAILX] += spring(S, 2, clamp(c.accel * .035 - O[BOB] * .8, -.25, .25), 14, .42, sec);
        O[EARS] += spring(S, 4, clamp(-c.accel * .04 - O[GX] * .5, -.3, .3), 18, .40, sec);
        O[HX] -= O[FLEX] * .35;
      }
      c.lastYaw = yawOf(g);
    }
    return c.fallOn ? 'collapse' : c.act ? 'pounce' : mw < .25 ? 'idle' : gal > .5 ? 'sprint' : 'trot';
  }
  function AT_DOG_AIR(c, air) {
    /* During a pounce the grounded paw anchors are released after landing starts. */
    if (air > .98) releaseFeet(c);
  }
  /* ======================= cached skeletal retargeting ======================= */
  var QA = new F64(4), QB = new F64(4), QC = new F64(4), QD = new F64(4), VE = new F64(3);
  function qm(o, a, b) {
    var ax=a[0], ay=a[1], az=a[2], aw=a[3], bx=b[0], by=b[1], bz=b[2], bw=b[3];
    o[0] = aw*bx + ax*bw + ay*bz - az*by;
    o[1] = aw*by - ax*bz + ay*bw + az*bx;
    o[2] = aw*bz + ax*by - ay*bx + az*bw;
    o[3] = aw*bw - ax*bx - ay*by - az*bz;
  }
  function qe(o, x, y, z) {
    if(y===0&&z===0){o[0]=LM.sin(x*.5);o[1]=0;o[2]=0;o[3]=LM.cos(x*.5);return;}
    var cx=x===0?1:LM.cos(x*.5), sx=x===0?0:LM.sin(x*.5);
    var cy=y===0?1:LM.cos(y*.5), sy=y===0?0:LM.sin(y*.5);
    var cz=z===0?1:LM.cos(z*.5), sz=z===0?0:LM.sin(z*.5);
    var qx=sx*cy, qy=cx*sy, qz=-sx*sy, qw=cx*cy;
    o[0]=qx*cz + qy*sz;
    o[1]=qy*cz - qx*sz;
    o[2]=qw*sz + qz*cz;
    o[3]=qw*cz - qz*sz;
  }
  function qv(o, q, qi, x, y, z, inv) {
    var s=inv ? -1 : 1;
    var a=q[qi]*s, b=q[qi+1]*s, c=q[qi+2]*s, w=q[qi+3];
    var tx=2*(b*z-c*y), ty=2*(c*x-a*z), tz=2*(a*y-b*x);
    o[0]=x+w*tx+(b*tz-c*ty);
    o[1]=y+w*ty+(c*tx-a*tz);
    o[2]=z+w*tz+(a*ty-b*tx);
  }

  function localQ(o, out, restMap) {
    var r=restMap ? restMap.get(o) : null;
    var q=r || o.quaternion;
    if(q){out[0]=q.x;out[1]=q.y;out[2]=q.z;out[3]=q.w;}
    else {var e=o.rotation || {x:0,y:0,z:0};qe(out,e.x||0,e.y||0,e.z||0);}
    return out;
  }
  /* Quaternion retargeting is linear in the pose quaternion.
     Compile inv(parent) * pose * parent * base once per bone. */
  function retargetBasis(pq,base){
    var out=new F64(16),pb=new F64(4),inv=new F64(4),axis=new F64(4),tmp=new F64(4),res=new F64(4);
    qm(pb,pq,base);
    inv[0]=-pq[0];inv[1]=-pq[1];inv[2]=-pq[2];inv[3]=pq[3];
    for(var i=0;i<4;i++){
      axis.fill(0);axis[i]=1;
      qm(tmp,axis,pb);qm(res,inv,tmp);
      for(var k=0;k<4;k++)out[i*4+k]=res[k];
    }
    return out;
  }
  function rel(root, obj, restMap) {
    var chain=[];
    for(var o=obj;o && o!==root;o=o.parent)chain.push(o);
    var p=new F64([0,0,0]), q=new F64([0,0,0,1]), s=1;
    var lq=new F64(4);
    for(var i=chain.length-1;i>=0;i--){
      var n=chain[i], pp=n.position||{x:0,y:0,z:0};
      qv(VE,q,0,pp.x*s,pp.y*s,pp.z*s,false);
      p[0]+=VE[0];p[1]+=VE[1];p[2]+=VE[2];
      localQ(n,lq,restMap);qm(q,q,lq);
      n=n;
      var ns=chain[i][SZ]; if(ns && ns.x) s*=ns.x;
    }
    return {p:p,q:q,s:s};
  }

  function boneRec(root, b, restMap, child) {
    if(!b)return null;
    var parent=b.parent && b.parent!==root ? rel(root,b.parent,restMap) : {p:new F64(3),q:new F64([0,0,0,1]),s:1};
    var self=rel(root,b,restMap);
    var rest=localQ(b,new F64(4),restMap);
    var base=new F64(rest);
    if(child){
      var cp=rel(root,child,restMap).p;
      var x=cp[0]-self.p[0], y=cp[1]-self.p[1], z=cp[2]-self.p[2];
      var len=LM.sqrt(x*x+y*y+z*z);
      if(len>1e-8){
        x/=len;y/=len;z/=len;
        var al=new F64(4);
        if(1-y<1e-6){al[0]=1;al[1]=0;al[2]=0;al[3]=0;}
        else {al[0]=z;al[1]=0;al[2]=-x;al[3]=1-y;}
        var nn=LM.sqrt(al[0]*al[0]+al[1]*al[1]+al[2]*al[2]+al[3]*al[3]);
        for(var k=0;k<4;k++)al[k]/=nn;
        /* convert alignment to parent space */
        var inv=new F64([-parent.q[0],-parent.q[1],-parent.q[2],parent.q[3]]);
        qm(base,inv,al);qm(base,base,parent.q);qm(base,base,rest);
      }
    }
    return {b:b,base:base,rest:rest,pq:new F64(parent.q),ps:parent.s||1,
      basis:retargetBasis(parent.q,base),restBasis:null,lazy:null,noLazy:false,
      rp:new F64([self.p[0],self.p[1],self.p[2]]),
      lp:new F64([b.position.x,b.position.y,b.position.z]),
      ls:new F64([b[SZ]?b[SZ].x:1,b[SZ]?b[SZ].y:1,b[SZ]?b[SZ].z:1]),
      directQ:0};
  }

  /* One-time sole calibration from the bound model. The corrected pelvis track is stored in the LUTs. */
  function sigBasisQ(r, x, y, z) {
    var cx = LM.cos(x * .5), sx = LM.sin(x * .5), cy = LM.cos(y * .5), sy = LM.sin(y * .5), cz = LM.cos(z * .5), sz = LM.sin(z * .5);
    var qx = sx * cy, qy = cx * sy, qz = -sx * sy, qw = cx * cy;
    var ax = qx * cz + qy * sz, ay = qy * cz - qx * sz, az = qw * sz + qz * cz, aw = qw * cz - qz * sz;
    var M = r.basis, o = new F64(4);
    for (var i = 0; i < 4; i++) o[i] = M[i] * ax + M[4 + i] * ay + M[8 + i] * az + M[12 + i] * aw;
    return o;
  }
  function sigChild(parent, r, x, y, z) {
    var p = r.lp, s = parent[7], o = new F64(8), q = sigBasisQ(r, x, y, z), a = new F64([parent[3], parent[4], parent[5], parent[6]]), b = new F64(4);
    qv(VE, parent, 3, p[0] * s, p[1] * s, p[2] * s, false);
    o[0] = parent[0] + VE[0]; o[1] = parent[1] + VE[1]; o[2] = parent[2] + VE[2];
    qm(b, a, q);
    o[3] = b[0]; o[4] = b[1]; o[5] = b[2]; o[6] = b[3];
    o[7] = s * (r.ls ? r.ls[1] : 1);
    return o;
  }
  function sigFoot(R, O, side) {
    var P = R.pelvis, s = P.ps, base = new F64(8);
    qv(VE, P.pq, 0, P.lp[0] * s, P.lp[1] * s, P.lp[2] * s, false);
    base[0] = P.rp[0] - VE[0]; base[1] = P.rp[1] - VE[1]; base[2] = P.rp[2] - VE[2];
    base[3] = P.pq[0]; base[4] = P.pq[1]; base[5] = P.pq[2]; base[6] = P.pq[3]; base[7] = s;
    var pel = sigChild(base, P, 0, O[GY] * .25, -O[GZ] * .35);
    var th = sigChild(pel, side ? R.legL : R.legR, side ? O[LLX] : O[LRX], -O[GY] * .25, (side ? O[LLZ] : O[LRZ]) + O[GZ] * .35);
    var sh = sigChild(th, side ? R.shinL : R.shinR, side ? O[KL] : O[KR], 0, 0);
    return sigChild(sh, side ? R.footL : R.footR, side ? O[FTL] : O[FTR], 0, 0);
  }
  function sigMatPoint(M, x, y, z) {
    if (!M) return [x, y, z];
    var e = M.elements || M;
    return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
  }
  function sigSoles(R) {
    var pts = [[], []], bones = [R.footR.b, R.footL.b];
    function comp(a, i, k) {
      if (a.array && !a.isInterleavedBufferAttribute && !a.normalized) return a.array[i * a.itemSize + k];
      if (k === 0) return a.getX(i);
      if (k === 1) return a.getY(i);
      if (k === 2) return a.getZ(i);
      return a.getW(i);
    }
    var stack = [R.sub];
    while (stack.length) {
      var o = stack.pop(); if (!o) continue;
      var ch = o.children || [];
      for (var ci = 0; ci < ch.length; ci++) if (!ch[ci].isBone) stack.push(ch[ci]);
      if (!o.isSkinnedMesh || !o.geometry || !o.skeleton) continue;
      var at = o.geometry.attributes || {}, p = at.position, si = at.skinIndex, sw = at.skinWeight;
      if (!p || !si || !sw) continue;
      var ir = o.skeleton.bones.indexOf(bones[0]), il = o.skeleton.bones.indexOf(bones[1]);
      for (var i = 0; i < p.count; i++) {
        var wr = 0, wl = 0;
        for (var k = 0; k < 4; k++) {
          var id = comp(si, i, k);
          if (id === ir) wr += comp(sw, i, k);
          else if (id === il) wl += comp(sw, i, k);
        }
        if (wr < .75 && wl < .75) continue;
        var side = wr >= .75 ? 0 : 1;
        var q = sigMatPoint(o.bindMatrix, comp(p, i, 0), comp(p, i, 1), comp(p, i, 2));
        q = sigMatPoint(o.skeleton.boneInverses[side ? il : ir], q[0], q[1], q[2]);
        pts[side].push(q);
      }
    }
    var out = [];
    for (var sd = 0; sd < 2; sd++) {
      var F = sd ? R.footL : R.footR, list = pts[sd], keep = [];
      /* Rest orientation of the foot relative to the mob root. */
      var fq = new F64(4); qm(fq, F.pq, F.rest);
      if (!list.length) {
        /* Geometry-free rigs: use heel and toe estimates in the foot's rest frame. */
        var h = F.rp[1] / (F.ps || 1), est = [[0, -h, .16], [0, -h, -.12], [.06, -h, 0], [-.06, -h, 0]];
        for (var ei = 0; ei < est.length; ei++) { qv(VE, fq, 0, est[ei][0], est[ei][1], est[ei][2], true); list.push([VE[0], VE[1], VE[2]]); }
      }
      var world = [];
      for (var li = 0; li < list.length; li++) { qv(VE, fq, 0, list[li][0], list[li][1], list[li][2], false); world.push([VE[0], VE[1], VE[2]]); }
      var used = {};
      for (var ring = 0; ring < 3; ring++) {
        var nn = ring === 0 ? 1 : 12, tilt = ring === 0 ? 0 : (ring === 1 ? .38 : .78);
        for (var di = 0; di < nn; di++) {
          var an = di * TAU / nn, dx = LM.sin(tilt) * LM.cos(an), dy = -LM.cos(tilt), dz = LM.sin(tilt) * LM.sin(an);
          var best = 0, bv = -Infinity;
          for (var wi = 0; wi < world.length; wi++) {
            var wp = world[wi], val = wp[0] * dx + wp[1] * dy + wp[2] * dz;
            if (val > bv) { bv = val; best = wi; }
          }
          if (!used[best]) { used[best] = 1; keep.push(list[best][0], list[best][1], list[best][2]); }
        }
      }
      out.push(new F64(keep));
    }
    return out;
  }
  function sigLowest(R, O, soles) {
    var mn = Infinity;
    for (var side = 0; side < 2; side++) {
      var f = sigFoot(R, O, side), p = soles[side];
      for (var i = 0; i < p.length; i += 3) {
        qv(VE, f, 3, p[i] * f[7], p[i + 1] * f[7], p[i + 2] * f[7], false);
        var y = f[1] + VE[1];
        if (y < mn) mn = y;
      }
    }
    return mn;
  }
  function sigGround(c, st) {
    var R = null, rigs = c.rig;
    if (!rigs) return;
    for (var ri = 0; ri < rigs.length; ri++) {
      var Q0 = rigs[ri];
      if (Q0 && Q0.pelvis && Q0.legR && Q0.legL && Q0.shinR && Q0.shinL && Q0.footR && Q0.footL) { R = Q0; break; }
    }
    if (!R) return;
    st.grounded = 1;
    var soles = sigSoles(R), G = V2_GROUPS;
    function fix(cl, upper) {
      for (var s = 0; s <= LUT_N; s++) {
        if (cl.loop && s === LUT_N) {
          for (var e = 0; e < cl.k; e++) if (cl.chans[e] === BOB) cl.data[s * cl.k + e] = cl.data[e];
          continue;
        }
        var O = new F64(NC), j, at = -1;
        if (upper) for (j = 0; j < upper.k; j++) O[upper.chans[j]] = upper.data[s * upper.k + j];
        for (j = 0; j < cl.k; j++) { O[cl.chans[j]] = cl.data[s * cl.k + j]; if (cl.chans[j] === BOB) at = j; }
        if (at < 0) return;
        var low = sigLowest(R, O, soles);
        if (finite(low)) cl.data[s * cl.k + at] = -low / (R.pelvis.ps || 1);
      }
    }
    for (var wi = 0; wi < st.lowW.length; wi++) fix(G.lowerWalk[st.lowW[wi]], G.upper[st.up[0]]);
    fix(G.lowerRun[st.lowR[0]], G.upper[st.upR]);
    fix(G.idle[st.idle[0]], null);
    fix(G.attack[st.atk[0]], null);
  }
  var SIG_PARENT_SZ = new WeakMap();
  function sigRigFix(c) {
    var st = c.v2Style;
    if (!st || !st.sig || !c.rig || c.nativeCrawl) return;
    if (!st.grounded) {
      for (var j = 0; j < c.rig.length; j++) {
        var Q = c.rig[j];
        if (Q && Q.pelvis && SIG_PARENT_SZ.has(Q.pelvis)) Q.pelvis.ps = SIG_PARENT_SZ.get(Q.pelvis);
      }
      sigGround(c, st);
    }
    /* Both rendering paths now move the pelvis in proportion to the model itself. */
    for (var i = 0; i < c.rig.length; i++) {
      var R = c.rig[i];
      if (R && R.pelvis) {
        SIG_PARENT_SZ.set(R.pelvis, R.pelvis.ps);
        R.pelvis.ps = 1;
      }
    }
  }

  /* Renderer matrices use quaternions. Defer the matching Euler conversion
     until something actually reads or changes the bone's Euler angles. */
  function makeLazyEuler(b,r){
    var q=b.quaternion,e=b.rotation;
    if(!q||!e||!q.isQuaternion||!e.isEuler)return null;
    var qc=q._onChangeCallback,ec=e._onChangeCallback;
    if(typeof qc!=='function'||typeof ec!=='function')return null;
    if(qc===e.__glxLazyQ&&e.__glxLazy)return e.__glxLazy;
    if(String(qc).indexOf('setFromQuaternion')<0||String(ec).indexOf('setFromEuler')<0)return null;
    var keys=['_x','_y','_z','_order'],desc=[];
    for(var i=0;i<4;i++){
      var ds=Object.getOwnPropertyDescriptor(e,keys[i]);
      if(!ds||!ds.configurable||!('value' in ds)||!ds.writable)return null;
      desc.push(ds);
    }
    var L={dirty:false,q:q,e:e,prior:qc,callback:null,desc:desc,values:new F64(3),order:e._order};
    L.flush=function(){
      if(L.dirty){L.dirty=false;qc.call(q);}
    };
    L.callback=function(){L.dirty=true;};
    function axis(i){
      return {
        get:function(){if(L.dirty)L.flush();return L.values[i];},
        set:function(v){if(L.dirty)L.flush();L.values[i]=v;},
        enumerable:desc[i].enumerable,configurable:true
      };
    }
    for(i=0;i<3;i++)L.values[i]=desc[i].value;
    for(i=0;i<3;i++)Object.defineProperty(e,keys[i],axis(i));
    Object.defineProperty(e,'_order',{
      get:function(){return L.order;},
      set:function(v){if(L.dirty)L.flush();L.order=v;},
      enumerable:desc[3].enumerable,configurable:true
    });
    q._onChangeCallback=L.callback;
    Object.defineProperty(e,'__glxLazy',{value:L,configurable:true,writable:true});
    Object.defineProperty(e,'__glxLazyQ',{value:L.callback,configurable:true,writable:true});
    return L;
  }
  function dropLazyEuler(r){
    var L=r.lazy;if(!L)return;
    if(L.e.__glxLazy!==L){r.lazy=null;return;}
    L.flush();
    var e=L.e,keys=['_x','_y','_z','_order'];
    for(var i=0;i<4;i++){
      var ds=L.desc[i];
      ds.value=i<3?L.values[i]:L.order;
      Object.defineProperty(e,keys[i],ds);
    }
    if(L.q._onChangeCallback===L.callback)L.q._onChangeCallback=L.prior;
    delete e.__glxLazy;delete e.__glxLazyQ;
    r.lazy=null;
  }


  function poseFast3(r, x, y, z) {
    var ix = (x * .5 * TRIG_K) | 0, iy = (y * .5 * TRIG_K) | 0, iz = (z * .5 * TRIG_K) | 0;
    var cx = SIN_LUT[(ix + 512) & TRIG_MASK], sx = SIN_LUT[ix & TRIG_MASK];
    var cy = SIN_LUT[(iy + 512) & TRIG_MASK], sy = SIN_LUT[iy & TRIG_MASK];
    var cz = SIN_LUT[(iz + 512) & TRIG_MASK], sz = SIN_LUT[iz & TRIG_MASK];
    var qx = sx * cy, qy = cx * sy, qz = -sx * sy, qw = cx * cy;
    var ax = qx * cz + qy * sz, ay = qy * cz - qx * sz, az = qw * sz + qz * cz, aw = qw * cz - qz * sz;
    var M = r.basis, q = r.b.quaternion;
    q._x = M[0] * ax + M[4] * ay + M[8] * az + M[12] * aw;
    q._y = M[1] * ax + M[5] * ay + M[9] * az + M[13] * aw;
    q._z = M[2] * ax + M[6] * ay + M[10] * az + M[14] * aw;
    q._w = M[3] * ax + M[7] * ay + M[11] * az + M[15] * aw;
    r.lazy.dirty = true;
  }
  function poseFast1(r, x) {
    var ix = (x * .5 * TRIG_K) | 0;
    var ax = SIN_LUT[ix & TRIG_MASK], aw = SIN_LUT[(ix + 512) & TRIG_MASK];
    var M = r.basis, q = r.b.quaternion;
    q._x = M[0] * ax + M[12] * aw;
    q._y = M[1] * ax + M[13] * aw;
    q._z = M[2] * ax + M[14] * aw;
    q._w = M[3] * ax + M[15] * aw;
    r.lazy.dirty = true;
  }

  function poseBoneX(r,x,J){
    if(!r)return;
    var b=r.b;
    if(J && !saveMask(J,b,2))return;
    var q=b.quaternion;
    if(!q){b.rotation.x=x;b.rotation.y=0;b.rotation.z=0;return;}
    if(!J && r.directQ){
      var h=x*.5, ax=SIN_LUT[((h*TRIG_K)|0)&TRIG_MASK], aw=SIN_LUT[(((h*TRIG_K)|0)+512)&TRIG_MASK];
      var M=r.basis;
      q._x=M[0]*ax+M[12]*aw; q._y=M[1]*ax+M[13]*aw;
      q._z=M[2]*ax+M[14]*aw; q._w=M[3]*ax+M[15]*aw;
      r.lazy.dirty=true;
      return;
    }
    poseBasis(r,r.basis,x,0,0,J);
  }
  function poseBasis(r,M,x,y,z,J){
    var b=r.b;
    if(J && !saveMask(J,b,2))return;
    var q=b.quaternion;
    if(!q){b.rotation.x=x;b.rotation.y=y;b.rotation.z=z;return;}
    var ax=0,ay=0,az=0,aw=1, idx;
    if(y===0&&z===0){
      if(x!==0){idx=(x*.5*TRIG_K)|0; ax=SIN_LUT[idx&TRIG_MASK]; aw=SIN_LUT[(idx+512)&TRIG_MASK];}
    }else if(x===0&&z===0){
      idx=(y*.5*TRIG_K)|0; ay=SIN_LUT[idx&TRIG_MASK]; aw=SIN_LUT[(idx+512)&TRIG_MASK];
    }else if(x===0&&y===0){
      idx=(z*.5*TRIG_K)|0; az=SIN_LUT[idx&TRIG_MASK]; aw=SIN_LUT[(idx+512)&TRIG_MASK];
    }else{
      var ix=(x*.5*TRIG_K)|0, iy=(y*.5*TRIG_K)|0, iz=(z*.5*TRIG_K)|0;
      var cx=x===0?1:SIN_LUT[(ix+512)&TRIG_MASK], sx=x===0?0:SIN_LUT[ix&TRIG_MASK];
      var cy=y===0?1:SIN_LUT[(iy+512)&TRIG_MASK], sy=y===0?0:SIN_LUT[iy&TRIG_MASK];
      var cz=z===0?1:SIN_LUT[(iz+512)&TRIG_MASK], sz=z===0?0:SIN_LUT[iz&TRIG_MASK];
      var qx=sx*cy,qy=cx*sy,qz=-sx*sy,qw=cx*cy;
      ax=qx*cz+qy*sz;ay=qy*cz-qx*sz;
      az=qw*sz+qz*cz;aw=qw*cz-qz*sz;
    }
    var o0,o1,o2,o3;
    if(ay===0&&az===0){
      o0=M[0]*ax+M[12]*aw;o1=M[1]*ax+M[13]*aw;
      o2=M[2]*ax+M[14]*aw;o3=M[3]*ax+M[15]*aw;
    }else{
      o0=M[0]*ax+M[4]*ay+M[8]*az+M[12]*aw;
      o1=M[1]*ax+M[5]*ay+M[9]*az+M[13]*aw;
      o2=M[2]*ax+M[6]*ay+M[10]*az+M[14]*aw;
      o3=M[3]*ax+M[7]*ay+M[11]*az+M[15]*aw;
    }
    if(!J&&r.lazy===null&&!r.noLazy){
      r.lazy=makeLazyEuler(b,r);
      if(!r.lazy)r.noLazy=true;
      else r.directQ=('_x' in q)?1:0;
    }
    if(!J && r.directQ){
      q._x=o0;q._y=o1;q._z=o2;q._w=o3;r.lazy.dirty=true;
    }else if(q.set)q.set(o0,o1,o2,o3);
    else{q.x=o0;q.y=o1;q.z=o2;q.w=o3;}
  }

  function poseBone(r,x,y,z,J){
    if(r)poseBasis(r,r.basis,x,y,z,J);
  }
  function poseRestBone(r,x,y,z,J){
    if(!r)return;
    if(!r.restBasis)r.restBasis=retargetBasis(r.pq,r.rest);
    poseBasis(r,r.restBasis,x,y,z,J);
  }
  function moveBone(r,x,y,z,J){
    if(!r)return;
    var b=r.b;
    if(J && !saveMask(J,b,1))return;
    qv(VE,r.pq,0,x,y,z,true);
    var inv=1/(r.ps||1);
    b.position.x=r.lp[0]+VE[0]*inv;
    b.position.y=r.lp[1]+VE[1]*inv;
    b.position.z=r.lp[2]+VE[2]*inv;
  }
  function resetBones(list){
    if(!list)return;
    for(var i=0;i<list.length;i++){
      var r=list[i],b=r.b;
      if(r.lazy)dropLazyEuler(r);
      if(b.quaternion){b.quaternion.x=r.rest[0];b.quaternion.y=r.rest[1];b.quaternion.z=r.rest[2];b.quaternion.w=r.rest[3];}
      b.position.x=r.lp[0];b.position.y=r.lp[1];b.position.z=r.lp[2];
      if(r.ls&&b[SZ]){b[SZ].x=r.ls[0];b[SZ].y=r.ls[1];b[SZ].z=r.ls[2];}
      r.directQ=0;
    }
  }

  function walkNamed(root, fn) {
    var stack=[root];
    while(stack.length){
      var o=stack.pop();if(!o)continue;
      fn(o);
      var ch=o.children||[];
      for(var i=ch.length-1;i>=0;i--)stack.push(ch[i]);
    }
  }
  function norm(n){return String(n||'').replace(/[._:\s]/g,'').toLowerCase();}

  function buildHumanRig(m,c,sub){
    var root=c.root, v=m.v, map=new Map(), rest=new Map();
    if(v && v.bones){
      for(var key in v.bones){
        var ls=v.bones[key];
        for(var i=0;i<ls.length;i++)rest.set(ls[i].bone,ls[i].q);
      }
    }
    walkNamed(sub,function(o){
      if(o.isBone || (o.name && !o.isMesh)){
        var k=norm(o.name);
        if(!map.has(k))map.set(k,o);
      }
    });
    function get(n){return map.get(norm(n))||null;}
    if(!get('thighR') || !get('upper_armR'))return null;
    var R={sub:sub,all:[]};
    function add(name,bn,child){
      var r=boneRec(root,get(bn),rest,child?get(child):null);
      R[name]=r;if(r)R.all.push(r);
      return r;
    }
    add('pelvis','pelvis',null);
    add('spine','spine.001',null);
    add('chest','spine.002',null);
    add('neck','neck',null);
    add('head','head',null);
    add('armR','upper_arm.R','forearm.R');
    add('armL','upper_arm.L','forearm.L');
    add('foreR','forearm.R',null);
    add('foreL','forearm.L',null);
    add('clavR','clavicle.R',null);
    add('clavL','clavicle.L',null);
    add('handR','hand.R',null);
    add('handL','hand.L',null);
    add('fingR','finger.R.1.01',null);
    add('fingL','finger.L.1.01',null);
    add('legR','thigh.R','shin.R');
    add('legL','thigh.L','shin.L');
    add('shinR','shin.R',null);
    add('shinL','shin.L',null);
    add('footR','foot.R',null);
    add('footL','foot.L',null);
    R.baseSub=sub ? new F64([sub.position.x,sub.position.y,sub.position.z,sub.rotation.x,sub.rotation.y,sub.rotation.z]) : null;
    if(R.legR && R.shinR && R.footR && !c.rigMeasured){
      function dd(a,b){var x=a.rp[0]-b.rp[0],y=a.rp[1]-b.rp[1],z=a.rp[2]-b.rp[2];return LM.sqrt(x*x+y*y+z*z);}
      c.l1=dd(R.legR,R.shinR);c.l2=dd(R.shinR,R.footR);
      c.legLen=c.l1+c.l2;
      c.hip=R.legR.rp[1]-R.footR.rp[1];
      c.legsIk=true;c.rigMeasured=true;
    }
    return R;
  }
  function getHumanRigs(m,c){
    if(c.rig)return c.rig;
    var v=m.v;
    if(!v || !v.near || !v.far)return null;
    var near=buildHumanRig(m,c,v.near), far=buildHumanRig(m,c,v.far);
    c.rig=[near,far];
    if(c.v2Init&&c.v2Style&&c.v2Style.sig)sigRigFix(c);
    return c.rig;
  }

  /* Per-look tuning for the eight CAYDE painted zombies. Looks are stored on the mob root by the
     model loader (root.userData.variety); gameplay kind stays walker/runner/crawler/brute. */
  var LOOK_FR=String.fromCharCode(102,101,109,97,108,101,95,114,117,110,110,101,114);
  function lookOf(m,c){
    if(c.lookKey!==undefined && c.lookRoot===c.root)return c.lookKey;
    var sig=c.dog?'':sigDetect(m,c);
    if(sig){c.lookRoot=c.root;c.lookKey=sig;return sig;}
    var ud=c.root&&c.root.userData, v=ud&&ud.variety;
    if(typeof v!=='string'||!v){
      var vu=m.v&&m.v.root&&m.v.root.userData; v=vu&&vu.variety;
    }
    if(typeof v!=='string'||!v){
      var nm=String((c.root&&c.root.name)||'');
      v=nm.indexOf('glx-zombie-')===0?nm.substring(11):(m.kind||'walker');
    }
    c.lookRoot=c.root;c.lookKey=v;
    return v;
  }
  function tuneLook(){}

  function setBoneVisSz(r, collapsed) {
    if (!r || !r.b || !r.ls) return;
    var sc = r.b[SZ];
    var tx = collapsed ? .0001 : r.ls[0];
    var ty = collapsed ? .0001 : r.ls[1];
    var tz = collapsed ? .0001 : r.ls[2];
    if (sc.x !== tx || sc.y !== ty || sc.z !== tz) { sc.x = tx; sc.y = ty; sc.z = tz; }
  }

  function applyHumanRig(m,c,R,J){
    if(!R)return;
    var O=c.out, lod=c.lod|0;
    var nativeCrawl = c.nativeCrawl === 1 || (m.kind === 'crawler' && !c.dynCrawl);
    var dynCrawl = c.dynCrawl === 1;

    if (!J && c.goreDirty) {
      var goreOn = !isGoreOff();
      setBoneVisSz(R.head, goreOn && !!c.goreHead);
      setBoneVisSz(R.armL, goreOn && !!c.goreArmL);
      setBoneVisSz(R.armR, goreOn && !!c.goreArmR);
      if (!nativeCrawl) {
        setBoneVisSz(R.legL, goreOn && (!!c.goreLegL || dynCrawl));
        setBoneVisSz(R.legR, goreOn && (!!c.goreLegR || dynCrawl));
      }
      c.goreDirty = 0;
    }

    if(nativeCrawl){
      /* Native zombie_crawler.glb: authored 76-deg prone pose, 6 leg bones carry 0 weights — NEVER touched! */
      var mw=c.moveW;
      poseRestBone(R.armR, O[ARX]*mw + (c.act?O[ARX]*.4:0), O[ARY]*mw, O[ARZ]*mw, J);
      poseRestBone(R.armL, O[ALX]*mw + (c.act?O[ALX]*.4:0), O[ALY]*mw, O[ALZ]*mw, J);
      poseRestBone(R.foreR, O[ER], 0, 0, J);
      poseRestBone(R.foreL, O[EL], 0, 0, J);
      poseRestBone(R.spine, (O[GX]-.18)*.28, O[GY]*.45, O[GZ]*.55, J);
      if(R.chest)poseRestBone(R.chest, O[CHEST]*.45, O[GY]*.25, O[GZ]*.35, J);
      if(R.pelvis)poseRestBone(R.pelvis, O[BOB]*1.4, 0, -O[GZ]*.35, J);
      poseRestBone(R.head, O[HX]*.55, O[HY]*.65, O[HZ]*.45, J);
      if(R.neck)poseRestBone(R.neck, O[HX]*.25, O[HY]*.25, 0, J);
    }else if(dynCrawl){
      /* Dynamically converted standing zombie -> crawler. Starts from the exact standing pose and
         eases into the prone crawl pose, so the switch never pops a joint. */
      var kD = c.crawlBlend;
      if (!(kD >= 0)) kD = 0; if (kD > 1) kD = 1;
      var gyD = O[GY], gzD = O[GZ], gxD = O[GX], compD = -gxD * .55;
      var pelY = (O[BOB]) * (1 - kD) + (-0.76 + O[BOB] * .6) * kD;
      moveBone(R.pelvis, 0, pelY, O[FWD], J);
      poseBone(R.pelvis, 1.32 * kD, gyD * .25, -gzD * .35, J);
      poseBone(R.spine, gxD * .55 * (1 - kD) + (-0.18 + O[GX] * .35) * kD, gyD * .45, gzD * (.8 - .25 * kD), J);
      poseBone(R.chest, gxD * .45 * (1 - kD) + (-0.16 + O[GX] * .25) * kD, gyD * .30 + O[CHEST], gzD * (.55 - .20 * kD), J);
      poseBone(R.neck, O[HX] * .30 * (1 - kD) + (-0.35 + O[HX] * .35) * kD, O[HY] * .35, O[HZ] * (.30 - .05 * kD), J);
      poseBone(R.head, O[HX] * .70 * (1 - kD) + (-0.58 + O[HX] * .65) * kD, O[HY] * .65, O[HZ] * (.70 - .20 * kD), J);
      poseBone(R.armR, (O[ARX] + compD) * (1 - kD) + (-1.45 + O[ARX] * 1.15) * kD, O[ARY], O[ARZ] - .14 * kD, J);
      poseBone(R.armL, (O[ALX] + compD) * (1 - kD) + (-1.45 + O[ALX] * 1.15) * kD, O[ALY], O[ALZ] + .14 * kD, J);
      poseBoneX(R.foreR, O[ER] - .22 * kD, J);
      poseBoneX(R.foreL, O[EL] - .22 * kD, J);
      if (kD < .999) {
        poseBone(R.legR, O[LRX], -gyD * .25, O[LRZ] + gzD * .35, J);
        poseBone(R.legL, O[LLX], -gyD * .25, O[LLZ] + gzD * .35, J);
        poseBoneX(R.shinR, O[KR], J);
        poseBoneX(R.shinL, O[KL], J);
      }
    }else if(!J && R.fastReady){
      var gy = O[GY], gz = O[GZ], gx = O[GX], comp = -gx * .55;
      var _pb = R.pelvis.b.position, _plp = R.pelvis.lp, _pps = R.pelvis.ps;
      _pb.y = _plp[1] + O[BOB] * _pps; _pb.z = _plp[2] + O[FWD] * _pps;
      poseFast3(R.pelvis, 0, gy * .25, -gz * .35);
      poseFast3(R.spine, gx * .55, gy * .45, gz * .8);
      poseFast3(R.chest, gx * .45, gy * .30 + O[CHEST], gz * .55);
      poseFast3(R.neck, O[HX] * .30, O[HY] * .35, O[HZ] * .30);
      poseFast3(R.head, O[HX] * .70, O[HY] * .65, O[HZ] * .70);
      poseFast3(R.armR, O[ARX] + comp, O[ARY], O[ARZ]);
      poseFast3(R.armL, O[ALX] + comp, O[ALY], O[ALZ]);
      poseFast1(R.foreR, O[ER]);
      poseFast1(R.foreL, O[EL]);
      poseFast3(R.legR, O[LRX], -gy * .25, O[LRZ] + gz * .35);
      poseFast3(R.legL, O[LLX], -gy * .25, O[LLZ] + gz * .35);
      poseFast1(R.shinR, O[KR]);
      poseFast1(R.shinL, O[KL]);
      if(lod<2){ poseFast1(R.footR, O[FTR]); poseFast1(R.footL, O[FTL]); }
    }else{
      var gy = O[GY], gz = O[GZ], gx = O[GX];
      if(!J&&R.pelvis){var _pb=R.pelvis.b.position,_plp=R.pelvis.lp,_pps=R.pelvis.ps;_pb.y=_plp[1]+O[BOB]*_pps;_pb.z=_plp[2]+O[FWD]*_pps;}else moveBone(R.pelvis,0,O[BOB],O[FWD],J);
      poseBone(R.pelvis,0,gy*.25,-gz*.35,J);
      poseBone(R.spine,gx*.55,gy*.45,gz*.8,J);
      poseBone(R.chest,gx*.45,gy*.30+O[CHEST],gz*.55,J);
      poseBone(R.neck,O[HX]*.30,O[HY]*.35,O[HZ]*.30,J);
      poseBone(R.head,O[HX]*.70,O[HY]*.65,O[HZ]*.70,J);
      var comp=-gx*.55;
      poseBone(R.armR,O[ARX]+comp,O[ARY],O[ARZ],J);
      poseBone(R.armL,O[ALX]+comp,O[ALY],O[ALZ],J);
      poseBoneX(R.foreR,O[ER],J);
      poseBoneX(R.foreL,O[EL],J);
      if(!R.clawApplied && lod===0){
        /* Static 58-bone archetype clavicle shrug & claw-curl posture: applied once, zero per-frame cost! */
        var st = c.v2Style || ARCH_STYLE.walker;
        if(R.clavR)poseRestBone(R.clavR, 0, 0, -st.clav, J);
        if(R.clavL)poseRestBone(R.clavL, 0, 0,  st.clav, J);
        if(R.handR)poseRestBone(R.handR, -st.claw*.35, 0, -.08, J);
        if(R.handL)poseRestBone(R.handL, -st.claw*.35, 0,  .08, J);
        if(R.fingR)poseRestBone(R.fingR, st.claw, 0, 0, J);
        if(R.fingL)poseRestBone(R.fingL, st.claw, 0, 0, J);
        if(!J)R.clawApplied=1;
      }
      poseBone(R.legR,O[LRX],-gy*.25,O[LRZ]+gz*.35,J);
      poseBone(R.legL,O[LLX],-gy*.25,O[LLZ]+gz*.35,J);
      poseBoneX(R.shinR,O[KR],J);
      poseBoneX(R.shinL,O[KL],J);
      if(lod<2){
        poseBoneX(R.footR,O[FTR],J);
        poseBoneX(R.footL,O[FTL],J);
      }
      if(!J && R.clawApplied && R.pelvis && R.pelvis.directQ && R.spine && R.spine.directQ && R.chest && R.chest.directQ && R.neck && R.neck.directQ && R.head && R.head.directQ && R.armR && R.armR.directQ && R.armL && R.armL.directQ && R.foreR && R.foreR.directQ && R.foreL && R.foreL.directQ && R.legR && R.legR.directQ && R.legL && R.legL.directQ && R.shinR && R.shinR.directQ && R.shinL && R.shinL.directQ && R.footR && R.footR.directQ && R.footL && R.footL.directQ) R.fastReady = 1;
    }
    var sub=R.sub, bs=R.baseSub;
    if(sub && bs && sub!==c.root){
      if(!J || saveMask(J,sub,3)){
        var sr=sub.rotation,sx0=bs[3]+O[FALLX],sz0=bs[5]+O[FALLZ];
        if(J||sr.x!==sx0||sr.z!==sz0){
          if(sr.set)sr.set(sx0,sr.y,sz0);
          else{sr.x=sx0;sr.z=sz0;}
        }
        sub.position.y=bs[1]+(c.fallOn ? .10*clamp(LM.abs(O[FALLX])/1.4,0,1) : 0);
      }
    }
  }

  function dogSearch(root, names){
    var found=null;
    walkNamed(root,function(o){
      if(found)return;
      var k=norm(o.name);
      for(var i=0;i<names.length;i++)if(k===norm(names[i])){found=o;return;}
    });
    return found;
  }
  function endChild(b){
    if(!b)return null;
    var ch=b.children||[];
    for(var i=0;i<ch.length;i++)if(norm(ch[i].name).indexOf('end')>=0)return ch[i];
    for(var j=0;j<ch.length;j++)if(ch[j].isBone)return ch[j];
    return ch[0]||null;
  }
  function buildDogRig(m,c){
    if(c.dogRig)return c.dogRig;
    var root=c.root, given=c.given || {}, rest=new Map();
    var v=m.v;
    var dr=v && v.dogRest || root.userData && root.userData.dogRest;
    if(dr){for(var z=0;z<dr.length;z++)rest.set(dr[z].bone,dr[z].q);}
    function pick(key,names){return given[key] || dogSearch(root,names);}
    var all=pick('all',['All']);
    var body=pick('body',['Body','spine','spine.001']);
    var head=pick('head',['Head']);
    var tail=pick('tail',['Tail']);
    var fl=pick('frontL',['FrontLeg.L','frontL','legFL']);
    var fr=pick('frontR',['FrontLeg.R','frontR','legFR']);
    var bl=pick('backL',['BackLeg.L','backL','legBL','hindL']);
    var br=pick('backR',['BackLeg.R','backR','legBR','hindR']);
    var front=given.front, back=given.back;
    if(Array.isArray(given.legs) && given.legs.length>=4){fl=fl||given.legs[0];fr=fr||given.legs[1];bl=bl||given.legs[2];br=br||given.legs[3];}
    if(front){fr=given.frontR||front.right|| (front[0]||fr);fl=given.frontL||front.left||(front[1]||fl);}
    if(back){br=given.backR||back.right||(back[0]||br);bl=given.backL||back.left||(back[1]||bl);}
    var R={allBones:[],legs:[]};
    function add(o,child){var r=boneRec(root,o,rest,child);if(r)R.allBones.push(r);return r;}
    R.all=add(all,null);
    R.body=add(body!==all?body:null,null);
    R.spine=add(pick('spine',['Spine.002','Chest','Torso']),null);
    if(R.spine && R.body && R.spine.b===R.body.b)R.spine=null;
    R.head=add(head,null);
    R.tail=add(tail,null);
    R.tail2=add(pick('tail2',['Tail2','Tail.001']),null);
    R.jaw=add(pick('jaw',['Jaw','jaw.001','Mouth']),null);
    R.earL=add(pick('earL',['Ear.L','EarL','ear_L','Left' + 'Ear']),null);
    R.earR=add(pick('earR',['Ear.R','EarR','ear_R','Right' + 'Ear']),null);
    var ls=[fl,fr,bl,br];
    for(var i=0;i<4;i++){
      var b=ls[i], end=endChild(b);
      R.legs.push(add(b,end));
    }
    var l=R.legs[0]||R.legs[1]||R.legs[2]||R.legs[3];
    if(l){
      var eb=endChild(l.b);
      if(eb){
        var ep=rel(root,eb,rest).p;
        var dx=ep[0]-l.rp[0],dy=ep[1]-l.rp[1],dz=ep[2]-l.rp[2];
        var len=LM.sqrt(dx*dx+dy*dy+dz*dz);
        if(len>.05)c.legLen=len;
      }else if(l.rp[1]>.05)c.legLen=l.rp[1];
    }
    if(R.head){
      var he=dogSearch(R.head.b,['Head_end']) || endChild(R.head.b);
      var hp=he?rel(root,he,rest).p:R.head.rp;
      if(hp[2]>.25 && hp[2]<1.2)c.snout=hp[2];
    }
    c.dogRig=R;
    return R;
  }
  function applyDogRig(c,J){
    var R=c.dogRig;if(!R)return;
    var O=c.out;
    if(R.all){
      moveBone(R.all,0,O[BOB],O[FWD],J);
      poseBone(R.all,O[FALLX]+O[GX]*.35,O[GY]*.4,O[FALLZ]+O[GZ],J);
    }
    /* When the front goes down, the reusable hound body flexes about its rear pivot. */
    poseBone(R.body,O[GX]*.65+O[FLEX],O[GY]*.6,0,J);
    poseBone(R.spine,-O[FLEX]*.8,0,0,J);
    poseBone(R.head,O[HX]-O[GX]*.65-O[FLEX]*.65,O[HY],O[HZ],J);
    poseBone(R.jaw,O[JAW],0,0,J);
    poseBone(R.tail,O[TAILX]-O[GX]*.3,O[TAILY],0,J);
    poseBone(R.tail2,0,O[TAILY]*.5,0,J);
    poseBone(R.earL,O[EARS],0,O[GZ],J);
    poseBone(R.earR,O[EARS],0,O[GZ],J);

    var body = R.all;
    for(var i=0;i<4;i++){
      var lr=R.legs[i];if(!lr)continue;
      var comp=body ? -(O[GX]*.35) : 0;
      poseBone(lr,O[DFL+i]+comp,0,body ? -O[GZ] : 0,J);
    }
  }

  /* Survival rendering: absolute poses, all restored after the draw. */
  function setRot(J,o,x,y,z){
    if(!o||!o.rotation||!saveMask(J,o,2))return;
    if(o.rotation.set)o.rotation.set(x,y,z);
    else{o.rotation.x=x;o.rotation.y=y;o.rotation.z=z;}
  }
  function setPos(J,o,x,y,z){
    if(!o||!o.position||!saveMask(J,o,1))return;
    o.position.x=x;o.position.y=y;o.position.z=z;
  }
  function applyClassic(m,c,p){
    var O=c.out,g=c.root;
    if(Jfull())return;
    setRot(JS,g,O[FALLX],g.rotation.y,O[FALLZ]);
    if(!c.basePos){
      c.basePos=new Map();
      var list=[p.body,p.head,p.armR,p.armL,p.legR,p.legL];
      for(var j=0;j<list.length;j++)if(list[j]&&list[j].position)
        c.basePos.set(list[j],new F64([list[j].position.x,list[j].position.y,list[j].position.z]));
    }
    if(!c.upperBase){
      c.upperBase=new Array(p.upper.length);
      for(var ui=0;ui<p.upper.length;ui++)c.upperBase[ui]=c.basePos.get(p.upper[ui])||null;
      c.legBaseR=p.legR?c.basePos.get(p.legR)||null:null;
      c.legBaseL=p.legL?c.basePos.get(p.legL)||null:null;
    }
    var lean=O[GX], twist=O[GY], side=O[GZ];
    var cx=LM.cos(lean),sx=LM.sin(lean),cy=LM.cos(twist),sy=LM.sin(twist),cz=LM.cos(side),sz=LM.sin(side);
    var hip=c.hip;
    for(var i=0;i<p.upper.length;i++){
      var u=p.upper[i],b=c.upperBase[i];if(!b)continue;
      var x=b[0],y=b[1]-hip,z=b[2];
      var x1=x*cz-y*sz,y1=x*sz+y*cz;
      var y2=y1*cx-z*sx,z2=y1*sx+z*cx;
      var x3=x1*cy+z2*sy,z3=-x1*sy+z2*cy;
      setPos(JS,u,x3,y2+hip+O[BOB],z3+O[FWD]);
    }
    if(p.body)setRot(JS,p.body,lean,twist,side);
    if(p.head){
      var hh=p.head.parent!==g;
      setRot(JS,p.head,O[HX]+(hh?0:lean),O[HY]+(hh?0:twist),O[HZ]+(hh?0:side));
    }
    var arNest=p.armR&&p.armR.parent!==g, alNest=p.armL&&p.armL.parent!==g;
    setRot(JS,p.armR,O[ARX]+(arNest?0:lean*.45),O[ARY]+(arNest?0:twist),O[ARZ]);
    setRot(JS,p.armL,O[ALX]+(alNest?0:lean*.45),O[ALY]+(alNest?0:twist),O[ALZ]);
    setRot(JS,p.elbowR,O[ER],0,0);setRot(JS,p.elbowL,O[EL],0,0);
    setRot(JS,p.legR,O[LRX],0,O[LRZ]);setRot(JS,p.legL,O[LLX],0,O[LLZ]);
    setRot(JS,p.kneeR,O[KR],0,0);setRot(JS,p.kneeL,O[KL],0,0);
    for(var l=0;l<2;l++){
      var leg=l?p.legL:p.legR,lb=l?c.legBaseL:c.legBaseR;
      if(lb && leg.parent===g)setPos(JS,leg,lb[0],lb[1]+O[BOB],lb[2]);
    }
  }
  function Jfull(){return JS.n+24>JS.cap;}

  var Q = { gx:0,gy:0,gz:0,gpx:0,gpy:0,gpz:0,hx:0,hy:0,hz:0,bx:0,by:0,bz:0,
    arx:0,ary:0,arz:0,alx:0,aly:0,alz:0,lrx:0,lrz:0,llx:0,llz:0,
    er:0,el:0,kr:0,kl:0,fr:0,fl:0,fallx:0,fallz:0 };

  function copyPose(c){
    if(!c.pose)c.pose=Object.assign({},Q);
    var q=c.pose,O=c.out;
    q.gx=O[GX];q.gy=O[GY];q.gz=O[GZ];q.gpx=0;q.gpy=O[BOB];q.gpz=O[FWD];
    q.hx=O[HX];q.hy=O[HY];q.hz=O[HZ];q.bx=O[GX]+O[CHEST]*0;q.by=O[GY];q.bz=O[GZ];
    q.arx=O[ARX];q.ary=O[ARY];q.arz=O[ARZ];q.alx=O[ALX];q.aly=O[ALY];q.alz=O[ALZ];
    q.lrx=O[LRX];q.lrz=O[LRZ];q.llx=O[LLX];q.llz=O[LLZ];
    q.er=O[ER];q.el=O[EL];q.kr=O[KR];q.kl=O[KL];q.fr=O[FTR];q.fl=O[FTL];
    q.fallx=O[FALLX];q.fallz=O[FALLZ];
    /* Report the body's real pitch and tilt (spine lean + whole-body fall) so the collapse start is continuous. */
    if(c.fallOn){q.gx=O[GX]+O[FALLX];q.gz=O[GZ]+O[FALLZ];}
    return q;
  }
  /* ======================= discrete footstep and landing audio ======================= */
  var fyEnabled = typeof window !== 'undefined' && typeof CustomEvent === 'function';
  var fyStep = null, fyLand = null;
  var fy = { owner: null, x: 0, y: 0, z: 0, top: 0, air: 0, dist: 0, speed: 0, hooks: null, at: -1, half: 0 };
  function fySurface(x, y, z, ent, c) {
    try {
      if (ent && typeof ent.surface === 'string' && ent.surface) return ent.surface;
      if (c) {
        var mp = c.map;
        if (mp) {
          if (mp.floors && mp.floors.length) {
            var fl = mp.floors;
            for (var i = fl.length - 1; i >= 0; i--) {
              var f = fl[i];
              if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
              var h = f.y;
              if (f.axis) {
                var a = f.axis === 'x' ? x : z;
                var u = f.a1 !== f.a0 ? clamp((a - f.a0) / (f.a1 - f.a0), 0, 1) : 0;
                h = f.y0 + (f.y1 - f.y0) * u;
              }
              if (!(LM.abs(h - y) < .65)) continue;
              if (typeof f.surface === 'string') return f.surface;
              if (typeof f.mat === 'string') return fyMaterial(f.mat);
              if (f.escalator) return 'metal';
              return 'stone';
            }
          }
        }
        return 'stone';
      }
      var get = typeof getB === 'function' ? getB : W.getB;
      if (typeof get !== 'function') return 'stone';
      var blocks = typeof T !== 'undefined' && T ? T : W.T;
      var material = typeof matOf === 'function' ? matOf : W.matOf;
      var feet = get(LM.floor(x), LM.floor(y + .1), LM.floor(z + 0)) | 0;
      if (blocks && ((blocks.WATER != null && feet === blocks.WATER) || (blocks.WATERB != null && feet === blocks.WATERB))) return 'water';
      var id = get(LM.floor(x), LM.floor(y - .15), LM.floor(z)) | 0;
      if (!id) id = get(LM.floor(x), LM.floor(y - .6), LM.floor(z)) | 0;
      if (blocks && blocks.WATER != null && id === blocks.WATER) return 'water';
      if (blocks && ((blocks.SNOW != null && id === blocks.SNOW) || (blocks.SNOWBLOCK != null && id === blocks.SNOWBLOCK))) return 'snow';
      if (typeof material === 'function') return fyMaterial(material(id));
    } catch (_) {}
    return 'stone';
  }
  function fyMaterial(m) {
    if (m === 'dirt' || m === 'leaves' || m === 'wool' || m === 'grass') return 'grass';
    if (typeof m === 'string' && m) {
      if (m === 'wood' || m === 'planks') return 'wood';
      if (m === 'sand' || m === 'gravel') return 'sand';
      if (m === 'water' || m === 'snow' || m === 'metal' || m === 'glass') return m;
    }
    return 'stone';
  }
  function fyEmit(landing, x, y, z, speed, fall, source, ent, c) {
    try {
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        if (isOff()) return;
        if (!fyStep) {
          fyStep = new CustomEvent('glx:footstep', { detail: { surface: 'stone', speed: 0, fallBlocks: 0, source: 'player', x: 0, y: 0, z: 0 } });
          fyLand = new CustomEvent('glx:land', { detail: { surface: 'stone', speed: 0, fallBlocks: 0, source: 'player', x: 0, y: 0, z: 0 } });
        }
        var ev = landing ? fyLand : fyStep, d = ev.detail;
        d.surface = fySurface(x, y, z, ent, c);
        d.speed = finite(speed) ? speed : 0;
        d.fallBlocks = landing && finite(fall) ? LM.max(0, fall) : 0;
        d.source = source; d.x = x; d.y = y; d.z = z;
        window.dispatchEvent(ev);
      }
    } catch (_) {}
  }
  function fyContext(c) {
    if (c && !c.dedicated) return null;
    var z = W.__glxZombies;
    return z && z.context ? z.context : null;
  }
  function fyZombie(m, c, pos, down, dist2) {
    if (c.capture && !c.applyDedicated) return;
    var ctx = c.dedicated ? fyContext(c) : null;
    var audible = dist2 <= 30 * 30 && c.root.visible !== false;
    var half = c.cy >= .5 ? 1 : 0;
    var y = pos.y;
    if (!c.fyInit || c.teleport) {
      c.fyInit = 1; c.fyHalf = half; c.fyY = y; c.fyTop = y; c.fyAir = 0;
      c.fyCross = m.state === 'cross' ? 1 : 0;
      c.fyCrawl = c.crawlDropT >= .42 ? 1 : 0;
      return;
    }
    var source = c.dog ? 'dog' : 'zombie';
    var prevY = c.fyY;
    c.fyY = y;
    var crossed = half !== c.fyHalf;
    c.fyHalf = half;
    if (down || c.fallOn) { c.fyAir = 0; c.fyTop = y; return; }

    var landing = 0, fall = 0;
    var crawling = c.crawlDropT;
    if (crawling >= 0) {
      if (crawling >= .42 && !c.fyCrawl) { c.fyCrawl = 1; landing = 1; fall = LM.max(0, c.hip || 0); }
    } else c.fyCrawl = 0;

    var crossing = m.state === 'cross' ? 1 : 0;
    if (crossing && !c.fyCross) { c.fyTop = prevY; c.fyAir = 2; }
    if (c.fyAir === 2) {
      if (y > c.fyTop) c.fyTop = y;
      if (!crossing) { landing = 1; fall = LM.max(0, c.fyTop - y); c.fyAir = 0; c.fyTop = y; }
    } else {
      var air = false;
      if (typeof m.onGround === 'boolean') air = !m.onGround;
      else if (typeof m.grounded === 'boolean') air = !m.grounded;
      else if (typeof m.vy === 'number' && (m.vy > .01 || (c.fyAir && m.vy < -.01))) air = true;
      else if (y < prevY - .001 || c.fyAir) {
        var mp = ctx && ctx.map;
        if (mp && typeof mp.groundAt === 'function') air = y - mp.groundAt(pos.x, pos.z, y + .05) > .08;
        else air = y < prevY - LM.max(.08, c.moved * .9);
      }
      if (air) {
        if (!c.fyAir) { c.fyAir = 1; c.fyTop = LM.max(prevY, y); }
        if (y > c.fyTop) c.fyTop = y;
      } else if (c.fyAir) {
        fall = LM.max(0, c.fyTop - y); landing = 1; c.fyAir = 0; c.fyTop = y;
      } else {
        /* Some maps place a mob straight onto the lower floor after a drop. */
        if (prevY - y >= .75) { landing = 1; fall = prevY - y; }
        c.fyTop = y;
      }
    }
    c.fyCross = crossing;
    if (!audible) return;
    var speed = c.spd * (c.footSize || 1);
    if (landing) { fyEmit(1, pos.x, y, pos.z, speed, fall, source, m, ctx); return; }
    if (crossed && !c.fyAir && c.moved > 0 && c.spd > .16 && !c.ripOn && c.spawnT < 0 && c.crawlDropT < 0) {
      fyEmit(0, pos.x, y, pos.z, speed, 0, source, m, ctx);
    }
  }

  function fyPlayerStep(p) {
    if (dedicated() || isOff()) return;
    var pl = getP();
    if (!pl || halted()) return;
    fyEmit(0, pl.x, pl.y, pl.z, p && p.speed > 0 ? p.speed : fy.speed, 0, 'player', pl, null);
  }
  function fyPlayerLand(p) {
    if (dedicated() || isOff()) return;
    var pl = getP();
    if (!pl || halted()) return;
    var top = fy.owner === pl ? LM.max(fy.top, fy.y, pl.y) : pl.y;
    if (typeof pl.fallTop === 'number' && finite(pl.fallTop)) top = LM.max(top, pl.fallTop);
    var fall = LM.max(0, top - pl.y);
    fyEmit(1, pl.x, pl.y, pl.z, fy.speed, fall, 'player', pl, null);
    fy.top = pl.y; fy.y = pl.y; fy.air = 0; fy.dist = 0; fy.landed = 1;
  }
  function fyTrackPlayer(pl, x, y, z, grounded, sec, c) {
    if (!finite(x) || !finite(y) || !finite(z)) return;
    var hooked = false;
    if (!c) {
      var H = W.__glxAniHooks;
      if (H && typeof H.on === 'function' && H !== fy.hooks) {
        try {
          if (fy.hooks && typeof fy.hooks.off === 'function') {
            fy.hooks.off('footstep', fyPlayerStep); fy.hooks.off('land', fyPlayerLand);
          }
          H.on('footstep', fyPlayerStep); H.on('land', fyPlayerLand); fy.hooks = H;
        } catch (_) {}
      }
    }
    if (fy.owner !== pl || LM.abs(x - fy.x) > 4 || LM.abs(z - fy.z) > 4 || LM.abs(y - fy.y) > 6) {
      fy.owner = pl; fy.x = x; fy.y = y; fy.z = z; fy.top = y;
      fy.air = grounded ? 0 : 1; fy.dist = 0; fy.speed = 0; fy.landed = 0;
      return;
    }
    var dx = x - fy.x, dz = z - fy.z;
    var move = LM.sqrt(dx * dx + dz * dz);
    fy.x = x; fy.y = y; fy.z = z;
    if (sec > 0) fy.speed = move / sec;
    var swim = false, fly = false;
    try { if (!c) { swim = typeof swimming !== 'undefined' && !!swimming; fly = !!MODE.fly; } } catch (_) {}
    var hooked = false;
    if (!c) {
      hooked = !!fy.hooks && !W.__noAniState;
    }
    var landedByHook = fy.landed;
    fy.landed = 0;
    if (swim || fly) { fy.air = 0; fy.top = y; fy.dist = 0; return; }
    if (!grounded) {
      if (!fy.air) { fy.air = 1; if (y > fy.top) fy.top = y; }
      if (y > fy.top) fy.top = y;
      fy.dist = 0;
      return;
    }
    if (fy.air) {
      var fall = LM.max(0, fy.top - y);
      fy.air = 0; fy.top = y; fy.dist = 0;
      if (!hooked && !landedByHook) fyEmit(1, x, y, z, fy.speed, fall, 'player', pl, c);
      return;
    }
    fy.top = y;
    if (landedByHook) return;
    if (move < .0001) { return; }
    fy.dist += move;
    if (!hooked) {
      var stride = fy.speed > 5 ? .95 : .8;
      if (fy.dist >= stride) {
        fy.dist -= stride;
        if (fy.dist >= stride) fy.dist = 0;
        fyEmit(0, x, y, z, fy.speed, 0, 'player', pl, c);
      }
    } else fy.dist = 0;
  }
  function fySurvival(p, sec) {
    if (dedicated() || !p) return;
    var t = nowMs();
    var dt = fy.at >= 0 ? (t - fy.at) / 1000 : sec;
    if (fy.at >= 0 && dt <= 0) return;
    fy.at = t;
    if (!(dt > 0) || dt > .25) dt = sec;
    fyTrackPlayer(p, p.x, p.y, p.z, p.onGround !== false && p.grounded !== false, dt, null);
  }
  function stepZombie(m,p,sec,t,cIn){
    var c=cIn||recOf(m);if(!c)return;
    var g=c.root,pos=g.position;if(!pos)return;
    if(c.playerGuard===undefined){
      c.playerGuard=0;
      try {
        if(typeof worldModel!=='undefined' && worldModel && (g===worldModel || isUnder(g,worldModel)))c.playerGuard=1;
      }catch(_){}
      if(W.worldModel && g===W.worldModel)c.playerGuard=1;
    }
    if(c.playerGuard)return;
    U.zombiesSeen++;
    var dx=pos.x-p.x,dz=pos.z-p.z,dist2=dx*dx+dz*dz;
    var down=(typeof m.hp==='number'&&m.hp<=0)||!!m.dying||!!m.dead||!!(m.userData&&(m.userData.dying||m.userData.dead));
    if(dist2>CULL2){
      U.culled++;c.px=pos.x;c.pz=pos.z;c.fyInit=0;releaseFeet(c);return;
    }
    if(sonicFrozen(m,g)){
      U.frozenSkipped++;c.px=pos.x;c.pz=pos.z;
      if(c.seen)renderEntity(m,c);
      return;
    }

    var sz=sizeOf(g),moved=0;
    c.teleport=false;
    if(c.px!==null){
      var mvx=pos.x-c.px,mvz=pos.z-c.pz;
      moved=(mvx===0?(mvz<0?-mvz:mvz):(mvz===0?(mvx<0?-mvx:mvx):LM.sqrt(mvx*mvx+mvz*mvz)))/sz;
      if(moved>2.5){moved=0;c.teleport=true;c.spd=0;}
    }
    c.px=pos.x;c.pz=pos.z;
    if(!c.dog){
      var pyv=c.py;
      if(pyv===null){c.py=pos.y;}
      else{
        var dyv=c.teleport?0:pos.y-pyv;
        c.py=pos.y;
        if(dyv!==0||c.slope!==0){
          var horiz=moved*sz;
          var slp=horiz>.004?clamp(dyv/horiz,-.75,.75):0;
          c.slope=damp(c.slope,slp,5,sec>.001?sec:.001);
          if(c.slope<1e-4&&c.slope>-1e-4)c.slope=0;
        }
      }
    }
    if(!c.hordeSeen&&!c.dog)hordeRemember(m,c);

    /* Keep gameplay spawn and collapse detection independent from animation LOD. */
    if(typeof m.hp==='number'){
      if(c.hp!==null&&m.hp<c.hp&&m.hp>0&&!c.fallOn)doFlinch(c,null);
      if(c.flT===.001 && c.hp!==null && m.hp<c.hp){
        c.flHead=m.headshot?1:0;
        c.flPow=clamp((c.hp-m.hp)/6,.5,1.6);
      }
      c.hp=m.hp;
    }
    if(down&&!c.fallOn){doFall(c,null);}
    if(down&&c.fallOn&&!c.fallAuto){c.fallAuto=1;if(m.headshot){c.fallHead=1;c.fallDir=-1;}}
    if(!down)c.fallAuto=0;
    if(!down&&c.fallOn&&!c.fallHold&&typeof m.hp==='number'&&m.hp>0&&!m.dying&&!m.dead){c.fallOn=0;c.fallT=0;}
    if(c.fallHold&&typeof m.hp==='number'&&c.hpSeenFall!==null&&c.hpSeenFall!==undefined&&m.hp>c.hpSeenFall){c.fallOn=0;c.fallT=0;c.fallHold=0;}
    if(c.fallOn&&typeof m.hp==='number')c.hpSeenFall=m.hp;

    var prevLod=c.lod;
    c.lod=dist2<=14*14?0:dist2<=30*30?1:2;
    c.lodAcc+=sec;c.lodDist+=moved;
    var tick;
    if(c.capture){
      if(c.dedTick===dedLodTick){ dedLodTick=(dedLodTick+1)&1023; dedCrowdPrev=dedCrowdCur; dedCrowdCur=0; }
      dedCrowdCur++;
      c.dedTick=dedLodTick;
      tick=dedLodTick;
    }else tick=lodTick;
    var sw=+m.swing||0;
    var ripFlag=!!(m.rippingBoard||m.ripBoard||(m.userData&&m.userData.rippingBoard));
    var crowdStagger = c.lod===0 && dist2>4.8 && dedCrowdPrev>=12 && !c.act && !c.fallOn && !c.flT && !c.stumbleT && !c.ripOn && !ripFlag && sw<=c.swing+.01 && m.state!=='cross' && c.spawnT<0 && c.crawlDropT<0 && !c.st;
    var every=c.lod===0?(crowdStagger?(dist2>25?4:2):1):c.lod===1?2:4;
    var changedLod=!!c.seen&&prevLod!==c.lod;
    var urgent=c.lastAct!==c.act||c.lastFall!==c.fallOn;
    if(c.seen&&(c.lod>0||crowdStagger)&&!changedLod&&!urgent&&((tick+c.lodFrame)&(every-1))!==0){
      if(c.capture&&c.applyDedicated){
        var visibleRig=c.dog?4:((m.v.near.visible?1:0)|(m.v.far.visible?2:0));
        if(c.appliedPose&&c.appliedRig===visibleRig&&c.dedicatedApplied)return;
      }
      renderEntity(m,c);
      markApplied(m,c);
      return;
    }

    if(sw>c.swing+.01&&!c.fallOn&&!c.act&&!c.combat)doSwipe(c);
    c.swing=sw;

    var ext=c.st||mobState(m);
    if(ext==='rip_board'||ext==='barrier')ripFlag=true;
    if(ripFlag&&!c.ripOn)doRip(c);
    if(!ripFlag&&c.ripOn&&c.ripAuto!==0)c.ripOn=0;
    if(ext==='lunge'&&c.extPrev!=='lunge')doLunge(c);
    if(ext==='swipe'&&c.extPrev!=='swipe')doSwipe(c,m.swipeHand);
    c.extPrev=ext;

    if(!c.seen){
      if(c.dog)buildDogRig(m,c);
      else if(m.v&&m.v.near&&m.v.far)getHumanRigs(m,c);
      else parts(m,c);
    }
    var dt=c.lodAcc;c.lodAcc=0;
    c.moved=c.lodDist;c.lodDist=0;
    if(!(dt>0))dt=.001;
    if(dt>.15)dt=.15;
    c.time+=dt;

    var inst=c.moved/dt;
    if(inst>14)inst=14;
    var old=c.spd;
    c.spd=damp(c.spd,inst,12,dt);
    if(c.spd<.015)c.spd=0;
    c.accel=damp(c.accel,(c.spd-old)/dt,6,dt);

    var footYaw=yawOf(g);
    if(c.lod===0){
      if(c.footYawPrev!==footYaw){
        c.footYawPrev=footYaw;
        c.footX=LM.sin(footYaw);c.footZ=LM.cos(footYaw);
      }
      c.footSize=sz;
      c.footInvSize=sz===1?1:1/sz;
    }
    if(changedLod){
      LOD_PREV.set(c.out);
    }
    var label=c.dog?dogPose(m,c,p,dt):humanPose(m,c,p,dt,dist2);
    if(fyEnabled)fyZombie(m,c,pos,down,dist2);
    if(!c.dog)tuneLook(m,c);
    if(changedLod){
      for(var ld=0;ld<NC;ld++)c.lodDelta[ld]=LOD_PREV[ld]-c.out[ld];
      c.lodFade=1;
    }else if(c.lodFade>0){
      c.lodFade=LM.max(0,c.lodFade-dt/.24);
    }
    if(c.lodFade>0){
      var lw=ease(c.lodFade),delta=c.lodDelta,oo2=c.out;
      for(var le=0;le<NC;le++)oo2[le]+=delta[le]*lw;
    }
    c.lastAct=c.act;c.lastFall=c.fallOn;
    c.seen=1;c.label=label;
    renderEntity(m,c);
    markApplied(m,c);
    U.zombiesPosed++;
    if(c.dog)U.dogsPosed++;
    if(c.lod>0)U.lodFrames++;
    if(label==='collapse')U.collapse++;
    else if(label==='rip')U.rip++;
    else if(label==='lunge'||label==='pounce')U.lunge++;
    else if(label==='swipe')U.swipe++;
    else if(label==='sprint')U.sprint++;
    else if(label==='idle')U.idle++;
    else U.shuf++;
  }

  var lodTick=0,dedLodTick=0,dedCrowdCur=0,dedCrowdPrev=0,LOD_PREV=new F64(NC);
  function markApplied(m,c){
    if(c.capture&&c.applyDedicated){
      c.appliedPose=1;
      c.appliedRig=c.dog?4:((m.v.near.visible?1:0)|(m.v.far.visible?2:0));
    }else if(!c.capture)c.appliedPose=0;
  }
  function renderEntity(m,c){
    if(c.capture){
      if(c.applyDedicated){
        if(c.dog)applyDogRig(c,null);
        else{
          var rigs=getHumanRigs(m,c);
          if(rigs){
            if(m.v.near.visible)applyHumanRig(m,c,rigs[0],null);
            if(m.v.far.visible)applyHumanRig(m,c,rigs[1],null);
          }
        }
      }else copyPose(c);
      return;
    }
    if(c.dog){
      var R=buildDogRig(m,c);
      applyDogRig(c,JS);
      /* Generic dogs without an All bone use their root for falling. */
      if(R&&!R.all){
        var g=c.root;
        if(saveMask(JS,g,2)){
          g.rotation.x+=c.out[FALLX];
          g.rotation.z+=c.out[FALLZ];
        }
        var body=R.body;
        if(body)moveBone(body,0,c.out[BOB],c.out[FWD],JS);
      }
      return;
    }
    if(m.v&&m.v.near&&m.v.far){
      var rr=getHumanRigs(m,c);
      if(rr){
        if(m.v.near.visible)applyHumanRig(m,c,rr[0],JS);
        if(m.v.far.visible)applyHumanRig(m,c,rr[1],JS);
        return;
      }
    }
    applyClassic(m,c,parts(m,c));
  }

  function stepZombies(p,sec){
    lodTick=(lodTick+1)&1023;
    U.zombiesSeen=0;U.zombiesPosed=0;U.culled=0;U.frozenSkipped=0;
    U.shuf=0;U.sprint=0;U.lunge=0;U.swipe=0;U.rip=0;U.idle=0;U.flinch=0;U.collapse=0;
    U.dogsPosed=0;U.lodFrames=0;
    var list=getMobs(),t=clock;
    if(list&&list.length){
      for(var i=0;i<list.length;i++){
        var m=list[i];
        if(!m)continue;
        var reg=extra.length&&extra.indexOf(m)>=0;
        if(!reg&&!isZombie(m))continue;
        try{stepZombie(m,p,sec,t);}catch(err){U.errors++;U.lastError=String(err&&err.stack||err);}
      }
    }
    for(var j=0;j<extra.length;j++){
      var e=extra[j];if(!e)continue;
      if(list&&list.indexOf(e)>=0)continue;
      try{stepZombie(e,p,sec,t);}catch(err){U.errors++;U.lastError=String(err&&err.stack||err);}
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
    if (LM.abs(GK.x) < 1e-5 && LM.abs(GK.v) < 1e-4) { GK.x = 0; GK.v = 0; }
    if (LM.abs(GK.climb) < 1e-5 && LM.abs(GK.cv) < 1e-4) { GK.climb = 0; GK.cv = 0; }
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
    G.px += (prof ? 0.006 : 0.009) * kx * LM.sin(GK.n * 2.3);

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
        var f8x = LM.sin(carryPh), f8y = LM.sin(carryPh * 2) * 0.5;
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
    syncV2BarrierRules();
    if (isOff()) { if (gore.active || gore.mobs.length) clearGoreAll(); U.off = 1; U.active = 0; return; }
    U.off = 0;
    attachVm();
    stepClock();
    var p = getP();
    if (!p || halted()) return;
    tStart = nowMs();
    var sec = secNow;
    if (gore.active) stepGorePool(sec);
    stepZombies(p, sec);
    fySurvival(p, sec);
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
  A.enabled = function () { return !isOff(); };
  A.speedStep = function (mob, round) {
    try { mob = mobFrom(mob); return applySpeed(mob, round === undefined ? roundNow : round); }
    catch (_) { U.errors++; return mob ? mob.speed : 0; }
  };
  A.setZombieSpeedTier = function (mob, tier) {
    try {
      mob = mobFrom(mob); var c = recOf(mob); if (!c) return false;
      var names = c.dog ? DOG_TIERS : TIERS;
      if (tier === 'auto' || tier === null || tier === undefined) c.tierLock = '';
      else {
        if (typeof tier === 'number') tier = names[tier];
        if (names.indexOf(tier) < 0) return false;
        c.tierLock = tier;
      }
      chooseSpeed(mob, c, c.round || roundNow);
      if (!isOff() && c.spOn) { mob.speed = c.chosenSpeed; c.spSet = mob.speed; }
      return true;
    } catch (_) { U.errors++; return false; }
  };
  A.setDogSpeedTier = A.setZombieSpeedTier;
  A.restoreMobSpeed = function (mob) { restoreSpeed(mobFrom(mob)); };
  A.setRound = function (round) {
    round = +round;
    if (!finite(round) || round < 1) return false;
    roundNow = LM.floor(round);
    return true;
  };
  A.setRoundRamp = function (on) {
    if (on !== undefined) rampOn = !!on;
    return rampOn;
  };
  A.combat = CO;
  A.meleeStep = function (mob, player, dt, canStart) {
    try { return meleeStep(mobFrom(mob), player, dt, canStart); }
    catch (err) { U.errors++; U.lastError = String(err && err.stack || err); return -1; }
  };
  A.cancelMelee = function (mob) { cancelCombat(mobFrom(mob)); };
  A.checkMelee = function (mob, player) {
    try {
      mob = mobFrom(mob); var c = recOf(mob); if (!c || !player) return false;
      return contactTest(mob, c, player) === 0;
    } catch (_) { U.errors++; return false; }
  };
  A.meleeRules = HIT;

  A.registerDog = function (mesh, givenParts) {
    try {
      mesh = mobFrom(mesh); if (!mesh) return false;
      var c = recOf(mesh); if (!c) return false;
      c.dog = true; c.given = givenParts || null; c.dogRig = null;
      buildDogRig(mesh, c);
      if (givenParts && givenParts.dedicated) {
        c.dedicated = true;
        return mesh;
      }
      if (extra.indexOf(mesh) < 0) {
        if (extra.length >= 256) extra.shift();
        extra.push(mesh); U.registered = extra.length;
      }
      return mesh;
    } catch (_) { U.errors++; return false; }
  };
  A.unregisterDog = function (mesh) {
    mesh = mobFrom(mesh);
    var i = extra.indexOf(mesh);
    if (i >= 0) extra.splice(i, 1);
    U.registered = extra.length;
    return i >= 0;
  };
  A.triggerPounce = function (mob) {
    try { var c = recOf(mobFrom(mob)); if (!c || !c.dog || c.fallOn) return false; doSwipe(c); return true; }
    catch (_) { U.errors++; return false; }
  };
  A.triggerSpawn = function (mob) {
    try {
      var c = recOf(mobFrom(mob)); if (!c || c.fallOn) return false;
      c.spawnT = 0; releaseFeet(c); return true;
    } catch (_) { U.errors++; return false; }
  };
  A.poseDedicated = function (mob, player, dt) {
    if (!mob) return false;
    try {
      var c = recOf(mob); if (!c) return false;
      if (isOff()) {
        syncV2BarrierRules();
        if (gore.active || gore.mobs.length) clearGoreAll();
        if (c.dedicatedApplied) {
          c.dedicatedApplied = false;
          if (c.dog && c.dogRig) resetBones(c.dogRig.allBones);
          else if (c.rig) {
            for (var i = 0; i < c.rig.length; i++) {
              var r = c.rig[i]; if (!r) continue;
              resetBones(r.all); r.clawApplied = 0; r.fastReady = 0;
              var b = r.baseSub;
              r.sub.position.y = b[1]; r.sub.rotation.x = b[3]; r.sub.rotation.z = b[5];
            }
          }
          c.seen = 0;
        }
        return false;
      }
      c.dedicated = true;
      if (c.dog && !c.dogRig) buildDogRig(mob, c);
      if (!c.dog && !getHumanRigs(mob, c)) return false;
      c.capture = true; c.applyDedicated = true;
      if (gore.active && gore._lastClock !== clock) { gore._lastClock = clock; stepGorePool(LM.max(.001, LM.min(.1, dt || 1/60))); }
      stepZombie(mob, player, dt > .001 ? dt : .001, clock, c);
      c.capture = false; c.applyDedicated = false;
      c.dedicatedApplied = true;
      return true;
    } catch (err) {
      if (c) { c.capture = false; c.applyDedicated = false; }
      U.errors++; U.lastError = String(err && err.stack || err);
      return false;
    }
  };
  A.footInfo = function (mob) {
    try {
      var c = recOf(mobFrom(mob)); if (!c) return null;
      var out = [];
      for (var i = 0; i < (c.dog ? 4 : 2); i++) {
        var o = i * 11, f = c.feet;
        out.push({ planted: !!f[o], x: f[o + 1], z: f[o + 2], forward: f[o + 3], lift: f[o + 6] });
      }
      return out;
    } catch (_) { return null; }
  };
  A.poseInfo = function (mob) {
    try {
      var c = recOf(mobFrom(mob)); if (!c) return null;
      if (!c.dog) return Object.assign({}, copyPose(c));
      return { body: c.out[GX], bob: c.out[BOB], head: c.out[HX], frontL: c.out[DFL],
        frontR: c.out[DFR], backL: c.out[DBL], backR: c.out[DBR], tail: c.out[TAILY],
        flex: c.out[FLEX], fall: c.out[FALLZ], jaw: c.out[JAW] };
    } catch (_) { return null; }
  };
  A.samplePose = function (mob, player, dt) {
    var c = recOf(mob); if (!c) return null;
    c.capture = true;
    stepZombie(mob, player, LM.max(.001, dt), (W.__glxZombies && W.__glxZombies.context && W.__glxZombies.context.time) || 0);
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
  A.playerFootAudio = function (c, dt) {
    try {
      if (!c || !c.player || !c.player.position || isOff()) return;
      var pl = c.player, pos = pl.position;
      fyTrackPlayer(pl, pos.x, pos.y, pos.z, pl.grounded !== false, dt > 0 ? dt : 0, c);
    } catch (err) { U.errors++; U.lastError = String(err); }
  };

  A.syncBarrierRules = syncV2BarrierRules;
  A.setDedicated = function (on) { dedicatedZombies = !!on; fy.owner = null; fy.at = -1; syncV2BarrierRules(); };

  A.triggerZoneHit = function (mob, ev) {
    try { return triggerZoneHitImpl(mobFrom(mob), ev); }
    catch (err) { U.errors++; U.lastError = String(err && err.stack || err); return null; }
  };
  A.triggerHeadPop = function (mob, opts) {
    try { return triggerHeadPopImpl(mobFrom(mob), opts); }
    catch (err) { U.errors++; U.lastError = String(err && err.stack || err); return false; }
  };
  A.triggerLimbDetach = function (mob, zone, opts) {
    try { return triggerLimbDetachImpl(mobFrom(mob), zone, opts); }
    catch (err) { U.errors++; U.lastError = String(err && err.stack || err); return false; }
  };
  A.convertToCrawler = function (mob, opts) {
    try { return convertToCrawlerImpl(mobFrom(mob), opts); }
    catch (err) { U.errors++; U.lastError = String(err && err.stack || err); return false; }
  };
  A.goreStats = function () {
    var ac = 0, al = 0, am = 0, i;
    for (i = 0; i < gore.chunks.length; i++) if (gore.chunks[i].on) ac++;
    for (i = 0; i < gore.limbs.length; i++) if (gore.limbs[i].on) al++;
    for (i = 0; i < gore.marks.length; i++) if (gore.marks[i].on) am++;
    return {
      off: isGoreOff() ? 1 : 0, active: gore.active,
      activeChunks: ac, activeLimbs: al, activeMarks: am,
      poolChunks: GORE_CHUNK_MAX, poolLimbs: GORE_LIMB_MAX, poolMarks: GORE_MARK_MAX,
      hits: gore.hits, headPops: gore.headPops, armDetaches: gore.armDetaches,
      legDetaches: gore.legDetaches, crawlerConverts: gore.crawlerConverts, marksPlaced: gore.marksPlaced
    };
  };
  A.clearGore = function () { clearGoreAll(); return true; };
  A.stepGore = function (dt) { stepGorePool(LM.max(.001, LM.min(.1, dt || 1/60))); return A.goreStats(); };
  A.barrierRipDuration = function (mob, round) { return barrierRipDuration(mobFrom(mob), round); };
  A.v3Info = function (mob) {
    try {
      mob = mobFrom(mob); if (!mob) return null;
      var c = WM ? WM.get(mob) : mob.__gzb;
      if (!c) return null;
      return { injLegL: c.injLegL, injLegR: c.injLegR, limpW: +c.limpW.toFixed(4), slope: +c.slope.toFixed(4),
        startleT: +c.startleT.toFixed(4), startleSide: c.startleSide, crawlBlend: +c.crawlBlend.toFixed(4),
        weaponClass: c.wClass, dogBank: +c.dogBank.toFixed(4), dogSkidT: +c.dogSkidT.toFixed(4),
        goreArmL: c.goreArmL, goreArmR: c.goreArmR, hordeStartles: U.hordeStartles || 0, dogSkids: U.dogSkids || 0,
      };
    } catch (_) { return null; }
  };
  A.clipCatalog = function () {
    var out = {}, k;
    for (k in V2_GROUPS) out[k] = V2_GROUPS[k].map(function (x) { return x.name; });
    out.total = V2_CATALOG.length;
    return out;
  };
  A.archetypePresets = function () {
    var out = {}, G = V2_GROUPS;
    for (var i = 0; i < SIG_IDS.length; i++) {
      var id = SIG_IDS[i], st = SIG_PRESETS[id];
      out[id] = {
        height: st.height, minRound: st.minRound, grounded: !!st.grounded,
        lowW: st.lowW.map(function (x) { return G.lowerWalk[x].name; }),
        lowR: st.lowR.map(function (x) { return G.lowerRun[x].name; }),
        up: st.up.map(function (x) { return G.upper[x].name; }),
        upR: G.upper[st.upR].name,
        hd: st.hd.map(function (x) { return G.head[x].name; }),
        idle: st.idle.map(function (x) { return G.idle[x].name; }),
        atk: st.atk.map(function (x) { return G.attack[x].name; }),
        rip: st.rip.map(function (x) { return G.rip[x].name; }),
        vlt: st.vlt.map(function (x) { return G.vault[x].name; }),
        spn: st.spn.map(function (x) { return G.spawn[x].name; })
      };
    }
    return out;
  };
  A.releaseMob = function (mob) {
    mob = mobFrom(mob); if (!mob) return false;
    var i = gore.mobs.indexOf(mob);
    if (i >= 0) gore.mobs.splice(i, 1);
    return true;
  };

  A.zombieInfo = function (mob) {
    try {
      mob = mobFrom(mob); if (!mob) return null;
      var c = WM ? WM.get(mob) : mob.__gzb;
      if (!c) return null;
      return { state: c.label || '', phase: c.ph, tempo: c.tempo, limpSide: c.limp ? 'left' : 'right', speed: c.spd, action: c.act, ripping: c.ripOn, fallen: c.fallOn,
          dog: c.dog, tier: c.tier, targetSpeed: c.chosenSpeed, lod: c.lod,
          walkVariant: c.walkV, runVariant: c.runV, gait: c.gait,
          stride: c.stride, cycleDistance: c.cycle, attacking: !!c.combat,
          attackTime: c.combatT, cooldown: c.cd, spawning: c.spawnT >= 0,
          look: c.v2Look, dynCrawl: !!c.dynCrawl, hitZone: c.v2HitZone,
          combo: c.v2Init ? { lowW: V2_GROUPS.lowerWalk[c.v2LowW].name, lowR: V2_GROUPS.lowerRun[c.v2LowR].name, up: V2_GROUPS.upper[c.v2Up].name, hd: V2_GROUPS.head[c.v2Hd].name, idle: V2_GROUPS.idle[c.v2Idle].name, atk: V2_GROUPS.attack[c.v2Atk].name, rip: V2_GROUPS.rip[c.v2Rip].name, vlt: V2_GROUPS.vault[c.v2Vlt].name } : null,
          gore: { head: c.goreHead, armL: c.goreArmL, armR: c.goreArmR, legL: c.goreLegL, legR: c.goreLegR } };
    } catch (_) { return null; }
  };
  A.stats = function () {
    return {
      ver: U.ver, clipCount: U.clipCount, gore: A.goreStats(), active: U.active, off: isOff() ? 1 : 0, hookedScene: U.hookedScene, hookedVm: U.hookedVm, listening: U.listening,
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
      W.addEventListener('glx:zombie-zone-hit', function (e) { var d = e && e.detail; if (d) A.triggerZoneHit(d.mob || d.entity, d); });
      W.addEventListener('glx:zombie-head-pop', function (e) { var d = e && e.detail; if (d) A.triggerHeadPop(d.mob || d.entity || d, d); });
      W.addEventListener('glx:zombie-limb-detach', function (e) { var d = e && e.detail; if (d) A.triggerLimbDetach(d.mob || d.entity, d.zone, d); });
      W.addEventListener('glx:gun-fire', function (e) { A.triggerGunFire(e); });
      W.addEventListener('glx:gun-reload', function (e) { A.triggerGunReload(e); });
      U.listening = 1;
    } catch (_) {}
  }

  syncV2BarrierRules();
  if (isOff()) return;
  listen();
  attachScene();
  attachVm();
})(typeof window !== 'undefined' ? window : globalThis);
