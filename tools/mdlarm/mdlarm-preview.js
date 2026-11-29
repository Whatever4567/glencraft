/* GLX-MDLARM (Modelz, local preview): a shaped first-person forearm instead of the plain straight tube.
   GLX-FIX1279's Forearm1279 (the forearm drawn with guns, tools and other held items) is an open 18-sided cone
   (r 0.031 -> 0.04, 0.42 long, 6 rings), so it reads as a stiff pipe. This swaps ONLY its geometry for one shared,
   smooth, tapered forearm built once at load: same top at y = 0, same 0.42 length down -y (so 1347/1360's scale.y
   shortening still works), same wrist radius where it meets the glove cuff, a gentle muscle swell and a narrower
   elbow, 28 sides, 16 rings, smooth normals. Same object, name, parent, position, material (still follows the cuff /
   vambrace re-skins), visibility rules and render order. No pose, bone, seat, grip, reload, texture or jitter code.
   Off: window.__noMdlArm = true (original cone restored live). No per-frame work (500 ms flag check). */
(function mdlArm(W) {
  const U = W.__mdlArm = {err: null, on: 0, arms: 0, swaps: 0, verts: [0, 0]};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 240); };
  const LEN = 0.42; let geo = null; const arms = [];
  // profile: [depth below the wrist (m), radius (m)]; wrist 0.031 = the old cone's top, so the cuff joint is unchanged
  const PROF = [[0, 0.031], [0.02, 0.0312], [0.05, 0.0325], [0.09, 0.0352], [0.13, 0.0385], [0.17, 0.0408], [0.21, 0.0418],
    [0.25, 0.0415], [0.29, 0.0403], [0.33, 0.0388], [0.36, 0.0378], [0.385, 0.0374], [0.40, 0.0376], [0.41, 0.0380], [0.418, 0.0383], [LEN, 0.0384]];
  function build() {
    const T = W.THREE; if (!T || !T.LatheGeometry) return null;
    const pts = []; for (let i = PROF.length - 1; i >= 0; i--) pts.push(new T.Vector2(PROF[i][1], -PROF[i][0]));   // bottom -> top
    const g = new T.LatheGeometry(pts, 28);
    g.computeVertexNormals();
    // weld the lathe seam normals (first and last column share positions)
    const P = g.attributes.position, N = g.attributes.normal, rows = pts.length, cols = 29;
    for (let r = 0; r < rows; r++) { const a = r, b = 28 * rows + r; // LatheGeometry orders columns by segment, rows by point
      if (b >= P.count) break; const x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1;
      N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l); }
    // keep the cone's UV orientation (u around, v along: 1 at the wrist, 0 at the elbow), like CylinderGeometry
    const UV = g.attributes.uv; for (let i = 0; i < UV.count; i++) UV.setY(i, 1 - (-P.getY(i) / LEN));
    g.name = 'Forearm1279_mdlarm'; g.userData = {mdlArm: 1}; g.computeBoundingBox(); g.computeBoundingSphere();
    U.verts = [133, P.count]; return g;
  }
  function scan() {
    const R = W.__fpa && typeof W.__fpa.rig === 'function' ? W.__fpa.rig() : null; if (!R) return;
    R.traverse(o => { if (!o.isMesh || !o.userData || !o.userData.fpForearm1279 || o.userData.mdlArm) return;
      const g = o.geometry; if (!g || g.type !== 'CylinderGeometry' && !(g.parameters && g.parameters.height)) return;
      if (!geo) geo = build(); if (!geo) return;
      o.userData.mdlArm = {orig: g}; arms.push(o); U.arms = arms.length; });
  }
  function sync() {
    try {
      const off = W.__noMdlArm === true;
      if (!off && (arms.length < 2 || (U.tick = (U.tick || 0) + 1) % 4 === 0)) scan();
      for (let i = 0; i < arms.length; i++) { const o = arms[i], g = off ? o.userData.mdlArm.orig : geo; if (g && o.geometry !== g) { o.geometry = g; U.swaps++; } }
      U.on = !off && arms.length ? 1 : 0;
    } catch (e) { ERR('sync', e); }
  }
  try { setInterval(sync, 500); } catch (e) { ERR('install', e); }
})(typeof window !== 'undefined' ? window : this);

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

