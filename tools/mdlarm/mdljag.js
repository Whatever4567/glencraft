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
