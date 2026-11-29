/* ===================== GLX-RAIN1471 (v1.2.172): 4K realism sculpt of the rain.
   Procedural streak CanvasTexture (16x128, soft bright head, fading tail, blurred edges), stretched by fall speed
   and a little by camera motion, length and alpha varied per drop, tinted by the sky and fog (warm at sunset,
   cold at night, never flat grey); one instanced draw, depthWrite off, no sorting, low-alpha blending.
   Cheap camera-centred far-rain cylinder with scrolling streak UVs (the 50-180 real drops stay near you).
   4-frame ring-and-crown splash atlas (64 px a frame), fixed pool of 16-24 on tops near the player.
   Wet top faces: uRainWet ramps 0 to 1 over about 20 s and back down when the rain stops; albedo a little darker
   and a touch more saturated, plus a sharp sky/sun glint. Caves and cover are skipped (existing sky access / light).
   Puddles: a world-space noise mask times uRainWet on flat low tops, blending toward the water1450 colour and sheen;
   animated ripple rings on Realistic / Photo-real only; no new geometry. The old 1440 puddle quads are only hidden.
   1-2 large low-alpha ground-mist sprites in heavy rain.
   Every effect has a cheaper or off path on phones and TVs. Off: window.__noRain1471 = 1, or localStorage
   glen_rain1471 = 'off'. Also: __noRainStreak1471, __noRainFar1471, __noRainSplash1471, __noRainWet1471,
   __noRainPuddle1471, __noRainGndMist1471. Does not delete GLX-RAIN1440 or older rain. Does not touch grass. ===================== */
