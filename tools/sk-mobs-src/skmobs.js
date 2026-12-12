/* GLX-SKMOBS (v1.2.275, Skulpter): sculpted sheep, pig and haggis, shape only, on their CURRENT textures and colours.
   Replaces the look of GLX-SCULPTMOBS1548 (PR #239; its code is kept below it, but it no longer runs unless window.__sc1548v1 = 1).
   How: once per model file, the mob's own skinned geometry (as the game left it: same UVs, vertex colours, skin, morph targets)
   is refined where the sculpt needs detail (smooth midpoint subdivision inside the fleece / fur area only, crack-free edges) and
   displaced in the bind pose: sheep = soft rounded wool clumps over a fuller fleece, haggis = long shaggy locks that hang down,
   pig = snout disc with nostrils, bigger ears, jowls, neck and leg skin folds, a round belly. Every new vertex copies colour, UVs,
   skin weights and morph deltas from the original vertices around it (barycentric), so it wears the same texture and animates
   with the same bones. No material, texture, colour or shader changes; normals change only by the shape change.
   Near the camera only (phone: 12 blocks, 4 mobs; desktop: 16 blocks, 8 mobs); far mobs and sheared sheep use the game's own
   geometry object untouched. Same mesh, same material: zero extra draw calls.
   Off: window.__noSkMobs = 1, ?noSkMobs=1 (also the old window.__noSculptMobs1548 / ?nosculptmobs). */
