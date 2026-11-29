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
