/* ===================== GLX-RAIN1500 (weather realism v6): wind-driven rain sheets, rain rings, storm cloud deck,
   real lightning, drifting valley mist, drips, slow drying and the odd rainbow. Built on 1440 / 1471 / 1480 / 1490,
   which stay in place. Everything is procedural (canvas textures, instanced quads, one Points cloud): no downloads,
   no full-screen post effects, no normal or roughness maps.
   - Gusts: squalls swing and strengthen the 1440 wind each frame, so the rain angle shifts with the gusts (__noRainGust1500).
   - Rain sheets: a few tall ragged rain curtains sweep downwind across the hills; terrain hides them (__noRainSheet1500).
   - Rings: expanding rain rings on puddle surfaces and faint splash rings on open wet ground (__noRainRing1500).
   - Cloud deck: two cloud layers projected onto the far plane (flat-deck ray trick) with a one-tap light-offset
     shade for dark undersides; they move with the wind and darken as the storm builds (__noRainCloud1500).
   - Lightning: strike() is wrapped; multi-stroke flicker, the clouds light up around the bolt, and the sun light
     flashes blue-white from the bolt's side for a moment (ground and trees). Distant sheet lightning in storms.
     Event 'glencraft-lightning' {distance, intensity} (visual flash flag __noRainBolt1500).
   - Mist: soft valley mist banks sit in the low ground and drift with the wind, most in and after rain (__noRainMist1500).
   - Drips: drops fall from leaf and roof edges near you while it rains and for a while after (__noRainDrip1500).
   - Drying: after rain, __rainWet now decays over about two and a half minutes instead of 20 s (__noRainDry1500).
   - Rainbow: sometimes, when the rain stops and the sun is out and low enough, a primary and faint secondary bow
     appear opposite the sun (__noRainbow1500). ?rainbow=1 always shows one after rain.
   - Audio hooks for the sound designer (no audio here): window.__weatherState {type, intensity, wind, windDir, sheltered, snow}
     every ~250 ms and the 'glencraft-lightning' event {distance, intensity}. Neither exists when __noRain1500 is set.
   Off: window.__noRain1500 = 1, or localStorage glen_rain1500 = 'off'. Grass, foliage, the hand, the rig and guns are not touched. ===================== */
