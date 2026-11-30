/* ===================== GLX-GTA1524 (v1.2.200): GlenTheftAuto, a second game on the Glencraft engine =====================
   Game-select screen, then an original GlenTheftAuto menu, then a smooth (non-voxel) free-roam
   city built from the Clydebank OSM bake already in world/clydebank.bin.gz
   (© OpenStreetMap contributors, ODbL; elevation: AWS Terrain Tiles). 4 m cells,
   bbox 55.894..55.9355 N, -4.4575..-4.3826 E: Clydebank, Dalmuir, Duntocher, Erskine
   and neighbouring places. Not Glasgow city centre (that is east of this bake).
   One car, Glencraft player on foot, no missions. Off: window.__noGTA1524 = 1.
   Stats / helpers: window.__gta1524. */
(function (W) {
  if (W.__noGTA1524) return;
  if (W.__gta1524 && W.__gta1524._installed) return;
  const CELL = 4;
  const LOAD = [
    'assets/gta/load-01.jpg',
    'assets/gta/load-02.jpg',
    'assets/gta/load-03.jpg',
    'assets/gta/load-04.jpg'
  ];
  const G = {
    _installed: 1, on: 1, active: 0, choice: null, ready: 0, inCar: 0,
    source: 'world/clydebank.bin.gz', places: [], spawn: null, err: null,
    car: { x: 0, y: 0, z: 0, yaw: 0, speed: 0, steer: 0 }, lockCam: null,
    nBuild: 0, nRoad: 0, nTree: 0
  };
  W.__gta1524 = G;

  const qs = new URLSearchParams((W.location && W.location.search) || '');
  const autoGta = qs.get('gta') === '1' || qs.get('gta') === 'true';

  function $(id) { return document.getElementById(id); }
  function readyTHREE() { return typeof THREE !== 'undefined' && typeof scene !== 'undefined' && scene; }

  const style = document.createElement('style');
  style.id = 'gta1524-css';
  style.textContent = [
    '#scr-pick,#scr-gta,#scr-gta-load{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;z-index:5;overflow:auto}',
    '#scr-pick.on,#scr-gta.on,#scr-gta-load.on{display:flex}',
    '#scr-pick{background:radial-gradient(120% 90% at 50% 30%,#1a2838 0%,#07090d 72%);padding:24px 16px}',
    '#scr-gta{background:radial-gradient(90% 80% at 50% 20%,#2a3a4a 0%,#0a0c10 70%);padding:20px 16px}',
    '#scr-gta-load{background:#05060a;padding:0}',
    '.gtaPickRow{display:flex;gap:28px;flex-wrap:wrap;justify-content:center;align-items:stretch;width:min(980px,96vw)}',
    '.gtaCard{appearance:none;border:1px solid rgba(255,220,160,.28);background:rgba(8,12,18,.72);color:#f4efe6;border-radius:18px;padding:18px 18px 22px;width:min(420px,90vw);cursor:pointer;text-align:center;font:inherit;display:flex;flex-direction:column;align-items:center;gap:10px;box-shadow:0 18px 40px rgba(0,0,0,.45)}',
    '.gtaCard:hover,.gtaCard:focus{border-color:#e8c56a;transform:translateY(-2px)}',
    '.gtaCard img{width:100%;height:auto;border-radius:10px;display:block}',
    '.gtaCard b{font-size:clamp(22px,3vw,32px);letter-spacing:.08em;text-transform:uppercase}',
    '.gtaCard small{opacity:.8;font-size:14px;letter-spacing:.04em}',
    '.gtaTitle{font:900 clamp(20px,2.4vw,28px)/1.2 system-ui,sans-serif;color:#f3ead0;letter-spacing:.18em;text-transform:uppercase;margin:0 0 22px}',
    '#scr-gta .gtaLogo{width:min(720px,92vw);height:auto;margin:0 0 28px;filter:drop-shadow(0 10px 18px rgba(0,0,0,.55))}',
    '.gtaMenuCol{display:flex;flex-direction:column;gap:12px;width:min(420px,86vw)}',
    '.gtaBtn{appearance:none;border:1px solid rgba(255,220,160,.35);background:linear-gradient(180deg,#3a2a14,#1a1208);color:#f6e6c0;font:800 20px/1.2 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;padding:16px 18px;border-radius:10px;cursor:pointer}',
    '.gtaBtn:hover,.gtaBtn:focus{border-color:#f0d078;color:#fff6d8}',
    '.gtaBtn.back{background:transparent;border-color:rgba(255,255,255,.2);color:#d8d0c4;font-weight:600;letter-spacing:.08em}',
    '.gtaAttr{margin-top:22px;color:#9aa3ad;font:12px/1.4 system-ui,sans-serif;opacity:.85;text-align:center}',
    '#gtaLoadImg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#05060a}',
    '#gtaLoadBarWrap{position:absolute;left:8%;right:8%;bottom:11%;height:8px;background:rgba(0,0,0,.55);border:1px solid rgba(255,220,160,.35);border-radius:6px;overflow:hidden}',
    '#gtaLoadBar{display:block;height:100%;width:8%;background:linear-gradient(90deg,#c9a44a,#f3e0a0)}',
    '#gtaLoadTip{position:absolute;left:8%;bottom:14.5%;color:#f3ead0;font:700 14px/1.3 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;text-shadow:0 2px 8px #000}',
    '#gtaHud{display:none;position:fixed;left:12px;bottom:12px;z-index:40;color:#f3ead0;font:600 13px/1.35 system-ui,sans-serif;text-shadow:0 2px 6px #000;pointer-events:none}',
    'body.gta1524 #gtaHud{display:block}',
    'body.gta1524 #hotbar,body.gta1524 #hpRow,body.gta1524 #hearts,body.gta1524 #foodBar,body.gta1524 #xpBar,body.gta1524 #debug{visibility:hidden !important}'
  ].join('\n');
  (document.head || document.documentElement).appendChild(style);

  function injectUI() {
    const menu = $('menu');
    if (!menu || $('scr-pick')) return;
    const pick = document.createElement('div');
    pick.id = 'scr-pick'; pick.className = 'scr'; pick.setAttribute('data-testid', 'game-select-screen');
    pick.innerHTML = '<div class="gtaTitle">Choose a game</div>' +
      '<div class="gtaPickRow">' +
      '<button type="button" class="gtaCard" id="gtaPickGlen" data-testid="pick-glencraft">' +
      '<img alt="Glencraft" src="assets/ui/logo-glencraft-blocky-gold.webp">' +
      '<b>Glencraft</b><small>Scottish survival</small></button>' +
      '<button type="button" class="gtaCard" id="gtaPickGta" data-testid="pick-glentheftauto">' +
      '<img alt="GlenTheftAuto" src="assets/gta/logo-badge.jpg">' +
      '<b>GlenTheftAuto</b><small>Clydebank free roam</small></button>' +
      '</div>' +
      '<div class="gtaAttr">Clydebank map data © OpenStreetMap contributors (ODbL)</div>';
    const gta = document.createElement('div');
    gta.id = 'scr-gta'; gta.className = 'scr'; gta.setAttribute('data-testid', 'gta-menu-screen');
    gta.innerHTML = '<img class="gtaLogo" alt="GlenTheftAuto" src="assets/gta/logo-wide.jpg">' +
      '<div class="gtaMenuCol">' +
      '<button type="button" class="gtaBtn" id="gtaStart" data-testid="gta-start">Free Roam</button>' +
      '<button type="button" class="gtaBtn back" id="gtaBack" data-testid="gta-back">Back to games</button>' +
      '</div>' +
      '<div class="gtaAttr">An original city on the Glencraft engine. No missions — just the streets of Clydebank.</div>';
    const load = document.createElement('div');
    load.id = 'scr-gta-load'; load.className = 'scr'; load.setAttribute('data-testid', 'gta-loading-screen');
    load.innerHTML = '<img id="gtaLoadImg" alt="" src="assets/gta/load-01.jpg">' +
      '<div id="gtaLoadTip">Loading Clydebank</div>' +
      '<div id="gtaLoadBarWrap"><i id="gtaLoadBar"></i></div>';
    menu.appendChild(pick); menu.appendChild(gta); menu.appendChild(load);
    const hud = document.createElement('div');
    hud.id = 'gtaHud';
    hud.innerHTML = '<div id="gtaHudPlace">Clydebank</div><div id="gtaHudHint">WASD move · F enter / exit car · mouse look</div>';
    document.body.appendChild(hud);
    $('gtaPickGlen').addEventListener('click', () => { G.choice = 'glen'; if (typeof showScreen === 'function') showScreen('title'); });
    $('gtaPickGta').addEventListener('click', () => { G.choice = 'gta'; if (typeof showScreen === 'function') showScreen('gta'); });
    $('gtaBack').addEventListener('click', () => { G.choice = null; if (typeof showScreen === 'function') showScreen('pick'); });
    $('gtaStart').addEventListener('click', () => { startCity(); });
  }

  function hookShowScreen() {
    if (typeof showScreen !== 'function' || showScreen.__gta1524) return false;
    const orig = showScreen;
    const wrapped = function (name) {
      if (!W.__noGTA1524 && name === 'title' && !G.choice) {
        if (autoGta) { G.choice = 'gta'; startCity(); return; }
        name = 'pick';
      }
      return orig.call(this, name);
    };
    wrapped.__gta1524 = 1;
    W.showScreen = wrapped;
    try { showScreen = wrapped; } catch (_) {}
    return true;
  }

  let loadTimer = 0, loadI = 0;
  function setLoad(p, tip) {
    const bar = $('gtaLoadBar'), t = $('gtaLoadTip'), img = $('gtaLoadImg');
    if (bar) bar.style.width = Math.max(4, Math.min(100, p | 0)) + '%';
    if (t && tip) t.textContent = tip;
    if (img && !loadTimer) {
      loadTimer = setInterval(() => {
        loadI = (loadI + 1) % LOAD.length;
        img.src = LOAD[loadI];
      }, 1800);
    }
  }
  function stopLoad() { if (loadTimer) { clearInterval(loadTimer); loadTimer = 0; } }

  function elevM(h) {
    const y = (h | 0) - 42;
    if (y <= 35) return Math.max(0, y * 4);
    return 140 + (y - 35) * 8;
  }
  function bhM(bh) { return Math.max(3, (bh | 0) * 3); }

  function colOf(s) {
    switch (s & 127) {
      case 1: return [0x3d, 0x6b, 0x32];
      case 2: case 3: return [0x2a, 0x2a, 0x2c];
      case 4: case 20: return [0x8a, 0x86, 0x80];
      case 5: case 6: return [0x2a, 0x5a, 0x7a];
      case 7: return [0x2d, 0x4a, 0x28];
      case 8: case 23: return [0x4a, 0x7a, 0x38];
      case 9: case 17: return [0xc2, 0xb2, 0x80];
      case 10: return [0x5a, 0x6a, 0x52];
      case 11: case 16: case 22: return [0x5c, 0x5c, 0x58];
      case 12: return [0x3a, 0x33, 0x2c];
      case 13: return [0x4a, 0x6a, 0x3a];
      case 14: case 24: return [0x6e, 0x6a, 0x32];
      case 15: case 25: return [0x5a, 0x6a, 0x3a];
      case 18: return [0x6a, 0x5a, 0x42];
      case 21: return [0x5a, 0x62, 0x48];
      case 26: return [0x5a, 0x4a, 0x32];
      default: return [0x4a, 0x6a, 0x3a];
    }
  }
  function isRoad(s) { s = s & 127; return s === 2 || s === 3 || s === 11; }
  function isPath(s) { s = s & 127; return s === 4 || s === 20; }
  function isWater(s) { s = s & 127; return s === 5 || s === 6; }
  function isRail(s) { return (s & 127) === 12; }
  function wallCol(ty) {
    switch (ty & 15) {
      case 1: return 0xd4c4a8;
      case 2: return 0xc4b8a0;
      case 3: return 0x9aa0a4;
      case 4: return 0x8a6a58;
      case 5: return 0x8a8c86;
      case 6: return 0xc2b08a;
      case 7: return 0x9a9a92;
      case 8: return 0x7a5a3a;
      case 9: return 0xe0d4c0;
      case 10: return 0x7a6a58;
      default: return 0xc8bca8;
    }
  }
  function roofCol(ty) {
    const pitched = ty & 16;
    const t = ty & 15;
    if (t === 4 || t === 5 || t === 3 || t === 7) return 0x5a5c60;
    return pitched ? 0x3a3a44 : 0x6a3a32;
  }

  function addMesh(geo, mat, group) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = false; m.receiveShadow = false;
    group.add(m);
    return m;
  }

  // Greedy rectangles of equal key on an N x N grid. fn(x0,z0,w,d) in cells.
  function greedy(N, same, visit, emit) {
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      const i = z * N + x;
      if (visit[i] || !same(x, z, x, z)) continue;
      let w = 1;
      while (x + w < N && !visit[z * N + x + w] && same(x, z, x + w, z)) w++;
      let d = 1, ok = true;
      while (z + d < N && ok) {
        for (let k = 0; k < w; k++) {
          const j = (z + d) * N + x + k;
          if (visit[j] || !same(x, z, x + k, z + d)) { ok = false; break; }
        }
        if (ok) d++;
      }
      for (let zz = 0; zz < d; zz++) for (let xx = 0; xx < w; xx++) visit[(z + zz) * N + x + xx] = 1;
      emit(x, z, w, d);
    }
  }

  function buildGeomBoxes(boxes) {
    // boxes: {x,y,z,w,h,d} in metres, y = bottom
    const pos = [], nor = [], idx = [];
    let b = 0;
    function quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz) {
      const i = pos.length / 3;
      pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz);
      for (let k = 0; k < 4; k++) nor.push(nx, ny, nz);
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    for (let i = 0; i < boxes.length; i++) {
      const o = boxes[i], x0 = o.x, y0 = o.y, z0 = o.z, x1 = o.x + o.w, y1 = o.y + o.h, z1 = o.z + o.d;
      quad(x0, y1, z0, x1, y1, z0, x1, y1, z1, x0, y1, z1, 0, 1, 0);
      quad(x0, y0, z1, x1, y0, z1, x1, y0, z0, x0, y0, z0, 0, -1, 0);
      quad(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, 0, 0, -1);
      quad(x0, y0, z1, x0, y1, z1, x1, y1, z1, x1, y0, z1, 0, 0, 1);
      quad(x0, y0, z1, x0, y0, z0, x0, y1, z0, x0, y1, z1, -1, 0, 0);
      quad(x1, y0, z0, x1, y0, z1, x1, y1, z1, x1, y1, z0, 1, 0, 0);
      b++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }

  function buildGrid(N, step, hAt, colorAt, yLift) {
    const NX = Math.floor((N - 1) / step) + 1, NZ = NX;
    const pos = new Float32Array(NX * NZ * 3);
    const col = new Float32Array(NX * NZ * 3);
    const nor = new Float32Array(NX * NZ * 3);
    let p = 0, c = 0;
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      const x = Math.min(N - 1, ix * step), z = Math.min(N - 1, iz * step);
      const y = hAt(x, z) + (yLift || 0);
      pos[p++] = x * CELL; pos[p++] = y; pos[p++] = z * CELL;
      const rgb = colorAt(x, z);
      col[c++] = rgb[0] / 255; col[c++] = rgb[1] / 255; col[c++] = rgb[2] / 255;
    }
    for (let iz = 0; iz < NZ; iz++) for (let ix = 0; ix < NX; ix++) {
      const i = iz * NX + ix;
      const i0 = Math.max(0, ix - 1) + iz * NX, i1 = Math.min(NX - 1, ix + 1) + iz * NX;
      const j0 = ix + Math.max(0, iz - 1) * NX, j1 = ix + Math.min(NZ - 1, iz + 1) * NX;
      const dx = pos[i1 * 3] - pos[i0 * 3], dy = pos[i1 * 3 + 1] - pos[i0 * 3 + 1], dz = pos[i1 * 3 + 2] - pos[i0 * 3 + 2];
      const ex = pos[j1 * 3] - pos[j0 * 3], ey = pos[j1 * 3 + 1] - pos[j0 * 3 + 1], ez = pos[j1 * 3 + 2] - pos[j0 * 3 + 2];
      let nx = dy * ez - dz * ey, ny = dz * ex - dx * ez, nz = dx * ey - dy * ex;
      const len = Math.hypot(nx, ny, nz) || 1;
      nor[i * 3] = nx / len; nor[i * 3 + 1] = ny / len; nor[i * 3 + 2] = nz / len;
    }
    const idx = [];
    for (let iz = 0; iz < NZ - 1; iz++) for (let ix = 0; ix < NX - 1; ix++) {
      const a = iz * NX + ix, b = a + 1, c2 = a + NX, d = c2 + 1;
      idx.push(a, c2, b, b, c2, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }

  function makeCar() {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.7, 1.85), new THREE.MeshLambertMaterial({ color: 0x1a3a2a }));
    body.position.y = 0.55;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 1.65), new THREE.MeshLambertMaterial({ color: 0x1c1c22 }));
    cabin.position.set(-0.25, 1.15, 0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), new THREE.MeshLambertMaterial({ color: 0x8ab0c8, transparent: true, opacity: 0.45 }));
    glass.position.set(-0.15, 1.2, 0);
    const bumpF = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.28, 1.85), new THREE.MeshLambertMaterial({ color: 0x111111 }));
    bumpF.position.set(2.15, 0.38, 0);
    const bumpR = bumpF.clone(); bumpR.position.x = -2.15;
    g.add(body, cabin, glass, bumpF, bumpR);
    const wt = new THREE.MeshLambertMaterial({ color: 0x111111 });
    const wg = new THREE.CylinderGeometry(0.32, 0.32, 0.28, 10);
    [[1.35, 0.32, 0.95], [1.35, 0.32, -0.95], [-1.35, 0.32, 0.95], [-1.35, 0.32, -0.95]].forEach(p => {
      const w = new THREE.Mesh(wg, wt); w.rotation.z = Math.PI / 2; w.position.set(p[0], p[1], p[2]); g.add(w);
    });
    g.userData.isCar = 1;
    return g;
  }

  function makeLabel(text) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(8,10,14,0.72)';
    ctx.fillRect(0, 0, 512, 96);
    ctx.strokeStyle = 'rgba(232,197,106,0.85)';
    ctx.lineWidth = 4; ctx.strokeRect(3, 3, 506, 90);
    ctx.fillStyle = '#f3ead0';
    ctx.font = 'bold 42px system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 50, 480);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 5.25), mat);
    return m;
  }

  let group = null, carMesh = null, ground = null, bH = null, bG = null, surf = null, N = 0;
  let _getB, _setB, _solid, _hurt, _updatePlayer, _groundTop;

  function hookPhysics() {
    if (typeof getB !== 'function') return;
    _getB = getB; _setB = setB; _solid = solid;
    try { _groundTop = typeof groundTop === 'function' ? groundTop : null; } catch (_) {}
    const AIR = (typeof T !== 'undefined' && T.AIR) || 0;
    const WAT = (typeof T !== 'undefined' && T.WATER) || 8;
    const STN = (typeof T !== 'undefined' && T.STONE) || 1;
    const gB = function (x, y, z) {
      if (!G.active) return _getB.apply(this, arguments);
      const k = sample(x, y, z);
      return k === 0 ? AIR : k === 8 ? WAT : STN;
    };
    const sB = function (x, y, z, v) {
      if (!G.active) return _setB.apply(this, arguments);
    };
    const sol = function (x, y, z) {
      if (!G.active) return _solid.apply(this, arguments);
      if (y < 0) return true;
      const b = sample(x, y, z);
      return b !== 0 && b !== 8;
    };
    const gT = function (x, z) {
      if (!G.active) return _groundTop ? _groundTop.apply(this, arguments) : 0;
      return heightAt(x, z);
    };
    try { getB = gB; setB = sB; solid = sol; if (_groundTop) groundTop = gT; } catch (_) {}
    W.getB = gB; W.setB = sB; W.solid = sol;
    if (typeof hurt === 'function') {
      _hurt = hurt;
      const h = function () { if (G.active) return; return _hurt.apply(this, arguments); };
      try { hurt = h; } catch (_) {}
    }
    if (typeof updatePlayer === 'function') {
      _updatePlayer = updatePlayer;
      const up = function (dt, mx, mz) {
        if (G.active && G.inCar) { drive(dt); return 0; }
        return _updatePlayer.apply(this, arguments);
      };
      try { updatePlayer = up; } catch (_) {}
    }
  }

  function heightAt(x, z) {
    if (!ground) return 0;
    const ix = Math.max(0, Math.min(N - 1, Math.floor(x / CELL)));
    const iz = Math.max(0, Math.min(N - 1, Math.floor(z / CELL)));
    return ground[iz * N + ix];
  }
  function sample(x, y, z) {
    if (!ground) return 0;
    if (x < 0 || z < 0 || x >= N * CELL || z >= N * CELL) return 1;
    const ix = Math.max(0, Math.min(N - 1, Math.floor(x / CELL)));
    const iz = Math.max(0, Math.min(N - 1, Math.floor(z / CELL)));
    const i = iz * N + ix;
    const Gnd = ground[i] | 0;
    const water = isWater(surf[i]);
    if (y < Gnd) return 1;
    const bh = bH[i];
    if (bh && y < Gnd + bh) return 1;
    if (water && y < Gnd + 1) return 8;
    return 0;
  }

  function nearestRoad(ix, iz) {
    let best = null, bd = 1e9;
    const r = 40;
    for (let z = Math.max(0, iz - r); z <= Math.min(N - 1, iz + r); z++)
      for (let x = Math.max(0, ix - r); x <= Math.min(N - 1, ix + r); x++) {
        if (!isRoad(surf[z * N + x]) || bH[z * N + x]) continue;
        const d = (x - ix) * (x - ix) + (z - iz) * (z - iz);
        if (d < bd) { bd = d; best = [x, z]; }
      }
    return best || [ix, iz];
  }

  function findPlace(name) {
    const n = (name || '').toLowerCase();
    let p = G.places.find(q => q[0].toLowerCase() === n);
    if (!p) p = G.places.find(q => q[0].toLowerCase().indexOf(n) >= 0);
    return p || null;
  }

  function gotoPlace(name, opts) {
    const p = findPlace(name);
    if (!p) return null;
    const road = nearestRoad(p[1], p[2]);
    const x = road[0] * CELL + CELL * 0.5, z = road[1] * CELL + CELL * 0.5, y = heightAt(x, z);
    placePlayer(x, y, z, opts && opts.yaw);
    if (opts && opts.car !== false) placeCar(x + 6, y, z + 2, opts && opts.yaw);
    setPlaceHud(p[0]);
    return { name: p[0], x, y, z };
  }

  function placePlayer(x, y, z, yaw) {
    try {
      P.x = x; P.y = y + 0.02; P.z = z; P.vy = 0; P.onGround = true;
      if (yaw != null) P.yaw = yaw;
    } catch (_) {}
  }
  function placeCar(x, y, z, yaw) {
    G.car.x = x; G.car.y = y; G.car.z = z; G.car.yaw = yaw || 0; G.car.speed = 0; G.car.steer = 0;
    if (carMesh) { carMesh.position.set(x, y, z); carMesh.rotation.y = G.car.yaw; }
  }

  function setPlaceHud(name) {
    const el = $('gtaHudPlace');
    if (el) el.textContent = name || nearestPlaceName();
  }
  function nearestPlaceName() {
    if (!G.places.length || typeof P === 'undefined') return 'Clydebank';
    let best = G.places[0], bd = 1e15;
    for (let i = 0; i < G.places.length; i++) {
      const p = G.places[i], dx = p[1] * CELL - P.x, dz = p[2] * CELL - P.z, d = dx * dx + dz * dz;
      if (d < bd) { bd = d; best = p; }
    }
    return best[0];
  }

  function drive(dt) {
    const keysObj = (typeof keys !== 'undefined') ? keys : {};
    let th = 0, st = 0;
    if (keysObj.KeyW || keysObj.ArrowUp) th += 1;
    if (keysObj.KeyS || keysObj.ArrowDown) th -= 1;
    if (keysObj.KeyA || keysObj.ArrowLeft) st += 1;
    if (keysObj.KeyD || keysObj.ArrowRight) st -= 1;
    const c = G.car;
    const acc = (th > 0 ? 18 : th < 0 ? 12 : 0);
    c.speed += (th > 0 ? acc : th < 0 ? -acc : 0) * dt;
    if (!th) c.speed *= Math.pow(0.08, dt);
    c.speed = Math.max(-12, Math.min(28, c.speed));
    const turn = st * Math.max(0.4, 1 - Math.abs(c.speed) / 40) * 1.6 * Math.sign(c.speed || th);
    c.yaw += turn * dt;
    const nx = c.x + Math.sin(c.yaw) * c.speed * dt;
    const nz = c.z + Math.cos(c.yaw) * c.speed * dt;
    const gnd = heightAt(nx, nz);
    const hit = sample(nx, gnd + 0.8, nz) === 1 && bH[Math.max(0, Math.min(N - 1, Math.floor(nz / CELL))) * N + Math.max(0, Math.min(N - 1, Math.floor(nx / CELL)))];
    if (!hit && nx > 8 && nz > 8 && nx < N * CELL - 8 && nz < N * CELL - 8) { c.x = nx; c.z = nz; }
    else c.speed *= 0.3;
    c.y = heightAt(c.x, c.z);
    if (carMesh) { carMesh.position.set(c.x, c.y, c.z); carMesh.rotation.y = c.yaw; }
    try {
      P.x = c.x; P.y = c.y + 0.9; P.z = c.z; P.yaw = c.yaw; P.vy = 0; P.onGround = true;
    } catch (_) {}
    chaseCam();
  }

  function chaseCam() {
    if (typeof camera === 'undefined' || !camera) return;
    const c = G.car;
    const back = 7.5, up = 3.2;
    const cx = c.x - Math.sin(c.yaw) * back;
    const cz = c.z - Math.cos(c.yaw) * back;
    camera.position.set(cx, c.y + up, cz);
    camera.lookAt(c.x + Math.sin(c.yaw) * 6, c.y + 1.2, c.z + Math.cos(c.yaw) * 6);
    camera.updateMatrixWorld(true);
  }

  function toggleCar() {
    if (!G.active) return;
    if (G.inCar) {
      G.inCar = 0;
      placePlayer(G.car.x + Math.cos(G.car.yaw) * 2.4, G.car.y, G.car.z - Math.sin(G.car.yaw) * 2.4, G.car.yaw);
      try { if (typeof worldModel !== 'undefined' && worldModel) worldModel.visible = true; } catch (_) {}
      setHint('WASD move · F enter car · mouse look');
    } else {
      const d = Math.hypot((P.x - G.car.x), (P.z - G.car.z));
      if (d < 5) {
        G.inCar = 1;
        try { if (typeof worldModel !== 'undefined' && worldModel) worldModel.visible = false; } catch (_) {}
        setHint('WASD drive · F exit car');
      }
    }
  }
  function setHint(s) { const el = $('gtaHudHint'); if (el) el.textContent = s; }

  function hookKeys() {
    document.addEventListener('keydown', (e) => {
      if (!G.active) return;
      if (e.code === 'KeyF' || e.code === 'KeyE') {
        if (e.code === 'KeyF' || (e.code === 'KeyE' && !e.repeat)) {
          if (e.code === 'KeyF') toggleCar();
        }
        if (e.code === 'KeyE') { e.stopImmediatePropagation(); e.preventDefault(); }
      }
    }, true);
  }

  function hookCamera() {
    if (typeof scene === 'undefined' || !scene || scene.__gta1524cam) return;
    const ob = scene.onBeforeRender;
    scene.onBeforeRender = function () {
      if (ob) { try { ob.apply(this, arguments); } catch (_) {} }
      if (G.active && arguments[2] === camera) {
        try {
          if (G.lockCam) {
            const L = G.lockCam;
            camera.position.set(L.x, L.y, L.z);
            camera.lookAt(L.lx, L.ly, L.lz);
            camera.updateMatrixWorld(true);
            hideViewmodel();
          } else if (G.inCar) chaseCam();
        } catch (_) {}
      }
    };
    scene.__gta1524cam = 1;
  }

  function hideVoxels() {
    try { if (typeof blockGroup !== 'undefined' && blockGroup) blockGroup.visible = false; } catch (_) {}
  }

  function buildCity(C) {
    N = C.N;
    const L = C.L, Lh = L.h, Ls = L.s, Lbh = L.bh, Lbt = L.bt, Lwl = L.wl;
    ground = new Uint16Array(N * N);
    bH = new Uint8Array(N * N);
    bG = new Uint16Array(N * N);
    surf = Ls;
    for (let i = 0; i < N * N; i++) {
      const g = Math.max(1, Math.round(elevM(Lh[i])));
      ground[i] = g;
      if (Lbh[i]) bH[i] = Math.max(1, Math.round(bhM(Lbh[i])));
    }
    G.places = (C.places || []).slice();
    const T3 = THREE;
    group = new T3.Group();
    group.name = 'GlenTheftAutoCity';

    const terr = buildGrid(N, 2, (x, z) => ground[z * N + x], (x, z) => colOf(Ls[z * N + x]), 0);
    addMesh(terr, new T3.MeshLambertMaterial({ vertexColors: true }), group);

    // roads / paths / rail as slightly raised quads (greedy)
    function surfaceBoxes(pred, yOff) {
      const boxes = [];
      const vis = new Uint8Array(N * N);
      greedy(N, (x0, z0, x, z) => {
        const i = z * N + x, j = z0 * N + x0;
        return pred(Ls[i]) && !bH[i] && ground[i] === ground[j];
      }, vis, (x, z, w, d) => {
        boxes.push({ x: x * CELL, y: ground[z * N + x] + yOff, z: z * CELL, w: w * CELL, h: 0.08, d: d * CELL });
      });
      return boxes;
    }
    const roadBoxes = surfaceBoxes(isRoad, 0.06);
    const pathBoxes = surfaceBoxes(isPath, 0.05);
    const railBoxes = surfaceBoxes(isRail, 0.05);
    G.nRoad = roadBoxes.length;
    if (roadBoxes.length) addMesh(buildGeomBoxes(roadBoxes), new T3.MeshLambertMaterial({ color: 0x2c2c30 }), group);
    if (pathBoxes.length) addMesh(buildGeomBoxes(pathBoxes), new T3.MeshLambertMaterial({ color: 0x8a8680 }), group);
    if (railBoxes.length) addMesh(buildGeomBoxes(railBoxes), new T3.MeshLambertMaterial({ color: 0x3a332c }), group);

    // water
    const waterBoxes = [];
    const wvis = new Uint8Array(N * N);
    greedy(N, (x0, z0, x, z) => isWater(Ls[z * N + x]) && isWater(Ls[z0 * N + x0]), wvis, (x, z, w, d) => {
      const i = z * N + x;
      const wl = Lwl ? Math.max(ground[i] - 1, Math.round(elevM(Lwl[i]))) : ground[i] - 0.4;
      waterBoxes.push({ x: x * CELL, y: wl - 0.6, z: z * CELL, w: w * CELL, h: 0.8, d: d * CELL });
    });
    if (waterBoxes.length) {
      addMesh(buildGeomBoxes(waterBoxes), new T3.MeshPhongMaterial({ color: 0x2a6a88, transparent: true, opacity: 0.82, shininess: 40 }), group);
    }

    // buildings: greedy per (type, height, ground)
    const byKey = new Map();
    const visB = new Uint8Array(N * N);
    greedy(N, (x0, z0, x, z) => {
      const i = z * N + x, j = z0 * N + x0;
      return bH[i] && bH[i] === bH[j] && ground[i] === ground[j] && (Lbt[i] & 15) === (Lbt[j] & 15);
    }, visB, (x, z, w, d) => {
      const i = z * N + x, ty = Lbt[i] | 0, key = (ty & 15) + ',' + (bH[i] > 12 ? 1 : 0);
      let arr = byKey.get(key); if (!arr) { arr = { ty, boxes: [], roofs: [] }; byKey.set(key, arr); }
      const y0 = ground[i], h = bH[i];
      arr.boxes.push({ x: x * CELL, y: y0, z: z * CELL, w: w * CELL, h: h, d: d * CELL });
      arr.roofs.push({ x: x * CELL, y: y0 + h, z: z * CELL, w: w * CELL, h: (Lbt[i] & 16) ? 1.6 : 0.35, d: d * CELL });
      G.nBuild++;
    });
    byKey.forEach(pack => {
      if (pack.boxes.length) addMesh(buildGeomBoxes(pack.boxes), new T3.MeshLambertMaterial({ color: wallCol(pack.ty) }), group);
      if (pack.roofs.length) addMesh(buildGeomBoxes(pack.roofs), new T3.MeshLambertMaterial({ color: roofCol(pack.ty) }), group);
    });

    // trees (simple)
    const trees = C.trees || [];
    const tMat = new T3.MeshLambertMaterial({ color: 0x2d5a28 });
    const trMat = new T3.MeshLambertMaterial({ color: 0x5a3a1c });
    const tGeo = new T3.ConeGeometry(2.2, 6.5, 6);
    const trGeo = new T3.CylinderGeometry(0.28, 0.38, 2.2, 5);
    let tc = 0;
    for (let i = 0; i + 1 < trees.length && tc < 1800; i += 2) {
      const x = trees[i], z = trees[i + 1];
      if (x < 0 || z < 0 || x >= N || z >= N) continue;
      if (bH[z * N + x] || isRoad(Ls[z * N + x]) || isWater(Ls[z * N + x])) continue;
      const y = ground[z * N + x];
      const trunk = new T3.Mesh(trGeo, trMat); trunk.position.set(x * CELL + 2, y + 1.1, z * CELL + 2);
      const cone = new T3.Mesh(tGeo, tMat); cone.position.set(x * CELL + 2, y + 5.2, z * CELL + 2);
      group.add(trunk, cone); tc++;
    }
    G.nTree = tc;

    // place labels for recognisable spots (skip repeats of the same street name except first)
    const seen = new Set();
    const want = /Shopping Centre|Great Western Road|River Clyde|Forth and Clyde Canal|Dalmuir Park|Duntocher|Clydebank$|Dalmuir$|Antonine Wall|Roman Road|Kilbowie|Faifley|Erskine|Drumry|Mountblow/;
    (C.places || []).forEach(p => {
      const name = p[0];
      if (!want.test(name)) return;
      if (name === 'Great Western Road' && seen.has(name) && seen.size) {
        if (seen.get && false) {}
      }
      const key = name === 'Great Western Road' || name === 'Forth and Clyde Canal' || name === 'Antonine Wall' ? name + '@' + p[1] + ',' + p[2] : name;
      if (seen.has(name) && name !== 'Great Western Road' && name !== 'Forth and Clyde Canal' && name !== 'Antonine Wall') return;
      if (name === 'Great Western Road' && seen.has('gwr') && Math.abs((seen.gwrX || 0) - p[1]) < 80) return;
      seen.add(name);
      if (name === 'Great Western Road') { seen.gwrX = p[1]; seen.add('gwr'); }
      const lab = makeLabel(name);
      const y = heightAt(p[1] * CELL, p[2] * CELL) + 16;
      lab.position.set(p[1] * CELL, y, p[2] * CELL);
      lab.userData.bill = 1;
      group.add(lab);
    });

    carMesh = makeCar();
    group.add(carMesh);
    const hemi = new T3.HemisphereLight(0xc8d8f0, 0x3a4a30, 0.7);
    const sun = new T3.DirectionalLight(0xfff0d0, 0.85);
    sun.position.set(80, 160, 40);
    group.add(hemi, sun);
    scene.add(group);
  }

  function faceLabels() {
    if (!group || typeof camera === 'undefined') return;
    group.traverse(o => {
      if (o.userData && o.userData.bill) o.lookAt(camera.position);
    });
  }

  async function startCity() {
    try {
      if (G.active) { enterPlay(); return; }
      G.choice = 'gta';
      if (typeof showScreen === 'function') showScreen('gta-load');
      setLoad(8, 'Loading Clydebank');
      await new Promise(r => setTimeout(r, 40));
      if (typeof cityLoad !== 'function') throw new Error('cityLoad missing');
      const C = await cityLoad();
      setLoad(35, 'Raising the streets');
      await new Promise(r => setTimeout(r, 20));
      if (!readyTHREE()) throw new Error('THREE not ready');
      hookPhysics();
      hookCamera();
      hideVoxels();
      setLoad(55, 'Placing buildings');
      await new Promise(r => setTimeout(r, 20));
      buildCity(C);
      setLoad(85, 'Parking the car');
      const shop = findPlace('Clyde Shopping Centre') || findPlace('Clydebank') || G.places[2];
      const road = nearestRoad(shop[1], shop[2]);
      const x = road[0] * CELL + 2, z = road[1] * CELL + 2, y = heightAt(x, z);
      let yaw = 0;
      if (isRoad(surf[road[1] * N + Math.min(N - 1, road[0] + 1)])) yaw = Math.PI / 2;
      G.spawn = { x, y, z, yaw, place: shop[0] };
      placeCar(x, y, z, yaw);
      placePlayer(x + 3.5, y, z + 1.2, yaw);
      G.active = 1; G.ready = 1;
      enterPlay();
      setLoad(100, 'Ready');
      setTimeout(stopLoad, 400);
    } catch (e) {
      G.err = String(e && e.message || e);
      console.warn('GlenTheftAuto failed', e);
      const tip = $('gtaLoadTip');
      if (tip) tip.textContent = 'Could not load the city';
    }
  }

  function enterPlay() {
    try { started = true; paused = false; dead = false; menuOpen = false; } catch (_) {}
    try { if (typeof showScreen === 'function') showScreen('none'); } catch (_) {}
    try { document.body.classList.remove('inmenu'); document.body.classList.add('gta1524'); } catch (_) {}
    try { if (typeof food !== 'undefined') food = 20; } catch (_) {}
    try { if (typeof weather !== 'undefined' && weather) weather.type = 'clear'; } catch (_) {}
    hideVoxels();
    setPlaceHud(G.spawn && G.spawn.place || 'Clydebank');
    setHint('WASD move · F enter / exit car · mouse look');
    try { if (!document.pointerLockElement && typeof canvas !== 'undefined' && canvas && !((typeof touchMode !== 'undefined') && touchMode)) canvas.requestPointerLock(); } catch (_) {}
    hookFrameLabels();
  }

  let labelHooked = 0;
  function hookFrameLabels() {
    if (labelHooked || typeof renderer === 'undefined' || !renderer || !renderer.render) return;
    const pr = renderer.render;
    if (pr.__gta1524) { labelHooked = 1; return; }
    const w = function () {
      if (G.active) {
        try { faceLabels(); } catch (_) {}
        try { if (typeof food !== 'undefined') food = 20; } catch (_) {}
        try { setPlaceHud(); } catch (_) {}
      }
      return pr.apply(this, arguments);
    };
    w.__gta1524 = 1;
    try { Object.keys(pr).forEach(k => { if (!(k in w)) try { w[k] = pr[k]; } catch (_) {} }); } catch (_) {}
    renderer.render = w;
    labelHooked = 1;
  }

  function hideViewmodel() {
    try { heldId = -1; selId = 0; } catch (_) {}
    try { if (typeof worldModel !== 'undefined' && worldModel) worldModel.visible = false; } catch (_) {}
    try {
      if (typeof camera !== 'undefined' && camera && camera.children) {
        for (let i = 0; i < camera.children.length; i++) camera.children[i].visible = false;
      }
    } catch (_) {}
    try {
      scene.traverse(o => {
        if (o.userData && (o.userData.fpArm1259 || o.userData.fpVm1259 || o.userData.fpGrip1259)) o.visible = false;
      });
    } catch (_) {}
  }

  G.start = startCity;
  G.gotoPlace = gotoPlace;
  G.toggleCar = toggleCar;
  G.findPlace = findPlace;
  G.heightAt = function (x, z) { return heightAt(x, z); };
  G.setCam = function (x, y, z, lx, ly, lz) {
    G.inCar = 0;
    G.lockCam = { x: x, y: y, z: z, lx: lx, ly: ly, lz: lz };
    if (typeof camera === 'undefined') return;
    camera.position.set(x, y, z);
    camera.lookAt(lx, ly, lz);
    camera.updateMatrixWorld(true);
    hideViewmodel();
  };
  G.clearCam = function () { G.lockCam = null; };

  function boot() {
    injectUI();
    hookShowScreen();
    hookKeys();
    if (autoGta && typeof showScreen === 'function' && typeof screen !== 'undefined' && (screen === 'title' || screen === 'pick' || screen === 'boot')) {
      G.choice = 'gta'; startCity();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { boot(); } catch (e) { G.err = String(e); } });
  else try { boot(); } catch (e) { G.err = String(e); }
  // showScreen is defined later in this file; retry until it exists
  let n = 0;
  const iv = setInterval(() => {
    try { injectUI(); hookShowScreen(); hookKeys(); } catch (e) { G.err = String(e); }
    if ((typeof showScreen === 'function' && showScreen.__gta1524 && $('scr-pick')) || ++n > 200) clearInterval(iv);
  }, 50);
})(typeof window !== 'undefined' ? window : this);
