/* ===================== GLX-REAL1460 (v1.2.159-realism, fixes in v1.2.161-realism): golden-hour atmosphere, stone relief, heather and pine needles.
   Everything here is drawing only: no block, world, save or gameplay change, and no old code is removed.
   1) Atmosphere (Fancy, Realistic, Photo-real): a warm glow in the air towards the sun (forward scattering, strongest at
      sunrise and sunset), low valley mist that settles below the hills near the waterline (it drifts slowly on
      Realistic and Photo-real), and a mild golden-hour grade that leaves whites alone. It is a few lines added to the end
      of the shaders the land, plants and water already use, so there is no extra render pass, render target or
      post-processing. Caves, other realms and night switch it off.
   2) Relief (Photo-real, and Realistic on computers and TVs): block faces get surface relief from their own texture
      (three.js bump mapping from the existing block image, no new texture memory), so stone, cobble, bark and turf catch
      the low sun.
   3) Heather (Realistic and Photo-real): purple heather clumps (crossed cut-out cards, wind sway, fade out with distance)
      grow on top of heather blocks near you and spill onto the grass next to them. Separate code from the 3D grass.
   4) Pine needles (Realistic and Photo-real): pine and spruce leaf blocks stay solid blocks with the same texture; their
      open sides get hanging needle sprigs (cut-out cards from the Poly Haven fir twig, CC0) so the trees read as layered
      feathery pines instead of cubes. Lit like the land, sway in the wind, fade with distance.
   5) Shadow fill (v1.2.161, Realistic and Photo-real): block faces turned away from the sun and blocks in shadow were pitch
      black at sunset, because the game's 30% minimum light (uLMin) only exists in the Fancy texture-array shader; Realistic
      and Photo-real draw blocks with the standard three.js materials, which had no floor. Faces now get a soft warm/cool
      bounce fill (cool from the sky above, warm from the ground below) and never drop under the game's minimum light
      (__lminU, the same value Fancy uses, so caves behave exactly as on Fancy). Off: window.__noReal1460Fill.
   6) Sky (v1.2.161): the sunset photo was stretched into a smeary cone towards the zenith with a seam. It now fades into a
      smooth zenith colour (the photo's own average top colour) well before the top, and on WebGL2 it is sampled with
      seam-free texture gradients, slightly softened to calm the grain. Off: window.__noReal1460Sky.
   Fast graphics and Performance mode get none of this. On phones Fancy is left exactly as it was (atmosphere starts at
   Realistic), and Realistic gets smaller decoration rings and no relief.
   Assets: assets/realism/ (about 30 KB, see assets/realism/CREDITS.md). If they fail to load, a small painted fallback
   is used. Off switches (set before load): window.__noReal1460 = 1 (everything) or localStorage glen_real1460 = 'off';
   parts: window.__noReal1460Atmo, __noReal1460Bump, __noReal1460Heather, __noReal1460Pine. ===================== */