/* GLX-MDLSHADE (Modelz, local preview): first-person finger shade match. In gun and tool poses we mostly see the
   fingers' undersides at grazing angles, where the v1.2.191 skin picks up a pale, bluish-grey sheen (Fresnel specular
   plus the cool sky part of the ambient light), so the gun hand reads paler and greyer than the empty hand.
   Material only, on the existing GLX-MDLHAND skin material (same shared material, one extra uniform, one recompile at
   load): at grazing view angles it trims the specular and warms the ambient/diffuse back toward the hand's own tan,
   a little more on palm-side skin. Front-facing skin (the empty hand's back) is left almost unchanged.
   Off: window.__noMdlShade = true (uniform only, no recompile). No per-frame work beyond a 250 ms uniform sync. */
(function mdlShade(W) {
  const U = W.__mdlShade = {err: null, on: 0, mats: 0, hooked: 0, k: [1, 0.80, 0.90, 0.0]};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 240); };
  const uni = {uMdlShade: {value: null}}; const done = new WeakSet();
  const GLSL = `
  {
    vec4 shK = uMdlShade;
    if (shK.x > 0.001) {
      vec3 vdS = normalize(vViewPosition);
      float ndvS = clamp(dot(normal, vdS), 0.0, 1.0);
      float graz = 1.0 - smoothstep(0.08, 0.78, ndvS);
      float palmS = smoothstep(0.05, 0.40, -vHand1285.z);
      float sp = 1.0 - shK.x * shK.y * clamp(graz + 0.25, 0.0, 1.0);
      reflectedLight.directSpecular *= sp;
      reflectedLight.indirectSpecular *= sp;
      float tw = shK.x * shK.z * clamp(graz * 0.85 + palmS * 0.55, 0.0, 1.0);
      reflectedLight.indirectDiffuse *= mix(vec3(1.0), vec3(1.22, 0.90, 0.68), tw);
      reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(1.12, 0.94, 0.78), tw);
      // pull a little of the washed-out sky brightness back toward the tan
      float lift = tw * 0.18;
      reflectedLight.indirectDiffuse *= (1.0 - lift);
      reflectedLight.directDiffuse *= (1.0 - lift * 0.5);
    }
  }
`;
  function hook(m) {
    if (done.has(m)) return; done.add(m);
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) {
      if (typeof prev === 'function') prev.call(this, sh, r);
      try {
        if (sh.fragmentShader.indexOf('vMdlP') < 0 || sh.fragmentShader.indexOf('uMdlShade') >= 0) return;
        const ai = sh.fragmentShader.indexOf('#include <aomap_fragment>'); if (ai < 0) return;
        sh.uniforms.uMdlShade = uni.uMdlShade;
        let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uMdlShade;');
        const a2 = f.indexOf('#include <aomap_fragment>'); f = f.slice(0, a2) + GLSL + f.slice(a2);
        sh.fragmentShader = f; U.hooked++;
      } catch (e) { ERR('obc', e); }
    };
    if (prev) for (const k of Object.keys(prev)) m.onBeforeCompile[k] = prev[k];
    m.customProgramCacheKey = function () { return (typeof prevKey === 'function' ? prevKey.call(this) : '') + '|mdlshade2'; };
    m.needsUpdate = true; U.mats++;
  }
  function sync() {
    try {
      const T = W.THREE; if (!T) return;
      if (!uni.uMdlShade.value) uni.uMdlShade.value = new T.Vector4();
      const off = W.__noMdlShade === true, k = U.k;
      uni.uMdlShade.value.set(off ? 0 : k[0], k[1], k[2], k[3]); U.on = off ? 0 : 1;
      if ((U.tick = (U.tick || 0) + 1) % 8 !== 1 && U.mats >= 1) return;
      const R = W.__fpa && typeof W.__fpa.rig === 'function' ? W.__fpa.rig() : null; if (!R) return;
      R.traverse(o => { if (!o.isSkinnedMesh || !o.userData || !o.userData.fpTpHand1285) return;
        const m = o.material; if (m && /_mdlhand$/.test(m.name || '') && m.onBeforeCompile && m.onBeforeCompile.__mdlHand) hook(m); });
    } catch (e) { ERR('sync', e); }
  }
  try { setInterval(sync, 250); } catch (e) { ERR('install', e); }
})(typeof window !== 'undefined' ? window : this);