(function rain1471(WIN) {
  const U = WIN.__rain1471 = {err: null, on: false, wet: 0, far: 0, splashes: 0, gmist: 0, near: 0, tier: '', streak: 0};
  const ERR = e => { if (!U.err) U.err = String(e && e.stack || e).slice(0, 280); try { console.warn('rain1471', e); } catch (_) {} };
  try { if (WIN.__noRain1471 || (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rain1471') === 'off')) { U.off = 1; return; } } catch (_) {}
  if (WIN.__noRain1440) { U.off = 1; return; }
  if (typeof THREE === 'undefined' || typeof scene === 'undefined') { U.err = 'no three'; return; }
  try {
    const PH = typeof touchMode !== 'undefined' && !!touchMode;
    const TV = /SMART-TV|SmartTV|BRAVIA|WebOS|webOS|Tizen|CrKey|AFT[A-Z0-9]|Android TV|AndroidTV|GoogleTV|HbbTV|Roku/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    const PQ = typeof QUALITY !== 'undefined' && QUALITY === 'phone';
    const LOW = PH || TV || PQ;
    const G = typeof GFX !== 'undefined' ? GFX : 'fancy';
    const PF = typeof PERF !== 'undefined' && PERF;
    const LV = (PF || G === 'fast') ? 0 : (G === 'fancy' ? 1 : 2);
    const REAL = !LOW && (G === 'realistic' || G === 'photo');
    const TIER = U.tier = (PF || G === 'fast') ? 'low' : (REAL ? 'full' : 'mid');
    const ANI = Math.min(LOW ? 4 : 8, (typeof renderer !== 'undefined' && renderer.capabilities && renderer.capabilities.getMaxAnisotropy && renderer.capabilities.getMaxAnisotropy()) || 1);
    const R0 = WIN.__rain1440;
    const getUni = () => { try { return R0 && R0.meshes && R0.meshes.drops && R0.meshes.drops.material && R0.meshes.drops.material.uniforms; } catch (_) { return null; } };

    function canvasTex(c, wrap) {
      const t = new THREE.CanvasTexture(c);
      t.flipY = false; t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.anisotropy = ANI; t.needsUpdate = true;
      if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
      else { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
      return t;
    }

    // ---------- 1) procedural streak: 16x128, bright head at v=0, fading tail, soft blurred edges ----------
    function makeStreak() {
      const W = 16, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'), im = g.createImageData(W, H);
      for (let y = 0; y < H; y++) {
        const v = y / (H - 1), fade = Math.pow(1 - v, 1.35), head = Math.exp(-v * v * 16);
        for (let x = 0; x < W; x++) {
          const u = (x + 0.5) / W * 2 - 1, edge = Math.exp(-u * u * 5.2);
          const a = Math.min(1, edge * fade * (0.4 + 0.6 * head));
          const b = 0.82 + 0.18 * head * edge, o = (y * W + x) * 4;
          im.data[o] = im.data[o + 1] = im.data[o + 2] = Math.round(255 * b); im.data[o + 3] = Math.round(255 * a);
        }
      }
      g.putImageData(im, 0, 0);
      try { g.filter = 'blur(0.6px)'; g.drawImage(c, 0, 0); g.filter = 'none'; } catch (_) {}
      return canvasTex(c, false);
    }
    const streakTex = makeStreak();

    // ---------- 3) 4-frame ring + crown atlas, 64 px a frame ----------
    function makeAtlas() {
      const S = 64, c = document.createElement('canvas'); c.width = S * 4; c.height = S;
      const g = c.getContext('2d');
      for (let f = 0; f < 4; f++) {
        const t = (f + 0.35) / 4, cx = f * S + S * 0.5, cy = S * 0.78, a0 = 0.9 * (1 - t);
        g.save();
        for (let p = 0; p < 2; p++) {
          const r = (6 + t * 22) * (p ? 0.62 : 1), w = (p ? 1.6 : 3.1) * (1 - t * 0.45);
          g.beginPath(); g.arc(cx, cy, r, 0, 6.2832);
          g.strokeStyle = 'rgba(220,232,240,' + (a0 * (p ? 0.55 : 1)).toFixed(3) + ')'; g.lineWidth = w; g.stroke();
        }
        const n = 9;
        for (let k = 0; k < n; k++) {
          const ang = -3.1416 + (k / (n - 1)) * 3.1416, rise = (1 - t) * (12 + 8 * Math.sin((k + 0.5) / n * 3.1416));
          const x1 = cx + Math.cos(ang) * (4 + t * 6), y1 = cy - 2;
          const x2 = x1 + Math.cos(ang) * (3 + t * 5), y2 = y1 - rise;
          g.strokeStyle = 'rgba(230,238,245,' + (a0 * 0.85).toFixed(3) + ')'; g.lineWidth = 1.6 * (1 - t * 0.4);
          g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
          g.fillStyle = 'rgba(235,242,248,' + (a0 * 0.7).toFixed(3) + ')';
          g.beginPath(); g.arc(x2, y2, 1.1 + (1 - t), 0, 6.2832); g.fill();
        }
        g.restore();
      }
      try { const c2 = document.createElement('canvas'); c2.width = c.width; c2.height = c.height; const g2 = c2.getContext('2d'); g2.filter = 'blur(0.5px)'; g2.drawImage(c, 0, 0); return canvasTex(c2, false); } catch (_) { return canvasTex(c, false); }
    }
    const atlasTex = makeAtlas();

    const uni = {
      uTime: {value: 0}, uK: {value: 0}, uCol: {value: new THREE.Color(0xc8d4e2)}, uLight: {value: 1},
      uWind: {value: new THREE.Vector2()}, uCamMove: {value: 0}, uMap: {value: streakTex},
      uAtlas: {value: atlasTex}, uR: {value: 16}, uFarR: {value: 22}, uNearR: {value: 8},
      uRainWet: {value: 0}, uRainSky: {value: new THREE.Color(0x8a96a6)}, uRainSkyTop: {value: new THREE.Color(0x6a7686)},
      uRainSun: {value: new THREE.Vector3(0.2, 0.9, 0.3)}, uRainSunC: {value: new THREE.Color(1, 0.95, 0.85)},
      uRainDay: {value: 1}, uFogCol: {value: new THREE.Color(0x56606a)}, uFogNear: {value: 30}, uFogFar: {value: 90},
      uMist: {value: 0}
    };
    U.u = uni;

    // ---------- upgrade 1440 drop material to the streak texture (old shaders kept on U.oldDrop) ----------
    if (!WIN.__noRainStreak1471 && R0 && R0.meshes && R0.meshes.drops) {
      try {
        const dm = R0.meshes.drops.material;
        U.oldDrop = {vs: dm.vertexShader, fs: dm.fragmentShader, blend: dm.blending};
        dm.uniforms.uMap = uni.uMap; dm.uniforms.uCamMove = uni.uCamMove;
        dm.depthWrite = false; dm.transparent = true;
        dm.vertexShader = 'attribute vec3 aPos; attribute vec3 aVar; uniform vec2 uWind; uniform float uR; uniform float uCamMove; varying vec2 vUv; varying float vA;\n' +
          'void main() {\n vec3 vel = vec3(uWind.x, -aVar.x, uWind.y); vec3 ax = normalize(vel);\n' +
          ' float L = aVar.x * 0.034 * aVar.y * (1.0 + uCamMove);\n vec3 mid = aPos - ax * (L * position.y); float d = distance(cameraPosition, mid);\n' +
          ' vec3 side = normalize(cross(ax, normalize(cameraPosition - mid)));\n' +
          ' float w = (0.0055 + 0.0035 * aVar.y) * (1.0 + d * 0.09) * (1.0 + uCamMove * 0.25);\n' +
          ' vec3 wp = mid + side * position.x * w;\n' +
          ' float fade = (1.0 - smoothstep(uR * 0.55, uR * 1.02, d)) * smoothstep(0.5, 2.2, d);\n' +
          ' vA = aVar.z * fade; vUv = vec2(position.x * 0.5 + 0.5, position.y);\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}';
        dm.fragmentShader = 'uniform sampler2D uMap; uniform vec3 uCol; uniform float uK; uniform float uLight; varying vec2 vUv; varying float vA;\n' +
          'void main() {\n vec4 t = texture2D(uMap, vUv); float a = vA * uK * t.a * 1.4;\n if (a < 0.01) discard;\n' +
          ' vec3 c = uCol * t.rgb * (0.82 + 0.18 * uLight);\n c += vec3(0.16) * t.rgb * uLight * (1.0 - vUv.y);\n' +
          ' gl_FragColor = vec4(min(c, vec3(1.0)), min(a, 0.88));\n}';
        dm.needsUpdate = true; U.streak = 1;
      } catch (e) { ERR(e); }
    }

    // ---------- 2) far rain: camera-centred open cylinder, scrolling streak UVs (off on Fast / Performance) ----------
    const FAR_ON = !WIN.__noRainFar1471 && TIER !== 'low';
    let farMesh = null;
    if (FAR_ON) {
      const rad = LOW ? 18 : 24, ht = LOW ? 22 : 30, segs = LOW ? 8 : 12;
      const cg = new THREE.CylinderGeometry(rad, rad, ht, segs, 1, true);
      const cm = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vUv; varying vec3 vW; varying float vY;\n' +
          'void main() {\n vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; vY = position.y;\n' +
          ' gl_Position = projectionMatrix * viewMatrix * wp;\n}',
        fragmentShader: 'uniform sampler2D uMap; uniform vec3 uCol; uniform float uK; uniform float uTime; uniform vec2 uWind;\n' +
          'uniform float uNearR; uniform float uFarR; uniform float uLight; uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar;\n' +
          'varying vec2 vUv; varying vec3 vW; varying float vY;\n' +
          'void main() {\n float d = length(vW.xz - cameraPosition.xz);\n' +
          ' float fade = smoothstep(uNearR, uNearR + 5.0, d) * (1.0 - smoothstep(uFarR * 0.72, uFarR, d));\n' +
          ' fade *= 1.0 - smoothstep(0.35, 0.5, abs(vY));\n' +
          ' vec2 uv = vec2(vUv.x * 14.0 + uWind.x * 0.08, vUv.y * 7.0 + uTime * 1.7 + vUv.x * uWind.y * 0.12);\n' +
          ' vec4 t = texture2D(uMap, fract(uv)); float a = t.a * uK * fade * 0.28;\n if (a < 0.008) discard;\n' +
          ' vec3 c = uCol * t.rgb * (0.75 + 0.25 * uLight);\n float fg = smoothstep(uFogNear, uFogFar, d); c = mix(c, uFogCol, fg * 0.5);\n' +
          ' gl_FragColor = vec4(c, a * (1.0 - fg * 0.4));\n}'
      });
      farMesh = new THREE.Mesh(cg, cm); farMesh.frustumCulled = false; farMesh.renderOrder = 5; farMesh.visible = false; scene.add(farMesh);
      uni.uFarR.value = rad; uni.uNearR.value = LOW ? 6 : 9;
      if (FAR_ON) WIN.__rainNearCap1471 = LOW ? (LV === 0 ? 50 : 80) : 180;
    }
    U.meshes = {far: farMesh};

    // ---------- 3) splash atlas pool (16 on phones/TVs, 24 otherwise); old 1440 rings stay ----------
    const SPL_ON = !WIN.__noRainSplash1471;
    const NSPL = LOW ? 16 : 24;
    let splI = 0, splN = 0;
    const sA = new Float32Array(NSPL * 4), sB = new Float32Array(NSPL);
    for (let i = 0; i < NSPL; i++) sA[i * 4 + 3] = -999;
    let splMesh = null;
    if (SPL_ON) {
      const sg = new THREE.InstancedBufferGeometry();
      sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1.4, 0, -1, 0, 0, 1, 1.4, 0, -1, 1.4, 0]), 3));
      const saA = new THREE.InstancedBufferAttribute(sA, 4), saB = new THREE.InstancedBufferAttribute(sB, 1);
      saA.setUsage(THREE.DynamicDrawUsage); saB.setUsage(THREE.DynamicDrawUsage);
      sg.setAttribute('aSpl', saA); sg.setAttribute('aSz', saB); sg.instanceCount = NSPL;
      const sm = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'attribute vec4 aSpl; attribute float aSz; uniform float uTime; varying vec2 vUv; varying float vA;\n' +
          'void main() {\n float age = (uTime - aSpl.w) / 0.42; vA = 1.0 - age;\n' +
          ' if (age < 0.0 || age > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
          ' float fr = min(3.0, floor(age * 4.0)); vUv = vec2((position.x * 0.5 + 0.5) * 0.25 + fr * 0.25, 1.0 - (position.y / 1.4));\n' +
          ' vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); float sz = aSz * (0.18 + 0.22 * age);\n' +
          ' vec3 wp = aSpl.xyz + r * position.x * sz + vec3(0.0, position.y * sz, 0.0);\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}',
        fragmentShader: 'uniform sampler2D uAtlas; uniform vec3 uCol; uniform float uK; uniform float uLight; varying vec2 vUv; varying float vA;\n' +
          'void main() {\n vec4 t = texture2D(uAtlas, vUv); float a = t.a * vA * vA * uK * 0.95;\n if (a < 0.02) discard;\n' +
          ' gl_FragColor = vec4(min(uCol * t.rgb * (0.7 + 0.3 * uLight) + vec3(0.12 * uLight), vec3(1.0)), a);\n}'
      });
      splMesh = new THREE.Mesh(sg, sm); splMesh.frustumCulled = false; splMesh.renderOrder = 7; splMesh.visible = false; scene.add(splMesh);
      U.meshes.splashes = splMesh;
      WIN.__rainOnSplash1471 = function (x, y, z) {
        try { const ru = getUni(); if (ru && ru.uTime) uni.uTime.value = ru.uTime.value; } catch (_) {}
        const i = splI; splI = (splI + 1) % NSPL; splN++;
        sA[i * 4] = x; sA[i * 4 + 1] = y + 0.02; sA[i * 4 + 2] = z; sA[i * 4 + 3] = uni.uTime.value;
        sB[i] = 0.7 + Math.random() * 0.5; saA.needsUpdate = saB.needsUpdate = true;
      };
    }

    // ---------- 6) ground mist: 1-2 large low-alpha sprites in heavy rain (off on Fast) ----------
    const MIST_ON = !WIN.__noRainGndMist1471 && TIER !== 'low';
    const NM = LOW ? 1 : 2;
    const gP = new Float32Array(NM * 4).fill(0);
    let gmistMesh = null, gmistT = 0;
    if (MIST_ON) {
      const gg = new THREE.InstancedBufferGeometry();
      gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -0.15, 0, 1, -0.15, 0, 1, 1, 0, -1, -0.15, 0, 1, 1, 0, -1, 1, 0]), 3));
      const gaP = new THREE.InstancedBufferAttribute(gP, 4); gaP.setUsage(THREE.DynamicDrawUsage); gg.setAttribute('aM', gaP); gg.instanceCount = NM;
      const gm = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false,
        vertexShader: 'attribute vec4 aM; varying vec2 vQ; varying float vA;\n' +
          'void main() {\n vQ = position.xy; if (aM.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
          ' vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); float sz = 16.0 + 10.0 * fract(aM.w * 11.3);\n' +
          ' vec3 wp = aM.xyz + r * position.x * sz * 1.8 + vec3(0.0, position.y * sz * 0.35, 0.0);\n' +
          ' float d = distance(cameraPosition, aM.xyz); vA = smoothstep(6.0, 16.0, d) * (1.0 - smoothstep(36.0, 52.0, d));\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}',
        fragmentShader: 'uniform float uMist; uniform float uTime; uniform float uLight; uniform vec3 uFogCol; varying vec2 vQ; varying float vA;\n' +
          'float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float a = fract(sin(dot(i, vec2(12.9, 78.2))) * 43758.5), b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(12.9, 78.2))) * 43758.5),\n' +
          '  c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(12.9, 78.2))) * 43758.5), d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(12.9, 78.2))) * 43758.5); return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }\n' +
          'void main() {\n float r = dot(vQ, vQ); if (r > 1.0) discard;\n vec2 q = vQ * vec2(2.0, 0.9) + vec2(uTime * 0.04, 3.1);\n' +
          ' float n = vn(q) * 0.65 + vn(q * 2.1) * 0.35; float a = (1.0 - r) * (1.0 - r) * smoothstep(0.2, 0.7, n) * vA * uMist * 0.28;\n if (a < 0.004) discard;\n' +
          ' gl_FragColor = vec4(mix(uFogCol, vec3(0.78, 0.82, 0.85) * (0.5 + 0.5 * uLight), 0.5), a);\n}'
      });
      gmistMesh = new THREE.Mesh(gg, gm); gmistMesh.frustumCulled = false; gmistMesh.renderOrder = 3; gmistMesh.visible = false; scene.add(gmistMesh);
      U.meshes.gmist = gmistMesh;
    }

    // ---------- 4+5) wet surfaces + puddles: inject into block materials and the packed terrain material ----------
    const WET_ON = !WIN.__noRainWet1471;
    const PUD_ON = !WIN.__noRainPuddle1471 && TIER !== 'low';
    const RIP_ON = PUD_ON && TIER === 'full';
    const DEF = (PUD_ON ? '#define R1471_PUD\n' : '') + (RIP_ON ? '#define R1471_RIP\n' : '');
    const WET_VS = 'varying vec3 vRwP; varying vec3 vRwN; varying float vRwWet; varying float vRwSky;\n';
    const WET_VS_BODY = '\n#ifdef USE_INSTANCING\n  vRwP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\n  vRwP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif\n#ifdef USE_INSTANCING\n  vRwN = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);\n#else\n  vRwN = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);\n#endif\n#ifdef USE_COLOR\n#else\n#endif\nvRwWet = 1.0; vRwSky = 1.0;\n#if defined(vWetE) || defined(USE_COLOR)\n#endif\n';
    // vWetE / vLitS are already varyings on C62 materials; sample them in FS when present via a second body
    const WET_VS_BODY2 = 'vRwP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#ifdef USE_INSTANCING\n vRwP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#endif\n#ifdef USE_INSTANCING\n vRwN = normalize((modelMatrix * instanceMatrix * vec4(objectNormal, 0.0)).xyz);\n#else\n vRwN = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);\n#endif\n';
    const WET_FS = DEF + 'uniform float uRainWet; uniform vec3 uRainSky; uniform vec3 uRainSkyTop; uniform vec3 uRainSun; uniform vec3 uRainSunC; uniform float uRainDay; uniform float uTime;\n' +
      'varying vec3 vRwP; varying vec3 vRwN;\n';
    const WET_MAP = `
  if (uRainWet > 0.01) {
    float rwTop = step(0.72, vRwN.y);
    float rwEx = 1.0;
    #ifdef vWetE
    #endif
    float rw = uRainWet * rwTop;
    #ifdef USE_SHADOWMAP
    #endif
    float lum = dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11));
    vec3 sat = mix(vec3(lum), diffuseColor.rgb, 1.16);
    diffuseColor.rgb = mix(diffuseColor.rgb, sat * (1.0 - 0.18 * rw), rw);
  }`;
    const WET_FINAL = `
  if (uRainWet > 0.01) {
    vec3 rwN = normalize(vRwN);
    float rwTop = step(0.72, rwN.y);
    float rwEx = 1.0;
    float rw = uRainWet * rwTop * rwEx;
    if (rw > 0.01) {
      vec3 V = normalize(cameraPosition - vRwP);
#ifdef R1471_PUD
      float rwH1 = fract(sin(dot(floor(vRwP.xz * 0.025), vec2(127.1, 311.7))) * 43758.5453);
      float rwH2 = fract(sin(dot(floor(vRwP.xz * 0.025) + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
      float rwH3 = fract(sin(dot(floor(vRwP.xz * 0.025) + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      float rwH4 = fract(sin(dot(floor(vRwP.xz * 0.025) + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
      vec2 rwFf = fract(vRwP.xz * 0.025); rwFf = rwFf * rwFf * (3.0 - 2.0 * rwFf);
      float low = 1.0 - mix(mix(rwH1, rwH2, rwFf.x), mix(rwH3, rwH4, rwFf.x), rwFf.y);
      float n2 = fract(sin(dot(vRwP.xz * 0.11, vec2(269.5, 183.3))) * 43758.5453);
      float pud = smoothstep(0.42, 0.72, low) * smoothstep(0.35, 0.7, 0.5 + 0.5 * sin(vRwP.x * 0.21) * sin(vRwP.z * 0.19)) * rw * step(0.88, rwN.y);
#ifdef R1471_RIP
      vec2 q = vRwP.xz * 2.4; vec2 c = floor(q); vec2 f = fract(q) - 0.5;
      float ah = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453);
      float ph = fract(uTime * 0.85 + ah); vec2 d = f - (vec2(ah, fract(ah * 5.1)) - 0.5) * 0.35;
      float rr = length(d); float x = rr - ph * 0.42;
      float wv = sin(x * 58.0) * exp(-x * x * 480.0) * (1.0 - ph) * (1.0 - ph);
      rwN = normalize(vec3(-d.x / max(rr, 0.001) * wv * pud, 1.0, -d.y / max(rr, 0.001) * wv * pud));
#endif
      vec3 Vv = V; float ndv = max(dot(rwN, Vv), 0.0);
      float F = 0.05 + 0.95 * pow(1.0 - ndv, 5.0);
      vec3 Rd = reflect(-Vv, rwN);
      vec3 refl = mix(uRainSky, uRainSkyTop, smoothstep(0.0, 0.7, Rd.y));
      vec3 deep = vec3(0.04, 0.052, 0.062) * (0.4 + 0.6 * uRainDay);
      gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(deep, refl, F), pud * 0.88);
#else
      float pud = 0.0;
#endif
      vec3 H = normalize(uRainSun + V);
      float spec = pow(max(dot(rwN, H), 0.0), 200.0) * uRainDay * (0.45 * rw + 1.6 * pud);
      gl_FragColor.rgb += uRainSunC * spec;
    }
  }`;

    function injectStd(sh) {
      if (!sh || !sh.vertexShader || !sh.fragmentShader) return false;
      Object.assign(sh.uniforms, {uRainWet: uni.uRainWet, uRainSky: uni.uRainSky, uRainSkyTop: uni.uRainSkyTop, uRainSun: uni.uRainSun, uRainSunC: uni.uRainSunC, uRainDay: uni.uRainDay, uTime: uni.uTime});
      if (sh.vertexShader.indexOf('vRwP') >= 0) return true;
      if (sh.vertexShader.indexOf('#include <project_vertex>') < 0 || sh.fragmentShader.indexOf('#include <map_fragment>') < 0) return false;
      sh.vertexShader = WET_VS + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + WET_VS_BODY2);
      let f = WET_FS + sh.fragmentShader;
      // Use existing vWetE / vLitS when the C62 varyings are already in this shader
      const gate = (f.indexOf('vWetE') >= 0)
        ? 'float rw = uRainWet * step(0.72, vRwN.y) * vWetE * step(0.18, vLitS);'
        : 'float rw = uRainWet * step(0.72, vRwN.y);';
      const map = WET_MAP.replace('float rw = uRainWet * rwTop;', gate);
      f = f.replace('#include <map_fragment>', '#include <map_fragment>\n' + map);
      const fin = (f.indexOf('vWetE') >= 0)
        ? WET_FINAL.replace('float rwEx = 1.0;\n    float rw = uRainWet * rwTop * rwEx;', 'float rwEx = vWetE * step(0.18, vLitS);\n    float rw = uRainWet * rwTop * rwEx;')
        : WET_FINAL;
      if (f.indexOf('#include <tonemapping_fragment>') >= 0) f = f.replace('#include <tonemapping_fragment>', fin + '\n#include <tonemapping_fragment>');
      else f += fin;
      sh.fragmentShader = f; return true;
    }

    function wrapMat(m) {
      if (!m || m.userData.r1471 || m.transparent) return;
      if (!(m.isMeshPhongMaterial || m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isShaderMaterial)) return;
      if (m.userData && m.userData.tmat) return; // packed terrain is patched below
      m.userData.r1471 = 1;
      const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
      m.onBeforeCompile = function (sh, r) { if (typeof prev === 'function') prev.call(this, sh, r); try { injectStd(sh); U.sh = (U.sh || 0) + 1; } catch (e) { ERR(e); } };
      m.customProgramCacheKey = function () { return (typeof prevKey === 'function' ? prevKey.call(this) : (prevKey || '')) + 'r1471' + TIER; };
      m.needsUpdate = true;
    }

    if (WET_ON) {
      try { if (typeof BLOCK_MATS !== 'undefined' && BLOCK_MATS) for (const k in BLOCK_MATS) [].concat(BLOCK_MATS[k] || []).forEach(wrapMat); } catch (e) { ERR(e); }
      try { if (typeof matCache !== 'undefined' && matCache) for (const k in matCache) wrapMat(matCache[k]); } catch (_) {}
      // packed C79b terrain (the phone / Fast / Fancy path)
      try {
        const tm = WIN.__TA && __TA.mat;
        if (tm && tm.isShaderMaterial && tm.vertexShader && tm.fragmentShader && tm.vertexShader.indexOf('vRwP') < 0) {
          Object.assign(tm.uniforms, {uRainWet: uni.uRainWet, uRainSky: uni.uRainSky, uRainSkyTop: uni.uRainSkyTop, uRainSun: uni.uRainSun, uRainSunC: uni.uRainSunC, uRainDay: uni.uRainDay, uTime: uni.uTime});
          tm.vertexShader = 'varying vec3 vRwP; varying vec3 vRwN; varying float vRwWet; varying float vRwSky;\n' + tm.vertexShader.replace('void main() {', 'void main() {').replace('#include <fog_vertex>', '#include <fog_vertex>\n  vRwP = (modelMatrix * vec4(position, 1.0)).xyz;\n  vRwN = normalize((modelMatrix * vec4(normal, 0.0)).xyz);\n  vRwWet = wetE; vRwSky = litS;');
          const gateFinal = WET_FINAL.replace('float rwEx = 1.0;\n    float rw = uRainWet * rwTop * rwEx;', 'float rwEx = vRwWet * step(0.18, vRwSky);\n    float rw = uRainWet * rwTop * rwEx;');
          const mapC79 = `
  float rw = uRainWet * step(0.72, vRwN.y) * vRwWet * step(0.18, vRwSky);
  if (rw > 0.01) {
    float lum = dot(t.rgb, vec3(0.30, 0.59, 0.11));
    vec3 sat = mix(vec3(lum), t.rgb, 1.16);
    t.rgb = mix(t.rgb, sat * (1.0 - 0.18 * rw), rw);
  }`;
          const taHead = DEF + 'uniform float uRainWet; uniform vec3 uRainSky; uniform vec3 uRainSkyTop; uniform vec3 uRainSun; uniform vec3 uRainSunC; uniform float uRainDay; uniform float uTime;\nvarying vec3 vRwP; varying vec3 vRwN; varying float vRwWet; varying float vRwSky;\n';
          let tafs = tm.fragmentShader;
          if (tafs.indexOf('#include <common>') >= 0) tafs = tafs.replace('#include <common>', '#include <common>\n' + taHead);
          else tafs = taHead + tafs;
          tm.fragmentShader = tafs.replace('vec4 t = texture(uArr, vUvL);', 'vec4 t = texture(uArr, vUvL);' + mapC79)
              .replace('gl_FragColor = vec4(t.rgb * (vDif + vEm), 1.0);', 'gl_FragColor = vec4(t.rgb * (vDif + vEm), 1.0);' + gateFinal);
          tm.needsUpdate = true; U.ta = 1;
        }
      } catch (e) { ERR(e); }
    }

    // ---------- per frame: wrap updateWeather after 1440 ----------
    let wet = 0, lastCx = 0, lastCz = 0, lastCt = 0;
    const WARM = new THREE.Color(1.0, 0.74, 0.52), COLD = new THREE.Color(0.55, 0.66, 0.88), tmpC = new THREE.Color();
    const sv = new THREE.Vector3();
    const uw = (typeof updateWeather === 'function') ? updateWeather : null;
    if (!uw) { U.err = U.err || 'no updateWeather'; }
    else updateWeather = function (dt) {
      const r = uw.apply(this, arguments);
      try {
        const fdt = Math.min(dt || 0.016, 0.1);
        const ru = getUni();
        if (ru && ru.uTime) uni.uTime.value = ru.uTime.value;
        else uni.uTime.value += fdt;
        const snowy = !!(WIN.__snowWx && __snowWx());
        const c = WIN.__c164, on = !!(R0 && R0.on) && !snowy && !WIN.__noRain1440;
        const dk = (WIN.__c216 ? __c216.deep : (typeof caveK === 'number' ? caveK : 0)) || 0;
        const dim = typeof DIM !== 'undefined' && DIM.cur;
        const raining = on && !dim && dk < 0.55;
        if (!WIN.__rainWetHold) wet = raining ? Math.min(1, wet + fdt / 20) : Math.max(0, wet - fdt / 20);
        else if (typeof WIN.__rainWetHold === 'number') wet = WIN.__rainWetHold;
        uni.uRainWet.value = dim ? 0 : wet; U.wet = Math.round(wet * 1000) / 1000;
        // undo the 1440 1.35x wet push so the existing C62/C79 darken stays in its designed 0..1 range
        try { if (WIN.__wetU && !dim && typeof __wetLvl === 'function') WIN.__wetU.value = __wetLvl(); } catch (_) {}

        const fc = scene.fog ? scene.fog.color : null;
        const lit = 0.35 + 0.65 * Math.max(0, Math.min(1, typeof daylight === 'number' ? daylight : 1));
        uni.uLight.value = lit; uni.uRainDay.value = lit;
        if (fc) { uni.uRainSky.value.copy(fc).lerp(tmpC.set(1, 1, 1), 0.18); uni.uFogCol.value.copy(fc); if (scene.fog.near) { uni.uFogNear.value = scene.fog.near; uni.uFogFar.value = scene.fog.far; } }
        try { if (typeof skyUniforms !== 'undefined' && skyUniforms.top) uni.uRainSkyTop.value.copy(skyUniforms.top.value); } catch (_) {}
        try { if (typeof sunL !== 'undefined' && sunL.position) { sv.copy(sunL.position).normalize(); uni.uRainSun.value.copy(sv); if (sunL.color) uni.uRainSunC.value.copy(sunL.color); } } catch (_) {}

        // drop tint: start from 1440's fog-lit colour, then warm at sunset / cold at night (never flat grey)
        if (ru && ru.uCol) {
          const p = (typeof dayClock === 'number' && typeof CYCLE === 'number' && CYCLE) ? dayClock / CYCLE : 0.3;
          const suns = (p > 0.42 && p < 0.62) || p > 0.88 || p < 0.12;
          const night = p > 0.72 || p < 0.18;
          tmpC.copy(ru.uCol.value);
          if (suns) tmpC.lerp(WARM, 0.38);
          else if (night) tmpC.lerp(COLD, 0.42);
          ru.uCol.value.copy(tmpC); uni.uCol.value.copy(tmpC);
          if (ru.uK) uni.uK.value = ru.uK.value;
          if (ru.uWind) uni.uWind.value.copy(ru.uWind.value);
          if (ru.uLight) uni.uLight.value = ru.uLight.value;
        }

        // camera-motion stretch
        try {
          const cx = camera.position.x, cz = camera.position.z, now = (typeof performance !== 'undefined' ? performance.now() : 0);
          const ds = Math.hypot(cx - lastCx, cz - lastCz), dtt = Math.max(0.001, (now - lastCt) / 1000);
          uni.uCamMove.value = Math.min(0.65, (ds / dtt) * 0.035);
          lastCx = cx; lastCz = cz; lastCt = now;
        } catch (_) {}

        if (farMesh) {
          farMesh.visible = raining && wet > 0.02;
          if (farMesh.visible && typeof camera !== 'undefined') { farMesh.position.set(camera.position.x, camera.position.y, camera.position.z); U.far = 1; }
          else U.far = 0;
        }
        if (splMesh) { splMesh.visible = raining || splN > 0; U.splashes = NSPL; }
        U.near = (R0 && R0.drops) || 0; U.on = !!(R0 && R0.on);

        // shader puddles tint block tops; keep the 1440 puddle quads too so pools still show through 3D grass
        // (old hide path: set window.__hidePuddle1440 = 1 to hide the quads)
        if (PUD_ON && WIN.__hidePuddle1440 && raining && R0 && R0.meshes && R0.meshes.puddles) { try { R0.meshes.puddles.visible = false; } catch (_) {} }

        if (gmistMesh) {
          const heavy = raining && weather && (weather.type === 'heavy' || weather.type === 'thunder');
          const mk = heavy ? Math.min(1, wet * 1.1) * (1 - dk) : 0;
          uni.uMist.value = mk;
          gmistMesh.visible = mk > 0.04;
          U.gmist = gmistMesh.visible ? NM : 0;
          if (gmistMesh.visible && (gmistT -= fdt) <= 0) {
            gmistT = 2.2;
            for (let i = 0; i < NM; i++) {
              const a = Math.random() * 6.2832, rr = 8 + Math.random() * 18, x = P.x + Math.cos(a) * rr, z = P.z + Math.sin(a) * rr;
              let top = P.y;
              try { if (typeof colTop === 'function') top = Math.abs(colTop(Math.floor(x), Math.floor(z))); } catch (_) {}
              gP[i * 4] = x; gP[i * 4 + 1] = top + 0.4; gP[i * 4 + 2] = z; gP[i * 4 + 3] = 0.2 + Math.random();
            }
            gmistMesh.geometry.attributes.aM.needsUpdate = true;
          }
        }
      } catch (e) { ERR(e); }
      return r;
    };

    U.info = () => ({on: U.on, wet: U.wet, far: U.far, streak: U.streak, splashes: U.splashes, gmist: U.gmist, near: U.near, tier: U.tier, ta: U.ta || 0, sh: U.sh || 0, cap: WIN.__rainNearCap1471 || 0, err: U.err, off: U.off || 0});
  } catch (e) { ERR(e); }
})(window);
