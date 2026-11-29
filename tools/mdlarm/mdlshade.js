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