(function real1460(WIN) {
  const U = WIN.__real1460 = {err: null, tier: '', atmo: 0, wrapped: 0, bump: 0, heather: 0, pine: 0, scans: 0, ms: 0, tex: {}};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && (e.stack || e.message) || e).slice(0, 260); };
  try { if (WIN.__noReal1460 || localStorage.getItem('glen_real1460') === 'off') { U.off = 1; return; } } catch (_) {}
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof camera === 'undefined') { U.err = 'no scene'; return; }
  const G = typeof GFX !== 'undefined' ? GFX : 'fancy', PF = typeof PERF !== 'undefined' && PERF;
  if (PF || G === 'fast') { U.tier = 'off'; return; }
  const REAL = G === 'realistic' || G === 'photo';
  const touch = typeof touchMode !== 'undefined' && !!touchMode;
  const lowMem = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4;
  const PHONE = touch || lowMem || (typeof QUALITY !== 'undefined' && QUALITY === 'phone');
  /* no new cost on phones at Fancy (the phone is already near its frame budget): the atmosphere starts at Realistic there.
     window.__real1460Force = 1 before load turns the Fancy atmosphere on anyway. */
  if (!REAL && PHONE && !WIN.__real1460Force) { U.tier = 'off-phone-fancy'; return; }
  const TIER = U.tier = REAL ? (PHONE ? 'real-phone' : 'real') : 'mid';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- shared uniforms (one set of objects for every patched material) ---------- */
  const UA = {value: new THREE.Vector4(0, 0, 0, 0)};      /* x scatter, y mist, z time, w golden grade */
  const US = {value: new THREE.Vector4(0, 0.3, 1, 48)};   /* xyz sun direction, w mist top (world y) */
  const UC = {value: new THREE.Vector4(0, 0, 0, 38)};     /* xyz camera position, w mist floor (world y) */
  const UW = {value: new THREE.Color(0, 0, 0)};           /* warm scatter colour */
  const UM = {value: new THREE.Color(0.7, 0.7, 0.75)};    /* mist colour */
  const UF = {value: new THREE.Vector4(0, 0.3, 0, 0)};     /* x bounce fill strength, y minimum light */
  const UK = {value: new THREE.Color(0.55, 0.65, 0.85)};  /* fill from the sky (faces looking up) */
  const UB = {value: new THREE.Color(0.5, 0.38, 0.25)};   /* bounce from the ground (faces looking down) */
  const FILL = REAL && !WIN.__noReal1460Fill;
  U.uni = {UA, US, UC, UW, UM, UF, UK, UB};

  /* vR60D: offset from the camera that is drawing (from the real view matrix, so the first-person hand and menu
     previews, which draw with their own cameras close up, get no mist or haze); vR60P: world position for the mist height */
  const VS_DECL = 'varying vec3 vR60P; varying vec3 vR60D;\n';
  const VS_BODY = '\n#ifdef USE_INSTANCING\n  vR60P = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\n#else\n  vR60P = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#endif\n  vR60D = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n';
  const FS_DECL = 'uniform vec4 uR60A; uniform vec4 uR60S; uniform vec4 uR60C; uniform vec3 uR60W; uniform vec3 uR60M; varying vec3 vR60P; varying vec3 vR60D;\n#ifdef R60_FILL\nuniform vec4 uR60F; uniform vec3 uR60K; uniform vec3 uR60B;\n#endif\n';
  const FS_BODY = [
    '#ifdef R60_FILL',
    '  {',
    '    vec3 alb60 = diffuseColor.rgb;',
    '#ifdef R60_NRM',
    '    vec3 nW60 = (vec4(normal, 0.0) * viewMatrix).xyz; nW60 *= inversesqrt(max(dot(nW60, nW60), 1e-6));',
    '    float away60 = 1.0 - clamp(dot(nW60, uR60S.xyz) * 1.6 + 0.15, 0.0, 1.0);',
    '    vec3 fl60 = mix(uR60B, uR60K, 0.5 + 0.5 * nW60.y) * (uR60F.x * (0.35 + 0.65 * away60));',
    '    gl_FragColor.rgb += linearToOutputTexel(vec4(alb60 * fl60, 1.0)).rgb;',
    '#endif',
    '    gl_FragColor.rgb = max(gl_FragColor.rgb, linearToOutputTexel(vec4(alb60 * uR60F.y, 1.0)).rgb);',
    '  }',
    '#endif',
    '  if (uR60A.x + uR60A.y + uR60A.w > 0.0005) {',
    '    vec3 dv60 = vR60D; float ds60 = length(dv60); vec3 vd60 = dv60 / max(ds60, 0.001);',
    '    float mu60 = max(dot(vd60, uR60S.xyz), 0.0);',
    '    float l60 = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));',
    '    gl_FragColor.rgb *= mix(vec3(1.0), vec3(1.07, 0.985, 0.88), uR60A.w * (1.0 - smoothstep(0.62, 0.92, l60)));',
    '    float sc60 = (pow(mu60, 6.0) * 0.6 + pow(mu60, 40.0) * 0.55) * smoothstep(5.0, 80.0, ds60) * uR60A.x;',
    '    gl_FragColor.rgb += uR60W * sc60;',
    '    float hk60 = clamp((uR60S.w - vR60P.y) / max(uR60S.w - uR60C.w, 1.0), 0.0, 1.0);',
    '    float m60 = hk60 * hk60 * smoothstep(3.0, 64.0, ds60) * uR60A.y;',
    '#ifdef R60_DRIFT',
    '    m60 *= 0.7 + 0.3 * (0.5 + 0.5 * sin(vR60P.x * 0.043 + uR60A.z * 0.09) * sin(vR60P.z * 0.057 - uR60A.z * 0.06 + vR60P.x * 0.011));',
    '#endif',
    '    gl_FragColor.rgb = mix(gl_FragColor.rgb, uR60M + uR60W * pow(mu60, 4.0) * 0.5, clamp(m60, 0.0, 0.82));',
    '  }'
  ].join('\n');
  function inject(sh) {
    if (!sh || !sh.vertexShader || !sh.fragmentShader) return false;
    if (sh.fragmentShader.indexOf('vR60P') >= 0) return true;
    const vs = sh.vertexShader, fs = sh.fragmentShader;
    if (vs.indexOf('#include <project_vertex>') < 0 || vs.indexOf('transformed') < 0 && vs.indexOf('#include <begin_vertex>') < 0) return false;
    const end = fs.lastIndexOf('}');
    if (end < 0 || fs.indexOf('void main') < 0) return false;
    sh.uniforms.uR60A = UA; sh.uniforms.uR60S = US; sh.uniforms.uR60C = UC; sh.uniforms.uR60W = UW; sh.uniforms.uR60M = UM;
    /* shadow fill only where the lit material has a diffuse colour (Phong blocks get the directional bounce, Lambert plants the floor) */
    const phong = fs.indexOf('#define PHONG') >= 0, lamb = vs.indexOf('#define LAMBERT') >= 0 || fs.indexOf('vIndirectFront') >= 0;   /* other patches prepend lines, so search anywhere */
    let fdef = '';
    if (FILL && (phong || lamb) && fs.indexOf('diffuseColor') >= 0) { fdef = '#define R60_FILL\n' + (phong ? '#define R60_NRM\n' : ''); sh.uniforms.uR60F = UF; sh.uniforms.uR60K = UK; sh.uniforms.uR60B = UB; }
    sh.vertexShader = VS_DECL + vs.replace('#include <project_vertex>', '#include <project_vertex>' + VS_BODY);
    sh.fragmentShader = fdef + (REAL ? '#define R60_DRIFT\n' : '') + FS_DECL + fs.slice(0, end) + '\n' + FS_BODY + '\n' + fs.slice(end);
    return true;
  }
  U.inject = inject; U.FS_BODY = FS_BODY; U.VS_BODY = VS_BODY;

  const ATMO = !WIN.__noReal1460Atmo;
  const done = new WeakSet();
  function wrap(m) {
    if (!m || !m.isMaterial) return;
    if (m.userData && (m.userData.g1435 || m.userData.r60skip)) return;   /* the 3D grass belongs to its own code */
    const okType = m.isMeshPhongMaterial || m.isMeshLambertMaterial || m.isMeshBasicMaterial || (m.isShaderMaterial && m.userData && m.userData.tmat);
    if (!okType) return;
    if (!done.has(m)) {
      done.add(m);
      const prev = m.onBeforeCompile;
      m.onBeforeCompile = function (sh, r) { if (typeof prev === 'function') prev.call(this, sh, r); try { inject(sh); } catch (e) { ERR('inject', e); } };
      U.wrapped++;
      m.userData.r60 = 1;
    }
    /* other patches may set their own cache key later; keep ours on the end so programs are never shared wrongly */
    const k = m.customProgramCacheKey;
    if (!(k && k.r60)) {
      const f = function () { return (k ? k.call(this) : '') + '|r60' + TIER; }; f.r60 = 1;
      m.customProgramCacheKey = f; m.needsUpdate = true;
    }
  }
  function sweep() {
    if (!ATMO) return;
    try {
      if (typeof matCache !== 'undefined' && matCache) for (const k in matCache) { const m = matCache[k]; if (m && !m.transparent || k === 'water') wrap(m); }
      if (typeof PLANT_MATS !== 'undefined' && PLANT_MATS) for (const k in PLANT_MATS) [].concat(PLANT_MATS[k] || []).forEach(wrap);
      if (typeof BLOCK_MATS !== 'undefined' && BLOCK_MATS) for (const k in BLOCK_MATS) [].concat(BLOCK_MATS[k] || []).forEach(m => { if (m && !m.transparent) wrap(m); });
      if (typeof waterMat !== 'undefined' && waterMat) wrap(waterMat);
      if (WIN.__TA && __TA.mat) wrap(__TA.mat);
      for (const m of fmats) wrap(m);
      U.atmo = 1;
    } catch (e) { ERR('sweep', e); }
  }

  /* ---------- 2) relief from the block's own texture ---------- */
  const BUMP = !WIN.__noReal1460Bump && REAL && !PHONE;   /* 3 extra texture reads per pixel: never on phones */
  const bumped = new WeakSet();
  function bump() {
    if (!BUMP || typeof matCache === 'undefined' || !matCache) return;
    try {
      const skip = {water: 1, lava: 1, glass: 1, ice: 1};
      for (const k in matCache) {
        const m = matCache[k];
        if (!m || bumped.has(m) || skip[k] || !m.isMeshPhongMaterial || m.transparent || !m.map || m.bumpMap || m.normalMap || (m.alphaTest > 0)) continue;
        bumped.add(m); m.bumpMap = m.map; m.bumpScale = G === 'photo' ? 0.006 : 0.0045;   /* v1.2.161: was 0.014 / 0.011, read as grain */ m.needsUpdate = true; U.bump++;
      }
    } catch (e) { ERR('bump', e); }
  }

  /* ---------- per-frame atmosphere values (after the sky code has set fog and sun) ---------- */
  const WARM_D = new THREE.Color(1.0, 0.52, 0.2), WARM_N = new THREE.Color(1.0, 0.9, 0.72), tc = new THREE.Color(), sd = new THREE.Vector3();
  let t0 = performance.now();
  function frame() {
    try {
      const now = performance.now(); UA.value.z = ((now - t0) / 1000) % 10000;
      UC.value.set(camera.position.x, camera.position.y, camera.position.z, UC.value.w);
      const dimOn = typeof DIM !== 'undefined' && DIM && DIM.cur;
      const cave = Math.max(typeof caveK === 'number' ? caveK : 0, typeof caveL === 'number' ? caveL : 0, (WIN.__c131 && __c131.uk) || 0);
      const wd = (typeof weather !== 'undefined' && weather && typeof weather.dark === 'number') ? weather.dark : 0;
      const day = clamp(typeof daylight === 'number' ? daylight : 1, 0, 1);
      let dusk = 0; try { const ph = WIN.__sky1312 && __sky1312.sky && __sky1312.sky.ph; if (ph) dusk = clamp(ph.dusk, 0, 1); } catch (_) {}
      let under = false; try { if (typeof getB === 'function' && typeof T !== 'undefined') under = getB(Math.floor(camera.position.x), Math.floor(camera.position.y), Math.floor(camera.position.z)) === T.WATER; } catch (_) {}
      if (typeof skyUniforms !== 'undefined' && skyUniforms && skyUniforms.sunDir) sd.copy(skyUniforms.sunDir.value); else sd.set(0, 1, 0);
      if (sd.lengthSq() < 1e-6) sd.set(0, 1, 0); sd.normalize();
      const sunUp = clamp((sd.y + 0.08) / 0.2, 0, 1);
      const live = (!dimOn && !under && typeof started !== 'undefined' && started) ? (1 - clamp(cave * 1.6, 0, 1)) : 0;
      const clear = 1 - clamp(wd * 1.3, 0, 1);
      US.value.set(sd.x, sd.y, sd.z, US.value.w);
      tc.copy(WARM_N).lerp(WARM_D, dusk);
      const sk = live * clear * sunUp * Math.max(day, dusk) * (0.16 + 0.42 * dusk) * (REAL ? 1 : 0.8);
      UW.value.copy(tc).multiplyScalar(1);
      UA.value.x = sk;
      UA.value.w = live * clear * dusk * (REAL ? 0.85 : 0.6);
      /* mist settles just above the waterline; a little thicker and higher at sunrise and sunset */
      let sea = 40; try { if (typeof WIN.__seaNow === 'function') sea = +WIN.__seaNow() || 40; } catch (_) {}
      UC.value.w = sea - 3; US.value.w = sea + 7 + 5 * dusk;
      UA.value.y = live * (REAL ? 0.5 : 0.32) * (0.75 + 0.5 * dusk) * (0.55 + 0.45 * Math.max(day, dusk));
      if (scene.fog && scene.fog.color) { UM.value.copy(scene.fog.color).lerp(tc, 0.18 * dusk); const l = UM.value.r * 0.3 + UM.value.g * 0.59 + UM.value.b * 0.11; UM.value.lerp(tc.setRGB(l, l, l), 0.25).multiplyScalar(1.04); }
      /* shadow fill: warm-cool bounce while the sky is lit, minimum light always (same value as Fancy's uLMin) */
      let lmin = 0.3; try { if (WIN.__lminU) { const v = +__lminU.value; if (v >= 0) lmin = v; } } catch (_) {}
      UF.value.x = (dimOn ? 0 : 1) * (1 - clamp(cave * 1.6, 0, 1)) * (0.2 + 0.12 * dusk) * Math.max(day, dusk) * (1 - 0.4 * clamp(wd, 0, 1));
      UF.value.y = lmin;
      UK.value.setRGB(0.5, 0.6, 0.82).lerp(tc.setRGB(0.62, 0.46, 0.62), dusk);
      UB.value.setRGB(0.52, 0.42, 0.28).lerp(tc.setRGB(0.66, 0.38, 0.2), dusk);
      U.k = [+UA.value.x.toFixed(3), +UA.value.y.toFixed(3), +UA.value.w.toFixed(3), +UF.value.x.toFixed(3), +UF.value.y.toFixed(3)];
    } catch (e) { ERR('frame', e); }
  }

  /* ---------- 3 + 4) decoration: heather clumps and pine needle sprigs ---------- */
  const FOL = REAL && !(WIN.__noReal1460Heather && WIN.__noReal1460Pine);
  const fmats = [];
  const FU = {uT: {value: 0}, uCam: {value: new THREE.Vector3()}};
  function texLoad(url, fallback, key) {
    const t = new THREE.Texture(fallback()); t.needsUpdate = true; U.tex[key] = 'fallback';
    try {
      new THREE.TextureLoader().load(url, lt => { t.image = lt.image; t.needsUpdate = true; U.tex[key] = 'asset'; }, undefined, () => { U.tex[key] = 'fallback (load failed)'; });
    } catch (e) { ERR('tex', e); }
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    try { const ref = typeof texCache !== 'undefined' && texCache && texCache.grass_side; if (ref && ref.encoding !== undefined) t.encoding = ref.encoding; } catch (_) {}
    return t;
  }
  function paintHeather() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    let s = 1460; const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < 26; i++) { const x = 8 + R() * 112, top = 16 + R() * 60; g.strokeStyle = '#3a3422'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 128); g.lineTo(x + (R() - 0.5) * 8, top); g.stroke();
      for (let k = 0; k < 9; k++) { const y = top + k * (64 - top / 2) / 9; g.fillStyle = ['#7a3e80', '#944e96', '#a860a8', '#683470'][(R() * 4) | 0]; g.beginPath(); g.arc(x + (R() - 0.5) * 6, y, 1.6 + R() * 1.4, 0, 7); g.fill(); } }
    return c;
  }
  function paintPine() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.strokeStyle = '#2b4a2a'; g.lineWidth = 1.2;
    for (let a = 0; a < 2; a++) { const cx = 64 + a * 128; g.beginPath(); g.moveTo(cx, 128); g.lineTo(cx, 6); g.stroke();
      for (let y = 10; y < 124; y += 3) { const w = 6 + (y / 128) * 44; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx - w, y - 10); g.moveTo(cx, y); g.lineTo(cx + w, y - 10); g.stroke(); } }
    return c;
  }
  const LC = new THREE.Color(1, 1, 1), lt = new THREE.Color(), dv = new THREE.Vector3(); let lights = [], lsc = 0;
  function sceneLight() {
    try {
      if (!lights.length || ++lsc > 60) { lsc = 0; lights = []; scene.traverse(o => { if (o.isAmbientLight || o.isHemisphereLight || o.isDirectionalLight) lights.push(o); }); }
      LC.setRGB(0, 0, 0);
      for (const o of lights) {
        if (!o.visible || !o.intensity) continue;
        if (o.isDirectionalLight) { dv.copy(o.position); if (o.target) dv.sub(o.target.position); const l = dv.length() || 1; LC.add(lt.copy(o.color).multiplyScalar(o.intensity * (0.35 + 0.65 * Math.max(0, dv.y / l)))); }
        else LC.add(lt.copy(o.color).multiplyScalar(o.intensity));
      }
      const m = 0.82; LC.setRGB(Math.min(2.2, LC.r * m), Math.min(2.2, LC.g * m), Math.min(2.2, LC.b * m));
      const lmin = (WIN.__lminU && +__lminU.value) || 0.3;   /* never darker than the game's minimum block light */
      if (LC.r + LC.g + LC.b < lmin * 3) LC.setScalar(lmin);
      for (const mt of fmats) mt.color.copy(LC);
    } catch (e) { ERR('light', e); }
  }
  function cardMat(tex, far, sway, kind) {
    const m = new THREE.MeshBasicMaterial({map: tex, alphaTest: 0.5, side: THREE.DoubleSide, transparent: false, depthWrite: true});
    const uFar = {value: far};
    m.userData.r60fol = kind;
    m.onBeforeCompile = sh => {
      sh.uniforms.uT = FU.uT; sh.uniforms.uCam = FU.uCam; sh.uniforms.uFar = uFar;
      sh.vertexShader = 'uniform float uT; uniform vec3 uCam; uniform float uFar; varying float vF60;\n' + sh.vertexShader.replace('#include <project_vertex>', [
        'vec4 wp60 = vec4(transformed, 1.0); vec3 o60 = vec3(0.0);',
        '#ifdef USE_INSTANCING', 'wp60 = instanceMatrix * wp60; o60 = instanceMatrix[3].xyz;', '#endif',
        'float fd60 = 1.0 - smoothstep(uFar - 4.0, uFar, distance(o60.xz, uCam.xz));',
        'wp60.xyz = o60 + (wp60.xyz - o60) * fd60;',
        'float w60 = uv.y * uv.y * ' + sway.toFixed(3) + ';',
        'float ph60 = uT * 1.25 + dot(o60.xz, vec2(0.21, 0.17));',
        'wp60.xz += vec2(0.8, 0.6) * (sin(ph60) * 0.6 + sin(ph60 * 2.3 + o60.y) * 0.25 + 0.35) * w60;',
        'vF60 = 0.55 + 0.45 * uv.y;',
        'vec4 mvPosition = modelViewMatrix * wp60;',
        'gl_Position = projectionMatrix * mvPosition;',
        'vec3 transformed60 = wp60.xyz;'
      ].join('\n'));
      sh.fragmentShader = 'varying float vF60;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= vF60;');
      /* the atmosphere needs the world position of the swayed card: instanced world position, set here */
      if (ATMO) {
        sh.uniforms.uR60A = UA; sh.uniforms.uR60S = US; sh.uniforms.uR60C = UC; sh.uniforms.uR60W = UW; sh.uniforms.uR60M = UM;
        sh.vertexShader = VS_DECL + sh.vertexShader.replace('vec3 transformed60 = wp60.xyz;', 'vR60P = (modelMatrix * wp60).xyz; vR60D = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;');
        const fs = sh.fragmentShader, end = fs.lastIndexOf('}');
        sh.fragmentShader = (REAL ? '#define R60_DRIFT\n' : '') + FS_DECL + fs.slice(0, end) + '\n' + FS_BODY + '\n' + fs.slice(end);
      } else sh.vertexShader = sh.vertexShader.replace('vec3 transformed60 = wp60.xyz;', '');
    };
    m.customProgramCacheKey = () => 'r60' + kind + (ATMO ? 'a' : '') + TIER;
    m.userData.r60skip = 1;   /* already carries the atmosphere itself */
    fmats.push(m);
    return m;
  }
  /* heather: three crossed cards per clump (an unindexed star, 6 triangles) */
  function starGeo(w, h, n) {
    const P = [], UV = [];
    for (let i = 0; i < n; i++) { const a = i * Math.PI / n, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2;
      P.push(-c, 0, -s, c, 0, s, c, h, s, -c, 0, -s, c, h, s, -c, h, -s); UV.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); return g;
  }
  /* pine sprig: one card hanging from its top edge (y = 0) down to y = -1, the sprig's stem at the top, tips below.
     Two variants side by side in the atlas: u 0-0.5 and 0.5-1, picked per instance by mirroring x. */
  function sprigGeo() {
    const P = [-0.62, -1.05, 0, 0.62, -1.05, 0, 0.62, 0.12, 0, -0.62, -1.05, 0, 0.62, 0.12, 0, -0.62, 0.12, 0];
    const UV = [0, 1, 0.5, 1, 0.5, 0, 0, 1, 0.5, 0, 0, 0];   /* uv.y = 1 at the tips (they sway), 0 at the stem */
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); return g;
  }
  const CFG = PHONE ? {HR: 14, HMAX: 900, PR: 16, PMAX: 900, PY: 18} : {HR: 24, HMAX: 2600, PR: 26, PMAX: 2600, PY: 26};
  U.cfg = CFG;
  let hMesh = null, pMesh = null, pMesh2 = null;
  function buildFol() {
    if (hMesh || pMesh) return true;
    const base = 'assets/realism/';
    if (!WIN.__noReal1460Heather) {
      const ht = texLoad(base + 'heather_clump.webp', paintHeather, 'heather');
      hMesh = new THREE.InstancedMesh(starGeo(1.0, 0.8, 3), cardMat(ht, CFG.HR, 0.09, 'h'), CFG.HMAX);
    }
    if (!WIN.__noReal1460Pine) {
      const pt = texLoad(base + 'pine_sprigs.webp', paintPine, 'pine');
      const pm = cardMat(pt, CFG.PR, 0.05, 'p');
      pMesh = new THREE.InstancedMesh(sprigGeo(), pm, CFG.PMAX);
      /* second atlas cell: same geometry with u shifted by 0.5 */
      const g2 = sprigGeo(); const uv = g2.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + 0.5);
      pMesh2 = new THREE.InstancedMesh(g2, pm, CFG.PMAX >> 1);
    }
    for (const im of [hMesh, pMesh, pMesh2]) { if (!im) continue; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; im.userData.c81 = 1; im.userData.r60 = 1;
      im.onBeforeRender = (r, sc, cam) => { FU.uT.value = UA.value.z; try { FU.uCam.value.setFromMatrixPosition(cam.matrixWorld); } catch (_) {} }; }
    WIN.__r60heather = hMesh; WIN.__r60pine = pMesh; WIN.__r60pine2 = pMesh2;
    return true;
  }
  const hsh = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(z, 668265263) + Math.imul(y, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), SC = new THREE.Vector3();
  function setI(im, n, px, py, pz, ry, rx, sx, sy) {
    E.set(rx, ry, 0, 'YXZ'); Q.setFromEuler(E); V.set(px, py, pz); SC.set(sx, sy, sx); M4.compose(V, Q, SC); M4.toArray(im.instanceMatrix.array, n * 16);
  }
  function scanHeather() {
    if (!hMesh) return;
    const HE = T.HEATHER, GR = T.GRASS, px = Math.floor(P.x), pz = Math.floor(P.z), py = Math.floor(P.y), R = CFG.HR + 2;
    const top = (x, z) => { for (let y = Math.min(H - 3, py + 10); y >= Math.max(1, py - 16); y--) { const b = world[(x * H + y) * D + z]; if (b !== 0) return [b, y]; } return null; };
    let n = 0;
    for (let dx = -R; dx <= R && n < CFG.HMAX; dx++) for (let dz = -R; dz <= R && n < CFG.HMAX; dz++) {
      if (dx * dx + dz * dz > R * R) continue;
      const x = px + dx, z = pz + dz; if (x < 2 || z < 2 || x >= W - 2 || z >= D - 2) continue;
      const t = top(x, z); if (!t) continue; const [b, y] = t;
      let k = 0;
      if (b === HE) k = 0.92;
      else if (b === GR) { const a = top(x + 1, z), c = top(x - 1, z), d = top(x, z + 1), e = top(x, z - 1); let nb = 0; for (const q of [a, c, d, e]) if (q && q[0] === HE) nb++; k = nb ? 0.22 + 0.14 * nb : 0; }
      if (!k || hsh(x, 7, z) > k) continue;
      if (world[(x * H + y + 1) * D + z] !== 0) continue;
      const s = 0.8 + 0.45 * hsh(x, 3, z), h = 0.75 + 0.6 * hsh(z, 5, x);
      setI(hMesh, n, x + 0.5 + (hsh(x, 1, z) - 0.5) * 0.3, y + 1, z + 0.5 + (hsh(x, 2, z) - 0.5) * 0.3, hsh(x, 4, z) * 6.283, 0, s, h); n++;
    }
    hMesh.count = n; hMesh.instanceMatrix.needsUpdate = true; U.heather = n;
  }
  /* pine faces: +x, -x, +z, -z sides with air next to them */
  const SIDES = [[1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2], [0, 1, 0], [0, -1, Math.PI]];
  function scanPine() {
    if (!pMesh) return;
    const LV = [146]; try { if (T.PINELEAVES && LV.indexOf(T.PINELEAVES) < 0) LV.push(T.PINELEAVES); if (T.JUNIPERLEAVES) LV.push(T.JUNIPERLEAVES); } catch (_) {}
    const isL = b => b === LV[0] || b === LV[1] || b === LV[2];
    const px = Math.floor(P.x), pz = Math.floor(P.z), py = Math.floor(P.y), R = CFG.PR + 2;
    let n = 0, n2 = 0; const max2 = CFG.PMAX >> 1;
    const y0 = Math.max(1, py - 12), y1 = Math.min(H - 2, py + CFG.PY);
    for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
      if (dx * dx + dz * dz > R * R) continue;
      const x = px + dx, z = pz + dz; if (x < 2 || z < 2 || x >= W - 2 || z >= D - 2) continue;
      const col = (x * H) * D + z;
      for (let y = y0; y <= y1; y++) {
        const b = world[col + y * D]; if (!isL(b)) continue;
        for (let s = 0; s < 4; s++) {
          const S = SIDES[s], nb = world[((x + S[0]) * H + y) * D + z + S[1]]; if (nb !== 0) continue;
          const hv = hsh(x * 4 + s, y, z);
          if (hv > 0.86) continue;   /* a few gaps so the fringe is ragged */
          const below = world[((x + S[0]) * H + y - 1) * D + z + S[1]] === 0 ? 1 : 0;
          const ox = x + 0.5 + S[0] * 0.53 + (S[1] ? (hv - 0.5) * 0.5 : 0), oz = z + 0.5 + S[1] * 0.53 + (S[0] ? (hv - 0.5) * 0.5 : 0);
          const tilt = -(0.35 + 0.35 * hsh(x, y * 3 + s, z));   /* tips swing outwards */
          const sc = 0.75 + 0.4 * hsh(z, y, x + s), sy = (0.7 + 0.5 * below) * sc;
          if (hv < 0.43 && n < CFG.PMAX) { setI(pMesh, n, ox, y + 1.02, oz, S[2] + (hv - 0.2) * 0.6, tilt, sc, sy); n++; }
          else if (n2 < max2) { setI(pMesh2, n2, ox, y + 1.02, oz, S[2] + (hv - 0.6) * 0.6, tilt, sc, sy); n2++; }
        }
        /* the open underside of the lowest boughs gets a drooping skirt too */
        if (world[col + (y - 1) * D] === 0 && n < CFG.PMAX && hsh(x, y, z * 3) < 0.6) { setI(pMesh, n, x + 0.5, y + 0.15, z + 0.5, hsh(x, y, z) * 6.283, -0.9, 0.9, 0.6); n++; }
      }
    }
    pMesh.count = n; pMesh2.count = n2; pMesh.instanceMatrix.needsUpdate = true; pMesh2.instanceMatrix.needsUpdate = true; U.pine = n + n2;
  }
  let lhx = 1e9, lhz = 1e9, lhy = 1e9, lht = 0, lpx = 1e9, lpz = 1e9, lpy = 1e9, lpt = 0;
  function folTick() {
    try {
      if (!FOL) return;
      const ok = typeof started !== 'undefined' && started && !(typeof DIM !== 'undefined' && DIM && DIM.cur) && typeof world !== 'undefined' && world && typeof P !== 'undefined' && typeof T !== 'undefined';
      const ck = Math.max(typeof caveK === 'number' ? caveK : 0, typeof caveL === 'number' ? caveL : 0), nofol = typeof SET !== 'undefined' && SET && SET.noFoliage;
      const vis = !!ok && ck < 0.85 && !nofol;
      if (!vis) { for (const im of [hMesh, pMesh, pMesh2]) if (im) im.visible = false; return; }
      if (!buildFol()) return;
      for (const im of [hMesh, pMesh, pMesh2]) if (im) { if (im.parent !== scene) scene.add(im); im.visible = true; }
      sceneLight();
      const now = performance.now(), t1 = now;
      if (hMesh && (Math.abs(P.x - lhx) + Math.abs(P.z - lhz) > 2.5 || Math.abs(P.y - lhy) > 4 || now - lht > 4000)) { lhx = P.x; lhz = P.z; lhy = P.y; lht = now; scanHeather(); }
      else if (pMesh && (Math.abs(P.x - lpx) + Math.abs(P.z - lpz) > 3 || Math.abs(P.y - lpy) > 4 || now - lpt > 5000)) { lpx = P.x; lpz = P.z; lpy = P.y; lpt = now; scanPine(); }
      else return;
      U.scans++; U.ms = Math.round((performance.now() - t1) * 10) / 10;
    } catch (e) { ERR('fol', e); }
  }

  /* ---------- 6) sky: no stretched cone or seam at the zenith ---------- */
  const SKYFIX = !WIN.__noReal1460Sky;
  const UZ = {value: new THREE.Color(0.36, 0.16, 0.22)};
  const SKY_A1 = "vec3 sampUV(float u, float v){\n  return texture2D(uSky, vec2(clamp(u, 0.001, 0.999), clamp(v, 0.001, 0.999))).rgb;\n}";
  const SKY_B1 = ["vec2 g60x = vec2(0.0), g60y = vec2(0.0);", "vec3 sampUV(float u, float v){", "#if __VERSION__ >= 300",
    "  return textureGrad(uSky, vec2(clamp(u, 0.001, 0.999), clamp(v, 0.001, 0.999)), g60x, g60y).rgb;", "#else",
    "  return texture2D(uSky, vec2(clamp(u, 0.001, 0.999), clamp(v, 0.001, 0.999))).rgb;", "#endif", "}"].join('\n');
  const SKY_A2 = "  float v = 1.0 - clamp(elev / 0.78, 0.0, 1.0);";
  const SKY_B2 = SKY_A2 + ["", "#if __VERSION__ >= 300",
    "  { float k60 = 1.0 / max(0.15, 2.0 * uHalf); float rel2 = atan(sin(az - uSunAz + 3.14159265), cos(az - uSunAz + 3.14159265));",
    "    vec2 a1 = vec2(rel * k60, v), a2 = vec2(rel2 * k60, v); vec2 x1 = dFdx(a1), x2 = dFdx(a2), y1 = dFdy(a1), y2 = dFdy(a2);",
    "    g60x = (abs(x1.x) <= abs(x2.x) ? x1 : x2) * 1.35; g60y = (abs(y1.x) <= abs(y2.x) ? y1 : y2) * 1.35; }",
    "#endif"].join('\n');
  const SKY_A3 = "  float topF = smoothstep(0.62, 0.94, elev);\n  col = mix(col, uZenith, topF * 0.45);";
  const SKY_B3 = "  float topF = smoothstep(0.62, 0.94, elev);\n  { float z60 = smoothstep(0.38, 0.8, elev); col = mix(col, mix(uZen60, uZenith, 0.3 + 0.2 * uDay), z60 * 0.96); }";
  function zenAvg(img) {
    try { const c = document.createElement('canvas'); c.width = 64; c.height = 24; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 24);
      const d = g.getImageData(0, 0, 64, 5).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; }
      if (n) { UZ.value.setRGB(r / n / 255 * 0.92, gg / n / 255 * 0.92, b / n / 255 * 0.92); U.zen = [UZ.value.r, UZ.value.g, UZ.value.b].map(v => +v.toFixed(2)); return true; } } catch (e) { ERR('zen', e); }
    return false;
  }
  function skyFix() {
    if (!SKYFIX) return;
    try {
      const S = WIN.__sky1312, m = S && S.plateMat; if (!m || !m.fragmentShader) return;
      if (!U.zen && S.plateTex && S.plateTex.image && (S.plateTex.image.width || 0) > 0) zenAvg(S.plateTex.image);
      if (m.userData.r60sky) return;
      let f = m.fragmentShader; if (f.indexOf(SKY_A1) < 0 || f.indexOf(SKY_A2) < 0 || f.indexOf(SKY_A3) < 0) { U.sky = 'anchors missing'; m.userData.r60sky = -1; return; }
      f = 'uniform vec3 uZen60;\n' + f.replace(SKY_A1, SKY_B1).replace(SKY_A2, SKY_B2).replace(SKY_A3, SKY_B3);
      m.fragmentShader = f; m.uniforms.uZen60 = UZ; m.userData.r60sky = 1; m.needsUpdate = true; U.sky = 'fixed';
    } catch (e) { ERR('sky', e); }
  }
  U.skyFix = skyFix; U.SKY = {A1: SKY_A1, A2: SKY_A2, A3: SKY_A3};

  /* ---------- hooks ---------- */
  try {
    if (typeof updateSky === 'function') { const us = updateSky; updateSky = function () { const r = us.apply(this, arguments); frame(); return r; }; }
  } catch (e) { ERR('hook', e); }
  let sweeps = 0;
  function slow() { try { if (sweeps < 40 || sweeps % 10 === 0) { sweep(); bump(); } skyFix(); sweeps++; } catch (e) { ERR('slow', e); } }
  setTimeout(slow, 0); setInterval(slow, 1500);
  if (FOL) setInterval(folTick, 250);
  U.sweep = sweep; U.frame = frame; U.scanHeather = scanHeather; U.scanPine = scanPine;
  U.cardMat = cardMat; U.starGeo = starGeo; U.sprigGeo = sprigGeo; U.wrap = wrap;
})(typeof window !== 'undefined' ? window : this);
