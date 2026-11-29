/* ===================== GLX-CLANMAT1461 (v1.2.160-clanmat): colour, shading and materials for the Clansman castle.
   Stone: a dedicated dark weathered cobble (and a damp, moss-stained variant) used only on this castle, with
   stronger mortar and per-block tone, so sunset light, the warm grade and mist no longer flatten the walls to pale grey.
   Banners: a red-and-green tartan cloth (the old build used hell brick + roof tiles, which read orange under the warm grade).
   Heather: grass plus tall-grass tufts (the existing sprig plant, forced to purple heather near the castle) and, off the Fast
   graphics tier, cheap crossed-quad clumps with deeper purple blooms and green-brown stems.
   Off: window.__noClanMat = 1 (or ?noClanMat=1). Parts: __noClanMatStone, __noClanMatTartan, __noClanMatHeather.
   Fast graphics gets only the new block textures and plant placement — no new per-pixel shader. Does not touch the 3D grass. ===================== */
(function clanMat1461(WIN) {
  const U = WIN.__clanMat1461 = {err: null, on: 0, stone: 0, tartan: 0, heather: 0, ids: {}, hooks: 0, sprays: 0};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && (e.stack || e.message) || e).slice(0, 280); };
  try { if (/[?&]noClanMat=1/.test(location.search)) WIN.__noClanMat = 1; } catch (_) {}
  const want = () => !WIN.__noClanMat;
  if (!want()) { U.on = 0; return; }
  U.on = 1;
  const FAST = () => { try { if (typeof PERF !== 'undefined' && PERF) return true; const g = (typeof GFX !== 'undefined' ? String(GFX) : '').toLowerCase(); return g === 'fast'; } catch (_) { return false; } };
  const h3 = (x, y, z) => { let k = Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(z | 0, 83492791) ^ 0x1461; k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  const rng = (s) => { let a = (s || 1461) >>> 0; return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; }; };

  /* ---------- painters (colours pre-shifted so the C215 warm sun grade still reads true) ---------- */
  function paintTartan() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    /* slightly blue-red / blue-green so (1.1, 1.0, 0.84) + a saturation lift still looks crimson and forest green */
    const CR = '#5c101c', RD = '#3e0c14', GN = '#163a2c', GL = '#1e4a38', DK = '#121216', NV = '#182030', YL = '#5a4e18';
    g.fillStyle = CR; g.fillRect(0, 0, S, S);
    const bands = (horiz) => {
      const draw = (pos, w, col) => { g.fillStyle = col; if (horiz) g.fillRect(0, pos, S, w); else g.fillRect(pos, 0, w, S); };
      /* green sett */
      for (const p of [20, 84]) { draw(p, 14, GN); draw(p + 3, 8, GL); }
      /* black lines */
      for (const p of [18, 34, 50, 66, 82, 98, 114, 2]) draw(p, 2, DK);
      /* thin navy and gold overcheck */
      for (const p of [42, 106]) draw(p, 2, NV);
      for (const p of [58, 122]) draw(p, 1, YL);
    };
    bands(true); g.globalCompositeOperation = 'multiply'; bands(false); g.globalCompositeOperation = 'source-over';
    /* weave / fibre */
    const R = rng(61);
    for (let i = 0; i < 900; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.07)'; g.fillRect(R() * S, R() * S, 1 + R() * 2, 1); }
    /* a little darker red in the field so the two directions of the sett stay readable */
    g.globalCompositeOperation = 'source-over';
    return c;
  }
  function paintCobble(moss) {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    const R = rng(moss ? 415 : 414);
    g.fillStyle = moss ? '#121610' : '#101014'; g.fillRect(0, 0, S, S);
    /* irregular cobbles with a dark mortar gap and a shaded rim */
    for (let i = 0; i < 85; i++) {
      const x = R() * S, y = R() * S, rw = 14 + R() * 28, rh = 11 + R() * 22, rot = R() * 6.28;
      const cool = R() < 0.45, v = 28 + R() * 42, w = cool ? 0 : 8;
      const col = moss && R() < 0.22
        ? [v * 0.45 | 0, (v * 0.7 + 18) | 0, v * 0.4 | 0]
        : [(v + w) | 0, (v + (cool ? 2 : 0)) | 0, (v + (cool ? 8 : -4)) | 0];
      g.save(); g.translate(x, y); g.rotate(rot);
      g.fillStyle = 'rgb(' + col[0] + ',' + col[1] + ',' + col[2] + ')';
      g.beginPath(); g.ellipse(0, 0, rw, rh, 0, 0, 7); g.fill();
      /* crevice / mortar rim */
      g.strokeStyle = moss ? 'rgba(10,14,10,.85)' : 'rgba(6,6,8,.88)'; g.lineWidth = 3 + R() * 2; g.stroke();
      /* soft highlight on the upper left, as if the sun sits there */
      const lg = g.createRadialGradient(-rw * 0.35, -rh * 0.4, 1, 0, 0, rw);
      lg.addColorStop(0, 'rgba(255,255,255,' + (0.07 + R() * 0.07) + ')'); lg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = lg; g.beginPath(); g.ellipse(0, 0, rw, rh, 0, 0, 7); g.fill();
      g.restore();
    }
    /* wrap a copy of the edges so RepeatWrapping does not seam */
    const wrap = g.getImageData(0, 0, S, S);
    /* grain and, when mossy, lichen in the darker joints */
    const d = wrap.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (R() - 0.5) * 10;
      d[i] = Math.max(0, Math.min(255, d[i] + n)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n * 0.8));
    }
    if (moss) {
      for (let k = 0; k < 500; k++) {
        const x = (R() * S) | 0, y = (R() * S) | 0, o = (y * S + x) * 4;
        if (d[o] + d[o + 1] + d[o + 2] < 80) { d[o] = 28 + R() * 22 | 0; d[o + 1] = 48 + R() * 36 | 0; d[o + 2] = 22 + R() * 16 | 0; }
      }
    }
    g.putImageData(wrap, 0, 0);
    return c;
  }
  function paintHeatherCard() {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    const R = rng(1461);
    for (let i = 0; i < 28; i++) {
      const x = 8 + R() * 112, top = 10 + R() * 50, bend = (R() - 0.5) * 10;
      g.strokeStyle = R() < 0.5 ? '#3a3420' : '#2a3a1c'; g.lineWidth = 1.4 + R();
      g.beginPath(); g.moveTo(x, S); g.quadraticCurveTo(x, S - (S - top) * 0.45, x + bend, top); g.stroke();
      /* leaves along the lower stem */
      for (let k = 0; k < 6; k++) {
        const t = 0.15 + k * 0.1, px = x + bend * t * t, py = S - (S - top) * t;
        g.strokeStyle = '#2e4a24'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (R() - 0.5) * 8, py - 3); g.stroke();
      }
      /* deeper purple / magenta blooms (cooled so sunset does not push them pink) */
      for (let k = 0; k < 11; k++) {
        const t = 0.35 + k * 0.055, px = x + bend * t * t + (R() - 0.5) * 6, py = S - (S - top) * t;
        g.fillStyle = ['#6a2a78', '#7a3470', '#542060', '#8a3c80'][(R() * 4) | 0];
        g.beginPath(); g.arc(px, py, 1.5 + R() * 1.5, 0, 7); g.fill();
      }
    }
    return c;
  }

  /* ---------- register castle-only blocks (ids 413-415, after the 401-412 cave set) ---------- */
  function installKey(id, key, name, canvas, opt) {
    opt = opt || {};
    try {
      if (typeof T !== 'undefined' && T[opt.tname] && T[opt.tname] !== id) return T[opt.tname];
      if (typeof NAMES !== 'undefined' && NAMES[id] && !String(NAMES[id]).toLowerCase().includes(String(name).toLowerCase().split(' ')[0])) { ERR('id', 'conflict ' + id); return 0; }
      try { if (typeof TEX !== 'undefined') TEX[key] = canvas.toDataURL('image/png'); } catch (_) {}
      try {
        const t = new THREE.Texture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
        try { const ref = typeof texCache !== 'undefined' && texCache && (texCache.stone || texCache.cobblestone); if (ref && ref.encoding !== undefined) t.encoding = ref.encoding; } catch (_) {}
        if (typeof texCache !== 'undefined') texCache[key] = t;
        if (typeof texImg !== 'undefined') texImg[key] = canvas;
      } catch (e) { ERR('tex ' + key, e); }
      if (typeof FACES !== 'undefined') FACES[id] = key;
      if (typeof NAMES !== 'undefined') NAMES[id] = name;
      if (typeof ICON_KEY !== 'undefined') ICON_KEY[id] = key;
      try { HARD[id] = opt.hard != null ? opt.hard : 2; MC_HARD[id] = HARD[id]; } catch (_) {}
      try { if (opt.req) { REQ[id] = 1; NEEDS_PICK.add(id); } } catch (_) {}
      try { PLACEABLE.add(id); } catch (_) {}
      try { if (!ORDER.includes(id)) ORDER.push(id); } catch (_) {}
      try { if (typeof CREATIVE_ALL !== 'undefined' && !CREATIVE_ALL.includes(id)) CREATIVE_ALL.push(id); } catch (_) {}
      try { BLOCK_MATS[id] = typeof mat === 'function' ? mat(key) : new THREE.MeshLambertMaterial({map: texCache[key]}); } catch (e) { ERR('mat ' + key, e); }
      if (typeof T !== 'undefined') T[opt.tname] = id;
      U.ids[opt.tname] = id;
      return id;
    } catch (e) { ERR('install ' + key, e); return 0; }
  }
  try {
    if (!WIN.__noClanMatTartan) { if (installKey(413, 'clan_tartan', 'Clan tartan', paintTartan(), {hard: 0.8, tname: 'CLANTARTAN'})) U.tartan = 1; }
    if (!WIN.__noClanMatStone) {
      if (installKey(414, 'clan_cobble', 'Highland cobble', paintCobble(false), {hard: 2.2, req: 1, tname: 'CLANCOBBLE'})) U.stone++;
      if (installKey(415, 'clan_cobble_damp', 'Mossy highland cobble', paintCobble(true), {hard: 2.2, req: 1, tname: 'CLANCOBBLEDAMP'})) U.stone++;
    }
  } catch (e) { ERR('boot', e); }

  /* Fast: stop here (textures + the placement changes in SKCASTLE are enough; no extra shader, no extra mesh). */
  const PHONE = () => { try { return !!(typeof navigator !== 'undefined' && ((navigator.deviceMemory && navigator.deviceMemory <= 2) || /Android|Mobile/i.test(navigator.userAgent || ''))); } catch (_) { return false; } };

  /* ---------- heather sprigs: force the existing undergrowth plant (c149 variant 4) near the clan castle ---------- */
  function nearClan(x, z) {
    try {
      const P = (WIN.__skc && __skc.plot) || U.plot; if (!P) return false;
      return x >= P.x0 && x <= P.x1 && z >= P.z0 && z <= P.z1;
    } catch (_) { return false; }
  }
  function hookHeatherPlant() {
    if (WIN.__noClanMatHeather) return;
    try {
      const C = WIN.__c149; if (!C || typeof C.variantAt !== 'function') return;
      if (C.variantAt.__clanMat) return;
      const prev = C.variantAt;
      C.variantAt = function (x, z) { try { if (nearClan(x, z)) return 4; } catch (_) {} return prev.apply(this, arguments); };
      C.variantAt.__clanMat = 1; U.hooks++;
    } catch (e) { ERR('c149', e); }
  }
  hookHeatherPlant();
  try { let n = 0; const iv = setInterval(() => { hookHeatherPlant(); if ((WIN.__c149 && WIN.__c149.variantAt && WIN.__c149.variantAt.__clanMat) || ++n > 40) clearInterval(iv); }, 400); } catch (_) {}

  /* ---------- Fancy and above: crossed-quad heather clumps around the castle only ---------- */
  if (!WIN.__noClanMatHeather && !FAST()) {
    try {
      const CFG = PHONE() ? {R: 16, MAX: 420} : {R: 28, MAX: 900};
      const FU = {uT: {value: 0}, uCam: {value: new THREE.Vector3()}};
      const tex = new THREE.Texture(paintHeatherCard()); tex.needsUpdate = true;
      tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
      const mat0 = new THREE.MeshBasicMaterial({map: tex, alphaTest: 0.5, side: THREE.DoubleSide, transparent: false, depthWrite: true});
      mat0.onBeforeCompile = function (sh) {
        sh.uniforms.uT = FU.uT; sh.uniforms.uCam = FU.uCam;
        sh.vertexShader = 'uniform float uT; uniform vec3 uCam; varying float vH61;\n' + sh.vertexShader.replace('#include <project_vertex>', [
          'vec4 wp61 = vec4(transformed, 1.0); vec3 o61 = vec3(0.0);',
          '#ifdef USE_INSTANCING', 'wp61 = instanceMatrix * wp61; o61 = instanceMatrix[3].xyz;', '#endif',
          'float fd61 = 1.0 - smoothstep(14.0, 20.0, distance(o61.xz, uCam.xz));',
          'wp61.xyz = o61 + (wp61.xyz - o61) * max(fd61, 0.08);',
          'float w61 = uv.y * uv.y * 0.08;',
          'float ph61 = uT * 1.2 + dot(o61.xz, vec2(0.19, 0.15));',
          'wp61.xz += vec2(0.7, 0.55) * (sin(ph61) * 0.6 + 0.3) * w61;',
          'vH61 = 0.6 + 0.4 * uv.y;',
          'vec4 mvPosition = modelViewMatrix * wp61;',
          'gl_Position = projectionMatrix * mvPosition;'
        ].join('\n'));
        sh.fragmentShader = 'varying float vH61;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.rgb *= vH61;');
      };
      mat0.customProgramCacheKey = () => 'clanmat1461h';
      /* three crossed cards */
      const P = [], UV = [];
      for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3, c = Math.cos(a) * 0.5, s = Math.sin(a) * 0.5;
        P.push(-c, 0, -s, c, 0, s, c, 0.85, s, -c, 0, -s, c, 0.85, s, -c, 0.85, -s); UV.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(P.length).fill(0).map((_, i) => i % 3 === 1 ? 1 : 0), 3));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      const mesh = new THREE.InstancedMesh(geo, mat0, CFG.MAX);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.count = 0; mesh.frustumCulled = false;
      mesh.castShadow = false; mesh.receiveShadow = false;
      mesh.onBeforeRender = (r, sc, cam) => { FU.uT.value = performance.now() / 1000; try { FU.uCam.value.setFromMatrixPosition(cam.matrixWorld); } catch (_) {} };
      U.mesh = mesh;
      const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), V = new THREE.Vector3(), SC = new THREE.Vector3();
      function scan() {
        try {
          if (typeof started === 'undefined' || !started || (typeof DIM !== 'undefined' && DIM.cur) || typeof world === 'undefined' || !world || typeof P === 'undefined') { mesh.visible = false; return; }
          const nofol = typeof SET !== 'undefined' && SET && SET.noFoliage;
          const ck = typeof caveK === 'number' ? caveK : 0;
          if (nofol || ck > 0.85) { mesh.visible = false; return; }
          if (mesh.parent !== scene) try { scene.add(mesh); } catch (_) {}
          mesh.visible = true;
          const plot = (WIN.__skc && __skc.plot) || U.plot;
          const px = Math.floor(P.x), pz = Math.floor(P.z), py = Math.floor(P.y);
          const TG = (typeof T !== 'undefined' && T.TALLGRASS) || 15, GR = (typeof T !== 'undefined' && T.GRASS) || 1;
          const CC = (typeof T !== 'undefined' && T.CLANCOBBLE) || 0, CD = (typeof T !== 'undefined' && T.CLANCOBBLEDAMP) || 0;
          let n = 0;
          const R = CFG.R;
          for (let dx = -R; dx <= R && n < CFG.MAX; dx++) for (let dz = -R; dz <= R && n < CFG.MAX; dz++) {
            if (dx * dx + dz * dz > R * R) continue;
            const x = px + dx, z = pz + dz;
            if (plot && (x < plot.x0 - 2 || x > plot.x1 + 2 || z < plot.z0 - 2 || z > plot.z1 + 2)) continue;
            if (!plot && !nearClan(x, z)) continue;
            if (x < 2 || z < 2 || x >= W - 2 || z >= D - 2) continue;
            let y = -1, b = 0;
            const y1 = Math.min(H - 3, py + 12), y0 = Math.max(1, py - 16);
            for (let yy = y1; yy >= y0; yy--) { const v = world[(x * H + yy) * D + z]; if (v) { b = v; y = yy; break; } }
            if (y < 0) continue;
            const plant = b === TG; const ground = plant ? world[(x * H + (y - 1)) * D + z] : b;
            const onHill = ground === GR || ground === CC || ground === CD || (typeof T !== 'undefined' && (ground === T.DIRT || ground === T.HEATHER));
            if (!onHill) continue;
            if (!plant && world[(x * H + (y + 1)) * D + z]) continue;
            /* denser than a random moor: most grass treads near the castle get a clump */
            const k = plant ? 0.95 : (h3(x, 7, z) < 0.38 ? 0.85 : 0);
            if (!k || h3(x, 9, z) > k) continue;
            const sx = 0.75 + 0.5 * h3(x, 3, z), sy = 0.7 + 0.55 * h3(z, 5, x);
            E.set(0, h3(x, 4, z) * 6.283, 0, 'YXZ'); Q.setFromEuler(E);
            V.set(x + 0.5 + (h3(x, 1, z) - 0.5) * 0.3, (plant ? y : y + 1), z + 0.5 + (h3(x, 2, z) - 0.5) * 0.3);
            SC.set(sx, sy, sx); M4.compose(V, Q, SC); M4.toArray(mesh.instanceMatrix.array, n * 16); n++;
          }
          mesh.count = n; mesh.instanceMatrix.needsUpdate = true; U.sprays = n;
        } catch (e) { ERR('scan', e); }
      }
      let lnx = 1e9, lnz = 1e9, lt = 0, ly = 1e9;
      const tick = () => {
        try {
          if (!want() || WIN.__noClanMatHeather) { if (mesh) mesh.visible = false; return; }
          if (typeof started === 'undefined' || !started) return;
          const now = performance.now(), cx = Math.floor(P.x), cz = Math.floor(P.z);
          if (Math.abs(cx - lnx) + Math.abs(cz - lnz) >= 2 || Math.abs(P.y - ly) > 4 || now - lt > 4000) { lnx = cx; lnz = cz; ly = P.y; lt = now; scan(); }
        } catch (e) { ERR('tick', e); }
      };
      setInterval(tick, 250);
      U.scan = scan; U.cfg = CFG;
    } catch (e) { ERR('fol', e); }
  }

  /* record the castle plot when SKCASTLE builds it (also written from designClan) */
  U.setPlot = function (p) { U.plot = p; try { if (WIN.__skc) WIN.__skc.plot = p; } catch (_) {} };
})(typeof window !== 'undefined' ? window : this);
