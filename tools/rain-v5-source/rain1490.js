/* ===================== GLX-RAIN1490: make the storm sky and puddles actually read in the live game.
   Root cause of the bright-blue heavy-rain sky: GLX-SKY1312 and GLX-G1340 wrap updateSky after
   GLX-RAIN1480 and SET the sky, clouds, fog and lights back to a mostly clear-day palette
   (heavy weather.dark is only 0.55, so their own rain lerp stays blue). 1480's later applyStorm
   in updateWeather is then skipped by a per-frame stamp. This pass applies a real dark-grey
   overcast at the last moment (renderer.render), ramps in over about 15 s with the weather and
   back out when it clears, thickens cool grey-blue fog, hides the sunset plate and sun disc
   while it pours, and draws a cheap procedural overcast dome.
   Puddles were almost invisible: the 1440/1480 water mask was too strict, the phone pool is tiny,
   and putPud skips grass and any cell with a plant on top. This pass upgrades the 1440 quads to
   large, bright, fresnel-reflecting pools with ripple rings and a dark wet rim, and adds a few
   extra pools in grassy dips (plants on top are allowed). Grass and foliage code are not edited.
   Off: window.__noRain1490 = 1, or localStorage glen_rain1490 = 'off'. Sub-flags: __noRainSky1490,
   __noRainFog1490, __noRainPuddle1490, __noRainGrade1490, __noRainCloud1490. Does not delete 1440,
   1471 or 1480. Does not touch grass or the player hand. Read-only puddle API remains
   window.__rainPuddles (also window.__rainPuddles1490). window.__rainWet is left for the hand. ===================== */
