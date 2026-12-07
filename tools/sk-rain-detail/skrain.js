/* ===================== GLX-SKRAIN (Skulpter rain detail): shapes and particles around Dezign's rain (GLX-RAIN1440..1500).
   Built on top of the existing rain, never replacing it. Reads Dezign's hooks: window.__weatherState {type, intensity, wind,
   windDir, sheltered}, window.__rainWet and window.__rainPuddles {list}. Falls back to the game's own weather.type / WEATHER
   when those hooks are missing. Everything scales with rain intensity, leans with the wind and is off when it is dry.
   - Splashes: 3D crown splashes plus bouncing droplets where rain hits open block tops near you; more near, fewer far,
     droplets dropped past 9 blocks (LOD). Water hits get a tiny upward jet instead of a crown (__noRainDetailSplash).
   - Puddle spread: Dezign's puddles grow a thin, ragged wet film outward while it rains, and small satellite pools fill
     in on flat open neighbours; they shrink back as the ground dries (__noRainDetailPuddle).
   - Ripples: expanding double rings on open water (rivers, lakes, the sea) and on the satellite pools; Dezign's rings
     still cover his own puddles and wet ground (__noRainDetailRipple).
   - Drips: hanging beads that swell and fall from roof, leaf and overhang edges with air below, landing with a small
     splash; gusts shake a burst off nearby leaves; leaves keep dripping for a while after rain (__noRainDetailDrip).
   - Runoff: thin water streams pour off roof and castle edges that collect a lot of rain, in heavy rain (__noRainDetailStream).
   Colours: the game's rain colour (rainMat) lit by Dezign's light/fog uniforms. No textures, no new images, no audio.
   Phone safety: fixed pools sized at start (hard caps), all motion on the GPU from spawn data, ring-buffer reuse,
   no allocation per frame, block scans amortised over frames.
   Off: window.__noRainDetail = 1, ?noRainDetail=1, or localStorage glen_raindetail = 'off'.
   Active flag for teammates: window.__skRainDetail = true (Dezign switches his own drips / ring decals off on it).
   Does not touch grass, the __fpa rig, hands, sounds, the storm sky, clouds, lightning or Dezign's rain streaks. ===================== */
