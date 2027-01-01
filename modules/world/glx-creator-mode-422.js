/* GLX-CREATOR-MODE-422: Full UK World Creator Mode (UI inspired by Zombies Map Editor).
   - Adds CREATOR MODE button to the main menu (never touches Zombies, #folSeg, #mobSeg, #saveQuit).
   - Browsable catalogue of the entire Glencraft build library with auto-rendered isometric picture thumbnails.
   - Ghost 3D preview outline, rotate (90 deg), place, undo, delete, walk & fly toggle.
   - Works with touch buttons AND Xbox controller (Gamepad API).
   - Saves placements to localStorage (glx_creator_placements_v1) and loads them into Survival worlds. */
(function glxCreatorMode422(WIN) {
  'use strict';
  if (!WIN || WIN.__glxCreatorMode422) return;
  var D = WIN.document;
  var LS_KEY = 'glx_creator_placements_v1';

  var U = WIN.__glxCreatorMode422 = {
    ver: '1.2.422', active: false, drawerOpen: false, selectedId: 'castle_clansman',
    rot: 0, cat: 'All', placements: [], undoStack: [], thumbs: {}, loadedSaved: false, err: null
  };

  function loadSavedList() {
    try {
      var raw = WIN.localStorage && WIN.localStorage.getItem(LS_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }
  function saveList() {
    try {
      var slim = U.placements.map(function (p) { return { itemId: p.itemId, x: p.x, y: p.y, z: p.z, rot: p.rot }; });
      if (WIN.localStorage) WIN.localStorage.setItem(LS_KEY, JSON.stringify(slim));
    } catch (_) {}
  }

  // ---- Auto-rendered isometric voxel picture thumbnail from each item's real block blueprint ----
  function renderThumb(item) {
    if (U.thumbs[item.id]) return U.thumbs[item.id];
    var cv = D.createElement('canvas');
    cv.width = 96; cv.height = 76;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, 76);
    g.addColorStop(0, '#2a3a4e'); g.addColorStop(1, '#17212e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 76);

    var cells = item.build().filter(function (c) { return c[3] !== 0; });
    if (!cells.length) return cv.toDataURL('image/png');

    var minX = 999, maxX = -999, minY = 999, maxY = -999, minZ = 999, maxZ = -999;
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      if (c[0] < minX) minX = c[0]; if (c[0] > maxX) maxX = c[0];
      if (c[1] < minY) minY = c[1]; if (c[1] > maxY) maxY = c[1];
      if (c[2] < minZ) minZ = c[2]; if (c[2] > maxZ) maxZ = c[2];
    }
    // v1.2.424: pick the viewing corner that shows the most of the real build (castle fronts, not cliff backs),
    // drop hidden blocks, then fit the picture to the card.
    var occ = new Set();
    for (var q = 0; q < cells.length; q++) occ.add(cells[q][0] + ',' + cells[q][1] + ',' + cells[q][2]);
    var views = [[1, 1], [-1, -1], [1, -1], [-1, 1]];
    var bestView = views[0], bestScore = -1;
    for (var vi = 0; vi < views.length; vi++) {
      var fx = views[vi][0], fz = views[vi][1], score = 0;
      for (var q2 = 0; q2 < cells.length; q2 += Math.max(1, Math.floor(cells.length / 6000))) {
        var cc = cells[q2];
        var X = cc[0] * fx, Z = cc[2] * fz;
        if (occ.has(cc[0] + ',' + (cc[1] + 1) + ',' + cc[2])) continue;
        // prefer views where upper structures (towers, roofs) are in front of the terrain mass
        score += (cc[1] - minY) * 0.02 + (X + Z) * 0.0005;
        if (cc[1] > minY + (maxY - minY) * 0.55) score += (X + Z) * 0.02;
      }
      if (score > bestScore) { bestScore = score; bestView = views[vi]; }
    }
    var vx = bestView[0], vz = bestView[1];
    var vis = [];
    for (var q3 = 0; q3 < cells.length; q3++) {
      var c3 = cells[q3];
      if (occ.has((c3[0] + vx) + ',' + c3[1] + ',' + c3[2]) && occ.has(c3[0] + ',' + c3[1] + ',' + (c3[2] + vz)) && occ.has(c3[0] + ',' + (c3[1] + 1) + ',' + c3[2])) continue;
      vis.push([c3[0] * vx, c3[1], c3[2] * vz, c3[3], c3[4]]);
    }
    var pminX = 1e9, pmaxX = -1e9, pminY = 1e9, pmaxY = -1e9;
    for (var q4 = 0; q4 < vis.length; q4++) {
      var v4 = vis[q4];
      var px0 = (v4[0] - v4[2]) * 0.86;
      var py0 = (v4[0] + v4[2]) * 0.44 - v4[1] * 0.82;
      if (px0 < pminX) pminX = px0; if (px0 > pmaxX) pmaxX = px0;
      if (py0 < pminY) pminY = py0; if (py0 > pmaxY) pmaxY = py0;
    }
    var sc = Math.min(7, 84 / Math.max(1, pmaxX - pminX + 1.8), 64 / Math.max(1, pmaxY - pminY + 1.8));
    var sorted = vis.sort(function (a, b) {
      return (a[0] + a[2] + a[1] * 0.01) - (b[0] + b[2] + b[1] * 0.01);
    });

    function shadeHex(hex, f) {
      var n = parseInt((hex || '#888888').slice(1), 16);
      var r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)));
      var gr = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)));
      var bl = Math.min(255, Math.max(0, Math.round((n & 255) * f)));
      // v1.2.424: lift very dark stone so dark castles stay readable on the card
      var lum = 0.3 * r + 0.59 * gr + 0.11 * bl;
      if (lum < 92) {
        var k = Math.min(2.6, 92 / Math.max(8, lum));
        r = Math.min(255, Math.round(r * k + 14)); gr = Math.min(255, Math.round(gr * k + 14)); bl = Math.min(255, Math.round(bl * k + 16));
      }
      return 'rgb(' + r + ',' + gr + ',' + bl + ')';
    }

    var ox = 48 - (pminX + pmaxX) * 0.5 * sc, oy = 38 - (pminY + pmaxY) * 0.5 * sc;
    for (var j = 0; j < sorted.length; j++) {
      var v = sorted[j];
      var sx = ox + (v[0] - v[2]) * sc * 0.86;
      var sy = oy + (v[0] + v[2]) * sc * 0.44 - v[1] * sc * 0.82;
      var w = Math.max(1.2, sc * 0.92), h = Math.max(1.2, sc * 0.92);
      ctx.fillStyle = shadeHex(v[4], 1.08);
      ctx.fillRect(sx - w * 0.5, sy - h * 0.5, w, h * 0.55);
      ctx.fillStyle = shadeHex(v[4], 0.82);
      ctx.fillRect(sx - w * 0.5, sy, w * 0.52, h * 0.65);
      ctx.fillStyle = shadeHex(v[4], 0.64);
      ctx.fillRect(sx, sy, w * 0.52, h * 0.65);
    }

    var url = cv.toDataURL('image/png');
    U.thumbs[item.id] = url;
    return url;
  }

  // ---- 3D Ghost Preview Outline ahead of player ----
  var ghostGroup = null;
  var ghostItemId = '';
  var ghostTarget = { x: 0, y: 45, z: 0 };

  function ensureGhost() {
    if (!WIN.THREE || typeof scene === 'undefined' || !scene) return null;
    var reg = WIN.__glxBuildRegistry;
    if (!reg) return null;
    var item = reg.getCatalog().find(function (it) { return it.id === U.selectedId; });
    if (!item) return null;
    if (ghostGroup && ghostItemId === item.id) return ghostGroup;
    if (ghostGroup) { try { scene.remove(ghostGroup); } catch (_) {} }
    ghostItemId = item.id;
    var g = new WIN.THREE.Group();
    g.name = 'glxCreatorGhost422';
    var sw = item.size[0], sh = item.size[1], sd = item.size[2];
    var boxGeo = new WIN.THREE.BoxGeometry(sw, sh, sd);
    var boxMat = new WIN.THREE.MeshBasicMaterial({ color: 0x38d9ff, transparent: true, opacity: 0.22, depthWrite: false });
    var fillMesh = new WIN.THREE.Mesh(boxGeo, boxMat);
    fillMesh.position.y = sh * 0.5;
    fillMesh.frustumCulled = false;
    g.add(fillMesh);
    var edges = new WIN.THREE.LineSegments(
      new WIN.THREE.EdgesGeometry(boxGeo),
      new WIN.THREE.LineBasicMaterial({ color: 0x7ef0ff })
    );
    edges.position.y = sh * 0.5;
    edges.frustumCulled = false;
    g.add(edges);
    // Facing arrow on +Z side
    var arrowGeo = new WIN.THREE.BoxGeometry(1.2, 0.4, 2.2);
    var arrow = new WIN.THREE.Mesh(arrowGeo, new WIN.THREE.MeshBasicMaterial({ color: 0x4dff9e }));
    arrow.position.set(0, 0.4, sd * 0.5 + 1.1);
    g.add(arrow);
    scene.add(g);
    ghostGroup = g;
    return g;
  }

  function updateGhost() {
    if (!U.active || typeof P === 'undefined' || !P) {
      if (ghostGroup) ghostGroup.visible = false;
      return;
    }
    var g = ensureGhost();
    if (!g) return;
    g.visible = true;
    var yaw = P.yaw || 0;
    var dist = 14;
    var tx = Math.round(P.x - Math.sin(yaw) * dist);
    var tz = Math.round(P.z - Math.cos(yaw) * dist);
    var ty = Math.round(P.y) - 1;
    try {
      if (WIN.__discMap364 && WIN.__discMap364.sample) {
        var sm = WIN.__discMap364.sample(tx, tz);
        var SEA0 = typeof SEA === 'number' ? SEA : 41;
        if (sm && sm.land) ty = Math.round(SEA0 + sm.h);
      }
    } catch (_) {}
    ghostTarget.x = tx; ghostTarget.y = ty; ghostTarget.z = tz;
    g.position.set(tx + 0.5, ty, tz + 0.5);
    g.rotation.y = (U.rot % 4) * (Math.PI * 0.5);
  }

  // ---- Creator Actions ----
  function toast(msg) {
    var el = D.getElementById('glxCrToast');
    if (!el) return;
    el.textContent = msg;
    el.style.opacity = '1';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.opacity = '0'; }, 1800);
  }

  function doPlace() {
    var reg = WIN.__glxBuildRegistry;
    if (!reg) return;
    updateGhost();
    var rec = reg.stampItem(U.selectedId, ghostTarget.x, ghostTarget.y, ghostTarget.z, U.rot);
    if (!rec) return;
    U.placements.push(rec);
    U.undoStack.push(rec);
    saveList();
    toast('Placed ' + U.selectedId.replace(/_/g, ' ') + ' (' + U.placements.length + ' saved)');
  }

  function doUndo() {
    var reg = WIN.__glxBuildRegistry;
    var rec = U.undoStack.pop();
    if (!rec || !reg) { toast('Nothing to undo'); return; }
    reg.undoStamp(rec);
    var idx = U.placements.indexOf(rec);
    if (idx >= 0) U.placements.splice(idx, 1);
    saveList();
    toast('Undid placement');
  }

  function doDeleteNearest() {
    var reg = WIN.__glxBuildRegistry;
    if (!reg || !U.placements.length || typeof P === 'undefined' || !P) { toast('No builds to delete'); return; }
    var best = -1, bd = 1e9;
    for (var i = 0; i < U.placements.length; i++) {
      var p = U.placements[i];
      var d = Math.hypot(p.x - ghostTarget.x, p.z - ghostTarget.z);
      if (d < bd) { bd = d; best = i; }
    }
    if (best < 0 || bd > 40) { toast('Move closer to a build to delete'); return; }
    var rec = U.placements.splice(best, 1)[0];
    reg.undoStamp(rec);
    saveList();
    toast('Deleted ' + rec.itemId.replace(/_/g, ' '));
  }

  function doRotate() {
    U.rot = (U.rot + 1) % 4;
    updateGhost();
    toast('Rotated ' + (U.rot * 90) + '°');
  }

  function toggleFly() {
    try {
      if (typeof MODE !== 'undefined' && MODE) {
        MODE.fly = !MODE.fly;
        toast(MODE.fly ? 'Fly Mode ON' : 'Walk Mode ON');
      }
    } catch (_) {}
  }

  // ---- Creator UI (clean dark gold/slate style matching Glencraft & Zombies Map Editor) ----
  function injectUI() {
    if (D.getElementById('glxCrHud')) return;
    var st = D.createElement('style');
    st.id = 'glxCrCss';
    st.textContent = [
      '#glxCrHud{position:fixed;inset:0;pointer-events:none;z-index:9200;display:none;font-family:system-ui,sans-serif;color:#eef3f8}',
      '#glxCrHud.on{display:block}',
      '#glxCrBar{position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;gap:8px;padding:8px 12px;background:rgba(12,18,28,.88);border:1px solid rgba(110,220,255,.35);border-radius:14px;pointer-events:auto;backdrop-filter:blur(6px);flex-wrap:wrap;justify-content:center;max-width:96vw}',
      '.glxCrBtn{background:rgba(28,40,58,.92);color:#eef4fa;border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:8px 12px;font-weight:700;font-size:13px;cursor:pointer;touch-action:manipulation}',
      '.glxCrBtn.pri{background:#1c9c6b;border-color:#5ef2b6;color:#061a10}',
      '.glxCrBtn.warn{background:#9c2c2c;border-color:#ff7e7e}',
      '#glxCrDrawer{position:fixed;top:14px;left:14px;width:min(440px,92vw);max-height:76vh;background:rgba(11,17,26,.94);border:1px solid rgba(120,210,255,.35);border-radius:14px;padding:12px;pointer-events:auto;display:none;flex-direction:column;gap:10px;box-shadow:0 12px 32px rgba(0,0,0,.55)}',
      '#glxCrDrawer.open{display:flex}',
      '#glxCrTabs{display:flex;gap:6px;flex-wrap:wrap}',
      '.glxCrTab{background:rgba(30,42,58,.9);color:#b9cadb;border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:5px 9px;font-size:12px;font-weight:700;cursor:pointer}',
      '.glxCrTab.on{background:#2d7cb8;color:#fff;border-color:#7fd4ff}',
      '#glxCrGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:8px;overflow-y:auto;padding-right:4px}',
      '.glxCrCard{background:rgba(22,32,46,.95);border:2px solid rgba(255,255,255,.1);border-radius:10px;padding:6px;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}',
      '.glxCrCard.sel{border-color:#50e3ff;background:rgba(28,56,78,.95)}',
      '.glxCrCard img{width:96px;height:76px;border-radius:6px;display:block;object-fit:cover}',
      '.glxCrCard span{font-size:11px;font-weight:700;line-height:1.15}',
      '#glxCrToast{position:fixed;top:16px;right:16px;background:rgba(12,24,36,.92);border:1px solid #50e3ff;border-radius:10px;padding:8px 14px;font-weight:700;font-size:13px;opacity:0;transition:opacity .2s;pointer-events:none}'
    ].join('');
    D.head.appendChild(st);

    var hud = D.createElement('div');
    hud.id = 'glxCrHud';
    hud.innerHTML =
      '<div id="glxCrDrawer">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
          '<strong style="font-size:15px;letter-spacing:.4px">GLENCRAFT CREATOR LIBRARY</strong>' +
          '<button class="glxCrBtn" id="glxCrClose" style="padding:4px 10px">Close</button>' +
        '</div>' +
        '<div id="glxCrTabs"></div>' +
        '<div id="glxCrGrid"></div>' +
      '</div>' +
      '<div id="glxCrBar">' +
        '<button class="glxCrBtn" id="glxCrLibBtn">Catalogue (Y)</button>' +
        '<button class="glxCrBtn" id="glxCrFlyBtn">Fly / Walk</button>' +
        '<button class="glxCrBtn" id="glxCrRotBtn">Rotate (R)</button>' +
        '<button class="glxCrBtn pri" id="glxCrPlaceBtn">Place (A)</button>' +
        '<button class="glxCrBtn" id="glxCrUndoBtn">Undo (X)</button>' +
        '<button class="glxCrBtn warn" id="glxCrDelBtn">Delete (B)</button>' +
        '<button class="glxCrBtn" id="glxCrExitBtn">Exit Creator</button>' +
      '</div>' +
      '<div id="glxCrToast"></div>';
    D.body.appendChild(hud);

    D.getElementById('glxCrLibBtn').onclick = function () { toggleDrawer(); };
    D.getElementById('glxCrClose').onclick = function () { toggleDrawer(false); };
    D.getElementById('glxCrFlyBtn').onclick = toggleFly;
    D.getElementById('glxCrRotBtn').onclick = doRotate;
    D.getElementById('glxCrPlaceBtn').onclick = doPlace;
    D.getElementById('glxCrUndoBtn').onclick = doUndo;
    D.getElementById('glxCrDelBtn').onclick = doDeleteNearest;
    D.getElementById('glxCrExitBtn').onclick = function () { setActive(false); };

    renderTabsAndGrid();
  }

  function renderTabsAndGrid() {
    var reg = WIN.__glxBuildRegistry;
    if (!reg) return;
    var cats = ['All', 'Castles', 'Villages', 'Landmarks', 'Trees'];
    var tabs = D.getElementById('glxCrTabs');
    var grid = D.getElementById('glxCrGrid');
    if (!tabs || !grid) return;

    tabs.innerHTML = '';
    cats.forEach(function (cat) {
      var b = D.createElement('button');
      b.className = 'glxCrTab' + (U.cat === cat ? ' on' : '');
      b.textContent = cat;
      b.onclick = function () { U.cat = cat; renderTabsAndGrid(); };
      tabs.appendChild(b);
    });

    grid.innerHTML = '';
    var list = reg.getCatalog().filter(function (it) { return U.cat === 'All' || it.category === U.cat; });
    list.forEach(function (item) {
      var card = D.createElement('div');
      card.className = 'glxCrCard' + (U.selectedId === item.id ? ' sel' : '');
      var img = D.createElement('img');
      img.src = renderThumb(item);
      img.alt = item.name;
      var sp = D.createElement('span');
      sp.textContent = item.name;
      card.appendChild(img);
      card.appendChild(sp);
      card.onclick = function () {
        U.selectedId = item.id;
        renderTabsAndGrid();
        updateGhost();
        toast('Selected: ' + item.name);
      };
      grid.appendChild(card);
    });
  }

  function toggleDrawer(force) {
    U.drawerOpen = typeof force === 'boolean' ? force : !U.drawerOpen;
    var dr = D.getElementById('glxCrDrawer');
    if (dr) dr.classList.toggle('open', U.drawerOpen);
    if (U.drawerOpen) renderTabsAndGrid();
  }

  function setActive(on) {
    U.active = !!on;
    injectUI();
    var hud = D.getElementById('glxCrHud');
    if (hud) hud.classList.toggle('on', U.active);
    if (U.active) {
      try { if (typeof MODE !== 'undefined' && MODE) MODE.fly = true; } catch (_) {}
      toggleDrawer(true);
      updateGhost();
      toast('Creator Mode ON — Walk/Fly & place any Glencraft build');
    } else if (ghostGroup) {
      ghostGroup.visible = false;
    }
  }

  // ---- Menu button: CREATOR MODE right beside PLAY GAME ----
  function injectMenuButton() {
    if (D.getElementById('creatorModeBtn')) return;
    var playBtn = D.getElementById('playBtn');
    if (!playBtn || !playBtn.parentNode) return;
    var btn = D.createElement('button');
    btn.id = 'creatorModeBtn';
    btn.className = 'tile';
    btn.setAttribute('data-testid', 'title-creator-button');
    btn.style.cssText = 'background:linear-gradient(135deg,#175878,#1f7a8c)!important;border-color:#68e0ff!important;color:#fff!important';
    btn.innerHTML = 'CREATOR MODE<small>Place castles, villages &amp; props on the UK map</small>';
    btn.onclick = function () {
      U._pendingEnter = true;
      if (typeof started !== 'undefined' && started) {
        setActive(true);
      } else {
        // Enter world via normal Play flow, then activate Creator Mode as soon as world starts
        try {
          playBtn.click();
          setTimeout(function () {
            var nw = Array.from(D.querySelectorAll('button')).find(function (b) { return b.offsetParent && /create new world/i.test(b.textContent || ''); });
            if (nw) nw.click();
            setTimeout(function () {
              var cg = D.getElementById('createGo');
              if (cg && cg.offsetParent) cg.click();
            }, 350);
          }, 350);
        } catch (_) {}
      }
    };
    playBtn.parentNode.insertBefore(btn, playBtn.nextSibling);
  }

  // ---- Keyboard + Xbox Controller (Gamepad API) polling ----
  var _gpPrev = {};
  function pollGamepad() {
    if (!U.active || !WIN.navigator || !WIN.navigator.getGamepads) return;
    var pads = WIN.navigator.getGamepads();
    var gp = null;
    for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
    if (!gp) return;
    function pressed(idx) {
      var cur = !!(gp.buttons[idx] && gp.buttons[idx].pressed);
      var hit = cur && !_gpPrev[idx];
      _gpPrev[idx] = cur;
      return hit;
    }
    var reg = WIN.__glxBuildRegistry;
    var list = reg ? reg.getCatalog() : [];
    if (pressed(4) && list.length) { // LB prev item
      var idx = list.findIndex(function (it) { return it.id === U.selectedId; });
      U.selectedId = list[(idx - 1 + list.length) % list.length].id;
      renderTabsAndGrid(); updateGhost();
    }
    if (pressed(5) && list.length) { // RB next item
      var idx2 = list.findIndex(function (it) { return it.id === U.selectedId; });
      U.selectedId = list[(idx2 + 1) % list.length].id;
      renderTabsAndGrid(); updateGhost();
    }
    if (pressed(14) || pressed(15)) doRotate(); // D-pad L/R
    if (pressed(0) || pressed(7)) doPlace();    // A or RT
    if (pressed(2)) doUndo();                   // X
    if (pressed(1)) doDeleteNearest();          // B
    if (pressed(3)) toggleDrawer();             // Y
  }

  WIN.addEventListener('keydown', function (e) {
    if (!U.active) return;
    if (e.code === 'KeyR') doRotate();
    else if (e.code === 'KeyB') toggleDrawer();
    else if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey)) doUndo();
  });

  // ---- Auto-load saved placements into Survival worlds + tick ghost/gamepad ----
  function loadPlacementsIntoWorld() {
    if (U.loadedSaved) return;
    if (typeof started === 'undefined' || !started || !WIN.__glxBuildRegistry) return;
    U.loadedSaved = true;
    var saved = loadSavedList();
    for (var i = 0; i < saved.length; i++) {
      var s = saved[i];
      var rec = WIN.__glxBuildRegistry.stampItem(s.itemId, s.x, s.y, s.z, s.rot);
      if (rec) U.placements.push(rec);
    }
  }

  setInterval(function () {
    try {
      injectMenuButton();
      if (typeof started !== 'undefined' && started) {
        loadPlacementsIntoWorld();
        if (U._pendingEnter) { U._pendingEnter = false; setActive(true); }
        if (U.active) { updateGhost(); pollGamepad(); }
      }
    } catch (e) { U.err = String(e && e.message || e); }
  }, 120);

  U.onLibraryReady = function () {
    U.thumbs = {};
    try { if (U.drawerOpen) renderTabsAndGrid(); } catch (_) {}
    ghostItemId = '';
  };
  U.open = function () { setActive(true); };
  U.close = function () { setActive(false); };
  U.toggleDrawer = toggleDrawer;
  U.place = doPlace;
  U.rotate = doRotate;
  U.undo = doUndo;
  U.deleteNearest = doDeleteNearest;
})(typeof window !== 'undefined' ? window : globalThis);
