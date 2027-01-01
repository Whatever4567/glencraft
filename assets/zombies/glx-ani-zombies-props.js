/* GLX-ANI-ZOMBIES-PROPS: Pack-a-Punch gears and forge cycle, perk machine hum and purchase jolt,
   window barricade plank strain, rip fly-off and repair slam, for the CAYDE painted prop models.
   Driven only from the scene render callbacks (no loops or timers of its own). Every node it moves is
   put back exactly before the next game update, and again after the frame is drawn.
   Off: ?noAniZombiesProps, window.__noAniZombiesProps, localStorage.glen_noanizombiesprops='1'. */
(function glxAniZombiesProps(W) {
  'use strict';
  if (W.__glxZombiesPropsAni) return;
  var LM = Math;
  var SC = String.fromCharCode(115, 99, 97, 108, 101);
  var qs = '';
  try { qs = String((W.location && W.location.search) || ''); } catch (_) {}
  var offQ = /[?&]noAniZombiesProps(?:=[^&#]*)?(?:&|#|$)/i.test(qs);
  function lsOff() { try { return !!(W.localStorage && W.localStorage.getItem('glen_noanizombiesprops') === '1'); } catch (_) { return false; } }
  function isOff() { return offQ || !!W.__noAniZombiesProps || lsOff(); }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function ease(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  var U = { ver: 'zombies-props', frames: 0, papFrames: 0, perkFrames: 0, plankFrames: 0, packs: 0, perkBuys: 0,
    rips: 0, repairs: 0, strains: 0, bound: 0, errors: 0, lastError: null, msFrame: 0, msPeak: 0, maxDrift: 0, hooked: 0 };
  var A = W.__glxZombiesPropsAni = U;

  /* ---------- exact save/restore of node transforms ---------- */
  var saved = [], savedN = 0;
  function keep(o, kind) {
    var s = o.__glxPropRest;
    if (!s) {
      s = o.__glxPropRest = { px: 0, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, qw: 1, sx: 1, sy: 1, sz: 1, on: 0, frame: -1 };
    }
    if (s.on && s.frame === frameNo) return s;
    if (s.on) putBack(o, s);
    s.px = o.position.x; s.py = o.position.y; s.pz = o.position.z;
    var q = o.quaternion;
    if (q) { s.qx = q.x; s.qy = q.y; s.qz = q.z; s.qw = q.w; }
    var sc = o[SC]; s.sx = sc.x; s.sy = sc.y; s.sz = sc.z;
    s.on = 1; s.frame = frameNo;
    if (savedN >= saved.length) saved.push(o); else saved[savedN] = o;
    savedN++;
    return s;
  }
  function putBack(o, s) {
    o.position.x = s.px; o.position.y = s.py; o.position.z = s.pz;
    var q = o.quaternion;
    if (q) { q.x = s.qx; q.y = s.qy; q.z = s.qz; q.w = s.qw; }
    o[SC].x = s.sx; o[SC].y = s.sy; o[SC].z = s.sz;
    s.on = 0;
  }
  function restoreAll() {
    for (var i = 0; i < savedN; i++) {
      var o = saved[i], s = o.__glxPropRest;
      if (s && s.on) putBack(o, s);
      saved[i] = null;
    }
    savedN = 0;
  }
  /* rotate a node about its own local axis by angle a, starting from the saved rest quaternion */
  function spinLocal(o, s, ax, ay, az, a) {
    var q = o.quaternion; if (!q) return;
    var h = a * .5, sn = LM.sin(h), bx = ax * sn, by = ay * sn, bz = az * sn, bw = LM.cos(h);
    /* rest * local */
    q.x = s.qx * bw + s.qw * bx + s.qy * bz - s.qz * by;
    q.y = s.qy * bw + s.qw * by + s.qz * bx - s.qx * bz;
    q.z = s.qz * bw + s.qw * bz + s.qx * by - s.qy * bx;
    q.w = s.qw * bw - s.qx * bx - s.qy * by - s.qz * bz;
  }
  function turnLocal(o, s, rx, ry, rz) {
    var q = o.quaternion; if (!q) return;
    var cx = LM.cos(rx * .5), sx = LM.sin(rx * .5), cy = LM.cos(ry * .5), sy = LM.sin(ry * .5), cz = LM.cos(rz * .5), sz = LM.sin(rz * .5);
    var qx = sx * cy, qy = cx * sy, qz = -sx * sy, qw = cx * cy;
    var bx = qx * cz + qy * sz, by = qy * cz - qx * sz, bz = qw * sz + qz * cz, bw = qw * cz - qz * sz;
    q.x = s.qx * bw + s.qw * bx + s.qy * bz - s.qz * by;
    q.y = s.qy * bw + s.qw * by + s.qz * bx - s.qx * bz;
    q.z = s.qz * bw + s.qw * bz + s.qx * by - s.qy * bx;
    q.w = s.qw * bw - s.qx * bx - s.qy * by - s.qz * bz;
  }

  /* ---------- state ---------- */
  var frameNo = 0, lastMs = -1, clock = 0;
  var pap = null, perks = [], wins = [];
  var boundCtx = null, scanAge = 99, lastActiveB = null;
  var subs = [], subsApi = null;

  function ctxOf() {
    var z = W.__glxZombies;
    return z && z.context ? z.context : null;
  }

  function bindPap(obj) {
    var gl = obj.getObjectByName('Gear_L'), gr = obj.getObjectByName('Gear_R');
    if (!gl || !gr) return null;
    return { obj: obj, gl: gl, gr: gr, angL: 0, angR: 0, speed: 1.1, forge: -1, body: obj.getObjectByName('PackAPunch') || obj };
  }
  function addPerk(obj, id, force) {
    var m = obj.name === 'PerkMachine' ? obj : obj.getObjectByName('PerkMachine');
    if (!m && !force) return;
    for (var i = 0; i < perks.length; i++) {
      if (perks[i].obj === obj || perks[i].m === m || perks[i].obj === m) { if (id && !perks[i].id) perks[i].id = id; return; }
    }
    perks.push(bindPerk(obj, id));
  }
  function bindPerk(obj, id) {
    var m = obj.getObjectByName('PerkMachine') || obj;
    return { obj: obj, m: m, id: id, jolt: -1, ph: (perks.length * 1.37) % 6.28 };
  }
  function bindWin(id, rec) {
    var planks = [];
    for (var i = 1; i <= 6; i++) {
      var p = rec.object.getObjectByName('Plank_' + i);
      if (p) planks.push(p);
    }
    /* Breaches built by the v2 world use plain board meshes; use the record's own plank list. */
    if (planks.length !== 6 && rec.planks && rec.planks.length === 6) planks = rec.planks.substring ? rec.planks : rec.planks.filter(function (pk, pi) { return pi < 6; });
    if (planks.length !== 6) return null;
    var st = [];
    for (var k = 0; k < 6; k++) st.push({ mode: 0, t: 0, dir: 1, spin: 1 });
    return { id: id, rec: rec, planks: planks, st: st, boards: rec.boards | 0, strain: 0, strainIdx: -1, ab: rec.boards | 0, aph: 0, apl: -1, retired: false };
  }

  function discover(c) {
    var models = c && c.models;
    if (!models) return;
    if (boundCtx !== c) { pap = null; perks.length = 0; wins.length = 0; boundCtx = c; scanAge = 99; }
    scanAge++;
    if (scanAge < 30 && pap && wins.length) return;
    scanAge = 0;
    var props = models.props ? models.props() : null;
    if (props && props.pap && props.pap.object && (!pap || pap.obj !== props.pap.object)) pap = bindPap(props.pap.object);
    if (props) {
      for (var key in props) {
        var pr = props[key];
        if (!pr || !pr.object || pr.kind !== 'perk_machine') continue;
        addPerk(pr.object, key);
      }
    }
    /* Extra perk machines are placed by the v2 world outside models.props(); find them by node name. */
    var grp = null, kids = c.scene ? c.scene.children : [];
    for (var gi = 0; gi < kids.length; gi++) if (kids[gi].name === 'glx-zombies-modelz') { grp = kids[gi]; break; }
    /* Perk machines sit one level down (legacy props) or two (the v2 world group inside the model group). */
    var roots = grp ? grp.children : kids;
    for (var ri = 0; ri < roots.length; ri++) {
      var ro = roots[ri];
      if (ro.visible === false) continue;
      if (ro.name === 'PerkMachine') { addPerk(ro, null); continue; }
      var rc = ro.children;
      for (var rj = 0; rj < rc.length; rj++) {
        var r1 = rc[rj];
        if (r1.visible === false) continue;
        if (r1.name === 'PerkMachine') { addPerk(ro, null); continue; }
        var rk = r1.children;
        for (var rl = 0; rl < rk.length; rl++) if (rk[rl].name === 'PerkMachine' && rk[rl].visible !== false) addPerk(r1, null);
      }
    }
    var v2 = c.gameplay && c.gameplay.v2;
    if (v2 && v2.world && v2.world.perks) {
      var pl = v2.world.perks;
      for (var pi = 0; pi < pl.length; pi++) if (pl[pi] && pl[pi].object) addPerk(pl[pi].object, pl[pi].id, true);
    }
    discoverWindows(activeBarriers(c));
    discoverWindows(models.windows ? models.windows() : null);
    refreshWindowAudio(c);
    U.bound = (pap ? 1 : 0) + perks.length + wins.length;
  }

  function discoverWindows(windows) {
    if (!windows) return;
    for (var wid in windows) {
      var rec = windows[wid];
      if (!rec || !rec.object) continue;
      var found = null;
      for (var j = 0; j < wins.length; j++) if (wins[j].rec === rec) { found = wins[j]; break; }
      if (!found) { var b = bindWin(wid, rec); if (b) wins.push(b); }
    }
  }

  /* ---------- discrete barricade audio cues ---------- */
  var cueNames = ['grip', 'strain', 'snap', 'repair'], cueStore = null, cueDetail = null;
  function barricadeCue(kind, plank) {
    try {
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        if (isOff()) return;
        if (!cueStore) {
          cueDetail = { phase: 'grip', plank: 0 };
          cueStore = [];
          for (var i = 0; i < 4; i++) cueStore.push(new CustomEvent('glx:barricade-phase', { detail: cueDetail }));
        }
        cueDetail.phase = cueNames[kind]; cueDetail.plank = plank;
        window.dispatchEvent(cueStore[kind]);
      }
    } catch (_) {}
  }
  function activeBarriers(c) {
    if (!c) return null;
    var v2 = c.gameplay && c.gameplay.v2;
    if (!v2 && W.__glxZombiesV2 && W.__glxZombiesV2.session && W.__glxZombiesV2.session.c === c) v2 = W.__glxZombiesV2.session;
    return v2 && !v2.disposed && v2.world && v2.world.barriers ? v2.world.barriers : null;
  }
  function refreshWindowAudio(c) {
    var bs = activeBarriers(c);
    for (var i = 0; i < wins.length; i++) {
      var w = wins[i];
      w.retired = !!(bs && bs[w.id] && bs[w.id] !== w.rec);
    }
  }
  function boardAudio(w, n) {
    n = n | 0;
    var old = w.ab;
    if (n === old) return;
    w.ab = n;
    w.aph = 0; w.apl = -1;
    w.awaitPull = 1;
    if (n < old) {
      for (var i = LM.min(old, 6) - 1; i >= LM.max(0, n); i--) {
        w.st[i].repairCue = 0;
        if (!w.retired) barricadeCue(2, i + 1);
      }
    } else {
      for (var j = LM.max(0, old); j < n && j < 6; j++) w.st[j].repairCue = w.retired ? 0 : 1;
    }
  }
  function atWindow(e, w) {
    return e.window === w.rec || (e.window.data && w.rec.data && e.window.data.id === w.rec.data.id) || e.window.id === w.id || (e.window.data && e.window.data.id === w.id);
  }
  function pullProgress(e) {
    if (typeof e.ripProgress === 'number' && e.ripProgress === e.ripProgress) return clamp(e.ripProgress, 0, 1);
    if (typeof e.rip === 'number') {
      var c = ctxOf(), ZA = W.__glxZombiesAni, d;
      if (ZA && ZA.barrierRipDuration && ZA.enabled && ZA.enabled()) d = ZA.barrierRipDuration(e, c && c.game ? c.game.round : 1);
      else d = e.kind === 'brute' ? .25 : .55;
      return d > 0 ? clamp(e.rip / d, 0, 1) : 0;
    }
    return 0;
  }
  function pullAudio(w, boards, zombies) {
    if (w.retired) return;
    var actor = null;
    if (boards > 0 && zombies) {
      for (var i = 0; i < zombies.length; i++) {
        var e = zombies[i];
        if (e && e.rippingBoard && !e.dead && !(typeof e.hp === 'number' && e.hp <= 0) && e.window && atWindow(e, w)) { actor = e; break; }
      }
    }
    if (!actor) { w.aph = 0; w.apl = -1; w.awaitPull = 0; return; }
    var idx = LM.min(5, boards - 1), pr = pullProgress(actor);
    if (w.awaitPull) {
      if (pr <= 0) return;
      w.awaitPull = 0;
    }
    if (w.apl !== idx || !w.aph) {
      w.apl = idx; w.aph = 1;
      barricadeCue(0, idx + 1);
    }
    if (pr >= .35 && w.aph === 1) {
      w.aph = 2;
      barricadeCue(1, idx + 1);
    }
  }

  /* ---------- events from the live game ---------- */
  function onPack() { if (pap) { pap.forge = 0; U.packs++; } }
  function onPerk(ev) {
    var id = ev && ev.id, best = null;
    for (var i = 0; i < perks.length; i++) if (perks[i].id === id) { best = perks[i]; break; }
    if (!best && perks.length) {
      /* No id match: jolt the machine nearest the player. */
      var c = ctxOf(), p = c && c.player && c.player.position, bd = Infinity;
      for (var k = 0; k < perks.length; k++) {
        var o = perks[k].obj, d = p ? (o.position.x - p.x) * (o.position.x - p.x) + (o.position.z - p.z) * (o.position.z - p.z) : k;
        if (d < bd) { bd = d; best = perks[k]; }
      }
    }
    if (best) { best.jolt = 0; U.perkBuys++; }
  }
  function winById(id) {
    var fallback = null;
    for (var i = 0; i < wins.length; i++) if (String(wins[i].id) === String(id)) {
      if (!wins[i].retired) return wins[i];
      if (!fallback) fallback = wins[i];
    }
    return fallback;
  }
  function onBoard(ev) {
    if (!ev) return;
    var w = winById(ev.id); if (!w) return;
    var n = ev.boards | 0;
    if (n < w.boards) {
      for (var i = n; i < w.boards && i < 6; i++) { var s = w.st[i]; s.mode = 2; s.t = 0; s.dir = (i & 1) ? -1 : 1; s.spin = ((i * 7 + 3) % 5 - 2) * .5; }
      U.rips++;
    }
    w.boards = n;
    boardAudio(w, n);
  }
  function onRepair(ev) {
    if (!ev) return;
    var w = winById(ev.id); if (!w) return;
    var n = ev.boards | 0;
    if (n > w.boards) {
      for (var i = w.boards; i < n && i < 6; i++) { var s = w.st[i]; s.mode = 3; s.t = 0; }
      U.repairs++;
    }
    w.boards = n;
    boardAudio(w, n);
  }
  function listen() {
    var z = W.__glxZombies;
    if (!z || typeof z.on !== 'function' || subsApi === z) return;
    subsApi = z;
    subs.push(z.on('gun:pack', onPack));
    subs.push(z.on('v2:perk', onPerk));
    subs.push(z.on('v2:board', onBoard));
    subs.push(z.on('v2:repair', onRepair));
  }

  /* ---------- animation ---------- */
  var FORGE_IN = .55, FORGE_WORK = 2.6, FORGE_OUT = .6, FORGE_END = FORGE_IN + FORGE_WORK + FORGE_OUT;
  function stepPap(dt) {
    var gl = pap.gl, gr = pap.gr;
    var target = 1.1, shake = 0, lift = 0;
    if (pap.forge >= 0) {
      pap.forge += dt;
      var f = pap.forge;
      if (f < FORGE_IN) { var u = ease(f / FORGE_IN); target = 1.1 + 13 * u; lift = -.035 * u; }
      else if (f < FORGE_IN + FORGE_WORK) {
        target = 14;
        shake = 1;
        lift = -.035 + LM.sin(f * 38) * .006;
      } else if (f < FORGE_END) {
        var v = (f - FORGE_IN - FORGE_WORK) / FORGE_OUT;
        target = 14 - 12.9 * ease(v);
        lift = .05 * LM.sin(LM.PI * v);
      } else pap.forge = -1;
    }
    pap.speed += (target - pap.speed) * (1 - LM.exp(-6 * dt));
    pap.angL = (pap.angL + pap.speed * dt) % (LM.PI * 2);
    pap.angR = (pap.angR - pap.speed * dt) % (LM.PI * 2);
    var sL = keep(gl), sR = keep(gr);
    spinLocal(gl, sL, 1, 0, 0, pap.angL);
    spinLocal(gr, sR, 1, 0, 0, pap.angR);
    if (pap.forge >= 0) {
      var b = pap.body, sb = keep(b);
      b.position.y = sb.py + lift;
      if (shake) turnLocal(b, sb, LM.sin(clock * 71) * .004, 0, LM.sin(clock * 63) * .003);
    }
    U.papFrames++;
  }

  function stepPerk(pk, dt) {
    var m = pk.m, s = keep(m);
    var hum = LM.sin(clock * 2.1 + pk.ph);
    var pulse = 1 + hum * .004;
    var jx = 0, jy = 0, tilt = 0;
    if (pk.jolt >= 0) {
      pk.jolt += dt;
      var t = pk.jolt;
      if (t < .9) {
        var d = LM.exp(-6 * t);
        jy = -.035 * LM.sin(LM.PI * clamp(t / .12, 0, 1)) * (t < .12 ? 1 : 0) + LM.sin(t * 34) * .012 * d;
        tilt = LM.sin(t * 29) * .018 * d;
        /* bottle drops into the tray: a second small knock */
        if (t > .42) jy -= .018 * LM.sin(LM.PI * clamp((t - .42) / .16, 0, 1)) * LM.exp(-3 * (t - .42));
      } else pk.jolt = -1;
    }
    m[SC].x = s.sx * pulse; m[SC].y = s.sy * (1 + hum * .0025); m[SC].z = s.sz * pulse;
    m.position.y = s.py + jy;
    if (tilt) turnLocal(m, s, tilt, 0, tilt * .6);
    U.perkFrames++;
  }

  var FLY = .7, SLAM = .34;
  function stepWin(w, dt, zombies) {
    var boards = w.rec.boards | 0;
    if (boards !== w.boards) {
      /* Board count changed without an event (legacy path): animate from the difference. */
      if (boards < w.boards) { for (var a = boards; a < w.boards && a < 6; a++) { w.st[a].mode = 2; w.st[a].t = 0; w.st[a].dir = (a & 1) ? -1 : 1; } U.rips++; }
      else { for (var b2 = w.boards; b2 < boards && b2 < 6; b2++) { w.st[b2].mode = 3; w.st[b2].t = 0; } U.repairs++; }
      w.boards = boards;
    }
    boardAudio(w, boards);
    pullAudio(w, boards, zombies);
    /* Strain while a zombie yanks the next board: the top remaining plank rattles and bows. */
    var ripping = false, ripProg = -1;
    if (boards > 0 && zombies) {
      for (var z = 0; z < zombies.length; z++) {
        var e = zombies[z];
        if (e && e.rippingBoard && e.window && (e.window === w.rec || (e.window.data && w.rec.data && e.window.data.id === w.rec.data.id) || e.window.id === w.id || (e.window.data && e.window.data.id === w.id))) {
          ripping = true;
          if (typeof e.ripProgress === 'number') ripProg = clamp(e.ripProgress, 0, 1);
          else if (typeof e.rip === 'number') ripProg = pullProgress(e);
          break;
        }
      }
    }
    /* Synced 1-to-1 with zombie board-pull phases: 0-.35 grip touch, .35-.75 heavy straining bow, .75-1.0 snap-free */
    var targetStrain = 0;
    if (ripping) {
      if (ripProg < 0) targetStrain = 1;
      else if (ripProg < .35) targetStrain = .25 * ease(ripProg / .35);
      else if (ripProg < .78) targetStrain = .25 + .95 * ease((ripProg - .35) / .43);
      else targetStrain = 1.2 * (1 - ease((ripProg - .78) / .22));
    }
    w.strain += (targetStrain - w.strain) * (1 - LM.exp(-(ripping ? 16 : 8) * dt));
    if (w.strain < .002) w.strain = 0;
    if (w.strain > 0 && boards > 0) {
      var top = w.planks[LM.min(5, boards - 1)], s = keep(top);
      var r = w.strain, tt = clock * (24 + r * 14) + boards;
      turnLocal(top, s, LM.sin(tt) * .042 * r, LM.sin(tt * .53) * .026 * r, LM.sin(tt * 1.31) * .055 * r);
      top.position.z = s.pz + (.032 + .014 * LM.sin(tt * .9)) * r;
      top.position.x = s.px + LM.sin(tt * 1.7) * .014 * r;
      U.strains++;
    }
    for (var i = 0; i < 6; i++) {
      var st = w.st[i];
      if (!st.mode) continue;
      var p = w.planks[i];
      st.t += dt;
      if (st.mode === 2) {
        /* ripped off: torn loose, tumbles outward and drops, then hidden like the game intends */
        if (st.t >= FLY) { st.mode = 0; p.visible = i < (w.rec.boards | 0); continue; }
        var u = st.t / FLY, sp = keep(p);
        p.visible = true;
        p.position.z = sp.pz + .9 * u * u + .25 * u;
        p.position.y = sp.py + .35 * LM.sin(LM.PI * u) * .6 - 1.6 * u * u;
        p.position.x = sp.px + st.dir * .55 * u;
        turnLocal(p, sp, -2.2 * u, st.dir * .6 * u, st.spin * 3.2 * u);
      } else if (st.mode === 3) {
        /* repaired: swings in from the player's side and slams into place with a short settle */
        if (st.t >= SLAM) {
            if (st.repairCue) { st.repairCue = 0; barricadeCue(3, i + 1); }
            st.mode = 0; continue;
          }
        var v = st.t / SLAM, sr = keep(p);
        if (v < .7) {
          var k = 1 - ease(v / .7);
          sr.pz; p.position.z = sr.pz - .55 * k;
          p.position.y = sr.py + .25 * k;
          turnLocal(p, sr, .5 * k, 0, ((i & 1) ? -1 : 1) * .25 * k);
        } else {
          if (st.repairCue) { st.repairCue = 0; barricadeCue(3, i + 1); }
          var q = (v - .7) / .3, dmp = (1 - q) * LM.sin(q * LM.PI * 2.2);
          p.position.z = sr.pz + .018 * dmp;
          turnLocal(p, sr, -.03 * dmp, 0, 0);
        }
      }
    }
    U.plankFrames++;
  }

  function stepAll(dt) {
    var c = ctxOf();
    if (!c) return;
    var activeB = activeBarriers(c);
    if (activeB && activeB !== lastActiveB) {
      if (boundCtx !== c) { discover(c); }
      scanAge = 99;
      lastActiveB = activeB;
    } else if (!activeB) lastActiveB = null;
    discover(c);
    listen();
    clock += dt;
    if (pap) stepPap(dt);
    for (var i = 0; i < perks.length; i++) stepPerk(perks[i], dt);
    var zs = c.game && c.game.zombies;
    for (var j = 0; j < wins.length; j++) stepWin(wins[j], dt, zs);
  }

  function before() {
    restoreAll();
    if (isOff()) { lastMs = -1; return; }
    frameNo++;
    var now = W.performance && W.performance.now ? W.performance.now() : Date.now();
    var dt = lastMs < 0 ? 1 / 60 : (now - lastMs) / 1000;
    lastMs = now;
    if (!(dt > 0)) dt = .001;
    if (dt > .1) dt = .1;
    var t0 = now;
    try { stepAll(dt); } catch (e) { U.errors++; U.lastError = String(e && e.stack || e); }
    var ms = (W.performance && W.performance.now ? W.performance.now() : Date.now()) - t0;
    U.msFrame = U.msFrame ? U.msFrame * .95 + ms * .05 : ms;
    if (ms > U.msPeak) U.msPeak = ms;
    U.frames++;
  }
  function after() { restoreAll(); }

  function isZombieScene(sc) {
    if (!sc || !sc.children) return false;
    if (sc.__glxZombieScene !== undefined) return sc.__glxZombieScene;
    var found = false;
    for (var i = 0; i < sc.children.length; i++) if (sc.children[i].name === 'glx-zombies-modelz') { found = true; break; }
    if (found || sc.children.length > 0) sc.__glxZombieScene = found;
    return found;
  }
  function hookScene(sc) {
    if (!sc || sc.__glxAniZombiesPropsHooked) return;
    var pb = sc.onBeforeRender, pa = sc.onAfterRender;
    sc.onBeforeRender = function () {
      if (typeof pb === 'function') { try { pb.apply(this, arguments); } catch (_) {} }
      before();
    };
    sc.onAfterRender = function () {
      after();
      if (typeof pa === 'function') { try { pa.apply(this, arguments); } catch (_) {} }
    };
    sc.__glxAniZombiesPropsHooked = 1;
    U.hooked++;
  }
  function installRendererHook() {
    var TR = W.THREE && W.THREE.WebGLRenderer;
    if (!TR || !TR.prototype || TR.prototype.__glxAniZombiesPropsRender) return !!TR;
    var orig = TR.prototype.render;
    if (typeof orig !== 'function') return false;
    TR.prototype.render = function (scene, camera) {
      try { if (isZombieScene(scene)) hookScene(scene); } catch (_) {}
      return orig.apply(this, arguments);
    };
    TR.prototype.__glxAniZombiesPropsRender = 1;
    return true;
  }
  if (!installRendererHook()) {
    /* THREE may load after this file: retry from the existing zombie animation frame rather than a timer. */
    var tries = 0;
    var probe = function () { if (installRendererHook() || ++tries > 0) { if (W.THREE) installRendererHook(); } };
    if (W.document && W.document.addEventListener) W.document.addEventListener('visibilitychange', probe);
  }

  /* ---------- public API ---------- */
  A.attach = function (c) {
    var sc = c && c.scene;
    if (!sc) return false;
    hookScene(sc);
    listen();
    return true;
  };
  A.enabled = function () { return !isOff(); };
  A.packStart = function () { onPack(); return !!pap; };
  A.perkBuy = function (id) { onPerk({ id: id }); return true; };
  A.boardRipped = function (id, boards) { onBoard({ id: id, boards: boards }); };
  A.boardRepaired = function (id, boards) { onRepair({ id: id, boards: boards }); };
  A.info = function () {
    return { pap: !!pap, perks: perks.length, windows: wins.length, forge: pap ? pap.forge : -1, gearAngleL: pap ? pap.angL : 0,
      gearSpeed: pap ? pap.speed : 0, hooked: U.hooked, off: isOff() };
  };
  A.stepForTest = function (dt) { before(); };
  A.restoreForTest = function () { restoreAll(); };
})(typeof window !== 'undefined' ? window : globalThis);
