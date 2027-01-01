/* <script id="glx-wasm-worker-engine">
   Multi-core Web Worker pool + WebAssembly chunk mesher.
   The base chunk scan, surface-top scan, face culling and vertex/normal/UV/layer buffer
   generation run in chunk_mesher.wasm inside background workers. The main thread only
   checks the chunk is unchanged and uploads the ready buffers to Three.js.
   Any miss, special case or error falls back to the original synchronous buildChunk.
   Textures, castles and animations are not touched. */
(function glxWasmWorkerEngine(WIN) {
  'use strict';
  if (WIN.__glxWasmEngine) return;
  var U = WIN.__glxWasmEngine = { on: 1, workers: 0, wasm: 0, hits: 0, miss: 0, stale: 0, jobs: 0, fallback: 0, err: null, wasmMs: 0, uploadMs: 0, ready: 0 };
  var cores = navigator.hardwareConcurrency || 4;
  var N = Math.min(4, Math.max(2, cores - 2));
  var base = null;
  try { base = new URL('.', document.currentScript && document.currentScript.src || location.href).href; } catch (_) { base = './'; }
  var workerUrl = base + 'glx-wasm-worker.js';
  var wasmUrl = base + 'chunk_mesher.wasm';
  var pool = [], idle = [], queue = [], pending = new Map(), cache = new Map(), inflight = new Set(), cavCache = new Map(), tblHash = '', tblHashAt = 0;
  var FQ = new Uint8Array([1,0,1, 1,0,0, 1,1,0, 1,1,1,  0,0,0, 0,0,1, 0,1,1, 0,1,0,  0,1,1, 1,1,1, 1,1,0, 0,1,0,  0,0,0, 1,0,0, 1,0,1, 0,0,1,  0,0,1, 1,0,1, 1,1,1, 0,1,1,  1,0,0, 0,0,0, 0,1,0, 1,1,0]);
  var FN = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  var wasmBytes = null;

  function fail(e) {
    U.err = String(e && e.stack || e).slice(0, 300); U.on = 0;
    queue.forEach(function (j) { if (j.earth) j.earth.state = 'fail'; });
    pending.forEach(function (j) { if (j.earth) j.earth.state = 'fail'; });
  }

  function spawn() {
    var w;
    try { w = new Worker(workerUrl); }
    catch (e) { return null; }
    w.onmessage = function (ev) { onMsg(w, ev.data); };
    w.onerror = function (e) { U.err = 'worker ' + (e && e.message); };
    w.postMessage({ type: 'init', url: wasmUrl, bytes: null });
    pool.push(w);
    return w;
  }

  function onMsg(w, d) {
    if (d.type === 'ready') { U.ready++; if (U.ready === pool.length) U.wasm = 1; if (idle.indexOf(w) < 0) idle.push(w); pump(); return; }
    if (d.type === 'fail') { fail(d.err); return; }
    if (d.type === 'needLayers') {
      var waiting = pending.get(d.id);
      if (!waiting) return;
      try {
        var cancelled = waiting.earth && waiting.earth.cancelled;
        var TA = WIN.__TA && WIN.__TA.on ? WIN.__TA : null;
        var layers = [];
        if (TA && !cancelled) for (var ti = 0; ti < d.types.length; ti++) {
          var bt = d.types[ti], LL = TA.layers(bt);
          layers.push([bt, LL ? Array.from(LL) : null]);
        }
        w.postMessage({ type: 'pack', id: d.id, ta: !!TA && !cancelled, layers: layers });
      } catch (e) {
        U.err = String(e).slice(0, 200);
        w.postMessage({ type: 'pack', id: d.id, ta: false, layers: [] });
      }
      return;
    }
    if (d.type !== 'done') return;
    var job = pending.get(d.id);
    pending.delete(d.id);
    inflight.delete(d.key);
    if (idle.indexOf(w) < 0) idle.push(w);
    try {
      if (job && job.earth) {
        var en = job.earth;
        if (!en.cancelled) {
          if (d.err) { U.err = String(d.err).slice(0, 300); en.state = 'fail'; }
          else {
            if (!job.msg.deferred) {
              d.layerMap = en.layerMap || [];
              d.ta = !!en.layerMap;
            }
            en.result = d; en.state = 'ready'; U.wasmMs += d.ms;
          }
          if (en.wake) en.wake();
        }
      } else if (job && !d.err) { d.at = performance.now(); d.cx = job.msg.cx; d.cz = job.msg.cz; cache.set(d.key, d); U.wasmMs += d.ms; trim(); }
      else if (d.err) { U.err = String(d.err).slice(0, 300); }
    } catch (e) { U.err = String(e).slice(0, 200); }
    pump();
  }

  function trim() {
    if (cache.size <= 96) return;
    var arr = Array.from(cache.entries()).sort(function (a, b) { return a[1].at - b[1].at; });
    for (var i = 0; i < arr.length - 64; i++) cache.delete(arr[i][0]);
  }

  function pump() {
    while (idle.length && queue.length) {
      var w = idle.shift();
      var qi = 0;
      for (var qn = 0; qn < queue.length; qn++) if (queue[qn].earth) { qi = qn; break; }
      var job = queue.splice(qi, 1)[0];
      pending.set(job.id, job);
      try {
        var tr = [job.msg.vox.buffer];
        w.postMessage(job.msg, tr);
      } catch (e) {
        if (job.earth) job.earth.state = 'fail';
        pending.delete(job.id); inflight.delete(job.key); U.err = String(e).slice(0, 200);
        if (idle.indexOf(w) < 0) idle.push(w);
      }
    }
  }

  var nextId = 1;
  function G(name) { try { return (0, eval)(name); } catch (_) { return undefined; } }

  function scratch() { return !!WIN.__c317mesh; }

  // A cached worker mesh is used by the next real buildChunk of that chunk. Re-dirtying a chunk that
  // was just built synchronously only doubled the meshing work.

  function snapshot(cx, cz) {
    if (scratch()) return null;
    var world = G('world'), W = G('W'), H = G('H'), D = G('D'), CH = G('CH');
    var chunkST = G('chunkST');
    if (!world || !chunkST || !(W > 0) || !(H > 0)) return null;
    var T = G('T'); if (!T) return null;
    var PLANT = G('PLANT'), ENT = G('ENT'), LEAFY = G('LEAFY'), LOGGY = G('LOGGY');
    if (!PLANT || !ENT || !LEAFY || !LOGGY) return null;
    var x0 = cx * CH, z0 = cz * CH, x1 = Math.min(W, x0 + CH), z1 = Math.min(D, z0 + CH);
    var bx0 = Math.max(0, x0 - 1), bz0 = Math.max(0, z0 - 1);
    var bx1 = Math.min(W - 1, x0 + CH), bz1 = Math.min(D - 1, z0 + CH);
    if (bx1 < bx0 || bz1 < bz0) return null;
    var bw = bx1 - bx0 + 1, bd = bz1 - bz0 + 1;
    var vox = new Uint16Array(bw * H * bd);
    for (var x = bx0; x <= bx1; x++) {
      for (var y = 0; y < H; y++) {
        var src = (x * H + y) * D + bz0, dst = ((x - bx0) * H + y) * bd;
        for (var z = 0; z < bd; z++) vox[dst + z] = world[src + z];
      }
    }
    var flags = 0;
    var surf = false;
    try {
      var P = G('P'), DIM = G('DIM'), started = G('started'), solidTop = G('solidTop');
      if (!WIN.__c317mesh && !WIN.__noSurfCaveSkip389 && typeof P !== 'undefined' && P && !(typeof DIM !== 'undefined' && DIM.cur) && (typeof started === 'undefined' || started)) {
        var st = (typeof solidTop === 'function') ? solidTop(P.x, P.z) : (P.y - 1);
        surf = !(P.y < st - 3);
      }
    } catch (_) { surf = false; }
    if (surf) flags |= 1;
    if (WIN.FASTLEAF !== false) flags |= 2;
    var yb = null;
    if (WIN.__YB) {
      flags |= 4; yb = new Uint16Array(bw * bd);
      for (var xa = bx0; xa <= bx1; xa++) for (var za = bz0; za <= bz1; za++) yb[(xa - bx0) * bd + (za - bz0)] = WIN.__YB(xa, za) & 65535;
    }
    var xn = null;
    var XN = G('__XN');
    if (XN && z0 === 0) {
      flags |= 8; xn = new Uint16Array(W * H);
      for (var xb = 0; xb < W; xb++) for (var yy = 0; yy < H; yy++) xn[xb * H + yy] = XN(xb, yy) & 65535;
    }
    var voxH = hash16(vox);
    var cs = null, cb = null, cX0 = 0, cZ0 = 0, cRS = 0, cavH = 0;
    try {
      if (WIN.__caveCull) {
        var cavKey = cx + ',' + cz + ':' + W + ':' + H + ':' + D + ':' + voxH;
        var cavEntry = cavCache.get(cavKey);
        if (!cavEntry) {
          var cav = WIN.__caveCull(cx, cz);
          if (cav && cav.S) {
            if (!cav.B) return null;
            var csCopy = new Uint8Array(cav.S), cbCopy = new Uint8Array(cav.B);
            cavEntry = { S: csCopy, B: cbCopy, x0: cav.x0, z0: cav.z0, RS: cav.RS, h: hash8(csCopy) + ':' + hash8(cbCopy) + ':' + cav.x0 + ':' + cav.z0 + ':' + cav.RS, at: performance.now() };
            cavCache.set(cavKey, cavEntry);
            if (cavCache.size > 96) {
              var firstK = cavCache.keys().next().value;
              if (firstK !== undefined) cavCache.delete(firstK);
            }
          }
        }
        if (cavEntry) { cs = cavEntry.S; cb = cavEntry.B; cX0 = cavEntry.x0; cZ0 = cavEntry.z0; cRS = cavEntry.RS; cavH = cavEntry.h; }
      }
    } catch (_) { return null; }
    var TAx = WIN.__TA && WIN.__TA.on ? WIN.__TA : null;
    var lay = null;
    var nowT = performance.now();
    if (!tblHash || nowT - tblHashAt > 1500) {
      tblHash = hash8(chunkST) + ',' + hash8(PLANT) + ',' + hash8(ENT) + ',' + hash8(LEAFY);
      tblHashAt = nowT;
    }
    var stc = new Uint8Array(chunkST);
    var key = cx + ',' + cz + ',' + W + ',' + H + ',' + D + ',' + flags + ',' + voxH + ',' + (TAx ? 1 : 0) + ',' + (yb ? hash16(yb) : 0) + ',' + (xn ? hash16(xn) : 0) + ',' + cavH + ',' + tblHash;
    return { key: key, msg: { type: 'job', cx: cx, cz: cz, W: W, H: H, D: D, CH: CH, vox: vox, bx0: bx0, bz0: bz0, bw: bw, bd: bd,
      st: stc, plant: new Uint8Array(PLANT), ent: new Uint8Array(ENT), leafy: new Uint8Array(LEAFY), loggy: new Uint8Array(LOGGY),
      flags: flags, lay: lay, deferred: !!TAx, yb: yb, xn: xn, cs: cs ? new Uint8Array(cs) : null, cb: cb ? new Uint8Array(cb) : null, cX0: cX0, cZ0: cZ0, cRS: cRS,
      furnace: T.FURNACE, bed: T.BED, water: T.WATER, lava: T.LAVA, fq: FQ } };
  }

  function hash16(a) { var h = 2166136261; for (var i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619); } return h >>> 0; }
  function hash8(a) { var h = 2166136261; for (var i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619); } return h >>> 0; }

  function sameBytes(a, b) {
    if (a === b) return true;
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function layersValid(R) {
    if (!R || R.layerMap === undefined) return true;
    var TA = WIN.__TA && WIN.__TA.on ? WIN.__TA : null;
    if (!!TA !== !!R.ta) return false;
    if (TA) for (var i = 0; i < R.layerMap.length; i++) {
      var pair = R.layerMap[i], L = TA.layers(pair[0]), old = pair[1];
      if (!L || !old) { if (L || old) return false; continue; }
      for (var d = 0; d < 6; d++) if ((L[d] & 255) !== (old[d] & 255)) return false;
    }
    return true;
  }

  function earthCapture(full) {
    var C = CH, H_ = H, D_ = D;
    var bx0 = Math.max(0, C - 1), bz0 = Math.max(0, C - 1);
    var bw = Math.min(W - 1, 2 * C) - bx0 + 1;
    var bd = Math.min(D - 1, 2 * C) - bz0 + 1;
    var vox = full ? new Uint16Array(bw * H_ * bd) : null;
    var ok = true;
    var yb = WIN.__YB ? new Uint16Array(bw * bd) : null;
    if (full) {
      for (var x = 0; x < bw; x++) {
        for (var y = 0; y < H_; y++) {
          var src = ((x + bx0) * H_ + y) * D_ + bz0, dst = (x * H_ + y) * bd;
          for (var z = 0; z < bd; z++) {
            var b = world[src + z];
            if (b >= 1024) ok = false;
            vox[dst + z] = b;
          }
        }
      }
    }
    if (yb) {
      for (var xa = C; xa < Math.min(W, 2 * C); xa++) for (var za = C; za < Math.min(D, 2 * C); za++) {
        var bottom = world[xa * H_ * D_ + za];
        if (!bottom || bottom === T.WATER || ENT[bottom] || PLANT[bottom] === 1 || bottom === T.FURNACE || bottom === T.BED) continue;
        yb[(xa - bx0) * bd + za - bz0] = WIN.__YB(xa, za) & 65535;
      }
    }
    var flags = (WIN.FASTLEAF !== false ? 2 : 0) | (yb ? 4 : 0);
    return { ok: ok, vox: vox, yb: yb, bw: bw, bd: bd, bx0: bx0, bz0: bz0, flags: flags };
  }

  function earthValid(en, cap) {
    var R = en.result;
    if (!R || !R.input || !cap || !cap.ok) return false;
    if (en.W !== W || en.H !== H || en.D !== D || en.CH !== CH || en.flags !== cap.flags) return false;
    if (!sameBytes(R.input.vox, cap.vox) || !sameBytes(R.input.yb, cap.yb)) return false;
    if (!sameBytes(en.st, chunkST) || !sameBytes(en.plant, PLANT) || !sameBytes(en.ent, ENT) || !sameBytes(en.leafy, LEAFY)) return false;
    return layersValid(R);
  }

  var earth = {
    active: null,
    enabled: function () {
      return !!(U.on && U.wasm && !WIN.__noWasmMesh && typeof chunkST !== 'undefined' && chunkST);
    },
    submit: function (wake) {
      if (!earth.enabled() || !WIN.__c317mesh) return null;
      try {
        var cap = earthCapture(true);
        if (!cap.ok) return null;
        var en = { state: 'wait', cancelled: false, result: null, at: performance.now(), wake: wake,
          W: W, H: H, D: D, CH: CH, flags: cap.flags,
          st: new Uint8Array(chunkST), plant: new Uint8Array(PLANT), ent: new Uint8Array(ENT), leafy: new Uint8Array(LEAFY) };
        var id = nextId++, key = 'earth324:' + id;
        en.id = id;
        // Reuse already assigned texture layers without allocating any new ones.
        var knownLayers = null, deferred = true;
        var TA = WIN.__TA && WIN.__TA.on ? WIN.__TA : null;
        if (!TA) deferred = false;
        else if (typeof TA.peek === 'function') {
          var seen = new Uint8Array(1024), known = true;
          for (var vi = 0; vi < cap.vox.length; vi++) seen[cap.vox[vi]] = 1;
          knownLayers = new Uint8Array(1024 * 6).fill(255);
          var pairs = [];
          for (var ti2 = 1; ti2 < 1024; ti2++) {
            if (!seen[ti2]) continue;
            var cached = TA.peek(ti2);
            if (cached === undefined) {
              if (ti2 !== T.WATER && !ENT[ti2] && PLANT[ti2] !== 1 && ti2 !== T.FURNACE && ti2 !== T.BED) { known = false; break; }
              continue;
            }
            pairs.push([ti2, cached ? Array.from(cached) : null]);
            if (cached) for (var dd = 0; dd < 6; dd++) knownLayers[ti2 * 6 + dd] = cached[dd] & 255;
          }
          if (known) { deferred = false; en.layerMap = pairs; }
          else knownLayers = null;
        }
        var jobFlags = cap.flags | (knownLayers ? 32 : 0);
        var msg = { type: 'job', id: id, key: key, cx: 1, cz: 1, W: W, H: H, D: D, CH: CH,
          vox: cap.vox, bx0: cap.bx0, bz0: cap.bz0, bw: cap.bw, bd: cap.bd,
          st: en.st, plant: en.plant, ent: en.ent, leafy: en.leafy, loggy: new Uint8Array(LOGGY),
          flags: jobFlags, lay: knownLayers, yb: cap.yb, xn: null, cs: null, cb: null, cX0: 0, cZ0: 0, cRS: 0,
          furnace: T.FURNACE, bed: T.BED, water: T.WATER, lava: T.LAVA, fq: FQ,
          deferred: deferred, returnInput: true };
        inflight.add(key);
        queue.push({ id: id, key: key, msg: msg, earth: en });
        U.jobs++; U.earthJobs++;
        pump();
        return en;
      } catch (e) { U.err = String(e).slice(0, 200); return null; }
    },
    cancel: function (en) {
      if (!en) return;
      en.cancelled = true; en.result = null; en.wake = null;
      for (var i = queue.length - 1; i >= 0; i--) if (queue[i].earth === en) {
        inflight.delete(queue[i].key); queue.splice(i, 1);
      }
    }
  };
  U.earthJobs = 0; U.earthHits = 0;
  WIN.__glxEarthWasm = earth;

  function request(cx, cz, pre) {
    if (!U.on || !U.wasm) return;
    var s; try { s = pre || snapshot(cx, cz); } catch (e) { U.err = String(e).slice(0, 200); return; }
    if (!s) return;
    if (cache.has(s.key) || inflight.has(s.key)) return;
    if (queue.length > 48) return;
    inflight.add(s.key);
    s.msg.id = nextId++; s.msg.key = s.key;
    queue.push({ id: s.msg.id, key: s.key, msg: s.msg });
    U.jobs++;
    pump();
  }

  function assemble(cx, cz, R) {
    var t0 = performance.now();
    var id = cx * 64 + cz, old = chunkObjs.get(id);
    if (old) { blockGroup.remove(old); old.children.forEach(function (c) { if (c.isInstancedMesh) c.dispose(); else if (c.geometry) c.geometry.dispose(); }); }
    if (!chunkST) {
      chunkST = new Uint8Array(1024);
      for (var i = 0; i < 256; i++) if (PLANT[i] === 1 || ENT[i] === 1) chunkST[i] = 1;
      chunkST[T.AIR] = 1; chunkST[T.BED] = 1; chunkST[T.COBWEB] = 1; chunkST[T.WATER] = 2; chunkST[T.LAVA] = 2; chunkST[T.GLASS] = 2; chunkST[T.LEAVES] = 3; chunkST[134] = 3; for (var j = 0; j < 256; j++) if (LEAFY[j]) chunkST[j] = 3;
      chunkFQ = [[[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
        [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]];
    }
    var lists = {};
    for (var t in R.lists) lists[t] = R.lists[t];
    chunkLists.set(id, lists);
    var grp = new THREE.Group(); grp.userData.cav = R.cav ? 1 : 0; grp.userData.cavN = R.cavN;
    var TAx = WIN.__TA && WIN.__TA.on ? WIN.__TA : null;
    if (TAx && R.merged) {
      var M = R.merged;
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(M.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(M.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(M.uv, 2)); g.setAttribute('lay', new THREE.BufferAttribute(M.lay, 1));
      g.setIndex(new THREE.BufferAttribute(M.ind, 1)); g.computeBoundingSphere();
      var m = new THREE.Mesh(g, TAx.mat); m.userData.merged = 1; grp.add(m);
    }
    for (var li = 0; li < R.left.length; li++) {
      var E = R.left[li], tt = String(E.t);
      var g2 = new THREE.BufferGeometry(), multi = Array.isArray(BLOCK_MATS[tt]);
      var f = 0;
      for (var d = 0; d < 6; d++) { var start = f * 6; f += E.dc[d]; if (multi && f * 6 > start) g2.addGroup(start, f * 6 - start, d); }
      g2.setAttribute('position', new THREE.BufferAttribute(E.pos, 3)); g2.setAttribute('normal', new THREE.BufferAttribute(E.nor, 3)); g2.setAttribute('uv', new THREE.BufferAttribute(E.uv, 2));
      g2.setIndex(new THREE.BufferAttribute(E.ind, 1)); g2.computeBoundingSphere();
      var m2 = new THREE.Mesh(g2, BLOCK_MATS[tt]); if (E.t === T.GLASS) m2.renderOrder = 2;
      grp.add(m2);
    }
    var m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (var lt in lists) {
      var tid = Number(lt), arr = lists[lt];
      if (tid === T.WATER) { var wg = buildWaterGeo(arr); if (wg) { var wm = new THREE.Mesh(wg, waterMat); wm.renderOrder = 3; grp.add(wm); } continue; }
      if (!isPlant(tid) || ENT[tid]) continue;
      if (FOL361 && FOL361.is3D(tid)) continue;
      var n = arr.length / 3, im = new THREE.InstancedMesh(crossGeo, PLANT_MATS[tid], n);
      for (var k = 0; k < n; k++) {
        var x = arr[k * 3], y = arr[k * 3 + 1], z = arr[k * 3 + 2], hs = PLANT_H[tid], jj = ((x * 73856093) ^ (z * 19349663)) >>> 0;
        q.setFromAxisAngle(up, (jj % 628) / 100); sc.set(PLANT_W[tid], hs, PLANT_W[tid]);
        ps.set(x + 0.5 + ((jj >> 3) % 20 - 10) / 100, y, z + 0.5 + ((jj >> 6) % 20 - 10) / 100);
        m4.compose(ps, q, sc); im.setMatrixAt(k, m4);
      }
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; grp.add(im);
    }
    try { if (FOL361) FOL361.build(grp, lists); } catch (e) { if (!FOL361.err) FOL361.err = String(e && e.stack || e).slice(0, 200); }
    blockGroup.add(grp); chunkObjs.set(id, grp);
    U.uploadMs += performance.now() - t0;
  }

  function tryHit(cx, cz) {
    if (scratch() && earth.active && cx === 1 && cz === 1) {
      var en = earth.active;
      earth.active = null;
      if (!en.cancelled && en.state === 'ready' && U.on && !WIN.__noWasmMesh) {
        try {
          if (earthValid(en, earthCapture(true))) {
            assemble(cx, cz, en.result);
            U.hits++; U.earthHits++;
            earth.cancel(en);
            return true;
          }
          U.stale++;
        } catch (e) {
          U.err = String(e && e.stack || e).slice(0, 250);
          U.fallback++;
          var partial = chunkObjs.get(65);
          if (partial) {
            blockGroup.remove(partial);
            partial.children.forEach(function (c) { if (c.isInstancedMesh) c.dispose(); else if (c.geometry) c.geometry.dispose(); });
            chunkObjs.delete(65);
          }
          chunkLists.delete(65);
        }
      }
      earth.cancel(en);
      return false;
    }
    if (!U.on || !U.wasm || WIN.__noWasmMesh || scratch()) return false;
    try {
      var s = snapshot(cx, cz);
      if (!s) return false;
      var hit = cache.get(s.key);
      if (hit && !layersValid(hit)) { cache.delete(s.key); hit = null; U.stale++; }
      if (hit) {
        cache.delete(s.key);
        try { assemble(cx, cz, hit); U.hits++; return true; }
        catch (e) { U.err = 'assemble ' + String(e && e.stack || e).slice(0, 200); U.fallback++; return false; }
      }
      U.miss++;
      request(cx, cz, s);
    } catch (e) { U.err = String(e).slice(0, 200); }
    return false;
  }
  WIN.__glxWasmTry = tryHit;

  function prefetch() {
    if (!U.on || !U.wasm || scratch()) return;
    try {
      if (typeof dirtyCh === 'undefined' || typeof P === 'undefined' || !P || !dirtyCh.size) return;
      if (pending.size + queue.length >= 6) return;
      var gov = WIN.__glxPerfGovernor394;
      if (gov && gov.tier >= 2 && queue.length >= 2) return;
      var CH_ = G('CH') || 26;
      var pcx = P.x / CH_, pcz = P.z / CH_;
      var ids = Array.from(dirtyCh);
      ids.sort(function (a, b) { return Math.hypot(Math.floor(a / 64) - pcx, a % 64 - pcz) - Math.hypot(Math.floor(b / 64) - pcx, b % 64 - pcz); });
      var t0 = performance.now(), n = 0, maxN = (gov && gov.moving) ? 2 : 3;
      for (var i = 0; i < ids.length && n < maxN; i++) {
        if (performance.now() - t0 > 3.0) break;
        request(Math.floor(ids[i] / 64), ids[i] % 64);
        n++;
      }
    } catch (e) { U.err = String(e).slice(0, 200); }
  }

  function boot() {
    if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined') { U.on = 0; return; }
    for (var i = 0; i < N; i++) spawn();
    U.workers = pool.length;
    setInterval(prefetch, 100);
  }
  U.stats = function () { return { on: U.on, workers: U.workers, wasm: U.wasm, ready: U.ready, hits: U.hits, miss: U.miss, jobs: U.jobs, fallback: U.fallback, redirty: U.redirty || 0, cache: cache.size, pending: pending.size, queue: queue.length, idle: idle.length, wasmMs: +U.wasmMs.toFixed(1), uploadMs: +U.uploadMs.toFixed(1), earthJobs: U.earthJobs, earthHits: U.earthHits, stale: U.stale, err: U.err }; };
  /* Start the pool straight away (this script sits before </body> with more scripts after it,
     so waiting for DOMContentLoaded only delays the workers). boot() runs once. */
  var booted = false;
  var boot0 = boot;
  boot = function () { if (booted) return; booted = true; boot0(); };
  boot();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
})(window);

/* Background painter for the procedural creature atlases. Each pack hands over the source of its
   own pure painting functions; a worker runs that same code and returns the identical texels,
   so the main thread never spends seconds painting a 2048 atlas when a creature first appears. */
(function glxAtlasBake(WIN) {
  'use strict';
  if (WIN.__glxAtlasBake) return;
  var B = WIN.__glxAtlasBake = { jobs: {}, active: 0, done: 0, failed: 0, held: 0 };
  var ok = typeof Worker === 'function' && typeof Blob === 'function' && !!WIN.URL && typeof URL.createObjectURL === 'function' && !WIN.__noAtlasBake;
  var MAXW = (navigator.hardwareConcurrency || 4) >= 6 ? 2 : 1;
  var workers = [], queue = [], byId = {}, seq = 1, url = null;
  function workerMain() {
    self.onmessage = function (ev) {
      var m = ev.data;
      try {
        var f = new Function("'use strict';\n" + m.src);
        var out = f();
        var tr = [];
        for (var i = 0; i < out.length; i++) tr.push(out[i].buffer);
        self.postMessage({ id: m.id, out: out }, tr);
      } catch (e) { self.postMessage({ id: m.id, out: null, err: String(e) }); }
    };
  }
  function getWorker() {
    for (var i = 0; i < workers.length; i++) if (!workers[i].job) return workers[i];
    if (workers.length >= MAXW) return null;
    if (!url) url = URL.createObjectURL(new Blob(['(' + workerMain.toString() + ')()'], { type: 'text/javascript' }));
    var w = { w: new Worker(url), job: null, t: 0 };
    w.w.onmessage = function (ev) { var j = w.job; w.job = null; if (j) finish(j, ev.data && ev.data.out, ev.data && ev.data.err); pump(); };
    w.w.onerror = function (ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      var j = w.job; w.job = null;
      var k = workers.indexOf(w); if (k >= 0) workers.splice(k, 1);
      try { w.w.terminate(); } catch (_) {}
      if (j) finish(j, null, 'worker');
      ok = false;
      while (queue.length) finish(queue.shift(), null, 'worker');
    };
    workers.push(w);
    return w;
  }
  function pump() {
    while (ok && queue.length) {
      var w;
      try { w = getWorker(); } catch (e) { ok = false; while (queue.length) finish(queue.shift(), null, String(e)); return; }
      if (!w) break;
      var j = queue.shift();
      w.job = j;
      clearTimeout(w.t);
      w.w.postMessage({ id: j.seq, src: j.src });
    }
    if (!queue.length) for (var i = 0; i < workers.length; i++) {
      var x = workers[i];
      if (!x.job && !x.t) x.t = setTimeout(reap, 15000, x);
    }
  }
  function reap(x) {
    x.t = 0;
    if (x.job) return;
    var k = workers.indexOf(x); if (k >= 0) { workers.splice(k, 1); try { x.w.terminate(); } catch (_) {} }
  }
  function finish(j, out, err) {
    B.active--;
    j.src = null;
    if (!out || !out.length || out.length !== j.count) { out = null; B.failed++; j.st.err = err || 'shape'; }
    else {
      for (var i = 0; i < out.length; i++) if (!out[i] || (j.len && out[i].length !== j.len)) { out = null; B.failed++; j.st.err = 'size'; break; }
    }
    if (out) { B.done++; j.st.ok = 1; }
    if (j.dst) {
      if (j.raw) { j.deliver(out); }
      else {
      /* the pack already took placeholder texels: fill them in place */
      var src = out || j.paint();
      j.deliver(src);
      }
    } else if (out) j.res = out;
    j.state = 2;
    var L = j.waiters; j.waiters = [];
    for (var w = 0; w < L.length; w++) { try { L[w](); } catch (_) {} }
  }
  /* spec: { id, fns: [functions], vars: {NAME: value}, paint: function returning arrays, call: optional source,
            count, len, eager, onLate(dst, out) } */
  B.create = function (spec) {
    if (!ok) return null;
    var st = B.jobs[spec.id] = { state: 'idle', ok: 0, late: 0, err: null };
    var j = { seq: seq++, paint: spec.paint, count: spec.count, len: spec.len || 0, state: 0, res: null, dst: null, waiters: [], st: st, src: null, deliver: null };
    Object.defineProperty(st, 'state', { enumerable: true, get: function () { return j.state; } });
    function start(front) {
      if (j.state) { if (front && j.state === 1) { var qi = queue.indexOf(j); if (qi > 0) { queue.splice(qi, 1); queue.unshift(j); } } return; }
      if (!ok) { j.state = 2; return; }
      var s = [];
      if (spec.vars) for (var k in spec.vars) s.push('var ' + k + ' = ' + JSON.stringify(spec.vars[k]) + ';');
      for (var i = 0; i < spec.fns.length; i++) s.push(spec.fns[i].toString());
      s.push(spec.call || ('return ' + spec.paint.name + '();'));
      j.src = s.join('\n');
      j.state = 1; B.active++;
      if (front) queue.unshift(j); else queue.push(j);
      pump();
    }
    var api = {
      start: function () { start(false); },
      ready: function () { return j.state === 2 || !ok; },
      /* true when the caller should wait; fn runs once the texels are ready */
      defer: function (fn) {
        start(true);
        if (j.state !== 1) return false;
        j.waiters.push(fn); B.held++;
        return true;
      },
      take: function () {
        start(true);
        if (j.state === 2) { var r = j.res; j.res = null; return r || j.paint(); }
        var dst = [];
        for (var i = 0; i < j.count; i++) dst.push(new Uint8Array(j.len));
        var tex = [];
        st.late = 1; B.held++;
        j.dst = dst;
        j.deliver = function (out) { for (var n = 0; n < dst.length; n++) { dst[n].set(out[n]); if (tex[n]) tex[n].needsUpdate = true; } j.dst = null; };
        api.bind = function (a, b) { tex[0] = a; tex[1] = b; };
        return dst;
      },
      bind: function () {},
      hold: function (m) {
        if (!m || j.state !== 1) return m;
        m.visible = false;
        j.waiters.push(function () { m.visible = true; });
        return m;
      },
      /* custom delivery for packs that paint canvases */
      custom: function (fn) {
        start(true);
        if (j.state !== 1) { var r = j.res; j.res = null; return r; }
        j.dst = true; j.raw = true; st.late = 1; B.held++;
        j.deliver = function (out) { j.dst = null; fn(out); };
        return undefined;
      }
    };
    byId[spec.id] = j;
    if (spec.eager) start(false);
    return api;
  };
  B.busy = function () { for (var k in byId) { var j = byId[k]; if (j.state === 1 && (j.dst || j.waiters.length)) return true; } return false; };
})(window);