(function rain1500(WIN) {
  const U = WIN.__rain1500 = {err: null, on: false, k: 0, cloud: 0, sheets: 0, rings: 0, mist: 0, drips: 0, bolts: 0, sheet: 0, rainbow: 0, dry: 0, tier: '', hooks: 0, vis: 0};
  const ERR = e => { if (!U.err) U.err = String(e && e.stack || e).slice(0, 300); try { console.warn('rain1500', e); } catch (_) {} };
  let OFF = false;
  try { if (WIN.__noRain1500 || (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rain1500') === 'off')) OFF = true; } catch (_) {}
  if (WIN.__noRain1440) OFF = true;
  if (OFF) { U.off = 1; U.info = () => ({off: 1}); return; }
  if (typeof THREE === 'undefined' || typeof scene === 'undefined') { U.err = 'no three'; return; }
  const now = () => (typeof performance !== 'undefined' ? performance.now() * 0.001 : Date.now() * 0.001);
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const R0 = () => WIN.__rain1440, R1 = () => WIN.__rain1471, R5 = () => WIN.__rain1490;

  // ---------- shared weather readers ----------
  const PREC = {clear: 0, light: 0.45, heavy: 0.8, thunder: 1};
  function wType() { try { return (typeof weather !== 'undefined' && weather && weather.type) || 'clear'; } catch (_) { return 'clear'; } }
  function isSnow() { try { return !!(WIN.__snowWx && WIN.__snowWx()); } catch (_) { return false; } }
  function inDim() { try { return !!(typeof DIM !== 'undefined' && DIM && DIM.cur); } catch (_) { return false; } }
  function caveDeep() { try { return (WIN.__c216 && WIN.__c216.deep) || (typeof caveK === 'number' ? caveK : 0) || 0; } catch (_) { return 0; } }
  const windV = {x: 0.6, z: 0.3};
  function readWind() {
    try {
      const r0 = R0(); const u = r0 && r0.meshes && r0.meshes.drops && r0.meshes.drops.material && r0.meshes.drops.material.uniforms;
      const w = (u && u.uWind) || (R1() && R1().u && R1().u.uWind);
      if (w && w.value) { windV.x = w.value.x; windV.z = w.value.y; return w; }
    } catch (_) {}
    const t = now(); const g = Math.max(0, Math.sin(t * 0.31) * Math.sin(t * 0.083 + 0.7) + 0.35 * Math.sin(t * 1.1));
    const a = 0.7 + 0.45 * Math.sin(t * 0.045); windV.x = Math.cos(a) * (1.4 + 3.2 * g); windV.z = Math.sin(a) * (1.4 + 3.2 * g);
    return null;
  }

  // ---------- audio hooks (spec agreed with the sound designer, see tools/rain-v6-source/AUDIO-HOOKS.md) ----------
  // window.__weatherState = {type, intensity, wind, windDir, sheltered, snow}, refreshed about every 250 ms.
  // type: 'clear'|'rain'|'storm'|'snow'|'sandstorm'|'mist'; intensity 0-1; wind 0-1; windDir radians.
  // 'glencraft-lightning' CustomEvent on window, detail {distance (blocks, ~20-400), intensity 0-1}, at flash time.
  // Neither exists when __noRain1500 is set (we return before this point).
  const HOOKS = !OFF;
  const WS = {type: 'clear', intensity: 0, wind: 0, windDir: 0, sheltered: false, snow: false};
  if (HOOKS) { WIN.__weatherState = WS; U.hooks = 1; }
  let stT = 0, intS = 0, mistLvl = 0;
  function fireLightning(distance, intensity) {
    if (!HOOKS) return;
    const d = Math.max(20, Math.min(400, distance)), it = clamp01(intensity);
    U.lastBolt = {distance: Math.round(d * 10) / 10, intensity: Math.round(it * 100) / 100};
    try { WIN.dispatchEvent(new CustomEvent('glencraft-lightning', {detail: {distance: U.lastBolt.distance, intensity: U.lastBolt.intensity}})); } catch (_) {}
  }
  function updateState(dt, precipK, snow) {
    if (!HOOKS) return;
    try {
      const t = wType(), cave = caveDeep(), dim = inDim();
      let target = 0;
      if (!dim && PREC[t]) {
        const def = (typeof WEATHER !== 'undefined' && WEATHER[t]) ? WEATHER[t].dark : 0.5;
        const ramp = clamp01((typeof weather !== 'undefined' ? weather.dark : def) / Math.max(0.01, def));
        target = PREC[t] * ramp * (1 - clamp01(cave));
      }
      intS += (target - intS) * Math.min(1, dt * 1.5);
      if (Math.abs(target - intS) < 0.002) intS = target;
      if ((stT -= dt) > 0) return;
      stT = 0.25;
      let sand = false, sandK = 0;
      try { const c = WIN.__c243; if (c && c.desert && (c.storm || 0) > 0.05) { sand = true; sandK = clamp01(c.storm); } } catch (_) {}
      let above = false; try { above = P.y >= ((typeof SEA === 'number' ? SEA : 41) + 30); } catch (_) {}
      const snowNow = !!snow || above;
      let type = 'clear', inten = 0;
      if (sand) { type = 'sandstorm'; inten = sandK; }
      else if (PREC[t] && !dim && snow) { type = 'snow'; inten = intS; }
      else if (t === 'thunder' && !dim) { type = 'storm'; inten = intS; }
      else if (PREC[t] && !dim) { type = 'rain'; inten = intS; }
      else if (mistLvl > 0.25 && !dim) { type = 'mist'; inten = mistLvl; }
      WS.type = type; WS.intensity = Math.round(clamp01(inten) * 1000) / 1000;
      WS.wind = Math.round(clamp01(Math.hypot(windV.x, windV.z) / 10) * 1000) / 1000;
      WS.windDir = Math.round(Math.atan2(windV.z, windV.x) * 1000) / 1000;
      let cov = false;
      try { cov = typeof skyTop === 'function' && skyTop(Math.floor(P.x), Math.floor(P.z)) > P.y + 1.6; } catch (_) {}
      WS.sheltered = !!cov; WS.snow = snowNow;
    } catch (e) { ERR(e); }
  }

  // wrap strike() early so the event works even with the visuals off
  let boltInfo = null, boltSeq = 0;
  try {
    if (typeof strike === 'function') {
      const st0 = strike;
      strike = function () {
        let b0 = null; try { b0 = typeof bolt !== 'undefined' ? bolt : null; } catch (_) {}
        const r = st0.apply(this, arguments);
        try {
          const b1 = typeof bolt !== 'undefined' ? bolt : null;
          if (!b1 || b1 === b0) return r;
          let x = P.x, y = P.y, z = P.z;
          if (typeof bolt !== 'undefined' && bolt && bolt.geometry && bolt.geometry.attributes.position) {
            const a = bolt.geometry.attributes.position.array, n = a.length;
            if (n >= 3) { x = a[n - 3]; y = a[n - 2]; z = a[n - 1]; }
          }
          const d = Math.hypot(P.x - x, P.z - z);
          boltInfo = {x, y, z, d, t0: now(), kind: 'strike', seq: ++boltSeq};
          U.bolts++;
          fireLightning(d, 1 - Math.min(0.7, d / 120));
        } catch (e) { ERR(e); }
        return r;
      };
    }
  } catch (e) { ERR(e); }
  U.testBolt = (dist) => {
    const d = dist == null ? 25 : dist;
    let bx, bz;
    if (U.atmo1505 && typeof camera !== 'undefined' && camera) {
      const fd = new THREE.Vector3(); camera.getWorldDirection(fd);
      const hl = Math.hypot(fd.x, fd.z) || 1;
      const fx = fd.x / hl, fz = fd.z / hl;
      const ang = -0.04; // centered in open sky corridor for dramatic framing
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const dx = fx * ca - fz * sa, dz = fx * sa + fz * ca;
      const bd = Math.max(58, Math.min(95, d * 2.8));
      bx = P.x + dx * bd; bz = P.z + dz * bd;
    } else {
      const a = Math.random() * 6.283;
      bx = P.x + Math.cos(a) * d; bz = P.z + Math.sin(a) * d;
    }
    boltInfo = {x: bx, y: P.y, z: bz, d, t0: now(), kind: 'test', seq: ++boltSeq};
    fireLightning(d, 1 - Math.min(0.7, d / 120));
  };

  let squall = 0;

  try {
    const PH = typeof touchMode !== 'undefined' && !!touchMode;
    const TV = /SMART-TV|SmartTV|BRAVIA|WebOS|webOS|Tizen|CrKey|AFT[A-Z0-9]|Android TV|AndroidTV|GoogleTV|HbbTV|Roku/i.test((typeof navigator !== 'undefined' && navigator.userAgent) || '');
    const PQ = typeof QUALITY !== 'undefined' && QUALITY === 'phone';
    const LOW = PH || TV || PQ;
    const G = typeof GFX !== 'undefined' ? GFX : 'fancy';
    const PF = typeof PERF !== 'undefined' && PERF;
    const TIER = U.tier = (PF || G === 'fast') ? 'low' : (!LOW && (G === 'realistic' || G === 'photo') ? 'full' : 'mid');
    // phone cost trim (v6 perf pass): fewer sheets / rings / mist banks / drips on mid and low; old counts kept in N_*_OLD
    const N_SHEET_OLD = TIER === 'low' ? 3 : TIER === 'mid' ? 5 : 7, N_RING_OLD = TIER === 'low' ? 24 : TIER === 'mid' ? 40 : 72;
    const N_MIST_OLD = TIER === 'low' ? 4 : TIER === 'mid' ? 7 : 10, N_DRIP_OLD = TIER === 'low' ? 12 : TIER === 'mid' ? 24 : 40;
    const TRIM = !WIN.__noRainTrim1500;
    // v6b fix pass (GLX-RAIN1501): soft light rain curtains that stay >= 25 blocks away, cloud deck strictly sky, readable pools
    let FIX = !WIN.__noRainFix1501;
    try { if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rainfix1501') === 'off') FIX = false; } catch (_) {}
    U.fix = FIX ? 1 : 0;
    // GLX-RAIN1502f (v1.2.311 rain richness): reflective Fresnel puddles + crisp splash rings (__noRainPuddleRich1502 / localStorage glen_rainpuddlerich1502='off'),
    // and smooth radial/box alpha feathering of the ground quads so no hard rectangle ever shows (__noRainMistEdgeFix1502 / glen_rainmistedge1502='off').
    // The richer streaks (__noRainRich1502 / glen_rainrich1502='off') are defined next to SOFT2 below. Old shaders and values are kept for flag-off.
    let PUDR = FIX && !WIN.__noRainPuddleRich1502, MEF = FIX && !WIN.__noRainMistEdgeFix1502;
    try { if (typeof localStorage !== 'undefined') { if (localStorage.getItem('glen_rainpuddlerich1502') === 'off') PUDR = false; if (localStorage.getItem('glen_rainmistedge1502') === 'off') MEF = false; } } catch (_) {}
    U.puddleRich1502 = PUDR ? 1 : 0; U.mistEdge1502 = MEF ? 1 : 0;
    // GLX-RAIN1504 (Rain Ultra): full cinematic storm overhaul — volumetric wind-swept rain sheets & directional
    // light-catching multi-layer streaks, peripheral camera lens droplets, 3D upward ground/puddle splash crowns,
    // low rain spray, enhanced wet reflective terrain sheen, and dramatic storm clouds & lightning.
    // Off: window.__noRainUltra = 1, ?noRainUltra=1, or localStorage glen_rainultra = 'off'
    let ULTRA = FIX && !WIN.__noRainUltra;
    try {
      if (typeof location !== 'undefined' && /[?&]noRainUltra=1\b/i.test(location.search || '')) ULTRA = false;
      if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rainultra') === 'off') ULTRA = false;
    } catch (_) {}
    U.ultra1504 = ULTRA ? 1 : 0;
    // GLX-ATMO1505: 3D forked lightning + cloud sheet-lightning bloom, Scottish Highland valley mist & horizon light break,
    // true wet-surface Fresnel + directional lightning specular sheen, and gravity-sliding edge-only lens droplets.
    // Off: window.__noAtmo1505 = 1, ?noAtmo1505=1, or localStorage glen_atmo1505 = 'off'
    let ATMO = ULTRA && !WIN.__noAtmo1505;
    try {
      if (typeof location !== 'undefined' && /[?&]noAtmo1505=1\b/i.test(location.search || '')) ATMO = false;
      if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_atmo1505') === 'off') ATMO = false;
    } catch (_) {}
    U.atmo1505 = ATMO ? 1 : 0;
    const N_SHEET = ULTRA ? (TIER === 'low' ? 3 : TIER === 'mid' ? 4 : 9) : (TRIM ? (TIER === 'low' ? 2 : TIER === 'mid' ? 3 : 7) : N_SHEET_OLD);
    const N_CROWN = TIER === 'low' ? 14 : TIER === 'mid' ? 22 : 56;   // GLX-RAIN1504b: leaner crowns on phones
    const N_RING = TRIM ? (TIER === 'low' ? (PUDR ? 18 : 14) : TIER === 'mid' ? (PUDR ? 40 : 24) : 72) : N_RING_OLD;   // GLX-RAIN1502f: rich rings live ~1 s, so a few more slots (tiny quads)
    const N_MIST = TRIM ? (TIER === 'low' ? 3 : TIER === 'mid' ? 4 : 10) : N_MIST_OLD;
    const N_DRIP = TRIM ? (TIER === 'low' ? 8 : TIER === 'mid' ? 12 : 40) : N_DRIP_OLD;
    const HALF = TRIM && TIER !== 'full';   // mist + drips step at half rate on mid / low
    let halfF = 0, mistDt = 0, dripDt = 0;
    U.trim = TRIM ? 1 : 0;
    const ON = {
      gust: !WIN.__noRainGust1500, sheet: !WIN.__noRainSheet1500, ring: !WIN.__noRainRing1500, cloud: !WIN.__noRainCloud1500,
      bolt: !WIN.__noRainBolt1500, mist: !WIN.__noRainMist1500, drip: !WIN.__noRainDrip1500, dry: !WIN.__noRainDry1500, bow: !WIN.__noRainbow1500
    };
    U.flags = ON;
    let FORCE_BOW = false;
    try { FORCE_BOW = /[?&]rainbow=1\b/.test(location.search) || !!WIN.__rainbow1500; } catch (_) {}

    // ---------- shared uniforms ----------
    const uni = {
      uTime: {value: 0}, uK: {value: 0}, uFogCol: {value: new THREE.Color(0x6a7682)}, uFogNear: {value: 14}, uFogFar: {value: 70},
      uWind: {value: new THREE.Vector2(1, 0)}, uTex: {value: null}, uStreak: {value: null}, uLight: {value: 1}
    };
    U.u = uni;

    // ---------- procedural textures (built on first use) ----------
    function canvasTex(c, wrap) {
      const t = new THREE.CanvasTexture(c);
      t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.needsUpdate = true;
      return t;
    }
    // tileable value-noise fbm: R = billowy clouds (5 octaves), G = fine detail (3 octaves, offset)
    function makeNoiseTex() {
      const S = LOW ? 128 : 256, c = document.createElement('canvas'); c.width = c.height = S;
      const g = c.getContext('2d'), im = g.createImageData(S, S), a = im.data;
      let seed = 1500;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const grids = [];
      for (let o = 0; o < 6; o++) { const n = 4 << o; const arr = new Float32Array(n * n); for (let i = 0; i < arr.length; i++) arr[i] = rnd(); grids.push({n, arr}); }
      const vn = (gr, x, y) => {
        const n = gr.n, fx = x * n, fy = y * n, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
        const x0 = ((ix % n) + n) % n, y0 = ((iy % n) + n) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n, A = gr.arr;
        const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
        const v0 = A[y0 * n + x0] + (A[y0 * n + x1] - A[y0 * n + x0]) * sx, v1 = A[y1 * n + x0] + (A[y1 * n + x1] - A[y1 * n + x0]) * sx;
        return v0 + (v1 - v0) * sy;
      };
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S, v = y / S;
        let f = 0, amp = 0.5, tot = 0;
        for (let o = 0; o < 5; o++) { f += vn(grids[o], u, v) * amp; tot += amp; amp *= 0.5; }
        f /= tot;
        let d = 0; amp = 0.5; tot = 0;
        for (let o = 2; o < 5; o++) { d += vn(grids[o + 1 > 5 ? 5 : o + 1], u + 0.37, v + 0.61) * amp; tot += amp; amp *= 0.55; }
        d /= tot;
        const o4 = (y * S + x) * 4;
        a[o4] = Math.max(0, Math.min(255, (f - 0.5) * 1.8 * 255 + 128)); a[o4 + 1] = Math.max(0, Math.min(255, (d - 0.5) * 1.6 * 255 + 128));
        a[o4 + 2] = 128; a[o4 + 3] = 255;
      }
      g.putImageData(im, 0, 0);
      return canvasTex(c, true);
    }
    // rain streak strip for the curtains: thin vertical streaks of random brightness and length
    function makeStreakTex() {
      const Wd = 128, Hd = 256, c = document.createElement('canvas'); c.width = Wd; c.height = Hd;
      const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, Wd, Hd);
      let seed = 77; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      for (let i = 0; i < 420; i++) {
        const x = rnd() * Wd, y = rnd() * Hd, L = 18 + rnd() * 70, a = 0.25 + rnd() * 0.75, w = rnd() < 0.2 ? 1.6 : 1;
        const gr = g.createLinearGradient(0, y, 0, y + L); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = gr; g.fillRect(x, y, w, L); if (y + L > Hd) g.fillRect(x, y - Hd, w, L);
      }
      return canvasTex(c, true);
    }
    let texReady = false;
    function ensureTex() {
      if (texReady) return true;
      try { uni.uTex.value = makeNoiseTex(); uni.uStreak.value = makeStreakTex(); texReady = true; } catch (e) { ERR(e); }
      return texReady;
    }
    const FOG_GLSL = 'uniform vec3 uFogCol; uniform float uFogNear, uFogFar;\n';
    const FAR_VS = ' gl_Position.z = gl_Position.w * 0.99995;\n';

    // ---------- 0. storm dome fix (GLX-RAIN1501): the v5 storm dome (rain1490-storm-dome, radius 128) was drawn with depthTest off after the
    // opaque pass, so it painted a dark see-through arch over every hill, tree and tower above the horizon. Put it on the far plane with depth test on. ----------
    let domeDone = false, domeT = 0;
    function fixDome(dt) {
      if (!FIX || domeDone) return;
      if ((domeT -= dt) > 0) return;
      domeT = 1;
      const d = scene.getObjectByName('rain1490-storm-dome');
      if (!d || !d.material || !d.material.vertexShader) return;
      const m = d.material;
      U.domeOld = {depthTest: m.depthTest, ro: d.renderOrder};
      m.vertexShader = 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0); gl_Position.z = gl_Position.w * 0.99995; }';
      m.depthTest = true; m.depthFunc = THREE.LessEqualDepth; m.needsUpdate = true;
      domeDone = true; U.dome = 1;
    }
    // ---------- 0b. fine rain (GLX-RAIN1501): the near streaks (1440/1471/1480 share one material), the 1480 close drops, the 1480 far curtain and the
    // old 1440 sheets all read as hair-thin, low-alpha, sky-tinted grey-blue rain with soft ends, no bright heads and no white dashes. ----------
    let FINE = FIX && !WIN.__noRainFine1501;
    try { if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rainfine1501') === 'off') FINE = false; } catch (_) {}
    U.fine = {on: FINE ? 1 : 0, drops: 0, close: 0, far: 0, sheets: 0};
    const fineU = {uInvH: {value: 1 / 390}};
    const SOFT = FINE && !WIN.__noRainSoft1501;
    // GLX-RAIN1502: close-up streak softening. The nearest drops read as short bright white ticks (worst looking down at wet ground).
    // Near drops now fade out smoothly inside ~4.5 blocks, stay ~1.2 px wide, fade when seen end-on, and are slightly longer, softer-edged,
    // lower-contrast cool storm-grey streaks. Mid-range density is kept. Off: window.__noRainCloseSoft1502 or localStorage glen_rainclosesoft1502 = 'off'
    let SOFT2 = SOFT && !WIN.__noRainCloseSoft1502;
    try { if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rainclosesoft1502') === 'off') SOFT2 = false; } catch (_) {}
    U.closeSoft1502 = SOFT2 ? 1 : 0;
    // GLX-RAIN1502f: richer streaks = per-drop brightness / length variation, a crisp luminous cool silver-blue head tapering into a soft misty tail,
    // coherent wind-slant patches, subtle twinkle, lightning glints, and silver-blue far curtains. Near-camera + end-on fades from 1502 are untouched.
    let RICH = SOFT2 && !WIN.__noRainRich1502;
    try { if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rainrich1502') === 'off') RICH = false; } catch (_) {}
    U.rich1502 = RICH ? 1 : 0;
    // GLX-RAIN1503 (v1.2.316): falling drops only. Physically-inspired motion-blur streaks: 16 view-aligned streaks per drop instance,
    // length = fall speed x a ~1/30 s 'shutter' with per-drop speed/length variation, alpha conserved over the streak so long streaks stay
    // see-through, pixel-coverage AA (sub-pixel far drops get 1 px wide and fainter instead of shimmering), defocus-soft near drops (few, wider,
    // fainter), crisp mid layer, fine far layer fading into the fog, fake refraction (each drop shows the bright sky above it, so drops read
    // light against dark ground and low-contrast against the sky), a faint leading-tip glint instead of a white dot, lightning glints.
    // Puddles, rings, wet ground, clouds, sky, mist and rain sheets are NOT touched. Off: window.__noRainDrops1503 or localStorage glen_raindrops1503 = 'off'
    let DR3 = FINE && !WIN.__noRainDrops1503;
    try { if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_raindrops1503') === 'off') DR3 = false; } catch (_) {}
    U.drops1503 = DR3 ? 1 : 0;
    let fineT = 0;
    let c70List = null;
    function fixFine(dt) {
      if (!FINE) return;
      try { const c = WIN.__c164; if (c && c.sheets) { for (const s of c.sheets) s.m.opacity *= 0.1; U.fine.sheets = 1; } } catch (_) {}
      if (ULTRA) { try {   // GLX-RAIN1504b: the old c70 world-space rain quads can sit inside a Group (not only top-level scene.children) and may be re-shown by their own updater; find them anywhere and keep them hidden
        if (!c70List || fineT <= 0) { const f = []; scene.traverse(o => { if (o && o.isInstancedMesh && o.renderOrder === 5 && o.material && o.material.isMeshBasicMaterial && o.material.color && o.material.color.getHex() === 0xb4c4d6) f.push(o); }); if (f.length) c70List = f; }
        if (c70List) { for (const o of c70List) { o.visible = false; o.material.visible = false; o.material.opacity = 0; } U.fine.c70 = c70List.length; }
      } catch (_) {} }
      try { fineU.uInvH.value = 1 / Math.max(1, renderer.domElement.height || 390); } catch (_) {}
      if ((fineT -= dt) > 0) return;
      fineT = 1;
      try {
        const r0 = R0(), dr = r0 && r0.meshes && r0.meshes.drops;
        if (dr && dr.material && !U.fine.drops && dr.material.vertexShader && dr.geometry && dr.geometry.attributes.position) {
          const m = dr.material, g = dr.geometry;
          U.fine.old = {vs: m.vertexShader, fs: m.fragmentShader, pos: g.attributes.position};
          g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0, -1, 0, 1, 1, 0, 1, 1, 1, 1, -1, 0, 1, 1, 1, 1, -1, 1, 1, -1, 0, 2, 1, 0, 2, 1, 1, 2, -1, 0, 2, 1, 1, 2, -1, 1, 2, -1, 0, 3, 1, 0, 3, 1, 1, 3, -1, 0, 3, 1, 1, 3, -1, 1, 3, -1, 0, 4, 1, 0, 4, 1, 1, 4, -1, 0, 4, 1, 1, 4, -1, 1, 4, -1, 0, 5, 1, 0, 5, 1, 1, 5, -1, 0, 5, 1, 1, 5, -1, 1, 5, -1, 0, 6, 1, 0, 6, 1, 1, 6, -1, 0, 6, 1, 1, 6, -1, 1, 6, -1, 0, 7, 1, 0, 7, 1, 1, 7, -1, 0, 7, 1, 1, 7, -1, 1, 7]), 3));   // GLX-RAIN1501c: 8 streak quads per drop instance (density x8, GPU only)
          m.uniforms.uInvH = fineU.uInvH;
          m.vertexShader =
            'attribute vec3 aPos; attribute vec3 aVar; uniform vec2 uWind; uniform float uR; uniform float uCamMove; uniform float uInvH; varying vec2 vUv; varying float vA; varying float vT;' + (SOFT2 ? ' varying float vMid;' : '') + '\n' +
            'float h1(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' +
            'void main() {\n float cp = position.z; vec3 base = aPos; float hh = h1(aPos + cp * 7.0);\n' +
            ' float jr = (hh - 0.5) * 0.14; vec2 wd = vec2(uWind.x * cos(jr) - uWind.y * sin(jr), uWind.x * sin(jr) + uWind.y * cos(jr));\n' +
            ' vec3 vel = vec3(wd.x, -aVar.x, wd.y); vec3 ax = normalize(vel);\n' +
            ' if (cp > 0.5) base += vec3(hh - 0.5, (h1(aPos.zxy + cp * 3.7) - 0.5) * 1.4, h1(aPos.yzx + cp * 5.3) - 0.5) * (1.3 + 0.5 * cp);\n' +
            ' float L = aVar.x * 0.034 * aVar.y * (0.42 + 0.30 * hh) * (1.0 + uCamMove * 0.5)' + (SOFT2 ? ' * 1.45' : '') + ';\n' +   // GLX-RAIN1502: longer, softer motion streaks
            ' vec3 mid = base - ax * (L * position.y); float d = distance(cameraPosition, mid);\n' +
            ' vec3 side = normalize(cross(ax, normalize(cameraPosition - mid)));\n' +
            (SOFT2 ? ' float w = d * 2.5 / projectionMatrix[1][1] * uInvH * (0.85 + 0.3 * hh) * mix(0.75, 1.0, smoothstep(0.8, 3.5, d));   // GLX-RAIN1502: ~1.2 px, thinner still near the lens\n' :
            ' float w = d * 3.4 / projectionMatrix[1][1] * uInvH * (0.85 + 0.3 * hh);   // GLX-RAIN1501c: ~1.7 px hairline\n') +
            ' vec3 wp = mid + side * position.x * w;\n' +
            ' float fade = (1.0 - smoothstep(uR * 0.55, uR * 1.02, d)) * smoothstep(0.35, 1.8, d);\n' +
            ' float dep = 1.0 - smoothstep(3.0, 12.0, d);\n' +
            (SOFT2 ?
            ' float nf = smoothstep(1.1, 4.5, d); float eo = abs(dot(ax, normalize(mid - cameraPosition)));\n' +   // GLX-RAIN1502: gentle near-camera fade + end-on fade
            ' vMid = smoothstep(3.0, 7.0, d); vA = fade * nf * (1.0 - 0.85 * smoothstep(0.70, 0.96, eo)) * mix(0.55, 0.78, hh) * (cp > 0.5 ? 0.9 : 1.0); vT = 1.15; vUv = vec2(position.x * 0.5 + 0.5, position.y);\n' :   // 1502b: mid-range keeps contrast
            ' vA = fade * mix(0.58, 0.80, hh) * mix(0.80, 1.0, dep) * (cp > 0.5 ? 0.9 : 1.0); vT = mix(1.0, 0.7, dep); vUv = vec2(position.x * 0.5 + 0.5, position.y);\n') +
            ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}';
          m.fragmentShader =
            'uniform vec3 uCol; uniform float uK; uniform float uLight; varying vec2 vUv; varying float vA; varying float vT;' + (SOFT2 ? ' varying float vMid;' : '') + '\n' +
            'void main() {\n float x = vUv.x * 2.0 - 1.0; float ex = exp(-x * x * 3.2);\n' +
            (SOFT2 ? ' float ey = smoothstep(0.0, 0.42, vUv.y) * smoothstep(1.0, 0.58, vUv.y);\n' : ' float ey = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.70, vUv.y);\n') +   // GLX-RAIN1502: long soft taper both ends
            ' float a = vA * pow(ex, vT) * ey; if (a < 0.006) discard;\n' +
            ' vec3 gr = vec3(dot(uCol, vec3(0.333))) * vec3(0.84, 0.92, 1.06);\n' +
            ' vec3 c = mix(uCol, gr, 0.5) * (1.25 + 0.15 * uLight) + vec3(0.36, 0.39, 0.43);   // GLX-RAIN1501c: light grey-white hairlines, clearly visible\n' +
            (SOFT2 ? ' vec3 sg = vec3(0.58, 0.63, 0.69) * (0.92 + 0.18 * uLight); vec3 nearC = min(mix(c * 0.82, sg, 0.55), vec3(0.72, 0.76, 0.82)); vec3 midC = min(c * 0.90, vec3(0.80, 0.84, 0.89));\n' +
            ' gl_FragColor = vec4(mix(nearC, midC, vMid), min(a, mix(0.40, 0.58, vMid)));\n}' :   // GLX-RAIN1502: near = soft cool storm grey (cap 0.72-0.82, alpha<=0.40); mid-range keeps readable density (cap 0.80-0.89, alpha<=0.58), never white   // GLX-RAIN1502: cool storm grey, lower contrast, no white
            SOFT ? ' gl_FragColor = vec4(min(c * 0.92, vec3(0.84, 0.87, 0.91)), min(a, 0.62));\n}' :   // GLX-RAIN1501d: softer grey hairlines, no white dashes (off: __noRainSoft1501)
            ' gl_FragColor = vec4(min(c, vec3(0.92, 0.94, 0.98)), min(a, 0.72));\n}');
          if (RICH) {   // GLX-RAIN1502f: richer streaks (old SOFT2 shader strings above are untouched and used when __noRainRich1502 is set)
            m.vertexShader = m.vertexShader
              .replace('varying float vT;', 'varying float vT; varying float vH; uniform float uTime;')
              .replace(' float jr =', ' float h2 = h1(aPos.zxy * 1.31 + cp * 2.9 + 5.0); vH = h2;\n float jr =')
              .replace(' vec3 vel = vec3(wd.x, -aVar.x, wd.y);', ' wd *= 1.0 + 0.20 * sin(dot(aPos.xz, vec2(0.11, 0.07)) + uTime * 0.35);   // coherent wind-slant patches\n vec3 vel = vec3(wd.x, -aVar.x, wd.y);')
              .replace(' * 1.45;', ' * 1.45 * (0.72 + 0.62 * h2);')
              .replace('mix(0.55, 0.78, hh)', 'mix(0.55, 0.78, hh) * mix(0.62, 1.22, h2)');
            m.fragmentShader =
              'uniform vec3 uCol; uniform float uK; uniform float uLight; uniform float uTime; uniform float uFlash; varying vec2 vUv; varying float vA; varying float vT; varying float vMid; varying float vH;\n' +
              'void main() {\n float x = vUv.x * 2.0 - 1.0; float ex = exp(-x * x * 3.2); float y = vUv.y;\n' +
              ' float head = exp(-pow((y - 0.13) / 0.085, 2.0));\n' +
              ' float tail = pow(1.0 - smoothstep(0.0, 1.0, y), 1.5) * smoothstep(0.0, 0.05, y);\n' +
              ' float a = vA * pow(ex, vT) * (tail * 0.62 + head * (0.45 + 0.5 * vH));\n' +
              ' a *= (0.84 + 0.16 * sin(uTime * (5.0 + 9.0 * vH) + vH * 50.0)) * (1.0 + 0.9 * uFlash); if (a < 0.006) discard;\n' +
              ' vec3 gr = vec3(dot(uCol, vec3(0.333))) * vec3(0.84, 0.92, 1.06);\n' +
              ' vec3 c = mix(uCol, gr, 0.5) * (1.25 + 0.15 * uLight) + vec3(0.36, 0.39, 0.43);\n' +
              ' vec3 sg = vec3(0.58, 0.63, 0.69) * (0.92 + 0.18 * uLight); vec3 nearC = min(mix(c * 0.82, sg, 0.55), vec3(0.72, 0.76, 0.82)); vec3 midC = min(c * 0.90, vec3(0.80, 0.84, 0.89));\n' +
              ' vec3 base = mix(nearC, midC, vMid);\n' +
              ' vec3 silver = mix(vec3(0.50, 0.60, 0.75), vec3(0.80, 0.87, 0.96), clamp(head * 1.2, 0.0, 1.0)) * (0.86 + 0.22 * uLight);\n' +
              ' vec3 col = min(mix(base, silver, 0.55) + vec3(0.40, 0.46, 0.62) * uFlash * 0.45, vec3(0.84, 0.89, 0.96));\n' +
              ' gl_FragColor = vec4(col, min(a, mix(0.42, 0.60, vMid)));\n}';
            try { m.uniforms.uTime = uni.uTime; m.uniforms.uFlash = cUni.uFlash; } catch (_) { m.uniforms.uTime = {value: 0}; m.uniforms.uFlash = {value: 0}; }
            U.rich1502drops = 1;
          }
          if (DR3) {   // GLX-RAIN1503: new drop streak shaders (all older shader strings above are kept and used when __noRainDrops1503 is set)
            const q = []; for (let k = 0; k < 16; k++) q.push(-1, 0, k, 1, 0, k, 1, 1, k, -1, 0, k, 1, 1, k, -1, 1, k);
            g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q), 3));   // 16 streaks per drop instance (GPU only)
            m.vertexShader =
              'attribute vec3 aPos; attribute vec3 aVar; uniform vec2 uWind; uniform float uR; uniform float uCamMove; uniform float uInvH; uniform float uTime;\n' +
              'varying vec2 vUv; varying float vA; varying float vH; varying float vD; varying float vSky;\n' +
              'float h1(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' +
              'void main() {\n float cp = position.z; vec3 base = aPos;\n' +
              ' float hh = h1(aPos + cp * 7.0); float h2 = h1(aPos.zxy * 1.31 + cp * 2.9 + 5.0); float h3 = h1(aPos.yzx * 0.77 + cp * 11.3 + 2.0); vH = h2;\n' +
              ' float jr = (hh - 0.5) * 0.10; vec2 wd = vec2(uWind.x * cos(jr) - uWind.y * sin(jr), uWind.x * sin(jr) + uWind.y * cos(jr));\n' +
              ' wd *= 1.0 + 0.18 * sin(dot(aPos.xz, vec2(0.11, 0.07)) + uTime * 0.35);   // coherent gust patches keep the slant alive\n' +
              ' float sp = aVar.x * (0.82 + 0.36 * h3);   // per-drop fall speed variation (big drops fall faster)\n' +
              ' vec3 vel = vec3(wd.x, -sp, wd.y); vec3 ax = normalize(vel);\n' +
              ' if (cp > 0.5) base += vec3(hh - 0.5, (h1(aPos.zxy + cp * 3.7) - 0.5) * 1.6, h1(aPos.yzx + cp * 5.3) - 0.5) * (1.4 + 0.42 * cp);\n' +
              ' float L = length(vel) * 0.034 * aVar.y * (0.55 + 0.70 * h2) * 1.10 * (1.0 + uCamMove * 0.5);   // speed x shutter\n' +
              ' vec3 mid = base - ax * (L * position.y); vec3 vd = mid - cameraPosition; float d = length(vd);\n' +
              ' vec3 side = normalize(cross(ax, -vd / max(d, 1e-3)));\n' +
              ' float nearL = 1.0 - smoothstep(1.6, 3.6, d); float farL = smoothstep(7.0, 15.0, d);\n' +
              ' float px = mix(mix(1.15, 2.3, nearL), 1.0, farL) * (0.85 + 0.3 * hh);   // near = defocus-soft, mid crisp, far 1 px\n' +
              ' float w = d * 2.0 / projectionMatrix[1][1] * uInvH * px;\n' +
              ' vec3 wp = mid + side * position.x * w;\n' +
              ' float fade = (1.0 - smoothstep(uR * 0.55, uR * 1.02, d)) * smoothstep(0.9, 2.2, d);\n' +
              ' float eo = abs(dot(ax, vd / max(d, 1e-3)));\n' +
              ' float few = nearL > 0.01 && h3 > 0.4 ? 0.0 : 1.0;   // only ~40% of the drops right by the lens are drawn\n' +
              ' float cov = mix(1.0, clamp(6.0 / d, 0.30, 1.0), farL);   // coverage AA: far drops fainter, never shimmering sub-pixel\n' +
              ' float soft = mix(1.0, 0.42, nearL);   // defocused near drops spread the same light over more pixels\n' +
              ' vD = d; vSky = smoothstep(-0.05, 0.35, vd.y / max(d, 1e-3));\n' +
              ' vA = fade * few * cov * soft * (1.0 - 0.9 * smoothstep(0.72, 0.96, eo)) * mix(0.55, 1.0, hh) * mix(0.75, 1.15, h2);\n' +
              ' vUv = vec2(position.x * 0.5 + 0.5, position.y);\n' +
              ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}';
            m.fragmentShader =
              'uniform vec3 uCol; uniform vec3 uFogCol; uniform float uK; uniform float uLight; uniform float uTime; uniform float uFlash; uniform float uR;\n' +
              'varying vec2 vUv; varying float vA; varying float vH; varying float vD; varying float vSky;\n' +
              'void main() {\n float x = vUv.x * 2.0 - 1.0; float y = vUv.y;\n' +
              ' float ex = exp(-x * x * 2.6);\n' +
              ' float ey = smoothstep(0.0, 0.10, y) * (1.0 - smoothstep(0.30, 1.0, y));   // soft leading end, long fading motion tail\n' +
              ' float tip = exp(-pow((y - 0.07) / 0.07, 2.0));\n' +
              ' float a = vA * ex * ey * (0.85 + 0.25 * tip) * (1.0 + 0.8 * uFlash); if (a < 0.005) discard;\n' +
              ' vec3 sky = mix(uFogCol, max(uCol, uFogCol), 0.6) * vec3(0.95, 0.99, 1.06);   // fake refraction: a drop is a tiny lens showing the bright sky above\n' +
              ' vec3 col = sky * (1.02 + 0.10 * uLight) + vec3(0.04, 0.05, 0.07) * tip * (0.6 + 0.8 * vH);\n' +
              ' col = mix(col, uFogCol * 1.06, smoothstep(8.0, uR, vD) * 0.55) + vec3(0.40, 0.46, 0.60) * uFlash * 0.5;\n' +
              ' col = min(col, vec3(0.80, 0.84, 0.90));\n' +
              ' a *= mix(1.0, 0.55, vSky);   // against the sky drops are low-contrast, against ground they catch the light\n' +
              ' gl_FragColor = vec4(col, min(a, 0.42));\n}';
            if (ULTRA) {   // GLX-RAIN1504: crisp, organic wind-swept rain streaks with silver sky/lightning glints
              m.vertexShader =
                'attribute vec3 aPos; attribute vec3 aVar; uniform vec2 uWind; uniform float uR; uniform float uCamMove; uniform float uInvH; uniform float uTime;\n' +
                'varying vec2 vUv; varying float vA; varying float vH; varying float vD; varying float vNear;\n' +
                'float h1(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\n' +
                'void main() {\n float cp = position.z; vec3 base = aPos;\n' +
                ' float hh = h1(aPos + cp * 7.13); float h2 = h1(aPos.zxy * 1.37 + cp * 3.11 + 5.0); float h3 = h1(aPos.yzx * 0.83 + cp * 11.7 + 2.0); float h4 = h1(aPos.yxz * 1.91 + cp * 5.7 + 9.0); vH = h2;\n' +
                ' if (cp > 0.5) base += vec3(h4 - 0.5, (h1(aPos.zxy * 1.13 + cp * 4.3 + 1.7) - 0.5) * 2.8, h1(aPos.yzx * 1.49 + cp * 6.1 + 3.3) - 0.5) * (2.2 + 0.62 * cp);\n' +
                ' float jr = (hh - 0.5) * 0.14; vec2 bw = uWind; float wl = length(bw);\n' +
                ' if (wl < 1.8) bw = normalize(bw + vec2(0.85, 0.35)) * mix(wl, 2.0, 0.75);\n' +
                ' vec2 wd = vec2(bw.x * cos(jr) - bw.y * sin(jr), bw.x * sin(jr) + bw.y * cos(jr));\n' +
                ' wd *= 1.12 + 0.28 * sin(dot(base.xz, vec2(0.09, 0.06)) + uTime * 0.55);   // sweeping gust waves\n' +
                ' float sp = aVar.x * (0.86 + 0.40 * h3);\n' +
                ' vec3 vel = vec3(wd.x, -sp, wd.y); vec3 ax = normalize(vel);\n' +
                ' float L = length(vel) * 0.036 * aVar.y * (0.58 + 0.72 * h2) * 1.42 * (1.0 + uCamMove * 0.50);   // GLX-RAIN1504b: longer wind-swept streaks\n' +
                ' vec3 mid = base - ax * (L * position.y); vec3 vd = mid - cameraPosition; float d = length(vd);\n' +
                ' vec3 side = normalize(cross(ax, -vd / max(d, 1e-3)));\n' +
                ' float nearL = 1.0 - smoothstep(1.6, 4.0, d); float farL = smoothstep(8.5, 19.0, d);\n' +
                ' float px = mix(mix(0.95, 1.55, nearL), 0.78, farL) * (0.82 + 0.36 * hh);\n' +
                ' float w = d * 2.0 / projectionMatrix[1][1] * uInvH * px;\n' +
                ' vec3 wp = mid + side * position.x * w;\n' +
                ' float fade = (1.0 - smoothstep(uR * 0.58, uR * 1.05, d)) * smoothstep(1.1, 2.4, d);\n' +
                ' float eo = abs(dot(ax, vd / max(d, 1e-3)));\n' +
                ' float few = nearL > 0.01 && h3 > 0.58 ? 0.0 : 1.0;\n' +
                ' float cov = mix(1.0, clamp(7.5 / d, 0.36, 1.0), farL);\n' +
                ' float soft = mix(1.0, 0.52, nearL);\n' +
                ' vD = d; vNear = nearL;\n' +
                ' vA = fade * few * cov * soft * (1.0 - 0.88 * smoothstep(0.72, 0.95, eo)) * mix(0.62, 1.10, hh) * mix(0.78, 1.25, h2);\n' +
                ' vUv = vec2(position.x * 0.5 + 0.5, position.y);\n' +
                ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}';
              m.fragmentShader =
                'uniform vec3 uCol; uniform vec3 uFogCol; uniform float uK; uniform float uLight; uniform float uTime; uniform float uFlash; uniform float uR;\n' +
                'varying vec2 vUv; varying float vA; varying float vH; varying float vD; varying float vNear;\n' +
                'void main() {\n float x = vUv.x * 2.0 - 1.0; float y = vUv.y;\n' +
                ' float ex = exp(-x * x * mix(5.5, 3.2, vNear));\n' +
                ' float ey = smoothstep(0.0, 0.06, y) * pow(1.0 - smoothstep(0.12, 1.0, y), 1.55);\n' +
                ' float tip = exp(-pow((y - 0.055) / 0.05, 2.0));\n' +
                ' float glint = (0.76 + 0.24 * sin(uTime * (6.5 + 11.0 * vH) + vH * 41.0));\n' +
                ' float a = vA * ex * ey * (0.95 + 0.62 * tip) * glint * (1.0 + 1.20 * uFlash); if (a < 0.005) discard;\n' +
                ' float rim = smoothstep(-0.30, 0.50, x);\n' +
                ' vec3 sky = mix(uFogCol * 0.95, max(uCol, uFogCol) * 1.22 + vec3(0.08, 0.10, 0.15), 0.65);\n' +
                ' vec3 silver = vec3(0.84, 0.90, 0.98) * (0.88 + 0.25 * uLight);\n' +
                ' vec3 col = mix(sky * 0.86, mix(sky, silver, 0.80), rim);\n' +
                ' col += vec3(0.24, 0.28, 0.34) * tip * (0.70 + 0.80 * vH);\n' +
                ' col = mix(col, uFogCol * 1.12, smoothstep(10.0, uR, vD) * 0.44);\n' +
                ' col += vec3(0.72, 0.82, 1.0) * uFlash * (0.80 + 0.60 * tip);\n' +
                ' col = min(col, vec3(0.98, 0.99, 1.0));\n' +
                ' gl_FragColor = vec4(col, min(a * (1.02 + 0.24 * uK), 0.72));\n}';
            }
            try { m.uniforms.uTime = uni.uTime; m.uniforms.uFlash = cUni.uFlash; } catch (_) { m.uniforms.uTime = {value: 0}; m.uniforms.uFlash = {value: 0}; }
            try { m.uniforms.uFogCol = uni.uFogCol; } catch (_) { m.uniforms.uFogCol = {value: new THREE.Color(0.6, 0.63, 0.68)}; }
            if (!m.uniforms.uR) m.uniforms.uR = {value: 24};
            U.drops1503on = 1;
          }
          m.needsUpdate = true; U.fine.drops = 1;
        }
      } catch (e) { ERR(e); }
      try {
        const r8 = WIN.__rain1480, cl = r8 && r8.meshes && r8.meshes.close;
        if (cl && cl.material && !U.fine.close && cl.material.vertexShader) {
          const m = cl.material;
          m.vertexShader = m.vertexShader.replace('position.x * 0.028 * aVar.y', 'position.x * 0.0075 * aVar.y');
          if (SOFT2) m.vertexShader = m.vertexShader.replace('position.x * 0.0075 * aVar.y', ULTRA ? 'position.x * 0.0036 * aVar.y' : 'position.x * 0.0045 * aVar.y').replace(' vA = aVar.z;', ' vA = aVar.z * smoothstep(1.0, 3.5, distance(cameraPosition, mid));');   // GLX-RAIN1502: thinner, fade by the lens
          m.fragmentShader = 'uniform vec3 uCol; uniform float uK; uniform float uLight; varying vec2 vUv; varying float vA;\n' +
            'void main() {\n float x = vUv.x * 2.0 - 1.0; float ex = exp(-x * x * 3.0); float ey = pow(sin(3.14159 * clamp(vUv.y, 0.0, 1.0)), 0.8);\n' +
            ' float a = vA * uK * ex * ey * 1.3; if (a < 0.006) discard;\n' +
            ' vec3 gr = vec3(dot(uCol, vec3(0.333))) * vec3(0.84, 0.92, 1.06);\n' +
            ' gl_FragColor = vec4(min(mix(uCol, gr, 0.5) * (1.1 + 0.2 * uLight) + vec3(0.22, 0.25, 0.29), vec3(0.88, 0.91, 0.96)), ' + (SOFT2 ? 'min(a * 0.45, 0.16)' : SOFT ? 'min(a * 0.7, 0.3)' : 'min(a, 0.45)') + ');\n}';
          m.needsUpdate = true; U.fine.close = 1;
        }
        const fr = r8 && r8.meshes && r8.meshes.far;
        if (fr && fr.material && !U.fine.far && fr.material.fragmentShader) {
          const m = fr.material;
          m.fragmentShader =
            'uniform sampler2D uMap; uniform vec3 uCol; uniform float uK; uniform float uTime; uniform vec2 uWind;\n' +
            'uniform float uNearR; uniform float uFarR; uniform float uLight; uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar; uniform float uBands;\n' +
            'varying vec2 vUv; varying vec3 vW; varying float vY;\n' +
            'void main() {\n float d = length(vW.xz - cameraPosition.xz);\n' +
            ' float fade = smoothstep(uNearR * 0.7, uNearR + 6.0, d) * (1.0 - smoothstep(uFarR * 0.7, uFarR, d));\n' +
            ' fade *= smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));\n' +
            ' float t = texture2D(uMap, fract(vec2(vUv.x * 30.0 + uWind.x * 0.02, vUv.y * 7.0 + uTime * 1.6 + vUv.x * 0.5))).a;\n' +
            ' float t2 = texture2D(uMap, fract(vec2(vUv.x * 9.0 + 0.37, vUv.y * 3.0 + uTime * 0.9))).a;\n' +
            ' float a = uK * fade * (0.045 + 0.04 * t + 0.03 * t2); a = min(a, 0.12); if (a < 0.004) discard;\n' +
            ' vec3 c = (uFogCol * 1.05 + vec3(0.02)) * (0.8 + 0.2 * uLight);\n' +
            ' gl_FragColor = vec4(c, a);\n}';
          if (RICH) {   // GLX-RAIN1502f: wind-slanted, clustered silver-blue rain curtains in the mid-distance
            m.fragmentShader =
              'uniform sampler2D uMap; uniform vec3 uCol; uniform float uK; uniform float uTime; uniform vec2 uWind; uniform float uFlash;\n' +
              'uniform float uNearR; uniform float uFarR; uniform float uLight; uniform vec3 uFogCol; uniform float uFogNear; uniform float uFogFar; uniform float uBands;\n' +
              'varying vec2 vUv; varying vec3 vW; varying float vY;\n' +
              'void main() {\n float d = length(vW.xz - cameraPosition.xz);\n' +
              ' float fade = smoothstep(uNearR * 0.7, uNearR + 6.0, d) * (1.0 - smoothstep(uFarR * 0.7, uFarR, d));\n' +
              ' fade *= smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));\n' +
              ' float t = texture2D(uMap, fract(vec2(vUv.x * 30.0 + uWind.x * 0.02 + vUv.y * 2.4, vUv.y * 7.0 + uTime * 1.6 + vUv.x * 0.5))).a;\n' +
              ' float t2 = texture2D(uMap, fract(vec2(vUv.x * 9.0 + 0.37 + vUv.y * 1.1, vUv.y * 3.0 + uTime * 0.9))).a;\n' +
              ' float cur = smoothstep(0.30, 0.80, texture2D(uMap, fract(vec2(vUv.x * 4.0 + uTime * 0.012 + vUv.y * 0.35, 0.37))).a);\n' +
              (ULTRA
                ? ' float a = uK * fade * (0.045 + 0.115 * t + 0.080 * t2) * (0.55 + 1.35 * cur) * (1.0 + 0.55 * uFlash); a = min(a, 0.34); if (a < 0.004) discard;\n' +
                  ' vec3 c = (uFogCol * 1.08 + vec3(0.03, 0.04, 0.06)) * (0.82 + 0.22 * uLight);\n' +
                  ' c = mix(c, vec3(0.72, 0.80, 0.92) * (0.84 + 0.20 * uLight), 0.45 * cur) + vec3(0.60, 0.70, 0.92) * uFlash * 0.75;\n' +
                  ' gl_FragColor = vec4(c, a);\n}'
                : ' float a = uK * fade * (0.022 + 0.05 * t + 0.035 * t2) * (0.45 + 1.15 * cur); a = min(a, 0.15); if (a < 0.004) discard;\n' +
                  ' vec3 c = (uFogCol * 1.02 + vec3(0.02)) * (0.8 + 0.2 * uLight);\n' +
                  ' c = mix(c, vec3(0.62, 0.70, 0.82) * (0.8 + 0.2 * uLight), 0.30 * cur) + vec3(0.40, 0.46, 0.60) * uFlash * 0.4;\n' +
                  ' gl_FragColor = vec4(c, a);\n}');
            try { m.uniforms.uFlash = cUni.uFlash; } catch (_) { m.uniforms.uFlash = {value: 0}; }
          }
          m.needsUpdate = true; U.fine.far = 1;
        }
      } catch (e) { ERR(e); }
    }

    // ---------- 0c. GLX-RAIN1501d: draw-proof overlay + real drop count ----------
    // Some live render wrappers never draw meshes added to the main scene (onBeforeRender never fires: Skulpter saw this for rain1500 rings).
    // Every rain mesh is watched; one that stays visible for 1.5 s of main-scene frames without a single real draw is moved into a small
    // overlay scene that is drawn straight after the main scene pass with the same camera, depth kept, no clear. Off: window.__noRainOverlay1501
    const OVL = FIX && !WIN.__noRainOverlay1501;
    const ovScene = new THREE.Scene(); ovScene.name = 'rain1501-overlay'; ovScene.autoUpdate = true;
    U.ovScene = ovScene; U.ov = {on: OVL ? 1 : 0, moved: [], kept: [], draws: 0, mainN: 0};
    const ovWatch = [];
    let ovMain = 0;
    function ovTrack(m, name) {
      if (!OVL || !m || m.__ov1501) return;
      const t = m.__ov1501 = {n: 0, vt: 0, f0: -1, name: name || m.name || 'mesh'};
      const prev = m.onBeforeRender;
      m.onBeforeRender = function () { t.n++; return prev.apply(this, arguments); };
      ovWatch.push(m);
    }
    function ovStep(dt) {
      if (!OVL) return;
      for (let i = ovWatch.length - 1; i >= 0; i--) {
        const m = ovWatch[i], t = m.__ov1501;
        if (t.n > 0) { U.ov.kept.push(t.name); ovWatch.splice(i, 1); continue; }   // drawn normally: leave it where it is
        if (!m.visible || m.parent !== scene) { t.f0 = -1; t.vt = 0; continue; }
        if (t.f0 < 0) t.f0 = ovMain;
        t.vt += dt;
        if (t.vt > 1.5 && ovMain - t.f0 > 20) { scene.remove(m); ovScene.add(m); U.ov.moved.push(t.name); ovWatch.splice(i, 1); }
      }
    }
    if (OVL) {
      try {
        const prevR = renderer.render;
        renderer.render = function (sc, cam) {
          const r = prevR.apply(this, arguments);
          try {
            if (sc === scene && cam === camera) {
              ovMain++; U.ov.mainN = ovMain;
              const ch = ovScene.children;
              let any = false; for (let i = 0; i < ch.length; i++) if (ch[i].visible) { any = true; break; }
              if (any) { const ac = renderer.autoClear; renderer.autoClear = false; try { prevR.call(renderer, ovScene, cam); U.ov.draws++; } finally { renderer.autoClear = ac; } }
              if (ULTRA && lensScene && lensMesh && lensMesh.visible) {
                const ac = renderer.autoClear; renderer.autoClear = false;
                try { prevR.call(renderer, lensScene, lensCam); U.lensDraws = (U.lensDraws || 0) + 1; } finally { renderer.autoClear = ac; }
              }
            }
          } catch (e) { ERR(e); }
          return r;
        };
      } catch (e) { ERR(e); }
    }
    // The old 1440 frame-rate guard drops to its 0.2 floor on phones (36 drops). Hold it at full and let the 1471 near cap (50 / 80 on phones) bound
    // the count instead; each drop is 8 GPU streaks after fixFine. Off: window.__noRainDrops1501
    const DROPS = FINE && !WIN.__noRainDrops1501;
    U.drops1501 = DROPS ? 1 : 0;
    let ovT = 0;
    function fixDrops(dt) {
      if (DROPS) { WIN.__rain1440Fixed = true; const cap = TIER === 'full' ? 180 : TIER === 'mid' ? 120 : 64; if (!WIN.__rainNearCap1471 || WIN.__rainNearCap1471 < cap) WIN.__rainNearCap1471 = cap; }   // perf headroom: +10.6 ms at 80 drops
      if (!OVL || (ovT -= dt) > 0) return;
      ovT = 1;
      try { const r0 = R0(); if (r0 && r0.meshes) { ovTrack(r0.meshes.drops, '1440.drops'); } } catch (_) {}
      try { const r8 = WIN.__rain1480; if (r8 && r8.meshes) for (const k in r8.meshes) ovTrack(r8.meshes[k], '1480.' + k); } catch (_) {}
      for (const m of [sheetMesh, ringMesh, crownMesh, poolMesh, poolB, mistMesh, dripMesh]) ovTrack(m);
      // GLX-RAIN1502: GLX-C79c's phone draw-cull hides every small top-level mesh whose ORIGIN is past the fog (76 blocks on phones). The rain meshes keep
      // their origin at 0,0,0 and place drops in the shader, so on phones the near streaks, rings, sheets and mist were culled every frame (0 draws).
      // Mark them as huge (__dcR 1e9) so the cull skips them. Off: window.__noRainDcFix1502
      if (!WIN.__noRainDcFix1502) {
        const dcFix = m => { if (m && m.userData) { m.userData.__dcK = m.children.length; m.userData.__dcR = 1e9; } };
        try { const r0 = R0(); if (r0 && r0.meshes) for (const k in r0.meshes) dcFix(r0.meshes[k]); } catch (_) {}
        try { const r8 = WIN.__rain1480; if (r8 && r8.meshes) for (const k in r8.meshes) dcFix(r8.meshes[k]); } catch (_) {}
        try { const r9 = WIN.__rain1490; if (r9 && r9.meshes) for (const k in r9.meshes) dcFix(r9.meshes[k]); } catch (_) {}
        for (const m of [cloudMesh, sheetMesh, ringMesh, crownMesh, poolMesh, poolB, mistMesh, dripMesh, boltMesh]) dcFix(m);
        U.dcFix1502 = 1;
      }
    }

    // ---------- 0d. GLX-RAIN1502 sky blob: the dark-navy 'blob' hanging near the top of storm shots is the Storm Bogle mob (MODELS.nm22 + __cl1222.dress):
    // a cluster of low-poly Lambert puff spheres (0x8a96aa / 0x5a6478, emissive navy 0x182030 / 0x101828) that floats a few blocks above you in storms.
    // In storm light the Lambert shading collapses to the navy emissive, so it reads as a hard dark-blue cutout against the grey storm sky.
    // Fix: its puff materials take a storm-grey tint that follows the live fog/sky colour (emissive from the fog colour, body colour pulled toward it),
    // so it reads as part of the storm cloud deck. Face, bolts, AI and hitbox are untouched. Old colours kept in userData. Off: window.__noRainSkyBlobFix1502
    // or localStorage glen_rainskyblob1502 = 'off'.
    let SBF = !WIN.__noRainSkyBlobFix1502;
    try { if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_rainskyblob1502') === 'off') SBF = false; } catch (_) {}
    U.skyBlob1502 = {on: SBF ? 1 : 0, mats: 0, scans: 0};
    const sbMats = new Set(), sbFog = new THREE.Color(), sbTmp = new THREE.Color();
    const sbHook = new WeakSet();   // GLX-RAIN1502f: puff meshes that carry the draw-time recolour hook
    function sbApply(m) {   // GLX-RAIN1502f: recolour a tracked puff material (also called right before each puff is drawn)
      const o = m && m.userData && m.userData.sb1502; if (!o) return;
      m.emissive.copy(sbFog).multiplyScalar(o.dark ? 0.55 : 0.72);
      sbTmp.setHex(o.c); m.color.copy(sbTmp).lerp(sbFog, 0.6).multiplyScalar(1.1);
    }
    let sbT = 0;
    function fixSkyBlob(dt) {
      if (!SBF) return;
      if ((sbT -= dt) <= 0) {
        sbT = 2;
        try {
          U.skyBlob1502.scans++;
          // GLX-RAIN1502b: the puffs are white-coloured textured materials (colour lives in the 'wisp' map), so find them through the mob list:
          // every mob of kind nm22 (Storm Bogle / Thunner Cloudie), its opaque lit meshes only (face plane is transparent, bolts are unlit basic).
          const ML = (typeof mobs !== 'undefined' && Array.isArray(mobs)) ? mobs : [];
          for (const mb of ML) {
            if (!mb || mb.kind !== 'nm22' || !mb.g) continue;
            mb.g.traverse(o => {
              if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
              const m = o.material;
              // GLX-RAIN1502f: other mob code re-sets the puff colours after our per-frame recolour (and material.clone() copies userData, so a cloned puff looked 'already handled').
              // Track by identity and ALSO recolour right before each puff is drawn (onBeforeRender), so the navy never reaches the screen. Off: __noRainSkyBlobRescan1502
              if (!WIN.__noRainSkyBlobRescan1502) {
                if (!m.transparent && m.emissive && m.color && !m.isMeshBasicMaterial) {
                  if (!sbMats.has(m)) { const c0 = m.color.getHex(), e0 = m.emissive.getHex(); m.userData.sb1502 = m.userData.sb1502 || {c: c0, e: e0, dark: (e0 === 0x101828 || c0 === 0x5a6478) ? 1 : 0}; sbMats.add(m); U.skyBlob1502.mats = sbMats.size; }
                  if (!sbHook.has(o)) { sbHook.add(o); const prevOBR = o.onBeforeRender; o.onBeforeRender = function () { try { sbApply(this.material); } catch (_) {} return prevOBR.apply(this, arguments); }; U.skyBlob1502.hooks = (U.skyBlob1502.hooks || 0) + 1; }
                }
                return;
              }
              if (m.userData.sb1502 || m.transparent || !m.emissive || !m.color || m.isMeshBasicMaterial) return;
              const c = m.color.getHex(), e = m.emissive.getHex();
              m.userData.sb1502 = {c: c, e: e, dark: (e === 0x101828 || c === 0x5a6478) ? 1 : 0};
              sbMats.add(m); U.skyBlob1502.mats = sbMats.size;
            });
          }
        } catch (e) { ERR(e); }
      }
      if (!sbMats.size) return;
      try {
        if (scene.fog && scene.fog.color) sbFog.copy(scene.fog.color); else sbFog.setRGB(0.42, 0.46, 0.5);
        for (const m of sbMats) {
          const o = m.userData.sb1502;
          // emissive: the fog/sky colour itself (a cloud lit by the same grey storm light), a little darker for the under-puffs
          m.emissive.copy(sbFog).multiplyScalar(o.dark ? 0.55 : 0.72);
          sbTmp.setHex(o.c); m.color.copy(sbTmp).lerp(sbFog, 0.6).multiplyScalar(1.1);   // pulled toward the storm grey; the wisp map still shapes the puffs
        }
      } catch (e) { ERR(e); }
    }

    // ---------- 1. cloud deck: two flat cloud layers projected onto the far plane ----------
    let cloudMesh = null;
    const cUni = {
      uOff1: {value: new THREE.Vector2()}, uOff2: {value: new THREE.Vector2()}, uSunOff: {value: new THREE.Vector2(0.01, 0.004)},
      uFlash: {value: 0}, uFlashDir: {value: new THREE.Vector3(0, 1, 0)}, uBoltDir: {value: new THREE.Vector3(0, 0.5, 0.86)}, uBoltGlow: {value: 0}, uCov: {value: 0.5}, uDay: {value: 1}
    };
    function buildClouds() {
      if (cloudMesh || !ON.cloud) return;
      const two = ULTRA ? TIER !== 'low' : (TRIM ? TIER === 'full' : TIER !== 'low');   // ULTRA: two dramatic cloud layers on mid & full
      const mat = new THREE.ShaderMaterial({
        uniforms: Object.assign({uTex: uni.uTex, uK: uni.uK, uFogCol: uni.uFogCol}, cUni),
        transparent: true, depthWrite: false, depthTest: true, depthFunc: THREE.LessEqualDepth, fog: false, side: THREE.BackSide,
        vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = position; vec4 wp = vec4(cameraPosition + position * 60.0, 1.0); gl_Position = projectionMatrix * viewMatrix * wp;\n' + FAR_VS + '}',
        fragmentShader:
          'uniform sampler2D uTex; uniform float uK, uFlash, uBoltGlow, uCov, uDay; uniform vec2 uOff1, uOff2, uSunOff; uniform vec3 uFlashDir, uBoltDir, uFogCol; varying vec3 vDir;\n' +
          'void main(){\n vec3 d = normalize(vDir); if (d.y < 0.005) discard;\n' +
          ' float hz = smoothstep(0.0, 0.22, d.y);\n' +
          ' vec2 p1 = d.xz / (d.y + 0.06) * 0.16 + uOff1;\n' +
          ' float n1 = texture2D(uTex, p1).r * 0.72 + texture2D(uTex, p1 * 3.1 + 0.27).g * 0.28;\n' +
          ' float ns = texture2D(uTex, p1 + uSunOff).r;\n' +
          ' float den1 = smoothstep(uCov - 0.22, uCov + 0.2, n1);\n' +
          ' float shade = clamp(0.5 + (ns - n1) * 2.2, 0.0, 1.0);\n' +
          (ATMO
            ? ' vec3 dark = mix(uFogCol * 0.17, vec3(0.075, 0.105, 0.175), 0.52), lit = uFogCol * 1.28 + vec3(0.08, 0.11, 0.17);\n' +
              ' vec3 c1 = mix(lit, dark, clamp(den1 * 0.94 + (1.0 - shade) * 0.52, 0.0, 1.0));\n' +
              ' float hBreak = exp(-pow((d.y - 0.065) / 0.065, 2.0)) * (1.0 - den1 * 0.52);\n' +
              ' c1 += vec3(0.18, 0.24, 0.34) * hBreak * (0.45 + 0.55 * uDay);\n'
            : ULTRA
            ? ' vec3 dark = uFogCol * 0.22 * vec3(0.84, 0.90, 1.06), lit = uFogCol * 1.32 + vec3(0.05, 0.06, 0.09);\n' +
              ' vec3 c1 = mix(lit, dark, clamp(den1 * 0.92 + (1.0 - shade) * 0.48, 0.0, 1.0));\n'
            : ' vec3 dark = uFogCol * 0.32, lit = uFogCol * 1.22 + vec3(0.03);\n' +
              ' vec3 c1 = mix(lit, dark, clamp(den1 * 0.85 + (1.0 - shade) * 0.35, 0.0, 1.0));\n') +
          (two ?
          ' vec2 p2 = d.xz / (d.y + 0.03) * 0.07 + uOff2;\n' +
          ' float n2 = texture2D(uTex, p2).r;\n' +
          ' float den2 = smoothstep(uCov - 0.3, uCov + 0.3, n2) * 0.8;\n' +
          ' vec3 c2 = mix(uFogCol * 1.05, uFogCol * 0.7, den2);\n'
          : ' float den2 = 0.0; vec3 c2 = uFogCol;\n') +
          ' vec3 c = mix(c2, c1, den1);\n' +
          ' float a = max(den1, den2 * 0.85);\n' +
          ' float fl = uFlash * pow(max(dot(d, uFlashDir), 0.0), 5.0);\n' +
          (ATMO
            ? ' float bDot = max(dot(d, normalize(uBoltDir)), 0.0);\n' +
              ' float bCore = pow(bDot, 14.0);\n' +
              ' float bWide = pow(bDot, 3.0) * (0.35 + 1.45 * den1 * (1.28 - 0.62 * den1));\n' +
              ' c += vec3(0.82, 0.90, 1.0) * (fl * (0.55 + den1 * 1.4) + uBoltGlow * (bCore * 1.55 + bWide * 0.95));\n' +
              ' c += vec3(0.50, 0.58, 0.98) * uBoltGlow * (bWide * 0.48 + 0.14 * den1);\n'
            : ULTRA
            ? ' c += vec3(0.82, 0.88, 1.0) * (fl * (0.65 + den1 * 1.85) + uFlash * 0.28 * den1);\n'
            : ' c += vec3(0.78, 0.83, 1.0) * (fl * (0.35 + den1 * 1.25) + uFlash * 0.12 * den1);\n') +
          ' c = mix(uFogCol, c, hz);\n' +
          ' a *= uK * (0.35 + 0.65 * hz) * 0.92;\n' +
          ' if (a < 0.01) discard;\n gl_FragColor = vec4(c, a);\n}'
      });
      const geo = new THREE.SphereGeometry(1, TIER === 'low' ? 16 : 24, TIER === 'low' ? 6 : 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
      cloudMesh = new THREE.Mesh(geo, mat);
      cloudMesh.frustumCulled = false; cloudMesh.renderOrder = -9.2; cloudMesh.visible = false; cloudMesh.name = 'rain1500-clouds';
      scene.add(cloudMesh);
    }

    // ---------- 2. rain sheets: tall ragged curtains sweeping downwind ----------
    let sheetMesh = null, shA = null, shB = null;
    const sheets = [];
    function buildSheets() {
      if (sheetMesh || !ON.sheet) return;
      const base = new THREE.PlaneGeometry(1, 1, 1, 1);
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
      shA = new THREE.InstancedBufferAttribute(new Float32Array(N_SHEET * 4), 4); shA.setUsage(THREE.DynamicDrawUsage);
      shB = new THREE.InstancedBufferAttribute(new Float32Array(N_SHEET * 4), 4); shB.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aA', shA); geo.setAttribute('aB', shB); geo.instanceCount = N_SHEET;
      const mat = new THREE.ShaderMaterial({
        uniforms: {uTex: uni.uTex, uStreak: uni.uStreak, uK: {value: 0}, uTime: uni.uTime, uWind: uni.uWind, uFogCol: uni.uFogCol, uFogNear: uni.uFogNear, uFogFar: uni.uFogFar, uLight: uni.uLight},
        transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
        vertexShader:
          'attribute vec4 aA; attribute vec4 aB; uniform vec2 uWind; varying vec2 vUv; varying float vD; varying float vA; varying float vPh; varying float vW; varying vec3 vWP;\n' +
          'void main(){ vUv = position.xy + 0.5; vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-4, 0.0, 0.0));\n' +
          ' float h = position.y + 0.5; vec3 wp = vec3(aA.x, aB.x, aA.y) + r * position.x * aA.z + vec3(0.0, h * aB.y, 0.0);\n' +
          ' wp.xz -= uWind * h * aB.y * 0.045;\n' +
          ' vD = distance(wp.xz, cameraPosition.xz); vA = aB.z; vPh = aA.w; vW = aA.z; vWP = wp;\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }',
        fragmentShader: FIX ?
          'uniform sampler2D uTex, uStreak; uniform float uK, uTime, uLight; ' + FOG_GLSL +
          'varying vec2 vUv; varying float vD; varying float vA; varying float vPh; varying float vW; varying vec3 vWP;\n' +
          'void main(){\n float rag = texture2D(uTex, vec2(vUv.x * 0.55 + vPh, vUv.y * 0.18 + uTime * 0.012)).r;\n' +
          ' float ex = smoothstep(0.0, 0.4, vUv.x) * smoothstep(1.0, 0.6, vUv.x) * smoothstep(0.15, 0.8, rag + 0.2);\n' +
          ' float ey = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.3, vUv.y)' + (MEF ? ' * smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);   // GLX-RAIN1502f: hard-edge guard\n' : ';\n') +
          ' float s = texture2D(uStreak, vec2(vUv.x * vW * 0.09 + vPh, vUv.y * 2.2 + uTime * 1.9)).r;\n' +
          ' float dist = distance(vWP.xz, cameraPosition.xz);\n' +
          ' float nearF = smoothstep(26.0, 48.0, dist);\n' +
          ' float fogF = smoothstep(uFogNear, uFogFar * 1.7, dist);\n' +
          ' float a = uK * vA * ex * ey * (0.7 + 0.3 * s) * nearF * (1.0 - fogF * 0.5) * 0.2;\n' +
          ' if (a < 0.006) discard;\n' +
          ' vec3 c = (uFogCol * 0.96 + vec3(0.03)) * (0.85 + 0.15 * uLight);\n' +
          ' gl_FragColor = vec4(c, min(a, 0.09));\n}'
          :
          'uniform sampler2D uTex, uStreak; uniform float uK, uTime, uLight; ' + FOG_GLSL +
          'varying vec2 vUv; varying float vD; varying float vA; varying float vPh; varying float vW;\n' +
          'void main(){\n float rag = texture2D(uTex, vec2(vUv.x * 0.55 + vPh, vUv.y * 0.18 + uTime * 0.012)).r;\n' +
          ' float ex = pow(sin(vUv.x * 3.14159), 1.3) * smoothstep(0.18, 0.7, rag + 0.15);\n' +
          ' float ey = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.55, vUv.y);\n' +
          ' float s = texture2D(uStreak, vec2(vUv.x * vW * 0.09 + vPh, vUv.y * 2.2 + uTime * 1.9)).r;\n' +
          ' float nearF = smoothstep(9.0, 26.0, vD);\n' +
          ' float fogF = smoothstep(uFogNear, uFogFar * 1.7, vD);\n' +
          ' float a = uK * vA * ex * ey * (0.42 + 0.58 * s) * nearF * (1.0 - fogF * 0.55);\n' +
          ' if (a < 0.01) discard;\n' +
          ' vec3 c = mix(uFogCol * 0.78, uFogCol * 1.12 + vec3(0.03), s * 0.6) * (0.75 + 0.25 * uLight);\n' +
          ' gl_FragColor = vec4(c, min(a * 1.25, 0.62));\n}'
      });
      // GLX-RAIN1502f: cool silver glint in the curtain streaks + slightly higher alpha cap (off: __noRainRich1502; FIX shader only)
      if (RICH && FIX) { mat.fragmentShader = mat.fragmentShader.replace('vec3 c = (uFogCol * 0.96 + vec3(0.03)) * (0.85 + 0.15 * uLight);', 'vec3 c = (uFogCol * 0.96 + vec3(0.03)) * (0.85 + 0.15 * uLight) + vec3(0.05, 0.075, 0.115) * s;').replace('min(a, 0.09)', 'min(a, 0.12)'); }
      if (ULTRA) {   // GLX-RAIN1504: volumetric wind-slanted rain curtains with silver sky-glint and lightning illumination
        mat.uniforms.uFlash = cUni.uFlash;
        if (ATMO) { mat.uniforms.uWind = uni.uWind; mat.uniforms.uBoltGlow = cUni.uBoltGlow; }
        mat.fragmentShader =
          'uniform sampler2D uTex; uniform sampler2D uStreak; uniform float uTime, uK, uLight, uFlash' + (ATMO ? ', uBoltGlow; uniform vec2 uWind; ' : '; ') + FOG_GLSL +
          'varying vec2 vUv; varying float vA, vPh, vW, vD;\n' +
          'void main(){\n float n1 = texture2D(uTex, vec2(vUv.x * 1.4 + vPh, vUv.y * 0.55 + uTime * 0.055)).r;\n' +
          ' float n2 = texture2D(uTex, vec2(vUv.x * 3.1 - vPh * 1.7, vUv.y * 1.1 + uTime * 0.11)).g;\n' +
          ' float ex = pow(sin(vUv.x * 3.14159), 1.65) * smoothstep(0.05, 0.28, vUv.x) * smoothstep(0.95, 0.72, vUv.x) * smoothstep(0.14, 0.72, n1 * 0.72 + n2 * 0.28 + 0.14);\n' +
          ' float ey = smoothstep(0.05, 0.30, vUv.y) * smoothstep(0.95, 0.42, vUv.y);\n' +
          (ATMO ? ' float wMag = clamp(length(uWind) * 0.22, 0.55, 2.2); float slant = vUv.y * (0.95 + 0.72 * wMag);\n' : ' float slant = vUv.y * 1.55;\n') +
          ' float s1 = texture2D(uStreak, vec2(vUv.x * vW * 0.11 + slant + vPh, vUv.y * 2.4 + uTime * 2.25)).r;\n' +
          ' float s2 = texture2D(uStreak, vec2(vUv.x * vW * 0.23 + slant * 1.2 + vPh * 2.3, vUv.y * 3.6 + uTime * 3.1)).r;\n' +
          ' float s = clamp(s1 * 0.65 + s2 * 0.55, 0.0, 1.0);\n' +
          ' float nearF = smoothstep(24.0, 46.0, vD); float fogF = smoothstep(uFogNear, uFogFar * 1.45, vD);\n' +
          ' float a = uK * vA * ex * ey * (0.28 + 0.72 * s) * nearF * (1.0 - fogF * 0.52) * (0.42 + 0.36 * uFlash);\n' +
          ' if (a < 0.006) discard;\n' +
          ' vec3 baseC = (uFogCol * 1.04 + vec3(0.04, 0.05, 0.08)) * (0.82 + 0.20 * uLight);\n' +
          ' vec3 silver = vec3(0.76, 0.84, 0.96) * (0.85 + 0.20 * uLight);\n' +
          (ATMO ? ' vec3 c = mix(baseC, silver, s * 0.58) + vec3(0.64, 0.76, 1.0) * max(uFlash, uBoltGlow) * (0.50 + 0.60 * s);\n' : ' vec3 c = mix(baseC, silver, s * 0.52) + vec3(0.58, 0.68, 0.92) * uFlash * (0.45 + 0.55 * s);\n') +
          ' gl_FragColor = vec4(c, min(a, 0.36));\n}';
      }
      sheetMesh = new THREE.Mesh(geo, mat);
      sheetMesh.frustumCulled = false; sheetMesh.renderOrder = 6; sheetMesh.visible = false; sheetMesh.name = 'rain1500-sheets';
      scene.add(sheetMesh);
      for (let i = 0; i < N_SHEET; i++) sheets.push({x: 0, z: 0, w: 30, ph: Math.random(), y: 0, h: 48, a: 0, init: 0});
    }
    function respawnSheet(s, first) {
      const sp = Math.hypot(windV.x, windV.z) || 1, dx = windV.x / sp, dz = windV.z / sp;
      const along = first ? (Math.random() * 2 - 1) * 85 : -(80 + Math.random() * 25), side = (Math.random() * 2 - 1) * 80;
      s.x = P.x + dx * along - dz * side; s.z = P.z + dz * along + dx * side;
      s.w = 24 + Math.random() * 30; s.h = 44 + Math.random() * 14; s.ph = Math.random(); s.a = 0.45 + Math.random() * 0.55; s.init = 1;
      s.y = P.y - 18;
      if (FIX) { const rx = s.x - P.x, rz = s.z - P.z, hd = Math.hypot(rx, rz); if (hd < 45) { const f = 45 / (hd || 1); s.x = P.x + (hd ? rx * f : dx * 45); s.z = P.z + (hd ? rz * f : dz * 45); } }
    }
    function stepSheets(dt, k) {
      if (!sheetMesh) return;
      sheetMesh.material.uniforms.uK.value = k;
      sheetMesh.visible = k > 0.02;
      if (!sheetMesh.visible) return;
      const sp = Math.hypot(windV.x, windV.z) || 1, dx = windV.x / sp, dz = windV.z / sp, v = 3 + sp * 1.6;
      const A = shA.array, B = shB.array;
      for (let i = 0; i < sheets.length; i++) {
        const s = sheets[i];
        if (!s.init) respawnSheet(s, true);
        s.x += dx * v * dt; s.z += dz * v * dt;
        const rx = s.x - P.x, rz = s.z - P.z, al = rx * dx + rz * dz, si = -rx * dz + rz * dx;
        if (al > 105 || Math.abs(si) > 110 || Math.hypot(rx, rz) > 130) respawnSheet(s, false);
        s.y += ((P.y - 18) - s.y) * Math.min(1, dt * 0.5);
        A[i * 4] = s.x; A[i * 4 + 1] = s.z; A[i * 4 + 2] = s.w; A[i * 4 + 3] = s.ph;
        B[i * 4] = s.y; B[i * 4 + 1] = s.h; B[i * 4 + 2] = s.a; B[i * 4 + 3] = 0;
      }
      shA.needsUpdate = true; shB.needsUpdate = true;
      U.sheets = sheets.length;
    }

    // ---------- 3. rain rings on puddles and wet ground ----------
    let ringMesh = null, rgA = null, rgB = null, ringI = 0;
    const rUni = {uSky: {value: new THREE.Color(0xc8d2dc)}};
    function buildRings() {
      if (ringMesh || !ON.ring) return;
      const base = new THREE.PlaneGeometry(1, 1, 1, 1); base.rotateX(-Math.PI / 2);
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
      rgA = new THREE.InstancedBufferAttribute(new Float32Array(N_RING * 4), 4); rgA.setUsage(THREE.DynamicDrawUsage);
      rgB = new THREE.InstancedBufferAttribute(new Float32Array(N_RING * 4), 4); rgB.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < N_RING; i++) rgA.array[i * 4 + 3] = -99;
      geo.setAttribute('aA', rgA); geo.setAttribute('aB', rgB); geo.instanceCount = N_RING;
      const mat = new THREE.ShaderMaterial({
        uniforms: {uTime: uni.uTime, uSky: rUni.uSky, uFogCol: uni.uFogCol, uFogNear: uni.uFogNear, uFogFar: uni.uFogFar},
        transparent: true, depthWrite: false, depthTest: true, fog: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        vertexShader:
          'attribute vec4 aA; attribute vec4 aB; uniform float uTime; varying vec2 vUv; varying float vAge; varying float vS; varying float vD;\n' +
          'void main(){ vUv = uv; vAge = (uTime - aA.w) / aB.z; vS = aB.y;\n' +
          ' vec3 wp = aA.xyz + position * aB.x; vD = distance(wp, cameraPosition);\n' +
          ' if (vAge < 0.0 || vAge > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }',
        fragmentShader: PUDR ?
          'uniform vec3 uSky; ' + FOG_GLSL + 'varying vec2 vUv; varying float vAge; varying float vS; varying float vD;\n' +
          'void main(){ if (vAge < 0.0 || vAge > 1.0) discard;\n' +   // GLX-RAIN1502f: crisp bright silver crest, dark trough, two trailing rings, fast-then-slow growth, clean fade
          ' float r = length(vUv * 2.0 - 1.0); float rad = 0.10 + 0.84 * (1.0 - pow(1.0 - vAge, 1.8));\n' +
          ' float w = mix(0.034, 0.062, vAge);\n' +
          ' float e1 = (r - rad) / w; float crest = exp(-e1 * e1);\n' +
          ' float e2 = (r - rad * 0.66) / (w * 1.1); float in1 = exp(-e2 * e2) * smoothstep(0.10, 0.30, vAge) * 0.55;\n' +
          ' float e3 = (r - rad * 0.38) / (w * 1.2); float in2 = exp(-e3 * e3) * smoothstep(0.20, 0.45, vAge) * 0.30;\n' +
          ' float et = (r - (rad - w * 1.9)) / (w * 1.2); float trough = exp(-et * et) * 0.5;\n' +
          ' float dot0 = exp(-r * r * 140.0) * max(0.0, 1.0 - vAge * 9.0) * 1.2;\n' +
          ' float fade = pow(1.0 - vAge, 1.35) * (1.0 - smoothstep(0.80, 1.0, r)) * vS;\n' +
          ' float hi = (crest + in1 + in2 + dot0) * fade; float lo = trough * fade;\n' +
          ' float fg = 1.0 - smoothstep(uFogNear * 0.6, uFogFar * 0.5, vD);\n' +
          ' float a = (hi * 1.12 + lo * 0.6) * fg; if (a < 0.012) discard;\n' +
          ' vec3 crestC = min(uSky * 0.5 + vec3(0.50, 0.55, 0.63), vec3(0.95, 0.98, 1.0)); vec3 troughC = vec3(0.07, 0.09, 0.13);\n' +
          ' gl_FragColor = vec4(mix(troughC, crestC, hi / (hi + lo + 1e-4)), min(a, 0.86)); }'
          :
          'uniform vec3 uSky; ' + FOG_GLSL + 'varying vec2 vUv; varying float vAge; varying float vS; varying float vD;\n' +
          'void main(){ if (vAge < 0.0 || vAge > 1.0) discard;\n' +
          ' float r = length(vUv * 2.0 - 1.0); float rad = 0.08 + vAge * 0.88;\n' +
          ' float e1 = (r - rad) * 16.0; float e2 = (r - rad * 0.62) * 20.0;\n' +
          ' float ring = exp(-e1 * e1) + 0.55 * exp(-e2 * e2) * step(0.12, vAge);\n' +
          ' float dot0 = exp(-r * r * 90.0) * max(0.0, 1.0 - vAge * 7.0) * 1.4;\n' +
          ' float a = (ring + dot0) * pow(1.0 - vAge, 1.5) * vS * (1.0 - smoothstep(0.92, 1.0, r));\n' +
          ' a *= 1.0 - smoothstep(uFogNear * 0.6, uFogFar * 0.5, vD);\n' +
          ' if (a < 0.01) discard; gl_FragColor = vec4(uSky, min(a, 0.85)); }'
      });
      ringMesh = new THREE.Mesh(geo, mat);
      ringMesh.frustumCulled = false; ringMesh.renderOrder = PUDR ? 9 : 5;   // GLX-RAIN1502f: after poolb (8.5) so puddle rings are not darkened by the pool ringMesh.visible = false; ringMesh.name = 'rain1500-rings';
      scene.add(ringMesh);
    }
    function addRing(x, y, z, size, strength, dur, tNow) {
      if (!ringMesh) return;
      const i = ringI; ringI = (ringI + 1) % N_RING;
      const A = rgA.array, B = rgB.array;
      A[i * 4] = x; A[i * 4 + 1] = y; A[i * 4 + 2] = z; A[i * 4 + 3] = uni.uTime.value;
      lastRingT = tNow;
      B[i * 4] = size; B[i * 4 + 1] = strength; B[i * 4 + 2] = dur; B[i * 4 + 3] = 0;
      rgA.needsUpdate = true; rgB.needsUpdate = true;
      U.rings++;
      if (ULTRA && crownMesh) addCrown(x, y, z, size, strength, tNow);
    }
    let pudNear = [], pudT = 0, pudAcc = 0, gndAcc = 0;
    function pudSurfY(p) {   // GLX-RAIN1502f: same surface height poolb uses
      let py = p.y;
      try { const gy = groundTop(Math.floor(p.x), Math.floor(p.z)); if (gy != null && isFinite(gy) && gy + 1 > py && gy + 1 - py < 3) py = gy + 1; } catch (_) {}
      return py;
    }
    function openTop(x, z) {   // surface Y on open ground (rain reaches it), or -1
      try {
        const ct = colTop(x, z); if (!(ct > 0)) return -1;
        if (typeof skyTop === 'function' && skyTop(x, z) !== ct) return -1;
        const b = getB(x, ct - 1, z); if (b === T.WATER || b === T.AIR || (LEAFY && LEAFY[b])) return -1;
        return ct;
      } catch (_) { return -1; }
    }
    const fwd = new THREE.Vector3();
    function stepRings(dt, rainK, tNow) {
      if (!ringMesh) return;
      ringMesh.visible = rainK > 0.02 || (tNow - lastRingT) < 1.2;
      if (rainK <= 0.02) return;
      if ((pudT -= dt) <= 0) {
        pudT = 0.5; pudNear = [];
        try { const L = (WIN.__rainPuddles && WIN.__rainPuddles.list) || []; for (let i = 0; i < L.length; i++) { const p = L[i]; if (Math.hypot(p.x - P.x, p.z - P.z) < 20 && p.y < 200) pudNear.push(p); } } catch (_) {}
      }
      const rate = (LOW ? 0.65 : 1) * rainK;
      // puddle rings: heavy rain ~20/s across nearby pools
      if (pudNear.length) {
        pudAcc += dt * (PUDR ? 30 : 36) * rate;
        while (pudAcc >= 1) {
          pudAcc -= 1;
          const p = pudNear[(Math.random() * pudNear.length) | 0], a = Math.random() * 6.283, rr = Math.sqrt(Math.random()) * p.r * 0.82;
          if (PUDR) {   // GLX-RAIN1502f: bigger, varied rings above the pool surface; ~1 in 4 drops makes a small echo ring a moment later
            const rx = p.x + Math.cos(a) * rr, rz = p.z + Math.sin(a) * rr, ry = pudSurfY(p) + 0.045, big = Math.random() < 0.3;
            addRing(rx, ry, rz, big ? 1.2 + Math.random() * 0.7 : 0.6 + Math.random() * 0.55, 0.65 + Math.random() * 0.35, big ? 1.3 + Math.random() * 0.5 : 0.85 + Math.random() * 0.5, tNow);
            if (Math.random() < 0.25) addRing(rx + (Math.random() - 0.5) * 0.25, ry, rz + (Math.random() - 0.5) * 0.25, 0.35 + Math.random() * 0.3, 0.5 + Math.random() * 0.3, 0.6 + Math.random() * 0.3, tNow + 0.001);
          } else
          addRing(p.x + Math.cos(a) * rr, p.y + 0.012, p.z + Math.sin(a) * rr, 0.45 + Math.random() * 0.55, 0.55 + Math.random() * 0.35, 0.7 + Math.random() * 0.35, tNow);
          lastRingT = tNow;
        }
      } else pudAcc = 0;
      // faint splash rings on open wet ground, mostly in view
      gndAcc += dt * (ULTRA ? (TIER === 'full' ? 20 : (ATMO ? 9 : 13)) : (PUDR ? 9 : 14)) * rate;   // GLX-ATMO1505: leaner splash spawns on mid/low
      let tries = 0;
      if (gndAcc >= 1) camera.getWorldDirection(fwd);
      while (gndAcc >= 1 && tries < (HALF ? 3 : 6)) {
        tries++; gndAcc -= 1;
        const inView = Math.random() < 0.8, d = 1.5 + Math.random() * 7;
        let ax, az;
        if (inView) { const sp = (Math.random() - 0.5) * 1.6; const fx = fwd.x, fz = fwd.z, fl = Math.hypot(fx, fz) || 1; const cx = fx / fl, cz = fz / fl; ax = P.x + (cx * Math.cos(sp) - cz * Math.sin(sp)) * d; az = P.z + (cz * Math.cos(sp) + cx * Math.sin(sp)) * d; }
        else { const a = Math.random() * 6.283; ax = P.x + Math.cos(a) * d; az = P.z + Math.sin(a) * d; }
        const ix = Math.floor(ax), iz = Math.floor(az), y = openTop(ix, iz);
        if (y < 0 || Math.abs(y - P.y) > 6) continue;
        if (PUDR) addRing(ax, y + 0.015, az, 0.34 + Math.random() * 0.46, 0.34 + 0.4 * clamp01(WIN.__rainWet || 0), 0.7 + Math.random() * 0.5, tNow);   // GLX-RAIN1502f: larger, longer, readable ground splashes
        else
        addRing(ax, y + 0.015, az, 0.22 + Math.random() * 0.25, 0.22 + 0.25 * clamp01(WIN.__rainWet || 0), 0.5 + Math.random() * 0.2, tNow);
        lastRingT = tNow;
      }
      if (gndAcc > 4) gndAcc = 4;
    }
    let lastRingT = -9;

    // ---------- 3a-ultra. GLX-RAIN1504 3D upward splash crowns & beads on wet ground/puddles ----------
    let crownMesh = null, crA = null, crB = null, crownI = 0, lastCrownT = -9;
    function buildCrowns() {
      if (crownMesh || !ULTRA || !ON.ring) return;
      const base = new THREE.PlaneGeometry(1, 1);
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
      crA = new THREE.InstancedBufferAttribute(new Float32Array(N_CROWN * 4), 4); crA.setUsage(THREE.DynamicDrawUsage);
      crB = new THREE.InstancedBufferAttribute(new Float32Array(N_CROWN * 4), 4); crB.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < N_CROWN; i++) { crA.array[i * 4 + 3] = -999; crB.array[i * 4 + 2] = 0.36; }
      geo.setAttribute('aPosT', crA); geo.setAttribute('aPar', crB); geo.instanceCount = N_CROWN;
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime: uni.uTime, uFogCol: uni.uFogCol, uFogNear: uni.uFogNear, uFogFar: uni.uFogFar, uFlash: cUni.uFlash, uLight: uni.uLight },
        transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
        vertexShader:
          'attribute vec4 aPosT; attribute vec4 aPar; uniform float uTime; varying vec2 vUv; varying float vAge, vS, vSeed, vD;\n' +
          'void main(){\n float age = (uTime - aPosT.w) / max(0.05, aPar.z); vAge = age; vS = aPar.y; vSeed = aPar.w; vUv = uv;\n' +
          ' if (age < 0.0 || age > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }\n' +
          ' vec3 toCam = cameraPosition - aPosT.xyz; toCam.y = 0.0; float dl = length(toCam); vD = dl;\n' +
          ' vec3 fwd = dl > 1e-3 ? toCam / dl : vec3(0.0, 0.0, 1.0);\n' +
          ' vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));\n' +
          ' float w = aPar.x * (0.65 + 0.55 * age); float h = aPar.x * 0.78;\n' +
          ' vec3 wp = aPosT.xyz + right * (position.x * w) + vec3(0.0, (position.y + 0.5) * h, 0.0);\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n}',
        fragmentShader:
          'uniform vec3 uFogCol; uniform float uFogNear, uFogFar, uFlash, uLight; varying vec2 vUv; varying float vAge, vS, vSeed, vD;\n' +
          'void main(){\n if (vAge < 0.0 || vAge > 1.0) discard;\n' +
          ' vec2 p = vec2(vUv.x * 2.0 - 1.0, vUv.y);\n' +
          ' float beads = 0.0;\n' +
          ' for (int i = 0; i < 6; i++) {\n' +
          '   float fi = float(i); float sd = fract(sin(fi * 37.2 + vSeed * 91.7) * 43758.5);\n' +
          '   float dir = (fi - 2.5) * 0.34 + (sd - 0.5) * 0.14;\n' +
          '   float vx = dir * (0.85 + 0.35 * sd); float vy = 1.65 + 0.55 * fract(sd * 7.3);\n' +
          '   vec2 bp = vec2(vx * vAge, max(0.0, vy * vAge - 1.85 * vAge * vAge));\n' +
          '   float d = length((p - bp) * vec2(1.0, 1.25));\n' +
          '   beads += smoothstep(0.11, 0.025, d);\n' +
          ' }\n' +
          ' float mist = exp(-p.x * p.x * 4.5 - pow(p.y - 0.18 * vAge, 2.0) * 18.0) * 0.42 * (1.0 - vAge);\n' +
          ' float env = sin(vAge * 3.14159) * (1.0 - smoothstep(0.75, 1.0, vAge));\n' +
          ' float fg = 1.0 - smoothstep(uFogNear * 0.45, uFogFar * 0.4, vD);\n' +
          ' float edgeF = smoothstep(0.04, 0.18, vUv.x) * smoothstep(0.96, 0.82, vUv.x) * smoothstep(0.02, 0.14, vUv.y) * smoothstep(0.96, 0.76, vUv.y);\n' +
          ' float a = clamp((beads * 0.85 + mist) * env * vS * fg * edgeF, 0.0, 0.88);\n' +
          ' if (a < 0.015) discard;\n' +
          ' vec3 col = mix(uFogCol * 1.15 + vec3(0.08, 0.10, 0.14), vec3(0.90, 0.95, 1.0), clamp(beads * 0.75, 0.0, 1.0)) * (0.82 + 0.22 * uLight);\n' +
          ' col += vec3(0.55, 0.65, 0.85) * uFlash * 0.7;\n' +
          ' gl_FragColor = vec4(min(col, vec3(0.98, 0.99, 1.0)), a);\n}'
      });
      crownMesh = new THREE.Mesh(geo, mat);
      crownMesh.frustumCulled = false; crownMesh.renderOrder = 9.2; crownMesh.visible = false; crownMesh.name = 'rain1504-crowns';
      scene.add(crownMesh);
    }
    function addCrown(x, y, z, size, strength, tNow) {
      if (!crownMesh) return;
      const i = crownI; crownI = (crownI + 1) % N_CROWN;
      const A = crA.array, B = crB.array;
      A[i * 4] = x; A[i * 4 + 1] = y + 0.01; A[i * 4 + 2] = z; A[i * 4 + 3] = uni.uTime.value;
      B[i * 4] = Math.min(0.55, Math.max(0.26, size * 0.52));
      B[i * 4 + 1] = Math.min(1, strength * 1.15);
      B[i * 4 + 2] = 0.28 + Math.random() * 0.16;
      B[i * 4 + 3] = Math.random();
      crA.needsUpdate = true; crB.needsUpdate = true;
      lastCrownT = tNow;
      U.crowns = (U.crowns || 0) + 1;
    }

    // ---------- 3a-lens. GLX-RAIN1504 peripheral camera lens raindrops (screen-space glass droplets & running trails) ----------
    let lensScene = null, lensCam = null, lensMesh = null, lensK = 0;
    const lensU = {
      uTime: uni.uTime, uLensK: {value: 0}, uAspect: {value: 1.77}, uFlash: cUni.uFlash,
      uFogCol: uni.uFogCol, uLight: uni.uLight, uRes: {value: new THREE.Vector2(1280, 720)}
    };
    function buildLens() {
      if (lensMesh || !ULTRA) return;
      lensScene = new THREE.Scene(); lensScene.name = 'rain1504-lens-scene';
      lensCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const geo = new THREE.PlaneGeometry(2, 2);
      const mat = new THREE.ShaderMaterial({
        uniforms: lensU, transparent: true, depthWrite: false, depthTest: false, fog: false,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader:
          'uniform float uTime, uLensK, uAspect, uFlash, uLight; uniform vec3 uFogCol; uniform vec2 uRes;\n' +
          'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }\n' +
          '// GLX-RAIN1504b: 1 sparse layer of tiny sliding beads with thin trickle trails (grid ~3x finer than before)\n' +
          'vec3 runLayer(vec2 uv, float t, vec2 grid, float seed) {\n' +
          '  vec2 st = uv * grid; float col = floor(st.x);\n' +
          '  float shift = h21(vec2(col, seed)) * 6.283;\n' +
          '  st.y += t * 0.19 + shift;\n' +
          '  vec2 id = floor(st); vec2 f = fract(st) - 0.5;\n' +
          '  float n = h21(id + seed * 17.3); float n2 = h21(id * 1.9 + seed * 7.1);\n' +
          '  float actv = step(0.42, n);\n' +
          '  float x = (n - 0.5) * 0.5 + sin(uv.y * 30.0 + shift) * 0.03;\n' +
          (ATMO
            ? '  float wt = fract(t * (0.14 + 0.08 * n2) + n);\n' +
              '  float grav = wt * wt * (0.70 + 0.30 * sin(wt * 12.566));\n' +
              '  float y = 0.42 - grav * 0.84;\n'
            : '  float wt = fract(t * 0.19 + n);\n' +
              '  float y = -sin(wt * 6.283 + sin(wt * 6.283) * 0.45) * 0.36;\n') +
          '  float aspectCell = grid.y / grid.x;\n' +
          '  vec2 dp = vec2(f.x - x, (f.y - y) / aspectCell);\n' +
          '  float rDrop = 0.085 + 0.045 * n2;\n' +
          '  vec2 dpShape = vec2(dp.x, dp.y * (dp.y > 0.0 ? 0.80 : 1.05));\n' +
          '  float drop = smoothstep(rDrop, rDrop * 0.62, length(dpShape)) * actv;\n' +
          '  vec2 tp = vec2(f.x - x, (f.y - t * 0.19) / aspectCell);\n' +
          '  tp.y = (fract(tp.y * 3.8) - 0.5) / 3.8;\n' +
          '  float rTrail = 0.026 + 0.012 * n2;\n' +
          '  float above = smoothstep(-0.02, 0.08, f.y - y) * smoothstep(0.46, 0.10, f.y - y);\n' +
          '  float trail = smoothstep(rTrail, rTrail * 0.45, length(tp)) * above * actv;\n' +
          '  float m = max(drop, trail * 0.7);\n' +
          '  vec2 nrm = (drop >= trail * 0.7) ? (dpShape / max(rDrop, 0.01)) : (tp / max(rTrail, 0.01));\n' +
          '  return vec3(nrm, m);\n' +
          '}\n' +
          '// GLX-RAIN1504b: 1 fine micro-bead layer of clinging droplets\n' +
          'vec3 beadLayer(vec2 uv, float t, float scale, float seed, float thresh) {\n' +
          '  vec2 st = uv * vec2(scale * uAspect, scale);\n' +
          '  vec2 id = floor(st); vec2 f = fract(st) - 0.5;\n' +
          '  float n = h21(id + seed * 31.7); float n2 = h21(id * 2.31 + seed * 11.1); float n3 = h21(id.yx * 1.7 + seed * 5.3);\n' +
          '  float actv = step(thresh, n);\n' +
          '  vec2 pos = (vec2(n2, n3) - 0.5) * 0.44;\n' +
          '  float life = fract(t * 0.065 + n * 7.3);\n' +
          '  float fade = smoothstep(0.0, 0.12, life) * smoothstep(1.0, 0.72, life);\n' +
          '  float rad = (0.10 + 0.07 * n3) * (0.6 + 0.4 * fade);\n' +
          '  vec2 d = f - pos;\n' +
          '  float m = smoothstep(rad, rad * 0.6, length(d)) * actv * (0.35 + 0.65 * fade);\n' +
          '  return vec3(d / max(rad, 0.01), m);\n' +
          '}\n' +
          'void main(){\n' +
          '  if (uLensK < 0.01) discard;\n' +
          '  // screen uv from gl_FragCoord (robust: does not depend on the uv attribute)\n' +
          '  vec2 suv = gl_FragCoord.xy / max(uRes, vec2(1.0));\n' +
          '  float edgeDist = min(min(suv.x, 1.0 - suv.x), min(suv.y, 1.0 - suv.y));\n' +
          (TIER === 'full' ? '  float edgeMask = 1.0 - smoothstep(0.11, 0.21, edgeDist);   // outer ~20% border only; centre ~60% fully clear\n' : '  float edgeMask = 1.0 - smoothstep(0.08, 0.17, edgeDist);   // phone: tight outer ~17% border, ~66%+ early discard\n') +
          '  if (edgeMask < 0.01) discard;\n' +
          '  vec2 auv = vec2(suv.x * uAspect, suv.y);\n' +
          '  vec3 r1 = runLayer(auv, uTime * 0.85, vec2(13.0, 6.5), 1.0);\n' +
          '  vec3 b1 = beadLayer(suv, uTime, 30.0, 2.0, 0.40);\n' +
          '  float mR = r1.z; float mB = b1.z * 0.9;\n' +
          '  float m = max(mR, mB) * edgeMask * uLensK;\n' +
          '  if (m < 0.03) discard;\n' +
          '  vec2 nrm = (mR >= mB) ? r1.xy : b1.xy;\n' +
          '  float nr = clamp(length(nrm), 0.0, 1.0);\n' +
          '  vec2 nd = nr > 1e-3 ? nrm / nr : vec2(0.0, 1.0);\n' +
          '  float rim = smoothstep(0.62, 1.0, nr);\n' +
          '  float darkTop = rim * smoothstep(-0.2, 0.8, nd.y);\n' +
          '  float pin = smoothstep(0.30, 0.05, length(nrm - vec2(-0.34, 0.36)));\n' +
          '  float caustic = pow(max(dot(nd, vec2(0.2, -0.98)), 0.0), 4.0) * smoothstep(0.35, 0.95, nr);\n' +
          '  vec3 glass = mix(uFogCol * 0.8, vec3(0.74, 0.84, 0.96), 0.55) * (0.85 + 0.2 * uLight);\n' +
          '  vec3 col = mix(glass, vec3(0.08, 0.11, 0.16), darkTop * 0.55);\n' +
          '  col = mix(col, vec3(0.86, 0.92, 1.0), caustic * 0.6);\n' +
          '  col += vec3(1.0) * pin * 0.95;\n' +
          '  col += vec3(0.8, 0.88, 1.0) * uFlash * (0.4 + pin);\n' +
          '  float a = clamp(m * (0.20 + 0.30 * rim + 0.22 * darkTop + 0.55 * pin + 0.18 * caustic), 0.0, 0.30);\n' +
          '  gl_FragColor = vec4(min(col, vec3(1.0)), a);\n}'
      });
      lensMesh = new THREE.Mesh(geo, mat);
      lensMesh.frustumCulled = false; lensMesh.visible = false; lensMesh.name = 'rain1504-lens';
      lensScene.add(lensMesh);
    }
    function stepLens(dt, rainK, dim, dk) {
      if (!ULTRA) return;
      if (!lensMesh && rainK > 0.06) buildLens();
      if (!lensMesh) return;
      const target = (!dim && dk < 0.35 && !WS.sheltered && rainK > 0.04) ? clamp01((rainK - 0.04) * 1.35) : 0;
      lensK += (target - lensK) * Math.min(1, dt * (target > lensK ? 2.2 : 0.45));
      if (lensK < 0.005) lensK = 0;
      lensU.uLensK.value = lensK;
      try {
        const el = renderer && renderer.domElement;
        if (el && el.height > 0) { lensU.uAspect.value = el.width / el.height; lensU.uRes.value.set(el.width, el.height); }
      } catch (_) {}
      lensMesh.visible = lensK > 0.01;
    }

    // ---------- 3a-wet. GLX-RAIN1504 enhanced wet reflective terrain sheen ----------
    let wetPatched = false;
    function patchWetUltra() {
      if (!ULTRA || wetPatched) return;
      try {
        const tm = WIN.__TA && WIN.__TA.mat;
        if (!tm || !tm.isShaderMaterial || !tm.fragmentShader || tm.fragmentShader.indexOf('uRainUltra') >= 0) return;
        tm.uniforms.uRainUltra = {value: 1};
        tm.uniforms.uRainFlash = cUni.uFlash;
        tm.uniforms.uBoltDir = cUni.uBoltDir;
        tm.uniforms.uBoltGlow = cUni.uBoltGlow;
        let fs = tm.fragmentShader;
        fs = fs.replace('uniform float uRainWet;', 'uniform float uRainWet; uniform float uRainUltra; uniform float uRainFlash; uniform vec3 uBoltDir; uniform float uBoltGlow;');
        fs = fs.replace('t.rgb = mix(t.rgb, sat * (1.0 - 0.18 * rw), rw);', ATMO ? 't.rgb = mix(t.rgb, sat * (1.0 - 0.36 * rw), rw);' : 't.rgb = mix(t.rgb, sat * (1.0 - mix(0.18, 0.30, uRainUltra) * rw), rw);');
        fs = fs.replace(
          'gl_FragColor.rgb += uRainSunC * spec;',
          ATMO
            ? 'gl_FragColor.rgb += uRainSunC * spec;\n      { float wetF = pow(1.0 - max(dot(rwN, V), 0.0), 3.3) * rw; vec3 wetSky = mix(uRainSky, uRainSkyTop, 0.35) * (0.45 + 0.55 * uRainDay) + vec3(0.58, 0.72, 0.98) * max(uRainFlash, uBoltGlow) * 1.15; gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.84 + wetSky * 0.76, clamp(wetF * 0.58 + pud * 0.22, 0.0, 0.76)); if (uBoltGlow > 0.01) { vec3 bH = normalize(uBoltDir + V); float bSpec = pow(max(dot(rwN, bH), 0.0), 26.0) * uBoltGlow * rw; gl_FragColor.rgb += vec3(0.76, 0.88, 1.0) * (bSpec * 0.95 + wetF * uBoltGlow * 0.42); } }'
            : 'gl_FragColor.rgb += uRainSunC * spec;\n      if (uRainUltra > 0.5) { float wetF = pow(1.0 - max(dot(rwN, V), 0.0), 3.0) * rw; vec3 wetSky = mix(uRainSky, uRainSkyTop, 0.35) * (0.45 + 0.55 * uRainDay) + vec3(0.55, 0.68, 0.95) * uRainFlash * 0.85; gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.86 + wetSky * 0.72, clamp(wetF * 0.55 + pud * 0.18, 0.0, 0.72)); }'
        );
        tm.fragmentShader = fs;
        tm.needsUpdate = true;
        wetPatched = true;
        U.wetUltra = 1;
      } catch (e) { ERR(e); }
    }


    // ---------- 3b. reflective pools (v6b fix): a sky-mirror decal on each near puddle, readable from a distance ----------
    let poolMesh = null, plA = null, plB = null, poolT = 0, poolList = [];
    const N_POOL = TIER === 'low' ? 3 : TIER === 'mid' ? 5 : 8;
    const poolOn_OLD = () => FIX && !WIN.__noRainPool1501;
    // GLX-RAIN1501d: once the overlay really draws the instanced pools they read as bright white blobs; poolb (3c) replaces them. Off: window.__noRainPoolSwap1501
    const poolOn = () => poolOn_OLD() && (WIN.__noRainPoolSwap1501 || !(FIX && !WIN.__noRainPoolB1501));
    function buildPools() {
      if (poolMesh || !poolOn()) return;
      const base = new THREE.PlaneGeometry(1, 1, 1, 1);
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
      plA = new THREE.InstancedBufferAttribute(new Float32Array(N_POOL * 4), 4); plA.setUsage(THREE.DynamicDrawUsage);
      plB = new THREE.InstancedBufferAttribute(new Float32Array(N_POOL * 4), 4); plB.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aA', plA); geo.setAttribute('aB', plB); geo.instanceCount = 0;
      const mat = new THREE.ShaderMaterial({
        uniforms: {uTex: uni.uTex, uTime: uni.uTime, uFogCol: uni.uFogCol, uFlash: cUni.uFlash},
        transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        vertexShader:
          'attribute vec4 aA; attribute vec4 aB; varying vec2 vUv; varying vec3 vWP; varying float vK; varying float vPh;\n' +
          'void main(){ vUv = position.xy * 2.0; vec3 wp = vec3(aA.x + position.x * aA.w * 2.3, aA.y, aA.z + position.y * aA.w * 2.3); vWP = wp; vK = aB.x; vPh = aB.y;\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }',
        fragmentShader:
          'uniform sampler2D uTex; uniform float uTime, uFlash; uniform vec3 uFogCol; varying vec2 vUv; varying vec3 vWP; varying float vK; varying float vPh;\n' +
          'void main(){\n float r = length(vUv);\n' +
          ' float nz = texture2D(uTex, vWP.xz * 0.11 + vPh).r;\n' +
          ' float m = smoothstep(1.0, 0.62, r + (nz - 0.5) * 0.5);\n' +
          ' if (m < 0.02) discard;\n' +
          ' vec3 V = normalize(cameraPosition - vWP);\n' +
          ' float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.2);\n' +
          ' vec2 rp = reflect(-V, vec3(0.0, 1.0, 0.0)).xz / (abs(V.y) + 0.25);\n' +
          ' float cl = texture2D(uTex, rp * 0.2 + vec2(uTime * 0.004, vPh)).r;\n' +
          ' vec3 sky = uFogCol * (1.7 + 0.8 * cl) + vec3(0.2, 0.22, 0.26) + vec3(0.7, 0.78, 1.0) * uFlash;\n' +
          ' vec3 deep = uFogCol * 0.22;\n' +
          ' float rw = 0.7 + 0.3 * fr;\n' +
          ' float rip = 0.5 + 0.5 * sin(length(vWP.xz - vec2(vPh * 40.0, vPh * 17.0)) * 9.0 - uTime * 5.0);\n' +
          ' vec3 c = mix(deep, sky, rw) + vec3(0.05) * rip * rw * (1.0 - r);\n' +
          ' float rim = smoothstep(0.55, 1.0, r) * 0.45;\n' +
          ' c = mix(c, uFogCol * 0.18, rim);\n' +
          ' gl_FragColor = vec4(c, m * clamp(vK * 1.6, 0.0, 1.0) * 0.95);\n}'
      });
      poolMesh = new THREE.Mesh(geo, mat);
      poolMesh.frustumCulled = false; poolMesh.renderOrder = 6.5; poolMesh.visible = false; poolMesh.name = 'rain1500-pools';
      scene.add(poolMesh);
    }
    function stepPools(dt, k, wet) {
      if (!poolMesh) return;
      const kk = Math.max(k, wet * 0.9);
      if ((poolT -= dt) <= 0) {
        poolT = 0.5; poolList = [];
        try {
          const L = (WIN.__rainPuddles && WIN.__rainPuddles.list) || [];
          for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.k >= 0.12 && p.y < 200 && Math.abs(p.y - P.y) < 8) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 34) poolList.push([d, p]); } }
          poolList.sort((a, b) => a[0] - b[0]); poolList.length = Math.min(poolList.length, N_POOL);
        } catch (_) {}
      }
      poolMesh.visible = kk > 0.05 && poolList.length > 0;
      if (!poolMesh.visible) return;
      const A = plA.array, B = plB.array;
      for (let i = 0; i < poolList.length; i++) {
        const p = poolList[i][1];
        let py = p.y;
        try { const gy = groundTop(Math.floor(p.x), Math.floor(p.z)); if (gy != null && isFinite(gy) && gy + 1 > py && gy + 1 - py < 3) py = gy + 1; } catch (_) {}
        A[i * 4] = p.x; A[i * 4 + 1] = py + 0.012; A[i * 4 + 2] = p.z; A[i * 4 + 3] = p.r;
        B[i * 4] = Math.min(1, kk * (0.5 + 0.7 * (p.k || 0.4))); B[i * 4 + 1] = ((p.x * 0.37 + p.z * 0.61) % 1 + 1) % 1;
      }
      poolMesh.geometry.instanceCount = poolList.length;
      plA.needsUpdate = true; plB.needsUpdate = true;
    }

    // ---------- 3c. GLX-RAIN1501b pool retry: the instanced pool decals (3b) never rasterised (magenta debug with depthTest off showed nothing),
    // so draw the same near puddles as ONE plain (non-instanced) merged quad mesh, lifted just above the surface, sky-mirror bright, with a dark wet rim.
    // Off: window.__noRainPoolB1501 ----------
    let poolB = null, pbPos = null, pbK = null, pbT = 0;
    const PB_MAX = 6;
    const poolBOn = () => FIX && !WIN.__noRainPoolB1501 && !WIN.__noRainPool1501;
    function buildPoolB() {
      if (poolB || !poolBOn()) return;
      const g = new THREE.BufferGeometry();
      pbPos = new THREE.BufferAttribute(new Float32Array(PB_MAX * 6 * 3), 3); pbPos.setUsage(THREE.DynamicDrawUsage);
      pbK = new THREE.BufferAttribute(new Float32Array(PB_MAX * 6 * 3), 3); pbK.setUsage(THREE.DynamicDrawUsage);   // (cornerX, cornerZ, strength)
      g.setAttribute('position', pbPos); g.setAttribute('aC', pbK); g.setDrawRange(0, 0);
      const mat = new THREE.ShaderMaterial({
        uniforms: {uTex: uni.uTex, uTime: uni.uTime, uFogCol: uni.uFogCol, uFlash: cUni.uFlash, uBoltDir: cUni.uBoltDir, uBoltGlow: cUni.uBoltGlow},
        transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
        vertexShader:
          'attribute vec3 aC; varying vec2 vC; varying vec3 vWP; varying float vK;\n' +
          'void main(){ vC = aC.xy; vK = aC.z; vWP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader: PUDR ?
          'uniform sampler2D uTex; uniform float uTime, uFlash, uBoltGlow; uniform vec3 uFogCol, uBoltDir; varying vec2 vC; varying vec3 vWP; varying float vK;\n' +
          // GLX-RAIN1502f: analytical Fresnel sky reflection (cool silver-blue), drop-ripple normal perturbation, deep glossy wet base, organic feathered border
          'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
          'vec3 rip(vec2 p, float sc, float sd){ vec2 q = p * sc; vec2 id = floor(q); vec2 f = fract(q) - 0.5; float h = h21(id + sd); float h2 = h21(id * 1.7 + sd + 9.1);\n' +
          ' vec2 c = (vec2(h, h2) - 0.5) * 0.36; float t = fract(uTime * (0.55 + 0.5 * h) + h2 * 3.7); vec2 d = f - c; float r = length(d) + 1e-4; float R = t * 0.30;\n' +
          ' float on = step(0.35, h2); float P = exp(-pow((r - R) / 0.04, 2.0)) * pow(1.0 - t, 1.5) * on; float dP = -2.0 * (r - R) / 0.0009 * P * 0.004;\n' +
          ' return vec3(d / r * dP, P); }\n' +
          'void main(){\n float r = length(vC); float bx = max(abs(vC.x), abs(vC.y));\n' +
          ' float nz = texture2D(uTex, vWP.xz * 0.16).r; float nz2 = texture2D(uTex, vWP.xz * 0.05 + 0.37).g;\n' +
          ' float rr = r + (nz - 0.5) * 0.55 + (nz2 - 0.5) * 0.40;\n' +
          ' float m = smoothstep(0.98, 0.42, rr) * (1.0 - smoothstep(0.70, 0.96, r)) * (1.0 - smoothstep(0.78, 0.98, bx));\n' +
          ' if (m < 0.02) discard;\n' +
          ' vec3 V = normalize(cameraPosition - vWP);\n' +
          ' vec3 r1 = rip(vWP.xz, 2.3, 0.0); vec3 r2 = rip(vWP.xz + 7.3, 1.45, 4.0);   // GLX-RAIN1502f perf trim: 2 ripple layers (was 3)\n' +
          ' vec3 N = normalize(vec3((r1.x + r2.x) * 6.75, 1.0, (r1.y + r2.y) * 6.75));\n' +
          ' float ndv = clamp(dot(N, V), 0.0, 1.0); float F = clamp((0.06 + 0.94 * pow(1.0 - ndv, 3.5)) * 1.45 + 0.05, 0.0, 1.0);\n' +
          ' vec3 R = reflect(-V, N); float hor = 1.0 - clamp(R.y, 0.0, 1.0);\n' +
          ' float cl = texture2D(uTex, R.xz / (abs(R.y) + 0.35) * 0.22 + vec2(uTime * 0.004, 0.31)).r;\n' +
          ' vec3 skyC = mix(uFogCol * 0.55 + vec3(0.03, 0.04, 0.06), uFogCol * 1.0 + vec3(0.10, 0.13, 0.18), hor * hor) * (0.62 + 0.85 * cl);\n' +
          ' skyC = mix(skyC, vec3(dot(skyC, vec3(0.333))) * vec3(0.86, 0.97, 1.12), 0.55) + vec3(0.45, 0.50, 0.62) * uFlash;\n' +
          ' vec3 deep = vec3(0.016, 0.021, 0.028) + uFogCol * 0.045;\n' +
          (ATMO
            ? ' vec3 bH = normalize(normalize(uBoltDir) + V); float bSp = pow(max(dot(N, bH), 0.0), 32.0) * uBoltGlow;\n' +
              ' vec3 c = mix(deep * 0.85, skyC * 1.24 + vec3(0.05, 0.07, 0.12), clamp(F * 1.18, 0.0, 1.0)) + vec3(0.76, 0.85, 0.96) * (r1.z + r2.z) * 0.86 * (0.45 + 0.55 * F) + vec3(0.62, 0.74, 1.0) * (max(uFlash, uBoltGlow) * (0.50 + 0.55 * F) + bSp * 1.25);\n' +
              ' c *= mix(0.60, 1.0, smoothstep(0.0, 0.45, m));\n' +
              ' c = min(c, vec3(0.96, 0.98, 1.0));\n'
            : ULTRA
            ? ' vec3 c = mix(deep, skyC * 1.18 + vec3(0.04, 0.06, 0.10), clamp(F * 1.15, 0.0, 1.0)) + vec3(0.72, 0.80, 0.92) * (r1.z + r2.z) * 0.82 * (0.45 + 0.55 * F) + vec3(0.55, 0.66, 0.92) * uFlash * (0.45 + 0.55 * F);\n' +
              ' c *= mix(0.62, 1.0, smoothstep(0.0, 0.45, m));\n' +
              ' c = min(c, vec3(0.94, 0.97, 1.0));\n'
            : ' vec3 c = mix(deep, skyC, F) + vec3(0.55, 0.62, 0.72) * (r1.z + r2.z) * 0.57 * (0.4 + 0.6 * F);\n' +
              ' c *= mix(0.60, 1.0, smoothstep(0.0, 0.5, m));\n' +
              ' c = min(c, vec3(0.80, 0.86, 0.94));\n') +
          ' float nearF = smoothstep(1.2, 3.0, length(cameraPosition - vWP));\n' +
          ' gl_FragColor = vec4(c, m * clamp(0.55 + 0.45 * vK, 0.0, 1.0) * mix(0.86, 0.95, F) * mix(0.35, 1.0, nearF));\n}'
          :
          'uniform sampler2D uTex; uniform float uTime, uFlash; uniform vec3 uFogCol; varying vec2 vC; varying vec3 vWP; varying float vK;\n' +
          'void main(){\n float r = length(vC);\n' +
          ' float nz = texture2D(uTex, vWP.xz * 0.16).r; float nz2 = texture2D(uTex, vWP.xz * 0.05 + 0.37).g;\n' +
          ' float m = smoothstep(1.0, 0.50, r + (nz - 0.5) * 0.45 + (nz2 - 0.5) * 0.35);\n' +
          (MEF ? ' m *= (1.0 - smoothstep(0.70, 0.96, r)) * (1.0 - smoothstep(0.78, 0.98, max(abs(vC.x), abs(vC.y))));   // GLX-RAIN1502f: never reaches the quad edge\n' : '') +
          ' if (m < 0.03) discard;\n' +
          ' vec3 V = normalize(cameraPosition - vWP);\n' +
          ' float fr = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.4);\n' +
          ' float rip = sin(vWP.x * 5.0 + uTime * 1.7) * sin(vWP.z * 4.3 - uTime * 1.3);\n' +
          ' // GLX-RAIN1501c: dark storm-grey sky-tinted pool, soft irregular edges (was pale/white)\n' +
          ' vec3 sky = uFogCol * 0.62 + vec3(0.05, 0.06, 0.08) + vec3(0.012) * rip + vec3(0.45, 0.5, 0.62) * uFlash;\n' +
          ' vec3 deep = vec3(0.035, 0.043, 0.052) + uFogCol * 0.10;\n' +
          ' vec3 c = mix(deep, sky, 0.18 + 0.42 * fr);\n' +
          ' float dcam = length(cameraPosition - vWP);\n' +
          ' float nearF = smoothstep(1.2, 3.0, dcam);\n' +
          ' gl_FragColor = vec4(c, m * clamp(0.55 + 0.45 * vK, 0.0, 1.0) * 0.88 * mix(0.35, 1.0, nearF));\n}'
      });
      poolB = new THREE.Mesh(g, mat);
      poolB.frustumCulled = false; poolB.renderOrder = 8.5; poolB.visible = false; poolB.name = 'rain1501-poolb';
      scene.add(poolB);
    }
    function stepPoolB(rainK, wet) {
      if (!poolB) return;
      const kk = Math.max(rainK, wet * 0.9);
      let n = 0;
      try {
        const L = (WIN.__rainPuddles && WIN.__rainPuddles.list) || [], cand = [];
        for (let i = 0; i < L.length; i++) { const p = L[i]; if (p.k >= 0.12) { const d = Math.hypot(p.x - P.x, p.z - P.z); if (d < 30 && Math.abs(p.y - P.y) < 8) cand.push([d, p]); } }
        cand.sort((a, b) => a[0] - b[0]);
        const P6 = pbPos.array, C = pbK.array;
        const cx = [-1, 1, 1, -1, 1, -1], cz = [-1, -1, 1, -1, 1, 1];
        for (let i = 0; i < cand.length && n < PB_MAX; i++) {
          const p = cand[i][1];
          let py = p.y;
          try { const gy = groundTop(Math.floor(p.x), Math.floor(p.z)); if (gy != null && isFinite(gy) && gy + 1 > py && gy + 1 - py < 3) py = gy + 1; } catch (_) {}
          const y = py + 0.035, rad = PUDR ? Math.max(1.3, Math.min(2.8, p.r * 0.62)) : Math.max(1.1, Math.min(2.4, p.r * 0.55));   // GLX-RAIN1501c: was min 5.5 -> quads reached past the camera = screen-filling pale sheet
          for (let v = 0; v < 6; v++) {
            const o = (n * 6 + v) * 3;
            P6[o] = p.x + cx[v] * rad; P6[o + 1] = y; P6[o + 2] = p.z + cz[v] * rad;
            C[o] = cx[v]; C[o + 1] = cz[v]; C[o + 2] = Math.min(1, kk);
          }
          n++;
        }
        pbPos.needsUpdate = true; pbK.needsUpdate = true;
      } catch (e) { ERR(e); }
      poolB.geometry.setDrawRange(0, n * 6);
      poolB.visible = n > 0 && kk > 0.05;
      U.poolB = n;
    }

    // ---------- 4. valley mist banks drifting with the wind ----------
    let mistMesh = null, msA = null, msB = null;
    const mists = [];
    function buildMist() {
      if (mistMesh || !ON.mist) return;
      const base = new THREE.PlaneGeometry(1, 1, 1, 1);
      const geo = new THREE.InstancedBufferGeometry();
      geo.index = base.index; geo.setAttribute('position', base.attributes.position); geo.setAttribute('uv', base.attributes.uv);
      msA = new THREE.InstancedBufferAttribute(new Float32Array(N_MIST * 4), 4); msA.setUsage(THREE.DynamicDrawUsage);
      msB = new THREE.InstancedBufferAttribute(new Float32Array(N_MIST * 4), 4); msB.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aA', msA); geo.setAttribute('aB', msB); geo.instanceCount = N_MIST;
      const mat = new THREE.ShaderMaterial({
        uniforms: {uTex: uni.uTex, uMK: {value: 0}, uTime: uni.uTime, uFogCol: uni.uFogCol, uFogNear: uni.uFogNear, uFogFar: uni.uFogFar, uFlash: cUni.uFlash, uBoltGlow: cUni.uBoltGlow},
        transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide,
        vertexShader:
          'attribute vec4 aA; attribute vec4 aB; varying vec2 vUv; varying float vD; varying float vA; varying float vPh;\n' +
          'void main(){ vUv = position.xy + 0.5; vec3 r = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]) + vec3(1e-4, 0.0, 0.0));\n' +
          ' vec3 wp = aA.xyz + r * position.x * aA.w + vec3(0.0, (position.y + 0.5) * aB.x, 0.0);\n' +
          ' vD = distance(wp, cameraPosition); vA = aB.z; vPh = aB.y;\n' +
          ' gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0); }',
        fragmentShader:
          (ATMO
            ? 'uniform sampler2D uTex; uniform float uMK, uTime, uFlash, uBoltGlow; ' + FOG_GLSL + 'varying vec2 vUv; varying float vD; varying float vA; varying float vPh;\n' +
              'void main(){ float n = texture2D(uTex, vec2(vUv.x * 0.65 + vPh + uTime * 0.007, vUv.y * 0.36 + vPh * 0.7)).r;\n' +
              ' float n2 = texture2D(uTex, vec2(vUv.x * 1.9 - uTime * 0.012, vUv.y * 0.95 + vPh)).g;\n' +
              ' vec2 q = (vUv - 0.5) * 2.0; float rad = 1.0 - smoothstep(0.42, 0.96, length(q));\n' +
              ' float vGrad = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.32, vUv.y);\n' +
              ' float shape = pow(sin(vUv.x * 3.14159), 1.65) * vGrad * rad;\n' +
              ' shape *= smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x) * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.78, vUv.y);\n' +
              ' float distF = smoothstep(18.0, 38.0, vD) * (1.0 - smoothstep(uFogFar * 0.75, uFogFar * 1.35, vD) * 0.35);\n' +
              ' float a = smoothstep(0.30, 0.84, n * 0.72 + n2 * 0.38) * shape * vA * uMK * distF * 0.68;\n' +
              ' if (a < 0.008) discard;\n' +
              ' vec3 col = mix(uFogCol * 0.96, uFogCol * 1.16 + vec3(0.05, 0.07, 0.11), vUv.y * 0.65 + n2 * 0.35);\n' +
              ' col += vec3(0.45, 0.58, 0.86) * max(uFlash, uBoltGlow) * 0.42;\n' +
              ' gl_FragColor = vec4(col, min(a, 0.46)); }'
            : 'uniform sampler2D uTex; uniform float uMK, uTime; ' + FOG_GLSL + 'varying vec2 vUv; varying float vD; varying float vA; varying float vPh;\n' +
              'void main(){ float n = texture2D(uTex, vec2(vUv.x * 0.6 + vPh + uTime * 0.006, vUv.y * 0.32 + vPh * 0.7)).r;\n' +
              ' float n2 = texture2D(uTex, vec2(vUv.x * 1.7 - uTime * 0.01, vUv.y * 0.9 + vPh)).g;\n' +
              ' float shape = pow(sin(vUv.x * 3.14159), 1.4) * smoothstep(0.0, 0.4, vUv.y) * smoothstep(1.0, 0.45, vUv.y);\n' +
              (MEF ? ' shape *= smoothstep(0.0, 0.10, vUv.x) * smoothstep(1.0, 0.90, vUv.x) * smoothstep(0.0, 0.18, vUv.y) * smoothstep(1.0, 0.82, vUv.y);   // GLX-RAIN1502f: hard-edge guard\n' : '') +
              ' float a = smoothstep(0.32, 0.85, n * 0.75 + n2 * 0.35) * shape * vA * uMK * ' + (FIX && !WIN.__noRainMistFar1501 ? 'smoothstep(16.0, 34.0, vD) * 0.75;\n' : 'smoothstep(4.0, 16.0, vD);\n') +
              ' if (a < 0.008) discard; gl_FragColor = vec4(uFogCol * 1.07 + vec3(0.02), min(a, 0.55)); }')
      });
      mistMesh = new THREE.Mesh(geo, mat);
      mistMesh.frustumCulled = false; mistMesh.renderOrder = 4; mistMesh.visible = false; mistMesh.name = 'rain1500-mist';
      scene.add(mistMesh);
      for (let i = 0; i < N_MIST; i++) mists.push({x: 0, y: 0, z: 0, w: 26, h: 8, ph: Math.random(), a: 0, init: 0});
    }
    function groundAt(x, z) { try { const v = colTop(Math.floor(x), Math.floor(z)); return v > 0 ? v : P.y; } catch (_) { return P.y; } }
    function respawnMist(m, first) {
      const sp = Math.hypot(windV.x, windV.z) || 1, dx = windV.x / sp, dz = windV.z / sp;
      let best = null, bestY = 1e9;
      for (let k = 0; k < 4; k++) {
        const along = first ? (Math.random() * 2 - 1) * 55 : -(45 + Math.random() * 20), side = (Math.random() * 2 - 1) * 55;
        const x = P.x + dx * along - dz * side, z = P.z + dz * along + dx * side;
        if (Math.hypot(x - P.x, z - P.z) < 14) continue;
        const gy = groundAt(x, z);
        if (gy < bestY) { bestY = gy; best = [x, z]; }
      }
      if (!best) { best = [P.x - dx * 50, P.z - dz * 50]; bestY = groundAt(best[0], best[1]); }
      m.x = best[0]; m.z = best[1]; m.y = Math.min(bestY, P.y + 2) - 2.2; m.w = 22 + Math.random() * 20; m.h = 7 + Math.random() * 5; m.ph = Math.random();
      m.a = (bestY < P.y - 2 ? 1 : 0.55) * (0.6 + Math.random() * 0.4); m.init = 1;
    }
    function stepMist(dt, mk) {
      if (!mistMesh) return;
      mistMesh.material.uniforms.uMK.value = mk;
      mistMesh.visible = mk > 0.02;
      if (!mistMesh.visible) return;
      const A = msA.array, B = msB.array, v = 0.45;
      for (let i = 0; i < mists.length; i++) {
        const m = mists[i];
        if (!m.init) respawnMist(m, true);
        m.x += windV.x * v * dt + 0.15 * dt; m.z += windV.z * v * dt;
        if (Math.hypot(m.x - P.x, m.z - P.z) > 75) respawnMist(m, false);
        A[i * 4] = m.x; A[i * 4 + 1] = m.y; A[i * 4 + 2] = m.z; A[i * 4 + 3] = m.w;
        B[i * 4] = m.h; B[i * 4 + 1] = m.ph; B[i * 4 + 2] = m.a; B[i * 4 + 3] = 0;
      }
      msA.needsUpdate = true; msB.needsUpdate = true;
      U.mist = Math.round(mk * 100) / 100;
    }

    // ---------- 5. drips from leaf and roof edges ----------
    let dripMesh = null, dPos = null, dAttr = null;
    const drips = [];
    function buildDrips() {
      if (dripMesh || !ON.drip) return;
      dPos = new Float32Array(N_DRIP * 3);
      for (let i = 0; i < N_DRIP; i++) dPos[i * 3 + 1] = -9999;
      const geo = new THREE.BufferGeometry();
      dAttr = new THREE.BufferAttribute(dPos, 3); dAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('position', dAttr);
      const mat = new THREE.ShaderMaterial({
        uniforms: {uSky: rUni.uSky, uScale: {value: 300}},
        transparent: true, depthWrite: false, depthTest: true, fog: false,
        vertexShader: 'uniform float uScale; varying float vF; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float dd = max(0.3, -mv.z); gl_PointSize = clamp(uScale * 0.06 / dd, 1.5, 22.0); vF = 1.0 - smoothstep(6.0, 12.0, dd); }',
        fragmentShader: 'uniform vec3 uSky; varying float vF; void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float e = p.x * p.x * 9.0 + p.y * p.y * 1.1; float a = (1.0 - smoothstep(0.55, 1.0, e)) * 0.75 * vF; if (a < 0.02) discard; gl_FragColor = vec4(mix(uSky, vec3(1.0), 0.35 * (1.0 - e)), a); }'
      });
      dripMesh = new THREE.Points(geo, mat);
      dripMesh.frustumCulled = false; dripMesh.renderOrder = 7; dripMesh.visible = false; dripMesh.name = 'rain1500-drips';
      scene.add(dripMesh);
      for (let i = 0; i < N_DRIP; i++) drips.push({on: 0, x: 0, y: 0, z: 0, v: 0, floor: 0});
    }
    let dripAcc = 0;
    function findDripSource() {
      const x = Math.floor(P.x + (Math.random() * 2 - 1) * 7), z = Math.floor(P.z + (Math.random() * 2 - 1) * 7);
      camera.getWorldDirection(fwd);
      const ddx = x + 0.5 - P.x, ddz = z + 0.5 - P.z, dl = Math.hypot(ddx, ddz) || 1;
      if ((ddx * fwd.x + ddz * fwd.z) / dl < -0.1) return null;
      const y0 = Math.floor(P.y) + 7, y1 = Math.floor(P.y) - 1;
      let st = 0; try { st = typeof skyTop === 'function' ? skyTop(x, z) : 0; } catch (_) {}
      for (let y = y0; y > y1; y--) {
        const b = getB(x, y, z);
        if (b === T.AIR || b === T.WATER) continue;
        const leaf = LEAFY && LEAFY[b];
        if (!leaf && !solid(x, y, z)) continue;
        if (getB(x, y - 1, z) !== T.AIR) return null;
        if (!leaf && y + 1 < st) return null;          // roofs must be the top cover that the rain hits
        let fx = x + 0.15 + Math.random() * 0.7, fz = z + 0.15 + Math.random() * 0.7;
        if (!leaf) {                                    // roof: only drip from an open edge
          const e = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(o => getB(x + o[0], y, z + o[1]) === T.AIR && getB(x + o[0], y - 1, z + o[1]) === T.AIR);
          if (!e.length) return null;
          const o = e[(Math.random() * e.length) | 0];
          if (o[0]) fx = x + (o[0] > 0 ? 0.96 : 0.04); if (o[1]) fz = z + (o[1] > 0 ? 0.96 : 0.04);
        }
        let fl = y - 1; while (fl > y - 14 && getB(x, fl, z) === T.AIR) fl--;
        if (y - fl < 2) return null;
        return [fx, y - 0.02, fz, fl + 1];
      }
      return null;
    }
    function stepDrips(dt, k, tNow) {
      if (!dripMesh) return;
      let live = 0;
      if (k > 0.03) {
        dripAcc += dt * 16 * k * (LOW ? 0.6 : 1);
        let tries = 0;
        while (dripAcc >= 1 && tries < 4) {
          dripAcc -= 1; tries++;
          const s = findDripSource(); if (!s) continue;
          for (let i = 0; i < drips.length; i++) if (!drips[i].on) { const d = drips[i]; d.on = 1; d.x = s[0]; d.y = s[1]; d.z = s[2]; d.floor = s[3]; d.v = 0.4; d.hang = Math.random() * 0.35; break; }
        }
        if (dripAcc > 3) dripAcc = 3;
      }
      for (let i = 0; i < drips.length; i++) {
        const d = drips[i];
        if (!d.on) { dPos[i * 3 + 1] = -9999; continue; }
        live++;
        if (d.hang > 0) d.hang -= dt; else { d.v += 9.8 * dt; d.y -= d.v * dt; }
        if (d.y <= d.floor) { d.on = 0; dPos[i * 3 + 1] = -9999; addRing(d.x, d.floor + 0.015, d.z, 0.28, 0.45, 0.55, tNow); continue; }
        dPos[i * 3] = d.x; dPos[i * 3 + 1] = d.y; dPos[i * 3 + 2] = d.z;
      }
      dripMesh.visible = live > 0;
      if (live || dripMesh.visible) dAttr.needsUpdate = true;
      U.drips = live;
    }

    // ---------- 6. rainbow: primary + faint secondary bow around the antisolar point ----------
    let bowMesh = null;
    const bUni = {uA: {value: 0}, uRot: {value: new THREE.Matrix3()}};
    function buildBow() {
      if (bowMesh || !ON.bow) return;
      const SEG = 96, TH = [38.5, 40.4, 41.3, 42.2, 43.2, 46.5, 50.0, 51.6, 53.2, 54.6], pos = [], th = [], az = [], idx = [];
      for (let s = 0; s <= SEG; s++) {
        const a = s / SEG * Math.PI * 2;
        for (let r = 0; r < TH.length; r++) {
          const t = TH[r] * Math.PI / 180;
          pos.push(Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)); th.push(TH[r]); az.push(s / SEG);
        }
      }
      const R = TH.length;
      for (let s = 0; s < SEG; s++) for (let r = 0; r < R - 1; r++) { const i0 = s * R + r, i1 = (s + 1) * R + r; idx.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('aTh', new THREE.Float32BufferAttribute(th, 1));
      geo.setAttribute('aAz', new THREE.Float32BufferAttribute(az, 1));
      geo.setIndex(idx);
      const mat = new THREE.ShaderMaterial({
        uniforms: Object.assign({uTex: uni.uTex}, bUni),
        transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'attribute float aTh; attribute float aAz; uniform mat3 uRot; varying float vTh; varying float vAz; varying float vY;\n' +
          'void main(){ vTh = aTh; vAz = aAz; vec3 d = uRot * position; vY = d.y; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + d * 60.0, 1.0);\n' + FAR_VS + '}',
        fragmentShader: 'uniform sampler2D uTex; uniform float uA; varying float vTh; varying float vAz; varying float vY;\n' +
          'vec3 spec(float h){ return clamp(abs(fract(vec3(h) + vec3(0.0, 2.0/3.0, 1.0/3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }\n' +
          'void main(){ float t = (vTh - 40.4) / 2.8; float band = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.8, t);\n' +
          ' vec3 c = spec(0.78 * (1.0 - clamp(t, 0.0, 1.0))) * band;\n' +
          ' c += vec3(0.9, 0.93, 1.0) * 0.12 * smoothstep(38.5, 40.4, vTh) * (1.0 - step(40.4, vTh));\n' +
          ' float t2 = (vTh - 50.0) / 3.2; float b2 = smoothstep(0.0, 0.2, t2) * smoothstep(1.0, 0.8, t2);\n' +
          ' c += spec(0.78 * clamp(t2, 0.0, 1.0)) * b2 * 0.32;\n' +
          ' float patchy = smoothstep(0.2, 0.7, texture2D(uTex, vec2(vAz * 1.3, 0.37)).r);\n' +
          ' float a = uA * (0.35 + 0.65 * patchy) * smoothstep(-0.02, 0.06, vY) * 0.9;\n' +
          ' gl_FragColor = vec4(c * a, 1.0); }'
      });
      bowMesh = new THREE.Mesh(geo, mat);
      bowMesh.frustumCulled = false; bowMesh.renderOrder = -9.1; bowMesh.visible = false; bowMesh.name = 'rain1500-rainbow';
      scene.add(bowMesh);
    }
    const bowQ = new THREE.Quaternion(), bowM4 = new THREE.Matrix4(), ZV = new THREE.Vector3(0, 0, 1), antiV = new THREE.Vector3();
    let bowState = 0, bowT = 0, bowHold = 0, wasRaining = 0, rainHeavyT = 0;
    function sunDirV(out) {
      try { if (typeof skyUniforms !== 'undefined' && skyUniforms && skyUniforms.sunDir) return out.copy(skyUniforms.sunDir.value).normalize(); } catch (_) {}
      return out.set(0.5, 0.5, 0.2).normalize();
    }
    const sunV = new THREE.Vector3();
    let bowLast = 0;
    function stepBow(dt0, raining, rainK) {
      if (!ON.bow) return;
      const tw = now(), dt = bowLast ? Math.min(0.5, Math.max(dt0, tw - bowLast)) : dt0; bowLast = tw;
      if (raining && rainK > 0.4) rainHeavyT = Math.min(60, rainHeavyT + dt);
      const ended = wasRaining && !raining;
      wasRaining = raining ? 1 : 0;
      const day = typeof daylight === 'number' ? daylight : 1;
      sunDirV(sunV);
      if (ended && bowState === 0 && rainHeavyT > 6) {
        if (FORCE_BOW || Math.random() < 0.6) { bowState = 1; bowT = 0; bowHold = 50 + Math.random() * 40; }
        rainHeavyT = 0;
      }
      if (raining && bowState === 2) bowState = 3;
      if (bowState === 0) { if (bowMesh) bowMesh.visible = false; U.rainbow = 0; return; }
      const okSun = day > 0.55 && sunV.y > 0.03 && sunV.y < 0.68 && caveDeep() < 0.4 && !inDim() && !isSnow();
      bowT += dt;
      let a = bUni.uA.value;
      if (bowState === 1) { a = Math.min(1, a + dt / 9); if (bowT > 1.5 && a >= 1) bowState = 2; }
      else if (bowState === 2) { if (bowT > bowHold) bowState = 3; }
      else if (bowState === 3) { a -= dt / 12; if (a <= 0) { a = 0; bowState = 0; } }
      bUni.uA.value = a * (okSun ? 1 : 0);
      if (!bowMesh) buildBow();
      if (bowMesh) {
        antiV.copy(sunV).multiplyScalar(-1);
        bowQ.setFromUnitVectors(ZV, antiV); bowM4.makeRotationFromQuaternion(bowQ); bUni.uRot.value.setFromMatrix4(bowM4);
        bowMesh.visible = bUni.uA.value > 0.01;
      }
      U.rainbow = Math.round(bUni.uA.value * 100) / 100;
    }
    U.forceBow = () => { bowState = 1; bowT = 0; bowHold = 90; };

    // ---------- 7. slow drying ----------
    let dryWet = 0, ownHold = false;
    function stepDry(dt, raining) {
      if (!ON.dry) return;
      try {
        const r1 = R1(); const cur = (r1 && typeof r1.wet === 'number') ? r1.wet : (typeof WIN.__rainWet === 'number' ? WIN.__rainWet : 0);
        const foreign = WIN.__rainWetHold && !(ownHold && WIN.__rainWetHold === dryWet);
        if (foreign) { ownHold = false; return; }
        if (raining) {
          if (ownHold) { try { delete WIN.__rainWetHold; } catch (_) { WIN.__rainWetHold = 0; } ownHold = false; }
          dryWet = cur;
          return;
        }
        if (!ownHold) { if (cur < 0.02) return; dryWet = cur; ownHold = true; }
        dryWet = Math.max(0, dryWet - dt / 150);
        if (dryWet <= 0.004) { try { delete WIN.__rainWetHold; } catch (_) { WIN.__rainWetHold = 0; } ownHold = false; dryWet = 0; U.dry = 0; return; }
        WIN.__rainWetHold = dryWet;
        U.dry = Math.round(dryWet * 1000) / 1000;
      } catch (e) { ERR(e); }
    }

    // ---------- 8. gust squalls on the shared wind ----------
    const gustSet = {x: NaN, z: NaN};
    function stepGust(t, k, wU) {
      const s1 = Math.sin(t * 0.21) * Math.sin(t * 0.057 + 2.1);
      squall = Math.pow(Math.max(0, s1), 0.6);
      if (!ON.gust || !wU || k < 0.02) return;
      if (wU.value.x === gustSet.x && wU.value.y === gustSet.z) return;   // 1440 did not refresh the wind this frame
      const flutter = 0.12 * Math.sin(t * 2.7) + 0.08 * Math.sin(t * 4.3 + 1.1);
      const boost = 1 + (0.9 * squall + flutter) * k;
      const swing = 0.4 * squall * Math.sin(t * 0.11 + 0.5) * k;
      const x = wU.value.x, z = wU.value.y, c = Math.cos(swing), s = Math.sin(swing);
      let nx = (x * c - z * s) * boost, nz = (x * s + z * c) * boost;
      const L = Math.hypot(nx, nz); if (L > 10) { nx *= 10 / L; nz *= 10 / L; }
      wU.value.set(nx, nz); gustSet.x = wU.value.x; gustSet.z = wU.value.y;
      try { const r1 = R1(); if (r1 && r1.u && r1.u.uWind && r1.u.uWind !== wU) r1.u.uWind.value.set(nx, nz); } catch (_) {}
      windV.x = nx; windV.z = nz;
    }

    // ---------- 9. lightning: flicker, cloud glow, sun-light flash ----------
    let flashDone = false, flashCloud = 0, flashLight = 0, sheetT = 8 + Math.random() * 10;
    const PULSES = [[0, 1], [0.075, 0.45], [0.16, 0.85], [0.3, 0.35], [0.46, 0.6]];
    let pulseI = 99, lastSeq = 0;
    const flashDir = new THREE.Vector3(0, 1, 0), FLASH_COL = new THREE.Color(0xdfe8ff);
    // ---------- 9a. GLX-ATMO1505 procedural 3D forked lightning bolt (zero per-frame allocations) ----------
    const BOLT_MAX = TIER === 'low' ? 42 : TIER === 'mid' ? 68 : 96;
    let boltMesh = null, boltPosA = null, boltOthA = null, boltSideA = null, boltAge = 99, boltAlpha = 0, boltGlow = 0;
    const boltU = { uAlpha: {value: 0} };
    const boltDirV = new THREE.Vector3(0, 0.5, 0.86);
    const ATMO_SKY_TOP = new THREE.Color(0x1b2435), ATMO_SKY_HOR = new THREE.Color(0x5b6e84), ATMO_FOG_COL = new THREE.Color(0x445365);
    function buildBolt3D() {
      if (boltMesh || !ATMO || !ON.bolt) return;
      const geo = new THREE.BufferGeometry();
      boltPosA = new THREE.BufferAttribute(new Float32Array(BOLT_MAX * 4 * 3), 3); boltPosA.setUsage(THREE.DynamicDrawUsage);
      boltOthA = new THREE.BufferAttribute(new Float32Array(BOLT_MAX * 4 * 3), 3); boltOthA.setUsage(THREE.DynamicDrawUsage);
      boltSideA = new THREE.BufferAttribute(new Float32Array(BOLT_MAX * 4 * 3), 3); boltSideA.setUsage(THREE.DynamicDrawUsage);
      const idx = new Uint16Array(BOLT_MAX * 6);
      for (let i = 0; i < BOLT_MAX; i++) {
        const v = i * 4, o = i * 6;
        idx[o] = v; idx[o + 1] = v + 1; idx[o + 2] = v + 2;
        idx[o + 3] = v + 2; idx[o + 4] = v + 1; idx[o + 5] = v + 3;
      }
      geo.setAttribute('position', boltPosA);
      geo.setAttribute('aOther', boltOthA);
      geo.setAttribute('aSide', boltSideA);
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.setDrawRange(0, 0);
      const mat = new THREE.ShaderMaterial({
        uniforms: boltU,
        transparent: true, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader:
          'attribute vec3 aOther; attribute vec3 aSide; varying float vX; varying float vInt;\n' +
          'void main(){\n' +
          '  vec3 dir = aOther;\n' +
          '  vec3 vd = normalize(cameraPosition - position);\n' +
          '  vec3 side = cross(vd, dir); float sd = length(side);\n' +
          '  side = sd > 1e-4 ? (side / sd) : vec3(1.0, 0.0, 0.0);\n' +
          '  vec3 wp = position + side * (aSide.x * aSide.y);\n' +
          '  vX = aSide.x; vInt = aSide.z;\n' +
          '  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);\n' +
          '}',
        fragmentShader:
          'uniform float uAlpha; varying float vX; varying float vInt;\n' +
          'void main(){\n' +
          '  float r = abs(vX);\n' +
          '  float core = exp(-r * r * 26.0);\n' +
          '  float mid = exp(-r * r * 6.0);\n' +
          '  float halo = exp(-r * r * 2.0);\n' +
          '  vec3 c = vec3(0.96, 0.99, 1.0) * core * 1.55 + vec3(0.46, 0.70, 1.0) * mid * 0.95 + vec3(0.34, 0.24, 0.72) * halo * 0.55;\n' +
          '  float a = (core + mid * 0.65 + halo * 0.35) * vInt * uAlpha;\n' +
          '  if (a < 0.008) discard;\n' +
          '  gl_FragColor = vec4(c * vInt * uAlpha, clamp(a, 0.0, 1.0));\n' +
          '}'
      });
      boltMesh = new THREE.Mesh(geo, mat);
      boltMesh.frustumCulled = false; boltMesh.renderOrder = 8.2; boltMesh.visible = false; boltMesh.name = 'atmo1505-bolt3d';
      boltMesh.userData.__dcK = 0; boltMesh.userData.__dcR = 1e9;
      scene.add(boltMesh);
      U.bolt3D = 1;
    }
    function writeBoltSeg(sIdx, x0, y0, z0, x1, y1, z1, w0, w1, inten) {
      if (sIdx >= BOLT_MAX) return sIdx;
      const P3 = boltPosA.array, O3 = boltOthA.array, S3 = boltSideA.array;
      const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, dl = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / dl, uy = dy / dl, uz = dz / dl;
      const base = sIdx * 12;
      // v0: start left (-1), v1: start right (+1), v2: end left (-1), v3: end right (+1) -> clean untwisted quad
      P3[base] = x0; P3[base + 1] = y0; P3[base + 2] = z0; O3[base] = ux; O3[base + 1] = uy; O3[base + 2] = uz; S3[base] = -1; S3[base + 1] = w0; S3[base + 2] = inten;
      P3[base + 3] = x0; P3[base + 4] = y0; P3[base + 5] = z0; O3[base + 3] = ux; O3[base + 4] = uy; O3[base + 5] = uz; S3[base + 3] = 1; S3[base + 4] = w0; S3[base + 5] = inten;
      P3[base + 6] = x1; P3[base + 7] = y1; P3[base + 8] = z1; O3[base + 6] = ux; O3[base + 7] = uy; O3[base + 8] = uz; S3[base + 6] = -1; S3[base + 7] = w1; S3[base + 8] = inten;
      P3[base + 9] = x1; P3[base + 10] = y1; P3[base + 11] = z1; O3[base + 9] = ux; O3[base + 10] = uy; O3[base + 11] = uz; S3[base + 9] = 1; S3[base + 10] = w1; S3[base + 11] = inten;
      return sIdx + 1;
    }
    function spawnBolt3D(bi) {
      if (!ATMO || !ON.bolt) return;
      if (!boltMesh) buildBolt3D();
      if (!boltMesh) return;
      let bx = bi.x, bz = bi.z;
      try {
        camera.getWorldDirection(fwd);
        const hl = Math.hypot(fwd.x, fwd.z) || 1;
        const fx = fwd.x / hl, fz = fwd.z / hl;
        const rx = bx - P.x, rz = bz - P.z, hd = Math.hypot(rx, rz) || 1;
        const dotF = (rx * fx + rz * fz) / hd;
        if (dotF < 0.45 || hd < 38 || hd > 125) {
          const ang = (bi.kind === 'test' ? -0.04 : (Math.random() - 0.5) * 0.72);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const dx = fx * ca - fz * sa, dz = fx * sa + fz * ca;
          const nd = 64 + Math.random() * 26;
          bx = P.x + dx * nd; bz = P.z + dz * nd;
          bi.x = bx; bi.z = bz;
        }
      } catch (_) {}
      const dxC = bx - P.x, dzC = bz - P.z, hdC = Math.hypot(dxC, dzC) || 1;
      const px = -dzC / hdC, pz = dxC / hdC;
      const topY = P.y + 52 + Math.random() * 10;
      const botY = P.y - 4 + Math.random() * 8;
      const mainN = TIER === 'low' ? 14 : 18;
      let sIdx = 0;
      let cx = bx + (Math.random() - 0.5) * 6, cy = topY, cz = bz + (Math.random() - 0.5) * 6;
      const forks = [];
      for (let i = 1; i <= mainN && sIdx < BOLT_MAX; i++) {
        const t = i / mainN;
        const jit = (1 - Math.abs(t - 0.45)) * 7.5;
        const lat = (Math.random() - 0.5) * jit;
        const dep = (Math.random() - 0.5) * jit * 0.45;
        const nx = bx + px * lat + (dxC / hdC) * dep + (Math.random() - 0.5) * 1.4;
        const ny = topY + (botY - topY) * t;
        const nz = bz + pz * lat + (dzC / hdC) * dep + (Math.random() - 0.5) * 1.4;
        const w0 = 1.65 * (1 - (i - 1) / mainN * 0.52);
        const w1 = 1.65 * (1 - t * 0.52);
        sIdx = writeBoltSeg(sIdx, cx, cy, cz, nx, ny, nz, w0, w1, 1.0);
        if (i >= 3 && i <= mainN - 4 && (i === 4 || i === 7 || i === 10 || i === 13 || Math.random() < 0.28) && forks.length < (TIER === 'low' ? 3 : 5)) {
          forks.push({x: nx, y: ny, z: nz, dir: (forks.length % 2 === 0 ? 1 : -1) * (0.75 + Math.random() * 0.65), segs: 5 + ((Math.random() * 4) | 0), w: w1 * 0.72, inten: 0.72});
        }
        cx = nx; cy = ny; cz = nz;
      }
      for (let f = 0; f < forks.length && sIdx < BOLT_MAX; f++) {
        const fk = forks[f];
        let fx0 = fk.x, fy0 = fk.y, fz0 = fk.z;
        for (let j = 1; j <= fk.segs && sIdx < BOLT_MAX; j++) {
          const ft = j / fk.segs;
          const stepLat = fk.dir * (2.6 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.4;
          const fx1 = fx0 + px * stepLat + (Math.random() - 0.5) * 1.6;
          const fy1 = fy0 - (2.8 + Math.random() * 2.4);
          const fz1 = fz0 + pz * stepLat + (Math.random() - 0.5) * 1.6;
          const w0 = fk.w * (1 - (j - 1) / fk.segs * 0.72);
          const w1 = fk.w * (1 - ft * 0.78);
          sIdx = writeBoltSeg(sIdx, fx0, fy0, fz0, fx1, fy1, fz1, w0, w1, fk.inten * (1 - ft * 0.35));
          if (j === 2 && TIER !== 'low' && sIdx + 3 < BOLT_MAX) {
            let tx = fx1, ty = fy1, tz = fz1;
            const tDir = -fk.dir * 0.85;
            for (let k = 1; k <= 3 && sIdx < BOLT_MAX; k++) {
              const tx1 = tx + px * tDir * (1.8 + Math.random() * 1.6);
              const ty1 = ty - (2.1 + Math.random() * 1.5);
              const tz1 = tz + pz * tDir * (1.8 + Math.random() * 1.6);
              sIdx = writeBoltSeg(sIdx, tx, ty, tz, tx1, ty1, tz1, w1 * 0.65, w1 * 0.25, 0.48 * (1 - k * 0.2));
              tx = tx1; ty = ty1; tz = tz1;
            }
          }
          fx0 = fx1; fy0 = fy1; fz0 = fz1;
        }
      }
      boltPosA.needsUpdate = true; boltOthA.needsUpdate = true; boltSideA.needsUpdate = true;
      boltMesh.geometry.setDrawRange(0, sIdx * 6);
      boltAge = 0; boltAlpha = 1.0; boltGlow = 1.0;
      boltDirV.set(bx - P.x, 38, bz - P.z).normalize();
      cUni.uBoltDir.value.copy(boltDirV);
      cUni.uBoltGlow.value = 1.0;
      boltU.uAlpha.value = 1.0;
      boltMesh.visible = true;
      U.boltSegs = sIdx;
    }
    function stepBolt(dt, tNow, k) {
      if (!ON.bolt) return;
      if (boltInfo && boltInfo.seq !== lastSeq) {
        lastSeq = boltInfo.seq; pulseI = 0;
        if (ATMO && boltInfo.kind !== 'sheet') spawnBolt3D(boltInfo);
        else if (ATMO && boltInfo.kind === 'sheet') {
          boltDirV.set(boltInfo.x - P.x, 36, boltInfo.z - P.z).normalize();
          cUni.uBoltDir.value.copy(boltDirV);
          boltGlow = Math.max(boltGlow, 0.65);
        }
      }
      if (ATMO && boltMesh) {
        if (boltAge < 0.44) {
          boltAge += dt;
          let env = 0;
          if (boltAge < 0.09) env = 1.0;
          else if (boltAge < 0.14) env = 0.38;
          else if (boltAge < 0.24) env = 0.94;
          else env = Math.max(0, 1.0 - (boltAge - 0.24) / 0.20) * 0.85;
          boltAlpha = env;
          boltU.uAlpha.value = boltAlpha;
          boltMesh.visible = boltAlpha > 0.01;
          boltGlow = Math.max(boltGlow * Math.exp(-5.5 * dt), env * 0.95);
        } else {
          boltAlpha = 0;
          if (boltMesh.visible) boltMesh.visible = false;
          boltGlow *= Math.exp(-6.5 * dt);
          if (boltGlow < 0.004) boltGlow = 0;
        }
        cUni.uBoltGlow.value = boltGlow;
      }
      if (boltInfo && pulseI < PULSES.length) {
        const el = tNow - boltInfo.t0, sheet = boltInfo.kind === 'sheet';
        while (pulseI < PULSES.length && el >= PULSES[pulseI][0]) {
          const a = PULSES[pulseI][1] * (sheet ? 0.55 : 1) * (0.8 + Math.random() * 0.4);
          flashCloud = Math.max(flashCloud, a);
          if (!sheet) { flashLight = Math.max(flashLight, a); try { if (typeof flashA === 'number') flashA = Math.max(flashA, a * 0.9); } catch (_) {} }
          else { try { if (typeof flashA === 'number') flashA = Math.max(flashA, a * 0.12); } catch (_) {} }
          pulseI++;
        }
        flashDir.set(boltInfo.x - P.x, 70, boltInfo.z - P.z).normalize();
        if (pulseI >= PULSES.length) pulseI = 99;
      }
      flashCloud *= Math.exp(-9 * dt); flashLight *= Math.exp(-10 * dt);
      if (flashCloud < 0.003) flashCloud = 0; if (flashLight < 0.003) flashLight = 0;
      cUni.uFlash.value = flashCloud; cUni.uFlashDir.value.copy(flashDir);
      // distant sheet lightning between strikes in a thunderstorm
      if (wType() === 'thunder' && k > 0.3 && !isSnow()) {
        if ((sheetT -= dt) <= 0) {
          sheetT = 7 + Math.random() * 14;
          const a = Math.random() * 6.283, d = 220 + Math.random() * 180;
          boltInfo = {x: P.x + Math.cos(a) * 400, y: P.y, z: P.z + Math.sin(a) * 400, d, t0: tNow, kind: 'sheet', seq: ++boltSeq}; U.sheet++;
          fireLightning(d, 0.15 + Math.random() * 0.25);
        }
      }
    }
    // last moment before the frame is drawn (after the 1490 storm pass): flash the sun light from the bolt's side, copy fog for our shaders
    try {
      const ob = scene.onBeforeRender;
      scene.onBeforeRender = function (r, s, c) {
        try { if (ob) ob.apply(this, arguments); } catch (_) {}
        try {
          if (ATMO && precipK > 0.02 && !inDim() && !isSnow()) {
            const ak = Math.min(1, precipK * 0.82);
            try {
              if (typeof skyUniforms !== 'undefined' && skyUniforms) {
                if (skyUniforms.top && skyUniforms.top.value) skyUniforms.top.value.lerp(ATMO_SKY_TOP, ak * 0.58);
                if (skyUniforms.hor && skyUniforms.hor.value) skyUniforms.hor.value.lerp(ATMO_SKY_HOR, ak * 0.45);
              }
              if (scene.fog && scene.fog.color && flashLight < 0.15) {
                scene.fog.color.lerp(ATMO_FOG_COL, ak * 0.36);
                if (scene.background && scene.background.isColor) scene.background.copy(scene.fog.color);
              }
            } catch (_) {}
          }
          if (scene.fog) { uni.uFogCol.value.copy(scene.fog.color); uni.uFogNear.value = scene.fog.near; uni.uFogFar.value = scene.fog.far; }
          if (flashLight > 0.01 && !flashDone && typeof sunL !== 'undefined' && sunL) {
            flashDone = true;
            const cave = clamp01(typeof caveL === 'number' ? caveL : caveDeep());
            sunL.color.lerp(FLASH_COL, Math.min(1, flashLight));
            sunL.intensity += flashLight * (ULTRA ? 2.45 : 1.7) * (1 - cave);
            sunL.position.set(P.x + flashDir.x * 50, P.y + Math.max(20, flashDir.y * 50), P.z + flashDir.z * 50);
            if (typeof hemi !== 'undefined' && hemi) hemi.intensity += flashLight * (ULTRA ? 0.58 : 0.35) * (1 - cave);
          }
        } catch (e) { ERR(e); }
      };
      U.obr = 1;
    } catch (e) { ERR(e); }

    // ---------- per frame: wrap updateWeather last ----------
    let precipK = 0, rainK = 0, afterK = 0, cloudOff1 = new THREE.Vector2(), cloudOff2 = new THREE.Vector2(0.37, 0.11);
    const uw = (typeof updateWeather === 'function') ? updateWeather : null;
    if (!uw) { U.err = U.err || 'no updateWeather'; }
    else updateWeather = function (dt) {
      const r = uw.apply(this, arguments);
      try {
        const fdt = Math.min(dt || 0.016, 0.1), tNow = now();
        uni.uTime.value = tNow % 10000; flashDone = false; halfF++;
        const t = wType(), snow = isSnow(), dim = inDim(), dk = caveDeep();
        const precip = !!PREC[t] && !dim && dk < 0.6;
        const r0 = R0();
        const raining = precip && !snow && !!(r0 ? r0.on || r0.drops > 0 : true);
        const pTarget = precip ? PREC[t] * (1 - clamp01(dk)) : 0;
        precipK += (pTarget - precipK) * Math.min(1, fdt / 6);
        if (Math.abs(pTarget - precipK) < 0.002) precipK = pTarget;
        const rTarget = raining ? PREC[t] : 0;
        rainK += (rTarget - rainK) * Math.min(1, fdt * 0.6);
        if (rainK < 0.003) rainK = 0;
        const wU = readWind();
        stepGust(tNow, rainK, wU);
        uni.uWind.value.set(windV.x, windV.z);
        U.on = raining; U.k = Math.round(precipK * 1000) / 1000;
        const wet = typeof WIN.__rainWet === 'number' ? WIN.__rainWet : 0;
        const anyVis = precipK > 0.02 || wet > 0.05 || bowState;
        if (anyVis && !texReady) ensureTex();
        if (texReady) {
          // clouds (rain and snow), moving with the wind
          if (ON.cloud) {
            if (!cloudMesh) buildClouds();
            const ck = Math.min(1, precipK * 1.15);
            uni.uK.value = ck;
            cloudOff1.x += windV.x * fdt * 0.0016; cloudOff1.y += windV.z * fdt * 0.0016;
            cloudOff2.x += windV.x * fdt * 0.0007; cloudOff2.y += windV.z * fdt * 0.0007;
            cUni.uOff1.value.copy(cloudOff1); cUni.uOff2.value.copy(cloudOff2);
            cUni.uCov.value = 0.62 - 0.3 * ck;
            sunDirV(sunV); cUni.uSunOff.value.set(sunV.x * 0.012, sunV.z * 0.012);
            if (cloudMesh) cloudMesh.visible = ck > 0.01;
            U.cloud = Math.round(ck * 100) / 100;
          }
          if (ON.sheet) { if (!sheetMesh && rainK > 0.02) buildSheets(); stepSheets(fdt, rainK * (wType() === 'light' ? 0.6 : 1)); }
          const skDet = WIN.__skRainDetail === true;   // Skulpter's rain-detail patch draws its own rings/drips: skip ours while it is on
          if (ON.ring && !skDet) { if (!ringMesh && (rainK > 0.02)) buildRings(); stepRings(fdt, rainK, tNow); }
          if (skDet && ringMesh && ringMesh.visible) ringMesh.visible = false;
          if (FIX && poolOn()) { if (!poolMesh && (rainK > 0.02 || wet > 0.1)) buildPools(); stepPools(fdt, rainK, wet); }
          if (poolBOn()) { if (!poolB && (rainK > 0.02 || wet > 0.1)) buildPoolB(); if (poolB) { pbT -= fdt; if (pbT <= 0) { pbT = 0.5; stepPoolB(rainK, wet); } } }
          // mist: in rain, while the ground is still wet afterwards, and a little at dawn
          if (ON.mist) {
            const day = typeof daylight === 'number' ? daylight : 1;
            const dawn = (day > 0.15 && day < 0.75) ? 0.35 : 0;
            afterK += ((raining ? 1 : 0) - afterK) * Math.min(1, fdt / 20);
            const mk = Math.min(1, Math.max(precipK * (ULTRA ? 1.0 : 0.9), wet * 0.75, dawn * (0.3 + 0.7 * wet), afterK * 0.6)) * (1 - clamp01(dk)) * (dim ? 0 : 1) * (WS.type === "sandstorm" ? 0 : 1);
            if (!mistMesh && mk > 0.02) buildMist();
            mistDt += fdt;
            if (!HALF || (halfF & 1) === 0) { stepMist(Math.min(mistDt, 0.2), mk); mistDt = 0; }
            mistLvl = mk;
          }
          if (ON.drip && !skDet) {
            const dkK = raining ? rainK : (!snow && !dim ? Math.max(0, wet - 0.25) * 0.8 : 0);
            if (!dripMesh && dkK > 0.03) buildDrips();
            dripDt += fdt;
            if (!HALF || (halfF & 1) === 1) { stepDrips(Math.min(dripDt, 0.2), dkK, tNow); dripDt = 0; }
          }
          if (skDet && dripMesh && dripMesh.visible) dripMesh.visible = false;
          try { rUni.uSky.value.copy(uni.uFogCol.value).multiplyScalar(1.7).addScalar(0.1); } catch (_) {}
        }
        if (ULTRA) {
          const skDetU = WIN.__skRainDetail === true;
          if (!crownMesh && rainK > 0.02 && ON.ring && !skDetU) buildCrowns();
          if (crownMesh) crownMesh.visible = !skDetU && !snow && !dim && (rainK > 0.02 || (tNow - lastCrownT) < 0.5);
          patchWetUltra();
          stepLens(fdt, snow ? 0 : rainK, dim, dk);
        }
        fixDome(fdt);
        fixFine(fdt);
        try { fixSkyBlob(fdt); } catch (e) { ERR(e); }
        fixDrops(fdt);
        ovStep(fdt);
        stepBolt(fdt, tNow, precipK);
        stepDry(fdt, raining);
        stepBow(fdt, raining, rainK);
        updateState(fdt, precipK, snow);
        U.vis = (poolMesh && poolMesh.visible ? 64 : 0) + (cloudMesh && cloudMesh.visible ? 1 : 0) + (sheetMesh && sheetMesh.visible ? 2 : 0) + (ringMesh && ringMesh.visible ? 4 : 0) + (mistMesh && mistMesh.visible ? 8 : 0) + (dripMesh && dripMesh.visible ? 16 : 0) + (bowMesh && bowMesh.visible ? 32 : 0);
      } catch (e) { ERR(e); }
      return r;
    };

    U.info = () => ({
      on: U.on, k: U.k, fine: U.fine ? (U.fine.on + '' + U.fine.drops + U.fine.close + U.fine.far + U.fine.sheets) : '', tier: U.tier, cloud: U.cloud, sheets: U.sheets, rings: U.rings, mist: U.mist, drips: U.drips,
      bolts: U.bolts, sheet: U.sheet, rainbow: U.rainbow, dry: U.dry, vis: U.vis, hooks: U.hooks, err: U.err, off: U.off || 0,
      wind: [Math.round(windV.x * 10) / 10, Math.round(windV.z * 10) / 10], squall: Math.round(squall * 100) / 100,
      fix: U.fix, ultra1504: U.ultra1504, atmo1505: U.atmo1505, bolt3D: U.bolt3D || 0, boltSegs: U.boltSegs || 0, boltActive: boltAlpha > 0.01 ? 1 : 0, wetUltra: U.wetUltra || 0, crowns: U.crowns || 0, lensDraws: U.lensDraws || 0, lensK: Math.round(lensK * 100) / 100, dome: U.dome || 0, ov: U.ov ? {on: U.ov.on, moved: U.ov.moved.join(','), draws: U.ov.draws, main: U.ov.mainN} : null, drops1501: U.drops1501, state: WS
    });
  } catch (e) { ERR(e); }
})(window);
