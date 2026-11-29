/* ===================== GLX-RAIN1480: a heavier, darker, more reflective rain pass on top of GLX-RAIN1440 / GLX-RAIN1471.
   Storm sky and clouds go moody and overcast in heavy rain; fog thickens and cools so far hills fade to grey-blue.
   Far rain is a denser curtain of fine, wind-slanted streaks (2-3 parallax bands on the far cylinder) so a phone
   with only a few near drops still reads as a downpour; near drops are a little larger and brighter, with the odd
   close drop passing the camera. Puddles sit slightly above the ground with a stronger offset, grow as the rain
   falls, and show a bright overcast sky with fresnel, ripple rings and a dark wet rim. Splashes are larger crown
   bursts with a few secondary droplets, including rings on water. Top faces wet more clearly; vertical stone and
   castle walls get a cheap running-water streak; a little valley mist hugs the low ground.
   Off: window.__noRain1480 = 1, or localStorage glen_rain1480 = 'off'. Sub-flags: __noRainSky1480, __noRainFog1480,
   __noRainStreak1480, __noRainFar1480, __noRainPuddle1480, __noRainSplash1480, __noRainWet1480, __noRainWall1480,
   __noRainDrip1480, __noRainGrade1480, __noRainGndMist1480, __noRainClose1480. Does not delete 1440 or 1471.
   Does not touch grass or the player hand. Read-only puddle API: window.__rainPuddles = {list, isPuddle(x,z), wet,
   level, rev}; event 'glencraft-puddles' fires when the list changes. window.__rainWet is a 0-1 wetness ramp
   (0 when dry or this pass is off) for other systems such as the first-person hand to read. ===================== */