(function skRain(WIN) {
  const U = WIN.__skRain = {err: null, on: false, k: 0, tier: '', splashes: 0, drops: 0, rings: 0, drips: 0, streams: 0, films: 0, sats: 0, spread: 0, off: 0};
  const ERR = e => { if (!U.err) U.err = String(e && e.stack || e).slice(0, 300); try { console.warn('skrain', e); } catch (_) {} };
  let OFF = false;
  try { if (WIN.__noRainDetail || /[?&]noRainDetail=1\b/.test(location.search) || (typeof localStorage !== 'undefined' && localStorage.getItem('glen_raindetail') === 'off')) OFF = true; } catch (_) {}
  if (OFF) { U.off = 1; U.info = () => ({off: 1}); return; }
  if (typeof THREE === 'undefined' || typeof scene === 'undefined' || typeof getB !== 'function') { U.err = 'no game'; return; }
  try {
    let clock = 0;   // game-time clock (sum of capped frame dt): particles age with the game, and stay small numbers on the GPU
    const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
    const PH = typeof touchMode !== 'undefined' && !!touchMode;
    const TV = /SMART-TV|SmartTV|BRAVIA|WebOS|webOS|Tizen|CrKey|AFT[A-Z0-9]|Android TV|AndroidTV|GoogleTV|HbbTV|Roku/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    const PQ = typeof QUALITY !== 'undefined' && QUALITY === 'phone';
    const MOB = /Android|iPhone|iPad|Mobile/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    const LOW = PH || TV || PQ || MOB;
    const G = typeof GFX !== 'undefined' ? GFX : 'fancy';
    const PF = typeof PERF !== 'undefined' && PERF;
    const TIER = U.tier = (PF || G === 'fast') ? 'low' : (!LOW && (G === 'realistic' || G === 'photo') ? 'full' : 'mid');
    const pick = (l, m, f) => TIER === 'low' ? l : TIER === 'mid' ? m : f;
    // hard caps (pool sizes); nothing ever grows past these
    const N_CROWN = pick(24, 40, 72), N_DROP = pick(72, 144, 288), N_RING = pick(16, 28, 56);
    const N_DRIP = pick(16, 28, 56), N_STREAM = pick(3, 5, 10), N_SRC = pick(14, 22, 36), N_FILM = pick(16, 28, 48);
    const RATE = pick(0.45, 0.7, 1);
    U.caps = {crown: N_CROWN, drop: N_DROP, ring: N_RING, drip: N_DRIP, stream: N_STREAM, src: N_SRC, film: N_FILM};
    const ON = {
      splash: !WIN.__noRainDetailSplash, puddle: !WIN.__noRainDetailPuddle, ripple: !WIN.__noRainDetailRipple,
      drip: !WIN.__noRainDetailDrip, stream: !WIN.__noRainDetailStream
    };
    U.flags = ON;
    WIN.__skRainDetail = true;

    // ---------- shared uniforms: reuse Dezign's light / fog uniforms when present so tint and fog match ----------
    const D5 = WIN.__rain1500 && WIN.__rain1500.u;
    const RAIN_COL = new THREE.Color(0xaebfd0);
    try { if (typeof rainMat !== 'undefined' && rainMat && rainMat.color) RAIN_COL.copy(rainMat.color); } catch (_) {}
    const uni = {
      uTime: {value: 0},
      uCol: {value: RAIN_COL},
      uLight: (D5 && D5.uLight) || {value: 1},
      uFogCol: (D5 && D5.uFogCol) || {value: new THREE.Color(0x6a7682)},
      uFogNear: (D5 && D5.uFogNear) || {value: 14},
      uFogFar: (D5 && D5.uFogFar) || {value: 70},
      uWind: {value: new THREE.Vector2(0, 0)},
      uSpread: {value: 0}
    };
    U.u = uni;
    const FOG = 'uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar; uniform float uLight; uniform vec3 uCol;\n';
    // water tint: the rain colour pulled toward the fog colour (overcast sky in the water), dimmed at night
    const TINT = ' vec3 wc = mix(uCol, uFogCol * 1.25 + vec3(0.04), 0.35) * (0.45 + 0.55 * uLight);\n';

    function inst(base, attrs, n) {
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = base.index; geo.setAttribute('position', base.attributes.position);
      if (base.attributes.uv) geo.setAttribute('uv', base.attributes.uv);
      const out = {};
      for (const k in attrs) {
        const a = new THREE.InstancedBufferAttribute(new Float32Array(n * attrs[k]), attrs[k]);
        a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); out[k] = a;
      }
      geo.instanceCount = n;
      return {geo, a: out};
    }
    // Our meshes live in their own small scene, drawn straight after the main scene/camera pass (depth kept, no clear).
    // In the live game the main scene pass goes through many render wrappers and our objects added to \`scene\` were never
    // drawn (onAfterRender never fired; the same holds for rain1500's instanced rings), so we draw them ourselves.
    const skScene = new THREE.Scene(); skScene.name = 'skrain-scene'; skScene.autoUpdate = true;
    function addMesh(m, name, order) { m.frustumCulled = false; m.renderOrder = order; m.visible = false; m.name = name; skScene.add(m); return m; }
    U.scene = skScene; U.draws = 0; const RS = U.rs = {n: 0, sc: 0, cam: 0, rt0: 0, last: ''};
    try {
      const prevR = renderer.render;   // r128 render is an instance method (no prototype one); the wrappers below pass other scenes straight through
      renderer.render = function (sc, cam) {
        const r = prevR.apply(this, arguments);
        try {
          RS.n++; if (sc === scene) RS.sc++; if (cam === camera) RS.cam++; if (renderer.getRenderTarget() === null) RS.rt0++; RS.last = (cam && cam.type) + '/' + (sc && (sc.name || sc.type));
          if (sc === scene && cam === camera && skScene.children.length && renderer.getRenderTarget() === null) {
            let any = false; for (let i = 0; i < skScene.children.length; i++) if (skScene.children[i].visible) { any = true; break; }
            if (any) { const ac = renderer.autoClear; renderer.autoClear = false; try { prevR.call(renderer, skScene, cam); U.draws++; } finally { renderer.autoClear = ac; } }
          }
        } catch (e) { ERR(e); }
        return r;
      };
    } catch (e) { ERR(e); }
    const OFFSCREEN = ' gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n';

    // ---------- 1a. crown splashes (instanced open cylinder: rises, widens, jagged rim, fades) ----------
    let crown = null, crI = 0, crLast = -9;
    function buildCrown() {
      const base = new THREE.CylinderGeometry(1, 0.55, 1, 10, 1, true); base.translate(0, 0.5, 0);
      crown = inst(base, {aA: 4, aB: 4}, N_CROWN);
      for (let i = 0; i < N_CROWN; i++) crown.a.aA.array[i * 4 + 3] = -99;
      const mat = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
        vertexShader:
          'attribute vec4 aA; attribute vec4 aB; uniform float uTime; uniform vec2 uWind; varying float vAge; varying float vH; varying float vS; varying float vD;\n' +
          'void main(){ vAge = (uTime - aA.w) / aB.z; vS = aB.y; vH = position.y;\n' +
          ' if (vAge < 0.0 || vAge > 1.0) {' + OFFSCREEN +
          ' float ang = atan(position.z, position.x);\n' +
          ' float grow = 0.35 + 0.65 * sqrt(vAge);\n' +
          ' float h = sin(3.14159 * min(1.0, vAge * 1.25)) * (0.75 + 0.35 * sin(ang * 5.0 + aB.w * 6.0));\n' +
          ' vec3 p = vec3(position.x * grow, position.y * h, position.z * grow) * aB.x;\n' +
          ' p.y += position.y * 0.18 * aB.x * cos(ang * 10.0) * vAge;\n' +   // jagged crown points
          ' p.xz += uWind * 0.018 * position.y * aB.x;\n' +
          ' vec3 wp = aA.xyz + p; vD = distance(wp, cameraPosition);\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }',
        fragmentShader:
          FOG + 'varying float vAge; varying float vH; varying float vS; varying float vD;\n' +
          'void main(){ if (vAge < 0.0 || vAge > 1.0) discard;\n' + TINT +
          ' float rim = smoothstep(0.35, 1.0, vH);\n' +
          ' float a = vS * (0.35 + 0.65 * rim) * pow(1.0 - vAge, 1.2) * (1.0 - smoothstep(uFogNear * 0.7, uFogFar * 0.55, vD));\n' +
          ' if (a < 0.015) discard; gl_FragColor = vec4(wc * (1.0 + 0.4 * rim) + 0.06, min(a, 0.8)); }'
      });
      crown.mesh = addMesh(new THREE.Mesh(crown.geo, mat), 'skrain-crowns', 6);
    }
    function addCrown(x, y, z, size, str, dur, t) {
      if (!crown) return;
      const i = crI; crI = (crI + 1) % N_CROWN;
      const A = crown.a.aA.array, B = crown.a.aB.array, o = i * 4;
      A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = t;
      B[o] = size; B[o + 1] = str; B[o + 2] = dur; B[o + 3] = Math.random();
      crown.a.aA.needsUpdate = true; crown.a.aB.needsUpdate = true; crLast = t; U.splashes++;
    }

    // ---------- 1b. droplets (Points, GPU ballistic from spawn data; shared by splashes, jets, drips' landings) ----------
    let drop = null, drI = 0, drLast = -9;
    function buildDrops() {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N_DROP * 3), aV = new Float32Array(N_DROP * 4), aO = new Float32Array(N_DROP * 4);
      for (let i = 0; i < N_DROP; i++) aO[i * 4 + 3] = -99;
      const ap = new THREE.BufferAttribute(pos, 3), av = new THREE.BufferAttribute(aV, 4), ao = new THREE.BufferAttribute(aO, 4);
      av.setUsage(THREE.DynamicDrawUsage); ao.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', ap); geo.setAttribute('aV', av); geo.setAttribute('aO', ao);
      const mat = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, depthTest: true, fog: false,
        vertexShader:
          'attribute vec4 aV; attribute vec4 aO; uniform float uTime; uniform vec2 uWind; varying float vA; varying float vD;\n' +
          'void main(){ float t = uTime - aO.w; float life = aV.w; vA = 1.0 - t / life;\n' +
          ' if (t < 0.0 || t > life) {' + OFFSCREEN +
          ' vec3 wp = aO.xyz + aV.xyz * t + vec3(uWind.x * 0.06 * t * t, -4.9 * t * t, uWind.y * 0.06 * t * t);\n' +
          ' vec4 mv = viewMatrix * vec4(wp, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv;\n' +
          ' gl_PointSize = clamp(34.0 / max(0.4, vD), 1.6, 12.0); }',
        fragmentShader:
          FOG + 'varying float vA; varying float vD;\n' +
          'void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float e = dot(p, p); if (e > 1.0) discard;\n' + TINT +
          ' float a = (1.0 - e * e) * 0.95 * clamp(vA * 3.0, 0.0, 1.0) * (1.0 - smoothstep(uFogNear * 0.6, uFogFar * 0.5, vD));\n' +
          ' if (a < 0.02) discard; gl_FragColor = vec4(mix(wc, vec3(1.0), 0.3 * (1.0 - e)), a); }'
      });
      drop = {geo, av, ao, aV, aO, pos};
      drop.mesh = addMesh(new THREE.Points(geo, mat), 'skrain-drops', 7);
    }
    function addDrop(x, y, z, vx, vy, vz, life, t) {
      if (!drop) return;
      const i = drI, o = i * 4; drI = (drI + 1) % N_DROP;
      drop.aO[o] = x; drop.aO[o + 1] = y; drop.aO[o + 2] = z; drop.aO[o + 3] = t;
      drop.aV[o] = vx; drop.aV[o + 1] = vy; drop.aV[o + 2] = vz; drop.aV[o + 3] = life;
      drop.av.needsUpdate = true; drop.ao.needsUpdate = true; drLast = t; U.drops++;
    }
    let posDirty = 0;
    function splashAt(x, y, z, d, t, k, wx, wz) {
      const near = d < 9;
      addCrown(x, y + 0.01, z, (near ? 0.24 : 0.3) + Math.random() * 0.1, 0.7 + 0.3 * k, 0.36 + Math.random() * 0.12, t);
      if (!near) return;
      const n = TIER === 'low' ? 2 : TIER === 'mid' ? 4 : 6;
      for (let j = 0; j < n; j++) {
        const a = Math.random() * 6.283, s = 0.5 + Math.random() * 0.8;
        addDrop(x, y + 0.04, z, Math.cos(a) * s + wx * 0.05, 1.4 + Math.random() * 1.4, Math.sin(a) * s + wz * 0.05, 0.42 + Math.random() * 0.2, t);
      }
      posDirty = 1;
    }
    function jetAt(x, y, z, t, wx, wz) {   // a drop hitting water throws a little column up
      addDrop(x, y + 0.02, z, wx * 0.04, 2.2 + Math.random() * 0.8, wz * 0.04, 0.6, t);
      if (TIER !== 'low') addDrop(x, y + 0.02, z, (Math.random() - 0.5) * 0.4, 1.3 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4, 0.45, t);
      posDirty = 1;
    }

    // ---------- 3. ripple rings on open water and satellite pools ----------
    let ring = null, rgI = 0, rgLast = -9;
    function buildRings() {
      const base = new THREE.PlaneGeometry(1, 1, 1, 1); base.rotateX(-Math.PI / 2);
      ring = inst(base, {aA: 4, aB: 4}, N_RING);
      for (let i = 0; i < N_RING; i++) ring.a.aA.array[i * 4 + 3] = -99;
      const mat = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, depthTest: true, fog: false,
        polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
        vertexShader:
          'attribute vec4 aA; attribute vec4 aB; uniform float uTime; uniform vec2 uWind; varying vec2 vUv; varying float vAge; varying float vS; varying float vD;\n' +
          'void main(){ vUv = uv; vAge = (uTime - aA.w) / aB.z; vS = aB.y;\n' +
          ' if (vAge < 0.0 || vAge > 1.0) {' + OFFSCREEN +
          ' vec3 wp = aA.xyz + position * aB.x; wp.xz += uWind * 0.02 * vAge * aB.z; vD = distance(wp, cameraPosition);\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }',
        fragmentShader:
          FOG + 'varying vec2 vUv; varying float vAge; varying float vS; varying float vD;\n' +
          'void main(){ if (vAge < 0.0 || vAge > 1.0) discard;\n' + TINT +
          ' float r = length(vUv * 2.0 - 1.0); float rad = 0.06 + vAge * 0.9;\n' +
          ' float e1 = (r - rad) * 9.0, e2 = (r - rad * 0.66) * 11.0, e3 = (r - rad * 0.38) * 13.0;\n' +
          ' float ringv = exp(-e1 * e1) + 0.6 * exp(-e2 * e2) * step(0.1, vAge) + 0.35 * exp(-e3 * e3) * step(0.25, vAge);\n' +
          ' float dot0 = exp(-r * r * 60.0) * max(0.0, 1.0 - vAge * 6.0);\n' +
          ' float a = (ringv + dot0) * pow(1.0 - vAge, 1.3) * vS * (1.0 - smoothstep(0.9, 1.0, r)) * (1.0 - smoothstep(uFogNear * 0.6, uFogFar * 0.55, vD));\n' +
          ' if (a < 0.012) discard; gl_FragColor = vec4(wc * 1.15 + 0.05, min(a, 0.8)); }'
      });
      ring.mesh = addMesh(new THREE.Mesh(ring.geo, mat), 'skrain-ripples', 6);
    }
    function addRing(x, y, z, size, str, dur, t) {
      if (!ring) return;
      const i = rgI, o = i * 4; rgI = (rgI + 1) % N_RING;
      const A = ring.a.aA.array, B = ring.a.aB.array;
      A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = t;
      B[o] = size; B[o + 1] = str; B[o + 2] = dur; B[o + 3] = 0;
      ring.a.aA.needsUpdate = true; ring.a.aB.needsUpdate = true; rgLast = t; U.rings++;
    }

    // ---------- 2. puddle spread: ragged wet film around Dezign's puddles + satellite pools ----------
    let film = null;
    const sats = new Float32Array(N_FILM * 4);   // satellite pools: x, y, z, r  (cached when the puddle list changes)
    let satN = 0, satRev = -1, satScanI = 0;
    function buildFilm() {
      const base = new THREE.PlaneGeometry(2, 2, 1, 1); base.rotateX(-Math.PI / 2);
      film = inst(base, {aA: 4, aB: 4}, N_FILM);
      const mat = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, depthTest: true, fog: false,
        polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
        vertexShader:
          'attribute vec4 aA; attribute vec4 aB; varying vec2 vL; varying vec3 vW; varying vec4 vB; varying float vD;\n' +
          'void main(){ vB = aB; vL = position.xz;\n' +
          ' if (aA.w <= 0.01) {' + OFFSCREEN +
          ' vec3 wp = aA.xyz + vec3(position.x * aA.w, 0.0, position.z * aA.w); vW = wp;\n' +
          ' vec4 mv = viewMatrix * vec4(wp, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }',
        fragmentShader:
          FOG + 'uniform float uTime; varying vec2 vL; varying vec3 vW; varying vec4 vB; varying float vD;\n' +
          'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
          'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);\n' +
          ' return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
          'void main(){\n float r = length(vL); float k = vB.x;\n' +   // k = how far this film has spread (0..1)
          ' float n = vn(vW.xz * 1.7 + vB.z * 13.0) * 0.6 + vn(vW.xz * 4.3) * 0.4;\n' +
          ' float edge = k * (0.62 + 0.38 * n);\n' +             // ragged fingers that creep outward
          ' float inner = vB.y;\n' +                            // hole for Dezign's puddle (0 for satellites)
          ' float m = (1.0 - smoothstep(edge - 0.06, edge + 0.02, r)) * smoothstep(inner - 0.12, inner + 0.08, r);\n' +
          ' if (m < 0.02) discard;\n' + TINT +
          ' vec3 V = normalize(cameraPosition - vW); float F = 0.12 + 0.88 * pow(1.0 - max(V.y, 0.0), 3.0);\n' +
          ' float pool = vB.w;\n' +                              // 1 = standing water (satellites), 0 = thin film
          ' float shim = 0.04 * sin(vW.x * 9.0 + uTime * 2.3) * sin(vW.z * 8.0 - uTime * 1.9);\n' +
          ' vec3 dark = vec3(0.035, 0.04, 0.045) * (0.4 + 0.6 * uLight);\n' +
          ' vec3 c = mix(dark, wc, clamp(F + shim, 0.0, 1.0));\n' +
          ' float a = m * mix(0.28 + 0.3 * F, 0.62 + 0.3 * F, pool);\n' +
          ' float fg = smoothstep(uFogNear, uFogFar, vD); c = mix(c, uFogCol, fg * 0.55); a *= 1.0 - fg * 0.6;\n' +
          ' gl_FragColor = vec4(c, min(a, 0.9)); }'
      });
      film.mesh = addMesh(new THREE.Mesh(film.geo, mat), 'skrain-puddle-spread', 7);
    }
    function openTopAt(ix, iz) {   // y of the open block top the rain reaches, or -1 (water / leaves / plants on top skipped)
      const st = skyTop(ix, iz); if (!(st > 0)) return -1;
      const b = getB(ix, st, iz);
      if (b !== T.AIR && !(PLANT && PLANT[b] === 1)) return -1;   // water or something odd sits on top
      return st;
    }
    function rescanSats(list) {
      satN = 0;
      const n = Math.min(list.length, 12);
      for (let i = 0; i < n && satN < N_FILM - n; i++) {
        const p = list[i]; const bx = Math.floor(p.x), bz = Math.floor(p.z), by = Math.round(p.y - 0.18);
        // walk out from the puddle edge in 6 directions; flat open neighbours at the same height become pools
        for (let j = 0; j < 6 && satN < N_FILM - n; j++) {
          const a = (j / 6) * 6.283 + (bx * 0.37 + bz * 0.11), d = p.r + 0.8 + ((bx * 7 + bz * 13 + j * 5) % 7) * 0.25;
          const sx = Math.floor(p.x + Math.cos(a) * d), sz = Math.floor(p.z + Math.sin(a) * d);
          const y = openTopAt(sx, sz); if (y !== by) continue;
          if (getB(sx, y - 1, sz) === T.WATER || (LEAFY && LEAFY[getB(sx, y - 1, sz)])) continue;
          // the whole cell and its 4 neighbours flat, so the pool never hangs over an edge
          if (openTopAt(sx + 1, sz) !== y || openTopAt(sx - 1, sz) !== y || openTopAt(sx, sz + 1) !== y || openTopAt(sx, sz - 1) !== y) continue;
          const o = satN * 4; sats[o] = sx + 0.5; sats[o + 1] = y + 0.16; sats[o + 2] = sz + 0.5; sats[o + 3] = 0.55 + ((sx * 3 + sz * 5) % 5) * 0.14 + (j % 3) * 0.04;
          satN++;
        }
      }
      U.sats = satN;
    }
    let spread = 0;   // 0 dry .. 1 fully spread; grows ~90 s in heavy rain, shrinks over ~3 min after
    function stepFilm(dt, k, wet, t) {
      if (!film) return;
      const PU = WIN.__rainPuddles, list = (PU && PU.list) || null;
      const target = k > 0.02 ? 1 : 0;
      if (target) spread += dt * (0.004 + 0.011 * k); else spread -= dt / 180;
      spread = clamp01(Math.min(spread, Math.max(wet * 1.15, k > 0.02 ? 1 : 0)));
      U.spread = Math.round(spread * 100) / 100; uni.uSpread.value = spread;
      if (spread <= 0.01 || !list || !list.length) { film.mesh.visible = false; U.films = 0; return; }
      if (PU.rev !== satRev) { satRev = PU.rev; rescanSats(list); }
      const A = film.a.aA.array, B = film.a.aB.array;
      let n = 0;
      const lim = Math.min(list.length, 12);
      for (let i = 0; i < lim && n < N_FILM; i++) {
        const p = list[i]; if (!p || p.k < 0.12) continue;
        if (Math.abs(p.x - P.x) > 30 || Math.abs(p.z - P.z) > 30) continue;
        const R = p.r * (1 + 0.6 * spread), o = n * 4;
        A[o] = p.x; A[o + 1] = p.y - 0.004; A[o + 2] = p.z; A[o + 3] = R;
        B[o] = Math.min(1, 0.6 + 0.5 * spread); B[o + 1] = (p.r * 0.8) / R; B[o + 2] = (p.x * 0.13 + p.z * 0.07) % 1; B[o + 3] = 0;
        n++;
      }
      const nf = n;
      for (let i = 0; i < satN && n < N_FILM; i++) {
        const o = i * 4, th = 0.25 + (i % 4) * 0.17;                 // satellites fill in one by one as it spreads
        const f = clamp01((spread - th) / 0.25); if (f <= 0) continue;
        if (Math.abs(sats[o] - P.x) > 30 || Math.abs(sats[o + 2] - P.z) > 30) continue;
        const q = n * 4;
        A[q] = sats[o]; A[q + 1] = sats[o + 1]; A[q + 2] = sats[o + 2]; A[q + 3] = sats[o + 3] * (0.5 + 0.5 * f);
        B[q] = f; B[q + 1] = 0; B[q + 2] = (sats[o] * 0.31 + sats[o + 2] * 0.17) % 1; B[q + 3] = 1;
        n++;
      }
      for (let i = n; i < N_FILM; i++) A[i * 4 + 3] = 0;
      film.geo.instanceCount = Math.max(1, n);
      film.a.aA.needsUpdate = true; film.a.aB.needsUpdate = true;
      film.mesh.visible = n > 0; U.films = nf; U.satLive = n - nf;
    }

    // ---------- 4. drip sources (amortised scan), drips, runoff streams ----------
    const src = new Float32Array(N_SRC * 6);   // x, y(edge underside), z, floorY, kind (1 leaf, 2 roof), catch (roof cells behind)
    let srcN = 0;
    let hintX = 0, hintZ = 0, hintN = 0;
    function scanOne() {
      let x, z;
      if (hintN > 0) { hintN--; x = hintX + ((hintN & 1) ? 1 : -1) * ((hintN >> 1) + 1); z = hintZ; if (hintN >= 4) { z = hintZ + ((hintN & 1) ? 1 : -1) * (((hintN - 4) >> 1) + 1); x = hintX; } }
      else { x = Math.floor(P.x + (Math.random() * 2 - 1) * 9); z = Math.floor(P.z + (Math.random() * 2 - 1) * 9); }
      const st = skyTop(x, z), y0 = Math.floor(P.y) + 9, y1 = Math.floor(P.y) - 2;
      for (let y = y0; y > y1; y--) {
        const b = getB(x, y, z);
        if (b === T.AIR || b === T.WATER) continue;
        const leaf = LEAFY && LEAFY[b];
        if (!leaf && !solid(x, y, z)) continue;
        if (getB(x, y - 1, z) !== T.AIR) return;
        if (!leaf && y + 1 < st) return;                       // roofs must be the top the rain hits
        let fx = x + 0.2 + Math.random() * 0.6, fz = z + 0.2 + Math.random() * 0.6, ctc = 0;
        if (!leaf) {                                           // roof: drip only off an open edge
          let ex = 0, ez = 0, ne = 0;
          if (getB(x + 1, y, z) === T.AIR && getB(x + 1, y - 1, z) === T.AIR) { ex = 1; ne++; }
          else if (getB(x - 1, y, z) === T.AIR && getB(x - 1, y - 1, z) === T.AIR) { ex = -1; ne++; }
          if (getB(x, y, z + 1) === T.AIR && getB(x, y - 1, z + 1) === T.AIR) { ez = 1; ne++; }
          else if (getB(x, y, z - 1) === T.AIR && getB(x, y - 1, z - 1) === T.AIR) { ez = -1; ne++; }
          if (!ne) return;
          if (ex && (!ez || Math.random() < 0.5)) { fx = x + (ex > 0 ? 0.97 : 0.03); ez = 0; } else { fz = z + (ez > 0 ? 0.97 : 0.03); ex = 0; }
          // catchment: open roof cells running back from the edge (a gutter / wall walk collects them)
          for (let s = 1; s <= 4; s++) { const cx = x - ex * s, cz = z - ez * s; if (solid(cx, y, cz) && skyTop(cx, cz) === y + 1) ctc++; else break; }
        }
        let fl = y - 1; while (fl > y - 16 && getB(x, fl, z) === T.AIR) fl--;
        if (y - fl < 2) return;
        for (let i = 0; i < srcN; i++) { const o = i * 6; if (Math.abs(src[o] - fx) < 0.35 && Math.abs(src[o + 2] - fz) < 0.35 && Math.abs(src[o + 1] - y) < 0.5) return; }
        // replace the farthest source when full (pool never grows)
        let slot = srcN;
        if (srcN >= N_SRC) {
          let bd = -1; for (let i = 0; i < N_SRC; i++) { const o = i * 6, d = Math.abs(src[o] - P.x) + Math.abs(src[o + 2] - P.z); if (d > bd) { bd = d; slot = i; } }
          if (bd < 8) return;
          for (let s = 0; s < N_STREAM; s++) if (strmSrc[s] === slot) strmSrc[s] = -1;
        } else srcN++;
        const o = slot * 6;
        src[o] = fx; src[o + 1] = y - 0.02; src[o + 2] = fz; src[o + 3] = fl + 1; src[o + 4] = leaf ? 1 : 2; src[o + 5] = ctc;
        if (hintN === 0) { hintX = x; hintZ = z; hintN = 8; }
        return;
      }
    }
    function dropFar() {   // forget sources that drifted out of range
      for (let i = srcN - 1; i >= 0; i--) {
        const o = i * 6;
        if (Math.abs(src[o] - P.x) > 13 || Math.abs(src[o + 2] - P.z) > 13 || Math.abs(src[o + 1] - P.y) > 12) {
          const l = (srcN - 1) * 6; for (let j = 0; j < 6; j++) src[o + j] = src[l + j];
          for (let s = 0; s < N_STREAM; s++) { if (strmSrc[s] === i) strmSrc[s] = -1; else if (strmSrc[s] === srcN - 1) strmSrc[s] = i; }
          srcN--;
        }
      }
    }
    // drips: hanging bead (swells), then falls; landing time known at spawn -> landing splash queue
    let drip = null, dpI = 0, dpLast = -9;
    const land = new Float32Array(N_DRIP * 4); let landI = 0;   // x, floorY, z, landTime
    function buildDrips() {
      const geo = new THREE.BufferGeometry();
      const pos = new Float32Array(N_DRIP * 3), aD = new Float32Array(N_DRIP * 4);
      for (let i = 0; i < N_DRIP; i++) aD[i * 4] = -99;
      const ap = new THREE.BufferAttribute(pos, 3), ad = new THREE.BufferAttribute(aD, 4);
      ap.setUsage(THREE.DynamicDrawUsage); ad.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', ap); geo.setAttribute('aD', ad);
      const mat = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, depthTest: true, fog: false,
        vertexShader:
          'attribute vec4 aD; uniform float uTime; uniform vec2 uWind; varying float vSp; varying float vD; varying float vG;\n' +   // aD: t0, hang, fallTime, drop height
          'void main(){ float t = uTime - aD.x; float tf = t - aD.y;\n' +
          ' if (t < 0.0 || tf > aD.z) {' + OFFSCREEN +
          ' float ff = max(tf, 0.0); vG = tf < 0.0 ? clamp(t / max(aD.y, 0.01), 0.25, 1.0) : 1.0;\n' +
          ' vec3 wp = position + vec3(uWind.x * 0.03 * ff * ff, -4.9 * ff * ff - (tf < 0.0 ? 0.03 * vG : 0.03), uWind.y * 0.03 * ff * ff);\n' +
          ' vSp = clamp(9.8 * ff / 7.0, 0.0, 1.0);\n' +
          ' vec4 mv = viewMatrix * vec4(wp, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv;\n' +
          ' gl_PointSize = clamp(40.0 / max(0.4, vD), 2.0, 16.0) * (0.55 + 0.45 * vG); }',
        fragmentShader:
          FOG + 'varying float vSp; varying float vD; varying float vG;\n' +
          'void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0;\n' +
          ' float sx = mix(2.6, 7.0, vSp), sy = mix(1.4, 0.55, vSp); p.y += (1.0 - vSp) * 0.25 * (1.0 - p.y * p.y);\n' +   // bead -> streak
          ' float e = p.x * p.x * sx + p.y * p.y * sy; if (e > 1.0) discard;\n' + TINT +
          ' float a = (1.0 - smoothstep(0.5, 1.0, e)) * 0.85 * (1.0 - smoothstep(7.0, 14.0, vD));\n' +
          ' if (a < 0.02) discard; gl_FragColor = vec4(mix(wc, vec3(1.0), 0.45 * (1.0 - e)), a); }'
      });
      drip = {geo, ap, ad, pos, aD};
      drip.mesh = addMesh(new THREE.Points(geo, mat), 'skrain-drips', 7);
    }
    function addDrip(o, t, hang) {
      if (!drip) return;
      const i = dpI; dpI = (dpI + 1) % N_DRIP;
      const x = src[o], y = src[o + 1], z = src[o + 2], fl = src[o + 3], h = Math.max(0.5, y - fl);
      const tf = Math.sqrt(2 * h / 9.8);
      drip.pos[i * 3] = x; drip.pos[i * 3 + 1] = y; drip.pos[i * 3 + 2] = z;
      drip.aD[i * 4] = t; drip.aD[i * 4 + 1] = hang; drip.aD[i * 4 + 2] = tf; drip.aD[i * 4 + 3] = h;
      drip.ap.needsUpdate = true; drip.ad.needsUpdate = true; dpLast = t + hang + tf; U.drips++;
      const lo = landI * 4; landI = (landI + 1) % N_DRIP;
      land[lo] = x + uni.uWind.value.x * 0.03 * tf * tf; land[lo + 1] = fl; land[lo + 2] = z + uni.uWind.value.y * 0.03 * tf * tf; land[lo + 3] = t + hang + tf;
    }
    function stepLandings(t, wx, wz) {
      for (let i = 0; i < N_DRIP; i++) {
        const o = i * 4; if (land[o + 3] <= 0 || land[o + 3] > t) continue;
        land[o + 3] = 0;
        const x = land[o], y = land[o + 1], z = land[o + 2];
        if (getB(Math.floor(x), Math.floor(y) - 1, Math.floor(z)) === T.WATER || getB(Math.floor(x), Math.floor(y), Math.floor(z)) === T.WATER) addRing(x, Math.floor(y) + 0.9, z, 0.5, 0.6, 0.8, t);
        else if (ON.splash && crown) { addCrown(x, y + 0.01, z, 0.09, 0.6, 0.24, t); addDrop(x, y + 0.03, z, (Math.random() - 0.5) * 0.8 + wx * 0.04, 1.2, (Math.random() - 0.5) * 0.8 + wz * 0.04, 0.35, t); posDirty = 1; }
      }
    }
    // runoff streams: instanced vertical ribbons from high-catchment roof edges
    let strm = null;
    function buildStreams() {
      const base = new THREE.PlaneGeometry(1, 1, 1, 8); base.translate(0, -0.5, 0);
      strm = inst(base, {aA: 4, aB: 4}, N_STREAM);
      const mat = new THREE.ShaderMaterial({
        uniforms: uni, transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
        vertexShader:
          'attribute vec4 aA; attribute vec4 aB; uniform vec2 uWind; varying vec2 vUv; varying float vD; varying float vK; varying float vPh;\n' +   // aA xyz top, w length; aB: width, strength, phase, outX/outZ packed
          'void main(){ vUv = uv; vK = aB.y; vPh = aB.z;\n' +
          ' if (aA.w <= 0.0 || aB.y <= 0.01) {' + OFFSCREEN +
          ' float s = -position.y;\n' +                                   // 0 top .. 1 bottom
          ' vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-4, 0.0, 0.0));\n' +
          ' float ang = aB.w; vec2 out2 = vec2(cos(ang), sin(ang));\n' +
          ' vec3 wp = aA.xyz + r * position.x * aB.x * (1.0 + s * 0.8) + vec3(0.0, -s * aA.w, 0.0);\n' +
          ' wp.xz += out2 * 0.22 * sqrt(s) * min(aA.w, 3.0) * 0.4 + uWind * 0.012 * s * s * aA.w;\n' +   // arcs out off the edge, bends downwind
          ' vD = distance(wp, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }',
        fragmentShader:
          FOG + 'uniform float uTime; varying vec2 vUv; varying float vD; varying float vK; varying float vPh;\n' +
          'void main(){ float cx = 1.0 - abs(vUv.x * 2.0 - 1.0);\n' + TINT +
          ' float flow = 0.55 + 0.45 * sin((vUv.y * 9.0 + uTime * 11.0 + vPh * 30.0)) * sin(vUv.y * 23.0 + uTime * 17.0 + vPh * 11.0);\n' +
          ' float s = 1.0 - vUv.y; float brk = step(s * 0.85, fract(vUv.y * 7.0 + uTime * 4.5 + vPh * 5.0) * 0.6 + 0.4);\n' +   // breaks into drops lower down
          ' float a = smoothstep(0.1, 0.8, cx) * vK * (0.25 + 0.35 * flow) * brk * smoothstep(0.0, 0.08, s) * (1.0 - smoothstep(uFogNear * 0.6, uFogFar * 0.5, vD));\n' +
          ' if (a < 0.015) discard; gl_FragColor = vec4(wc * (1.05 + 0.35 * flow * cx), min(a * 1.4, 0.6)); }'
      });
      strm.mesh = addMesh(new THREE.Mesh(strm.geo, mat), 'skrain-runoff', 6);
    }
    const strmK = new Float32Array(N_STREAM);   // eased strength per slot
    const strmSrc = new Int16Array(N_STREAM).fill(-1);
    let footAcc = 0;
    function stepStreams(dt, k, t, wx, wz) {
      if (!strm) return;
      const A = strm.a.aA.array, B = strm.a.aB.array;
      // assign slots to the best catchment roof edges (heavy rain only)
      for (let s = 0; s < N_STREAM; s++) {
        let si = strmSrc[s];
        if (si >= srcN || (si >= 0 && src[si * 6 + 4] !== 2)) si = strmSrc[s] = -1;
        if (si < 0 && k > 0.45) {
          let best = -1, bc = 2;
          for (let i = 0; i < srcN; i++) {
            const o = i * 6; if (src[o + 4] !== 2 || src[o + 5] < 3 || src[o + 5] <= bc) continue;
            let used = false; for (let q = 0; q < N_STREAM; q++) if (strmSrc[q] === i) used = true;
            if (!used) { best = i; bc = src[o + 5]; }
          }
          if (best >= 0) strmSrc[s] = si = best;
        }
        const want = si >= 0 ? clamp01((k - 0.4) * 2.2) * (0.6 + 0.1 * Math.min(4, src[si * 6 + 5])) : 0;
        strmK[s] += (want - strmK[s]) * Math.min(1, dt * 1.5);
        const o = s * 4;
        if (si < 0 && strmK[s] < 0.01) { A[o + 3] = 0; B[o + 1] = 0; continue; }
        if (si >= 0) {
          const so = si * 6, x = src[so], z = src[so + 2], fx = x - Math.floor(x), fz = z - Math.floor(z);
          A[o] = x; A[o + 1] = src[so + 1]; A[o + 2] = z; A[o + 3] = Math.max(0.5, src[so + 1] - src[so + 3]);
          B[o] = 0.08 + 0.015 * Math.min(4, src[so + 5]); B[o + 2] = (x * 0.17 + z * 0.29) % 1;
          B[o + 3] = fx > 0.9 ? 0 : fx < 0.1 ? Math.PI : fz > 0.9 ? Math.PI * 0.5 : -Math.PI * 0.5;
        }
        B[o + 1] = strmK[s];
      }
      let live = 0; for (let s = 0; s < N_STREAM; s++) if (strmK[s] > 0.02) live++;
      U.streams = live; strm.mesh.visible = live > 0;
      strm.a.aA.needsUpdate = true; strm.a.aB.needsUpdate = true;
      // the foot of each stream keeps splashing
      if (live && ON.splash && crown) {
        footAcc += dt * 7 * live;
        let g = 0;
        while (footAcc >= 1 && g < 3) {
          footAcc -= 1; g++;
          const s = (Math.random() * N_STREAM) | 0, o = s * 4; if (strmK[s] < 0.1 || A[o + 3] <= 0) continue;
          const ang = B[o + 3], len = A[o + 3], off = 0.22 * min3(len) * 0.4;
          const x = A[o] + Math.cos(ang) * off + wx * 0.012 * len, z = A[o + 2] + Math.sin(ang) * off + wz * 0.012 * len, y = A[o + 1] - len;
          addCrown(x, y + 0.01, z, 0.16, 0.7 * strmK[s], 0.3, t);
          addDrop(x, y + 0.04, z, (Math.random() - 0.5) * 1.4, 1.6 + Math.random(), (Math.random() - 0.5) * 1.4, 0.45, t); posDirty = 1;
        }
        if (footAcc > 3) footAcc = 3;
      }
    }
    function min3(v) { return v < 3 ? v : 3; }

    // ---------- weather readers ----------
    const PREC = {clear: 0, light: 0.45, heavy: 0.8, thunder: 1};
    function readK() {   // rain intensity 0..1 (0 in snow, sandstorm, mist, clear)
      const WS = WIN.__weatherState;
      if (WS && typeof WS.intensity === 'number') return (WS.type === 'rain' || WS.type === 'storm') ? clamp01(WS.intensity) : 0;
      try {
        const t = weather.type; if (!PREC[t]) return 0;
        if (typeof DIM !== 'undefined' && DIM && DIM.cur) return 0;
        if (WIN.__snowWx && WIN.__snowWx()) return 0;
        const def = WEATHER[t] ? WEATHER[t].dark : 0.5;
        return PREC[t] * clamp01(weather.dark / Math.max(0.01, def));
      } catch (_) { return 0; }
    }
    const wind = {x: 0, z: 0, s: 0};
    function readWind() {   // wind vector in m/s (Dezign's state: wind 0..1 = speed / 10, windDir = atan2(z, x))
      const WS = WIN.__weatherState;
      if (WS && typeof WS.windDir === 'number') { const s = (WS.wind || 0) * 10; wind.x = Math.cos(WS.windDir) * s; wind.z = Math.sin(WS.windDir) * s; wind.s = WS.wind || 0; return; }
      try { const u = WIN.__rain1500 && WIN.__rain1500.u && WIN.__rain1500.u.uWind; if (u) { wind.x = u.value.x; wind.z = u.value.y; wind.s = Math.min(1, Math.hypot(wind.x, wind.z) / 10); return; } } catch (_) {}
      wind.x = wind.z = wind.s = 0;
    }

    // ---------- spawning rain hits (splashes on block tops, ripples + jets on water) ----------
    const fwd = new THREE.Vector3();
    let hitAcc = 0, scanAcc = 0, dripAcc = 0, lastWind = 0, gustCool = 0, smoothK = 0, offT = 0;
    function waterTop(ix, st, iz) { let y = st; while (y < st + 14 && getB(ix, y, iz) === T.WATER) y++; return y > st ? y : -1; }
    function stepHits(dt, k, t, shelter) {
      const want = (ON.splash || ON.ripple) ? k * RATE * (shelter ? 0.5 : 1) : 0;
      hitAcc += dt * 90 * want;
      if (hitAcc < 1) return;
      camera.getWorldDirection(fwd);
      const fl = Math.hypot(fwd.x, fwd.z) || 1, cx = fwd.x / fl, cz = fwd.z / fl;
      let tries = 0;
      const maxT = TIER === 'low' ? 4 : TIER === 'mid' ? 7 : 12;
      while (hitAcc >= 1 && tries < maxT) {
        tries++; hitAcc -= 1;
        const u = Math.random(), d = 0.8 + u * u * 15, sp = (Math.random() - 0.5) * (d < 3 ? 2.6 : 1.5);
        const ax = P.x + (cx * Math.cos(sp) - cz * Math.sin(sp)) * d, az = P.z + (cz * Math.cos(sp) + cx * Math.sin(sp)) * d;
        const ix = Math.floor(ax), iz = Math.floor(az);
        const st = skyTop(ix, iz); if (!(st > 0)) continue;
        const b = getB(ix, st, iz);
        if (b === T.WATER) {
          const wy = waterTop(ix, st, iz); if (wy < 0 || Math.abs(wy - P.y) > 10) continue;
          if (ON.ripple && ring) addRing(ax, wy - 0.1, az, 0.6 + Math.random() * 0.6, 0.6 + 0.4 * k, 0.8 + Math.random() * 0.4, t);
          if (ON.splash && drop && d < 9 && Math.random() < 0.5) jetAt(ax, wy - 0.1, az, t, wind.x, wind.z);
          continue;
        }
        if (b !== T.AIR && !(PLANT && PLANT[b] === 1)) continue;
        if (!ON.splash || !crown || Math.abs(st - P.y) > 10) continue;
        splashAt(ax, st + (b !== T.AIR ? 0.05 : 0), az, d, t, k, wind.x, wind.z);
      }
      if (hitAcc > 4) hitAcc = 4;
    }
    function stepSatRipples(dt, k, t) {   // rain rings on the satellite pools (Dezign's rings cover his own puddles)
      if (!ring || !satN || spread < 0.3) return;
      if (Math.random() > dt * 12 * k * RATE) return;
      const i = (Math.random() * satN) | 0, o = i * 4, f = clamp01((spread - (0.25 + (i % 4) * 0.17)) / 0.25);
      if (f < 0.3 || Math.abs(sats[o] - P.x) > 16 || Math.abs(sats[o + 2] - P.z) > 16) return;
      const a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * sats[o + 3] * 0.6;
      addRing(sats[o] + Math.cos(a) * rr, sats[o + 1] + 0.01, sats[o + 2] + Math.sin(a) * rr, 0.3 + Math.random() * 0.25, 0.5, 0.6, t);
    }
    function stepDrips(dt, k, wet, t) {
      if (!drip) return;
      scanAcc += dt * (k > 0 || wet > 0.2 ? 40 : 0);
      let sc = 0; while (scanAcc >= 1 && sc < (TIER === 'low' ? 3 : 5)) { scanAcc -= 1; sc++; scanOne(); }
      if (scanAcc > 3) scanAcc = 3;
      if ((offT += dt) > 0.5) { offT = 0; dropFar(); }
      // rain keeps dripping from leaves for a while after (wet tail)
      const dk = k > 0.02 ? k : Math.max(0, wet - 0.2) * 0.7;
      // gust shake: a burst off the leaves when the wind jumps
      gustCool -= dt;
      const jump = wind.s - lastWind; lastWind += (wind.s - lastWind) * Math.min(1, dt * 1.2);
      let burst = 0; if (jump > 0.12 && gustCool <= 0 && dk > 0.05) { burst = TIER === 'low' ? 4 : 8; gustCool = 4; U.gusts = (U.gusts || 0) + 1; }
      dripAcc += dt * 18 * dk * RATE;
      let g = 0;
      while (srcN && (dripAcc >= 1 || burst > 0) && g < 10) {
        g++;
        const i = (Math.random() * srcN) | 0, o = i * 6;
        if (burst > 0) { burst--; if (src[o + 4] !== 1) continue; addDrip(o, t, Math.random() * 0.15); continue; }
        dripAcc -= 1;
        // roof edges with more catchment drip more; leaves drip from anywhere underneath
        if (src[o + 4] === 2 && Math.random() > 0.45 + 0.15 * src[o + 5]) continue;
        addDrip(o, t, 0.25 + Math.random() * 0.6);
      }
      if (dripAcc > 3) dripAcc = 3;
      stepLandings(t, wind.x, wind.z);
    }

    // ---------- per frame: wrap updateWeather last ----------
    const uw = (typeof updateWeather === 'function') ? updateWeather : null;
    if (!uw) { U.err = 'no updateWeather'; return; }
    let hidden = false, solo = '';
    updateWeather = function (dt) {
      const r = uw.apply(this, arguments);
      try {
        const fdt = Math.min(dt || 0.016, 0.1); clock += fdt; const t = clock;
        uni.uTime.value = t;
        const kRaw = readK();
        smoothK += (kRaw - smoothK) * Math.min(1, fdt * 1.5); if (smoothK < 0.004) smoothK = 0;
        const k = smoothK, wet = typeof WIN.__rainWet === 'number' ? WIN.__rainWet : k;
        const WS = WIN.__weatherState, shelter = !!(WS && WS.sheltered);
        U.on = k > 0.02; U.k = Math.round(k * 1000) / 1000;
        readWind(); uni.uWind.value.set(wind.x, wind.z);
        if (k > 0.02) {
          if (ON.splash && !crown) buildCrown();
          if (ON.splash && !drop) buildDrops();
          if (ON.ripple && !ring) buildRings();
          if (ON.drip && !drip) buildDrips();
          if (ON.stream && !strm) buildStreams();
          if (ON.puddle && !film) buildFilm();
          if (!drop && (ON.drip || ON.stream)) buildDrops();
          if (!crown && (ON.drip || ON.stream) && ON.splash) buildCrown();
        }
        stepHits(fdt, k, t, shelter);
        if (ON.ripple) stepSatRipples(fdt, k, t);
        if (ON.drip) stepDrips(fdt, k, wet, t);
        if (ON.stream) stepStreams(fdt, k, t, wind.x, wind.z);
        if (ON.puddle) stepFilm(fdt, k, wet, t);
        posDirty = 0;   // drop positions live in aO (GPU motion); the position buffer is never re-uploaded
        if (crown) crown.mesh.visible = !hidden && t - crLast < 0.5;
        if (drop) drop.mesh.visible = !hidden && t - drLast < 1;
        if (ring) ring.mesh.visible = !hidden && t - rgLast < 1.3;
        if (drip) drip.mesh.visible = !hidden && t < dpLast + 0.1;
        if (hidden) { if (film) film.mesh.visible = false; if (strm) strm.mesh.visible = false; }
        if (solo) { const L = [crown, drop, ring, film, drip, strm]; for (let i = 0; i < 6; i++) if (L[i] && L[i].mesh.name !== solo) L[i].mesh.visible = false; }
        U.src = srcN;
      } catch (e) { ERR(e); }
      return r;
    };
    U.hide = v => { hidden = !!v; };
    U.solo = n => { solo = n || ''; };   // test helper: draw only the named skrain mesh
    U.testRing = (x, y, z, size, dur) => { if (!ring) buildRings(); addRing(x, y, z, size || 1, 1, dur || 30, clock); };   // test helper
    U.build = () => { if (ON.splash) { if (!crown) buildCrown(); if (!drop) buildDrops(); } if (ON.ripple && !ring) buildRings(); if (ON.drip && !drip) buildDrips(); if (ON.stream && !strm) buildStreams(); if (ON.puddle && !film) buildFilm(); };   // test helper: build every pool now (shader compile check)
    U.dbg = () => { const o = {t: clock, rings: [], crowns: 0, drawn: {}}; [crown, drop, ring, film, drip, strm].forEach(m => { if (!m) return; const ms = m.mesh; if (!ms.userData.dbg) { ms.userData.dbg = 1; ms.userData.n = 0; ms.onAfterRender = () => { ms.userData.n++; }; } o.drawn[ms.name] = ms.userData.n; }); if (ring) { const A = ring.a.aA.array, B = ring.a.aB.array; for (let i = 0; i < N_RING; i++) { const age = (clock - A[i * 4 + 3]) / B[i * 4 + 2]; if (age >= 0 && age <= 1) o.rings.push([+A[i * 4].toFixed(1), +A[i * 4 + 1].toFixed(2), +A[i * 4 + 2].toFixed(1), +age.toFixed(2), +B[i * 4].toFixed(2)]); } o.vis = ring.mesh.visible; o.inScene = !!ring.mesh.parent; o.uT = uni.uTime.value; o.fog = [uni.uFogNear.value, uni.uFogFar.value]; o.light = uni.uLight.value; } return o; };   // test/screenshot helper: hides every mesh this patch draws
    U.info = () => ({
      on: U.on, k: U.k, tier: U.tier, caps: U.caps, splashes: U.splashes, drops: U.drops, rings: U.rings, drips: U.drips,
      streams: U.streams, films: U.films, sats: U.sats, satLive: U.satLive || 0, spread: U.spread, src: U.src, gusts: U.gusts || 0,
      wind: [Math.round(wind.x * 10) / 10, Math.round(wind.z * 10) / 10], flags: U.flags, err: U.err, off: U.off,
      meshes: [crown, drop, ring, film, drip, strm].filter(Boolean).map(m => m.mesh.name + (m.mesh.visible ? '+' : '-'))
    });
  } catch (e) { ERR(e); }
})(window);