/* GLX-MDLJAG (Modelz, local preview): kills the jagged pixel stairs across the back of the first-person pistol
   (and any other grazing view of the glove). Cause: the v1.2.191 skin's screen-space derivative bump
   (dFdx/dFdy of a height field) goes unstable when the surface is nearly edge-on to the camera, which is exactly
   the pistol's "back of the hand" view. The stairs were already there before the 1.2.194 subdivision, and they
   are not a shadow map (renderer.shadowMap.enabled is false). Material only: one uniform, one recompile at load
   of the existing GLX-MDLHAND skin. The bump height is faded out as n·v drops, so front-facing skin (empty hand)
   is left alone. Off: window.__noMdlJag = true (uniform only). No per-frame work beyond a 250 ms uniform sync. */
(function mdlJag(W) {
  const U = W.__mdlJag = {err: null, on: 0, mats: 0, hooked: 0};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && e.stack || e).slice(0, 240); };
  const uni = {uMdlJag: {value: 1}}; const done = new WeakSet();
  const NEEDLE = 'H += mdlDrop * 0.0009;';
  const REPL = 'H += mdlDrop * 0.0009; H *= mix(1.0, smoothstep(0.06, 0.24, clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0)), uMdlJag);';
  function hook(m) {
    if (done.has(m)) return; done.add(m);
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
    m.onBeforeCompile = function (sh, r) {
      if (typeof prev === 'function') prev.call(this, sh, r);
      try {
        if (sh.fragmentShader.indexOf(NEEDLE) < 0 || sh.fragmentShader.indexOf('uMdlJag') >= 0) return;
        sh.uniforms.uMdlJag = uni.uMdlJag;
        let f = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMdlJag;');
        f = f.replace(NEEDLE, REPL);
        sh.fragmentShader = f; U.hooked++;
      } catch (e) { ERR('obc', e); }
    };
    if (prev) for (const k of Object.keys(prev)) m.onBeforeCompile[k] = prev[k];
    m.customProgramCacheKey = function () { return (typeof prevKey === 'function' ? prevKey.call(this) : '') + '|mdljag1'; };
    m.needsUpdate = true; U.mats++;
  }
  function sync() {
    try {
      uni.uMdlJag.value = W.__noMdlJag === true ? 0 : 1; U.on = uni.uMdlJag.value;
      if ((U.tick = (U.tick || 0) + 1) % 8 !== 1 && U.mats >= 1) return;
      const R = W.__fpa && typeof W.__fpa.rig === 'function' ? W.__fpa.rig() : null; if (!R) return;
      R.traverse(o => { if (!o.isSkinnedMesh || !o.userData || !o.userData.fpTpHand1285) return;
        const m = o.material; if (m && /_mdlhand$/.test(m.name || '') && m.onBeforeCompile && m.onBeforeCompile.__mdlHand) hook(m); });
    } catch (e) { ERR('sync', e); }
  }
  try { setInterval(sync, 250); } catch (e) { ERR('install', e); }
})(typeof window !== 'undefined' ? window : this);
