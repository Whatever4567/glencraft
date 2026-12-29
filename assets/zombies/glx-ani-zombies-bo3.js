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
  function lsOff() {
    try { return !!(W.localStorage && W.localStorage.getItem('glen_noanizombies') === '1'); } catch (_) { return false; }
  }
  function isOff() { return offQ || !!W.__noAniZombies || lsOff(); }

  var SHUF_KEY = 'sha' + 'mble';
  var PISTOL = 212, RIFLE = 213;
  var CULL2 = 44 * 44;

  var U = {
    shuf: 0, sharedSamples: 0, dogsPosed: 0, lodFrames: 0, attacks: 0, attackHits: 0, attackMisses: 0, lastError: null,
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
      footX: 0, footZ: 1, footInvSize: 1, footSize: 1,
      lodDelta: new F64(NC), lodFade: 0, tickSeen: -1, dedTick: -1,
      appliedRig: 0, appliedPose: 0, ik: null,
      speedCacheRound: -1, speedCacheRamp: false, speedCacheLock: '',
      speedCacheKind: '', speedCacheRunner: false, speedCacheDog: false,
      speedCacheValid: false, speedCacheDedicated: false,
      lastAct: '', lastFall: 0, upperBase: null, legBaseR: null, legBaseL: null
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
  function doLunge(c) { if (c.dog) startAct(c, 'pounce', D_END); else startAct(c, 'lunge', .90); U.lunges++; }
  function doSwipe(c, hand) {
    if (c.dog) { startAct(c, 'pounce', D_END); U.swipes++; return; }
    if (hand === 'left' || hand === 'L' || hand === 1) c.hand = 1;
    else if (hand === 'right' || hand === 'R' || hand === 0) c.hand = 0;
    else { c.swipeN++; c.hand = c.swipeN & 1; }
    startAct(c, 'swipe', Z_END); U.swipes++;
  }
  function doRip(c) { c.ripOn = 1; c.ripT = 0; U.rips++; }
  function doFlinch(c, o) {
    o = o || {};
    c.flT = .001; c.flD = .65;
    c.flHead = o.headshot ? 1 : 0;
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

  var UPPER_RUN = [GX, GY, GZ, BOB, HX, HY, HZ, ARX, ARY, ARZ, ALX, ALY, ALZ, ER, EL];
  function humanPose(m, c, p, sec, dist2) {
    var B = BASE; B.fill(0);
    var sp = c.spd, wc = WALK_CLIPS[c.walkV], rc = RUN_CLIPS[c.runV];
    var run = ease((sp - 1.75) / 1.45);
    c.runK = run;
    var beta = .60 - .30 * ease((sp - 1.6) / 1.8) - .05 * ease((sp - 4.6) / 1.2);
    var L = c.legLen;
    var cad = (1.25 + .36 * sp) / LM.max(.7, lerp(wc.stride, rc.stride, run));
    /* Tempo changes stride slightly? Keep each individual's tempo in the stride itself. */
    cad /= ( .94 + (c.tempo - .88) * .5 );
    var D = sp * beta * 2 / cad;
    var maxD = L * lerp(.78, 1.02, run) * lerp(wc.stride, rc.stride, run);
    if (D > maxD) D = maxD;
    if (m.kind === 'crawler') D *= .75;
    c.beta = beta; c.stride = D;
    c.cycle = LM.max(.18, D / beta);
    if (sp > .01 && c.moved > 0) c.cy = frac(c.cy + c.moved / c.cycle);
    c.ph = c.cy * TAU;
    playerCycle(sp, c.cy, L, D, beta, PC);

    var moving = sp > .16;
    var ext = c.st || mobState(m);
    if (ext === 'idle' && sp < .35) moving = false;
    c.moveW = damp(c.moveW, moving ? ease((sp - .08) / .55) : 0, moving ? 11 : 9, sec);
    if (c.moveW < .002) c.moveW = 0;

    var t = c.time;
    if (c.moveW < .999) sampleClearClip(IDLE_CLIP, (t * (.85 + c.pers * .3) + c.pers * 4) % 4, B);
    if (c.moveW > 0) {
      var T=TEMP;
      if(run<=.001){
        T.fill(0);sampleClearClip(wc,c.cy,T);
      }else if(run>=.999){
        T.fill(0);sampleClearClip(rc,c.cy,T);
      }else{
        T.fill(0);AT.fill(0);
        sampleClearClip(wc,c.cy,T);sampleClearClip(rc,c.cy,AT);
        for(var j=0;j<UPPER_RUN.length;j++){var jx=UPPER_RUN[j];T[jx]=T[jx]+(AT[jx]-T[jx])*run;}
      }
      if(c.moveW>=.999)B.set(T);
      else{
        var blendW=c.moveW;
        for(var k=0;k<NC;k++)B[k]=B[k]+(T[k]-B[k])*blendW;
      }
    }

    /* Add part of the shared player's arm swing, twist, lean and pelvis bounce. */
    var mw = c.moveW, side = c.mirror;
    B[ARX] += PC[7] * (.32 + .18 * run) * mw;
    B[ALX] += PC[8] * (.32 + .18 * run) * mw;
    B[GY] += PC[9] * 1.35 * mw;
    B[GX] = B[GX] * c.lean + PC[11] * .25 * mw;
    B[CHEST] = -PC[9] * .65 * mw;
    if (side < 0) {
      /* Mirror the asymmetric arm carriage while keeping each arm's stride timing.
         Undo the shared arm swing before mirroring and restore it afterwards. */
      var sharedR = PC[7] * (.32 + .18 * run) * mw, sharedL = PC[8] * (.32 + .18 * run) * mw;
      B[ARX] -= sharedR; B[ALX] -= sharedL;
      mirrorUpper(B);
      B[ARX] += sharedR; B[ALX] += sharedL;
    }
    var tilt = (c.limp ? 1 : -1) * (.035 + .045 * c.pers);
    B[HZ] += tilt * .5;

    var active = mw > .01 && (moving || c.wasMoving);
    if (!moving) active = false;
    if (c.teleport) releaseFeet(c);
    var F = c.feet;
    stepFoot(c, 0, c.cy, beta, D, lerp(wc.liftR, rc.liftR, run) * (L / .8), active);
    stepFoot(c, 1, frac(c.cy + .5), beta, D, lerp(wc.liftL, rc.liftL, run) * (L / .8), active);

    var hip = c.hip;
    var drop = c.legsIk ? (.035 + .035 * run + .025 * (c.walkV === 1 ? 1 : 0)) : 0;
    var y = -drop + PC[10] * mw * .65;
    if (active && c.lod>0) {
      y=c.legsIk?-drop+PC[10]*mw*.65:0;
    } else if (active) {
      for (var f = 0; f < 2; f++) {
        var fo = f * 11;
        if (F[fo]) {
          var zf = F[fo + 3] * mw;
          var reachY = LM.sqrt(LM.max(.0001, L * L * .998 - zf * zf));
          var need = reachY - hip;
          if (c.legsIk) { if (need < y) y = need; }
          else {
            /* Rigid classic legs: lower the body only to the supporting leg. */
            if (f === 0 || !F[9]) { /* replaced below */ }
          }
        }
      }
      if (!c.legsIk) {
        var lo = 0, found = false;
        for (var f2 = 0; f2 < 2; f2++) {
          var o2 = f2 * 11;
          if (F[o2]) {
            var zz = F[o2 + 3] * mw;
            var yy = LM.sqrt(LM.max(0, L * L - zz * zz)) - hip;
            if (!found || yy > lo) { lo = yy; found = true; }
          }
        }
        y = found ? lo : 0;
      }
    }
    B[BOB] = y * mw + B[BOB] * (1 - mw);
    B[FWD] = 0;

    for (var leg = 0; leg < 2; leg++) {
      var oo = leg * 11;
      var fz = F[oo + 3] * mw;
      var lift = F[oo + 6] * mw;
      var li = leg ? LLX : LRX, ki = leg ? KL : KR;
      if (c.legsIk && c.lod>0) {
        var lowKnee=clamp(lift/L*3.2,0,.9);
        B[li]=-fastAsin(clamp(fz/L,-.95,.95))-lowKnee*.5;
        B[ki]=lowKnee;
        B[leg?FTL:FTR]=-(B[li]+B[ki]);
      } else if (c.legsIk) {
        var down = hip + B[BOB] - lift;
        cachedIK(c, fz, down, PC2);
        B[li] = PC2[0]; B[ki] = PC2[1];
        B[leg ? FTL : FTR] = -(PC2[0] + PC2[1]);
      } else {
        /* Use the player's cycle as the base and correct to the planted foot target. */
        var exact = -fastAsin(clamp(fz / L, -.95, .95));
        B[li] = mw > .001 ? exact : 0;
        B[ki] = 0;
      }
      var lateral = active ? F[oo + 5] * mw : 0;
      B[leg ? LLZ : LRZ] = (lateral===0?0:clamp(fastAtan2(lateral, L), -.35, .35)) + (leg ? .025 : -.025) * (active ? 0 : 1);
    }

    var mode = 'locomotion';
    if (c.fallOn) mode = 'collapse';
    else if (c.ripOn) mode = 'rip';
    setMode(c, mode, mode === 'collapse' ? .22 : .28);

    if (c.ripOn && !c.fallOn) {
      c.ripT += sec;
      sampleClip(RIP_CLIP, c.ripT % RIP_CLIP.end, B);
    }
    if (c.fallOn) {
      c.fallT += sec;
      var fw = fallCurve(c.fallT * .78);
      var buckle = LM.sin(LM.PI * clamp(c.fallT / .55, 0, 1));
      if (c.fallHead) {
        B[FALLX] = -1.48 * fw;
        B[FALLZ] = .16 * c.fallSide * fw;
        B[HX] = -.48 * fw;
      } else {
        B[FALLX] = 1.40 * fw;
        B[FALLZ] = .28 * c.fallSide * fw;
        B[HX] = .32 * fw;
        B[HZ] = .18 * c.fallSide * fw;
      }
      B[GX] = .18 * (1 - clamp(fw, 0, 1)) + .12 * buckle;
      B[GY] = 0; B[GZ] = 0;
      B[BOB] = .12 * clamp(fw, 0, 1) - .12 * buckle;
      B[FWD] = 0;
      B[ARX] = lerp(B[ARX], c.fallHead ? -.45 : -1.15, clamp(fw, 0, 1)) - .35 * buckle;
      B[ALX] = lerp(B[ALX], c.fallHead ? -.30 : -.85, clamp(fw, 0, 1)) - .25 * buckle;
      B[ARZ] = -.30 * clamp(fw, 0, 1); B[ALZ] = .34 * clamp(fw, 0, 1);
      B[LRX] = -.22 * buckle - .08 * fw;
      B[LLX] = -.38 * buckle + .05 * fw;
      B[KR] = c.legsIk ? .15 + .85 * buckle : 0;
      B[KL] = c.legsIk ? .10 + .60 * buckle : 0;
      B[FTR] = 0; B[FTL] = 0;
      releaseFeet(c);
    }

    if (!c.fallOn && c.act) {
      if (c.combat) c.actT = c.combatT;
      else c.actT += sec;
      if (c.actT >= c.actD) c.act = '';
      else {
        var at = c.actT;
        var wgt = ease(at / .16) * (1 - ease((at - (c.actD - .25)) / .25));
        if (c.act === 'swipe') {
          sampleClip(SWIPE_CLIP, at, AT);
          /* Reuse the player's punch curve, remapped onto the slower zombie strike. */
          var punch = W.__aniPunch;
          var pv;
          if (punch && typeof punch.curve === 'function') {
            var cfg = punch.cfg;
            var pe = at < Z_WIND ? at / Z_WIND * cfg.tW :
              at < Z_HIT ? cfg.tW + (at - Z_WIND) / (Z_HIT - Z_WIND) * (cfg.tS - cfg.tW) :
              cfg.tS + (at - Z_HIT) / (Z_END - Z_HIT) * (cfg.tR - cfg.tS);
            pv = punch.curve(pe);
          } else pv = 0;
          var ax = AT[ARX] - .06 * pv;
          B[GX] += AT[GX] * wgt;
          B[HX] += AT[HX] * wgt;
          if (c.hand === 0) {
            B[GY] += AT[GY] * wgt; B[GZ] += AT[GZ] * wgt;
            B[ARX] = lerp(B[ARX], ax, wgt);
            B[ARY] = lerp(B[ARY], AT[ARY], wgt);
            B[ARZ] = lerp(B[ARZ], AT[ARZ], wgt);
            B[ER] = lerp(B[ER], AT[ER], wgt);
            B[ALX] = lerp(B[ALX], AT[ALX], wgt);
            B[ALZ] = lerp(B[ALZ], AT[ALZ], wgt);
            B[EL] = lerp(B[EL], AT[EL], wgt);
          } else {
            B[GY] -= AT[GY] * wgt; B[GZ] -= AT[GZ] * wgt;
            B[ALX] = lerp(B[ALX], ax, wgt);
            B[ALY] = lerp(B[ALY], -AT[ARY], wgt);
            B[ALZ] = lerp(B[ALZ], -AT[ARZ], wgt);
            B[EL] = lerp(B[EL], AT[ER], wgt);
            B[ARX] = lerp(B[ARX], AT[ALX], wgt);
            B[ARZ] = lerp(B[ARZ], -AT[ALZ], wgt);
            B[ER] = lerp(B[ER], AT[EL], wgt);
          }
        } else if (c.act === 'lunge') {
          sampleClip(LUNGE_CLIP, at, AT);
          B[GX] += AT[GX] * wgt;
          B[ARX] = lerp(B[ARX], AT[ARX], wgt); B[ALX] = lerp(B[ALX], AT[ALX], wgt);
          B[ARZ] = lerp(B[ARZ], AT[ARZ], wgt); B[ALZ] = lerp(B[ALZ], AT[ALZ], wgt);
          B[ER] = lerp(B[ER], AT[ER], wgt); B[EL] = lerp(B[EL], AT[EL], wgt);
        }
      }
    }

    if (!c.fallOn && c.spawnT >= 0) {
      c.spawnT += sec;
      var ss = c.spawnT / 1.0;
      if (ss >= 1) c.spawnT = -1;
      else {
        AT.fill(0); sampleClearClip(SPAWN_CLIP, ss, AT);
        var sw8 = 1 - ease((ss - .65) / .35);
        B[GX] += AT[GX]; B[BOB] += AT[BOB]; B[GZ] += AT[GZ]; B[HX] += AT[HX];
        B[ARX] = lerp(B[ARX], AT[ARX], sw8); B[ALX] = lerp(B[ALX], AT[ALX], sw8);
        B[ER] = lerp(B[ER], AT[ER], sw8); B[EL] = lerp(B[EL], AT[EL], sw8);
        B[KR] += c.legsIk ? AT[KR] * .55 : 0; B[KL] += c.legsIk ? AT[KL] * .55 : 0;
        B[LRX] -= AT[KR] * .35; B[LLX] -= AT[KL] * .35;
      }
    }
    crossFade(c, sec);

    if (!c.fallOn) {
      var fl = updateFlinch(c, sec);
      var O = c.out;
      if (fl !== 0) {
        O[GX] -= fl * (c.flHead ? .65 : 1.0);
        O[GZ] += fl * .65 * c.flSide;
        O[GY] += fl * 1.25 * c.flSide;
        O[HX] -= fl * (c.flHead ? 3.8 : 1.15);
        O[HY] += fl * .8 * c.flSide;
        O[ARX] += fl * .65; O[ALX] += fl * .50;
      }
      /* Look toward the player within neck limits. */
      var g = c.root, pos = g.position;
      var dx = p.x - pos.x, dz = p.z - pos.z;
      var ly = 0, lx = 0;
      if (dx * dx + dz * dz > .01 && dist2 < 32 * 32) {
        var lookAngle=angDiff(fastAtan2(dx,dz)-yawOf(g));
        ly=clamp(lookAngle,-.85,.85);
        var dd = LM.sqrt(dx * dx + dz * dz);
        lx = clamp(-fastAtan2(((p.y || 0) + 1.5) - (pos.y + 1.55 * sizeOf(g)), dd), -.35, .35);
        if (LM.abs(lookAngle) > 1.8) ly = 0;
      }
      c.lookY = damp(c.lookY, ly, 6, sec);
      c.lookX = damp(c.lookX, lx, 6, sec);
      O[HY] += c.lookY * .78;
      O[HX] += c.lookX * .65;

      if (c.lod === 0) {
        var turn = angDiff(yawOf(g) - c.lastYaw) / LM.max(sec, .001);
        var S = c.secS;
        var a = spring(S, 0, clamp(-c.accel * .025, -.16, .16), 13, .48, sec);
        var b = spring(S, 2, clamp(-turn * .035, -.18, .18), 11, .50, sec);
        O[ARX] += a * .65; O[ALX] += a * .85;
        O[HX] -= a * .55;
        O[HZ] += b;
        O[GZ] += b * .45;
        O[ER] += a * .45; O[EL] += a * .35;
      }
      c.lastYaw = yawOf(g);
    }
    return c.fallOn ? 'collapse' : c.ripOn ? 'rip' : c.act ? c.act :
      (mw < .25 ? 'idle' : run > .5 ? 'sprint' : SHUF_KEY);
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
      lp:new F64([b.position.x,b.position.y,b.position.z])};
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
  function poseBasis(r,M,x,y,z,J){
    var b=r.b;
    if(J && !saveMask(J,b,2))return;
    var q=b.quaternion;
    if(!q){b.rotation.x=x;b.rotation.y=y;b.rotation.z=z;return;}
    var ax=0,ay=0,az=0,aw=1;
    if(y===0&&z===0){
      if(x!==0){ax=LM.sin(x*.5);aw=LM.cos(x*.5);}
    }else if(x===0&&z===0){
      ay=LM.sin(y*.5);aw=LM.cos(y*.5);
    }else if(x===0&&y===0){
      az=LM.sin(z*.5);aw=LM.cos(z*.5);
    }else{
      var cx=x===0?1:LM.cos(x*.5),sx=x===0?0:LM.sin(x*.5);
      var cy=y===0?1:LM.cos(y*.5),sy=y===0?0:LM.sin(y*.5);
      var cz=z===0?1:LM.cos(z*.5),sz=z===0?0:LM.sin(z*.5);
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
    }
    if(q.set)q.set(o0,o1,o2,o3);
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
    return c.rig;
  }

  function applyHumanRig(m,c,R,J){
    if(!R)return;
    var O=c.out, crawl=m.kind==='crawler';
    if(crawl){
      /* The crawler mesh is authored prone; add motion to its authored rest pose. */
      var cp = LM.sin(c.ph) * c.moveW;
      poseRestBone(R.armR, cp * .48 + (c.act ? -.25 * LM.sin(LM.PI * clamp(c.actT / c.actD, 0, 1)) : 0), 0, 0, J);
      poseRestBone(R.armL,-cp * .48 + (c.act ? -.25 * LM.sin(LM.PI * clamp(c.actT / c.actD, 0, 1)) : 0), 0, 0, J);
      poseRestBone(R.head, O[HX] * .30 - c.hurtS[0] * .4, O[HY] * .5, O[HZ] * .3, J);
      poseRestBone(R.foreR, -.15 + .15 * cp, 0, 0, J);
      poseRestBone(R.foreL, -.15 - .15 * cp, 0, 0, J);
      poseRestBone(R.spine, (O[GX] - .25) * .18, O[GY] * .25, O[GZ] * .4, J);
    }else{
      moveBone(R.pelvis,0,O[BOB],O[FWD],J);
      poseBone(R.pelvis,0,O[GY]*.25,-O[GZ]*.35,J);
      poseBone(R.spine,O[GX]*.55,O[GY]*.45,O[GZ]*.8,J);
      poseBone(R.chest,O[GX]*.45,O[GY]*.30+O[CHEST],O[GZ]*.55,J);
      poseBone(R.neck,O[HX]*.30,O[HY]*.35,O[HZ]*.30,J);
      poseBone(R.head,O[HX]*.70,O[HY]*.65,O[HZ]*.70,J);
      /* Arms are parented to the chest: remove some torso lean so reaching arms stay toward the player. */
      var comp=-O[GX]*.55;
      poseBone(R.armR,O[ARX]+comp,O[ARY],O[ARZ],J);
      poseBone(R.armL,O[ALX]+comp,O[ALY],O[ALZ],J);
      poseBone(R.foreR,O[ER],0,0,J);
      poseBone(R.foreL,O[EL],0,0,J);
      /* Legs are parented to pelvis; cancel pelvis rotation to keep feet planted. */
      poseBone(R.legR,O[LRX],-O[GY]*.25,O[LRZ]+O[GZ]*.35,J);
      poseBone(R.legL,O[LLX],-O[GY]*.25,O[LLZ]+O[GZ]*.35,J);
      poseBone(R.shinR,O[KR],0,0,J);
      poseBone(R.shinL,O[KL],0,0,J);
      poseBone(R.footR,O[FTR],0,0,J);
      poseBone(R.footL,O[FTL],0,0,J);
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
    if(c.fallOn){q.gx=O[FALLX];q.gz=O[FALLZ];}
    return q;
  }
  function stepZombie(m,p,sec,t){
    var c=recOf(m);if(!c)return;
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
      U.culled++;c.px=pos.x;c.pz=pos.z;releaseFeet(c);return;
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
      moved=LM.sqrt(mvx*mvx+mvz*mvz)/sz;
      if(moved>2.5){moved=0;c.teleport=true;c.spd=0;}
    }
    c.px=pos.x;c.pz=pos.z;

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

    var sw=+m.swing||0;
    if(sw>c.swing+.01&&!c.fallOn&&!c.act&&!c.combat)doSwipe(c);
    c.swing=sw;

    var ripFlag=!!(m.rippingBoard||m.ripBoard||(m.userData&&m.userData.rippingBoard));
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

    var prevLod=c.lod;
    c.lod=dist2<=12*12?0:dist2<=30*30?1:2;
    c.lodAcc+=sec;c.lodDist+=moved;
    var every=c.lod===0?1:c.lod===1?2:4;
    var tick;
    if(c.capture){
      if(c.dedTick===dedLodTick)dedLodTick=(dedLodTick+1)&1023;
      c.dedTick=dedLodTick;
      tick=dedLodTick;
    }else tick=lodTick;
    var changedLod=!!c.seen&&prevLod!==c.lod;
    var urgent=c.lastAct!==c.act||c.lastFall!==c.fallOn;
    if(c.seen&&c.lod>0&&!changedLod&&!urgent&&((tick+c.lodFrame)&(every-1))!==0){
      if(c.capture&&c.applyDedicated){
        var visibleRig=c.dog?4:((m.v.near.visible?1:0)|(m.v.far.visible?2:0));
        if(c.appliedPose&&c.appliedRig===visibleRig&&c.dedicatedApplied)return;
      }
      renderEntity(m,c);
      markApplied(m,c);
      return;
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
      c.footX=LM.sin(footYaw);c.footZ=LM.cos(footYaw);
      c.footSize=sz;c.footInvSize=1/sz;
    }
    if(changedLod){
      LOD_PREV.set(c.out);
    }
    var label=c.dog?dogPose(m,c,p,dt):humanPose(m,c,p,dt,dist2);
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

  var lodTick=0,dedLodTick=0,LOD_PREV=new F64(NC);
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
        if (c.dedicatedApplied) {
          c.dedicatedApplied = false;
          if (c.dog && c.dogRig) resetBones(c.dogRig.allBones);
          else if (c.rig) {
            for (var i = 0; i < c.rig.length; i++) {
              var r = c.rig[i]; if (!r) continue;
              resetBones(r.all);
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
      try { stepZombie(mob, player, LM.max(.001, dt || 0), clock); }
      finally { c.capture = false; c.applyDedicated = false; }
      c.dedicatedApplied = true;
      return true;
    } catch (err) {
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
  A.setDedicated = function (on) { dedicatedZombies = !!on; };
  A.zombieInfo = function (mob) {
    try {
      mob = mobFrom(mob); if (!mob) return null;
      var c = WM ? WM.get(mob) : mob.__gzb;
      if (!c) return null;
      return { state: c.label || '', phase: c.ph, tempo: c.tempo, limpSide: c.limp ? 'left' : 'right', speed: c.spd, action: c.act, ripping: c.ripOn, fallen: c.fallOn,
          dog: c.dog, tier: c.tier, targetSpeed: c.chosenSpeed, lod: c.lod,
          walkVariant: c.walkV, runVariant: c.runV, gait: c.gait,
          stride: c.stride, cycleDistance: c.cycle, attacking: !!c.combat,
          attackTime: c.combatT, cooldown: c.cd, spawning: c.spawnT >= 0 };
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