(function rain1490(WIN) {
  const U = WIN.__rain1490 = {err: null, on: false, k: 0, sky: 0, puddles: 0, extra: 0, hook: 0, tier: ''};
  const ERR = e => { if (!U.err) U.err = String(e && e.stack || e).slice(0, 280); try { console.warn('rain1490', e); } catch (_) {} };
  try { if (WIN.__noRain1490 || (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rain1490') === 'off')) { U.off = 1; return; } } catch (_) {}
  if (WIN.__noRain1440) { U.off = 1; return; }
  if (typeof THREE === 'undefined' || typeof scene === 'undefined') { U.err = 'no three'; return; }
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
    const R2 = WIN.__rain1480;
    const ANI = Math.min(LOW ? 4 : 8, (typeof renderer !== 'undefined' && renderer.capabilities && renderer.capabilities.getMaxAnisotropy && renderer.capabilities.getMaxAnisotropy()) || 1);

    const STORM_TOP = new THREE.Color(0x23282e);
    const STORM_HOR = new THREE.Color(0x5c6772);
    const STORM_CLOUD = new THREE.Color(0x3a424b);
    const STORM_FOG = new THREE.Color(0x6a7682);
    const STORM_HEMI = new THREE.Color(0x6e7884);
    const STORM_SUN = new THREE.Color(0x8a9198);
    const PUD_SKY = new THREE.Color(0xc5d0dc);
    const PUD_ZEN = new THREE.Color(0x4a5560);
    const GRADE = new THREE.Color(0x6a7480);

    const uni = {
      uTime: {value: 0}, uRain: {value: 0}, uLevel: {value: 0}, uWet: {value: 0}, uStorm: {value: 0},
      uLight: {value: 1}, uWind: {value: new THREE.Vector2(0.4, 0.2)},
      uFogCol: {value: new THREE.Color(STORM_FOG)}, uFogNear: {value: 12}, uFogFar: {value: 70},
      uPuddleSky: {value: new THREE.Color(PUD_SKY)}, uPuddleZen: {value: new THREE.Color(PUD_ZEN)},
      uRip: {value: null}, uMask: {value: null},
      uTop: {value: new THREE.Color(STORM_TOP)}, uHor: {value: new THREE.Color(STORM_HOR)}, uCloud: {value: new THREE.Color(STORM_CLOUD)},
      uK: {value: 0}
    };
    U.u = uni;
    try {
      const src = (R1 && R1.u) || (R0 && R0.meshes && R0.meshes.drops && R0.meshes.drops.material && R0.meshes.drops.material.uniforms);
      if (src && src.uMask) uni.uMask.value = src.uMask.value;
      if (src && src.uRip) uni.uRip.value = src.uRip.value;
      if (src && src.uWind) uni.uWind = src.uWind;
      if (src && src.uTime) uni.uTime = src.uTime;
    } catch (_) {}

    function canvasTex(c, wrap) {
      const t = new THREE.CanvasTexture(c);
      t.flipY = false; t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.anisotropy = ANI; t.needsUpdate = true;
      t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
      return t;
    }
    function makeRipAtlas() {
      const S = 64, c = document.createElement('canvas'); c.width = S * 2; c.height = S;
      const g = c.getContext('2d'), im = g.createImageData(S * 2, S), a = im.data;
      for (let f = 0; f < 2; f++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1, r = Math.hypot(u, v);
        const ring = f === 0 ? 0.38 : 0.62, xw = r - ring, wv = Math.exp(-xw * xw * 90) * (1 - Math.min(1, r));
        const slx = r > 1e-4 ? u / r * wv : 0, sly = r > 1e-4 ? v / r * wv : 0;
        const o = (y * S * 2 + f * S + x) * 4;
        a[o] = Math.max(0, Math.min(255, 128 + slx * 180)); a[o + 1] = Math.max(0, Math.min(255, 128 + sly * 180));
        a[o + 2] = Math.max(0, Math.min(255, 128 + wv * 120)); a[o + 3] = 255;
      }
      g.putImageData(im, 0, 0);
      return canvasTex(c, false);
    }
    if (!uni.uRip.value) uni.uRip.value = makeRipAtlas();

    // ---------- puddle API: reuse 1480's object so the grass hook keeps working, and keep it filled ----------
    const pudList = [];
    const pudAPI = WIN.__rainPuddles || {
      list: pudList,
      isPuddle: function (x, z, slop) {
        const s = slop == null ? 0.25 : slop;
        for (let i = 0; i < pudList.length; i++) { const p = pudList[i]; if (Math.hypot(x - p.x, z - p.z) <= p.r + s) return true; }
        return false;
      },
      at: function (x, z) {
        let best = null, bd = 1e9;
        for (let i = 0; i < pudList.length; i++) {
          const p = pudList[i], d = Math.hypot(x - p.x, z - p.z);
          if (d <= p.r * 0.92 + 0.25 && d < bd) { bd = d; best = p; }
        }
        return best;
      },
      wet: 0, level: 0, rev: 0
    };
    if (!WIN.__rainPuddles) WIN.__rainPuddles = pudAPI;
    WIN.__rainPuddles1490 = pudAPI;
    pudAPI.list = pudList;

    function puddleShaders(lift) {
      const vs = 'attribute vec4 aPud; attribute vec4 aPud2; uniform float uTime; varying vec2 vL; varying vec3 vW; varying vec4 vI; varying float vD;\n' +
        'void main() {\n float g = smoothstep(0.0, 5.0, uTime - aPud2.z); vI = vec4(aPud2.xy, g, aPud2.w); vL = position.xz;\n' +
        ' if (aPud.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
        ' vec3 wp = aPud.xyz + vec3(position.x * aPud.w, ' + lift.toFixed(3) + ', position.z * aPud.w); vW = wp;\n' +
        ' vec4 mv = viewMatrix * vec4(wp, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv;\n}';
      // Generous circular pool (not a strict height-mask lake). Bright overcast sky reflection,
      // fresnel, flipbook ripples, dark wet rim. Fog uniforms always declared.
      const fs = 'uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar;\n' +
        'uniform sampler2D uMask; uniform sampler2D uRip; uniform vec3 uPuddleSky; uniform vec3 uPuddleZen;\n' +
        'uniform float uLight; uniform float uTime; uniform float uRain; uniform float uLevel; uniform float uWet; uniform vec2 uWind;\n' +
        'varying vec2 vL; varying vec3 vW; varying vec4 vI; varying float vD;\n' +
        'void main() {\n float m0 = vI.z * max(uLevel, uWet * 0.6); if (m0 < 0.02) discard;\n' +
        ' float rad = length(vL);\n' +
        ' vec2 muv = vW.xz * 0.11 + vI.y * vec2(7.31, 3.17);\n' +
        ' float n = texture2D(uMask, muv).r;\n' +
        ' float edgeN = (n - 0.5) * 0.16;\n' +
        ' float water = smoothstep(0.96, 0.42, rad + edgeN) * m0;\n' +
        ' float rim = smoothstep(0.38, 0.78, rad + edgeN) * (1.0 - smoothstep(0.82, 1.12, rad + edgeN));\n' +
        ' float damp = rim * max(uWet, uLevel) * 0.85;\n' +
        ' if (water < 0.03 && damp < 0.04) discard;\n' +
        ' float fr = step(0.5, fract(uTime * 2.2)); vec2 ruv = vec2((vL.x * 0.5 + 0.5) * 0.5 + fr * 0.5, vL.y * 0.5 + 0.5);\n' +
        ' vec3 rt = texture2D(uRip, ruv).rgb; vec2 sl = (rt.rg - 0.5) * 2.1 * uRain;\n' +
        ' sl += vec2(sin(vW.x * 6.8 + uTime * 2.0 + uWind.x), cos(vW.z * 6.1 + uTime * 1.7)) * 0.025 * (0.4 + uRain);\n' +
        ' vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y)); vec3 V = normalize(cameraPosition - vW); float ndv = max(dot(N, V), 0.0);\n' +
        ' float F = 0.14 + 0.86 * pow(1.0 - ndv, 2.4);\n' +
        ' vec3 Rd = reflect(-V, N);\n' +
        ' vec3 refl = mix(uPuddleZen, uPuddleSky, smoothstep(-0.05, 0.85, Rd.y));\n' +
        ' refl *= (0.70 + 0.45 * uLight);\n' +
        ' vec3 deep = vec3(0.05, 0.065, 0.075) * (0.35 + 0.65 * uLight);\n' +
        ' float spark = pow(max(ndv, 0.0), 1.6) * length(sl) * 2.2 * uRain * uLight;\n' +
        ' vec3 col = mix(deep, refl, F) + vec3(0.82, 0.88, 0.95) * spark;\n' +
        ' float aW = mix(0.78, 0.98, F) * water;\n' +
        ' float aD = 0.50 * damp;\n' +
        ' vec3 c = mix(vec3(0.025, 0.03, 0.028), col, clamp(water, 0.0, 1.0));\n' +
        ' float a = max(aD, aW) * m0;\n' +
        ' float fg = smoothstep(uFogNear, max(uFogFar, uFogNear + 1.0), vD); c = mix(c, uFogCol, fg * 0.40); a *= 1.0 - fg * 0.35;\n' +
        ' gl_FragColor = vec4(c, clamp(a, 0.0, 1.0));\n}';
      return {vs: vs, fs: fs};
    }

    function hookPuddleMat(mesh, lift) {
      if (!mesh || !mesh.material) return false;
      const sh = puddleShaders(lift);
      const mat = mesh.material;
      mat.polygonOffset = true;
      mat.polygonOffsetFactor = -12;
      mat.polygonOffsetUnits = -12;
      mat.depthWrite = false;
      mat.depthTest = true;
      mat.transparent = true;
      mat.side = THREE.DoubleSide;
      mesh.renderOrder = 10;
      mesh.frustumCulled = false;
      const u = mat.uniforms || (mat.uniforms = {});
      u.uRip = uni.uRip;
      u.uPuddleSky = uni.uPuddleSky;
      u.uPuddleZen = uni.uPuddleZen;
      u.uStorm = uni.uStorm;
      u.uFogCol = u.uFogCol || uni.uFogCol;
      u.uFogNear = u.uFogNear || uni.uFogNear;
      u.uFogFar = u.uFogFar || uni.uFogFar;
      if (!u.uMask) u.uMask = uni.uMask;
      if (!u.uTime) u.uTime = uni.uTime;
      if (!u.uRain) u.uRain = {value: 1};
      if (!u.uLevel) u.uLevel = uni.uLevel;
      if (!u.uWet) u.uWet = uni.uWet;
      if (!u.uLight) u.uLight = uni.uLight;
      if (!u.uWind) u.uWind = uni.uWind;
      mat.vertexShader = sh.vs;
      mat.fragmentShader = sh.fs;
      mat.needsUpdate = true;
      return true;
    }

    const PUD_ON = !WIN.__noRainPuddle1490;
    const LIFT = 0.14;
    let pudMesh = null, pAref = null, pBref = null;
    if (PUD_ON && R0 && R0.meshes && R0.meshes.puddles) {
      try {
        pudMesh = R0.meshes.puddles;
        U.oldPuddle = {vs: pudMesh.material.vertexShader, fs: pudMesh.material.fragmentShader};
        hookPuddleMat(pudMesh, LIFT);
        try { pAref = pudMesh.geometry.getAttribute('aPud'); pBref = pudMesh.geometry.getAttribute('aPud2'); } catch (_) {}
        U.puddles = 1;
      } catch (e) { ERR(e); }
    }

    // Extra grassy-dip pools. 1440's putPud skips grass half the time and rejects a plant on top,
    // which after v1.2.181 hides almost every grass-top candidate. We do not edit that code.
    const NEX = LOW ? 5 : (TIER === 'full' ? 10 : 8);
    const ePos = new Float32Array(NEX * 4), eVar = new Float32Array(NEX * 4);
    const eOk = new Uint8Array(NEX), eXZ = new Float32Array(NEX * 2);
    let extraMesh = null, extraT = 0;
    if (PUD_ON) {
      try {
        const g = new THREE.InstancedBufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
          -1, 0, -1,  1, 0, -1,  1, 0, 1,
          -1, 0, -1,  1, 0, 1,  -1, 0, 1
        ]), 3));
        const aA = new THREE.InstancedBufferAttribute(ePos, 4), aB = new THREE.InstancedBufferAttribute(eVar, 4);
        aA.setUsage(THREE.DynamicDrawUsage); aB.setUsage(THREE.DynamicDrawUsage);
        g.setAttribute('aPud', aA); g.setAttribute('aPud2', aB); g.instanceCount = NEX;
        const mat = new THREE.ShaderMaterial({
          uniforms: {
            uRip: uni.uRip, uMask: uni.uMask, uPuddleSky: uni.uPuddleSky, uPuddleZen: uni.uPuddleZen,
            uStorm: uni.uStorm, uFogCol: uni.uFogCol, uFogNear: uni.uFogNear, uFogFar: uni.uFogFar,
            uTime: uni.uTime, uRain: uni.uRain, uLevel: uni.uLevel, uWet: uni.uWet, uLight: uni.uLight, uWind: uni.uWind
          },
          transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12,
          vertexShader: puddleShaders(LIFT).vs, fragmentShader: puddleShaders(LIFT).fs
        });
        extraMesh = new THREE.Mesh(g, mat);
        extraMesh.frustumCulled = false; extraMesh.renderOrder = 10; extraMesh.visible = false;
        scene.add(extraMesh);
        U.meshes = {extra: extraMesh};
        for (let i = 0; i < NEX; i++) ePos[i * 4 + 3] = 0;
      } catch (e) { ERR(e); }
    }

    function colTop(x, z) {
      try {
        if (typeof topAt === 'function') {
          const t = topAt(x, z);
          if (typeof t === 'number' && t > 0) return t;
        }
      } catch (_) {}
      try {
        if (typeof getB === 'function' && typeof H === 'number') {
          const plant = (b) => { try { return typeof PLANT !== 'undefined' && PLANT[b] === 1; } catch (_) { return false; } };
          const leaf = (b) => { try { return typeof LEAFY !== 'undefined' && LEAFY[b]; } catch (_) { return false; } };
          for (let y = H - 2; y >= 1; y--) {
            const b = getB(x, y, z);
            if (b && b !== T.AIR && b !== T.WATER && !plant(b) && !leaf(b)) return y + 1;
          }
        }
      } catch (_) {}
      return 0;
    }
    function groundBlock(x, z, t) {
      try {
        if (typeof getB === 'function') return getB(x, t - 1, z);
        if (typeof world !== 'undefined' && typeof H === 'number' && typeof D === 'number') return world[(x * H + (t - 1)) * D + z];
      } catch (_) {}
      return 0;
    }
    function isPlantish(b) {
      try { if (typeof PLANT !== 'undefined' && PLANT[b] === 1) return true; } catch (_) {}
      return false;
    }
    function isGrassish(b) {
      try { return b === T.GRASS || b === T.DIRT || b === T.PEAT || b === T.MUD || b === T.HEATHER || b === T.FARM; } catch (_) { return false; }
    }
    function isDip(x, z, t) {
      let lower = 0, flat = 0;
      for (const [ox, oz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, 2], [2, -2], [-2, -2]]) {
        const n = colTop(x + ox, z + oz);
        if (!n) continue;
        if (n >= t && n <= t + 1) flat++;
        if (n > t) lower++;
      }
      return flat >= 3 && lower >= 2;
    }
    function hideExtra(i) { eOk[i] = 0; ePos[i * 4 + 3] = 0; }
    function putExtra(i, now) {
      if (typeof P === 'undefined') return;
      const a = Math.random() * 6.2832, rr = 2.5 + Math.random() * 14;
      const x = Math.floor(P.x + Math.cos(a) * rr), z = Math.floor(P.z + Math.sin(a) * rr);
      if (typeof W === 'number' && (x < 3 || z < 3 || x >= W - 3 || z >= D - 3)) return;
      const t = colTop(x, z); if (t <= 1) return;
      if (Math.abs(t - 1 - P.y) > 10) return;
      const b = groundBlock(x, z, t);
      if (!isGrassish(b) && b !== T.STONE && b !== T.COBBLE && b !== T.SAND) return;
      // prefer grass dips; still allow a few path/stone pools
      if (!isGrassish(b) && Math.random() < 0.55) return;
      if (isGrassish(b) && !isDip(x, z, t) && Math.random() < 0.35) return;
      let flat = 0;
      for (let ox = -2; ox <= 2; ox++) for (let oz = -2; oz <= 2; oz++) {
        if (ox * ox + oz * oz === 0) continue;
        const n = colTop(x + ox, z + oz);
        if (n === t || n === t + 1 || n === t - 1) flat++;
      }
      if (flat < 8) return;
      for (let j = 0; j < NEX; j++) if (eOk[j] && j !== i && Math.abs(eXZ[j * 2] - x) < 5 && Math.abs(eXZ[j * 2 + 1] - z) < 5) return;
      if (pudAPI && pudAPI.isPuddle && pudAPI.isPuddle(x + 0.5, z + 0.5, 2.2)) return;
      const rad = (LOW ? 3.4 : 4.2) + Math.random() * (LOW ? 1.6 : 2.6);
      ePos[i * 4] = x + 0.5; ePos[i * 4 + 1] = t + 0.02; ePos[i * 4 + 2] = z + 0.5; ePos[i * 4 + 3] = rad;
      eVar[i * 4] = 0.55 + Math.random() * 0.45; eVar[i * 4 + 1] = Math.random(); eVar[i * 4 + 2] = now; eVar[i * 4 + 3] = isGrassish(b) ? 0 : 1;
      eOk[i] = 1; eXZ[i * 2] = x; eXZ[i * 2 + 1] = z;
    }
    function stepExtra(dt, raining, level, wet, now) {
      if (!extraMesh) return;
      extraMesh.visible = raining && (level > 0.04 || wet > 0.12);
      if (!extraMesh.visible) return;
      extraT -= dt;
      if (extraT <= 0) {
        extraT = 0.4;
        for (let i = 0; i < NEX; i++) {
          if (eOk[i] && typeof P !== 'undefined') {
            const d = Math.hypot(eXZ[i * 2] - P.x, eXZ[i * 2 + 1] - P.z);
            if (d > 22) hideExtra(i);
          }
          if (!eOk[i]) { putExtra(i, now); if (!eOk[i]) putExtra(i, now); }
        }
        extraMesh.geometry.attributes.aPud.needsUpdate = true;
        extraMesh.geometry.attributes.aPud2.needsUpdate = true;
      }
      U.extra = 0;
      for (let i = 0; i < NEX; i++) if (eOk[i]) U.extra++;
    }

    function growOldPuddles() {
      if (!pAref) return;
      const pA = pAref.array, n = (pudMesh && pudMesh.geometry && pudMesh.geometry.instanceCount) || 0;
      let ch = 0;
      for (let i = 0; i < n; i++) {
        const r0 = pA[i * 4 + 3];
        if (r0 <= 0) continue;
        const want = Math.min(6.8, Math.max(3.2, r0 < 3.2 ? r0 * 1.7 + 1.4 : r0));
        if (want > r0 + 0.05) { pA[i * 4 + 3] = want; ch++; }
      }
      if (ch) pAref.needsUpdate = true;
    }

    function publishPuddles(level, wet) {
      pudList.length = 0;
      const push = (x, y, z, r, stone) => { pudList.push({x: x, y: y + LIFT, z: z, r: r, k: level, stone: stone || 0}); };
      if (pAref) {
        const pA = pAref.array, pB = pBref ? pBref.array : null;
        const n = (pudMesh && pudMesh.geometry && pudMesh.geometry.instanceCount) || 0;
        for (let i = 0; i < n; i++) if (pA[i * 4 + 3] > 0) push(pA[i * 4], pA[i * 4 + 1], pA[i * 4 + 2], pA[i * 4 + 3], pB ? pB[i * 4 + 3] : 0);
      }
      for (let i = 0; i < NEX; i++) if (eOk[i] && ePos[i * 4 + 3] > 0) push(ePos[i * 4], ePos[i * 4 + 1], ePos[i * 4 + 2], ePos[i * 4 + 3], eVar[i * 4 + 3]);
      pudAPI.wet = wet; pudAPI.level = level; pudAPI.list = pudList; U.pudN = pudList.length;
      const key = pudList.map(p => (p.x | 0) + ',' + (p.z | 0) + ':' + p.r.toFixed(1)).join(';');
      if (key !== U._pudKey) {
        U._pudKey = key; pudAPI.rev = (pudAPI.rev || 0) + 1;
        try { WIN.dispatchEvent(new CustomEvent('glencraft-puddles', {detail: {list: pudList, rev: pudAPI.rev, wet: wet, level: level}})); } catch (_) {}
      }
    }

    // ---------- cheap overcast dome (procedural cloud blobs, no texture download) ----------
    const CLOUD_ON = !WIN.__noRainCloud1490;
    let stormDome = null;
    if (CLOUD_ON) {
      try {
        const oct = TIER === 'low' ? '1' : '2';
        const mat = new THREE.ShaderMaterial({
          uniforms: {uTop: uni.uTop, uHor: uni.uHor, uCloud: uni.uCloud, uK: uni.uK, uTime: uni.uTime},
          side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, transparent: true,
          vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
          fragmentShader:
            'uniform vec3 uTop, uHor, uCloud; uniform float uK, uTime; varying vec3 vDir;\n' +
            'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
            'float vn(vec2 p){ vec2 i=floor(p), f=fract(p); float a=h21(i), b=h21(i+vec2(1.0,0.0)), c=h21(i+vec2(0.0,1.0)), d=h21(i+vec2(1.0,1.0)); vec2 u=f*f*(3.0-2.0*f); return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }\n' +
            'void main(){\n' +
            ' float h = clamp(vDir.y, -0.05, 1.0);\n' +
            ' vec3 c = mix(uHor, uTop, pow(max(h, 0.0), 0.55));\n' +
            ' vec2 uv = vec2(atan(vDir.x, vDir.z) * 0.159, vDir.y) * 4.2 + vec2(uTime * 0.003, 0.0);\n' +
            ' float n = vn(uv);\n' +
            (oct === '2' ? ' n = n * 0.65 + vn(uv * 2.1 + 13.7) * 0.35;\n' : '') +
            ' float cl = smoothstep(0.38, 0.72, n) * smoothstep(0.02, 0.28, h) * (1.0 - smoothstep(0.82, 1.0, h));\n' +
            ' c = mix(c, uCloud, cl * 0.72);\n' +
            ' float a = uK * (0.82 + 0.18 * cl) * smoothstep(-0.02, 0.08, vDir.y);\n' +
            ' if (a < 0.02) discard;\n' +
            ' gl_FragColor = vec4(c, a);\n}'
        });
        stormDome = new THREE.Mesh(new THREE.SphereGeometry(128, LOW ? 16 : 24, LOW ? 10 : 14), mat);
        stormDome.frustumCulled = false; stormDome.renderOrder = -9.4; stormDome.visible = false;
        stormDome.name = 'rain1490-storm-dome';
        scene.add(stormDome);
        U.meshes = U.meshes || {}; U.meshes.dome = stormDome;
      } catch (e) { ERR(e); }
    }

    // ---------- storm sky / fog / lights: SET at the last moment so later day-sky wraps cannot win ----------
    let stormK = 0;
    const RAMP = 1 / 15; // ~15 s to fill or clear
    function mixCol(out, a, b, t) { out.r = a.r + (b.r - a.r) * t; out.g = a.g + (b.g - a.g) * t; out.b = a.b + (b.b - a.b) * t; return out; }
    const tmpA = new THREE.Color(), tmpB = new THREE.Color();

    function applyStorm(k, flash) {
      if (k < 0.012) {
        if (stormDome) stormDome.visible = false;
        U.sky = 0;
        return;
      }
      const day = (typeof daylight === 'number') ? daylight : 1;
      const cave = Math.max((typeof caveL === 'number' ? caveL : 0), (typeof caveK === 'number' ? caveK : 0), (WIN.__c216 ? __c216.deep : 0) || 0);
      if (cave > 0.55 || (typeof DIM !== 'undefined' && DIM.cur)) {
        if (stormDome) stormDome.visible = false;
        return;
      }
      const kk = Math.max(0, Math.min(1, k));
      try {
        if (!WIN.__noRainSky1490 && typeof skyUniforms !== 'undefined' && skyUniforms) {
          // mix whatever the day-sky passes just set toward a dark overcast
          if (skyUniforms.top && skyUniforms.top.value) skyUniforms.top.value.lerp(STORM_TOP, kk * 0.97);
          if (skyUniforms.hor && skyUniforms.hor.value) skyUniforms.hor.value.lerp(STORM_HOR, kk * 0.94);
          if (skyUniforms.sunK) skyUniforms.sunK.value *= (1 - 0.92 * kk);
          if (skyUniforms.sunCol && skyUniforms.sunCol.value) skyUniforms.sunCol.value.lerp(STORM_SUN, kk * 0.8);
        }
        try { if (!WIN.__noRainSky1490 && typeof cloudMat !== 'undefined' && cloudMat && cloudMat.color) cloudMat.color.lerp(STORM_CLOUD, kk * 0.95); } catch (_) {}
        // hide the SKY1312 sunset plate and any leftover box clouds so a bright photo-sky cannot show through
        try {
          const S = WIN.__sky1312;
          if (S && S.plateMesh) S.plateMesh.visible = S.plateMesh.visible && kk < 0.18;
          if (S && S.plateMat && S.plateMat.uniforms) {
            const pu = S.plateMat.uniforms;
            if (pu.uAlpha) pu.uAlpha.value *= Math.max(0, 1 - kk * 1.15);
            if (pu.uZenith && pu.uZenith.value) pu.uZenith.value.lerp(STORM_TOP, kk * 0.95);
            if (pu.uHor && pu.uHor.value) pu.uHor.value.lerp(STORM_HOR, kk * 0.9);
          }
        } catch (_) {}
        try { if (typeof clouds !== 'undefined' && Array.isArray(clouds)) for (const c of clouds) { if (c && c.material && c.material.color) c.material.color.lerp(STORM_CLOUD, kk * 0.9); } } catch (_) {}
        try { if (typeof sunDisc !== 'undefined' && sunDisc) sunDisc.visible = sunDisc.visible && kk < 0.22; } catch (_) {}
        try { if (typeof moonDisc !== 'undefined' && moonDisc) moonDisc.visible = moonDisc.visible && kk < 0.35; } catch (_) {}
        if (stormDome && !WIN.__noRainCloud1490) {
          stormDome.visible = kk > 0.04;
          if (stormDome.visible && typeof camera !== 'undefined') stormDome.position.copy(camera.position);
          uni.uTop.value.copy(STORM_TOP);
          uni.uHor.value.copy(STORM_HOR);
          uni.uCloud.value.copy(STORM_CLOUD);
          uni.uK.value = kk;
        }
        if (!WIN.__noRainFog1490 && scene.fog && !(typeof DIM !== 'undefined' && DIM.cur)) {
          scene.fog.color.lerp(STORM_FOG, kk * 0.92);
          const wantFar = (PF ? 42 : (LOW ? 52 : 68)) * (1 - 0.08 * (1 - day));
          const wantNear = (PF ? 8 : 12);
          if (!scene.fog.isFogExp2) {
            scene.fog.far = Math.max(wantNear + 14, scene.fog.far + (wantFar - scene.fog.far) * Math.min(1, kk * 1.2));
            scene.fog.near = Math.max(4, scene.fog.near + (wantNear - scene.fog.near) * kk);
          }
          try { if (scene.background && scene.background.isColor) scene.background.copy(scene.fog.color); } catch (_) {}
        }
        if (!WIN.__noRainGrade1490) {
          try {
            if (typeof hemi !== 'undefined' && hemi) {
              hemi.intensity *= (1 - 0.40 * kk);
              if (hemi.color) hemi.color.lerp(STORM_HEMI, kk * 0.7);
            }
          } catch (_) {}
          try {
            if (typeof sunL !== 'undefined' && sunL) {
              sunL.intensity *= (1 - 0.62 * kk);
              if (sunL.color) sunL.color.lerp(STORM_SUN, kk * 0.55);
            }
          } catch (_) {}
          try {
            if (typeof renderer !== 'undefined' && renderer && renderer.toneMappingExposure != null) {
              const exp = 1.02 - 0.24 * kk + (flash || 0) * 0.2;
              renderer.toneMappingExposure = Math.max(0.70, Math.min(renderer.toneMappingExposure, exp));
            }
          } catch (_) {}
        }
        const lit = Math.max(0.25, Math.min(1, day));
        uni.uPuddleSky.value.copy(PUD_SKY).multiplyScalar(0.82 + 0.28 * lit);
        uni.uPuddleZen.value.copy(PUD_ZEN);
        uni.uLight.value = lit * (1 - 0.25 * kk);
        if (scene.fog) {
          uni.uFogCol.value.copy(scene.fog.color);
          if (!scene.fog.isFogExp2) { uni.uFogNear.value = scene.fog.near || 12; uni.uFogFar.value = scene.fog.far || 70; }
        }
        U.sky = kk;
      } catch (e) { ERR(e); }
    }

    // Last-moment hook: wrap renderer.render so SKY1312 / G1340 / TEX cannot overwrite us this frame.
    // Intensities are multiplied only once per frame (stamp), colours are lerped from the just-set day look.
    let applyStamp = -1;
    function applyOnce(flash) {
      const stamp = (typeof performance !== 'undefined') ? (performance.now() / 16 | 0) : 0;
      if (stamp === applyStamp) return;
      applyStamp = stamp;
      applyStorm(stormK, flash);
    }
    try {
      if (typeof renderer !== 'undefined' && renderer && typeof renderer.render === 'function') {
        const rr = renderer.render.bind(renderer);
        renderer.render = function () {
          try { applyOnce(typeof flashA === 'number' ? flashA : 0); } catch (e) { ERR(e); }
          return rr.apply(this, arguments);
        };
        U.hook = 1;
      }
    } catch (e) { ERR(e); }
    // also wrap updateSky (we are last in the file, so we run after SKY1312 and G1340) as a fallback
    try {
      if (typeof updateSky === 'function') {
        const us = updateSky;
        updateSky = function (dt) {
          const r = us.apply(this, arguments);
          try { if (U.hook !== 1) applyOnce(typeof flashA === 'number' ? flashA : 0); } catch (e) { ERR(e); }
          return r;
        };
      }
    } catch (e) { ERR(e); }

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
        const target = raining ? ((wt === 'light' ? 0.70 : wt === 'thunder' ? 1 : 0.96) * (1 - dk)) : 0;
        const step = Math.min(Math.abs(target - stormK), fdt * (RAMP * (0.85 + 0.3 * (wt === 'thunder' ? 1.2 : 1))));
        stormK += Math.sign(target - stormK) * step;
        if (Math.abs(target - stormK) < 0.002) stormK = target;
        uni.uStorm.value = stormK;
        U.k = Math.round(stormK * 1000) / 1000; U.on = raining;

        const wet = (R1 && typeof R1.wet === 'number') ? R1.wet : ((typeof WIN.__rainWet === 'number') ? WIN.__rainWet : stormK);
        const level0 = (R0 && typeof R0.level === 'number') ? R0.level : (typeof WIN.__puddleHold === 'number' ? WIN.__puddleHold : wet);
        // fill faster so a 30 s look at heavy rain shows full pools, without changing 1440's drain
        if (PUD_ON && raining && R0 && !WIN.__puddleHold && typeof R0.level === 'number' && R0.level < (wt === 'light' ? 0.85 : 0.98)) {
          try { R0.level = Math.min(wt === 'light' ? 0.85 : 0.98, R0.level + fdt / 18); if (R0.meshes && R0.meshes.puddles && R0.meshes.puddles.material && R0.meshes.puddles.material.uniforms && R0.meshes.puddles.material.uniforms.uLevel) R0.meshes.puddles.material.uniforms.uLevel.value = R0.level; } catch (_) {}
        }
        const level = (R0 && typeof R0.level === 'number') ? R0.level : level0;
        uni.uLevel.value = level;
        uni.uWet.value = wet;
        uni.uRain.value = raining ? (wt === 'light' ? 0.65 : wt === 'thunder' ? 1 : 0.9) : 0;
        const now = (typeof clock !== 'undefined' && clock && typeof clock.t === 'number') ? clock.t : (typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);
        if (typeof uni.uTime.value === 'number' && !(R1 && R1.u && R1.u.uTime)) uni.uTime.value = now;
        if (PUD_ON) {
          growOldPuddles();
          stepExtra(fdt, raining, level, wet, now);
          publishPuddles(level, wet);
          if (pudMesh) pudMesh.visible = !dim && !snowy && (level > 0.02 || wet > 0.1) && dk < 0.6;
        }
        try {
          if (R1 && R1.u) {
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
      on: U.on, k: U.k, sky: U.sky || 0, puddles: U.pudN || 0, extra: U.extra || 0,
      hook: U.hook, tier: U.tier, err: U.err, off: U.off || 0, rev: pudAPI.rev,
      wet: (typeof WIN.__rainWet === 'number') ? WIN.__rainWet : 0,
      pud: pudList.slice(0, 8)
    });
  } catch (e) { ERR(e); }
})(window);