(function (WIN) {
  const S = WIN.__skMobs = {ver: '1.2.275', err: null, built: {}, ms: {}, cpu: {}, slices: {}, maxSlice: 0, maxChunk: 0, maxChunkAt: '', ph: 0, dl: Infinity, cpuAcc: 0, tris: {}, dmax: {}, live: new Set(), near: 0, swaps: 0, ticks: 0, building: 0};
  try { if (/[?&]noSkMobs(=1|=true)?(&|$)/i.test(location.search) || /[?&]nosculptmobs\b/i.test(location.search)) WIN.__noSkMobs = 1; } catch (_) {}
  const off = () => !!(WIN.__noSkMobs || WIN.__noSculptMobs1548);
  const KINDS = {sheep2: 'sheep', pig3: 'pig', haggis2: 'haggis'};
  let PHONE = false; try { PHONE = (typeof PH !== 'undefined' && !!PH) || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches; } catch (_) {}
  const NEAR = PHONE ? 8 : 16, MAXN = PHONE ? 3 : 8;   // phone: 8 blocks, 3 mobs (fps parity, PR #254 review)
  // ---------- attribute reading (denormalises quantised glTF data: r128 getX() does not) ----------
  const DEN = A => A instanceof Int8Array ? 127 : A instanceof Uint8Array ? 255 : A instanceof Int16Array ? 32767 : A instanceof Uint16Array ? 65535 : 1;
  function reader(a) { if (!a) return null; const il = !!a.isInterleavedBufferAttribute, A = il ? a.data.array : a.array, st = il ? a.data.stride : a.itemSize, of = il ? a.offset : 0, nz = a.normalized ? DEN(A) : 1;
    return nz === 1 ? (i, c) => A[i * st + of + c] : (i, c) => Math.max(A[i * st + of + c] / nz, -1); }
  // ---------- noise ----------
  function h32(x, y, z, s) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1103515245) + Math.imul(s | 0, 2654435761); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
  // Worley: nearest feature point distance f1 (cell units) and a per-feature random r in [0,1)
  function worley(x, y, z, s, out) { const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let f1 = 9, f2 = 9, r = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const cx = ix + dx, cy = iy + dy, cz = iz + dz;
      const px = cx + 0.12 + 0.76 * h32(cx, cy, cz, s), py = cy + 0.12 + 0.76 * h32(cx, cy, cz, s + 1), pz = cz + 0.12 + 0.76 * h32(cx, cy, cz, s + 2);
      const d = (px - x) * (px - x) + (py - y) * (py - y) + (pz - z) * (pz - z); if (d < f1) { f2 = f1; f1 = d; r = h32(cx, cy, cz, s + 3); } else if (d < f2) f2 = d; }
    out[0] = Math.sqrt(f1); out[1] = Math.sqrt(f2); out[2] = r; return out; }
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const gauss = (v, c, w) => { const e = (v - c) / w; return Math.exp(-e * e); };
  const WO = [0, 0, 0], WO2 = [0, 0, 0];
  // ---------- per-model recipes: region (0..1 per base vertex), subdivision levels, displacement (bind space) ----------
  const R = {};
  R.sheep2 = {levels: PHONE ? 1 : 2, maxTris: 12000,   // phone 1 level (3.7k tris), desktop 2 (9.2k): fps parity
   
    region: (M, i) => { const b = M.bone(i); if (!/^(Torso\d?|Back|Neck1|Neck2|Tail\d|Back(Shoulder|Leg)[LR]|Front(Shoulder)[LR]|FrontUpperLeg[LR]|BackUpperLeg[LR])$/.test(b)) return 0;
      const y = M.P[i * 3 + 1]; if (/UpperLeg/.test(b)) return y > -0.2 ? 1 : 0; return 1; },
    disp: (M, x, y, z, nx, ny, nz, m, out) => { // soft fleece: fuller body + rounded clumps + small curls on top of the clumps
      // phone (1 level): smaller, even clumps and a thinner loft, so it never reads as one big hump (round 3); desktop keeps the bigger clumps
      const c1 = PHONE ? 0.085 : 0.125, c2 = 0.055; worley(x / c1, y / c1, z / c1, 11, WO); worley(x / c2 + 7.1, y / c2, z / c2, 23, WO2);
      const dome1 = Math.sqrt(Math.max(0, 1 - Math.min(1, WO[0] / 0.78) ** 2)), dome2 = Math.sqrt(Math.max(0, 1 - Math.min(1, WO2[0] / 0.8) ** 2));
      const top = 0.4 + 0.6 * sstep(-0.85, 0.2, ny);   // full loft on the back and sides, less under the belly
      const h = PHONE ? m * (0.3 + 0.7 * top) * (0.05 + 0.026 * dome1 * (0.9 + 0.2 * WO[2]) + 0.006 * dome2) :   // round 4: thick loft = visibly fuller, rounder silhouette on a phone
        m * top * (0.024 + 0.05 * dome1 * (0.7 + 0.6 * WO[2]) + 0.012 * dome2);
      out[0] = nx * h; out[1] = ny * h; out[2] = nz * h; return h; } };
  R.haggis2 = {levels: 1, maxTris: 30000,   // round 4: hanging locks need vertices (a partial refine left a seam line), phone and desktop
    smoothBase: 2, smoothDisp: 0, softNormals: 0.2, tips: {iters: 2, t0: 0.22, t1: 0.6, k: 0.5},
    tipRegion: (M, i) => { const b = M.bone(i), c = M.col(i); if (c && (M.isHorn(c) || M.isFace(c))) return 0; return b === 'Body' ? 1 : 0; },   // body coat incl. the hanging lower fringe (the brow fringe over the eyes stays)
   
    region: (M, i) => { const b = M.bone(i), y = M.P[i * 3 + 1], c = M.col(i);
      if (c && M.isHorn(c)) return 0;
      if (b === 'Body') return y > -0.5 ? 1 : 0;
      if (b === 'Head') { const z = M.P[i * 3 + 2], ax = Math.abs(M.P[i * 3]); if (c && M.isFace(c)) return 0; if (z > 0.72 && y < 0.42 && ax < 0.34) return 0; return (M.N[i * 3 + 1] > -0.3 && y > 0.05) ? 1 : 0; }
      return 0; },
    disp: (M, x, y, z, nx, ny, nz, m, out) => { // shaggy highland coat: long locks (cells stretched downwards), longer and droopier low down
      // soft clumped locks: the height goes to 0 at every cell border (f2 - f1 -> 0), so neighbouring locks never meet in a sharp step
      const cw = 0.1, ch = 0.42; worley(x / cw, y / ch, z / cw, 31, WO); worley(x / 0.05 + 3.3, y / 0.18, z / 0.05, 41, WO2);
      const lock = sstep(0, 0.45, WO[1] - WO[0]) * (0.75 + 0.5 * WO[2]), fine = sstep(0, 0.5, WO2[1] - WO2[0]);
      const low = sstep(0.35, -0.35, y);   // lower body: longer hanging coat
      // round 4: hanging locks: narrow vertical strands (cells 0.065 wide, 0.9 tall) that hang down with gravity, longer toward the bottom,
      // soft tapered profile (0 between strands), so the hem and the sides break into clumped, drooping locks instead of a smooth ball
      worley(x / 0.09 + 1.7, y / 0.9, z / 0.09, 57, WO2); const strand = sstep(0, 0.42, WO2[1] - WO2[0]) * (0.7 + 0.6 * WO2[2]);
      const hang = sstep(0.45, -0.3, y), side = 1 - Math.max(0, ny);   // lower body and sides; not the top of the back
      const h = m * (0.026 + 0.06 * lock + 0.004 * fine + 0.085 * strand * hang) * (1 + 0.5 * low), drop = m * (low * (0.03 + 0.04 * lock) + hang * side * strand * 0.16);
      const fr = m * sstep(0.4, 0.62, z) * sstep(0.3, 0.45, y) * Math.max(0, ny + 0.3) * (0.5 + lock);   // highland fringe: the fur on the brow falls forward and down
      out[0] = nx * h; out[1] = ny * h - drop - 0.045 * fr; out[2] = nz * h + 0.05 * fr; return h + drop + 0.05 * fr; } };
  R.pig3 = {levels: 0, maxTris: 40000,
    region: () => 1,
    disp: (M, x, y, z, nx, ny, nz, m, out) => { // z is flipped so the front is -z, ground y = 0, top ~1, half width ~0.5 (the bone weights on this file are unreliable, so this reads positions)
      const K = M.pig; { const X = (x - K.cx) * K.rx + (z - K.cz) * K.rz, Z = -((x - K.cx) * K.fx + (z - K.cz) * K.fz), NX = nx * K.rx + nz * K.rz, NZ = -(nx * K.fx + nz * K.fz); x = X; z = Z; nx = NX; nz = NZ; }
      let dx = 0, dy = 0, dz = 0, h = 0; const xs = x - K.sx, ax = Math.abs(xs);
      // snout: a longer snout ending in a proud flat disc with a rolled rim and two deep nostrils
      const sd = Math.hypot(xs / K.sr, (y - K.sy) / K.sr);   // radial distance from the snout axis (1 = rim)
      const snout = sstep(K.sz + 0.2, K.sz + 0.05, z) * sstep(1.6, 0.9, sd);   // the whole snout tube is drawn forward
      dz -= 0.012 * snout;   // length back to about the original (review: 0.07 read like an anteater)
      const disc = sstep(K.sz + 0.05, K.sz + 0.01, z) * Math.max(0, -nz);
      if (disc > 0) { h += 0.045 * disc * gauss(sd, 0.95, 0.16);   // rim
        const nd = Math.min(Math.hypot((ax - K.sr * 0.38) / (K.sr * 0.17), (y - K.sy + K.sr * 0.04) / (K.sr * 0.26)), 3); dz += 0.05 * disc * Math.exp(-nd * nd); }   // nostrils pushed in
      // snout bridge wrinkles: soft ridges across the top of the snout
      const br = sstep(K.sz + 0.3, K.sz + 0.14, z) * sstep(K.sz + 0.04, K.sz + 0.12, z) * Math.max(0, ny) * gauss(xs, 0, 0.1);
      h += 0.009 * br * Math.sin((z - K.sz) * 90);
      // heavy jowls / cheeks below and behind the eyes
      h += 0.075 * gauss(z, K.hz + 0.1, 0.1) * gauss(y, K.sy - 0.1, 0.11) * sstep(0.05, 0.2, ax);
      // throat and neck folds: three rolls under and at the sides of the neck
      const sideLow = sstep(0.62, 0.45, y) * sstep(0.2, 0.32, y);
      for (let k = 0; k < 3; k++) { const zc = K.nz - 0.04 + k * 0.08; h += 0.045 * gauss(z, zc, 0.034) * sideLow * (1 - 0.2 * k) - 0.024 * gauss(z, zc + 0.037, 0.012) * sideLow; }
      // fat rolls over the top of the neck behind the ears
      const topN = sstep(0.6, 0.75, y) * Math.max(0, ny) * gauss(xs, 0, 0.2); for (let k = 0; k < 2; k++) { const zc = K.nz + 0.02 + k * 0.07; h += 0.004 * gauss(z, zc, 0.04) * topN - 0.002 * gauss(z, zc + 0.035, 0.011) * topN; }
      // elbow folds behind the front legs
      h += 0.014 * gauss(z, -0.1, 0.03) * gauss(y, 0.36, 0.07) * sstep(0.2, 0.35, ax) - 0.008 * gauss(z, -0.06, 0.012) * gauss(y, 0.36, 0.07) * sstep(0.2, 0.35, ax);
      // round belly hanging low between the legs
      const bel = sstep(0.5, 0.32, y) * sstep(0.1, 0.24, y) * gauss(z, 0.05, 0.3) * sstep(0.34, 0.18, ax) * Math.max(0, 0.3 - ny);
      dy -= 0.1 * bel; h += 0.04 * bel;
      // shoulders and hams
      h += 0.03 * gauss(z, -0.25, 0.14) * gauss(y, 0.58, 0.16) * Math.min(1, ax / 0.4) + 0.045 * gauss(z, 0.45, 0.16) * gauss(y, 0.55, 0.18) * Math.min(1, ax / 0.4);
      // leg creases: a ring just above each trotter and a fold at the knee
      if (y < 0.36) h -= 0.008 * gauss(y, 0.085, 0.016) + 0.006 * gauss(y, 0.25, 0.018);
      // ears: bigger, longer flaps that tip forward a little
      if (K.ear) { const ex = Math.sign(x || 1) * K.ear[0], ed = Math.hypot(x - ex, (y - K.ear[1]) * 0.8, z - K.ear[2]);
        if (ed < 0.2 && y > K.ear[1] - 0.02 && ax > 0.1) { const t = sstep(0.2, 0.06, ed) * sstep(K.ear[1] - 0.02, K.ear[1] + 0.06, y), r = [x - ex * 0.55, y - K.ear[1] + 0.07, z - K.ear[2] + 0.02];
          dx += r[0] * 0.45 * t; dy += r[1] * 0.25 * t; dz += r[2] * 0.5 * t - 0.03 * t * sstep(K.ear[1], K.ear[1] + 0.1, y); } }
      const ox = nx * h + dx, oz = nz * h + dz; out[0] = ox * K.rx - oz * K.fx; out[1] = ny * h + dy; out[2] = ox * K.rz - oz * K.fz; return Math.hypot(out[0], out[1], out[2]); } };
  // ---------- build: refine + displace, once per source geometry ----------
  // the build is a generator so it can run in small time slices (see buildSliced): it never stalls a frame on a slow phone
  const YL = () => performance.now() > S.dl;
  function* buildG(f, mesh) {
    const t0 = performance.now(), rec = R[f], G = mesh.geometry, A = G.attributes, N = A.position.count;
    const B = mesh.bindMatrix.clone(), BI = B.clone().invert(), NM = new THREE.Matrix3().getNormalMatrix(B), NMI = new THREE.Matrix3().getNormalMatrix(BI), V = new THREE.Vector3();
    // B / BI: bind space <-> mesh space. BI must be B's own inverse. mesh.bindMatrixInverse is NOT (bindMode 'attached' re-sets it to inverse(matrixWorld)
    // every frame), and using it is what blew PR #239's vertices out to +-5e6 once a mob was standing out in the world.
    const rp = reader(A.position), rn = reader(A.normal), rsi = reader(A.skinIndex), rsw = reader(A.skinWeight);
    const P = new Float32Array(N * 3), NN = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { if ((i & 511) === 0 && YL()) yield; V.set(rp(i, 0), rp(i, 1), rp(i, 2)).applyMatrix4(B); P[i * 3] = V.x; P[i * 3 + 1] = V.y; P[i * 3 + 2] = V.z;
      if (rn) V.set(rn(i, 0), rn(i, 1), rn(i, 2)).applyMatrix3(NM).normalize(); else V.set(0, 1, 0); NN[i * 3] = V.x; NN[i * 3 + 1] = V.y; NN[i * 3 + 2] = V.z; }
    const bones = mesh.skeleton.bones.map(b => b.name || '');
    const mat0 = [].concat(mesh.material)[0], rc = reader(A.color), map = mat0 && mat0.map, ruv = reader(A.uv);
    let samp = null; if (f === 'haggis2' && map && map.image && map.image.width && ruv) try { const S2 = 256, cv = document.createElement('canvas'); cv.width = cv.height = S2; const x2 = cv.getContext('2d'); x2.drawImage(map.image, 0, 0, S2, S2); const d = x2.getImageData(0, 0, S2, S2).data, fy = map.flipY !== false;
      samp = (u, v) => { u -= Math.floor(u); v -= Math.floor(v); const X = Math.min(S2 - 1, u * S2 | 0), Y = Math.min(S2 - 1, ((fy ? 1 - v : v) * S2) | 0), k = (Y * S2 + X) * 4; return [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255]; }; } catch (_) { samp = null; }
    const M = {P, N: NN, bone: i => { let bk = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = rsw(i, k); if (w > bw) { bw = w; bk = rsi(i, k); } } return bones[bk] || ''; },
      col: i => samp ? samp(ruv(i, 0), ruv(i, 1)) : (rc ? [rc(i, 0), rc(i, 1), rc(i, 2)] : null),
      isHorn: c => c[0] - c[2] < 0.07 && (c[0] + c[1] + c[2]) / 3 < 0.5,   // grey-dark, not brown: the horns (the coat is warm brown)
      isFace: c => (c[0] + c[1] + c[2]) / 3 < 0.09 || (c[0] > 0.55 && c[1] < 0.45 && c[0] - c[2] > 0.2) };   // eyes (near black), nose/mouth (pink-red)
    yield; S.ph = 1;
    // ---- weld by position (seams) ----
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], P[i * 3 + c]); mx[c] = Math.max(mx[c], P[i * 3 + c]); }
    const L = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]), q = 1e-4 * L, wm = new Map(), W = new Int32Array(N); let nw = 0;
    for (let i = 0; i < N; i++) { if ((i & 511) === 0 && YL()) yield; const k = Math.round(P[i * 3] / q) + ',' + Math.round(P[i * 3 + 1] / q) + ',' + Math.round(P[i * 3 + 2] / q); let w = wm.get(k); if (w === undefined) { w = nw++; wm.set(k, w); } W[i] = w; }
    const idx0 = G.index ? Array.from(G.index.array) : Array.from({length: N}, (_, i) => i), T0 = idx0.length / 3;
    // pig landmarks from the vertices (snout tip, head, neck, ear tips)
    yield; S.ph = 2;
    if (f === 'pig3') { // this pig file is turned a little in its own space (about 14 degrees): find its long axis (PCA on the ground plane) and which end the ears are
      let cx = 0, cz = 0; for (let i = 0; i < N; i++) { cx += P[i * 3]; cz += P[i * 3 + 2]; } cx /= N; cz /= N; let sxx = 0, sxz = 0, szz = 0;
      for (let i = 0; i < N; i++) { const dx = P[i * 3] - cx, dz = P[i * 3 + 2] - cz; sxx += dx * dx; sxz += dx * dz; szz += dz * dz; }
      let th = 0.5 * Math.atan2(2 * sxz, szz - sxx); let fx = Math.sin(th), fz = Math.cos(th);   // unit long axis
      yield;
      let ep = 0, en = 0; for (let i = 0; i < N; i++) if (P[i * 3 + 1] > 0.8) { ep += (P[i * 3] - cx) * fx + (P[i * 3 + 2] - cz) * fz; en++; } if (ep < 0) { fx = -fx; fz = -fz; }   // forward = towards the ears
      yield;
      let rx = fz, rz = -fx;   // right
      { // refine with the two ears (they are mirror images): the line between them is the true left-right axis
        const E = [[0, 0, 0, 0], [0, 0, 0, 0]]; for (let i = 0; i < N; i++) { if (P[i * 3 + 1] < 0.78) continue; const dx = P[i * 3] - cx, dz = P[i * 3 + 2] - cz; if (dx * fx + dz * fz < 0.1) continue; const e = E[dx * rx + dz * rz < 0 ? 0 : 1]; e[0] += P[i * 3]; e[1] += P[i * 3 + 1]; e[2] += P[i * 3 + 2]; e[3]++; }
        if (E[0][3] > 20 && E[1][3] > 20) { for (const e of E) { e[0] /= e[3]; e[1] /= e[3]; e[2] /= e[3]; } let ux = E[1][0] - E[0][0], uz = E[1][2] - E[0][2]; const l = Math.hypot(ux, uz); ux /= l; uz /= l;
          let nfx = -uz, nfz = ux; if (nfx * fx + nfz * fz < 0) { nfx = -nfx; nfz = -nfz; ux = -ux; uz = -uz; } fx = nfx; fz = nfz; rx = ux; rz = uz;
          const mx = (E[0][0] + E[1][0]) / 2, mz = (E[0][2] + E[1][2]) / 2, t = (cx - mx) * fx + (cz - mz) * fz; cx = mx + fx * t; cz = mz + fz * t; } }
      th = Math.atan2(fx, fz); const XF = i => (P[i * 3] - cx) * rx + (P[i * 3 + 2] - cz) * rz, ZF = i => -((P[i * 3] - cx) * fx + (P[i * 3 + 2] - cz) * fz);   // canonical: front is -z
      yield;
      const SN = i => Math.abs(XF(i)) < 0.1 && P[i * 3 + 1] > 0.3 && P[i * 3 + 1] < 0.6;   // the snout, not the ear tips (they reach further forward)
      let sz = 1e9; for (let i = 0; i < N; i++) if (SN(i)) sz = Math.min(sz, ZF(i)); let sy = 0, sn = 0, sr = 0; for (let i = 0; i < N; i++) if (SN(i) && ZF(i) < sz + 0.02) { sy += P[i * 3 + 1]; sn++; } sy /= sn || 1;
      yield;
      let sx = 0; for (let i = 0; i < N; i++) if (SN(i) && ZF(i) < sz + 0.02) sx += XF(i); sx /= sn || 1; const NZF = i => -(NN[i * 3] * fx + NN[i * 3 + 2] * fz); for (let i = 0; i < N; i++) if (Math.abs(XF(i) - sx) < 0.2 && ZF(i) < sz + 0.05 && NZF(i) < -0.6) sr = Math.max(sr, Math.hypot(XF(i) - sx, P[i * 3 + 1] - sy)); sr = Math.max(0.05, Math.min(0.13, sr));
      yield;
      let ear = null, ey = -1; for (let i = 0; i < N; i++) { const x = Math.abs(XF(i)), y = P[i * 3 + 1], z = ZF(i); if (z < sz + 0.45 && x > 0.06 && y > ey) { ey = y; ear = [x, y, z]; } }
      M.pig = {cx, cz, fx, fz, rx, rz, th: +(th * 57.3).toFixed(1), sz, sy, sx, sr, hz: sz + 0.22, nz: sz + 0.42, ear: ear && [ear[0], ear[1] - 0.06, ear[2]]}; S.pig = M.pig; }
    yield; S.ph = 3;
    // ---- region mask on welded vertices, softened so it fades to zero at its edge ----
    let rw = new Float32Array(nw); for (let i = 0; i < N; i++) { if ((i & 255) === 0 && YL()) yield; rw[W[i]] = Math.max(rw[W[i]], rec.region(M, i)); }
    yield; S.ph = 4;
    const nb = Array.from({length: nw}, () => []); if (rec.levels > 0 || rec.smoothBase || rec.tips) { const seen = new Set(); for (let t = 0; t < T0; t++) for (let e = 0; e < 3; e++) { const a = W[idx0[t * 3 + e]], b = W[idx0[t * 3 + (e + 1) % 3]]; if (a === b) continue; const k = a < b ? a * nw + b : b * nw + a; if (seen.has(k)) continue; seen.add(k); nb[a].push(b); nb[b].push(a); } }
    if (rec.levels > 0 || rec.smoothBase) { { const r0 = rw.slice(); for (let w = 0; w < nw; w++) if (r0[w] > 0 && nb[w].some(j => r0[j] === 0)) rw[w] = 0; }   // pull the edge in by one ring so the mask is exactly 0 where refinement stops
      for (let it = 0; it < 2; it++) { const r2 = new Float32Array(nw); for (let w = 0; w < nw; w++) { if (rw[w] === 0) continue; let s = rw[w] * 2, n = 2; for (const j of nb[w]) { s += rw[j]; n++; } r2[w] = s / n; } rw = r2; } }
    yield; S.ph = 5;
    // ---- geometric vertices (welded) and attribute vertices (one per original vertex + new) ----
    const gP = Array.from(P.subarray(0, 0)); const gpos = [], gnor = [], gm = [];
    { const acc = new Float32Array(nw * 3), seen = new Uint8Array(nw); for (let i = 0; i < N; i++) { if ((i & 1023) === 0 && YL()) yield; const w = W[i]; if (!seen[w]) { seen[w] = 1; gpos[w * 3] = P[i * 3]; gpos[w * 3 + 1] = P[i * 3 + 1]; gpos[w * 3 + 2] = P[i * 3 + 2]; } acc[w * 3] += NN[i * 3]; acc[w * 3 + 1] += NN[i * 3 + 1]; acc[w * 3 + 2] += NN[i * 3 + 2]; }
      for (let w = 0; w < nw; w++) { const l = Math.hypot(acc[w * 3], acc[w * 3 + 1], acc[w * 3 + 2]) || 1; gnor[w * 3] = acc[w * 3] / l; gnor[w * 3 + 1] = acc[w * 3 + 1] / l; gnor[w * 3 + 2] = acc[w * 3 + 2] / l; gm[w] = rw[w]; } }
    if (rec.smoothBase && !WIN.__noSkSoft) { const lam = 0.5, mu = -0.53; for (let it = 0; it < rec.smoothBase * 2; it++) { yield; const f = it & 1 ? mu : lam, np = gpos.slice();   // Taubin smoothing (no shrink) of the coat only: rounds off the model's flat fur cards
        for (let w = 0; w < nw; w++) { if (!(gm[w] > 0) || !nb[w].length) continue; let sx = 0, sy = 0, sz = 0; for (const j of nb[w]) { sx += gpos[j * 3]; sy += gpos[j * 3 + 1]; sz += gpos[j * 3 + 2]; } const k = nb[w].length, a = f * gm[w];
          np[w * 3] += a * (sx / k - gpos[w * 3]); np[w * 3 + 1] += a * (sy / k - gpos[w * 3 + 1]); np[w * 3 + 2] += a * (sz / k - gpos[w * 3 + 2]); }
        for (let q = 0; q < nw * 3; q++) gpos[q] = np[q]; } }
    // fur-card tips (round 3): a card tip sits far from the middle of its few neighbours (spiky = |centroid - p| / mean edge).
    // pull spiky vertices towards their neighbours (shorter, rounder tips) and remember how much, to soften their normals later.
    const TW = new Float32Array(nw), TN = new Float32Array(nw * 3);
    if (rec.tips && !WIN.__noSkSoft) { const tm = new Uint8Array(nw), dn = new Uint8Array(nw); for (let i = 0; i < N; i++) { const w = W[i]; if (!dn[w]) { dn[w] = 1; tm[w] = rec.tipRegion(M, i) ? 1 : 0; } }
      const T2 = rec.tips; let nt = 0;
      for (let it = 0; it < T2.iters; it++) { yield; const np = gpos.slice();
        for (let w = 0; w < nw; w++) { if (!tm[w] || nb[w].length < 1) continue; let sx = 0, sy = 0, sz = 0, e = 0; const px = gpos[w * 3], py = gpos[w * 3 + 1], pz = gpos[w * 3 + 2];
          for (const j of nb[w]) { sx += gpos[j * 3]; sy += gpos[j * 3 + 1]; sz += gpos[j * 3 + 2]; e += Math.hypot(gpos[j * 3] - px, gpos[j * 3 + 1] - py, gpos[j * 3 + 2] - pz); }
          const k = nb[w].length, lx = sx / k - px, ly = sy / k - py, lz = sz / k - pz, sp = Math.hypot(lx, ly, lz) / (e / k || 1);
          if (sp <= T2.t0) continue; const a = Math.min(1, (sp - T2.t0) / (T2.t1 - T2.t0)) * T2.k; if (it === 0) nt++;
          np[w * 3] = px + a * lx; np[w * 3 + 1] = py + a * ly; np[w * 3 + 2] = pz + a * lz; TW[w] = Math.max(TW[w], a / T2.k); }
        for (let q = 0; q < nw * 3; q++) gpos[q] = np[q]; }
      for (let w = 0; w < nw; w++) { if (!TW[w]) continue; let x = gnor[w * 3] * 2, y = gnor[w * 3 + 1] * 2, z = gnor[w * 3 + 2] * 2; for (const j of nb[w]) { x += gnor[j * 3]; y += gnor[j * 3 + 1]; z += gnor[j * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; TN[w * 3] = x / l; TN[w * 3 + 1] = y / l; TN[w * 3 + 2] = z / l; }
      S.tips = S.tips || {}; S.tips[f] = nt; }
    let NG = nw; const aG = Array.from(W), par = [], bw = [];   // per attribute vertex: welded vertex, up to 3 source vertices + weights
    for (let i = 0; i < N; i++) { if ((i & 2047) === 0 && YL()) yield; par.push(i, i, i); bw.push(1, 0, 0); }
    yield; S.ph = 6;
    // triangles with their material group
    const grp = new Int16Array(T0); if (G.groups && G.groups.length) for (const g of G.groups) for (let t = g.start / 3; t < (g.start + g.count) / 3 && t < T0; t++) grp[t] = g.materialIndex || 0;
    let tris = []; for (let t = 0; t < T0; t++) tris.push(idx0[t * 3], idx0[t * 3 + 1], idx0[t * 3 + 2], grp[t]);
    yield; S.ph = 7;
    const yok = t => rec.refineMaxY === undefined || (gpos[aG[tris[t * 4]] * 3 + 1] < rec.refineMaxY && gpos[aG[tris[t * 4 + 1]] * 3 + 1] < rec.refineMaxY && gpos[aG[tris[t * 4 + 2]] * 3 + 1] < rec.refineMaxY);
    const sel = t => yok(t) && (gm[aG[tris[t * 4]]] > 0 || gm[aG[tris[t * 4 + 1]]] > 0 || gm[aG[tris[t * 4 + 2]]] > 0);
    let selF = []; for (let t = 0; t < T0; t++) selF.push(rec.levels > 0 && sel(t) ? 1 : 0);
    const hard = new Set(); const ek = (a, b) => a < b ? a + ':' + b : b + ':' + a;
    if (rec.levels > 0) { const used = new Map(); for (let t = 0; t < T0; t++) { if ((t & 511) === 0 && YL()) yield; for (let e = 0; e < 3; e++) { const k = ek(aG[tris[t * 4 + e]], aG[tris[t * 4 + (e + 1) % 3]]); const u = used.get(k) || [0, 0]; u[selF[t]]++; used.set(k, u); } }
      for (const [k, u] of used) if (u[1] && (u[0] || u[1] === 1)) hard.add(k); }   // shared with an unrefined triangle, or a mesh border
    const addPar = (a, b) => { const m = new Map(); for (const v of [a, b]) for (let k = 0; k < 3; k++) { const w = bw[v * 3 + k] * 0.5; if (w) m.set(par[v * 3 + k], (m.get(par[v * 3 + k]) || 0) + w); }
      const e = [...m].sort((x, y) => y[1] - x[1]).slice(0, 3); let s = 0; for (const x of e) s += x[1]; while (e.length < 3) e.push([e[0][0], 0]); for (const x of e) { par.push(x[0]); bw.push(x[1] / s); } };
    yield; S.ph = 8;
    for (let lv = 0; lv < rec.levels; lv++) {
      let cnt = 0; for (let t = 0; t < selF.length; t++) cnt += selF[t] ? 4 : 1; if (cnt > rec.maxTris) break;
      const gmid = new Map(), amid = new Map(), out = [], outS = [];
      const gMid = (ga, gb) => { const k = ek(ga, gb); let g = gmid.get(k); if (g !== undefined) return g; g = NG++; gmid.set(k, g); const hd = hard.has(k);
        const pa = [gpos[ga * 3], gpos[ga * 3 + 1], gpos[ga * 3 + 2]], pb = [gpos[gb * 3], gpos[gb * 3 + 1], gpos[gb * 3 + 2]], na = [gnor[ga * 3], gnor[ga * 3 + 1], gnor[ga * 3 + 2]], nbv = [gnor[gb * 3], gnor[gb * 3 + 1], gnor[gb * 3 + 2]];
        const m = [0, 1, 2].map(c => (pa[c] + pb[c]) / 2);
        if (!hd) { const da = (m[0] - pa[0]) * na[0] + (m[1] - pa[1]) * na[1] + (m[2] - pa[2]) * na[2], db = (m[0] - pb[0]) * nbv[0] + (m[1] - pb[1]) * nbv[1] + (m[2] - pb[2]) * nbv[2];
          for (let c = 0; c < 3; c++) m[c] = m[c] - 0.375 * (da * na[c] + db * nbv[c]); }   // Phong tessellation midpoint (alpha 0.75): rounds the surface out between vertices
        gpos.push(m[0], m[1], m[2]); const nn = [0, 1, 2].map(c => na[c] + nbv[c]), l = Math.hypot(...nn) || 1; gnor.push(nn[0] / l, nn[1] / l, nn[2] / l); gm.push(hd ? 0 : (gm[ga] + gm[gb]) / 2);
        if (hd) { hard.add(ek(ga, g)); hard.add(ek(g, gb)); } return g; };
      const aMid = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; let v = amid.get(k); if (v !== undefined) return v; v = aG.length; amid.set(k, v); aG.push(gMid(aG[a], aG[b])); addPar(a, b); return v; };
      for (let t = 0; t < selF.length; t++) { if ((t & 63) === 0 && YL()) yield; const a = tris[t * 4], b = tris[t * 4 + 1], c = tris[t * 4 + 2], g = tris[t * 4 + 3];
        if (!selF[t]) { out.push(a, b, c, g); outS.push(0); continue; }
        const ab = aMid(a, b), bc = aMid(b, c), ca = aMid(c, a); out.push(a, ab, ca, g, ab, b, bc, g, ca, bc, c, g, ab, bc, ca, g); outS.push(1, 1, 1, 1); }
      tris = out; selF = outS; }
    const NA = aG.length, T = tris.length / 4;
    // ---- displacement per welded vertex ----
    const dp = new Float32Array(NG * 3), o3 = [0, 0, 0]; let dmax = 0;
    yield; S.ph = 9;
    for (let g = 0; g < NG; g++) { if ((g & 127) === 0 && YL()) yield; const x = gpos[g * 3], y = gpos[g * 3 + 1], z = gpos[g * 3 + 2]; let h = 0;
      if (gm[g] > 0) { h = rec.disp(M, x, y, z, gnor[g * 3], gnor[g * 3 + 1], gnor[g * 3 + 2], gm[g], o3); if (!(isFinite(o3[0]) && isFinite(o3[1]) && isFinite(o3[2]))) o3[0] = o3[1] = o3[2] = 0; } else o3[0] = o3[1] = o3[2] = 0;
      const lim = 0.08 * L, l = Math.hypot(o3[0], o3[1], o3[2]); if (l > lim) for (let c = 0; c < 3; c++) o3[c] *= lim / l;   // hard safety cap: no vertex can ever leave the animal
      dmax = Math.max(dmax, Math.min(l, lim)); dp[g * 3] = x + o3[0]; dp[g * 3 + 1] = y + o3[1]; dp[g * 3 + 2] = z + o3[2]; }
    if (rec.smoothDisp && !WIN.__noSkSoft) { const adj = Array.from({length: NG}, () => new Set()); for (let t = 0; t < T; t++) { const a = aG[tris[t * 4]], b = aG[tris[t * 4 + 1]], c = aG[tris[t * 4 + 2]]; adj[a].add(b).add(c); adj[b].add(a).add(c); adj[c].add(a).add(b); }
      yield; const off = new Float32Array(NG * 3); for (let g = 0; g < NG; g++) for (let c = 0; c < 3; c++) off[g * 3 + c] = dp[g * 3 + c] - gpos[g * 3 + c];
      for (let it = 0; it < rec.smoothDisp; it++) { yield; const o2 = off.slice(); for (let g = 0; g < NG; g++) { if (!(gm[g] > 0)) continue; let sx = 0, sy = 0, sz = 0, k = 0; for (const j of adj[g]) { sx += off[j * 3]; sy += off[j * 3 + 1]; sz += off[j * 3 + 2]; k++; } if (!k) continue;
        o2[g * 3] = 0.5 * off[g * 3] + 0.5 * sx / k; o2[g * 3 + 1] = 0.5 * off[g * 3 + 1] + 0.5 * sy / k; o2[g * 3 + 2] = 0.5 * off[g * 3 + 2] + 0.5 * sz / k; } off.set(o2); }   // soft falloff between locks
      for (let g = 0; g < NG; g++) for (let c = 0; c < 3; c++) dp[g * 3 + c] = gpos[g * 3 + c] + off[g * 3 + c]; }
    // ---- normals: original normal + the change in surface normal the sculpt made (keeps the model's own hard edges and shading style) ----
    const fn0 = new Float32Array(NG * 3), fn1 = new Float32Array(NG * 3), base = new Float32Array(NG * 3); for (let g = 0; g < NG; g++) for (let c = 0; c < 3; c++) base[g * 3 + c] = gpos[g * 3 + c];
    const accN = function* (Pp, F) { for (let t = 0; t < T; t++) { if ((t & 511) === 0 && YL()) yield; const a = aG[tris[t * 4]], b = aG[tris[t * 4 + 1]], c = aG[tris[t * 4 + 2]]; if (a === b || b === c || a === c) continue;
      const e1x = Pp[b * 3] - Pp[a * 3], e1y = Pp[b * 3 + 1] - Pp[a * 3 + 1], e1z = Pp[b * 3 + 2] - Pp[a * 3 + 2], e2x = Pp[c * 3] - Pp[a * 3], e2y = Pp[c * 3 + 1] - Pp[a * 3 + 1], e2z = Pp[c * 3 + 2] - Pp[a * 3 + 2];
      const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x; for (const g of [a, b, c]) { F[g * 3] += cx; F[g * 3 + 1] += cy; F[g * 3 + 2] += cz; } }
      for (let g = 0; g < NG; g++) { const l = Math.hypot(F[g * 3], F[g * 3 + 1], F[g * 3 + 2]) || 1; F[g * 3] /= l; F[g * 3 + 1] /= l; F[g * 3 + 2] /= l; } };
    yield; S.ph = 10; yield* accN(base, fn0); yield; yield* accN(dp, fn1); yield;
    // ---- assemble (base vertices keep their index order) ----
    const pos = new Float32Array(NA * 3), nor = new Float32Array(NA * 3);
    for (let v = 0; v < NA; v++) { if ((v & 255) === 0 && YL()) yield; const g = aG[v]; V.set(dp[g * 3], dp[g * 3 + 1], dp[g * 3 + 2]).applyMatrix4(BI); pos[v * 3] = V.x; pos[v * 3 + 1] = V.y; pos[v * 3 + 2] = V.z;
      let nx = 0, ny = 0, nz = 0; for (let k = 0; k < 3; k++) { const s = par[v * 3 + k], w = bw[v * 3 + k]; nx += NN[s * 3] * w; ny += NN[s * 3 + 1] * w; nz += NN[s * 3 + 2] * w; }
      const l0 = Math.hypot(nx, ny, nz) || 1; nx = nx / l0 + fn1[g * 3] - fn0[g * 3]; ny = ny / l0 + fn1[g * 3 + 1] - fn0[g * 3 + 1]; nz = nz / l0 + fn1[g * 3 + 2] - fn0[g * 3 + 2];
      if (g < nw && TW[g] > 0) { const l1 = Math.hypot(nx, ny, nz) || 1, t = Math.min(1, TW[g]); nx = nx / l1 * (1 - t) + TN[g * 3] * t; ny = ny / l1 * (1 - t) + TN[g * 3 + 1] * t; nz = nz / l1 * (1 - t) + TN[g * 3 + 2] * t; }   // card tips: soft normals
      if (rec.softNormals && gm[g] > 0 && !WIN.__noSkSoft) { const l1 = Math.hypot(nx, ny, nz) || 1, t = gm[g] * rec.softNormals; nx = nx / l1 * (1 - t) + fn1[g * 3] * t; ny = ny / l1 * (1 - t) + fn1[g * 3 + 1] * t; nz = nz / l1 * (1 - t) + fn1[g * 3 + 2] * t; }   // coat: smooth normals of the sculpted surface
      V.set(nx, ny, nz).applyMatrix3(NMI).normalize(); nor[v * 3] = V.x; nor[v * 3 + 1] = V.y; nor[v * 3 + 2] = V.z; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const lerpAttr = function* (a) { const r = reader(a), it = a.itemSize, o = new Float32Array(NA * it); for (let v = 0; v < NA; v++) { if ((v & 511) === 0 && YL()) yield; for (let c = 0; c < it; c++) { if (bw[v * 3] === 1) { o[v * it + c] = r(par[v * 3], c); continue; } let s = 0; for (let k = 0; k < 3; k++) { const w = bw[v * 3 + k]; if (w) s += r(par[v * 3 + k], c) * w; } o[v * it + c] = s; } } return new THREE.BufferAttribute(o, it); };
    for (const nm in A) if (!/^(position|normal|skinIndex|skinWeight)$/.test(nm)) { yield; S.ph = 'attr ' + nm; g.setAttribute(nm, yield* lerpAttr(A[nm])); }
    { const si = new Uint16Array(NA * 4), sw = new Float32Array(NA * 4), m = new Map();
      for (let v = 0; v < NA; v++) { if ((v & 63) === 0 && YL()) yield;
        if (bw[v * 3] === 1) { for (let j = 0; j < 4; j++) { si[v * 4 + j] = rsi(par[v * 3], j); sw[v * 4 + j] = rsw(par[v * 3], j); } continue; }   // an original vertex: copy
        m.clear(); for (let k = 0; k < 3; k++) { const s = par[v * 3 + k], w = bw[v * 3 + k]; if (!w) continue; for (let j = 0; j < 4; j++) { const ww = rsw(s, j) * w; if (ww > 0) { const bi = rsi(s, j); m.set(bi, (m.get(bi) || 0) + ww); } } }
        const e = [...m].sort((x, y) => y[1] - x[1]).slice(0, 4); let tot = 0; for (const x of e) tot += x[1]; for (let j = 0; j < 4; j++) { si[v * 4 + j] = e[j] ? e[j][0] : 0; sw[v * 4 + j] = e[j] ? e[j][1] / (tot || 1) : 0; } }
      g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); }
    for (const nm in G.morphAttributes) { const L2 = []; for (const ma of G.morphAttributes[nm]) { yield; L2.push(yield* lerpAttr(ma)); } g.morphAttributes[nm] = L2; }   // morph targets carried over (sheep breath, blink, ears, mouth)
    g.morphTargetsRelative = G.morphTargetsRelative;
    yield; S.ph = 11;
    // index + groups (sorted by material)
    const order = new Int32Array(T); { const gs = [...new Set(Array.from({length: T}, (_, t) => tris[t * 4 + 3]))].sort((a, b) => a - b); let j = 0; for (const gg of gs) { for (let t = 0; t < T; t++) if (tris[t * 4 + 3] === gg) order[j++] = t; yield; } }   // stable bucket order by material
    const ia = NA > 65535 ? new Uint32Array(T * 3) : new Uint16Array(T * 3); let cur = -1, st = 0;
    for (let j = 0; j < T; j++) { if ((j & 1023) === 0 && YL()) yield; const t = order[j]; ia[j * 3] = tris[t * 4]; ia[j * 3 + 1] = tris[t * 4 + 1]; ia[j * 3 + 2] = tris[t * 4 + 2]; const gr = tris[t * 4 + 3]; if (gr !== cur) { if (cur >= 0) g.addGroup(st * 3, (j - st) * 3, cur); cur = gr; st = j; } }
    if (G.groups && G.groups.length) g.addGroup(st * 3, (T - st) * 3, cur); g.setIndex(new THREE.BufferAttribute(ia, 1));
    // bounds: the source's own, grown by the largest displacement (culling stays as safe as before)
    if (!G.boundingSphere) G.computeBoundingSphere(); g.boundingSphere = G.boundingSphere.clone(); g.boundingSphere.radius += dmax * 1.5;
    if (!G.boundingBox) G.computeBoundingBox(); g.boundingBox = G.boundingBox.clone().expandByScalar(dmax * 1.5);
    if (WIN.__skmDbg) { const hd = new Float32Array(NA); for (let v = 0; v < NA; v++) { const q2 = aG[v]; hd[v] = Math.hypot(dp[q2 * 3] - gpos[q2 * 3], dp[q2 * 3 + 1] - gpos[q2 * 3 + 1], dp[q2 * 3 + 2] - gpos[q2 * 3 + 2]); } g.userData.skmDisp = hd; }
    g.userData.skm = f; g.userData.skmPar = {par: Int32Array.from(par), bw: Float32Array.from(bw)}; g.userData.skmSrc = G;
    S.ms[f] = +(performance.now() - t0).toFixed(1); S.cpu[f] = +S.cpuAcc.toFixed(1); S.tris[f] = {before: T0, after: T, verts: [N, NA]}; S.dmax[f] = +dmax.toFixed(4);
    return g; }
  function build(f, mesh) { const keep = S.dl; S.dl = Infinity; S.cpuAcc = 0; const t = performance.now(); try { const it = buildG(f, mesh); let r; while (!(r = it.next()).done); S.cpuAcc = performance.now() - t; S.cpu[f] = +S.cpuAcc.toFixed(1); return r.value; } finally { S.dl = keep; } }
  // time-sliced build: at most SLICE ms of work per frame until it is done (phone 3 ms, desktop 6 ms)
  const SLICE = PHONE ? 3 : 6;
  function buildSliced(f, mesh, done) { const it = buildG(f, mesh); S.cpuAcc = 0; S.slices[f] = 0;
    const step = () => { const t = performance.now(); S.dl = t + SLICE; let r; try { const nx = () => { const a = performance.now(); const q = it.next(); const d = performance.now() - a; if (d > S.maxChunk) { S.maxChunk = d; S.maxChunkAt = f + ':' + S.ph; } return q; }; r = nx(); while (!r.done && performance.now() < S.dl) r = nx(); } catch (e) { S.dl = Infinity; done(null, e); return; }
      S.cpuAcc += performance.now() - t; S.slices[f]++; S.maxSlice = Math.max(S.maxSlice, performance.now() - t); S.dl = Infinity; if (r.done) done(r.value); else (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : setTimeout)(step); };
    step(); }
  // keep vertex colours in step if the game rewrites the source colours later (same source vertices + weights)
  function syncColor(g) { const G = g.userData.skmSrc, c = G && G.attributes.color; if (!c) return; const ver = c.version + ':' + (c.data ? c.data.version : 0) + ':' + c.array.length; if (g.userData.cver === ver) return;
    const first = g.userData.cver === undefined; g.userData.cver = ver; if (first) return; S.syncs = (S.syncs || 0) + 1; const r = reader(c), it = c.itemSize, {par, bw} = g.userData.skmPar, n = g.attributes.position.count, cur = g.attributes.color, inPlace = cur && cur.itemSize === it && cur.array.length === n * it, o = inPlace ? cur.array : new Float32Array(n * it);
    for (let v = 0; v < n; v++) for (let k = 0; k < it; k++) { let s = 0; for (let j = 0; j < 3; j++) if (bw[v * 3 + j]) s += r(par[v * 3 + j], k) * bw[v * 3 + j]; o[v * it + k] = s; }
    if (inPlace) cur.needsUpdate = true; else g.setAttribute('color', new THREE.BufferAttribute(o, it)); }   // in place: no new GPU buffer
  S.build = build; S.buildSliced = buildSliced; S.R = R; S.reader = reader;
  // ---------- hook every HD sheep / pig / haggis as it gets its model ----------
  function apply(a, c, m) { const f = c && c.f; if (!KINDS[f]) return;
    m.traverse(o => { if (!o.isSkinnedMesh || !o.geometry || o.userData.skm0) return; o.userData.skm0 = o.geometry; o.userData.skmF = f; S.live.add({a, o}); }); }
  S.apply = apply;
  function hook() { const C = WIN.__c135; if (!C || !C.post) return false; if (C.post.__skm) return true; C.post.push((a, c, M, m) => { try { apply(a, c, m); } catch (e) { S.err = String(e && e.message || e); } }); C.post.__skm = 1; return true; }
  if (!hook()) { let n = 0; const t = setInterval(() => { if (hook() || ++n > 120) clearInterval(t); }, 500); }
  // ---------- LOD: near the camera use the sculpt, far away the game's own geometry (no per-frame work, a light 400 ms tick) ----------
  const CP = typeof THREE !== 'undefined' ? new THREE.Vector3() : null, MP = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
  function tick() { S.ticks++; if (!S.live.size) return; const cam = typeof camera !== 'undefined' ? camera : null; if (cam) cam.getWorldPosition(CP);
    const list = []; const ms = typeof mobs !== 'undefined' && Array.isArray(mobs) ? mobs : null;
    for (const e of S.live) { const {a, o} = e; if (ms && ms.indexOf(a) < 0 && !a.__skKeep) { if (o.geometry !== o.userData.skm0 && o.userData.skm0) o.geometry = o.userData.skm0; S.live.delete(e); continue; }
      let d = 1e9; if (cam) { o.getWorldPosition(MP); d = MP.distanceTo(CP); } list.push([d, e]); }
    list.sort((x, y) => x[0] - y[0]); let n = 0, built = false;
    for (const [d, e] of list) { const {a, o} = e, src = o.userData.skm0, f = o.userData.skmF, isOn = o.geometry !== src;
      let want = !off() && !(a.kind === 'sheep' && a.sheared) && n < MAXN && d < (isOn ? NEAR + 2 : NEAR) && !a.dead; if (WIN.__skMobsOnly && f !== WIN.__skMobsOnly) want = false;   // test-only: sculpt one kind
      let g = S.built[src.uuid]; if (want && g === undefined) { want = false; if (!built && !S.building) { built = true; S.building = 1; S.built[src.uuid] = 0;   // 0 = being built
          const key = src.uuid; buildSliced(f, o, (res, er) => { S.building = 0; if (er) S.err = f + ': ' + String(er && er.stack || er).slice(0, 300); S.built[key] = res || null; }); } }
      if (g === 0) want = false;
      if (want && g) { try { syncColor(g); } catch (_) {} if (o.geometry !== g) { o.geometry = g; S.swaps++; } n++; } else if (o.geometry !== src) { o.geometry = src; S.swaps++; } }
    S.near = n; }
  S.tick = tick; S.iv = setInterval(() => { try { tick(); } catch (e) { S.err = 'tick ' + String(e && e.message || e); } }, 400);
  S.stat = () => ({ver: S.ver, off: off(), err: S.err, ms: S.ms, cpu: S.cpu, slices: S.slices, maxSlice: +S.maxSlice.toFixed(1), tris: S.tris, dmax: S.dmax, live: S.live.size, near: S.near, swaps: S.swaps, syncs: S.syncs || 0, pig: S.pig});
})(typeof window !== 'undefined' ? window : this);
