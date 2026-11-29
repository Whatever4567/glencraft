/* GLX-MDLARM part 2 (Modelz, local preview): a linen sleeve on the RIGHT forearm for sword and tool poses, so the
   glove's skin forearm no longer ends in a bare cut-off stump (1285's cuff discard). Agreed with Animations:
   - parented to the glove skeleton's forearm bone (forearm.R), so it follows every Hand / Switch / Punch / Gait layer;
     no offsets of its own (static bone-space geometry, built once from the glove's own bind-pose forearm radius);
   - right arm only, one sleeve, created once (no copies); shown only while the held kind is a sword or tool
     (pick, p760, p761, sword, axe, shovel, hoe); never with guns, empty hand, blocks, map, torch or bucket
     (1280's cream sleeve already covers those last two);
   - gate at draw time (onBeforeRender collapses its matrixWorld when not allowed, so a switch never shows a stale
     sleeve for a frame), no per-frame allocation, no morphTargetInfluences writes, one shared material.
   Off: window.__noMdlArm = true (same flag as the forearm shape). Probe: window.__mdlArmProbe = true records the
   minimum sleeve-vertex distance to the camera in __mdlArm.minCam (debug only). */
(function mdlSleeve(W) {
  const U = W.__mdlArm = W.__mdlArm || {err: null}; U.sleeve = 0; U.sleeveOn = 0; U.minCam = 9; U.sleeveDraws = 0;
  const ERR = (w, e) => { if (!U.err) U.err = 'sleeve ' + w + ' ' + String(e && e.stack || e).slice(0, 240); };
  const KINDS = {pick: 1, p760: 1, p761: 1, sword: 1, axe: 1, shovel: 1, hoe: 1};
  let sl = null, mat = null, glove = null, tick = 0, tries = 0; const tv = {v: null};
  function boneByName(sk, nm) { for (let i = 0; i < sk.bones.length; i++) if (sk.bones[i].name.replace(/\./g, '') === nm) return i; return -1; }
  function build(T, g) {
    const sk = g.skeleton, fi = boneByName(sk, 'forearmR'), hi = boneByName(sk, 'handR'); if (fi < 0 || hi < 0) return null;
    const fb = sk.bones[fi], hb = sk.bones[hi]; const axis = hb.position.clone(); const Lh = axis.length(); if (!(Lh > 0.05 && Lh < 0.6)) return null; axis.multiplyScalar(1 / Lh);
    const ud = g.userData.mdlHandMesh, geo = ud && ud.orig || g.geometry, P = geo.attributes.position, M = geo.attributes.aFpHand1285;
    const toF = new T.Matrix4().multiplyMatrices(sk.boneInverses[fi], g.bindMatrix), v = new T.Vector3(), perp = new T.Vector3();
    // radius bins along the forearm axis (t from 0 = elbow joint to Lh = wrist)
    const NB = 8, rB = new Float32Array(NB), cnt = new Float32Array(NB), cx = new T.Vector3(); let cn = 0;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(toF); const t = v.dot(axis); if (t < 0 || t > Lh - 0.03) continue;
      if (M && M.getX(i) > -0.03) continue;
      perp.copy(v).addScaledVector(axis, -t); const b = Math.min(NB - 1, Math.floor(t / Lh * NB)); const r = perp.length(); if (r > 0.08) continue;
      if (r > rB[b]) rB[b] = r; cnt[b]++; cx.add(perp); cn++; }
    if (cn < 20) return null; cx.multiplyScalar(1 / cn);
    let last = 0; for (let b = NB - 1; b >= 0; b--) if (rB[b] > 0) { last = rB[b]; break; }
    for (let b = 0; b < NB; b++) if (!rB[b]) rB[b] = last;
    // profile: from 0.14 past the elbow up to 0.10 below the wrist (covers 1285's -0.12 / -0.14 cuff cut)
    const t0 = -0.14, t1 = Lh - 0.10, pts = [];
    for (let k = 0; k <= 14; k++) { const t = t0 + (t1 - t0) * k / 14; const b = Math.max(0, Math.min(NB - 1, Math.floor(t / Lh * NB)));
      pts.push(new T.Vector2(rB[b] * 1.07 + 0.003, t)); }
    const lg = new T.LatheGeometry(pts, 24);
    { const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis), m = new T.Matrix4();
      m.makeRotationFromQuaternion(q); m.setPosition(cx); lg.applyMatrix(m); }
    lg.computeVertexNormals(); lg.computeBoundingSphere(); lg.name = 'MdlSleeve_geo';
    U.sleeveGeo = {Lh: +Lh.toFixed(3), rWrist: +rB[NB - 1].toFixed(4), rElbow: +rB[0].toFixed(4), verts: lg.attributes.position.count};
    const m = new T.Mesh(lg, mat); m.name = 'MdlSleeve'; m.userData.mdlSleeve = 1; m.userData.armSwitchKeep = 1; m.frustumCulled = false; m.castShadow = false;
    m.onBeforeRender = gate; fb.add(m); return m;
  }
  function kind() {
    const H = W.__handsFp1285; let k = H && H.kind;
    try {
      const id = (typeof selId !== 'undefined') ? selId : null;
      if (typeof IT !== 'undefined' && id != null) {
        if (id === IT.CLAYMORE) k = 'sword';
        if (id === IT.IPICK || id === IT.WPICK || id === IT.DPICK || id === IT.PCPICK) k = 'pick';
      }
    } catch (_) {}
    return k;
  }
  function allowed() { return W.__noMdlArm !== true && !!KINDS[kind()] && !!glove && glove.visible !== false; }
  // hide by parking far below the world (never collapse at the origin, which can sit next to the player)
  const FAR = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,-1000,0,1];
  function gate() { if (!allowed()) { const e = this.matrixWorld.elements; for (let i = 0; i < 16; i++) e[i] = FAR[i]; } else U.sleeveDraws++; }
  // min distance to the current camera, from the FOREARM BONE's world matrix (so a parked/hidden sleeve still measures in-pose)
  function minDist() {
    const cam = (typeof camera !== 'undefined' && camera) || W.camera;
    if (!sl) return {err: 'no sl', sleeve: U.sleeve};
    if (!cam) return {err: 'no cam'};
    if (!sl.parent) return {err: 'no parent'};
    const T = W.THREE, P = sl.geometry.attributes.position, v = tv.v;
    if (!tv.mv) tv.mv = new T.Matrix4();
    sl.parent.updateWorldMatrix(true, false); cam.updateMatrixWorld();
    tv.mv.multiplyMatrices(cam.matrixWorldInverse, sl.parent.matrixWorld);
    let dMin = 1e9, zMin = 1e9, n = P.count;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(tv.mv); const d = Math.hypot(v.x, v.y, v.z); if (d < dMin) dMin = d; const z = -v.z; if (z < zMin) zMin = z; }
    U.minCam = dMin; U.minDepth = zMin;
    return {minCam: +dMin.toFixed(4), minDepth: +zMin.toFixed(4), verts: n, kind: (W.__handsFp1285 && __handsFp1285.kind) || null, on: allowed() ? 1 : 0};
  }
  U.minDist = minDist;
  function sync() {
    try {
      const T = W.THREE, R = W.__fpa && typeof W.__fpa.rig === 'function' ? W.__fpa.rig() : null; if (!T || !R) return;
      if (!tv.v) tv.v = new T.Vector3();
      if (!sl && tries < 40 && (tick++ % 2 === 0)) {
        let lin = null; R.traverse(o => { if (!o.isSkinnedMesh || !o.userData || !o.userData.fpTpHand1285 || /_L_/.test(o.name)) return;
          const n = (o.material && o.material.name) || ''; if (/Skin/.test(n)) glove = o; else if (/Linen/.test(n)) lin = o; });
        if (glove && lin && glove.skeleton) {
          const lm = lin.material; mat = new T.MeshStandardMaterial({color: lm.color ? lm.color.clone() : 0xeee6d6, map: lm.map || null, roughness: 0.92, metalness: 0});
          mat.name = 'MdlSleeve_linen'; tries++; sl = build(T, glove); U.sleeve = sl ? 1 : 0; U.sleeveTries = tries;
        }
      }
      if (sl) { sl.visible = allowed(); U.sleeveOn = sl.visible ? 1 : 0; }
    } catch (e) { ERR('sync', e); }
  }
  try { setInterval(sync, 250); } catch (e) { ERR('install', e); }
})(typeof window !== 'undefined' ? window : this);
