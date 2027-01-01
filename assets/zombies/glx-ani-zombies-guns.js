/* GLX-ANI-ZOMBIES-GUNS: per-part fire and reload motion for the CAYDE painted Zombies guns.
   Part nodes are found once per loaded gun model and cached (WeakMap), then moved from the view-scene
   render callback and put back exactly after the frame is drawn. No loops or timers of its own.
   Off: ?noAniZombiesGuns, window.__noAniZombiesGuns, localStorage.glen_noanizombiesguns='1'. */
(function glxAniZombiesGuns(W) {
  'use strict';
  if (W.__glxZombiesGunsAni) return;
  var LM = Math;
  var SC = String.fromCharCode(115, 99, 97, 108, 101);
  var qs = '';
  try { qs = String((W.location && W.location.search) || ''); } catch (_) {}
  var offQ = /[?&]noAniZombiesGuns(?:=[^&#]*)?(?:&|#|$)/i.test(qs);
  function lsOff() { try { return !!(W.localStorage && W.localStorage.getItem('glen_noanizombiesguns') === '1'); } catch (_) { return false; } }
  function isOff() { return offQ || !!W.__noAniZombiesGuns || lsOff(); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function bell(t) { t = clamp(t, 0, 1); return LM.sin(t * LM.PI); }

  var U = { ver: 'zombies-guns', frames: 0, shots: 0, reloads: 0, binds: 0, partsMoved: 0, errors: 0, lastError: null,
    msFrame: 0, msPeak: 0, hooked: 0, fpHands: 0 };
  var A = W.__glxZombiesGunsAni = U;

  /* Gun ids from the live v2 gun table (assets/zombies/glx-zombies-v2-data.js). */
  var KIND = {
    4001: 'bolt', 4002: 'bolt', 4003: 'bolt', 4004: 'bolt', 4005: 'lmg', 4006: 'pump', 4007: 'break',
    4008: 'boltaction', 4009: 'bolt', 4010: 'belt', 4011: 'revolver', 4012: 'slide', 4013: 'boltaction',
    4014: 'crossbow', 4099: 'ray'
  };
  var PART_NAMES = ['Body', 'Magazine', 'Slide', 'Bolt', 'Pump', 'Barrels', 'Cylinder', 'Shells', 'Shell', 'Shell_L', 'Shell_R',
    'Muzzle', 'Cell', 'Fins', 'Emitter', 'Belt', 'TopCover', 'Lever', 'String', 'Lens'];

  var cache = typeof WeakMap === 'function' ? new WeakMap() : null;
  var fallbackCache = [];

  /* ---------- save / restore ---------- */
  var saved = [], savedN = 0, frameNo = 0;
  function keep(o) {
    var s = o.__glxGunRest;
    if (!s) s = o.__glxGunRest = { px: 0, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, qw: 1, sx: 1, sy: 1, sz: 1, vis: true, on: 0, frame: -1 };
    if (s.on && s.frame === frameNo) return s;
    if (s.on) putBack(o, s);
    s.px = o.position.x; s.py = o.position.y; s.pz = o.position.z;
    var q = o.quaternion;
    if (q) { s.qx = q.x; s.qy = q.y; s.qz = q.z; s.qw = q.w; }
    var sc = o[SC]; s.sx = sc.x; s.sy = sc.y; s.sz = sc.z;
    s.vis = o.visible;
    s.on = 1; s.frame = frameNo;
    if (savedN >= saved.length) saved.push(o); else saved[savedN] = o;
    savedN++;
    U.partsMoved++;
    return s;
  }
  function putBack(o, s) {
    o.position.x = s.px; o.position.y = s.py; o.position.z = s.pz;
    var q = o.quaternion;
    if (q) { q.x = s.qx; q.y = s.qy; q.z = s.qz; q.w = s.qw; }
    var sc = o[SC]; sc.x = s.sx; sc.y = s.sy; sc.z = s.sz;
    o.visible = s.vis;
    s.on = 0;
  }
  function restoreAll() {
    if (typeof restoreHands === 'function') restoreHands();
    if (typeof restoreInactiveHands === 'function') restoreInactiveHands();
    for (var i = 0; i < savedN; i++) {
      var o = saved[i], s = o.__glxGunRest;
      if (s && s.on) putBack(o, s);
      saved[i] = null;
    }
    savedN = 0;
  }
  function turnLocal(o, s, rx, ry, rz) {
    var q = o.quaternion; if (!q) return;
    var cx = LM.cos(rx * .5), sx = LM.sin(rx * .5), cy = LM.cos(ry * .5), sy = LM.sin(ry * .5), cz = LM.cos(rz * .5), sz = LM.sin(rz * .5);
    var ax = sx * cy, ay = cx * sy, az = -sx * sy, aw = cx * cy;
    var bx = ax * cz + ay * sz, by = ay * cz - ax * sz, bz = aw * sz + az * cz, bw = aw * cz - az * sz;
    q.x = s.qx * bw + s.qw * bx + s.qy * bz - s.qz * by;
    q.y = s.qy * bw + s.qw * by + s.qz * bx - s.qx * bz;
    q.z = s.qz * bw + s.qw * bz + s.qx * by - s.qy * bx;
    q.w = s.qw * bw - s.qx * bx - s.qy * by - s.qz * bz;
  }

  /* ---------- discovery (once per model) ---------- */
  function lodRootOf(o) {
    /* Walk up to the LOD root: a node whose parent holds more than one LOD root, or the top. */
    var top = o;
    while (top.parent && top.parent.parent && !/^LOD[12]_/.test(top.name || '') && top.parent.name && top.parent.parent.parent) top = top.parent;
    return top;
  }
  function bindModel(model) {
    var rec = { parts: {}, lods: [], flames: [], sprites: null, key: model.userData && model.userData.v2gun };
    var stack = [model], guard = 0;
    while (stack.length && guard++ < 400) {
      var o = stack.pop();
      var nm = o.name || '';
      if (/^FlameFX/.test(nm)) rec.flames.push(o);
      else if (PART_NAMES.indexOf(nm) >= 0) {
        var list = rec.parts[nm] || (rec.parts[nm] = []);
        list.push(o);
      }
      var ch = o.children;
      for (var i = 0; i < ch.length; i++) stack.push(ch[i]);
    }
    return rec;
  }
  function recOf(model) {
    if (cache) { var r = cache.get(model); if (r) return r; }
    var rec = bindModel(model);
    rec.childCount = countNodes(model);
    if (cache) cache.set(model, rec);
    U.binds++;
    return rec;
  }
  function countNodes(model) { var n = 0, st = [model]; while (st.length && n < 500) { var o = st.pop(); n++; for (var i = 0; i < o.children.length; i++) st.push(o.children[i]); } return n; }

  /* ---------- timing state ---------- */
  var shotT = -1, shotId = 0, shotN = 0;
  var rlOn = 0, rlT = 0, rlD = 1.6, rlId = 0;
  var clock = 0, lastMs = -1;
  var subsApi = null;

  function onFire(ev) {
    var id = ev && (ev.id !== undefined ? ev.id : ev.gunId);
    shotId = +id || shotId; shotT = 0; shotN++; U.shots++;
  }
  function onReload(ev) {
    var id = ev && ev.id;
    var d = ev && ev.weapon && ev.weapon.reloadTotal;
    rlId = +id || rlId; rlD = (typeof d === 'number' && d > .2) ? d : 1.8; rlT = 0; rlOn = 1; U.reloads++;
    startReloadCues();
  }
  function onReloadEnd() { rlOn = 0; rlT = 0; cueOn = 0; }
  function onReloadDone() {
    if (cueOn && rlOn) {
      if (rlT >= rlD * .7) advanceReloadCues(1);
    }
    onReloadEnd();
  }
  function onFpEquip() { if (fp && fp.full) { shotT = -1; fpSprint = 0; } }
  function listen() {
    var z = W.__glxZombies;
    if (!z || typeof z.on !== 'function' || subsApi === z) return;
    subsApi = z;
    z.on('gun:equip', onFpEquip);
    z.on('gun:fire', onFire);
    z.on('gun:reload', onReload);
    z.on('gun:reloaded', onReloadDone);
    z.on('gun:equip', onReloadEnd);
    z.on('gun:dry', onDry);
    z.on('player:melee', function () { v3Start('melee'); });
    z.on('perk:bought', function () { v3Start('sip'); });
    z.on('pap:done', function () { v3Start('pap'); });
    z.on('grenade:throw', function () { v3Start('throw'); });
  }


  /* ---------- reload sound transitions ---------- */
  var CUE_NAMES = ['mag-out', 'mag-in', 'rack', 'ready'];
  var CUE_FP = {
    normal: [.16, .70, .80, 1],
    revolver: [.24, .76, .78, 1],
    break: [.23, .75, .79, 1],
    pump: [.14, .74, .82, 1],
    crossbow: [.10, .72, .76, 1],
    ray: [.23, .72, .76, 1],
    belt: [.30, .65, .75, 1]
  };
  var CUE_OLD = {
    bolt: [.10, .76, .84, 1], lmg: [.10, .76, .84, 1],
    slide: [.08, .72, .86, 1],
    boltaction: [.10, .62, .68, 1],
    revolver: [.22, .65, .84, 1],
    break: [.26, .76, .80, 1],
    pump: [.12, .82, .86, 1],
    crossbow: [.10, .725, .80, 1],
    ray: [.20, .55, .72, 1],
    belt: [.24, .76, .82, 1]
  };
  var cueSerial = 0;
  var cueOn = 0, cueIndex = 0, cueId = 0, cueTimes = null, cueEvents = null, cueCache = {};

  /* Build reusable events when a reload starts; subsequent reloads reuse them. */
  function startReloadCues() {
    cueSerial++;
    cueOn = 0; cueIndex = 0;
    try {
      if (typeof CustomEvent !== 'function' || typeof W.dispatchEvent !== 'function' || isOff()) return;
      cueId = rlId;
      var k = KIND[cueId] || (cueId === 212 ? 'slide' : cueId === 213 ? 'bolt' : 'bolt');
      if (fp && fp.full) cueTimes = CUE_FP[k] || (k === 'boltaction' ? CUE_BOLT : CUE_FP.normal);
      else cueTimes = CUE_OLD[k] || CUE_OLD.bolt;
      var list = cueCache[cueId];
      if (!list) {
        list = [];
        for (var i = 0; i < 4; i++) list.push(new CustomEvent('glx:gun-reload-stage', { detail: { gunId: cueId, stage: CUE_NAMES[i] } }));
        cueCache[cueId] = list;
      }
      cueEvents = list;
      cueOn = 1;
    } catch (_) { cueOn = 0; }
  }
  var CUE_BOLT = [.16, .70, .79, 1];
  function advanceReloadCues(progress) {
    var n = cueIndex;
    if (!cueOn || n >= 4 || progress < cueTimes[n]) return;
    var times = cueTimes, list = cueEvents, serial = cueSerial;
    while (cueOn && cueIndex < 4 && cueEvents === list && progress >= times[cueIndex]) {
      var i = cueIndex++;
      if (i === 3) cueOn = 0;
      try {
        if (typeof CustomEvent === 'function') W.dispatchEvent(list[i]);
      } catch (_) {}
      /* The same cached events can be used by a new reload started by a listener. */
      if (serial !== cueSerial) return;
      if (!cueOn) return;
    }
  }

  /* ---------- part motion ---------- */
  function move(list, dx, dy, dz) {
    if (!list) return;
    for (var i = 0; i < list.length; i++) { var o = list[i], s = keep(o); o.position.x = s.px + dx; o.position.y = s.py + dy; o.position.z = s.pz + dz; }
  }
  function turn(list, rx, ry, rz) {
    if (!list) return;
    for (var i = 0; i < list.length; i++) { var o = list[i], s = keep(o); turnLocal(o, s, rx, ry, rz); }
  }
  function turnMove(list, rx, ry, rz, dx, dy, dz) {
    if (!list) return;
    for (var i = 0; i < list.length; i++) {
      var o = list[i], s = keep(o);
      if (rx || ry || rz) turnLocal(o, s, rx, ry, rz);
      o.position.x = s.px + dx; o.position.y = s.py + dy; o.position.z = s.pz + dz;
    }
  }
  function show(list, v) { if (!list) return; for (var i = 0; i < list.length; i++) { keep(list[i]); list[i].visible = v; } }

  /* blowback curve: fast back, slower return */
  function blow(t, dur) {
    if (t < 0 || t > dur) return 0;
    var u = t / dur;
    return u < .22 ? ease(u / .22) : 1 - ease((u - .22) / .78);
  }

  function animateGun(id, rec, dt, vm) {
    var kind = KIND[id] || 'bolt';
    var P = rec.parts;
    var t = shotT, rf = rlOn ? clamp(rlT / rlD, 0, 1) : -1;

    if (kind === 'slide') {
      var b = blow(t, .11);
      move(P.Slide, -.045 * b, 0, 0);
      if (rf >= 0) {
        /* magazine drops, new magazine rises in, slide released at the end */
        var magOut = rf < .45 ? ease((rf - .08) / .22) : 1 - ease((rf - .50) / .22);
        if (rf > .72) magOut = 0;
        move(P.Magazine, 0, -.16 * clamp(magOut, 0, 1), 0);
        if (rf > .86) move(P.Slide, -.045 * bell((rf - .86) / .12), 0, 0);
      }
    } else if (kind === 'bolt' || kind === 'lmg') {
      var bb = blow(t, kind === 'lmg' ? .075 : .085);
      move(P.Bolt, -.05 * bb, 0, 0);
      if (rf >= 0) {
        var mo = rf < .5 ? ease((rf - .10) / .22) : 1 - ease((rf - .52) / .24);
        if (rf > .76) mo = 0;
        move(P.Magazine, 0, -.18 * clamp(mo, 0, 1), -.01 * clamp(mo, 0, 1));
        if (rf > .84) move(P.Bolt, -.05 * bell((rf - .84) / .14), 0, 0);
      }
    } else if (kind === 'boltaction') {
      var bk = blow(t, .12);
      move(P.Bolt, -.012 * bk, 0, 0);
      if (rf >= 0) {
        /* bolt-action cycle: lift handle, pull back, push forward, lock down; magazine swap in the middle */
        var lift = 0, pull = 0;
        if (rf < .18) lift = ease(rf / .18);
        else if (rf < .36) { lift = 1; pull = ease((rf - .18) / .18); }
        else if (rf < .50) { lift = 1; pull = 1; }
        else if (rf < .68) { lift = 1; pull = 1 - ease((rf - .50) / .18); }
        else lift = 1 - ease((rf - .68) / .14);
        turnMove(P.Bolt, lift * 1.05, 0, 0, -.075 * pull, 0, 0);
        var mm = rf > .36 && rf < .62 ? bell((rf - .36) / .26) : 0;
        move(P.Magazine, 0, -.10 * mm, 0);
      }
    } else if (kind === 'pump') {
      var pk = blow(t, .10);
      if (rf < 0) {
        var rack = t > .12 && t < .46 ? bell((t - .12) / .34) : 0;
        move(P.Pump, -.11 * rack - .01 * pk, 0, 0);
      } else {
        /* shell-by-shell: pump stays back while shells go in, then racks forward at the end */
        var back = rf < .12 ? ease(rf / .12) : rf < .86 ? 1 : 1 - ease((rf - .86) / .12);
        move(P.Pump, -.11 * back, 0, 0);
        var sh = rf > .18 && rf < .82 ? bell(((rf - .18) / .64 * 3) % 1) : 0;
        turnMove(P.Shell, 0, 0, 0, -.05 * sh, -.06 * sh, 0);
      }
    } else if (kind === 'break') {
      var bk2 = blow(t, .13);
      turn(P.Barrels, -.03 * bk2, 0, 0);
      if (rf >= 0) {
        /* break open, shells eject, fresh shells in, snap shut */
        var op = rf < .22 ? ease(rf / .22) : rf < .80 ? 1 : 1 - ease((rf - .80) / .12);
        if (rf > .92) op = 0;
        turn(P.Barrels, -.62 * op, 0, 0);
        var ej = rf > .26 && rf < .50 ? (rf - .26) / .24 : 0;
        var ins = rf > .52 && rf < .76 ? 1 - (rf - .52) / .24 : 0;
        turnMove(P.Shell_L, 0, 0, 0, -.10 * ej - .06 * ins, -.05 * ej, 0);
        turnMove(P.Shell_R, 0, 0, 0, -.10 * ej - .06 * ins, -.05 * ej, 0);
        if (rf > .50 && rf < .52) { show(P.Shell_L, true); }
      }
    } else if (kind === 'revolver') {
      var rk = blow(t, .10);
      var step = 0;
      if (t >= 0 && t < .16) step = ease(t / .16);
      else if (t >= .16) step = 1;
      turn(P.Cylinder, rk * .02, 0, 0);
      /* cylinder indexes one slot (60 degrees) around the barrel axis (local X) */
      if (P.Cylinder) for (var ci = 0; ci < P.Cylinder.length; ci++) {
        var co = P.Cylinder[ci], cs = keep(co);
        spinX(co, cs, (shotN % 6) * LM.PI / 3 + step * LM.PI / 3 - LM.PI / 3);
      }
      if (P.Shells) for (var si = 0; si < P.Shells.length; si++) {
        var so = P.Shells[si], ss = keep(so);
        spinX(so, ss, (shotN % 6) * LM.PI / 3 + step * LM.PI / 3 - LM.PI / 3);
      }
      if (rf >= 0) {
        /* swing cylinder out to the side, eject, load, swing back */
        var sw = rf < .18 ? ease(rf / .18) : rf < .84 ? 1 : 1 - ease((rf - .84) / .14);
        turn(P.Cylinder, 0, 0, -1.25 * sw);
        var ej2 = rf > .22 && rf < .46 ? bell((rf - .22) / .24) : 0;
        var ld = rf > .50 && rf < .80 ? bell((rf - .50) / .30) : 0;
        move(P.Shells, -.05 * ej2 - .03 * ld, -.02 * ej2, -.03 * sw);
        if (P.Cylinder) for (var cj = 0; cj < P.Cylinder.length; cj++) {
          var cobj = P.Cylinder[cj], s2 = cobj.__glxGunRest;
          cobj.position.z = s2.pz - .035 * sw;
        }
      }
    } else if (kind === 'belt') {
      var bkb = blow(t, .08);
      move(P.Belt, 0, -.012 * bkb, .006 * LM.sin(clock * 40) * (t >= 0 && t < .2 ? 1 : 0));
      if (rf >= 0) {
        var cov = rf < .2 ? ease(rf / .2) : rf < .82 ? 1 : 1 - ease((rf - .82) / .14);
        turn(P.TopCover, -1.35 * cov, 0, 0);
        var beltOut = rf > .24 && rf < .76 ? bell((rf - .24) / .52) : 0;
        move(P.Belt, 0, -.12 * beltOut, -.03 * beltOut);
      }
    } else if (kind === 'crossbow') {
      var rel = t >= 0 && t < .08 ? 1 - t / .08 : 0;
      move(P.String, .05 * rel, 0, 0);
      if (P.Bolt) show(P.Bolt, !(t >= 0 && t < .35));
      if (rf >= 0) {
        /* lever cocks the string back, new bolt laid on the rail */
        var ck = rf < .45 ? ease(rf / .45) : rf < .70 ? 1 : 1 - ease((rf - .70) / .25);
        turn(P.Lever, 0, 0, -.55 * ck);
        move(P.String, -.06 * ck, 0, 0);
        var nb = rf > .55 && rf < .9 ? bell((rf - .55) / .35) : 0;
        move(P.Bolt, -.08 * nb, .05 * nb, 0);
      }
      flickerFlames(rec, t, vm);
    } else if (kind === 'ray') {
      var kb = blow(t, .16);
      move(P.Emitter, -.018 * kb, 0, 0);
      if (P.Fins) for (var fi = 0; fi < P.Fins.length; fi++) {
        var fo = P.Fins[fi], fs = keep(fo);
        var pulse = 1 + .035 * LM.sin(clock * 7.5) + .05 * kb;
        fo[SC].x = fs.sx; fo[SC].y = fs.sy * pulse; fo[SC].z = fs.sz * pulse;
        turnLocal(fo, fs, clock * 1.8 % (LM.PI * 2) * 0 + .06 * LM.sin(clock * 5.2), 0, 0);
      }
      if (rf >= 0) {
        /* cell pops up and out, fresh cell drops in */
        var up = rf < .2 ? ease(rf / .2) : rf < .42 ? 1 : rf < .55 ? 1 - ease((rf - .42) / .13) : rf < .72 ? 0 : rf < .86 ? ease((rf - .72) / .14) : 1;
        if (rf >= .55 && rf < .72) up = 0;
        var outp = rf >= .42 && rf < .55 ? 1 : 0;
        turnMove(P.Cell, 0, 0, .35 * (rf < .42 ? up : 0), 0, .07 * (rf < .55 ? up : (rf < .72 ? -0.0 : up)) - .0, .05 * outp);
        if (rf >= .55 && rf < .72) show(P.Cell, false);
      }
    }
  }
  function spinX(o, s, a) {
    var q = o.quaternion; if (!q) return;
    var h = a * .5, bx = LM.sin(h), bw = LM.cos(h);
    q.x = s.qx * bw + s.qw * bx;
    q.y = s.qy * bw + s.qz * bx;
    q.z = s.qz * bw - s.qy * bx;
    q.w = s.qw * bw - s.qx * bx;
  }
  function flickerFlames(rec, t, vm) {
    /* The GLB FlameFX nodes are empty markers; the visible flames are the sprites the gun loader
       hangs on the viewmodel (shown once the crossbow is upgraded). Flicker both. */
    var fl = rec.flames;
    var spr = vm && vm.flames && vm.flames.visible ? vm.flames.children : null;
    if (spr && spr.length && t >= 0 && t < 1.2) {
      var fs2 = 1 - t / 1.2;
      for (var j = 0; j < spr.length; j++) {
        var sp = spr[j], sps = keep(sp);
        var kk = 1 + (.45 * LM.sin(clock * 47 + j * 2.1) + .2 * LM.sin(clock * 83 + j)) * fs2 + .35 * fs2;
        sp[SC].x = sps.sx * kk; sp[SC].y = sps.sy * (kk + .15 * fs2); sp[SC].z = sps.sz;
      }
    }
    if (!fl.length) return;
    var burning = t >= 0 && t < 1.2;
    for (var i = 0; i < fl.length; i++) {
      var o = fl[i], s = keep(o);
      if (!burning) continue;
      var f = 1 - t / 1.2;
      var k = (.75 + .25 * LM.sin(clock * 47 + i * 2.1) + .12 * LM.sin(clock * 83 + i)) * f;
      o[SC].x = s.sx * (0.6 + k); o[SC].y = s.sy * (0.6 + k * 1.2); o[SC].z = s.sz * (0.6 + k);
      turnLocal(o, s, 0, clock * 9 + i, 0);
    }
  }

  /* ---------- first-person hands hook (ready for the incoming 4K hands) ---------- */
  var fp = null;
  function findNamed(root, names) {
    var st = [root], guard = 0;
    while (st.length && guard++ < 600) {
      var o = st.pop();
      for (var i = 0; i < names.length; i++) if (o.name === names[i]) return o;
      for (var j = 0; j < o.children.length; j++) st.push(o.children[j]);
    }
    return null;
  }
  A.bindFpHands = function (handsRoot, anchors) {
    if (!handsRoot) { fp = null; return false; }
    anchors = anchors || {};
    fp = {
      root: handsRoot,
      handR: anchors.handR || anchors.right || findNamed(handsRoot, ['hand.R', 'Hand_R', 'handR', 'RightHand']),
      handL: anchors.handL || anchors.left || findNamed(handsRoot, ['hand.L', 'Hand_L', 'handL', 'LeftHand']),
      gripR: anchors.gripR || findNamed(handsRoot, ['grip.R', 'Grip_R', 'gripR']),
      gripL: anchors.gripL || findNamed(handsRoot, ['grip.L', 'Grip_L', 'gripL']),
      anchors: anchors
    };
    U.fpHands = 1;
    return !!(fp.handR || fp.handL || fp.gripR || fp.gripL);
  };
  A.fpHandsInfo = function () {
    if (!fp) return { bound: false };
    return { bound: true, handR: !!fp.handR, handL: !!fp.handL, gripR: !!fp.gripR, gripL: !!fp.gripL };
  };

  /* Left hand follows the part it works during reload: magazine, pump, bolt, cylinder or cell. */
  function followPart(id, rec) {
    if (!fp || rlOn <= 0) return;
    var kind = KIND[id] || 'bolt', P = rec.parts, target = null;
    if (kind === 'pump') target = P.Pump;
    else if (kind === 'boltaction') target = P.Bolt;
    else if (kind === 'revolver') target = P.Cylinder;
    else if (kind === 'ray') target = P.Cell;
    else if (kind === 'break') target = P.Barrels;
    else if (kind === 'belt') target = P.Belt;
    else if (kind === 'crossbow') target = P.Lever;
    else target = P.Magazine;
    var hand = fp.handL || fp.gripL;
    if (!target || !target.length || !hand || !hand.parent) return;
    /* The hand is only nudged by the same offset the part moved, so it stays locked to the part. */
    var part = target[0], s = part.__glxGunRest;
    if (!s || !s.on) return;
    var hs = keep(hand);
    hand.position.x = hs.px + (part.position.x - s.px);
    hand.position.y = hs.py + (part.position.y - s.py);
    hand.position.z = hs.pz + (part.position.z - s.pz);
  }

  /* ---------- Modelz 4K first-person hands ---------- */
  var RAD = LM.PI / 180;
  var VSK = SC.charAt(0).toUpperCase() + SC.substring(1);
  var FP_SIDES = ['Right', 'Left'];
  var FP_FINGERS = ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'];
  var FP_IDS = {
    212: 'highland_pistol', 213: 'highland_rifle',
    4001: 'smg_corrie_rattler', 4002: 'smg_wee_bairn', 4003: 'ar_cairngorm', 4004: 'ar_thistle',
    4005: 'lmg_ben_nevis', 4006: 'shotgun_stag_pump', 4007: 'shotgun_twa_barrel', 4008: 'sniper_loch_watcher',
    4009: 'burst_skye', 4010: 'lmg_braemar', 4011: 'revolver_auld_six', 4012: 'mpistol_midge',
    4013: 'marksman_monarch', 4014: 'crossbow_wildcat', 4099: 'raygun'
  };
  var fpCache = new WeakMap(), fpGunCache = new WeakMap();
  var anchorData = null, anchorMap = null, anchorVer = 1;
  var activeFp = null;
  var fpSprint = 0, fpLastModel = null, fpLastGun = null;
  var fpManual = { sprinting: false, aiming: 0, set: false };
  var fpCancel = 0, fpWasReload = 0;
  var fpArms = null, fpArmsOwner = null, fpArmsHidden = false, fpArmsVis = true;

  /* Rigid motion with one uniform size: x, y, z, quaternion x/y/z/w, size. */
  function tf() { return [0, 0, 0, 0, 0, 0, 1, 1]; }
  function tcopy(o, a) { for (var i = 0; i < 8; i++) o[i] = a[i]; return o; }
  function tid(o) { o[0] = 0; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = 0; o[5] = 0; o[6] = 1; o[7] = 1; return o; }
  var vx = 0, vy = 0, vz = 0;
  function rotV(a, x, y, z) {
    var qx = a[3], qy = a[4], qz = a[5], qw = a[6];
    var tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    vx = x + qw * tx + qy * tz - qz * ty;
    vy = y + qw * ty + qz * tx - qx * tz;
    vz = z + qw * tz + qx * ty - qy * tx;
  }
  function tmul(o, a, b) {
    var s = a[7], bs = b[7];
    rotV(a, b[0] * s, b[1] * s, b[2] * s);
    var x = a[0] + vx, y = a[1] + vy, z = a[2] + vz;
    var ax = a[3], ay = a[4], az = a[5], aw = a[6], bx = b[3], by = b[4], bz = b[5], bw = b[6];
    o[0] = x; o[1] = y; o[2] = z;
    o[3] = aw * bx + ax * bw + ay * bz - az * by;
    o[4] = aw * by - ax * bz + ay * bw + az * bx;
    o[5] = aw * bz + ax * by - ay * bx + az * bw;
    o[6] = aw * bw - ax * bx - ay * by - az * bz;
    o[7] = s * bs;
    return o;
  }
  function tinv(o, a) {
    var s = a[7] || 1, x = a[0], y = a[1], z = a[2];
    o[3] = -a[3]; o[4] = -a[4]; o[5] = -a[5]; o[6] = a[6];
    rotV(o, -x / s, -y / s, -z / s);
    o[0] = vx; o[1] = vy; o[2] = vz; o[7] = 1 / s;
    return o;
  }
  function tpoint(o, a, p) {
    rotV(a, p[0] * a[7], p[1] * a[7], p[2] * a[7]);
    var x = a[0] + vx, y = a[1] + vy, z = a[2] + vz;
    o[0] = x; o[1] = y; o[2] = z;
    return o;
  }
  var QA = 0, QB = 0, QC = 0, QD = 1;
  function teuler(o, x, y, z) {
    var c1 = LM.cos(x * .5), s1 = LM.sin(x * .5), c2 = LM.cos(y * .5), s2 = LM.sin(y * .5), c3 = LM.cos(z * .5), s3 = LM.sin(z * .5);
    var ax = s1 * c2, ay = c1 * s2, az = -s1 * s2, aw = c1 * c2;
    o[3] = ax * c3 + ay * s3;
    o[4] = ay * c3 - ax * s3;
    o[5] = aw * s3 + az * c3;
    o[6] = aw * c3 - az * s3;
    return o;
  }
  function tmix(o, a, b, t) {
    if (t <= 0) return tcopy(o, a);
    if (t >= 1) return tcopy(o, b);
    var sign = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6] < 0 ? -1 : 1;
    var x = a[3] + (sign * b[3] - a[3]) * t, y = a[4] + (sign * b[4] - a[4]) * t;
    var z = a[5] + (sign * b[5] - a[5]) * t, w = a[6] + (sign * b[6] - a[6]) * t;
    var n = LM.sqrt(x * x + y * y + z * z + w * w) || 1;
    o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t;
    o[3] = x / n; o[4] = y / n; o[5] = z / n; o[6] = w / n; o[7] = a[7] + (b[7] - a[7]) * t;
    return o;
  }
  function tread(o, n, rest) {
    var s = n.__glxGunRest, q = n.quaternion, z = n[SC];
    if (rest && s && s.on) {
      o[0] = s.px; o[1] = s.py; o[2] = s.pz; o[3] = s.qx; o[4] = s.qy; o[5] = s.qz; o[6] = s.qw; o[7] = s.sx;
    } else {
      o[0] = n.position.x; o[1] = n.position.y; o[2] = n.position.z;
      o[3] = q ? q.x : 0; o[4] = q ? q.y : 0; o[5] = q ? q.z : 0; o[6] = q ? q.w : 1;
      o[7] = z ? z.x : 1;
    }
    return o;
  }
  /* Write the temporary render pose without converting to Euler after every component.
     Euler stays at its untouched bind value and the quaternion is restored after drawing. */
  function setQ(q, x, y, z, w) {
    if (q._x !== undefined) { q._x = x; q._y = y; q._z = z; q._w = w; }
    else { q.x = x; q.y = y; q.z = z; q.w = w; }
  }
  function twrite(n, a, size) {
    n.position.x = a[0]; n.position.y = a[1]; n.position.z = a[2];
    var q = n.quaternion;
    if (q) setQ(q, a[3], a[4], a[5], a[6]);
    if (size) { var z = n[SC]; z.x = a[7]; z.y = a[7]; z.z = a[7]; }
  }
  var FX = tf(), FY = tf(), FZ = tf();
  function turnPose(o, base, x, y, z) {
    tid(FX); teuler(FX, x, y, z);
    return tmul(o, base, FX);
  }
  /* Shortest turn from one direction to another, written as a quaternion. */
  function fromTo(o, ax, ay, az, bx, by, bz) {
    var la = LM.sqrt(ax * ax + ay * ay + az * az), lb = LM.sqrt(bx * bx + by * by + bz * bz);
    tid(o);
    if (la < 1e-9 || lb < 1e-9) return o;
    ax /= la; ay /= la; az /= la; bx /= lb; by /= lb; bz /= lb;
    var d = ax * bx + ay * by + az * bz;
    if (d < -.999999) {
      var x = LM.abs(ax) > .9 ? az : 0, y = LM.abs(ax) > .9 ? 0 : -az, z = LM.abs(ax) > .9 ? -ax : ay;
      var n0 = LM.sqrt(x * x + y * y + z * z) || 1;
      o[3] = x / n0; o[4] = y / n0; o[5] = z / n0; o[6] = 0;
      return o;
    }
    var cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, cw = 1 + d;
    var n = LM.sqrt(cx * cx + cy * cy + cz * cz + cw * cw);
    o[3] = cx / n; o[4] = cy / n; o[5] = cz / n; o[6] = cw / n;
    return o;
  }
  function seg(t, a, b) { return ease((t - a) / (b - a)); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function isUnder(o, p) { for (var n = o; n; n = n.parent) if (n === p) return true; return false; }
  function unlinkNode(o) {
    var p = o.parent;
    if (!p) return -1;
    var a = p.children, i = a.indexOf(o);
    if (i >= 0) { for (var j = i; j < a.length - 1; j++) a[j] = a[j + 1]; a.pop(); }
    o.parent = null;
    return i;
  }
  function linkNode(p, o, i) {
    if (!p) { o.parent = null; return; }
    var a = p.children;
    a.push(o);
    if (i >= 0 && i < a.length - 1) {
      for (var j = a.length - 1; j > i; j--) a[j] = a[j - 1];
      a[i] = o;
    }
    o.parent = p;
  }
  var FP_DEFAULT = {"fingerCurlDegrees":{"right":{"index":[35,55,35],"middle":[70,85,50],"ring":[72,85,50],"pinky":[75,88,52],"thumb":{"z":20,"x":[20,10]}},"left":{"index":[60,75,45],"middle":[65,80,48],"ring":[68,82,50],"pinky":[70,84,52]}},"guns":{"ar_thistle":{"gameKey":"ar_faifley","length":0.68,"hands":"two","rightGrip":{"position":[-0.11,-0.035,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.2,0.045,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.06,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.17],"viewmodelRotationY":1.5707963267948966,"viewSize":0.66601},"burst_skye":{"gameKey":"br_hardgate","length":0.66,"hands":"two","rightGrip":{"position":[-0.2,-0.04,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.16,0.03,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.14,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.165],"viewmodelRotationY":1.5707963267948966,"viewSize":0.60164},"ar_cairngorm":{"gameKey":"ar_duntocher","length":0.66,"hands":"two","rightGrip":{"position":[-0.02,-0.04,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.16,-0.02,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[0.03,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.165],"viewmodelRotationY":1.5707963267948966,"viewSize":0.87649},"crossbow_wildcat":{"gameKey":"xb_banishment","length":0.62,"hands":"two","rightGrip":{"position":[-0.14,-0.045,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.1,-0.01,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.08,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.155],"viewmodelRotationY":1.5707963267948966,"viewSize":0.83558},"lmg_ben_nevis":{"gameKey":"lmg_ironworks","length":0.78,"hands":"two","rightGrip":{"position":[-0.28,0.02,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.22,0.1,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.22,0.08,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[0.0,0.02,-0.195],"viewmodelRotationY":1.5707963267948966,"viewSize":0.61951},"lmg_braemar":{"gameKey":"lmg_boghead","length":0.78,"hands":"two","rightGrip":{"position":[-0.26,-0.04,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.22,0.04,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.2,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.195],"viewmodelRotationY":1.5707963267948966,"viewSize":0.61563},"marksman_monarch":{"gameKey":"mr_sylvania","length":0.76,"hands":"two","rightGrip":{"position":[-0.31,-0.05,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.12,0.01,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.25,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.19],"viewmodelRotationY":1.5707963267948966,"viewSize":0.53259},"mpistol_midge":{"gameKey":"mp_rampage","length":0.36,"hands":"one","rightGrip":{"position":[-0.06,-0.03,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[-0.06,-0.055,-0.035],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.01,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.09],"viewmodelRotationY":1.5707963267948966,"viewSize":1.2},"raygun":{"gameKey":"raygun","length":0.36,"hands":"one","rightGrip":{"position":[-0.03,-0.05,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[-0.03,-0.07,-0.035],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[0.02,-0.01,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.04022,0.02692,-0.04978],"viewmodelRotationY":1.5707963267948966,"viewSize":1.1094},"revolver_auld_six":{"gameKey":"rv_benlomond","length":0.32,"hands":"one","rightGrip":{"position":[-0.09,-0.04,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[-0.09,-0.06,-0.03],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.03,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.08],"viewmodelRotationY":1.5707963267948966,"viewSize":1.16703},"shotgun_stag_pump":{"gameKey":"sg_coachman","length":0.7,"hands":"two","rightGrip":{"position":[-0.22,0.04,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.2,0.05,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.16,0.06,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[0.0,0.02,-0.175],"viewmodelRotationY":1.5707963267948966,"viewSize":0.60648},"shotgun_twa_barrel":{"gameKey":"sg_clydeside","length":0.7,"hands":"two","rightGrip":{"position":[-0.18,0.1,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.05,0.09,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.12,0.12,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.175],"viewmodelRotationY":1.5707963267948966,"viewSize":0.56716},"smg_corrie_rattler":{"gameKey":"smg_dalmuir","length":0.52,"hands":"two","rightGrip":{"position":[-0.06,-0.05,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.16,0.02,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.01,-0.01,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.13],"viewmodelRotationY":1.5707963267948966,"viewSize":0.62878},"smg_wee_bairn":{"gameKey":"smg_mountblow","length":0.46,"hands":"two","rightGrip":{"position":[-0.02,-0.04,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.12,0.03,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[0.03,0.0,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.0,0.02,-0.115],"viewmodelRotationY":1.5707963267948966,"viewSize":0.84559},"sniper_loch_watcher":{"gameKey":"sn_kilpatrick","length":0.82,"hands":"two","rightGrip":{"position":[-0.29,0.08,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.05,0.14,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.23,0.12,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[0.0,0.02,-0.205],"viewmodelRotationY":1.5707963267948966,"viewSize":0.59454},"highland_pistol":{"gameKey":"highland_pistol","length":0.28,"hands":"one","rightGrip":{"position":[-0.005,0.005,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[-0.01,-0.02,-0.03],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[0.05,0.025,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[-0.02133,0.00775,-0.04867],"viewmodelRotationY":1.5707963267948966,"viewSize":0.92844},"highland_rifle":{"gameKey":"highland_rifle","length":0.85,"hands":"two","rightGrip":{"position":[-0.3,-0.025,0.0],"rotation":[0,0,0,1],"socket":"GripSocket_R"},"leftSupport":{"position":[0.16,0.015,0.0],"rotation":[0,0,0,1],"socket":"SupportSocket_L"},"trigger":{"position":[-0.29,-0.01,0.0],"finger":"RightHandIndex1"},"triggerFingerCurl":[35,55,35],"viewmodelOffset":[0.01352,0.02452,-0.22602],"viewmodelRotationY":1.5707963267948966,"viewSize":0.69051}}};

  function copyList(a, n) {
    var out = [], len = n === undefined ? a.length : Math.min(n, a.length);
    for (var i = 0; i < len; i++) out.push(a[i]);
    return out;
  }
  function canonGun(name) {
    var n = String(name || '').replace(/\.glb$/i, '');
    if (n.indexOf('/') >= 0) n = n.substring(n.lastIndexOf('/') + 1);
    n = n.replace(/^(LOD[012]_)/i, '');
    n = n.replace(/_(pap|lod[012])$/i, '');
    if (n.toLowerCase() === 'raygun') return 'raygun';
    if (n === 'pistol') return 'highland_pistol';
    if (n === 'rifle' || n === 'musket') return 'highland_rifle';
    return FP_IDS[n] || n;
  }
  function pick(a, b, c, d) {
    if (a[b] !== undefined) return a[b];
    if (c && a[c] !== undefined) return a[c];
    if (d && a[d] !== undefined) return a[d];
    return undefined;
  }
  function nums(a, n) {
    if (!a || a.length < n) return false;
    for (var i = 0; i < n; i++) if (typeof a[i] !== 'number' || !isFinite(a[i])) return false;
    return true;
  }
  function vec3(a, def) {
    if (nums(a, 3)) return [a[0], a[1], a[2]];
    if (a && typeof a.x === 'number' && isFinite(a.x) && isFinite(a.y) && isFinite(a.z)) return [a.x, a.y, a.z];
    return def ? copyList(def) : [0, 0, 0];
  }
  function anchorTf(a, defPos) {
    var o = tf(), p, r;
    if (a && a.length >= 3 && !a.position) p = vec3(a, defPos);
    else {
      p = vec3(a && (a.position || a.translation), defPos);
      r = a && (a.rotation || a.quaternion);
    }
    o[0] = p[0]; o[1] = p[1]; o[2] = p[2];
    if (nums(r, 4)) {
      var n = LM.sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2] + r[3] * r[3]);
      if (n > 1e-9) { o[3] = r[0] / n; o[4] = r[1] / n; o[5] = r[2] / n; o[6] = r[3] / n; }
    } else if (nums(r, 3)) teuler(o, r[0], r[1], r[2]);
    return o;
  }
  function fingerSpec(side, src) {
    var base = FP_DEFAULT.fingerCurlDegrees[side], out = {};
    src = src || {};
    for (var f = 0; f < 4; f++) {
      var k = FP_FINGERS[f].toLowerCase();
      out[k] = nums(src[k], 3) ? copyList(src[k],3) : copyList(base[k]);
    }
    var th = src.thumb || base.thumb || FP_DEFAULT.fingerCurlDegrees.right.thumb;
    if (th.length) out.thumb = { z: side === 'right' ? 20 : -20, x: [th[1] || 0, th[2] || 0] , base: th[0] || 0 };
    else out.thumb = {
      z: typeof th.z === 'number' ? (side === 'left' && !src.thumb ? -th.z : th.z) : (side === 'right' ? 20 : -20),
      x: nums(th.x, 2) ? copyList(th.x,2) : [20, 10],
      base: typeof th.base === 'number' ? th.base : 0
    };
    return out;
  }
  function parseAnchors(input) {
    if (typeof input === 'string') {
      try { input = JSON.parse(input); } catch (_) { return false; }
    }
    if (!input || typeof input !== 'object') return false;
    var src = input.guns || input.weapons || input;
    if (!src || typeof src !== 'object') return false;
    var entries = [];
    if (Array.isArray(src)) {
      for (var ai = 0; ai < src.length; ai++) {
        var e = src[ai];
        if (e) entries.push([e.name || e.model || e.key || e.file || e.id, e]);
      }
    } else {
      for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) {
        var v = src[k];
        if (v && typeof v === 'object' && (v.rightGrip || v.right_grip || v.leftSupport || v.left_support)) entries.push([k, v]);
      }
    }
    if (!entries.length) return false;
    var globalCurl = input.fingerCurlDegrees || input.finger_curl_degrees || FP_DEFAULT.fingerCurlDegrees;
    var map = {}, list = [];
    for (var i = 0; i < entries.length; i++) {
      var key = String(entries[i][0]), a = entries[i][1], name = canonGun(key);
      var def = FP_DEFAULT.guns[name] || null;
      var rg = pick(a, 'rightGrip', 'right_grip'), ls = pick(a, 'leftSupport', 'left_support', 'leftCradle');
      if (!ls && a.left_cradle) ls = a.left_cradle;
      if ((!rg || !ls) && !def) return false;
      var tr = a.trigger || a.triggerPoint || a.trigger_point || {};
      var tc = pick(a, 'triggerFingerCurl', 'trigger_finger_curl') || tr.curl || (def && def.triggerFingerCurl) || [35, 55, 35];
      var curl = a.fingerCurlDegrees || a.finger_curl_degrees || a.fingerCurl || {};
      var size = a['viewmodel' + VSK] !== undefined ? a['viewmodel' + VSK] : a['viewmodel_' + SC];
      if (typeof size !== 'number' || !(size > 0) || !isFinite(size)) size = def ? def.viewSize : 1;
      var off = pick(a, 'viewmodelOffset', 'viewmodel_offset');
      var ry = pick(a, 'viewmodelRotationY', 'viewmodel_rotation_y');
      var p = {
        name: name, key: a.gameKey || a.game_key || (def && def.gameKey) || name,
        right: anchorTf(rg || def.rightGrip, [0, 0, 0]),
        left: anchorTf(ls || def.leftSupport, [0, 0, 0]),
        trigger: vec3(tr.position || tr.translation || (tr.length ? tr : null), def ? def.trigger.position : null),
        triggerCurl: nums(tc, 3) ? copyList(tc,3) : [35, 55, 35],
        curlR: fingerSpec('right', curl.right || globalCurl.right),
        curlL: fingerSpec('left', curl.left || globalCurl.left),
        size: size,
        offset: vec3(off, def ? def.viewmodelOffset : [0, 0, 0]),
        rotY: typeof ry === 'number' && isFinite(ry) ? ry : (def ? def.viewmodelRotationY : LM.PI / 2),
        length: a.length || (def && def.length) || .6,
        one: a.hands === 'one' || (!a.hands && def && def.hands === 'one'),
        legacy: !!(a.legacy || name === 'highland_pistol' || name === 'highland_rifle')
      };
      /* A ray-gun variant entry must not replace the base ray gun when both exist. */
      if (!map[name] || key === name) map[name] = p;
      map[canonGun(a.gameKey || p.key)] = map[name];
      if (a.file) map[canonGun(a.file)] = map[name];
      if (a.id !== undefined) map[String(a.id)] = map[name];
      if (list.indexOf(p) < 0) list.push(p);
    }
    anchorData = { map: map, list: list };
    anchorMap = map;
    anchorVer++;
    return true;
  }
  A.setFpHandsAnchors = function (anchorsJson) {
    restoreAll();
    return parseAnchors(anchorsJson);
  };
  A.fpHandsAnchors = function (id) {
    ensureAnchors();
    var p = anchorMap[canonGun(id)] || anchorMap[String(id)];
    if (!p) return null;
    return {
      name: p.name, size: p.size, offset: copyList(p.offset), rotationY: p.rotY,
      rightGrip: copyList(p.right,3), leftSupport: copyList(p.left,3),
      trigger: copyList(p.trigger), triggerFingerCurl: copyList(p.triggerCurl)
    };
  };
  function ensureAnchors() { if (!anchorMap) parseAnchors(FP_DEFAULT); }
  function schemaInput(a) {
    if (!a) return false;
    if (typeof a === 'string') return true;
    if (a.guns || a.weapons || Array.isArray(a)) return true;
    for (var k in a) {
      var v = a[k];
      if (v && typeof v === 'object' && !v.isObject3D && (v.rightGrip || v.right_grip)) return true;
    }
    return false;
  }

  function nodeSnapshot(o, name) {
    var z = o[SC], q = o.quaternion;
    return {
      o: o, name: name, rest: tread(tf(), o, false),
      sx: z.x, sy: z.y, sz: z.z,
      ex: o.rotation ? o.rotation.x : 0, ey: o.rotation ? o.rotation.y : 0, ez: o.rotation ? o.rotation.z : 0,
      vis: o.visible, cull: o.frustumCulled,
      saved: tf(), ssx: z.x, ssy: z.y, ssz: z.z,
      sex: 0, sey: 0, sez: 0, svis: true, scull: false,
      global: tf()
    };
  }
  function captureHands(root) {
    var cached = fpCache.get(root);
    if (cached) return cached;
    var names = {}, st = [root], all = [];
    while (st.length) {
      var o = st.pop();
      if (!o) continue;
      if (o.name === 'vm333_gripR' || o.name === 'vm333_gripL') continue;
      all.push(o);
      if (o.name && !names[o.name]) names[o.name] = o;
      if (o.children) for (var i = o.children.length - 1; i >= 0; i--) st.push(o.children[i]);
    }
    if (!names.FPHands_Root) return null;
    var h = {
      outer: root, root: names.FPHands_Root, nodes: [], byName: {},
      missing: [], arms: [], fingers: [], meshes: [], active: false,
      parent: null, parentIndex: -1, mounted: false, lastGun: null, lastG: null,
      socketR: null, socketL: null, vertexTip: null
    };
    function add(name, aliases) {
      var n = names[name] || null;
      if (!n && aliases) for (var j = 0; j < aliases.length && !n; j++) n = names[aliases[j]] || null;
      if (!n) { h.missing.push(name); return null; }
      var b = nodeSnapshot(n, name);
      h.byName[name] = b;
      return b;
    }
    add('FPHands_Root');
    for (var s = 0; s < 2; s++) {
      var side = FP_SIDES[s];
      var arm = { a: add(side + 'Arm'), f: add(side + 'ForeArm'), h: add(side + 'Hand'), socket: add(s === 0 ? 'GripSocket_R' : 'SupportSocket_L') };
      h.arms.push(arm);
      for (var f = 0; f < 5; f++) for (var j = 1; j <= 3; j++) {
        var fn = FP_FINGERS[f];
        var b = add(side + 'Hand' + fn + j, [side + fn + j, side + '_' + fn + j]);
        h.fingers.push(b ? { b: b, side: s, f: f, j: j, idle: tf(), gun: null } : null);
      }
    }
    /* Stable parent-before-child order for all saved nodes. */
    for (var nI = 0; nI < all.length; nI++) {
      var ob = all[nI];
      for (var key in h.byName) if (h.byName[key].o === ob) {
        var rec = h.byName[key];
        h.nodes.push(rec);
        rec.parentRec = null;
        for (var pk in h.byName) if (ob.parent === h.byName[pk].o) rec.parentRec = h.byName[pk];
      }
      if (ob.isSkinnedMesh && isUnder(ob, h.root)) h.meshes.push({ o: ob, cull: ob.frustumCulled });
    }
    h.all = [];
    var walk = [h.root];
    while (walk.length) {
      var wo = walk.pop(); h.all.push(wo);
      for (var wi = wo.children.length - 1; wi >= 0; wi--) walk.push(wo.children[wi]);
    }
    if (!h.missing.length) {
      for (var ni = 0; ni < h.nodes.length; ni++) {
        var nr = h.nodes[ni];
        if (!nr.parentRec) tid(nr.global);
        else tmul(nr.global, nr.parentRec.global, nr.rest);
      }
      for (var si = 0; si < 2; si++) {
        var ar = h.arms[si];
        ar.socketInv = tinv(tf(), ar.socket.global);
        ar.socketToHand = tmul(tf(), ar.socketInv, ar.h.global);
        ar.handToSocket = tinv(tf(), ar.socketToHand);
        ar.handToSocket[7] = 1;
        ar.l1 = distance(ar.a.global, ar.f.global);
        ar.l2 = distance(ar.f.global, ar.h.global);
        ar.invA = tinv(tf(), ar.a.global);
        ar.invF = tinv(tf(), ar.f.global);
      }
      h.socketR = h.arms[0].socket; h.socketL = h.arms[1].socket;
    }
    fpCache.set(root, h);
    return h;
  }
  function distance(a, b) {
    var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2];
    return LM.sqrt(x * x + y * y + z * z);
  }

  var bindLegacyHands = A.bindFpHands;
  A.bindFpHands = function (handsRoot, anchors) {
    restoreAll();
    if (handsRoot && handsRoot.scene && handsRoot.scene.isObject3D && !handsRoot.isObject3D) handsRoot = handsRoot.scene;
    if (schemaInput(anchors)) {
      if (!parseAnchors(anchors)) return false;
      anchors = null;
    }
    var h = handsRoot ? captureHands(handsRoot) : null;
    if (!h) {
      if (!handsRoot) U.fpHands = 0;
      var legacy = bindLegacyHands(handsRoot, anchors);
      return legacy;
    }
    if (h.missing.length) {
      fp = null; U.fpHands = 0;
      fpBindMissing = copyList(h.missing);
      return false;
    }
    fpBindMissing = [];
    ensureAnchors();
    fp = {
      root: handsRoot, handR: h.arms[0].h.o, handL: h.arms[1].h.o,
      gripR: h.socketR.o, gripL: h.socketL.o, anchors: anchors || {}, full: h
    };
    U.fpHands = 1;
    return true;
  };
  var fpBindMissing = [];
  var legacyHandsInfo = A.fpHandsInfo;
  A.fpHandsInfo = function () {
    var info = legacyHandsInfo();
    info.full = !!(fp && fp.full);
    info.bones = fp && fp.full ? 36 : 0;
    info.fingers = fp && fp.full ? 30 : 0;
    info.sockets = fp && fp.full ? 2 : 0;
    info.missing = copyList(fpBindMissing);
    info.gun = fp && fp.full && fpLastGun ? fpLastGun : null;
    info.anchors = anchorData ? anchorData.list.length : 0;
    return info;
  };
  A.setFpHandsMotion = function (sprint, aim) {
    if (sprint === null || sprint === undefined) { fpManual.set = false; return; }
    fpManual.set = true; fpManual.sprinting = !!sprint; fpManual.aiming = clamp(+aim || 0, 0, 1);
  };

  var CT = tf(), CF = tf(), CI = tf();
  function makeChain(o, frame) {
    var c = { o: o, chain: [], fc: [], cur: tf(), rest: tf(), center: [0, 0, 0], contact: [0, 0, 0], local: [0, 0, 0], lo: [0, 0, 0], hi: [0, 0, 0] };
    var n;
    if (isUnder(o, frame)) {
      for (n = o; n && n !== frame; n = n.parent) c.chain.unshift(n);
      return c;
    }
    var anc = [];
    for (n = frame; n; n = n.parent) anc.push(n);
    var common = null;
    for (n = o; n; n = n.parent) if (anc.indexOf(n) >= 0) { common = n; break; }
    for (n = o; n && n !== common; n = n.parent) c.chain.unshift(n);
    if (common) for (n = frame; n && n !== common; n = n.parent) c.fc.unshift(n);
    return c;
  }
  function evalChain(c, out, rest) {
    tid(out);
    var i;
    for (i = 0; i < c.chain.length; i++) { tread(CT, c.chain[i], rest); tmul(out, out, CT); }
    if (c.fc.length) {
      tid(CF);
      for (i = 0; i < c.fc.length; i++) { tread(CT, c.fc[i], rest); tmul(CF, CF, CT); }
      tinv(CI, CF); tmul(out, CI, out);
    }
    return out;
  }
  function gunLayout(model, id) {
    var u = model.userData || {}, rig = u.rig || null;
    var inner = null, frame = model;
    if (u.fpHandsFrame) {
      frame = u.fpHandsFrame;
      inner = u.fpHandsInner || null;
    } else if (rig) {
      var ch = rig.children || [];
      for (var i = 0; i < ch.length && !inner; i++) {
        var c = ch[i], cc = c.children || [];
        for (var j = 0; j < cc.length; j++) {
          var s = cc[j];
          if (s.isObject3D === false) continue;
          var q = s.quaternion;
          if (q && (LM.abs(q.y) > .3 || s.name === 'Scene')) {
            inner = c; frame = s; break;
          }
        }
      }
      if (!inner && ch.length && ch[0].children && ch[0].children.length) {
        inner = ch[0]; frame = inner.children[0];
      }
    }
    return { rig: rig, inner: inner, frame: frame };
  }
  function gunReady(model, id) {
    var u = model.userData || {};
    if (u.fpHandsFrame) return true;
    if (u.v2gun !== undefined && !u.loaded) return false;
    if ((+id === 212 || +id === 213) && u.rig && !u.c322) return false;
    return true;
  }
  function partBounds(p, frame, objects) {
    var lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], found = false;
    var st = [], m = tf(), pt = [0, 0, 0], vertex = [0, 0, 0];
    for (var oi = 0; oi < objects.length; oi++) if (objects[oi]) st.push(objects[oi]);
    while (st.length) {
      var o = st.pop();
      if (/^LOD[12]_/.test(o.name || '')) continue;
      var gm = o.geometry, at = gm && gm.attributes && gm.attributes.position;
      if (at && at.count) {
        var mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
        var bb = gm.boundingBox;
        if (bb && !bb.isEmpty()) {
          mn = [bb.min.x, bb.min.y, bb.min.z]; mx = [bb.max.x, bb.max.y, bb.max.z];
        } else {
          for (var k = 0; k < at.count; k++) {
            var x, y, z;
            if (at.getX) { x = at.getX(k); y = at.getY(k); z = at.getZ(k); }
            else { x = at.array[k * 3]; y = at.array[k * 3 + 1]; z = at.array[k * 3 + 2]; }
            if (x < mn[0]) mn[0] = x; if (y < mn[1]) mn[1] = y; if (z < mn[2]) mn[2] = z;
            if (x > mx[0]) mx[0] = x; if (y > mx[1]) mx[1] = y; if (z > mx[2]) mx[2] = z;
          }
        }
        evalChain(makeChain(o, frame), m, true);
        for (var ci = 0; ci < 8; ci++) {
          vertex[0] = ci & 1 ? mx[0] : mn[0];
          vertex[1] = ci & 2 ? mx[1] : mn[1];
          vertex[2] = ci & 4 ? mx[2] : mn[2];
          tpoint(pt, m, vertex);
          for (var d = 0; d < 3; d++) {
            if (pt[d] < lo[d]) lo[d] = pt[d];
            if (pt[d] > hi[d]) hi[d] = pt[d];
          }
        }
        found = true;
      }
      if (o.children) for (var j = 0; j < o.children.length; j++) st.push(o.children[j]);
    }
    evalChain(p, p.rest, true);
    for (var a = 0; a < 3; a++) {
      p.center[a] = found ? (lo[a] + hi[a]) * .5 : p.rest[a];
      p.lo[a] = found ? lo[a] : p.center[a];
      p.hi[a] = found ? hi[a] : p.center[a];
    }
  }

  /* Resolve a finger chain into gun space while compiling the trigger pose. */
  function compileFinger(h, side, f, angles, spread, out) {
    for (var j = 0; j < 3; j++) {
      var fg = h.fingers[side * 15 + f * 3 + j];
      turnPose(out[j], fg.b.globalRestLocal || fg.b.rest, angles[j] * RAD, 0, j === 0 ? spread * RAD : 0);
    }
  }
  var TIP = [0, .021, 0];
  function indexPoint(h, g, poses, joints, tip) {
    var m = joints[0];
    tmul(joints[0], g.rightHand, poses[0]);
    tmul(joints[1], joints[0], poses[1]);
    tmul(joints[2], joints[1], poses[2]);
    tpoint(tip, joints[2], h.indexTip || TIP);
  }

  function compileFpGun(model, id, h) {
    ensureAnchors();
    var old = fpGunCache.get(model), u = model.userData || {};
    var readyKey = (u.loaded ? 1 : 0) + (u.c322 ? 2 : 0);
    if (old && old.h === h && old.ver === anchorVer && old.id === +id && old.ready === readyKey && old.frame === (old.layout.frame)) {
      /* Highland guns replace the children of the same rig when their model loads. */
      if (!old.inner || old.inner.parent === old.rig || !old.rig) return old;
      if (isUnder(old.inner, model)) return old;
    }
    var layout = gunLayout(model, id), frame = layout.frame;
    var p = null;
    p = anchorMap[String(id)] || anchorMap[canonGun(id)] || null;
    var parts = {}, st = [model === frame ? model : (layout.rig || model)];
    var stack = [model], foundName = null;
    while (stack.length) {
      var o = stack.pop();
      if (!o || o === h.root || o.name === 'vm333_gripR' || o.name === 'vm333_gripL') continue;
      if (/^LOD[12]_/.test(o.name || '')) continue;
      if (o !== model && FP_DEFAULT.guns[canonGun(o.name)] && !foundName) foundName = canonGun(o.name);
      if (PART_NAMES.indexOf(o.name) >= 0 && !parts[o.name]) parts[o.name] = o;
      var cc = o.children || [];
      for (var ci = cc.length - 1; ci >= 0; ci--) stack.push(cc[ci]);
    }
    if (!p) p = anchorMap[canonGun(u.fpGun || u.key || foundName || model.name)] || null;
    if (!p) return null;

    if (+id === 212 || p.name === 'highland_pistol') {
      if (u.mag) parts.Magazine = u.mag;
      if (u.slide) parts.Slide = u.slide;
    } else if (+id === 213 || p.name === 'highland_rifle') {
      if (u.slide) parts.Bolt = u.slide;
      if (u.mag && u.mag.children && u.mag.children.length) parts.Magazine = u.mag;
    }

    var kind = KIND[+id] || KIND[idForName(p.name)] || 'bolt';
    var g = {
      h: h, ver: anchorVer, id: +id, ready: readyKey, layout: layout, rig: layout.rig, inner: layout.inner,
      frame: frame, model: model, p: p, kind: kind, parts: {},
      rightHand: tf(), rootBase: tf(), idle: [], pull: [], grip: [],
      highlandMag: [], highlandSlide: null,
      sizeLocal: 1
    };
    for (var name in parts) {
      var c = makeChain(parts[name], frame);
      partBounds(c, frame, [parts[name]]);
      c.contact[0] = c.center[0]; c.contact[1] = c.center[1]; c.contact[2] = c.center[2];
      if (name === 'Magazine' || name === 'Belt') {
        c.contact[1] = mix(c.center[1], c.lo[1], .35);
      }
      if (name === 'String') {
        c.contact[0] = c.rest[0]; c.contact[1] = c.rest[1]; c.contact[2] = mix(c.rest[2], -.035, 1);
      }
      if (name === 'Lever') {
        /* Pick the lower, extended part of the lever rather than its hinge. */
        c.contact[0] = mix(c.rest[0], c.lo[0], .55);
      }
      if (name !== 'Pump' && name !== 'Barrels') c.contact[2] -= .018;
      c.restInv = tinv(tf(), c.rest);
      c.local = tpoint([0, 0, 0], c.restInv, c.contact);
      g.parts[name] = c;
    }

    var R = h.arms[0];
    var hSize = (p.size > .1 && p.size < 1) ? LM.min(1 / p.size, 1.85) : 1;
    g.handSize = hSize;
    tmul(g.rootBase, p.right, R.socketInv);
    if (hSize !== 1) {
      g.rootBase[7] = hSize;
      rotV(g.rootBase, R.socket.global[0] * hSize, R.socket.global[1] * hSize, R.socket.global[2] * hSize);
      g.rootBase[0] = p.right[0] - vx;
      g.rootBase[1] = p.right[1] - vy;
      g.rootBase[2] = p.right[2] - vz;
    }
    tmul(g.rightHand, g.rootBase, R.h.global);

    for (var f = 0; f < 30; f++) {
      var fg = h.fingers[f], side = fg.side, fi = fg.f, ji = fg.j - 1;
      var spec = side === 0 ? p.curlR : p.curlL;
      var x, z = 0;
      if (fi === 4) {
        x = ji === 0 ? spec.thumb.base : spec.thumb.x[ji - 1];
        if (ji === 0) z = spec.thumb.z;
      } else {
        x = spec[FP_FINGERS[fi].toLowerCase()][ji];
        if (side === 1 && p.one && fi < 4) x *= .88;
      }
      g.grip.push(turnPose(tf(), fg.b.rest, x * RAD, 0, z * RAD));
      g.idle.push(tf()); g.pull.push(tf());
      tcopy(g.idle[f], g.grip[f]); tcopy(g.pull[f], g.grip[f]);
    }
    var poses = [tf(), tf(), tf()], joints = [tf(), tf(), tf()], tip = [0, 0, 0];
    compileFinger(h, 0, 0, [p.triggerCurl[0] * .42, p.triggerCurl[1] * .42, p.triggerCurl[2] * .42], 0, poses);

    /* Aim the resting index finger toward this gun's trigger point. */
    var qb = tf(), inv = tf(), delta = tf(), local = tf(), parent = tf(), targetLocal = tf();
    for (var iter = 0; iter < 5; iter++) {
      for (var jj = 1; jj >= 0; jj--) {
        indexPoint(h, g, poses, joints, tip);
        var jo = joints[jj];
        fromTo(qb, tip[0] - jo[0], tip[1] - jo[1], tip[2] - jo[2],
          p.trigger[0] - jo[0], p.trigger[1] - jo[1], p.trigger[2] - jo[2]);
        var angle = 2 * LM.acos(clamp(LM.abs(qb[6]), 0, 1));
        var lim = jj === 0 ? .16 : .10;
        if (angle > lim) {
          var sn = LM.sqrt(qb[3] * qb[3] + qb[4] * qb[4] + qb[5] * qb[5]) || 1;
          qb[3] *= LM.sin(lim * .5) / sn;
          qb[4] *= LM.sin(lim * .5) / sn;
          qb[5] *= LM.sin(lim * .5) / sn;
          qb[6] = LM.cos(lim * .5);
        }
        parent = jj === 0 ? g.rightHand : joints[jj - 1];
        /* local' = parent^-1 * delta * parent * local */
        tmul(delta, qb, parent);
        delta[0] = 0; delta[1] = 0; delta[2] = 0; delta[7] = 1;
        tinv(inv, parent); inv[0] = 0; inv[1] = 0; inv[2] = 0; inv[7] = 1;
        tmul(local, inv, delta);
        tcopy(targetLocal, poses[jj]);
        targetLocal[0] = targetLocal[1] = targetLocal[2] = 0; targetLocal[7] = 1;
        tmul(local, local, targetLocal);
        poses[jj][3] = local[3]; poses[jj][4] = local[4]; poses[jj][5] = local[5]; poses[jj][6] = local[6];
      }
    }
    for (var ti = 0; ti < 3; ti++) {
      tcopy(g.idle[ti], poses[ti]);
      turnPose(g.pull[ti], h.fingers[ti].b.rest, p.triggerCurl[ti] * RAD, 0, 0);
    }

    /* Highland rifle has no separate magazine: the hand still moves to its receiver. */
    g.fallbackMag = [p.right[0] + .07, p.right[1] - .005, p.right[2] - .025];
    g.fallbackAction = [p.right[0] + .02, p.right[1] + .12, p.right[2] - .025];

    /* Anchors are in gun metres. Match the hand size to that frame. */
    var rs = h.nodes[0].rest[7];
    g.sizeLocal = rs && Math.abs(rs) > 1e-8 ? 1 : 1;
    var pfy = frame === g.inner ? 0 : p.rotY;
    var pgx = p.right[0] * p.size, pgy = p.right[1] * p.size, pgz = p.right[2] * p.size;
    g.pivot = [p.offset[0] + LM.cos(pfy) * pgx + LM.sin(pfy) * pgz,
      p.offset[1] + pgy,
      p.offset[2] - LM.sin(pfy) * pgx + LM.cos(pfy) * pgz];
    p.rotQ = [LM.sin(p.rotY * .5), LM.cos(p.rotY * .5)];
    fpGunCache.set(model, g);
    return g;
  }
  function idForName(n) {
    for (var k in FP_IDS) if (FP_IDS[k] === n) return +k;
    return 0;
  }

  var PM = tf(), PR = tf(), PI = tf(), PD = tf(), PP = [0, 0, 0], PQ = [0, 0, 0];
  function fpReset(c) {
    if (!c) return;
    var o = c.o, s = keep(o);
    o.position.x = s.px; o.position.y = s.py; o.position.z = s.pz;
    var q = o.quaternion;
    if (q) { q.x = s.qx; q.y = s.qy; q.z = s.qz; q.w = s.qw; }
    o.visible = s.vis;
  }
  /* Move in gun-space metres, including Highland parts held beside the gun scene. */
  function fpPart(c, x, y, z, rx, ry, rz, visible) {
    if (!c) return;
    var o = c.o, s = keep(o);
    var dx = x || 0, dy = y || 0, dz = z || 0;
    if (c.fc.length) {
      /* Parent of the part -> gun frame. */
      evalParent(c, PM, true);
      tinv(PI, PM);
      rotV(PI, dx, dy, dz);
      dx = vx * PI[7]; dy = vy * PI[7]; dz = vz * PI[7];
    } else if (c.chain.length > 1) {
      evalParent(c, PM, true);
      tinv(PI, PM);
      rotV(PI, dx, dy, dz);
      dx = vx * PI[7]; dy = vy * PI[7]; dz = vz * PI[7];
    }
    o.position.x = s.px + dx; o.position.y = s.py + dy; o.position.z = s.pz + dz;
    if (rx || ry || rz) turnLocal(o, s, rx || 0, ry || 0, rz || 0);
    else if (o.quaternion) {
      o.quaternion.x = s.qx; o.quaternion.y = s.qy; o.quaternion.z = s.qz; o.quaternion.w = s.qw;
    }
    if (visible !== undefined) o.visible = visible;
  }
  function evalParent(c, out, rest) {
    tid(out);
    var i;
    for (i = 0; i < c.chain.length - 1; i++) { tread(CT, c.chain[i], rest); tmul(out, out, CT); }
    if (c.fc.length) {
      tid(CF);
      for (i = 0; i < c.fc.length; i++) { tread(CT, c.fc[i], rest); tmul(CF, CF, CT); }
      tinv(CI, CF); tmul(out, CI, out);
    }
    return out;
  }

  var LT = tf(), LA = tf(), LB = tf(), LCUR = tf();
  var LEFT = tf(), LEFT_PREV = tf(), LEFT_CANCEL = tf();
  var leftCurl = 1, leftBlend = 0;
  var STAGE = '';

  function targetSupport(g, out) { return tcopy(out, g.p.left); }
  function targetPart(g, name, out) {
    var c = g.parts[name];
    tcopy(out, g.p.left);
    if (!c) {
      var fb = name === 'Magazine' ? g.fallbackMag : g.fallbackAction;
      out[0] = fb[0]; out[1] = fb[1]; out[2] = fb[2];
      return out;
    }
    evalChain(c, PM, false);
    if (name === 'Pump' || name === 'Barrels') {
      /* Preserve the authored support point and carry it with the forend. */
      tmul(PD, PM, c.restInv);
      tmul(out, PD, g.p.left);
      out[7] = 1;
    } else {
      tpoint(out, PM, c.local);
      /* Transfer part rotation to the hand keeping its authored palm orientation. */
      var x = out[0], y = out[1], z = out[2];
      tmul(PR, PM, c.restInv);
      PR[0] = 0; PR[1] = 0; PR[2] = 0; PR[7] = 1;
      tmul(out, PR, g.p.left);
      out[0] = x; out[1] = y; out[2] = z; out[7] = 1;
    }
    return out;
  }
  function reach(g, a, b, t, arc) {
    if (a === 'support') targetSupport(g, LA);
    else if (a === 'pump') targetPart(g, 'Pump', LA);
    else targetPart(g, a, LA);
    if (b === 'support') targetSupport(g, LB);
    else if (b === 'pump') targetPart(g, 'Pump', LB);
    else targetPart(g, b, LB);
    var e = ease(t);
    tmix(LEFT, LA, LB, e);
    var lift = LM.sin(clamp(t, 0, 1) * LM.PI) * arc;
    LEFT[1] -= lift * .35;
    LEFT[2] -= lift;
    leftCurl = mix(a === 'support' ? 1 : .78, b === 'support' ? 1 : .78, e) - .32 * LM.sin(clamp(t, 0, 1) * LM.PI);
    return LEFT;
  }
  function holdPart(g, name) {
    targetPart(g, name, LEFT);
    leftCurl = .9;
  }
  function pumpSupport(g) {
    if (g.parts.Pump) targetPart(g, 'Pump', LEFT);
    else targetSupport(g, LEFT);
    leftCurl = 1;
  }

  function reloadParts(g, r) {
    var P = g.parts, k = g.kind, m, v, ph;
    if (k === 'revolver') {
      var open = r < .22 ? seg(r, .08, .22) : r < .78 ? 1 : 1 - seg(r, .78, .89);
      var cy = P.Cylinder, sh = P.Shells;
      if (cy) {
        /* Preserve the indexed cylinder while opening it. */
        evalCylinder(cy, open);
      }
      var eject = r > .24 && r < .43 ? bell((r - .24) / .19) : 0;
      var insert = 0;
      if (r >= .50 && r < .76) {
        ph = (r - .50) / .26;
        insert = 1 - ease(ph * 3 - LM.floor(ph * 3));
        if (ph >= 1) insert = 0;
      }
      fpReset(sh);
      fpPart(sh, -.055 * eject - .045 * insert, -.015 * eject, -.035 * open);
      if (sh && r >= .43 && r < .50) sh.o.visible = false;
      return;
    }
    if (k === 'break') {
      var br = r < .22 ? seg(r, .06, .22) : r < .79 ? 1 : 1 - seg(r, .79, .89);
      fpPart(P.Barrels, 0, 0, 0, -.62 * br, 0, 0);
      var l = 0, rr = 0;
      if (r >= .23 && r < .36) {
        l = seg(r, .23, .36); rr = l;
      } else if (r >= .36 && r < .40) { l = 1; rr = 1; }
      else if (r >= .40 && r < .55) { l = 1 - seg(r, .40, .55); rr = 1; }
      else if (r >= .55 && r < .60) { rr = 1; }
      else if (r >= .60 && r < .75) { rr = 1 - seg(r, .60, .75); }
      fpPart(P.Shell_L, -.09 * l, -.025 * l, 0);
      fpPart(P.Shell_R, -.09 * rr, -.025 * rr, 0);
      if (P.Shell_L && r >= .32 && r < .36) P.Shell_L.o.visible = false;
      if (P.Shell_R && r >= .32 && r < .36) P.Shell_R.o.visible = false;
      return;
    }
    if (k === 'pump') {
      var ps = 0;
      if (r >= .14 && r < .74) {
        ph = (r - .14) / .20;
        ps = 1 - ease(ph - LM.floor(ph));
        /* Each shell starts at the port after the hand dips down to fetch it. */
        var fr = ph - LM.floor(ph);
        ps = fr < .35 ? ease(fr / .35) : 1 - ease((fr - .35) / .65);
      }
      fpPart(P.Shell, -.045 * ps, -.055 * ps, 0);
      var rack = r >= .82 && r <= .95 ? bell((r - .82) / .13) : 0;
      fpPart(P.Pump, -.11 * rack, 0, 0);
      return;
    }
    if (k === 'crossbow') {
      var lever = r < .50 ? seg(r, .10, .23) : r < .76 ? 1 : 1 - seg(r, .76, .86);
      var draw = seg(r, .28, .50);
      if (r > .96) draw = 1 - seg(r, .96, 1);
      /* The cocked string returns to its bind pose at the end, matching the previous clip. */
      fpPart(P.Lever, 0, 0, 0, 0, 0, -.55 * lever);
      fpPart(P.String, -.06 * draw, 0, 0);
      var bs = r >= .55 && r < .75 ? 1 - seg(r, .55, .75) : 0;
      fpPart(P.Bolt, -.07 * bs, .045 * bs, 0);
      if (P.Bolt && r < .50) P.Bolt.o.visible = false;
      else if (P.Bolt) P.Bolt.o.visible = true;
      return;
    }
    if (k === 'ray') {
      var lift = seg(r, .12, .23);
      var pull = seg(r, .23, .38);
      var back = seg(r, .40, .49);
      var insertCell = seg(r, .50, .72);
      var remain = 1 - insertCell;
      fpPart(P.Cell, -.025 * pull * remain, (.045 * lift + .055 * pull) * remain,
        -.025 * pull * remain, 0, 0, .30 * lift * remain);
      if (P.Cell) P.Cell.o.visible = !(r >= .40 && r < .45);
      var fins = P.Fins;
      if (fins) {
        var fo = fins.o, fs = keep(fo), fpulse = 1 + .065 * bell(r) * (1 + LM.sin(r * LM.PI * 8)) * .5 + .025 * bell(r);
        fo[SC].y *= fpulse; fo[SC].z *= fpulse;
      }
      return;
    }
    if (k === 'belt') {
      var cov = r < .20 ? seg(r, .08, .20) : r < .75 ? 1 : 1 - seg(r, .75, .87);
      fpPart(P.TopCover, 0, 0, 0, -1.35 * cov, 0, 0);
      v = r < .50 ? seg(r, .30, .45) : 1 - seg(r, .50, .65);
      fpPart(P.Belt, 0, -.12 * v, -.03 * v);
      if (P.Belt) P.Belt.o.visible = !(r >= .45 && r < .48);
      return;
    }

    /* Detachable magazines: grip, withdraw, fetch, push in, then work the action. */
    var mag = P.Magazine;
    m = r < .50 ? seg(r, .16, .33) : 1 - seg(r, .51, .70);
    var dist = k === 'slide' ? .13 : .17;
    fpPart(mag, -.01 * m, -dist * m, 0);
    if (mag) mag.o.visible = !(r >= .39 && r < .42);

    var action = P.Slide || P.Bolt;
    if (k === 'boltaction' && P.Bolt) {
      var up = r < .84 ? seg(r, .79, .82) : 1 - seg(r, .88, .91);
      var bk = r < .86 ? seg(r, .81, .85) : 1 - seg(r, .85, .89);
      fpPart(P.Bolt, -.075 * bk, 0, 0, 1.05 * up, 0, 0);
    } else if (action) {
      var ar = r >= .80 && r <= .91 ? bell((r - .80) / .11) : 0;
      fpPart(action, -.05 * ar, 0, 0);
    }
    if (P.TopCover) {
      var tc = r < .16 ? seg(r, .03, .12) : 1 - seg(r, .80, .89);
      fpPart(P.TopCover, 0, 0, 0, -1.35 * tc, 0, 0);
    }
  }
  function evalCylinder(cy, open) {
    var o = cy.o, s = keep(o);
    /* Base rotation already contains the indexed revolver positions. */
    var x = s.px, z = s.pz;
    o.position.x = x; o.position.y = s.py; o.position.z = z - .035 * open;
    tid(PM);
    PM[3] = o.quaternion.x; PM[4] = o.quaternion.y; PM[5] = o.quaternion.z; PM[6] = o.quaternion.w;
    tid(PR); teuler(PR, 0, 0, -1.25 * open);
    tmul(PM, PM, PR);
    o.quaternion.x = PM[3]; o.quaternion.y = PM[4]; o.quaternion.z = PM[5]; o.quaternion.w = PM[6];
  }

  function leftReload(g, r) {
    var P = g.parts, k = g.kind, ph, fr;
    if (k === 'slide' || k === 'bolt' || k === 'lmg' || k === 'boltaction') {
      var action = P.Slide ? 'Slide' : 'Bolt';
      if (P.TopCover) action = 'TopCover';
      if (r < .12) reach(g, 'support', 'Magazine', r / .12, .025);
      else if (r < .34) holdPart(g, 'Magazine');
      else if (r < .43) {
        holdPart(g, 'Magazine');
        var down = seg(r, .34, .43);
        LEFT[1] -= .055 * down; LEFT[0] -= .025 * down; LEFT[2] -= .025 * down;
        leftCurl = mix(.9, .55, down);
      } else if (r < .51) {
        holdPart(g, 'Magazine');
        var up = 1 - seg(r, .43, .51);
        LEFT[1] -= .055 * up; LEFT[0] -= .025 * up; LEFT[2] -= .025 * up;
        leftCurl = mix(.9, .55, up);
      } else if (r < .73) {
        holdPart(g, 'Magazine');
        LEFT[1] += .006 * bell((r - .68) / .05);
      } else if (r < .79) reach(g, 'Magazine', action, (r - .73) / .06, .018);
      else if (r < .91) holdPart(g, action);
      else reach(g, action, 'support', (r - .91) / .09, .02);
      if (!P.Magazine && r >= .12 && r < .73) {
        var mm = r < .50 ? seg(r, .16, .33) : 1 - seg(r, .51, .70);
        LEFT[1] -= .10 * mm;
      }
      if (!P[action] && r >= .79 && r < .91) LEFT[0] -= .045 * bell((r - .80) / .11);
      return;
    }
    if (k === 'belt') {
      if (r < .08) reach(g, 'support', 'TopCover', r / .08, .02);
      else if (r < .21) holdPart(g, 'TopCover');
      else if (r < .29) reach(g, 'TopCover', 'Belt', (r - .21) / .08, .02);
      else if (r < .67) {
        holdPart(g, 'Belt');
        if (r > .43 && r < .52) LEFT[1] -= .04 * bell((r - .43) / .09);
      } else if (r < .75) reach(g, 'Belt', 'TopCover', (r - .67) / .08, .02);
      else if (r < .88) holdPart(g, 'TopCover');
      else reach(g, 'TopCover', 'support', (r - .88) / .12, .02);
      return;
    }
    if (k === 'revolver') {
      if (r < .08) reach(g, 'support', 'Cylinder', r / .08, .015);
      else if (r < .23) holdPart(g, 'Cylinder');
      else if (r < .27) reach(g, 'Cylinder', 'Shells', (r - .23) / .04, .008);
      else if (r < .76) {
        holdPart(g, 'Shells');
        if (r >= .43 && r < .50) {
          var dip = bell((r - .43) / .07);
          LEFT[1] -= .045 * dip; LEFT[2] -= .02 * dip;
          leftCurl = .9 - .3 * dip;
        }
      } else if (r < .79) reach(g, 'Shells', 'Cylinder', (r - .76) / .03, .008);
      else if (r < .90) holdPart(g, 'Cylinder');
      else reach(g, 'Cylinder', 'support', (r - .90) / .10, .02);
      return;
    }
    if (k === 'break') {
      if (r < .06) reach(g, 'support', 'Barrels', r / .06, .01);
      else if (r < .23) holdPart(g, 'Barrels');
      else if (r < .36) reach(g, 'Barrels', 'Shell_L', (r - .23) / .13, .02);
      else if (r < .55) holdPart(g, 'Shell_L');
      else if (r < .60) reach(g, 'Shell_L', 'Shell_R', (r - .55) / .05, .012);
      else if (r < .75) holdPart(g, 'Shell_R');
      else if (r < .79) reach(g, 'Shell_R', 'Barrels', (r - .75) / .04, .015);
      else if (r < .90) holdPart(g, 'Barrels');
      else reach(g, 'Barrels', 'support', (r - .90) / .10, .015);
      return;
    }
    if (k === 'pump') {
      if (r < .14) reach(g, 'Pump', 'Shell', r / .14, .025);
      else if (r < .74) {
        holdPart(g, 'Shell');
        ph = (r - .14) / .20; fr = ph - LM.floor(ph);
        leftCurl = .72 + .22 * fr;
      } else if (r < .82) reach(g, 'Shell', 'Pump', (r - .74) / .08, .025);
      else pumpSupport(g);
      return;
    }
    if (k === 'crossbow') {
      if (r < .10) reach(g, 'support', 'Lever', r / .10, .02);
      else if (r < .23) holdPart(g, 'Lever');
      else if (r < .28) reach(g, 'Lever', 'String', (r - .23) / .05, .015);
      else if (r < .51) holdPart(g, 'String');
      else if (r < .55) reach(g, 'String', 'Bolt', (r - .51) / .04, .012);
      else if (r < .74) holdPart(g, 'Bolt');
      else if (r < .77) reach(g, 'Bolt', 'Lever', (r - .74) / .03, .012);
      else if (r < .86) holdPart(g, 'Lever');
      else reach(g, 'Lever', 'support', (r - .86) / .14, .02);
      return;
    }
    if (k === 'ray') {
      if (r < .12) reach(g, 'support', 'Cell', r / .12, .02);
      else if (r < .40) holdPart(g, 'Cell');
      else if (r < .50) {
        holdPart(g, 'Cell');
        var rdip = bell((r - .40) / .10);
        LEFT[1] -= .06 * rdip; LEFT[2] -= .025 * rdip;
        leftCurl = .9 - .35 * rdip;
      } else if (r < .80) {
        holdPart(g, 'Cell');
        LEFT[1] -= .006 * bell((r - .72) / .08);
      } else reach(g, 'Cell', 'support', (r - .80) / .20, .025);
    }
  }

  var ROOT = tf(), ROOTINV = tf(), DESIRED = tf(), RIGHT = tf(), TMP = tf(), TMP2 = tf(), TMP3 = tf();
  var ARM = tf(), FORE = tf(), HAND = tf(), TURN = tf(), MOVE = tf(), PIVOT = tf();
  var FING = tf(), FING2 = tf(), SPREAD = tf();
  var CAM_ACC = tf(), CAM_STEP = tf(), CAM_H2C = tf(), CAM_C2H = tf();
  var SH_R = [0, 0, 0], SH_L = [0, 0, 0], POLE_R = [0, 0, 0], POLE_L = [0, 0, 0];
  var SR_CAM = [.22, -.27, .14], SL_CAM = [-.22, -.27, .14];
  var SR_GUN = [0, 0, 0], SL_GUN = [0, 0, 0];

  function solveArm(ar, desired, side, sway, kick, sh, pole) {
    var a = ar.a.global, f = ar.f.global, hh = ar.h.global;
    var l1 = ar.l1, l2 = ar.l2;
    var sx = sh ? sh[0] : a[0], sy = (sh ? sh[1] : a[1]) + sway, sz = sh ? sh[2] : a[2];
    var tx = desired[0], ty = desired[1], tz = desired[2];
    var dx = tx - sx, dy = ty - sy, dz = tz - sz;
    var d = LM.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 1e-7) { dx = 0; dy = 1; dz = 0; d = 1e-7; }
    var ux = dx / d, uy = dy / d, uz = dz / d;
    var maxD = (l1 + l2) * .995, minD = LM.abs(l1 - l2) + .015;
    if (d > maxD || d < minD) {
      var fit = d > maxD ? maxD : minD;
      sx = tx - ux * fit; sy = ty - uy * fit; sz = tz - uz * fit;
      d = fit;
    }

    /* Keep the elbow in the anatomical downward-outward bend plane. */
    var bx = pole ? pole[0] : f[0] - a[0];
    var by = pole ? pole[1] : f[1] - a[1];
    var bz = pole ? pole[2] : f[2] - a[2];
    var dot = bx * ux + by * uy + bz * uz;
    bx -= ux * dot; by -= uy * dot; bz -= uz * dot;
    var bn = LM.sqrt(bx * bx + by * by + bz * bz);
    if (bn < 1e-6) {
      bx = 0; by = 0; bz = side === 0 ? 1 : -1;
      dot = bz * uz;
      bx -= ux * dot; by -= uy * dot; bz -= uz * dot;
      bn = LM.sqrt(bx * bx + by * by + bz * bz);
      if (bn < 1e-6) {
        bx = 1 - ux * ux; by = -uy * ux; bz = -uz * ux;
        bn = LM.sqrt(bx * bx + by * by + bz * bz) || 1;
      }
    }
    bx /= bn; by /= bn; bz /= bn;
    var along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    var height = LM.sqrt(LM.max(0, l1 * l1 - along * along));
    var ex = sx + ux * along + bx * height;
    var ey = sy + uy * along + by * height;
    var ez = sz + uz * along + bz * height;

    fromTo(TURN, f[0] - a[0], f[1] - a[1], f[2] - a[2], ex - sx, ey - sy, ez - sz);
    tmul(ARM, TURN, a);
    ARM[0] = sx; ARM[1] = sy; ARM[2] = sz; ARM[7] = a[7];

    rotV(TURN, hh[0] - f[0], hh[1] - f[1], hh[2] - f[2]);
    fromTo(TMP, vx, vy, vz, tx - ex, ty - ey, tz - ez);
    tmul(TMP2, TURN, f);
    tmul(FORE, TMP, TMP2);
    if (kick) {
      /* Forearm turns slightly with the shot while its direction remains fixed. */
      var kx = tx - ex, ky = ty - ey, kz = tz - ez;
      var kn = LM.sqrt(kx * kx + ky * ky + kz * kz) || 1;
      var sn = LM.sin(kick * .5);
      tid(TMP3); TMP3[3] = kx / kn * sn; TMP3[4] = ky / kn * sn; TMP3[5] = kz / kn * sn; TMP3[6] = LM.cos(kick * .5);
      tmul(FORE, TMP3, FORE);
    }
    FORE[0] = ex; FORE[1] = ey; FORE[2] = ez; FORE[7] = f[7];
    tcopy(HAND, desired);
    HAND[7] = hh[7];

    /* Share forearm pronation twist along local +Y so the wrist never pinches. */
    tinv(TMP, FORE); tmul(TMP2, TMP, HAND);
    var twY = TMP2[4], twW = TMP2[6];
    var twN = LM.sqrt(twY * twY + twW * twW);
    if (twN > 1e-5) {
      if (twW < 0) { twY = -twY; twW = -twW; }
      var twAng = 2 * LM.atan2(twY / twN, twW / twN) * .65;
      tid(TMP3); TMP3[4] = LM.sin(twAng * .5); TMP3[6] = LM.cos(twAng * .5);
      tmul(TMP, FORE, TMP3);
      FORE[3] = TMP[3]; FORE[4] = TMP[4]; FORE[5] = TMP[5]; FORE[6] = TMP[6];
    }

    twrite(ar.a.o, ARM, false);
    tinv(TMP, ARM); tmul(TMP2, TMP, FORE);
    twrite(ar.f.o, TMP2, false);
    tinv(TMP, FORE); tmul(TMP2, TMP, HAND);
    twrite(ar.h.o, TMP2, false);

    tmul(TMP, HAND, ar.handToSocket);
    TMP[7] = ar.socket.rest[7];
    twrite(ar.socket.o, TMP, false);
  }

  function saveHands(h, frame) {
    if (!h.fingerOnly) {
      for (var j = 0; j < h.nodes.length; j++) h.nodes[j].finger = false;
      for (var f = 0; f < h.fingers.length; f++) h.fingers[f].b.finger = true;
      h.fingerOnly = true;
    }
    for (var i = 0; i < h.nodes.length; i++) {
      var b = h.nodes[i], o = b.o, q = o.quaternion, sv = b.saved;
      if (b.finger) {
        if (q._x !== undefined) { sv[3] = q._x; sv[4] = q._y; sv[5] = q._z; sv[6] = q._w; }
        else { sv[3] = q.x; sv[4] = q.y; sv[5] = q.z; sv[6] = q.w; }
        continue;
      }
      tread(sv, o, false);
      if (o === h.root) {
        var z = o[SC];
        b.ssx = z.x; b.ssy = z.y; b.ssz = z.z;
      }
      b.svis = o.visible;
    }
    h.parent = h.root.parent;
    h.parentIndex = unlinkNode(h.root);
    linkNode(frame, h.root, -1);
    h.mounted = true;
    h.active = true;
    for (var m = 0; m < h.meshes.length; m++) {
      h.meshes[m].cull = h.meshes[m].o.frustumCulled;
      h.meshes[m].o.frustumCulled = false;
    }
    activeFp = h;
  }
  function restoreHands() {
    var h = activeFp;
    if (fpArmsHidden) {
      if (fpArms) fpArms.visible = fpArmsVis;
      fpArmsHidden = false;
    }
    if (!h || !h.active) return;
    if (h.mounted) {
      unlinkNode(h.root);
      linkNode(h.parent, h.root, h.parentIndex);
      h.mounted = false;
    }
    for (var i = 0; i < h.nodes.length; i++) {
      var b = h.nodes[i], o = b.o, s = b.saved;
      if (o.quaternion) setQ(o.quaternion, s[3], s[4], s[5], s[6]);
      if (b.finger) continue;
      o.position.x = s[0]; o.position.y = s[1]; o.position.z = s[2];
      if (o === h.root) {
        var z = o[SC];
        z.x = b.ssx; z.y = b.ssy; z.z = b.ssz;
      }
      if (o.visible !== b.svis) o.visible = b.svis;
    }
    for (var m = 0; m < h.meshes.length; m++) h.meshes[m].o.frustumCulled = h.meshes[m].cull;
    h.active = false;
    activeFp = null;
  }

  function placeGun(g, c, dt, t, r, kick) {
    var p = g.p, inner = g.inner;
    var pl = c.player || null;
    var sprinting = fpManual.set ? fpManual.sprinting : !!(pl && pl.sprinting && pl.moving);
    var aim = fpManual.set ? fpManual.aiming : clamp(+c.aimBlend || 0, 0, 1);
    var blocked = r >= 0 || (t >= 0 && t < .32) || aim > .2;
    if (blocked) fpSprint = 0;
    else {
      var goal = sprinting ? 1 : 0;
      fpSprint += (goal - fpSprint) * (1 - LM.exp(-dt * (sprinting ? 9 : 18)));
      if (fpSprint < .0001 && !goal) fpSprint = 0;
    }
    if (!inner) return;
    var s = keep(inner);
    var frame = g.frame;
    if (frame !== inner && frame.parent === inner) {
      var fs = keep(frame);
      setQ(frame.quaternion, 0, p.rotQ[0], 0, p.rotQ[1]);
    }

    var calm = 1 - .78 * aim;
    var ebb = LM.sin(clock * 1.65), side = LM.sin(clock * .93 + .7);
    var step = LM.sin(clock * 10.5), step2 = LM.cos(clock * 10.5);
    var sp = fpSprint;

    /* Rig space: -Z forward, +Y up, +X right. */
    tid(MOVE);
    teuler(MOVE,
      ebb * .006 * calm + kick * .035 - sp * .20 + sp * step2 * .018,
      side * .008 * calm + kick * .012 + sp * .48 + sp * step * .025,
      side * .005 * calm - kick * .018 - sp * .34 + sp * step * .022);

    /* Pivot around the right grip so the carry and sway feel held by the hand. */
    var px = g.pivot[0], py = g.pivot[1], pz = g.pivot[2];
    rotV(MOVE, p.offset[0] - px, p.offset[1] - py, p.offset[2] - pz);
    inner.position.x = px + vx + side * .0015 * calm - sp * .035 - sp * step * .006;
    inner.position.y = py + vy + ebb * .0018 * calm - sp * .035 + sp * LM.abs(step2) * .006;
    inner.position.z = pz + vz + kick * .012 + sp * .025;

    /* The loader authors inner as a uniform-size group; preserve any authored inner turn. */
    tid(TMP);
    TMP[3] = s.qx; TMP[4] = s.qy; TMP[5] = s.qz; TMP[6] = s.qw;
    tmul(TMP2, MOVE, TMP);
    setQ(inner.quaternion, TMP2[3], TMP2[4], TMP2[5], TMP2[6]);
    inner[SC].x = p.size; inner[SC].y = p.size; inner[SC].z = p.size;
  }

  var earlyScene = null;
  var FINGER_SIN = [0, LM.sin(.45), LM.sin(.90), LM.sin(1.35), LM.sin(1.80)];
  var FINGER_COS = [1, LM.cos(.45), LM.cos(.90), LM.cos(1.35), LM.cos(1.80)];
  function refreshMatrices(o) {
    if (earlyScene) return;
    if (o && o.updateMatrixWorld) o.updateMatrixWorld(true);
  }


  /* ======================= V3: 4K FIRST-PERSON HANDS REALISM ======================= */
  var v3 = {
    ads: -1, adsW: 0,
    yawP: null, pitchP: null, lagX: 0, lagY: 0, lagVX: 0, lagVY: 0,
    pyP: null, vyP: 0, air: 0, landT: 0, landPow: 0, drop: 0, dropV: 0,
    act: '', actT: 0, actD: 1, idleT: 0,
    dryT: -1, drySlide: 0,
    meleeSeen: 0, perkN: -1, packN: -1, grenN: -1,
    weight: 1
  };
  var V3_ACT_D = { melee: .46, sip: 1.55, pap: 1.70, throw: .72, inspect: 2.40 };
  function v3Weight(id, g) {
    var k = g && g.kind;
    if (+id === 4099 || k === 'ray') return 1.35;
    if (k === 'lmg' || k === 'belt') return 1.45;
    if (k === 'pump' || k === 'break') return 1.30;
    if (+id === 212 || +id === 4011 || +id === 4012 || k === 'slide' || k === 'revolver') return .72;
    if (k === 'boltaction') return 1.20;
    return 1;
  }
  function v3Start(name) {
    if (isOff()) return false;
    v3.act = name; v3.actT = 0; v3.actD = V3_ACT_D[name] || 1;
    U.v3Actions = (U.v3Actions || 0) + 1;
    return true;
  }
  function v3Cancel() { v3.act = ''; v3.actT = 0; }
  function onDry(ev) { v3.dryT = 0; U.dryClicks = (U.dryClicks || 0) + 1; }

  /* Detect game-driven actions from live context state (no new loops). */
  function v3Detect(c, dt, firing, reloading, sprinting) {
    var gm = c.game;
    if (typeof c.meleeAnim === 'number') {
      if (c.meleeAnim > .2 && v3.meleeSeen <= .2) v3Start('melee');
      v3.meleeSeen = c.meleeAnim;
    }
    if (gm) {
      if (gm.perks && typeof gm.perks.length === 'number') {
        if (v3.perkN >= 0 && gm.perks.length > v3.perkN) v3Start('sip');
        v3.perkN = gm.perks.length;
      }
      if (typeof gm.packCount === 'number') {
        if (v3.packN >= 0 && gm.packCount > v3.packN) v3Start('pap');
        v3.packN = gm.packCount;
      }
      var gr = gm.grenades;
      if (gr && typeof gr === 'object') {
        var n = (+gr.lethal || 0) + (+gr.tactical || 0);
        if (v3.grenN >= 0 && n < v3.grenN) v3Start('throw');
        v3.grenN = n;
      }
    }
    if (v3.act === 'inspect' && (firing || reloading || sprinting)) v3Cancel();
    if (v3.act && v3.act !== 'inspect' && reloading && v3.act !== 'pap') v3Cancel();
    /* Idle inspect after a calm spell. */
    if (!v3.act && !firing && !reloading && !sprinting && v3.adsW < .1) {
      v3.idleT += dt;
      if (v3.idleT > 9) { v3Start('inspect'); v3.idleT = 0; }
    } else if (firing || reloading || sprinting) v3.idleT = 0;
  }

  /* Camera-turn lag, jump lift and landing drop. Returns nothing; fills v3 fields. */
  function v3Motion(c, dt, w) {
    var cam = c.viewCamera || c.camera;
    var yaw = null, pitch = null;
    if (c.player && typeof c.player.yaw === 'number') { yaw = c.player.yaw; pitch = +c.player.pitch || 0; }
    else if (cam && cam.rotation) { yaw = cam.rotation.y; pitch = cam.rotation.x; }
    if (yaw !== null) {
      if (v3.yawP !== null) {
        var dy = yaw - v3.yawP;
        if (dy > LM.PI) dy -= TAU_V3; else if (dy < -LM.PI) dy += TAU_V3;
        var dp = pitch - v3.pitchP;
        var tight = 1 - .7 * v3.adsW;
        var tx = clamp(-dy * 1.3 * w * tight, -.14, .14);
        var ty = clamp(dp * 1.05 * w * tight, -.11, .11);
        /* Damped spring toward the turn lag target; heavier guns lag more and settle slower. */
        var f = 16 / w, dampK = 2 * .78 * f;
        v3.lagVX += ((tx - v3.lagX) * f * f - dampK * v3.lagVX) * dt; v3.lagX += v3.lagVX * dt;
        v3.lagVY += ((ty - v3.lagY) * f * f - dampK * v3.lagVY) * dt; v3.lagY += v3.lagVY * dt;
      }
      v3.yawP = yaw; v3.pitchP = pitch;
    }
    var pl = c.player;
    if (pl && pl.position) {
      var y = pl.position.y;
      if (v3.pyP !== null && dt > 0) {
        var vy = (y - v3.pyP) / dt;
        var grounded = pl.grounded !== false;
        if (!grounded) v3.air = 1;
        if (v3.air && grounded) {
          v3.landPow = clamp(-v3.vyP / 7, .15, 1.4);
          v3.landT = .0001;
          v3.air = 0;
        }
        if (grounded && LM.abs(vy) < .05) v3.air = 0;
        v3.vyP = vy;
        var target = 0;
        if (!grounded) target = clamp(vy * .006 * w, -.03, .035);
        if (v3.landT > 0) {
          v3.landT += dt;
          var lu = v3.landT / .42;
          if (lu >= 1) v3.landT = 0;
          else target -= LM.sin(LM.PI * lu) * .035 * v3.landPow * w * (1 - .5 * lu);
        }
        v3.drop = damp_v3(v3.drop, target, 14, dt);
      }
      v3.pyP = y;
    }
  }
  var TAU_V3 = LM.PI * 2;
  function damp_v3(a, b, l, dt) { return b + (a - b) * LM.exp(-l * dt); }

  /* Per-frame V3 offsets in rig space: [pitch, yaw, twist, x, y, z] for the gun, plus hand action weights. */
  var V3O = [0, 0, 0, 0, 0, 0];
  var V3H = { leftX: 0, leftY: 0, leftZ: 0, leftOn: 0, gunDrop: 0, gunSide: 0, curl: 0, slash: 0 };
  function v3Actions(dt, r) {
    var H = V3H;
    H.leftOn = 0; H.gunDrop = 0; H.gunSide = 0; H.curl = 0; H.slash = 0;
    H.leftX = 0; H.leftY = 0; H.leftZ = 0;
    if (v3.dryT >= 0) {
      v3.dryT += dt;
      if (v3.dryT > .22) v3.dryT = -1;
    }
    if (!v3.act) return;
    v3.actT += dt;
    var u = v3.actT / v3.actD;
    if (u >= 1) { v3Cancel(); return; }
    if (v3.act === 'melee') {
      /* Left-to-right forearm slash with follow-through and recovery. */
      var wind = ease(clamp(u / .22, 0, 1)) * (1 - ease(clamp((u - .22) / .26, 0, 1)));
      var sw = ease(clamp((u - .22) / .26, 0, 1)) * (1 - ease(clamp((u - .62) / .38, 0, 1)));
      H.slash = sw; H.leftOn = ease(clamp(u / .12, 0, 1)) * (1 - ease(clamp((u - .8) / .2, 0, 1)));
      H.leftX = -.16 * wind + .34 * sw;
      H.leftY = .10 * wind - .06 * sw;
      H.leftZ = .10 * wind - .22 * sw;
      H.gunDrop = .35 * H.leftOn; H.gunSide = .05 * H.leftOn;
    } else if (v3.act === 'sip') {
      /* Perk bottle: raise, twist cap off, tilt for a sip, toss aside. */
      var raise = ease(clamp(u / .22, 0, 1)) * (1 - ease(clamp((u - .80) / .20, 0, 1)));
      var twist = bell(clamp((u - .22) / .18, 0, 1));
      var tilt = ease(clamp((u - .42) / .12, 0, 1)) * (1 - ease(clamp((u - .66) / .12, 0, 1)));
      H.leftOn = raise;
      H.leftX = -.10 * raise; H.leftY = .20 * raise + .05 * tilt; H.leftZ = -.06 * raise;
      H.curl = twist;
      H.gunDrop = .55 * raise; H.gunSide = .04 * raise;
    } else if (v3.act === 'pap') {
      /* Hands-together knuckle flex while the gears spin, then the upgraded weapon snaps in. */
      var tog = ease(clamp(u / .18, 0, 1)) * (1 - ease(clamp((u - .62) / .14, 0, 1)));
      var snap = ease(clamp((u - .76) / .10, 0, 1)) * (1 - ease(clamp((u - .86) / .14, 0, 1)));
      var flex = bell(clamp((u - .30) / .26, 0, 1));
      H.leftOn = tog;
      H.leftX = .12 * tog; H.leftY = .06 * tog + .015 * flex; H.leftZ = -.10 * tog;
      H.curl = flex;
      H.gunDrop = .7 * tog + .25 * (1 - ease(clamp((u - .76) / .24, 0, 1))) * (u > .62 ? 1 : 0) - .12 * snap;
    } else if (v3.act === 'throw') {
      var pull = ease(clamp(u / .30, 0, 1)) * (1 - ease(clamp((u - .42) / .18, 0, 1)));
      var flick = ease(clamp((u - .42) / .16, 0, 1)) * (1 - ease(clamp((u - .70) / .30, 0, 1)));
      H.leftOn = ease(clamp(u / .15, 0, 1)) * (1 - ease(clamp((u - .8) / .2, 0, 1)));
      H.leftX = -.08 * pull + .06 * flick; H.leftY = .12 * pull + .16 * flick; H.leftZ = .16 * pull - .34 * flick;
      H.gunDrop = .3 * H.leftOn;
    } else if (v3.act === 'inspect') {
      var look = ease(clamp(u / .18, 0, 1)) * (1 - ease(clamp((u - .80) / .20, 0, 1)));
      H.gunSide = 0; H.inspect = look;
    }
  }

  function v3ApplyGun(g, id) {
    var inner = g.inner;
    if (!inner) return;
    var w = v3.weight;
    var O = V3O, H = V3H;
    var pitch = v3.lagY + H.gunDrop * -.0;
    var yaw = v3.lagX;
    var twist = -v3.lagX * .6;
    var px = v3.lagX * .05, py = v3.drop + v3.lagY * .04, pz = 0;
    /* ADS: centre the weapon and calm it. */
    if (v3.adsW > .001) {
      var a = v3.adsW;
      yaw *= 1 - .6 * a; pitch *= 1 - .6 * a;
    }
    if (H.gunDrop) { py -= .07 * H.gunDrop; pitch -= .25 * H.gunDrop; px += H.gunSide; }
    if (v3.act === 'inspect' && H.inspect) {
      yaw += .42 * H.inspect; twist += .55 * H.inspect; pitch += .10 * H.inspect;
      px += .02 * H.inspect; py += .03 * H.inspect;
    }
    if (v3.dryT >= 0) {
      var dk = LM.sin(LM.PI * clamp(v3.dryT / .22, 0, 1));
      pitch += .018 * dk; pz += .004 * dk;
    }
    if (pitch === 0 && yaw === 0 && twist === 0 && px === 0 && py === 0 && pz === 0) return;
    tid(MOVE);
    teuler(MOVE, pitch, yaw, twist);
    var qx = MOVE[3], qy = MOVE[4], qz = MOVE[5], qw = MOVE[6];
    var iq = inner.quaternion;
    /* Pre-multiply the V3 turn onto the already placed gun rotation. */
    var ax = iq.x, ay = iq.y, az = iq.z, aw = iq.w;
    setQ(iq,
      qw * ax + qx * aw + qy * az - qz * ay,
      qw * ay - qx * az + qy * aw + qz * ax,
      qw * az + qx * ay - qy * ax + qz * aw,
      qw * aw - qx * ax - qy * ay - qz * az);
    inner.position.x += px; inner.position.y += py; inner.position.z += pz;
  }

  function animateFpHands(id, rec, dt, vm, c) {
    var h = fp.full, model = vm.model;
    if (!gunReady(model, id)) return;
    var g = compileFpGun(model, id, h);
    if (!g) return;
    if (fpCycleG !== g) {
      if (isUnder(g.frame, h.root)) return;
      fpCycleG = g;
    }

    var t = +shotId === +id ? shotT : -1;
    var r = rlOn && +rlId === +id ? clamp(rlT / rlD, 0, 1) : -1;
    if (fpLastModel !== model) {
      fpCancel = 0; fpWasReload = 0; fpSprint = 0;
      fpLastModel = model;
    }
    fpLastGun = g.p.name;
    if (r >= 0) reloadParts(g, r);

    var kick = 0, trigger = 0;
    if (t >= 0) {
      var power = g.kind === 'pump' || g.kind === 'break' || g.kind === 'revolver' || g.kind === 'boltaction' ? 1.45 :
        g.kind === 'ray' ? 1.25 : g.kind === 'lmg' || g.kind === 'belt' ? 1.1 : 1;
      kick = power * LM.exp(-t * 12) * LM.cos(t * 19);
      if (t > .65) kick = 0;
      trigger = t <= .055 ? 1 : 1 - seg(t, .055, .19);
    }

    placeGun(g, c, dt, t, r, kick);
    v3.weight = v3Weight(id, g);
    var adsGoal = v3.ads >= 0 ? v3.ads : (fpManual.set ? fpManual.aiming : clamp(+c.aimBlend || 0, 0, 1));
    v3.adsW = damp_v3(v3.adsW, adsGoal, 16, dt);
    if (v3.adsW < .001 && !adsGoal) v3.adsW = 0;
    var plS = c.player;
    var sprintingNow = fpManual.set ? fpManual.sprinting : !!(plS && plS.sprinting && plS.moving);
    v3Detect(c, dt, t >= 0 && t < .2, r >= 0, sprintingNow);
    v3Motion(c, dt, v3.weight);
    v3Actions(dt, r);
    v3ApplyGun(g, id);
    saveHands(h, g.frame);
    h.lastG = g;

    var p = g.p, size = g.handSize || 1;
    tcopy(ROOT, g.rootBase);
    ROOT[7] = size;
    twrite(h.root, ROOT, true);
    h.root.visible = true;
    tinv(ROOTINV, ROOT);

    /* Right wrist turns around the grip point, keeping the palm on the weapon. */
    tid(MOVE);
    teuler(MOVE, .018 * kick, -.025 * kick, .115 * kick + .012 * fpSprint);
    tmul(TMP, MOVE, g.rightHand);
    rotV(MOVE, g.rightHand[0] - p.right[0], g.rightHand[1] - p.right[1], g.rightHand[2] - p.right[2]);
    TMP[0] = p.right[0] + vx - .004 * kick;
    TMP[1] = p.right[1] + vy + .002 * kick;
    TMP[2] = p.right[2] + vz;
    TMP[7] = size;

    if (g.kind === 'pump') pumpSupport(g);
    else { targetSupport(g, LEFT); leftCurl = 1; }
    if (r >= 0) leftReload(g, r);

    if (V3H.leftOn > .001 && r < 0) {
      LEFT[0] += V3H.leftX * V3H.leftOn;
      LEFT[1] += V3H.leftY * V3H.leftOn;
      LEFT[2] += V3H.leftZ * V3H.leftOn;
    }

    if (fpWasReload && r < 0) {
      tcopy(LEFT_CANCEL, LEFT_PREV);
      fpCancel = (LM.abs(LEFT_CANCEL[0] - LEFT[0]) + LM.abs(LEFT_CANCEL[1] - LEFT[1]) + LM.abs(LEFT_CANCEL[2] - LEFT[2])) > .015 ? 1 : 0;
    }
    if (r >= 0) fpCancel = 0;
    else if (fpCancel > 0) {
      fpCancel = LM.max(0, fpCancel - dt / .12);
      tmix(LEFT, LEFT, LEFT_CANCEL, ease(fpCancel));
    }
    fpWasReload = r >= 0 ? 1 : 0;
    tcopy(LEFT_PREV, LEFT);

    /* Arrange arm evaluation after preserving the right-hand target. */
    tmul(RIGHT, ROOTINV, TMP);
    tcopy(TMP, LEFT);
    TMP[7] = size;
    tmul(TMP2, TMP, h.arms[1].socketToHand);
    tmul(DESIRED, ROOTINV, TMP2);
    RIGHT[7] = h.arms[0].h.global[7];
    DESIRED[7] = h.arms[1].h.global[7];

    /* Anchor both shoulders in camera space so ADS keeps the left arm clear of the sights. */
    var cam = c && c.viewCamera ? c.viewCamera : null, cur = g.frame, hops = 0;
    tid(CAM_ACC);
    while (cur && cur !== cam && hops < 12) {
      tread(CAM_STEP, cur, false);
      tmul(CAM_ACC, CAM_STEP, CAM_ACC);
      cur = cur.parent; hops++;
    }
    if (cam && cur === cam) {
      tmul(CAM_H2C, CAM_ACC, ROOT);
      tinv(CAM_C2H, CAM_H2C);
      tpoint(SH_R, CAM_C2H, SR_CAM);
      tpoint(SH_L, CAM_C2H, SL_CAM);
      rotV(CAM_C2H, .45, -1, .12); POLE_R[0] = vx; POLE_R[1] = vy; POLE_R[2] = vz;
      rotV(CAM_C2H, -.45, -1, .12); POLE_L[0] = vx; POLE_L[1] = vy; POLE_L[2] = vz;
    } else {
      SR_GUN[0] = p.right[0] - .34; SR_GUN[1] = p.right[1] - .14; SR_GUN[2] = p.right[2] + .16;
      SL_GUN[0] = p.right[0] - .34; SL_GUN[1] = p.right[1] - .14; SL_GUN[2] = p.right[2] - .28;
      tpoint(SH_R, ROOTINV, SR_GUN);
      tpoint(SH_L, ROOTINV, SL_GUN);
      rotV(ROOTINV, 0, -1, .45); POLE_R[0] = vx; POLE_R[1] = vy; POLE_R[2] = vz;
      rotV(ROOTINV, 0, -1, -.45); POLE_L[0] = vx; POLE_L[1] = vy; POLE_L[2] = vz;
    }

    /* solveArm shares scratch transforms, so keep both targets in dedicated storage. */
    tcopy(RIGHT_TARGET, RIGHT);
    tcopy(LEFT_TARGET, DESIRED);
    var sway = LM.sin(clock * 1.65) * .0012;
    solveArm(h.arms[0], RIGHT_TARGET, 0, sway, .07 * kick, SH_R, POLE_R);
    solveArm(h.arms[1], LEFT_TARGET, 1, sway, .025 * kick, SH_L, POLE_L);

    var tension = LM.abs(kick);
    var reloadBell = r >= 0 ? bell(r) : 0;
    var away = reloadBell * .35 + fpSprint * .30;
    var pumpTight = g.kind === 'pump' && t > .12 && t < .46 ? .06 * bell((t - .12) / .34) : 0;
    var leftBase = (leftCurl - 1) * .65 + tension * .025 + pumpTight;
    var sn0 = LM.sin(clock * 1.65), cs0 = LM.cos(clock * 1.65);
    for (var i = 0; i < 30; i++) {
      var fg = h.fingers[i], b = fg.b, o = b.o;
      if (fg.side === 0 && fg.f === 0) {
        tmix(FING, g.idle[i], g.pull[i], trigger);
        if (away > 0 && trigger < 1) {
          tmix(FING, FING, b.rest, clamp(away, 0, .5) * (1 - trigger));
        }
      } else {
        tcopy(FING, g.grip[i]);
        var add = 0;
        if (fg.side === 0) {
          add = tension * (fg.f === 4 ? .075 : .045);
          add += reloadBell * .025;
        } else {
          add = leftBase + (sn0 * FINGER_COS[fg.f] + cs0 * FINGER_SIN[fg.f]) * .008;
        }
        if (fg.side === 0 && v3.adsW > .01) add += .06 * v3.adsW;
        if (fg.side === 1 && V3H.curl > 0) add += .35 * V3H.curl * V3H.leftOn;
        if (fg.side === 1 && V3H.slash > 0) add -= .25 * V3H.slash;
        if (add) {
          tid(SPREAD);
          teuler(SPREAD, add * (fg.f === 4 ? .65 : 1), 0, fg.f === 4 && fg.j === 1 ? add * (fg.side === 0 ? .5 : -.5) : 0);
          tmul(FING2, FING, SPREAD);
          FING[3] = FING2[3]; FING[4] = FING2[4]; FING[5] = FING2[5]; FING[6] = FING2[6];
        }
      }
      setQ(o.quaternion, FING[3], FING[4], FING[5], FING[6]);
    }

    /* Hide only the Zombies procedural arms while the 4K hands are drawn. */
    if (fpArmsOwner !== c) {
      fpArmsOwner = c; fpArms = null;
      var cam = c.viewCamera;
      if (cam && cam.children) for (var ai = 0; ai < cam.children.length; ai++) {
        if (cam.children[ai].name === 'glx-zombies-arms') { fpArms = cam.children[ai]; break; }
      }
    }
    if (fpArms) {
      fpArmsVis = fpArms.visible; fpArmsHidden = true; fpArms.visible = false;
    }

    /* Three updates world matrices before the scene's before-render callback. */
    if (g.inner) refreshMatrices(g.inner);
    else { refreshMatrices(g.frame); refreshMatrices(h.root); }
  }
  var RIGHT_TARGET = tf(), LEFT_TARGET = tf(), fpCycleG = null;


  var hiddenFp = null, hiddenFpVis = true;
  function hideInactiveHands() {
    if (!fp || !fp.full || activeFp) return;
    hiddenFp = fp.full.root;
    hiddenFpVis = hiddenFp.visible;
    hiddenFp.visible = false;
  }
  function restoreInactiveHands() {
    if (hiddenFp) { hiddenFp.visible = hiddenFpVis; hiddenFp = null; }
  }
  A.setAds = function (v) { v3.ads = (v === null || v === undefined || v === false) ? -1 : clamp(+v || 0, 0, 1); return v3.ads; };
  A.triggerMelee = function () { return v3Start('melee'); };
  A.triggerPerkSip = function () { return v3Start('sip'); };
  A.triggerPapCrack = function () { return v3Start('pap'); };
  A.triggerThrow = function () { return v3Start('throw'); };
  A.triggerInspect = function () { return v3Start('inspect'); };
  A.triggerDryClick = function () { onDry(null); return true; };
  A.cancelFpAction = function () { v3Cancel(); return true; };
  A.fpV3Info = function () {
    return { action: v3.act, actionU: v3.act ? +(v3.actT / v3.actD).toFixed(4) : 0, ads: +v3.adsW.toFixed(4),
      lagX: +v3.lagX.toFixed(5), lagY: +v3.lagY.toFixed(5), drop: +v3.drop.toFixed(5), weight: v3.weight,
      dry: v3.dryT >= 0 ? 1 : 0, landT: +v3.landT.toFixed(4) };
  };
  if (!W.__glxZombiesGuns) W.__glxZombiesGuns = A;

  A.restoreFpHands = function () {
    restoreAll();
    if (fp && fp.full) {
      var h = fp.full;
      for (var i = 0; i < h.nodes.length; i++) {
        var b = h.nodes[i], o = b.o, s = b.rest, z = o[SC];
        twrite(o, s, false);
        z.x = b.sx; z.y = b.sy; z.z = b.sz;
        o.visible = b.vis;
      }
    }
    fpSprint = 0; fpCancel = 0; fpWasReload = 0;
    return true;
  };

  /* ---------- frame ---------- */
  function ctxOf() { var z = W.__glxZombies; return z && z.context ? z.context : null; }
  function before() {
    restoreAll();
    if (isOff()) { lastMs = -1; if (fp && fp.full) A.restoreFpHands(); return; }
    var c = ctxOf();
    if (!c || !c.viewmodels) { hideInactiveHands(); return; }
    listen();
    frameNo++;
    var now = W.performance && W.performance.now ? W.performance.now() : Date.now();
    var dt = lastMs < 0 ? 1 / 60 : (now - lastMs) / 1000;
    lastMs = now;
    if (!(dt > 0)) dt = .001;
    if (dt > .1) dt = .1;
    clock += dt;
    if (shotT >= 0) { shotT += dt; if (shotT > 1.4) shotT = -1; }
    if (rlOn) { rlT += dt; if (cueOn) advanceReloadCues(rlT / rlD); if (rlT > rlD + .05) { rlOn = 0; } }
    var id = c.gunId, vm = c.viewmodels[id];
    if (!vm || !vm.model || !vm.holder || !vm.holder.visible) { hideInactiveHands(); return; }
    var fullHands = !!(fp && fp.full);
    if (!KIND[id] && !(fullHands && (KIND_FP(id)))) { hideInactiveHands(); return; }
    var t0 = now;
    try {
      var rec = recOf(vm.model);
      if (fullHands && (KIND[id] || +id === 212 || +id === 213)) {
        if (KIND[id]) animateGun(id, rec, dt, vm);
        animateFpHands(id, rec, dt, vm, c);
        if (!activeFp) hideInactiveHands();
      } else if (fullHands) {
        animateFpHands(id, rec, dt, vm, c);
        if (!activeFp) hideInactiveHands();
      } else {
        animateGun(id, rec, dt, vm);
        followPart(id, rec);
      }
      U.frames++;
    } catch (e) { U.errors++; U.lastError = String(e && e.stack || e); }
    var ms = (W.performance && W.performance.now ? W.performance.now() : Date.now()) - t0;
    U.msFrame = U.msFrame ? U.msFrame * .95 + ms * .05 : ms;
    if (ms > U.msPeak) U.msPeak = ms;
  }
  function KIND_FP(id) {
    if (+id === 212 || +id === 213) return true;
    return !!(anchorMap && (anchorMap[String(id)] || anchorMap[id]));
  }
  function after() { restoreAll(); }

  /* In the live renderer, pose the new hands before Three's normal matrix pass.
     Direct scene-callback tests and other renderers use the fallback matrix pass. */
  function hookFpRenderer(c, vs) {
    var R = c.renderer;
    if (!R || typeof R.render !== 'function') return;
    var st = R.__glxFpHandsRender;
    if (!st) {
      st = { scenes: [] };
      R.__glxFpHandsRender = st;
      var render0 = R.render;
      R.render = function (scene, camera) {
        var c0 = ctxOf();
        if (!earlyScene && fp && fp.full && c0 && c0.viewScene === scene &&
            scene.autoUpdate !== false && scene.matrixWorldAutoUpdate !== false &&
            st.scenes.indexOf(scene) >= 0) {
          earlyScene = scene;
          try {
            before();
            return render0.apply(this, arguments);
          } finally {
            after();
            earlyScene = null;
          }
        }
        return render0.apply(this, arguments);
      };
    }
    if (st.scenes.indexOf(vs) < 0) st.scenes.push(vs);
  }

  A.attach = function (c) {
    if (!c) return false;
    var ok = false;
    var vs = c.viewScene;
    if (vs && !vs.__glxAniZombiesGunsHooked) {
      var pb = vs.onBeforeRender, pa = vs.onAfterRender;
      vs.onBeforeRender = function () {
        if (typeof pb === 'function') { try { pb.apply(this, arguments); } catch (_) {} }
        if (earlyScene !== vs) before();
      };
      vs.onAfterRender = function () {
        after();
        if (typeof pa === 'function') { try { pa.apply(this, arguments); } catch (_) {} }
      };
      vs.__glxAniZombiesGunsHooked = 1;
      U.hooked++;
      ok = true;
    } else if (vs) ok = true;
    if (vs) hookFpRenderer(c, vs);
    listen();
    var P = W.__glxZombiesPropsAni;
    if (P && P.attach) P.attach(c);
    return ok;
  };
  A.enabled = function () { return !isOff(); };
  A.partsOf = function (model) { var r = recOf(model); var out = {}; for (var k in r.parts) out[k] = r.parts[k].length; out.FlameFX = r.flames.length; return out; };
  A.kindOf = function (id) { return KIND[id] || null; };
  A.fireForTest = function (id) { onFire({ id: id }); };
  A.reloadForTest = function (id, d) { onReload({ id: id, weapon: { reloadTotal: d } }); };
  A.beforeForTest = before;
  A.afterForTest = after;
})(typeof window !== 'undefined' ? window : globalThis);