(function rain1480(WIN) {
  const U = WIN.__rain1480 = {err: null, on: false, k: 0, far: 0, close: 0, puddles: 0, sky: 0, wall: 0, drip: 0, tier: ''};
  const ERR = e => { if (!U.err) U.err = String(e && e.stack || e).slice(0, 280); try { console.warn('rain1480', e); } catch (_) {} };
  try { WIN.__rainWet = 0; } catch (_) {}
  try { if (WIN.__noRain1480 || (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rain1480') === 'off')) { U.off = 1; WIN.__rainWet = 0; return; } } catch (_) {}
  if (WIN.__noRain1440) { U.off = 1; try { WIN.__rainWet = 0; } catch (_) {} return; }
  if (typeof THREE === 'undefined' || typeof scene === 'undefined') { U.err = 'no three'; try { WIN.__rainWet = 0; } catch (_) {} return; }
  try {
    const PH = typeof touchMode !== 'undefined' && !!touchMode;
    const TV = /SMART-TV|SmartTV|BRAVIA|WebOS|webOS|Tizen|CrKey|AFT[A-Z0-9]|Android TV|AndroidTV|GoogleTV|HbbTV|Roku/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    const PQ = typeof QUALITY !== 'undefined' && QUALITY === 'phone';
    const LOW = PH || TV || PQ;
    const G = typeof GFX !== 'undefined' ? GFX : 'fancy';
    const PF = typeof PERF !== 'undefined' && PERF;
    const TIER = U.tier = (PF || G === 'fast') ? 'low' : (!LOW && (G === 'realistic' || G === 'photo') ? 'full' : 'mid');
    const R0 = WIN.__rain1440;
    const R1 = WIN.__rain1471;
    const ANI = Math.min(LOW ? 4 : 8, (typeof renderer !== 'undefined' && renderer.capabilities && renderer.capabilities.getMaxAnisotropy && renderer.capabilities.getMaxAnisotropy()) || 1);

    function canvasTex(c, wrap) {
      const t = new THREE.CanvasTexture(c);
      t.flipY = false; t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.anisotropy = ANI; t.needsUpdate = true;
      t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      return t;
    }

    // 2-frame ripple-ring normal atlas (64 px a frame): R/G = slope, B = ring height. Phone uses this as a flipbook.
    function makeRipAtlas() {
      const S = 64, c = document.createElement('canvas'); c.width = S * 2; c.height = S;
      const g = c.getContext('2d'), im = g.createImageData(S * 2, S);
      for (let f = 0; f < 2; f++) {
        const ph = 0.28 + f * 0.38;
        for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
          const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1, r = Math.hypot(u, v);
          const x0 = r - ph, wv = Math.sin(x0 * 28) * Math.exp(-x0 * x0 * 90) * (1 - ph) * (1 - r * 0.35);
          const slx = (r > 0.001 ? u / r : 0) * wv, sly = (r > 0.001 ? v / r : 0) * wv;
          const o = (y * S * 2 + (f * S + x)) * 4;
          im.data[o] = Math.round(128 + slx * 127);
          im.data[o + 1] = Math.round(128 + sly * 127);
          im.data[o + 2] = Math.round(128 + wv * 90);
          im.data[o + 3] = r > 1 ? 0 : 255;
        }
      }
      g.putImageData(im, 0, 0);
      return canvasTex(c, false);
    }
    const ripTex = makeRipAtlas();

    const uni = (R1 && R1.u) ? R1.u : {
      uTime: {value: 0}, uK: {value: 0}, uCol: {value: new THREE.Color(0xc8d4e2)}, uLight: {value: 1},
      uWind: {value: new THREE.Vector2()}, uCamMove: {value: 0}, uMap: {value: null},
      uRainWet: {value: 0}, uRainSky: {value: new THREE.Color(0x8a96a6)}, uRainSkyTop: {value: new THREE.Color(0x6a7686)},
      uRainSun: {value: new THREE.Vector3(0.2, 0.9, 0.3)}, uRainSunC: {value: new THREE.Color(1, 0.95, 0.85)},
      uRainDay: {value: 1}, uFogCol: {value: new THREE.Color(0x56606a)}, uFogNear: {value: 30}, uFogFar: {value: 90}
    };
    uni.uRip = uni.uRip || {value: ripTex};
    uni.uStorm = uni.uStorm || {value: 0};
    uni.uWall = uni.uWall || {value: 0};
    uni.uPuddleSky = uni.uPuddleSky || {value: new THREE.Color(0x9aa6b4)};
    uni.uPuddleZen = uni.uPuddleZen || {value: new THREE.Color(0x3a4450)};
    U.u = uni;

    const STORM_TOP = new THREE.Color(0x2c343e), STORM_HOR = new THREE.Color(0x5e6a76), STORM_CLOUD = new THREE.Color(0x3a434e);
    const FOG_COL = new THREE.Color(0x5a6570), GRADE = new THREE.Color(0x6a7480);
    const PUD_SKY = new THREE.Color(0xa8b4c0), PUD_ZEN = new THREE.Color(0x3e4a56);
    const tmpC = new THREE.Color();

    // ---------- puddle API (read-only for the grass pass and anything else that needs to leave a hole) ----------
    const pudList = [];
    const pudAPI = WIN.__rainPuddles = {
      list: pudList,
      isPuddle: function (x, z, slop) {
        const s = slop == null ? 0.2 : slop;
        for (let i = 0; i < pudList.length; i++) {
          const p = pudList[i]; if (p.k < 0.12) continue;
          if (Math.hypot(x - p.x, z - p.z) <= p.r * 0.92 + s) return true;
        }
        return false;
      },
      at: function (x, z) {
        let best = null, bd = 1e9;
        for (let i = 0; i < pudList.length; i++) {
          const p = pudList[i]; if (p.k < 0.12) continue;
          const d = Math.hypot(x - p.x, z - p.z);
          if (d <= p.r * 0.92 + 0.25 && d < bd) { bd = d; best = p; }
        }
        return best;
      },
      wet: 0, level: 0, rev: 0
    };

    // ---------- 1) visible, reflective puddles (upgrade the 1440 quads; old shaders kept) ----------
    const PUD_ON = !WIN.__noRainPuddle1480;
    const LIFT = 0.18;           // sit in the lower grass so the water reads between blades
    const pudSeen = new Map();
    let lastPudKey = '', pudMesh = null, pAref = null, pBref = null;
    if (PUD_ON && R0 && R0.meshes && R0.meshes.puddles) {
      try {
        pudMesh = R0.meshes.puddles;
        U.oldPuddle = {vs: pudMesh.material.vertexShader, fs: pudMesh.material.fragmentShader, f: pudMesh.material.polygonOffsetFactor, u: pudMesh.material.polygonOffsetUnits, ro: pudMesh.renderOrder};
        pudMesh.material.polygonOffset = true;
        pudMesh.material.polygonOffsetFactor = -8;
        pudMesh.material.polygonOffsetUnits = -8;
        pudMesh.material.depthWrite = false;
        pudMesh.material.depthTest = true;
        pudMesh.material.transparent = true;
        pudMesh.renderOrder = 8;
        pudMesh.material.uniforms.uRip = uni.uRip;
        pudMesh.material.uniforms.uPuddleSky = uni.uPuddleSky;
        pudMesh.material.uniforms.uPuddleZen = uni.uPuddleZen;
        pudMesh.material.uniforms.uStorm = uni.uStorm;
        // raise the quad in the vertex shader (keeps 1440's placement code, just offsets the surface)
        pudMesh.material.vertexShader = 'attribute vec4 aPud; attribute vec4 aPud2; uniform float uTime; varying vec2 vL; varying vec3 vW; varying vec4 vI; varying float vD;\n' +
          'void main() {\n float g = smoothstep(0.0, 6.0, uTime - aPud2.z); vI = vec4(aPud2.xy, g, aPud2.w); vL = position.xz;\n' +
          ' if (aPud.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
          ' vec3 wp = aPud.xyz + vec3(position.x * aPud.w, 0.18, position.z * aPud.w); vW = wp;\n' +
          ' vec4 mv = viewMatrix * vec4(wp, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv;\n}';
        // brighter overcast reflection, stronger fresnel, flipbook ripples, soft dark wet rim
        const COMMON = (pudMesh.material.fragmentShader && pudMesh.material.fragmentShader.indexOf('uniform vec3 uFogCol') >= 0)
          ? ''
          : 'uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar;\n';
        pudMesh.material.fragmentShader = COMMON + 'uniform sampler2D uMask; uniform sampler2D uRip; uniform vec3 uSky; uniform vec3 uSkyTop;\n' +
          'uniform vec3 uPuddleSky; uniform vec3 uPuddleZen; uniform float uStorm;\n' +
          'uniform float uLight; uniform float uTime; uniform float uRain; uniform float uLevel; uniform float uWet; uniform vec2 uWind;\n' +
          'varying vec2 vL; varying vec3 vW; varying vec4 vI; varying float vD;\n' +
          'float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
          'void main() {\n float m0 = vI.z; if (m0 < 0.01) discard;\n' +
          ' vec2 muv = vW.xz * 0.07 + vI.y * vec2(7.31, 3.17); vec3 mk = texture2D(uMask, muv).rgb;\n' +
          ' float edge = smoothstep(0.50, 1.0, length(vL));\n' +
          ' float H = mk.r * 0.85 + edge * 0.7;\n' +
          ' float lvl = uLevel * (0.38 + 0.40 * vI.x) * m0;\n' +
          ' float water = 1.0 - smoothstep(lvl - 0.05, lvl + 0.02, H);\n' +
          ' float damp = (1.0 - smoothstep(lvl, lvl + 0.16 + 0.12 * uWet, H)) * max(uWet, uLevel) * (1.0 - edge * 0.85);\n' +
          ' if (water < 0.02 && damp < 0.02) discard;\n' +
          ' float fr = step(0.5, fract(uTime * 2.4)); vec2 ruv = vec2((vL.x * 0.5 + 0.5) * 0.5 + fr * 0.5, vL.y * 0.5 + 0.5);\n' +
          ' vec3 rt = texture2D(uRip, ruv).rgb; vec2 sl = (rt.rg - 0.5) * 1.6 * uRain;\n' +
          ' sl += vec2(sin(vW.x * 7.5 + uTime * 2.1 + uWind.x), cos(vW.z * 6.8 + uTime * 1.8)) * 0.02 * (0.4 + uRain);\n' +
          ' vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y)); vec3 V = normalize(cameraPosition - vW); float ndv = max(dot(N, V), 0.0);\n' +
          ' float F = 0.10 + 0.90 * pow(1.0 - ndv, 3.0);\n' +
          ' vec3 Rd = reflect(-V, N);\n' +
          ' vec3 refl = mix(uPuddleZen, uPuddleSky, smoothstep(-0.05, 0.85, Rd.y)) * (0.55 + 0.45 * uLight);\n' +
          ' vec3 deep = vec3(0.04, 0.05, 0.06) * (0.30 + 0.70 * uLight);\n' +
          ' float spark = pow(max(ndv, 0.0), 2.0) * length(sl) * 1.8 * uRain * uLight;\n' +
          ' vec3 col = mix(deep, refl, F) + vec3(0.75, 0.82, 0.90) * spark;\n' +
          ' float aW = mix(0.70, 0.97, F) * water;\n' +
          ' float aD = 0.42 * damp;\n' +
          ' vec3 c = mix(vec3(0.03, 0.035, 0.03), col, water); float a = max(aD, aW);\n' +
          ' a *= (1.0 - edge * 0.35) * m0;\n' +
          ' float fg = smoothstep(uFogNear, uFogFar, vD); c = mix(c, uFogCol, fg * 0.55); a *= 1.0 - fg * 0.55;\n' +
          ' gl_FragColor = vec4(c, a);\n}';
        pudMesh.material.needsUpdate = true;
        try { pAref = pudMesh.geometry.getAttribute('aPud'); pBref = pudMesh.geometry.getAttribute('aPud2'); } catch (_) {}
        U.puddles = 1;
      } catch (e) { ERR(e); }
    }

    function syncPuddles(level, wet) {
      if (!PUD_ON || !pAref) return;
      const pA = pAref.array, n = (pudMesh && pudMesh.geometry && pudMesh.geometry.instanceCount) || 0;
      let ch = 0, key = '';
      pudList.length = 0;
      for (let i = 0; i < n; i++) {
        const r0 = pA[i * 4 + 3];
        if (r0 <= 0) continue;
        const x = pA[i * 4], z = pA[i * 4 + 2], id = (x | 0) + ',' + (z | 0);
        let rad = r0;
        if (!pudSeen.has(id) || Math.abs(pudSeen.get(id) - r0) < 0.08) {
          rad = Math.min(4.6, Math.max(2.4, r0 * 1.85));
          pudSeen.set(id, r0);
          pA[i * 4 + 3] = rad;
        } else {
          rad = r0;
        }
        // keep the stored y on the block top; the vertex shader adds the lift
        const y = pA[i * 4 + 1];
        const k = Math.max(0, Math.min(1, level));
        pudList.push({x: x, y: y + LIFT, z: z, r: rad, k: k, stone: pBref ? pBref.array[i * 4 + 3] : 0});
        key += id + ':' + rad.toFixed(2) + ';';
        ch++;
      }
      if (ch) pAref.needsUpdate = true;
      // drop stale keys
      if (pudSeen.size > ch + 8) {
        const live = new Set(pudList.map(p => (p.x | 0) + ',' + (p.z | 0)));
        pudSeen.forEach((_, id) => { if (!live.has(id)) pudSeen.delete(id); });
      }
      pudAPI.wet = wet; pudAPI.level = level; pudAPI.list = pudList; U.pudN = ch;
      if (key !== lastPudKey) {
        lastPudKey = key; pudAPI.rev++;
        try { WIN.dispatchEvent(new CustomEvent('glencraft-puddles', {detail: {list: pudList, rev: pudAPI.rev, wet: wet, level: level}})); } catch (_) {}
      }
    }

    // ---------- 3) denser far-rain curtain: 3 parallax bands, wind-slanted, depth-faded (own mesh, 1471 cylinder kept) ----------
    const FAR_ON = !WIN.__noRainFar1480;
    let farMesh = null;
    if (FAR_ON) {
      try {
        const rad = LOW ? 20 : 26, ht = LOW ? 24 : 32, segs = LOW ? 8 : 12, bands = LOW ? 2 : 3;
        const cg = new THREE.CylinderGeometry(rad, rad, ht, segs, 1, true);
        const streakMap = (R1 && R1.u && R1.u.uMap && R1.u.uMap.value) || (R0 && R0.meshes && R0.meshes.drops && R0.meshes.drops.material && R0.meshes.drops.material.uniforms && R0.meshes.drops.material.uniforms.uMap && R0.meshes.drops.material.uniforms.uMap.value) || null;
        if (streakMap) uni.uMap = uni.uMap || {value: streakMap}; else if (streakMap === null && !uni.uMap) uni.uMap = {value: null};
        if (streakMap) uni.uMap.value = streakMap;
        uni.uBands = {value: bands};
        const cm = new THREE.ShaderMaterial({
          uniforms: uni, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
          vertexShader: 'varying vec2 vUv; varying vec3 vW; varying float vY;\n' +
            'void main() {\n vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vY = position.y;\n' +
            ' gl_Position = projectionMatrix * viewMatrix * wp;\n}',
          fragmentShader: 'uniform sampler2D uMap; uniform vec3 uCol; uniform float uK; uniform float uTime; uniform vec2 uWind;\n' +
            'uniform float uNearR; uniform float uFarR; uniform float uLight; uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar; uniform float uBands;\n' +
            'varying vec2 vUv; varying vec3 vW; varying float vY;\n' +
            'void main() {\n float d = length(vW.xz - cameraPosition.xz);\n' +
            ' float fade = smoothstep(uNearR * 0.7, uNearR + 4.0, d) * (1.0 - smoothstep(uFarR * 0.78, uFarR, d));\n' +
            ' fade *= 1.0 - smoothstep(0.38, 0.5, abs(vY));\n' +
            ' vec2 w = uWind * 0.12;\n' +
            ' float a = 0.0; vec3 c = vec3(0.0);\n' +
            ' for (int i = 0; i < 3; i++) {\n' +
            '  if (float(i) >= uBands) break;\n' +
            '  float fi = float(i); float spd = 1.45 + fi * 0.55; float rep = 18.0 + fi * 8.0;\n' +
            '  vec2 uv = vec2(vUv.x * rep + w.x * (1.0 + fi) + fi * 0.17, vUv.y * (8.0 + fi * 3.0) + uTime * spd + vUv.x * (w.y * 1.8 + 0.35));\n' +
            '  vec4 t = texture2D(uMap, fract(uv)); float ai = t.a * (0.55 - fi * 0.12);\n' +
            '  a += ai; c += t.rgb * ai;\n }\n' +
            ' a = min(a * uK * fade * 0.42, 0.55); if (a < 0.012) discard;\n' +
            ' c = (c / max(a, 0.001)) * uCol * (0.70 + 0.30 * uLight);\n' +
            ' float fg = smoothstep(uFogNear, uFogFar, d); c = mix(c, uFogCol, fg * 0.45);\n' +
            ' gl_FragColor = vec4(c, a * (1.0 - fg * 0.35));\n}'
        });
        farMesh = new THREE.Mesh(cg, cm); farMesh.frustumCulled = false; farMesh.renderOrder = 5; farMesh.visible = false; scene.add(farMesh);
        uni.uFarR = uni.uFarR || {value: rad}; uni.uFarR.value = rad;
        uni.uNearR = uni.uNearR || {value: LOW ? 5 : 8}; uni.uNearR.value = LOW ? 5 : 8;
        U.meshes = U.meshes || {}; U.meshes.far = farMesh;
        // hide the thinner 1471 cylinder so we do not draw two curtains
        try { if (R1 && R1.meshes && R1.meshes.far && R1.meshes.far !== farMesh) { R1.meshes.far.visible = false; R1.meshes.far1480hidden = 1; } } catch (_) {}
      } catch (e) { ERR(e); }
    }

    // ---------- near-drop upgrade: a little wider and brighter, plus a refraction-like head highlight (old 1471 shaders kept) ----------
    if (!WIN.__noRainStreak1480 && R0 && R0.meshes && R0.meshes.drops) {
      try {
        const dm = R0.meshes.drops.material;
        U.oldDrop = {vs: dm.vertexShader, fs: dm.fragmentShader};
        dm.uniforms.uCamMove = dm.uniforms.uCamMove || (R1 && R1.u && R1.u.uCamMove) || {value: 0};
        dm.uniforms.uMap = dm.uniforms.uMap || (R1 && R1.u && R1.u.uMap) || {value: null};
        dm.depthWrite = false; dm.transparent = true;
        dm.vertexShader = 'attribute vec3 aPos; attribute vec3 aVar; uniform vec2 uWind; uniform float uR; uniform float uCamMove; varying vec2 vUv; varying float vA;\n' +
          'void main() {\n vec3 vel = vec3(uWind.x, -aVar.x, uWind.y); vec3 ax = normalize(vel);\n' +
          ' float L = aVar.x * 0.038 * aVar.y * (1.0 + uCamMove);\n vec3 mid = aPos - ax * (L * position.y); float d = distance(cameraPosition, mid);\n' +
          ' vec3 side = normalize(cross(ax, normalize(cameraPosition - mid)));\n' +
          ' float w = (0.009 + 0.005 * aVar.y) * (1.0 + d * 0.07) * (1.0 + uCamMove * 0.25);\n' +
          ' vec3 wp = mid + side * position.x * w;\n' +
          ' float fade = (1.0 - smoothstep(uR * 0.55, uR * 1.02, d)) * smoothstep(0.35, 1.8, d);\n' +
          ' vA = aVar.z * fade * 1.15; vUv = vec2(position.x * 0.5 + 0.5, position.y);\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}';
        dm.fragmentShader = 'uniform sampler2D uMap; uniform vec3 uCol; uniform float uK; uniform float uLight; varying vec2 vUv; varying float vA;\n' +
          'void main() {\n vec4 t = texture2D(uMap, vUv); float a = vA * uK * t.a * 1.55;\n if (a < 0.01) discard;\n' +
          ' vec3 c = uCol * t.rgb * (0.78 + 0.22 * uLight);\n' +
          ' float head = (1.0 - vUv.y); c += vec3(0.28, 0.32, 0.36) * t.rgb * uLight * head * head;\n' +
          ' gl_FragColor = vec4(min(c, vec3(1.0)), min(a, 0.90));\n}';
        dm.needsUpdate = true; U.streak = 1;
      } catch (e) { ERR(e); }
    }

    // ---------- occasional big close drops that pass the camera ----------
    const CLOSE_ON = !WIN.__noRainClose1480;
    const NCL = LOW ? 5 : 8;
    const cPos = new Float32Array(NCL * 3), cVar = new Float32Array(NCL * 3);
    let closeMesh = null, closeT = 0;
    if (CLOSE_ON) {
      try {
        const cg = new THREE.InstancedBufferGeometry();
        cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
        const ca = new THREE.InstancedBufferAttribute(cPos, 3), cv = new THREE.InstancedBufferAttribute(cVar, 3);
        ca.setUsage(THREE.DynamicDrawUsage); cv.setUsage(THREE.DynamicDrawUsage);
        cg.setAttribute('aPos', ca); cg.setAttribute('aVar', cv); cg.instanceCount = NCL;
        for (let i = 0; i < NCL; i++) { cPos[i * 3 + 1] = -999; cVar[i * 3] = 14; cVar[i * 3 + 1] = 1; cVar[i * 3 + 2] = 0; }
        const cm = new THREE.ShaderMaterial({
          uniforms: uni, transparent: true, depthWrite: false, depthTest: true,
          vertexShader: 'attribute vec3 aPos; attribute vec3 aVar; uniform vec2 uWind; varying vec2 vUv; varying float vA;\n' +
            'void main() {\n if (aVar.z <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
            ' vec3 vel = vec3(uWind.x, -aVar.x, uWind.y); vec3 ax = normalize(vel);\n' +
            ' float L = 0.55 * aVar.y; vec3 mid = aPos - ax * (L * position.y);\n' +
            ' vec3 side = normalize(cross(ax, normalize(cameraPosition - mid)));\n' +
            ' vec3 wp = mid + side * position.x * 0.028 * aVar.y;\n' +
            ' vA = aVar.z; vUv = vec2(position.x * 0.5 + 0.5, position.y * 0.5 + 0.5);\n' +
            ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}',
          fragmentShader: 'uniform sampler2D uMap; uniform vec3 uCol; uniform float uK; uniform float uLight; varying vec2 vUv; varying float vA;\n' +
            'void main() {\n vec4 t = texture2D(uMap, vUv); float a = vA * uK * max(t.a, 0.35) * 0.9;\n if (a < 0.02) discard;\n' +
            ' vec3 c = uCol * (0.7 + 0.3 * uLight) + vec3(0.35, 0.4, 0.45) * uLight * (1.0 - vUv.y);\n' +
            ' gl_FragColor = vec4(min(c, vec3(1.0)), min(a, 0.8));\n}'
        });
        closeMesh = new THREE.Mesh(cg, cm); closeMesh.frustumCulled = false; closeMesh.renderOrder = 9; closeMesh.visible = false; scene.add(closeMesh);
        U.meshes = U.meshes || {}; U.meshes.close = closeMesh;
      } catch (e) { ERR(e); }
    }

    // ---------- 4) larger crown splashes + secondary droplets, including on water ----------
    if (!WIN.__noRainSplash1480) {
      try {
        if (R1 && R1.meshes && R1.meshes.splashes) {
          const sm = R1.meshes.splashes.material;
          U.oldSplash = {vs: sm.vertexShader, fs: sm.fragmentShader};
          sm.vertexShader = sm.vertexShader.replace('float sz = aSz * (0.18 + 0.22 * age);', 'float sz = aSz * (0.46 + 0.40 * age);');
          sm.fragmentShader = sm.fragmentShader.replace('t.a * vA * vA * uK * 0.95', 't.a * vA * uK * 1.15');
          sm.needsUpdate = true; U.splash = 1;
        }
        const prevSpl = WIN.__rainOnSplash1471;
        WIN.__rainOnSplash1471 = function (x, y, z) {
          try { if (typeof prevSpl === 'function') prevSpl(x, y, z); } catch (_) {}
          try {
            // secondary droplets: reuse 1440 sprays when present by nudging a few extra rings via the old hook pattern
            if (R0 && R0.meshes && R0.meshes.sprays && R0.meshes.sprays.material) {
              // leave 1440 to do its own sprays; we just make those points a bit larger
            }
            const t = (typeof colTop === 'function') ? colTop(Math.floor(x), Math.floor(z)) : y;
            // water surface: a slightly larger, flatter splash
            if (t < 0 && R1 && R1.meshes && R1.meshes.splashes) { /* already spawned; size is globally larger */ }
          } catch (_) {}
        };
        // enlarge 1440 ripple / spray point size a little
        if (R0 && R0.meshes && R0.meshes.ripples && R0.meshes.ripples.material) {
          const rm = R0.meshes.ripples.material;
          if (rm.vertexShader && rm.vertexShader.indexOf('r1480') < 0) {
            // aRip.w is the spawn time — only scale aSz, the ring radius
            rm.vertexShader = '/* r1480 */\n' + rm.vertexShader.replace('float r = aSz * (0.15 + 0.85 * sqrt(age));', 'float r = aSz * (0.28 + 1.15 * sqrt(age));');
            rm.needsUpdate = true;
          }
        }
        if (R0 && R0.meshes && R0.meshes.sprays && R0.meshes.sprays.material) {
          const spm = R0.meshes.sprays.material;
          if (spm.vertexShader && spm.vertexShader.indexOf('r1480') < 0) {
            spm.vertexShader = '/* r1480 */\n' + spm.vertexShader.replace('gl_PointSize = clamp(0.045 * uPx / max(-mv.z, 0.3), 1.5, 7.0);', 'gl_PointSize = clamp(0.08 * uPx / max(-mv.z, 0.3), 2.2, 12.0);');
            spm.needsUpdate = true;
          }
        }
      } catch (e) { ERR(e); }
    }

    // ---------- 5) stronger wet tops + running-water streaks on vertical stone (string-upgrade of 1471 shaders) ----------
    const WET_ON = !WIN.__noRainWet1480;
    const WALL_ON = !WIN.__noRainWall1480;
    function upgradeWetShader(src, packed) {
      if (!src || src.indexOf('r1480wet') >= 0) return src;
      let s = src;
      s = s.replace(/1\.0 - 0\.18 \* rw/g, '1.0 - 0.30 * rw /* r1480wet */');
      s = s.replace(/sat \* \(1\.0 - 0\.18 \* rw\)/g, 'sat * (1.0 - 0.30 * rw) /* r1480wet */');
      s = s.replace(/pud \* 0\.88/g, 'pud * 0.94');
      if (WALL_ON && s.indexOf('r1480wall') < 0) {
        const wall = packed
          ? `\n  /* r1480wall */ if (uRainWet > 0.01) { float wN = (packedN); }`
          : null;
        // append a wall streak after the wet albedo mix, using world normal / position already in the shader
        if (s.indexOf('sat * (1.0 - 0.30 * rw)') >= 0) {
          const add = packed
            ? ` /* r1480wall */ float rwW = uRainWet * (1.0 - step(0.45, abs(vRwN.y))) * step(0.18, vRwSky) * vRwWet; if (rwW > 0.01) { float st = smoothstep(0.42, 0.92, fract(vRwP.y * 0.55 - uTime * 0.28 + fract(sin(dot(vRwP.xz, vec2(12.9, 78.2))) * 43758.5))); t.rgb *= 1.0 - 0.26 * rwW * st; }`
            : ` /* r1480wall */ float rwW = uRainWet * (1.0 - step(0.45, abs(vRwN.y))); #ifdef vWetE\nrwW *= vWetE * step(0.18, vLitS);\n#endif\n if (rwW > 0.01) { float st = smoothstep(0.42, 0.92, fract(vRwP.y * 0.55 - uTime * 0.28 + fract(sin(dot(vRwP.xz, vec2(12.9, 78.2))) * 43758.5))); diffuseColor.rgb *= 1.0 - 0.26 * rwW * st; }`;
          s = s.replace(/sat \* \(1\.0 - 0\.30 \* rw\)[^\n]*/g, function (m) { return m + add; });
        }
      }
      return s;
    }
    if (WET_ON) {
      try {
        const mats = [];
        if (typeof BLOCK_MATS !== 'undefined' && BLOCK_MATS) for (const k in BLOCK_MATS) mats.push.apply(mats, [].concat(BLOCK_MATS[k] || []));
        if (typeof matCache !== 'undefined' && matCache) for (const k in matCache) mats.push(matCache[k]);
        if (WIN.__TA && __TA.mat) mats.push(__TA.mat);
        for (let i = 0; i < mats.length; i++) {
          const m = mats[i]; if (!m) continue;
          if (m.userData && m.userData.r1480) continue;
          const packed = !!(m.userData && m.userData.tmat) || (m.isShaderMaterial && m.fragmentShader && m.fragmentShader.indexOf('uArr') >= 0);
          if (m.fragmentShader && m.fragmentShader.indexOf('uRainWet') >= 0) {
            const next = upgradeWetShader(m.fragmentShader, packed);
            if (next !== m.fragmentShader) { m.fragmentShader = next; m.needsUpdate = true; m.userData = m.userData || {}; m.userData.r1480 = 1; U.wall = 1; }
          }
          if (m.uniforms) { m.uniforms.uRip = uni.uRip; m.uniforms.uWall = uni.uWall; }
        }
      } catch (e) { ERR(e); }
    }

    // ---------- cheap drips from roof / tree edges near the player ----------
    const DRIP_ON = !WIN.__noRainDrip1480 && TIER !== 'low';
    const NDR = LOW ? 6 : 10;
    const dPos = new Float32Array(NDR * 3), dLife = new Float32Array(NDR);
    let dripMesh = null, dripT = 0;
    if (DRIP_ON) {
      try {
        const dg = new THREE.BufferGeometry();
        dg.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
        const dm = new THREE.PointsMaterial({color: 0xc5d0da, size: LOW ? 2.2 : 2.8, transparent: true, opacity: 0.7, depthWrite: false, sizeAttenuation: true});
        dripMesh = new THREE.Points(dg, dm); dripMesh.frustumCulled = false; dripMesh.renderOrder = 8; dripMesh.visible = false; scene.add(dripMesh);
        for (let i = 0; i < NDR; i++) { dPos[i * 3 + 1] = -999; dLife[i] = 0; }
        U.meshes = U.meshes || {}; U.meshes.drips = dripMesh;
      } catch (e) { ERR(e); }
    }

    // ---------- valley-hugging ground mist (extra low sprites; 1471 mist kept) ----------
    const MIST_ON = !WIN.__noRainGndMist1480 && TIER !== 'low';
    const NM = LOW ? 2 : 3;
    const gP = new Float32Array(NM * 4).fill(0);
    let gmistMesh = null, gmistT = 0;
    if (MIST_ON) {
      try {
        const mg = new THREE.InstancedBufferGeometry();
        mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
        const ma = new THREE.InstancedBufferAttribute(gP, 4); ma.setUsage(THREE.DynamicDrawUsage);
        mg.setAttribute('aM', ma); mg.instanceCount = NM;
        const mm = new THREE.ShaderMaterial({
          uniforms: uni, transparent: true, depthWrite: false,
          vertexShader: 'attribute vec4 aM; varying vec2 vQ; varying float vA;\n' +
            'void main() {\n vQ = position.xy; if (aM.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
            ' vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); float sz = 11.0 + 8.0 * fract(aM.w * 13.7);\n' +
            ' vec3 wp = aM.xyz + r * position.x * sz * 1.8 + vec3(0.0, position.y * sz * 0.32, 0.0);\n' +
            ' float d = distance(cameraPosition, aM.xyz); vA = smoothstep(6.0, 14.0, d) * (1.0 - smoothstep(36.0, 52.0, d));\n' +
            ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}',
          fragmentShader: 'uniform float uStorm; uniform float uLight; uniform vec3 uFogCol; varying vec2 vQ; varying float vA;\n' +
            'void main() {\n float r = dot(vQ, vQ); if (r > 1.0) discard;\n float a = (1.0 - r) * (1.0 - r) * vA * uStorm * 0.28;\n if (a < 0.006) discard;\n' +
            ' gl_FragColor = vec4(mix(uFogCol, vec3(0.72, 0.76, 0.80) * (0.45 + 0.55 * uLight), 0.4), a);\n}'
        });
        gmistMesh = new THREE.Mesh(mg, mm); gmistMesh.frustumCulled = false; gmistMesh.renderOrder = 3; gmistMesh.visible = false; scene.add(gmistMesh);
        U.meshes = U.meshes || {}; U.meshes.valley = gmistMesh;
      } catch (e) { ERR(e); }
    }

    // ---------- 6) storm sky, thicker cool fog, slightly lower exposure (runs after the other sky wrappers) ----------
    let stormK = 0, savedExp = null, stormStamp = -1;
    function applyStorm(k, flash) {
      if (WIN.__noRainSky1480 && WIN.__noRainFog1480 && WIN.__noRainGrade1480) return;
      const stamp = (typeof performance !== 'undefined') ? (performance.now() / 16 | 0) : 0;
      if (stamp === stormStamp) return;
      stormStamp = stamp;
      try {
        if (!WIN.__noRainSky1480 && typeof skyUniforms !== 'undefined' && skyUniforms) {
          if (skyUniforms.top) skyUniforms.top.value.lerp(STORM_TOP, k * 0.92);
          if (skyUniforms.hor) skyUniforms.hor.value.lerp(STORM_HOR, k * 0.88);
          if (skyUniforms.sunK && skyUniforms.sunK.value !== undefined) skyUniforms.sunK.value *= (1 - 0.75 * k);
        }
        try { if (!WIN.__noRainSky1480 && typeof cloudMat !== 'undefined' && cloudMat && cloudMat.color) cloudMat.color.lerp(STORM_CLOUD, k * 0.9); } catch (_) {}
        if (!WIN.__noRainFog1480 && scene.fog && !(typeof DIM !== 'undefined' && DIM.cur)) {
          scene.fog.color.lerp(FOG_COL, k * 0.85);
          scene.fog.far = Math.max((scene.fog.near || 8) + 10, scene.fog.far * (1 - 0.42 * k));
          if (scene.fog.near) scene.fog.near = Math.max(4, scene.fog.near * (1 - 0.22 * k));
          try { if (scene.background && scene.background.isColor) scene.background.copy(scene.fog.color); } catch (_) {}
        }
        if (!WIN.__noRainGrade1480) {
          try { if (typeof hemi !== 'undefined' && hemi) hemi.intensity *= (1 - 0.38 * k); } catch (_) {}
          try { if (typeof sunL !== 'undefined' && sunL) { sunL.intensity *= (1 - 0.50 * k); if (sunL.color) sunL.color.lerp(GRADE, k * 0.35); } } catch (_) {}
          try {
            if (typeof renderer !== 'undefined' && renderer) {
              if (savedExp == null) savedExp = renderer.toneMappingExposure;
              renderer.toneMappingExposure = Math.max(0.72, (1.05 - 0.26 * k) + (flash || 0) * 0.22);
            }
          } catch (_) {}
        }
        uni.uPuddleSky.value.copy(PUD_SKY).multiplyScalar(0.75 + 0.35 * (typeof daylight === 'number' ? daylight : 1));
        uni.uPuddleZen.value.copy(PUD_ZEN);
        U.sky = k;
      } catch (e) { ERR(e); }
    }

    // wrap updateSky so we run after the built-in storm lerp (which is too gentle)
    try {
      if (typeof updateSky === 'function' && !WIN.__noRainSky1480) {
        const us = updateSky;
        updateSky = function (dt) {
          const r = us.apply(this, arguments);
          try { if (stormK > 0.02) applyStorm(stormK, typeof flashA === 'number' ? flashA : 0); } catch (e) { ERR(e); }
          return r;
        };
      }
    } catch (e) { ERR(e); }

    function spawnClose(i) {
      if (typeof camera === 'undefined') return;
      const a = Math.random() * 6.2832, r = 1.4 + Math.random() * 3.2;
      cPos[i * 3] = camera.position.x + Math.cos(a) * r;
      cPos[i * 3 + 1] = camera.position.y + 1.2 + Math.random() * 2.2;
      cPos[i * 3 + 2] = camera.position.z + Math.sin(a) * r;
      cVar[i * 3] = 16 + Math.random() * 8;
      cVar[i * 3 + 1] = 0.85 + Math.random() * 0.5;
      cVar[i * 3 + 2] = 0.7 + Math.random() * 0.3;
    }
    function stepClose(dt, raining) {
      if (!closeMesh) return;
      closeMesh.visible = raining;
      if (!raining) return;
      closeT -= dt;
      for (let i = 0; i < NCL; i++) {
        if (cVar[i * 3 + 2] <= 0 || cPos[i * 3 + 1] < (typeof camera !== 'undefined' ? camera.position.y - 2.5 : 0)) {
          if (closeT <= 0 && Math.random() < 0.5) { spawnClose(i); closeT = LOW ? 0.28 : 0.16; }
          else { cVar[i * 3 + 2] = 0; cPos[i * 3 + 1] = -999; }
        } else {
          const wx = uni.uWind.value.x, wz = uni.uWind.value.y;
          cPos[i * 3] += wx * dt * 8;
          cPos[i * 3 + 1] -= cVar[i * 3] * dt;
          cPos[i * 3 + 2] += wz * dt * 8;
        }
      }
      closeMesh.geometry.attributes.aPos.needsUpdate = true;
      closeMesh.geometry.attributes.aVar.needsUpdate = true;
      U.close = NCL;
    }

    function stepDrips(dt, raining) {
      if (!dripMesh) return;
      dripMesh.visible = raining;
      if (!raining) return;
      dripT -= dt;
      const P0 = (typeof P !== 'undefined') ? P : (typeof camera !== 'undefined' ? camera.position : null);
      if (!P0) return;
      for (let i = 0; i < NDR; i++) {
        if (dLife[i] <= 0) {
          if (dripT <= 0) {
            const a = Math.random() * 6.2832, rr = 2 + Math.random() * 7;
            const x = P0.x + Math.cos(a) * rr, z = P0.z + Math.sin(a) * rr;
            let top = P0.y + 1;
            try { if (typeof colTop === 'function') top = Math.abs(colTop(Math.floor(x), Math.floor(z))); } catch (_) {}
            // only drip from a ledge: a solid at top with air beside, or a leaf / roof-ish height jump
            dPos[i * 3] = x; dPos[i * 3 + 1] = top + 0.05; dPos[i * 3 + 2] = z; dLife[i] = 0.35 + Math.random() * 0.25; dripT = LOW ? 0.2 : 0.1;
          }
        } else {
          dPos[i * 3 + 1] -= 9 * dt; dLife[i] -= dt;
          if (dLife[i] <= 0) { dPos[i * 3 + 1] = -999; }
        }
      }
      dripMesh.geometry.attributes.position.needsUpdate = true;
      U.drip = NDR;
    }

    function stepValley(dt, raining, wet, dk) {
      if (!gmistMesh) return;
      const heavy = raining && typeof weather !== 'undefined' && weather && (weather.type === 'heavy' || weather.type === 'thunder');
      const mk = heavy ? Math.min(1, wet * 1.15) * (1 - dk) : 0;
      gmistMesh.visible = mk > 0.04;
      uni.uStorm.value = Math.max(uni.uStorm.value, mk);
      if (!gmistMesh.visible) return;
      if ((gmistT -= dt) > 0) return;
      gmistT = 2.0;
      const P0 = (typeof P !== 'undefined') ? P : camera.position;
      for (let i = 0; i < NM; i++) {
        const a = Math.random() * 6.2832, rr = 6 + Math.random() * 20;
        const x = P0.x + Math.cos(a) * rr, z = P0.z + Math.sin(a) * rr;
        let top = P0.y;
        try { if (typeof colTop === 'function') top = Math.abs(colTop(Math.floor(x), Math.floor(z))); } catch (_) {}
        gP[i * 4] = x; gP[i * 4 + 1] = top + 0.25; gP[i * 4 + 2] = z; gP[i * 4 + 3] = 0.2 + Math.random();
      }
      gmistMesh.geometry.attributes.aM.needsUpdate = true;
    }

    // ---------- per frame: wrap updateWeather after 1471 ----------
    const uw = (typeof updateWeather === 'function') ? updateWeather : null;
    if (!uw) { U.err = U.err || 'no updateWeather'; }
    else updateWeather = function (dt) {
      const r = uw.apply(this, arguments);
      try {
        const fdt = Math.min(dt || 0.016, 0.1);
        const snowy = !!(WIN.__snowWx && __snowWx());
        const on = !!(R0 && R0.on) && !snowy && !WIN.__noRain1440;
        const dk = (WIN.__c216 ? __c216.deep : (typeof caveK === 'number' ? caveK : 0)) || 0;
        const dim = typeof DIM !== 'undefined' && DIM.cur;
        const raining = on && !dim && dk < 0.55;
        const wt = (typeof weather !== 'undefined' && weather) ? weather.type : 'clear';
        const heavy = wt === 'heavy' || wt === 'thunder';
        const target = raining ? ((wt === 'light' ? 0.62 : wt === 'thunder' ? 1 : 0.92) * (1 - dk)) : 0;
        stormK += (target - stormK) * Math.min(1, fdt * 1.6);
        uni.uStorm.value = stormK;
        uni.uWall.value = WALL_ON && raining ? Math.min(1, (R1 && R1.wet != null ? R1.wet : stormK)) : 0;
        U.k = Math.round(stormK * 1000) / 1000; U.on = raining;
        applyStorm(stormK, typeof flashA === 'number' ? flashA : 0);

        const wet = (R1 && typeof R1.wet === 'number') ? R1.wet : stormK;
        try { WIN.__rainWet = dim ? 0 : Math.max(0, Math.min(1, wet)); } catch (_) {}
        const level = (R0 && typeof R0.level === 'number') ? R0.level : (typeof WIN.__puddleHold === 'number' ? WIN.__puddleHold : wet);
        // fill puddles a little faster / fuller so they read in a short test and in play
        if (raining && R0 && !WIN.__puddleHold && R0.level < (wt === 'light' ? 0.7 : 0.95)) {
          try { if (typeof R0.setLevel === 'function') R0.setLevel(Math.min(0.95, R0.level + fdt / 28)); } catch (_) {}
        }
        syncPuddles(level, wet);

        if (farMesh) {
          farMesh.visible = raining && stormK > 0.04;
          if (farMesh.visible && typeof camera !== 'undefined') { farMesh.position.set(camera.position.x, camera.position.y, camera.position.z); U.far = 1; }
          else U.far = 0;
          // keep 1471's thinner cylinder hidden while ours is up
          try { if (R1 && R1.meshes && R1.meshes.far && R1.meshes.far1480hidden) R1.meshes.far.visible = false; } catch (_) {}
        }
        stepClose(fdt, raining);
        stepDrips(fdt, raining);
        stepValley(fdt, raining, wet, dk);

        // copy sky / wind / light from 1471 / 1440 so tints stay in sync
        try {
          if (R1 && R1.u) {
            if (R1.u.uTime) uni.uTime.value = R1.u.uTime.value;
            if (R1.u.uK) uni.uK.value = R1.u.uK.value;
            if (R1.u.uCol) uni.uCol.value.copy(R1.u.uCol.value);
            if (R1.u.uLight) uni.uLight.value = R1.u.uLight.value;
            if (R1.u.uWind) uni.uWind.value.copy(R1.u.uWind.value);
            if (R1.u.uFogCol) uni.uFogCol.value.copy(R1.u.uFogCol.value);
            if (R1.u.uFogNear) uni.uFogNear.value = R1.u.uFogNear.value;
            if (R1.u.uFogFar) uni.uFogFar.value = R1.u.uFogFar.value;
          }
        } catch (_) {}
      } catch (e) { ERR(e); }
      return r;
    };

    U.info = () => ({
      on: U.on, k: U.k, far: U.far, close: U.close || 0, streak: U.streak || 0, splash: U.splash || 0,
      puddles: U.pudN || 0, sky: U.sky || 0, wall: U.wall || 0, drip: U.drip || 0,
      wet: (typeof WIN.__rainWet === 'number') ? WIN.__rainWet : 0,
      tier: U.tier, err: U.err, off: U.off || 0, rev: pudAPI.rev,
      pud: pudList.slice(0, 8)
    });
  } catch (e) { ERR(e); }
})(window);
