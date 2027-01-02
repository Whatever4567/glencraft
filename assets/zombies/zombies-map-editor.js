/* GLX ZOMBIES MAP EDITOR (SCU-45) - COD Zombies Editor / Test Mode for Glencraft.
   Drop-in: assets/zombies/zombies-map-editor.js, loaded AFTER the other zombies scripts.
   - Registers no shell module (every shell slot is taken); wraps the existing skulpter/bugz
     module hooks through __glxZombies.getModule, and restores them on disable().
   - No animation-frame loops: all per-frame work runs inside the wrapped bugz.update,
     which the shell already calls from its own hostFrame.
   - Off switches: ?noZombiesEditor=1, window.__noZombiesEditor, localStorage glen_nozombieseditor=1
   Public API: window.__glxZombiesEditor
*/
(function (W) {
  'use strict';
  if (!W || W.__glxZombiesEditor) return;
  var D = W.document;
  var LS_MAP = 'glen_zombies_custom_map_v1';
  var LS_USE = 'glen_zombies_use_custom_map';
  var FAR = -9999;

  function ls(k) { try { return W.localStorage ? W.localStorage.getItem(k) : null; } catch (_) { return null; } }
  function lsSet(k, v) { try { if (W.localStorage) W.localStorage.setItem(k, v); } catch (_) {} }
  function q(name) { try { return new RegExp('[?&]' + name + '=1(?:&|$)').test((W.location && W.location.search) || ''); } catch (_) { return false; } }
  function offSwitch() { return q('noZombiesEditor') || !!W.__noZombiesEditor || ls('glen_nozombieseditor') === '1'; }

  var U = W.__glxZombiesEditor = {
    ver: 'scu45-1', builtDuringLoading: false, rafLoops: 0, disabled: false, err: null,
    active: false, editorSession: false, pendingEditor: null
  };
  if (offSwitch()) { U.disabled = true; }

  // ---------------------------------------------------------------- catalogue
  var PERKS = [
    { id: 'ironbark', legacy: 'juggernog', v2: 'ironbark', name: 'Irn-Brawn', cost: 2500, main: 0xff5148, accent: 0xf2f2f2 },
    { id: 'secondwind', legacy: 'quick_revive', v2: 'secondwind', name: 'Lazarus Fizz', cost: 500, main: 0x62c9ff, accent: 0xf2f2f2 },
    { id: 'slickhands', legacy: 'speed_cola', v2: 'slickhands', name: 'Quick-Flick Cola', cost: 3000, main: 0x55d98b, accent: 0xf2f2f2 },
    { id: 'hairtrigger', legacy: 'double_tap', v2: 'hairtrigger', name: 'Double-Barrel Draft', cost: 2000, main: 0xffc94d, accent: 0x222222 },
    { id: 'highlandstride', legacy: 'stamin_up', v2: 'highlandstride', name: 'Highland Rush', cost: 2000, main: 0xff9a3c, accent: 0xf2d24a },
    { id: 'shockproof', v2: 'shockproof', name: 'Flak-Jacket Fizz', cost: 2000, main: 0xc58cff, accent: 0xf2f2f2 },
    { id: 'packhorse', v2: 'packhorse', name: 'Bandolier Brew', cost: 4000, main: 0x9bc53d, accent: 0xf2f2f2 },
    { id: 'bareknuckle', v2: 'bareknuckle', name: "Brawler's Bitter", cost: 1500, main: 0xe07b5a, accent: 0xf2f2f2 },
    { id: 'hawkeye', v2: 'hawkeye', name: 'Bullseye Bourbon', cost: 1500, main: 0xe8e8e8, accent: 0x333333 },
    { id: 'staticflux', v2: 'staticflux', name: 'Kilowatt Kola', cost: 2000, main: 0x5b8cff, accent: 0xf2f2f2 },
    { id: 'frostweb', v2: 'frostweb', name: 'Black-Ice Tonic', cost: 4000, main: 0xb4f1ff, accent: 0x1a3a4a },
    { id: 'everafter', v2: 'everafter', name: 'Ember-Rise Rum', cost: 2500, main: 0xff7bd5, accent: 0xf2f2f2 }
  ];
  var MATERIALS = {
    marble: { name: 'Marble', color: 0xe6e2da, block: 247 },
    darktile: { name: 'Dark Tile', color: 0x2c2e33, block: 229 },
    brick: { name: 'Brick', color: 0x8e4434, block: 78 },
    concrete: { name: 'Concrete', color: 0x9a9a96, block: 157 },
    planks: { name: 'Wood Planks', color: 0x9a6a3a, block: 10 },
    iron: { name: 'Metal / Iron', color: 0xb8bcc0, block: 74 },
    darkstone: { name: 'Darkstone', color: 0x3a3a40, block: 405 },
    glass: { name: 'Glass Frame', color: 0x8fc6d8, block: 152, glass: true }
  };
  // Local cell lists. rot 0 faces +Z (south). Each cell [x,y,z].
  function fill(x0, x1, y0, y1, z0, z1) { var o = []; for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) o.push([x, y, z]); return o; }
  var SHAPES = {
    block: { name: 'Single Block', cells: fill(0, 0, 0, 0, 0, 0) },
    wall: { name: 'Wall 3x4', cells: fill(-1, 1, 0, 3, 0, 0) },
    tallwall: { name: 'Tall Wall 5x5', cells: fill(-2, 2, 0, 4, 0, 0) },
    floor: { name: 'Floor Tile', cells: fill(0, 0, 0, 0, 0, 0), floor: true },
    slab: { name: 'Floor Slab 3x3', cells: fill(-1, 1, 0, 0, -1, 1), floor: true },
    bigfloor: { name: 'Big Floor 5x5', cells: fill(-2, 2, 0, 0, -2, 2), floor: true },
    pillar: { name: 'Pillar 1x5', cells: fill(0, 0, 0, 4, 0, 0) },
    stairs: { name: 'Stairs 3x4', stairs: true },
    cover: { name: 'Low Cover 3x1', cells: fill(-1, 1, 0, 0, 0, 0) }
  };
  function stairCells() { var o = []; for (var s = 0; s < 4; s++) for (var x = -1; x <= 1; x++) for (var y = 0; y <= s; y++) o.push([x, y, 1 - s]); return o; }
  SHAPES.stairs.cells = stairCells();

  function wallGuns() {
    var out = [], V2 = W.__glxZombiesV2, VP = W.__glxZombiesV2Parts, G = (V2 && V2.data && V2.data.GUNS) || (VP && VP.DATA && VP.DATA.GUNS);
    if (G && G.length) G.forEach(function (g) { if (g.wall != null && !g.wonder) out.push({ id: g.key || String(g.id), gunId: g.id, name: g.name, cost: g.wall }); });
    if (!out.length) out = [
      { id: 'highland_pistol', gunId: 212, name: 'Highland Pistol', cost: 500 },
      { id: 'highland_rifle', gunId: 213, name: 'Highland Rifle', cost: 750 }];
    return out;
  }

  var PROPS = [
    { id: 'counter', name: 'Shop Counter' }, { id: 'cafetable', name: 'Cafe Table & Chairs' },
    { id: 'bchair', name: 'Barber Chair' }, { id: 'shelf', name: 'Display Shelf' },
    { id: 'light', name: 'Ceiling Light' }, { id: 'crate', name: 'Wooden Crate' },
    { id: 'barricade', name: 'Concrete Barricade' }, { id: 'rubble', name: 'Rubble Pile' }
  ];

  function catalogue() {
    var tabs = [];
    tabs.push({ id: 'perks', name: 'PERKS', items: PERKS.map(function (p) { return { kind: 'perk', id: p.id, name: p.name }; }) });
    tabs.push({ id: 'walls', name: 'WALL BUYS', items: wallGuns().map(function (g) { return { kind: 'wallbuy', id: g.id, name: g.name, cost: g.cost, gunId: g.gunId }; }) });
    tabs.push({ id: 'specials', name: 'SPECIALS', items: [
      { kind: 'pap', id: 'pap', name: 'Pack-a-Punch' }, { kind: 'box', id: 'box', name: 'Mystery Box' },
      { kind: 'playerspawn', id: 'playerspawn', name: 'Player Spawn Pad' }, { kind: 'zombiespawn', id: 'zombiespawn', name: 'Zombie Spawn Point' },
      { kind: 'door', id: 'door', name: 'Buyable Shutter Door', cost: 750 }, { kind: 'window', id: 'window', name: 'Boarded Zombie Window' }] });
    tabs.push({ id: 'build', name: 'WALLS & FLOORS', items: Object.keys(SHAPES).map(function (k) { return { kind: 'build', id: k, name: SHAPES[k].name }; }), materials: true });
    tabs.push({ id: 'props', name: 'OBJECTS', items: PROPS.map(function (p) { return { kind: 'prop', id: p.id, name: p.name }; }) });
    return tabs;
  }

  // ---------------------------------------------------------------- map document
  function blankDoc(base) {
    return { v: 1, baseMap: base || 'clyde', stripDefaults: true, customAssets: [], removedBlocks: [], hiddenBaseProps: [], movedBaseProps: [], nextUid: 1 };
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function loadDoc() {
    try { var s = ls(LS_MAP); if (s) { var d = JSON.parse(s); if (d && d.v === 1) return normalize(d); } } catch (e) { U.err = 'load: ' + e; }
    return null;
  }
  function normalize(d) {
    var b = blankDoc(d.baseMap);
    Object.keys(b).forEach(function (k) { if (d[k] == null) d[k] = b[k]; });
    return d;
  }
  var doc = loadDoc() || blankDoc('clyde');
  var undoStack = [], redoStack = [];
  function snapshot() { return JSON.stringify(doc); }
  function pushUndo(before) { undoStack.push(before); if (undoStack.length > 80) undoStack.shift(); redoStack.length = 0; }
  function autosave() { lsSet(LS_MAP, JSON.stringify(doc)); }

  // ---------------------------------------------------------------- runtime state
  var S = null; // current session binding
  var tool = { mode: 'place', sel: { kind: 'build', id: 'wall', name: 'Wall 3x4' }, mat: 'marble', rot: 0, zapSize: 'block', held: null, ghost: null, target: null };
  var fly = false;

  function T3() { return S && S.ctx && S.ctx.THREE; }

  // ---------- voxel helpers (block-built maps such as the Clydebank block map) ----------
  function isVoxelMap() {
    var m = S && S.ctx && S.ctx.map;
    return !!(m && typeof m.getB === 'function' && S.ctx.shared && S.ctx.shared.skulpter && typeof S.ctx.shared.skulpter.getLocal === 'function');
  }
  function key(x, y, z) { return x + ',' + y + ',' + z; }
  function parseKey(k) { var p = k.split(','); return [+p[0], +p[1], +p[2]]; }

  // Effective edit sets derived from the document
  function removedSet() {
    var s = {};
    doc.removedBlocks.forEach(function (c) { s[key(c[0], c[1], c[2])] = 1; });
    doc.hiddenBaseProps.forEach(function (p) { (p.cells || []).forEach(function (c) { s[key(c[0], c[1], c[2])] = 1; }); });
    doc.movedBaseProps.forEach(function (p) { (p.cells || []).forEach(function (c) { s[key(c[0], c[1], c[2])] = 1; }); });
    return s;
  }
  function rotCell(c, r) { var x = c[0], z = c[2]; r = ((r % 4) + 4) % 4; if (r === 1) return [-z, c[1], x]; if (r === 2) return [-x, c[1], -z]; if (r === 3) return [z, c[1], -x]; return [x, c[1], z]; }

  function assetCells(a) {
    var cells = [];
    if (a.kind === 'build') {
      var sh = SHAPES[a.id] || SHAPES.block;
      (Array.isArray(a.cells) ? a.cells : sh.cells).forEach(function (c) { var r = rotCell(c, a.rot || 0); cells.push([a.x + r[0], a.y + r[1], a.z + r[2]]); });
    } else if (a.kind === 'basechunk') {
      (a.cells || []).forEach(function (c) { var r = rotCell([c[0], c[1], c[2]], a.rot || 0); cells.push([a.x + r[0], a.y + r[1], a.z + r[2], c[3]]); });
    } else {
      var fp = footprint(a);
      for (var x = fp[0]; x <= fp[1]; x++) for (var z = fp[2]; z <= fp[3]; z++) for (var y = 0; y < fp[4]; y++) cells.push([a.x + x, a.y + y, a.z + z]);
    }
    return cells;
  }
  // footprint relative, [minx,maxx,minz,maxz,height]; swaps on odd rotation
  function footprint(a) {
    var f;
    switch (a.kind) {
      case 'perk': f = [-1, 0, 0, 0, 3]; break;
      case 'pap': f = [-1, 1, -1, 0, 4]; break;
      case 'box': f = [-1, 0, 0, 0, 1]; break;
      case 'door': f = [-1, 1, 0, 0, 4]; break;
      case 'prop':
        f = a.id === 'counter' ? [-1, 1, 0, 0, 1] : a.id === 'shelf' ? [-1, 1, 0, 0, 3] : a.id === 'barricade' ? [-1, 1, 0, 0, 1] : a.id === 'light' ? [0, 0, 0, 0, 0] : [-1, 1, -1, 1, 1];
        if (a.id === 'crate' || a.id === 'bchair') f = [0, 0, 0, 0, 1];
        break;
      default: return [0, 0, 0, 0, 0];
    }
    if (((a.rot || 0) % 2 + 2) % 2 === 1) return [f[2], f[3], f[0], f[1], f[4]];
    return f;
  }
  function solidAsset(a) { return a.kind === 'build' || a.kind === 'basechunk' || a.kind === 'perk' || a.kind === 'pap' || a.kind === 'box' || a.kind === 'door' || (a.kind === 'prop' && a.id !== 'light' && a.id !== 'rubble'); }

  function addedCells() {
    var m = {};
    doc.customAssets.forEach(function (a) {
      if (!solidAsset(a)) return;
      if (a.kind === 'door' && a.open) return;
      assetCells(a).forEach(function (c) { m[key(c[0], c[1], c[2])] = c[3] != null ? c[3] : (a.kind === 'build' ? ((MATERIALS[a.mat] || MATERIALS.marble).block) : 248); });
    });
    doc.movedBaseProps.forEach(function (p) {
      (p.cells || []).forEach(function (c) { var r = rotCell([c[0], c[1], c[2]], p.rot || 0); m[key(p.x + r[0], p.y + r[1], p.z + r[2])] = c[3] || 1; });
    });
    return m;
  }

  // ---------------------------------------------------------------- base map editing
  // Live smooth shopping centre: merged material meshes + AABB colliders + floor rects.
  // Block-built maps: voxel cells.
  function baseSolidAt(x, y, z) {
    if (!S) return false;
    var map = S.ctx.map;
    if (S.voxel) { var b = S.origGetB(x, y, z); return b > 0 && !(S.origIsSolid && !S.origIsSolid(b)); }
    // collider test at cell centre
    var cx = x + .5, cy = y + .5, cz = z + .5, list = map.colliders || [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i]; if (!c || c.rail) continue;
      if (cx >= c.minX && cx <= c.maxX && cz >= c.minZ && cz <= c.maxZ && cy >= c.minY && cy <= c.maxY) return true;
    }
    var fl = map.floors || [];
    for (var j = 0; j < fl.length; j++) {
      var f = fl[j]; if (f.axis) continue;
      if (cx >= f.x0 && cx <= f.x1 && cz >= f.z0 && cz <= f.z1 && y === Math.floor(f.y) - 1) return true;
      if (cx >= f.x0 && cx <= f.x1 && cz >= f.z0 && cz <= f.z1 && y === Math.floor(f.y)) return false;
    }
    return false;
  }
  function baseBlockId(x, y, z) { if (S && S.voxel) return S.origGetB(x, y, z) || 1; return 1; }

  function cellsForZap(hit, size) {
    var x = hit.cell[0], y = hit.cell[1], z = hit.cell[2], out = [];
    if (size === 'block') return [[x, y, z, baseBlockId(x, y, z)]];
    if (size === 'section') {
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -1; dz <= 1; dz++)
        if (baseSolidAt(x + dx, y + dy, z + dz)) out.push([x + dx, y + dy, z + dz, baseBlockId(x + dx, y + dy, z + dz)]);
      return out.length ? out : [[x, y, z, baseBlockId(x, y, z)]];
    }
    // whole prop: prefer the smallest base collider containing the hit (live map), else flood fill
    if (!S.voxel) {
      var best = null, bv = Infinity, cx = x + .5, cy = y + .5, cz = z + .5;
      (S.ctx.map.colliders || []).forEach(function (c) {
        if (!c || c.rail || c.disabled) return;
        if (cx >= c.minX - .05 && cx <= c.maxX + .05 && cz >= c.minZ - .05 && cz <= c.maxZ + .05 && cy >= c.minY - .05 && cy <= c.maxY + .05) {
          var v = (c.maxX - c.minX) * (c.maxY - c.minY) * (c.maxZ - c.minZ);
          if (v < bv && v < 4000) { bv = v; best = c; }
        }
      });
      if (best) {
        for (var ax = Math.floor(best.minX); ax < Math.ceil(best.maxX - .01) || ax === Math.floor(best.minX); ax++)
          for (var ay = Math.floor(best.minY); ay < Math.ceil(best.maxY - .01) || ay === Math.floor(best.minY); ay++)
            for (var az = Math.floor(best.minZ); az < Math.ceil(best.maxZ - .01) || az === Math.floor(best.minZ); az++)
              out.push([ax, ay, az, 1]);
        best.__editorProp = true;
        return out;
      }
    }
    // flood fill face-connected solids, not spreading through wide floor sheets unless the hit is floor
    var hitFloor = isFloorCell(x, y, z), seen = {}, queue = [[x, y, z]], n = 0;
    seen[key(x, y, z)] = 1;
    var dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    while (queue.length && n < 600) {
      var c = queue.shift(); n++;
      out.push([c[0], c[1], c[2], baseBlockId(c[0], c[1], c[2])]);
      for (var d = 0; d < 6; d++) {
        var nx = c[0] + dirs[d][0], ny = c[1] + dirs[d][1], nz = c[2] + dirs[d][2], k = key(nx, ny, nz);
        if (seen[k] || !baseSolidAt(nx, ny, nz)) continue;
        if (!hitFloor && isFloorCell(nx, ny, nz)) continue;
        if (hitFloor && !isFloorCell(nx, ny, nz)) continue;
        seen[k] = 1; queue.push([nx, ny, nz]);
      }
    }
    return out;
  }
  function isFloorCell(x, y, z) {
    if (baseSolidAt(x, y + 1, z)) return false;
    var n = 0;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { if (baseSolidAt(x + d[0], y, z + d[1])) n++; });
    return n >= 4 - 1 && !baseSolidAt(x, y + 1, z) && n >= 3;
  }

  // ---------------------------------------------------------------- visuals of base edits
  // Collapse triangles whose owning cell is removed; restore from saved originals first.
  function eachBaseMesh(fn) {
    var root = S && S.ctx.map && S.ctx.map.object; if (!root) return;
    root.traverse(function (o) { if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position && !o.userData.editorOwned) fn(o); });
  }
  var TC = {};
  // A triangle goes when its owning cell is removed, or when it sits on the surface of a removed
  // cell (shopping-centre walls and round pillars straddle cell borders, so the face can be
  // attributed to the neighbouring cell).
  function triRemoved(rem, c, w) {
    if (rem[key(c[0], c[1], c[2])]) return true;
    var bx = Math.floor(w[0]), by = Math.floor(w[1]), bz = Math.floor(w[2]);
    for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) for (var dz = -1; dz <= 1; dz++) {
      var x = bx + dx, y = by + dy, z = bz + dz;
      if (!rem[key(x, y, z)]) continue;
      var qx = Math.max(x, Math.min(w[0], x + 1)), qy = Math.max(y, Math.min(w[1], y + 1)), qz = Math.max(z, Math.min(w[2], z + 1));
      if (Math.hypot(w[0] - qx, w[1] - qy, w[2] - qz) <= .55) return true;
    }
    return false;
  }
  function worldPoint(mesh, mx, my, mz) {
    var e = mesh.matrixWorld.elements;
    return [e[0] * mx + e[4] * my + e[8] * mz + e[12], e[1] * mx + e[5] * my + e[9] * mz + e[13], e[2] * mx + e[6] * my + e[10] * mz + e[14]];
  }
  function triCell(mesh, p, i0, i1, i2) {
    var ax = p.getX(i0), ay = p.getY(i0), az = p.getZ(i0), bx = p.getX(i1), by = p.getY(i1), bz = p.getZ(i1), cx = p.getX(i2), cy = p.getY(i2), cz = p.getZ(i2);
    var mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
    TC.w = worldPoint(mesh, mx, my, mz);
    var ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    var l = Math.hypot(nx, ny, nz) || 1;
    mx -= nx / l * .02; my -= ny / l * .02; mz -= nz / l * .02;
    var e = mesh.matrixWorld.elements;
    // meshes are static with baked or identity transforms; apply matrixWorld
    var wx = e[0] * mx + e[4] * my + e[8] * mz + e[12], wy = e[1] * mx + e[5] * my + e[9] * mz + e[13], wz = e[2] * mx + e[6] * my + e[10] * mz + e[14];
    return [Math.floor(wx), Math.floor(wy), Math.floor(wz)];
  }
  function refreshBaseVisuals() {
    if (!S || !S.ctx.map) return;
    var rem = removedSet();
    var moved = doc.movedBaseProps;
    eachBaseMesh(function (mesh) {
      var g = mesh.geometry, p = g.attributes.position;
      if (!mesh.userData.editorOrig) mesh.userData.editorOrig = new Float32Array(p.array);
      else p.array.set(mesh.userData.editorOrig);
      var orig = mesh.userData.editorOrig;
      var idx = g.index ? g.index.array : null, count = idx ? idx.length : p.count;
      mesh.updateMatrixWorld(true);
      for (var t = 0; t + 2 < count; t += 3) {
        var i0 = idx ? idx[t] : t, i1 = idx ? idx[t + 1] : t + 1, i2 = idx ? idx[t + 2] : t + 2;
        // compute from original positions
        var save = p.array; p.array = orig;
        var c = triCell({ matrixWorld: mesh.matrixWorld }, { getX: function (i) { return orig[i * 3]; }, getY: function (i) { return orig[i * 3 + 1]; }, getZ: function (i) { return orig[i * 3 + 2]; } }, i0, i1, i2);
        p.array = save;
        if (triRemoved(rem, c, TC.w)) {
          p.array[i0 * 3] = p.array[i1 * 3] = p.array[i2 * 3] = 0;
          p.array[i0 * 3 + 1] = p.array[i1 * 3 + 1] = p.array[i2 * 3 + 1] = -5000;
          p.array[i0 * 3 + 2] = p.array[i1 * 3 + 2] = p.array[i2 * 3 + 2] = 0;
        }
      }
      p.needsUpdate = true;
      if (g.computeBoundingSphere) g.computeBoundingSphere();
    });
    // moved base props: draw their cells as blocks at the new spot
    if (S.movedGroup) { S.group.remove(S.movedGroup); }
    var T = T3();
    if (T && moved.length) {
      var grp = new T.Group(); grp.name = 'glx-editor-moved-base'; grp.userData.editorOwned = true;
      moved.forEach(function (mp) {
        var a = { kind: 'basechunk', x: mp.x, y: mp.y, z: mp.z, rot: mp.rot || 0, cells: mp.cells };
        assetCells(a).forEach(function (c) { grp.add(blockMesh(T, c[0], c[1], c[2], mp.color || 0x9a9a96)); });
      });
      S.group.add(grp); S.movedGroup = grp;
    } else S.movedGroup = null;
    applyColliderEdits();
  }
  function blockMesh(T, x, y, z, color) {
    var m = new T.Mesh(sharedBox(T), matFor(T, color));
    m.position.set(x + .5, y + .5, z + .5); m.userData.editorOwned = true; return m;
  }
  var _box = null, _mats = {};
  function sharedBox(T) { if (!_box) _box = new T.BoxGeometry(1, 1, 1); return _box; }
  function matFor(T, color, opts) {
    var k = color + (opts && opts.glow ? 'g' : '') + (opts && opts.glass ? 't' : '');
    if (!_mats[k]) {
      _mats[k] = new T.MeshLambertMaterial({ color: color, emissive: opts && opts.glow ? color : 0x000000, transparent: !!(opts && opts.glass), opacity: opts && opts.glass ? .45 : 1 });
    }
    return _mats[k];
  }

  // Live map colliders: disable colliders fully inside removed cells is not enough for partial walls,
  // so wrap blocked() with a cell-level check instead (see installCollision).
  function applyColliderEdits() {
    if (!S || S.voxel) return;
    var rem = removedSet();
    (S.ctx.map.colliders || []).forEach(function (c) {
      if (!c || c.editorAdded) return;
      if (c.__editorWasDisabled == null) c.__editorWasDisabled = !!c.disabled;
      var fully = true, any = false;
      for (var x = Math.floor(c.minX); x < Math.max(Math.ceil(c.maxX - .01), Math.floor(c.minX) + 1) && fully; x++)
        for (var y = Math.floor(c.minY); y < Math.max(Math.ceil(c.maxY - .01), Math.floor(c.minY) + 1) && fully; y++)
          for (var z = Math.floor(c.minZ); z < Math.max(Math.ceil(c.maxZ - .01), Math.floor(c.minZ) + 1) && fully; z++) {
            any = true; if (!rem[key(x, y, z)]) fully = false;
          }
      if (any && fully) c.disabled = true; else c.disabled = c.__editorWasDisabled;
    });
    if (S.ctx.map.reindex && S.addedColliders) { /* spatial grid keeps disabled flag live */ }
  }

  // ---------------------------------------------------------------- collision overlay
  function installCollision() {
    var map = S.ctx.map; if (!map || map.__editorCollision) return;
    map.__editorCollision = true;
    S.origGetB = map.getB ? map.getB.bind(map) : null;
    S.origIsSolid = map.isSolid ? map.isSolid.bind(map) : null;
    S.removed = removedSet(); S.added = addedCells();
    function cellRemoved(x, y, z) { return !!S.removed[key(x, y, z)]; }
    function cellAdded(x, y, z) { return S.added[key(x, y, z)] != null; }
    S.cellRemoved = cellRemoved; S.cellAdded = cellAdded;
    function baseSolidCell(x, y, z) {
      if (S.voxel) { var b = S.origGetB(x, y, z); return b > 0 && !(S.origIsSolid && !S.origIsSolid(b)) && !cellRemoved(x, y, z); }
      return baseSolidAt(x, y, z) && !cellRemoved(x, y, z);
    }
    S.solidCell = function (x, y, z) { return cellAdded(x, y, z) || baseSolidCell(x, y, z); };

    if (S.voxel) {
      var oh = map.heightAt.bind(map), oc = map.canMove.bind(map);
      map.getB = function (x, y, z) { x = Math.floor(x); y = Math.floor(y); z = Math.floor(z); if (cellAdded(x, y, z)) return S.added[key(x, y, z)] || 1; var b = S.origGetB(x, y, z); return cellRemoved(x, y, z) ? 0 : b; };
      var floorFrom = function (x, z, fromY) {
        var ix = Math.floor(x), iz = Math.floor(z), top = Math.floor((fromY == null ? 60 : fromY) + .05);
        for (var y = top; y >= -4; y--) if (S.solidCell(ix, y, iz)) return y + 1;
        return 0;
      };
      S.floorFrom = floorFrom;
      map.heightAt = function (x, z, fromY) { if (!dirty()) return oh(x, z, fromY); var p = S.ctx.player.position; return floorFrom(x, z, fromY == null ? p.y + 1.01 : fromY); };
      if (map.groundAt) { var og = map.groundAt.bind(map); map.groundAt = function (x, z, y) { return dirty() ? floorFrom(x, z, y == null ? 60 : y + 1.01) : og(x, z, y); }; }
      map.canMove = function (x, z, player) {
        if (!dirty()) return oc(x, z, player);
        var p = player && player.position ? player.position : player;
        var py = p && typeof p.y === 'number' ? p.y : S.ctx.player.position.y;
        var rad = .28, cf = floorFrom(x, z, py + 1.01);
        var feet = (cf > py + .05 && cf <= py + 1.01) ? cf : py;
        var samples = [[x - rad, z - rad], [x + rad, z - rad], [x - rad, z + rad], [x + rad, z + rad], [x, z]];
        for (var i = 0; i < samples.length; i++) {
          var sx = Math.floor(samples[i][0]), sz = Math.floor(samples[i][1]);
          for (var y = Math.floor(feet + .05); y <= Math.floor(feet + 1.7); y++) if (S.solidCell(sx, y, sz)) return false;
        }
        return true;
      };
      if (map.blocked) { var ob = map.blocked.bind(map); map.blocked = function (x, z, y, r) { if (!dirty()) return ob(x, z, y, r); return !map.canMove(x, z, { position: { x: x, y: y, z: z } }); }; }
    } else {
      if (map.blocked) {
        var ob2 = map.blocked.bind(map);
        map.blocked = function (x, z, y, r) {
          r = r == null ? .32 : r;
          var res = ob2(x, z, y, r);
          if (res && hasRemovals()) {
            // blocked by base: still blocked only if some base solid cell in the body volume survives
            res = false;
            var y0 = Math.floor(y + .5), y1 = Math.floor(y + 1.55);
            for (var sx = Math.floor(x - r); sx <= Math.floor(x + r) && !res; sx++)
              for (var sz = Math.floor(z - r); sz <= Math.floor(z + r) && !res; sz++)
                for (var sy = y0; sy <= y1 && !res; sy++) if (baseSolidAt(sx, sy, sz) && !cellRemoved(sx, sy, sz)) res = true;
            if (!res && ob2(x, z, y, r)) {
              // rails / circles / doors may block without a solid cell: keep blocking if nothing removed nearby
              var near = false;
              for (var ax = Math.floor(x - r) - 1; ax <= Math.floor(x + r) + 1 && !near; ax++) for (var az = Math.floor(z - r) - 1; az <= Math.floor(z + r) + 1 && !near; az++) for (var ay = y0 - 1; ay <= y1 + 1 && !near; ay++) if (cellRemoved(ax, ay, az)) near = true;
              if (!near) res = true;
            }
          }
          if (!res) {
            for (var bx = Math.floor(x - r); bx <= Math.floor(x + r); bx++)
              for (var bz = Math.floor(z - r); bz <= Math.floor(z + r); bz++)
                for (var by = Math.floor(y + .5); by <= Math.floor(y + 1.55); by++)
                  if (cellAdded(bx, by, bz)) {
                    var nx = Math.max(bx, Math.min(x, bx + 1)), nz = Math.max(bz, Math.min(z, bz + 1));
                    if ((x - nx) * (x - nx) + (z - nz) * (z - nz) < r * r) return true;
                  }
          }
          return res;
        };
      }
      var groundWrap = function (name) {
        if (!map[name]) return;
        var og2 = map[name].bind(map);
        map[name] = function (x, z, y) {
          var h = og2.apply(null, arguments);
          if (!dirty()) return h;
          var ix = Math.floor(x), iz = Math.floor(z);
          if (h > -100 && cellRemoved(ix, Math.floor(h) - 1, iz)) {
            var yy = Math.floor(h) - 1;
            while (yy > -8 && !(S.solidCell(ix, yy, iz))) yy--;
            h = yy + 1;
          }
          var top = Math.floor((y == null ? h + 1 : y) + 1.01);
          for (var ay = top; ay >= Math.floor(h); ay--) if (cellAdded(ix, ay, iz) && ay + 1 > h && ay + 1 <= top + .01) { h = ay + 1; break; }
          return h;
        };
      };
      groundWrap('groundAt');
      if (map.heightAt && map.heightAt !== map.groundAt) {
        var oh2 = map.heightAt.bind(map);
        map.heightAt = function (x, z) { var h = oh2(x, z); if (!dirty()) return h; return map.groundAt ? map.groundAt(x, z, S.ctx.player.position.y) : h; };
      }
    }
    if (map.openDoor && !map.__editorDoorWrap) {
      map.__editorDoorWrap = true;
      var ood = map.openDoor.bind(map);
      map.openDoor = function (id) {
        var r = ood.apply(this, arguments);
        if (/^ed_/.test(id)) { var a = doc.customAssets.filter(function (q) { return 'ed_' + q.uid === id; })[0]; if (a) { a.open = true; refreshCollisionSets(); rebuildAssets(); } }
        return r;
      };
    }
    if (map.canMove && !S.voxel) { var ocm = map.canMove.bind(map); map.canMove = function (x, z, p) { if (!dirty()) return ocm(x, z, p); var pp = p && p.position ? p.position : p; return !map.blocked(x, z, pp && pp.y != null ? pp.y : S.ctx.player.position.y, .32); }; }
  }
  function hasRemovals() { return S && (Object.keys(S.removed).length > 0); }
  function dirty() { return S && (Object.keys(S.removed).length > 0 || Object.keys(S.added).length > 0); }
  function refreshCollisionSets() { fitRevision++; if (S) { S.removed = removedSet(); S.added = addedCells(); } }

  // ---------------------------------------------------------------- asset meshes
  function part(T, g, color, sx, sy, sz, x, y, z, opts) {
    var m = new T.Mesh(sharedBox(T), matFor(T, color, opts));
    m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.userData.editorOwned = true; g.add(m); return m;
  }
  function label(T, text, color, w, h) {
    try {
      var cv = D.createElement('canvas'); cv.width = 256; cv.height = 64; var x = cv.getContext('2d');
      x.fillStyle = 'rgba(12,12,14,.9)'; x.fillRect(0, 0, 256, 64);
      x.fillStyle = color || '#fff'; x.font = 'bold 34px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(text).toUpperCase().slice(0, 18), 128, 34);
      var t = new T.CanvasTexture(cv);
      var m = new T.Mesh(new T.PlaneGeometry(w || 1.4, h || .35), new T.MeshBasicMaterial({ map: t, transparent: true }));
      m.userData.editorOwned = true; return m;
    } catch (_) { return null; }
  }
  function perkDef(id) { for (var i = 0; i < PERKS.length; i++) if (PERKS[i].id === id || PERKS[i].legacy === id || PERKS[i].v2 === id) return PERKS[i]; return PERKS[0]; }

  function buildAsset(T, a) {
    var g = new T.Group(); g.userData.editorOwned = true; g.userData.uid = a.uid;
    var i;
    if (a.kind === 'build') {
      var M = MATERIALS[a.mat] || MATERIALS.marble;
      assetCells(Object.assign({}, a, { x: 0, y: 0, z: 0 })).forEach(function (c) {
        var b = blockMesh(T, c[0], c[1], c[2], M.color); if (M.glass) b.material = matFor(T, M.color, { glass: true }); g.add(b);
      });
    } else if (a.kind === 'basechunk') {
      assetCells(Object.assign({}, a, { x: 0, y: 0, z: 0 })).forEach(function (c) { g.add(blockMesh(T, c[0], c[1], c[2], a.color || 0x9a9a96)); });
    } else if (a.kind === 'perk') {
      var P = perkDef(a.id);
      // chunky vintage cabinet: black feet, coloured body, cream display window, crown top, side trim
      part(T, g, 0x151515, 1.7, .25, .95, 0, .12, .5);
      part(T, g, P.main, 1.6, 2.2, .9, 0, 1.35, .5);
      part(T, g, 0x1b1b1b, 1.7, .2, 1.0, 0, 2.55, .5);
      part(T, g, 0xf4ecd8, 1.1, .9, .06, 0, 1.75, .98);
      part(T, g, P.accent, .7, .5, .04, 0, 1.78, 1.02, { glow: true });
      part(T, g, 0x222222, .9, .35, .08, 0, .95, .97);
      part(T, g, 0xd8d8d8, .12, 2.2, .95, -.82, 1.35, .5);
      part(T, g, 0xd8d8d8, .12, 2.2, .95, .82, 1.35, .5);
      for (i = 0; i < 5; i++) part(T, g, P.accent, .22, .3 + (i === 2 ? .25 : 0), .22, -.6 + i * .3, 2.8 + (i === 2 ? .12 : 0), .5);
      var lp = label(T, P.name, '#ffffff', 1.3, .3); if (lp) { lp.position.set(0, 1.75, 1.05); g.add(lp); }
    } else if (a.kind === 'wallbuy') {
      var gd = wallGuns().filter(function (x) { return x.id === a.id; })[0] || { name: a.id, cost: a.cost || 500 };
      part(T, g, 0xe8e2d0, 1.5, .06, .04, 0, 1.0, .03);
      part(T, g, 0xe8e2d0, .1, .3, .04, -.45, .82, .03);
      part(T, g, 0xe8e2d0, 1.1, .12, .05, 0, 1.35, .03, { glow: true });
      var lw = label(T, gd.name, '#f4f0e0', 1.6, .4); if (lw) { lw.position.set(0, 1.75, .04); g.add(lw); }
      var lc = label(T, (a.cost || gd.cost) + ' PTS', '#f4f0e0', .9, .25); if (lc) { lc.position.set(0, 1.42, .05); g.add(lc); }
    } else if (a.kind === 'pap') {
      part(T, g, 0x2a2d31, 2.8, .3, 1.8, 0, .15, 0);
      part(T, g, 0x3c4046, 2.4, 2.4, 1.4, 0, 1.5, 0);
      part(T, g, 0x1a1c1f, 2.8, .3, 1.8, 0, 2.85, 0);
      part(T, g, 0x33e0ff, 1.0, 1.2, .1, 0, 1.6, .72, { glow: true });
      part(T, g, 0x555a60, .3, 2.6, .3, -1.3, 1.5, -.4);
      part(T, g, 0x555a60, .3, 2.6, .3, 1.3, 1.5, -.4);
      part(T, g, 0x33e0ff, .25, .25, 1.6, -1.3, 2.4, 0, { glow: true });
      part(T, g, 0x33e0ff, .25, .25, 1.6, 1.3, 2.4, 0, { glow: true });
      part(T, g, 0x6a7078, 2.6, .2, .2, 0, 3.3, -.6);
      part(T, g, 0x6a7078, .2, .6, .2, -1.2, 3.1, -.6);
      part(T, g, 0x6a7078, .2, .6, .2, 1.2, 3.1, -.6);
      var lq = label(T, 'PACK-A-PUNCH', '#7ff0ff', 1.8, .35); if (lq) { lq.position.set(0, 3.6, -.5); g.add(lq); }
    } else if (a.kind === 'box') {
      part(T, g, 0x6b4423, 1.8, .9, .95, 0, .45, .5);
      part(T, g, 0x7a4f2a, 1.8, .2, .95, 0, 1.0, .5);
      [-.8, .8].forEach(function (x) { part(T, g, 0x2b2b2b, .14, 1.12, .99, x, .55, .5); });
      part(T, g, 0x2b2b2b, 1.84, .12, .99, 0, .12, .5);
      var qm = label(T, '?', '#5ff4ff', .8, .8); if (qm) { qm.position.set(0, 2.0, .5); g.add(qm); }
    } else if (a.kind === 'playerspawn') {
      part(T, g, 0x33cc66, 1, .06, 1, .5, .03, .5, { glow: true });
    } else if (a.kind === 'zombiespawn') {
      part(T, g, 0xcc2222, 1, .06, 1, .5, .03, .5, { glow: true });
      part(T, g, 0x222222, .6, .8, .05, .5, .6, .5);
    } else if (a.kind === 'door') {
      for (i = 0; i < 8; i++) part(T, g, i % 2 ? 0x8a8e92 : 0x6e7276, 3, .45, .18, 0, .25 + i * .5, .5);
      part(T, g, 0x3a3d40, .2, 4, .26, -1.5, 2, .5);
      part(T, g, 0x3a3d40, .2, 4, .26, 1.5, 2, .5);
      var ld = label(T, (a.cost || 750) + ' PTS', '#ffe08a', 1.0, .3); if (ld) { ld.position.set(0, 2.2, .62); g.add(ld); }
    } else if (a.kind === 'window') {
      part(T, g, 0x050505, 2.4, 2.6, .1, 0, 1.3, 0);
      for (i = 0; i < 6; i++) { var pk = part(T, g, i % 2 ? 0x6a4a2e : 0x553a24, 2.6, .24, .08, 0, .3 + i * .4, .12); pk.rotation.z = (i % 2 ? .12 : -.1); }
    } else if (a.kind === 'prop') {
      if (a.id === 'counter') { part(T, g, 0x8a8e92, 3, 1, 1, 0, .5, .5); part(T, g, 0xe6e2da, 3.1, .1, 1.1, 0, 1.05, .5); }
      else if (a.id === 'cafetable') { part(T, g, 0xdddddd, 1, .08, 1, 0, .75, 0); part(T, g, 0x444444, .12, .75, .12, 0, .37, 0); [[1.1, 0], [-1.1, 0]].forEach(function (o) { part(T, g, 0x9a6a3a, .5, .08, .5, o[0], .45, o[1]); part(T, g, 0x9a6a3a, .5, .5, .08, o[0], .75, o[1] + (o[0] > 0 ? .25 : -.25)); part(T, g, 0x444444, .08, .45, .08, o[0], .22, o[1]); }); }
      else if (a.id === 'bchair') { part(T, g, 0x1a1a1a, .8, .2, .8, .5, .55, .5); part(T, g, 0x1a1a1a, .8, .9, .15, .5, 1.05, .15); part(T, g, 0xb8bcc0, .15, .45, .15, .5, .25, .5); part(T, g, 0xb8bcc0, .8, .06, .8, .5, .03, .5); }
      else if (a.id === 'shelf') { part(T, g, 0xf0f0ee, 3, 3, .5, 0, 1.5, .25); for (i = 0; i < 3; i++) part(T, g, 0x8fc6d8, 2.8, .06, .45, 0, .6 + i * .9, .3, { glass: true }); }
      else if (a.id === 'light') { part(T, g, 0xfff3d8, .9, .12, .3, .5, -.1, .5, { glow: true }); }
      else if (a.id === 'crate') { part(T, g, 0x9a6a3a, 1, 1, 1, .5, .5, .5); part(T, g, 0x6e4a26, 1.02, .1, 1.02, .5, .5, .5); }
      else if (a.id === 'barricade') { part(T, g, 0x9a9a96, 3, .6, .7, 0, .3, .5); part(T, g, 0x8e8e8a, 2.6, .4, .5, 0, .8, .5); }
      else if (a.id === 'rubble') { part(T, g, 0x6a6660, .8, .4, .7, -.3, .2, .2); part(T, g, 0x7a7670, .6, .3, .6, .4, .15, -.2); part(T, g, 0x5a5650, .5, .5, .5, .1, .25, .4); }
    }
    g.position.set(a.x, a.y, a.z);
    g.rotation.y = (a.rot || 0) * Math.PI / 2;
    return g;
  }

  function rebuildAssets() {
    if (!S || !S.group) return;
    var T = T3();
    while (S.assetGroup.children.length) S.assetGroup.remove(S.assetGroup.children[0]);
    S.assetMeshes = {};
    doc.customAssets.forEach(function (a) {
      if (a.kind === 'door' && a.open && !U.active) return;
      var g = buildAsset(T, a);
      if ((a.kind === 'playerspawn' || a.kind === 'zombiespawn') && !U.active) g.visible = false;
      S.assetGroup.add(g); S.assetMeshes[a.uid] = g;
    });
  }

  // ---------------------------------------------------------------- aiming
  function aimRay() {
    var c = S.ctx, T = c.THREE;
    var o = new T.Vector3(), d = new T.Vector3();
    c.camera.updateMatrixWorld(true);
    c.camera.getWorldPosition(o); c.camera.getWorldDirection(d);
    return { o: o, d: d.normalize() };
  }
  // DDA voxel march through effective solids; returns hit cell + face normal + placed uid if hit a placed asset
  function trace(maxDist) {
    var r = aimRay(), o = r.o, d = r.d;
    maxDist = maxDist || 14;
    var x = Math.floor(o.x), y = Math.floor(o.y), z = Math.floor(o.z);
    var sx = d.x > 0 ? 1 : -1, sy = d.y > 0 ? 1 : -1, sz = d.z > 0 ? 1 : -1;
    var tdx = Math.abs(1 / (d.x || 1e-9)), tdy = Math.abs(1 / (d.y || 1e-9)), tdz = Math.abs(1 / (d.z || 1e-9));
    var tmx = (sx > 0 ? x + 1 - o.x : o.x - x) * tdx, tmy = (sy > 0 ? y + 1 - o.y : o.y - y) * tdy, tmz = (sz > 0 ? z + 1 - o.z : o.z - z) * tdz;
    var n = [0, 0, 0], t = 0;
    var placed = placedCellOwner();
    for (var i = 0; i < 400 && t <= maxDist; i++) {
      var k = key(x, y, z);
      if (placed[k] != null || S.solidCell(x, y, z)) {
        return { cell: [x, y, z], normal: n, t: t, uid: placed[k] != null ? placed[k] : null, point: [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t] };
      }
      if (tmx < tmy && tmx < tmz) { x += sx; t = tmx; tmx += tdx; n = [-sx, 0, 0]; }
      else if (tmy < tmz) { y += sy; t = tmy; tmy += tdy; n = [0, -sy, 0]; }
      else { z += sz; t = tmz; tmz += tdz; n = [0, 0, -sz]; }
    }
    // nothing solid: aim at ground ahead
    return null;
  }
  function placedCellOwner() {
    var m = {};
    doc.customAssets.forEach(function (a) {
      if (a.kind === 'wallbuy' || a.kind === 'window' || a.kind === 'playerspawn' || a.kind === 'zombiespawn' || (a.kind === 'prop' && a.id === 'light')) { m[key(a.x, a.y, a.z)] = a.uid; if (a.kind === 'wallbuy' || a.kind === 'window') m[key(a.x, a.y + 1, a.z)] = a.uid; return; }
      assetCells(a).forEach(function (c) { m[key(c[0], c[1], c[2])] = a.uid; });
    });
    return m;
  }
  function findAsset(uid) { for (var i = 0; i < doc.customAssets.length; i++) if (doc.customAssets[i].uid === uid) return doc.customAssets[i]; return null; }

  function placementFor(hit) {
    if (!hit) return null;
    var n = hit.normal, c = hit.cell;
    var px = c[0] + n[0], py = c[1] + n[1], pz = c[2] + n[2];
    var a = { kind: tool.sel.kind, id: tool.sel.id, x: px, y: py, z: pz, rot: tool.rot, mat: tool.mat };
    if (a.kind === 'wallbuy' || a.kind === 'window') {
      if (n[1] !== 0) return null;
      a.x = c[0] + n[0]; a.y = c[1]; a.z = c[2] + n[2];
      a.rot = n[2] === 1 ? 0 : n[0] === -1 ? 1 : n[2] === -1 ? 2 : 3;
      a.wall = c.slice();
    }
    if (tool.held && !tool.held.base) {
      var heldAsset = findAsset(tool.held.uid);
      if (heldAsset && (heldAsset.kind === 'build' || heldAsset.kind === 'basechunk')) a = Object.assign({}, heldAsset, { x: px, y: py, z: pz });
    }
    if (!tool.held && tool.sel.kind === 'build' && Array.isArray(tool.sel.cells)) a.cells = clone(tool.sel.cells);
    if (tool.sel.cost) a.cost = tool.sel.cost;
    if (tool.sel.gunId) a.gunId = tool.sel.gunId;
    if (hit && (a.kind === 'build' || a.kind === 'basechunk')) fitPlacement(a, hit);
    return a;
  }
  function blockedCells428(a, ignoreUid) {
    var cells = assetCells(a), owners = placedCellOwner(), n = 0;
    for (var i = 0; i < cells.length; i++) {
      var k = key(cells[i][0], cells[i][1], cells[i][2]);
      if (S.solidCell(cells[i][0], cells[i][1], cells[i][2])) { n++; continue; }
      if (owners[k] != null && owners[k] !== ignoreUid) n++;
    }
    return n;
  }
  function validPlacement(a) {
    if (!a) return false;
    if (a.kind === 'build' || a.kind === 'basechunk') return blockedCells428(a, a.uid) === 0;
    return true;
  }
  /* Multi-cell shapes are centred on the target cell. Slide the whole shape into nearby free space;
     if the space itself is too small, keep the connected part that fits around existing geometry.
     The preview uses this same result, so the player sees exactly what will be placed. */
  var fitRevision = 0, fitCache = null;
  function fitPlacement(a, hit) {
    if (validPlacement(a)) return a;
    var cacheKey = JSON.stringify([a.kind, a.id, a.x, a.y, a.z, a.rot || 0, a.uid || '', a.cells || null, hit.cell, hit.normal, !!(tool.held)]);
    if (fitCache && fitCache.session === S && fitCache.doc === doc && fitCache.revision === fitRevision && fitCache.key === cacheKey) {
      var cached = fitCache.result;
      a.x = cached.x; a.y = cached.y; a.z = cached.z;
      if (cached.cut) a.cells = clone(cached.cells);
      return a;
    }
    var n = hit.normal || [0, 1, 0], ox = a.x, oy = a.y, oz = a.z, cands = [], i, dx, dy, dz;
    var owners = placedCellOwner(), occupied = new Map();
    function blocked(x, y, z) {
      var k = key(x, y, z);
      if (occupied.has(k)) return occupied.get(k);
      var b = !!S.solidCell(x, y, z) || (owners[k] != null && owners[k] !== a.uid);
      occupied.set(k, b); return b;
    }
    var original = a.kind === 'build' ? (Array.isArray(a.cells) ? a.cells : (SHAPES[a.id] || SHAPES.block).cells) : (a.cells || []);
    var rotated = original.map(function (c) { return rotCell(c, a.rot || 0); });
    function fullFree(x, y, z) {
      for (var j = 0; j < rotated.length; j++) if (blocked(x + rotated[j][0], y + rotated[j][1], z + rotated[j][2])) return false;
      return true;
    }
    function finish() {
      fitCache = { session: S, doc: doc, revision: fitRevision, key: cacheKey, result: { x: a.x, y: a.y, z: a.z, cut: !!arguments[0], cells: arguments[0] ? clone(a.cells) : null } };
      return a;
    }
    if (n[1] === 0) {
      var tx = n[0] !== 0 ? 0 : 1, tz = n[2] !== 0 ? 0 : 1;
      for (var out = 0; out <= 4; out++) for (var lat = -3; lat <= 3; lat++) for (var up = 0; up <= 2; up++) {
        if (!out && !lat && !up) continue;
        cands.push([n[0] * out + tx * lat, up, n[2] * out + tz * lat, out * 1.0 + Math.abs(lat) * 1.2 + up * 1.5]);
      }
    } else {
      for (dx = -3; dx <= 3; dx++) for (dz = -3; dz <= 3; dz++) for (dy = 0; dy <= 1; dy++) {
        if (!dx && !dz && !dy) continue;
        cands.push([dx, n[1] < 0 ? -dy : dy, dz, Math.abs(dx) + Math.abs(dz) + dy * 2.5]);
      }
    }
    cands.sort(function (p, q) { return p[3] - q[3]; });
    for (i = 0; i < cands.length; i++) {
      a.x = ox + cands[i][0]; a.y = oy + cands[i][1]; a.z = oz + cands[i][2];
      if (!fullFree(a.x, a.y, a.z)) continue;
      if (n[1] !== 0) {
        var keep = false;
        for (var j = 0; j < rotated.length; j++) if (a.x + rotated[j][0] === ox && a.z + rotated[j][2] === oz) { keep = true; break; }
        if (!keep) continue;
      }
      return finish();
    }
    a.x = ox; a.y = oy; a.z = oz;
    if (a.kind !== 'build' || original.length <= 1) return finish();

    // Build the reachable free area around the aim point so trimming cannot put blocks through a wall.
    var reach = reachableArea();
    function reachableArea() {
      var found = new Set(), queue = [];
      if (!blocked(ox, oy, oz)) { found.add(key(ox, oy, oz)); queue.push([ox, oy, oz]); }
      var dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
      for (var qi = 0; qi < queue.length; qi++) {
        var p0 = queue[qi];
        for (var di = 0; di < dirs.length; di++) {
          var x = p0[0] + dirs[di][0], y = p0[1] + dirs[di][1], z = p0[2] + dirs[di][2];
          var rx = x - ox, ry = y - oy, rz = z - oz;
          if (Math.abs(rx) > 6 || Math.abs(rz) > 6 || ry < -4 || ry > 6) continue;
          if ((n[0] || n[2]) && rx * n[0] + rz * n[2] < 0) continue;
          var kk = key(x, y, z);
          if (found.has(kk) || blocked(x, y, z)) continue;
          found.add(kk); queue.push([x, y, z]);
        }
      }
      return found;
    }
    // Lower stairs, walls and pillars from an eye-level wall hit to the floor, without crossing a floor.
    var lower = 0;
    if (n[1] === 0 && (n[0] !== 0 || n[2] !== 0) && !blocked(ox, oy, oz)) {
      while (lower < 4 && !blocked(ox, oy - lower - 1, oz)) lower++;
    }
    var standing = a.id === 'stairs' || a.id === 'wall' || a.id === 'tallwall' || a.id === 'pillar' || a.id === 'cover';
    if (standing && lower) {
      var down = [];
      for (dy = -lower; dy < 0; dy++) for (dx = -3; dx <= 3; dx++) for (dz = -3; dz <= 3; dz++) {
        var outward = dx * n[0] + dz * n[2];
        if (outward < 0 || Math.abs(dx) + Math.abs(dz) > 4) continue;
        var grounded = blocked(ox + dx, oy + dy - 1, oz + dz);
        down.push([dx, dy, dz, Math.abs(dx) + Math.abs(dz) + Math.abs(dy) * .6 + (grounded ? 0 : 3)]);
      }
      down.sort(function (p, q) { return p[3] - q[3]; });
      for (i = 0; i < down.length; i++) {
        var q = down[i];
        if (!fullFree(ox + q[0], oy + q[1], oz + q[2])) continue;
        if (!connectedToTarget(q, originalIndexes(original))) continue;
        a.x = ox + q[0]; a.y = oy + q[1]; a.z = oz + q[2];
        return finish();
      }
    }

    function originalIndexes(list) { return list.map(function (_, idx) { return idx; }); }

    function connectedToTarget(off, indexes) {
      // A complete piece must extend back toward the aimed spot.
      for (var ci = 0; ci < indexes.length; ci++) {
        var rc = rotated[indexes[ci]];
        var x = ox + off[0] + rc[0], y = oy + off[1] + rc[1], z = oz + off[2] + rc[2];
        if (reach.has(key(x,y,z)) && x === ox && z === oz && (y === oy || (y < oy && y >= oy - lower))) return true;
      }
      // Allow adjacency to the targeted surface or the lowered target column.
      for (var ci2 = 0; ci2 < indexes.length; ci2++) {
        var r2 = rotated[indexes[ci2]];
        var x2 = ox + off[0] + r2[0], y2 = oy + off[1] + r2[1], z2 = oz + off[2] + r2[2];
        if (!reach.has(key(x2,y2,z2))) continue;
        if (Math.abs(x2-ox) + Math.abs(z2-oz) <= 1 && y2 <= oy && y2 >= oy-lower) return true;
      }
      return false;
    }

    // Moving an existing piece must preserve that piece exactly.
    if (tool.held) return finish();

    var levels = [0];
    if (standing && lower) {
      for (dy = -1; dy >= -lower; dy--) levels.push(dy);
    }
    var best = null;
    function trimAt(x, y, z, anchorY) {
      var available = new Map();
      for (var ti = 0; ti < rotated.length; ti++) {
        var rr = rotated[ti], wx = x + rr[0], wy = y + rr[1], wz = z + rr[2], wk = key(wx, wy, wz);
        if ((n[0] || n[2]) && (wx-ox)*n[0] + (wz-oz)*n[2] < 0) continue;
        if (reach.has(wk)) available.set(wk, { idx: ti, w: [wx, wy, wz] });
      }
      var start = null, bestDist = Infinity;
      available.forEach(function (v) {
        var dist = Math.abs(v.w[0]-ox) + Math.abs(v.w[2]-oz) + Math.abs(v.w[1]-anchorY);
        if (dist < bestDist) { bestDist = dist; start = v; }
      });
      if (!start || bestDist > 1) return null;
      var queue = [start], seen = new Set([key(start.w[0],start.w[1],start.w[2])]);
      var dirs2 = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
      for (var qi2=0; qi2<queue.length; qi2++) {
        var w = queue[qi2].w;
        for (var d2=0; d2<dirs2.length; d2++) {
          var nk=key(w[0]+dirs2[d2][0],w[1]+dirs2[d2][1],w[2]+dirs2[d2][2]);
          if (!seen.has(nk) && available.has(nk)) { seen.add(nk); queue.push(available.get(nk)); }
        }
      }
      return queue.map(function(v){return original[v.idx].slice();});
    }
    levels.forEach(function (ly) {
      for (var lx=-1; lx<=1; lx++) for (var lz=-1; lz<=1; lz++) {
        if ((n[0] || n[2]) && lx*n[0]+lz*n[2] < 0) continue;
        var cut=trimAt(ox+lx,oy+ly,oz+lz,oy+ly);
        if (!cut || cut.length < 2) continue;
        var ground=blocked(ox+lx,oy+ly-1,oz+lz);
        // Prefer a piece that includes the aimed cell, then the largest connected usable piece.
        var includesAnchor = false;
        for (var ci=0;ci<cut.length;ci++) {
          var cr=rotCell(cut[ci],a.rot||0);
          if(ox+lx+cr[0]===ox && oz+lz+cr[2]===oz && oy+ly+cr[1]===oy+ly){includesAnchor=true;break;}
        }
        var score=cut.length / original.length * 10 - (Math.abs(lx)+Math.abs(lz))*1.5 + (includesAnchor?1:0);
        if (standing && ly<0 && ground) score+=3;
        if (!standing) score-=Math.abs(ly);
        else if(ly<0&&!ground)score-=2;
        // Penalise pieces that enclose the player camera.
        var camPos=S.ctx.camera.getWorldPosition(new S.ctx.THREE.Vector3());
        for(var pi=0;pi<cut.length;pi++){
          var pc=rotCell(cut[pi],a.rot||0);
          if(ox+lx+pc[0]===Math.floor(camPos.x)&&oy+ly+pc[1]===Math.floor(camPos.y)&&oz+lz+pc[2]===Math.floor(camPos.z)){score-=4;break;}
        }
        if(!best||score>best.score)best={x:ox+lx,y:oy+ly,z:oz+lz,cells:cut,score:score};
      }
    });
    if(best){a.x=best.x;a.y=best.y;a.z=best.z;a.cells=best.cells;return finish(true);}
    return finish();
  }

  // ---------------------------------------------------------------- actions
  function commit(before) { pushUndo(before); refreshCollisionSets(); rebuildAssets(); refreshBaseVisuals(); autosave(); updateHud(); }
  function newUid() { return 'e' + (doc.nextUid++); }

  function place() {
    if (tool.held) return dropHeld();
    var hit = trace(); var a = placementFor(hit);
    if (!validPlacement(a)) { flash('BLOCKED'); return false; }
    var before = snapshot();
    a.uid = newUid(); doc.customAssets.push(a); commit(before); if (a.kind === 'build' && Array.isArray(a.cells) && SHAPES[a.id] && a.cells.length < SHAPES[a.id].cells.length) flash('FITTED TO SPACE'); return true;
  }
  function dropHeld() {
    var h = tool.held, hit = trace();
    var before = h.before;
    if (h.base) {
      if (!hit) { tool.held = null; return false; }
      var n = hit.normal, c = hit.cell;
      h.rec.x = c[0] + n[0] - h.min[0]; h.rec.y = c[1] + n[1] - h.min[1]; h.rec.z = c[2] + n[2] - h.min[2];
      // store relative to original min so cells land on target
      h.rec.x = c[0] + n[0]; h.rec.y = n[1] < 0 ? c[1] - 1 - (h.max[1] - h.min[1]) : c[1] + n[1]; h.rec.z = c[2] + n[2];
      h.rec.x -= 0; 
      doc.movedBaseProps.push(h.rec);
    } else {
      var a = findAsset(h.uid); if (!a) { tool.held = null; return false; }
      var p = placementFor(hit);
      if (p) {
        var trial = Object.assign({}, a, { x: p.x, y: p.y, z: p.z });
        if (a.kind === 'wallbuy' || a.kind === 'window') { trial.rot = p.rot; trial.wall = p.wall; }
        if ((trial.kind === 'build' || trial.kind === 'basechunk') && !validPlacement(trial)) { flash('BLOCKED'); return false; }
        a.x = trial.x; a.y = trial.y; a.z = trial.z;
        if (a.kind === 'wallbuy' || a.kind === 'window') { a.rot = p.rot; a.wall = p.wall; }
      } else { flash('AIM AT A SURFACE'); return false; }
    }
    tool.held = null; commit(before); return true;
  }
  function grab() {
    if (tool.held) return dropHeld();
    var hit = trace(); if (!hit) return false;
    var before = snapshot();
    if (hit.uid != null) {
      var a = findAsset(hit.uid); if (!a) return false;
      tool.held = { uid: a.uid, before: before };
      flash('HOLDING ' + (a.name || a.id).toUpperCase());
      return true;
    }
    var cells = cellsForZap(hit, tool.zapSize === 'block' ? 'prop' : tool.zapSize);
    return liftBase(cells, hit, before);
  }
  function liftBase(cells, hit, before) {
    if (!cells.length) return false;
    var mn = [Infinity, Infinity, Infinity];
    cells.forEach(function (c) { for (var i = 0; i < 3; i++) mn[i] = Math.min(mn[i], c[i]); });
    var rel = cells.map(function (c) { return [c[0] - mn[0], c[1] - mn[1], c[2] - mn[2], c[3]]; });
    doc.hiddenBaseProps.push({ key: 'lift' + doc.nextUid, cells: cells.map(function (c) { return [c[0], c[1], c[2]]; }) });
    var rec = { key: 'moved' + (doc.nextUid++), x: mn[0], y: mn[1], z: mn[2], rot: 0, cells: rel, color: 0x9a9a96 };
    // convert to a movable custom asset so it behaves like any placed prop
    doc.customAssets.push({ uid: newUid(), kind: 'basechunk', id: 'basechunk', name: 'Shopping Centre Prop', x: mn[0], y: mn[1], z: mn[2], rot: 0, cells: rel });
    var uid = doc.customAssets[doc.customAssets.length - 1].uid;
    tool.held = { uid: uid, before: before };
    refreshCollisionSets(); rebuildAssets(); refreshBaseVisuals();
    return true;
  }
  function rotate() {
    if (tool.held) {
      if (tool.held.base) tool.held.rec.rot = ((tool.held.rec.rot || 0) + 1) % 4;
      else { var a = findAsset(tool.held.uid); if (a) a.rot = ((a.rot || 0) + 1) % 4; rebuildAssets(); }
      return true;
    }
    var hit = trace();
    if (tool.mode !== 'place' && hit && hit.uid != null) {
      var before = snapshot(); var b = findAsset(hit.uid); b.rot = ((b.rot || 0) + 1) % 4; commit(before); return true;
    }
    tool.rot = (tool.rot + 1) % 4; updateHud(); return true;
  }
  function cloneSel() {
    var hit = trace(); if (!hit) return false;
    if (hit.uid != null) {
      var a = findAsset(hit.uid);
      tool.sel = { kind: a.kind, id: a.id, name: a.name || a.id, cost: a.cost, gunId: a.gunId, cells: a.cells ? clone(a.cells) : undefined };
      tool.rot = a.rot || 0; if (a.mat) tool.mat = a.mat;
    } else {
      var bid = baseBlockId(hit.cell[0], hit.cell[1], hit.cell[2]);
      var mat = 'concrete';
      Object.keys(MATERIALS).forEach(function (m) { if (MATERIALS[m].block === bid) mat = m; });
      tool.sel = { kind: 'build', id: 'block', name: 'Single Block' }; tool.mat = mat;
    }
    tool.mode = 'place'; flash('CLONED ' + (tool.sel.name || tool.sel.id).toUpperCase()); updateHud(); return true;
  }
  function zap() {
    var hit = trace(); if (!hit) return false;
    var before = snapshot();
    if (hit.uid != null) {
      doc.customAssets = doc.customAssets.filter(function (a) { return a.uid !== hit.uid; });
      commit(before); return true;
    }
    var cells = cellsForZap(hit, tool.zapSize);
    if (tool.zapSize === 'prop') doc.hiddenBaseProps.push({ key: 'zap' + (doc.nextUid++), cells: cells.map(function (c) { return [c[0], c[1], c[2]]; }) });
    else cells.forEach(function (c) { doc.removedBlocks.push([c[0], c[1], c[2]]); });
    commit(before); return true;
  }
  function fire() {
    if (!U.active) return false;
    if (drawerOpen || menuOpen) closePanels();
    if (tool.held) return dropHeld();
    switch (tool.mode) {
      case 'place': return place();
      case 'grab': return grab();
      case 'delete': return zap();
      case 'clone': return cloneSel();
      case 'rotate': return rotate();
    }
    return false;
  }
  function undo() {
    if (tool.held) { doc = normalize(JSON.parse(tool.held.before)); tool.held = null; }
    else if (undoStack.length) { redoStack.push(snapshot()); doc = normalize(JSON.parse(undoStack.pop())); }
    else return false;
    refreshCollisionSets(); rebuildAssets(); refreshBaseVisuals(); autosave(); updateHud(); return true;
  }
  function redo() {
    if (!redoStack.length) return false;
    undoStack.push(snapshot()); doc = normalize(JSON.parse(redoStack.pop()));
    refreshCollisionSets(); rebuildAssets(); refreshBaseVisuals(); autosave(); updateHud(); return true;
  }

  // ---------------------------------------------------------------- gameplay wiring
  function VP0() { var P = W.__glxZombiesV2Parts; return P && P.DATA && P.DATA.PERKS; }
  function applyLayout(c, strip) {
    var L = c.layout; if (!L) return;
    var perks = doc.customAssets.filter(function (a) { return a.kind === 'perk'; });
    var walls = doc.customAssets.filter(function (a) { return a.kind === 'wallbuy'; });
    var boxes = doc.customAssets.filter(function (a) { return a.kind === 'box'; });
    var pap = doc.customAssets.filter(function (a) { return a.kind === 'pap'; })[0];
    var doors = doc.customAssets.filter(function (a) { return a.kind === 'door'; });
    var wins = doc.customAssets.filter(function (a) { return a.kind === 'window'; });
    var psp = doc.customAssets.filter(function (a) { return a.kind === 'playerspawn'; })[0];
    var zsp = doc.customAssets.filter(function (a) { return a.kind === 'zombiespawn'; });
    var ry = function (a) { return (a.rot || 0) * Math.PI / 2; };
    if (strip) {
      var vp = {};
      PERKS.forEach(function (p) { vp[p.v2] = { x: FAR, y: FAR, z: FAR, ry: 0, zone: 'start' }; });
      var V2 = W.__glxZombiesV2;
      var PD = (V2 && V2.data && V2.data.PERKS) || (VP0() ); if (PD) Object.keys(PD).forEach(function (id) { if (!vp[id]) vp[id] = { x: FAR, y: FAR, z: FAR, ry: 0, zone: 'start' }; });
      perks.forEach(function (a) { var p = perkDef(a.id); vp[p.v2] = { x: a.x + .5, y: a.y, z: a.z + .5, ry: ry(a), zone: 'start' }; });
      L.v2Perks = vp;
      L.perks = perks.map(function (a) { var p = perkDef(a.id); return { id: p.id, name: p.name, cost: p.cost, x: a.x + .5, y: a.y, z: a.z + .5, ry: ry(a) }; });
      L.perkMachines = L.perks;
      L.v2Wallbuys = walls.map(function (a) { return { id: 'ed_' + a.uid, gun: a.id, x: a.x + .5, y: a.y, z: a.z + .5, ry: ry(a), cost: a.cost, snap: false, zone: 'start' }; });
      L.wallbuys = walls.map(function (a) { return { id: 'ed_' + a.uid, gun: a.gunId || 212, x: a.x + .5, y: a.y, z: a.z + .5, cost: a.cost || 500 }; });
      if (boxes.length) {
        var bs = boxes.map(function (a) { return { id: 'ed_' + a.uid, x: a.x + .5, y: a.y, z: a.z + .5, ry: ry(a), zone: 'start' }; });
        L.v2BoxSpots = bs; L.mysteryBoxes = bs; L.mysteryBoxSpots = bs;
      } else {
        L.v2BoxSpots = [{ id: 'ed_nobox', x: FAR, y: FAR, z: FAR, ry: 0, zone: 'start' }];
        L.mysteryBoxes = L.v2BoxSpots; L.mysteryBoxSpots = L.v2BoxSpots;
      }
      if (pap) { L.v2Pap = { x: pap.x + .5, y: pap.y, z: pap.z + .5, ry: ry(pap), zone: 'start' }; L.packAPunch = L.v2Pap; }
      else { L.v2Pap = { x: FAR, y: FAR, z: FAR, ry: 0, zone: 'start' }; }
    }
    if (doors.length) {
      L.doors = (L.doors || []).concat(doors.map(function (a) { return { id: 'ed_' + a.uid, name: 'Shutter', x: a.x + .5, y: a.y, z: a.z + .5, cost: a.cost || 750, along: ((a.rot || 0) % 2) ? 'z' : 'x', width: 3, zone: 'start', zoneFrom: 'start', zoneTo: 'start', editor: true }; }));
      L.v2Doors = (L.v2Doors || []).concat(doors.map(function (a) { return 'ed_' + a.uid; }));
      doors.forEach(function (a) { if (c.map && c.map.doors) c.map.doors['ed_' + a.uid] = { open: false, data: { id: 'ed_' + a.uid } }; });
    }
    if (wins.length || zsp.length) {
      var bl = wins.map(function (a) {
        var r = a.rot || 0, nx = r === 1 ? -1 : r === 3 ? 1 : 0, nz = r === 0 ? 1 : r === 2 ? -1 : 0;
        return { id: 'ed_' + a.uid, x: a.x + .5, y: a.y, z: a.z + .5, nx: nx, nz: nz, zone: 'start', width: 2.4, inside: 1.25, outside: 1.6 };
      });
      zsp.forEach(function (a) { bl.push({ id: 'ed_' + a.uid, x: a.x + .5, y: a.y, z: a.z + .5, nx: 0, nz: 1, zone: 'start', width: 2.4, inside: 0, outside: 0 }); });
      L.v2Barriers = bl;
    }
    if (psp && c.map) { c.map.spawn = { position: [psp.x + .5, psp.y, psp.z + .5], yaw: ry(psp) }; L.spawn = { x: psp.x, y: psp.y, z: psp.z }; }
    L.editorAssets = doc.customAssets.map(function (a) { return { uid: a.uid, kind: a.kind, id: a.id, x: a.x, y: a.y, z: a.z, rot: a.rot || 0 }; });
  }

  function stripVoxelDefaults() {
    if (!S.voxel) return;
    var api = S.ctx.shared.skulpter;
    var add = function (x0, x1, y0, y1, z0, z1) { for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) doc.removedBlocks.push([x, y, z]); };
    (api.perkMachines || []).forEach(function (p) { add(Math.floor(p.x) - 1, Math.floor(p.x) + 2, Math.floor(p.y), Math.floor(p.y) + 3, Math.floor(p.z) - 1, Math.floor(p.z) + 1); });
    if (api.packAPunch) { var p = api.packAPunch; add(Math.floor(p.x) - 2, Math.floor(p.x) + 2, Math.floor(p.y), Math.floor(p.y) + 5, Math.floor(p.z) - 2, Math.floor(p.z) + 1); }
    (api.mysteryBoxSpots || []).forEach(function (b) { add(Math.floor(b.x) - 1, Math.floor(b.x) + 1, Math.floor(b.y), Math.floor(b.y) + 2, Math.floor(b.z) - 1, Math.floor(b.z) + 1); });
  }

  function hideDefaults(c) {
    var seen = [];
    try {
      var props = c.models && c.models.props ? c.models.props() : null;
      if (props) Object.keys(props).forEach(function (k) {
        var p = props[k]; if (!p || !p.object) return;
        if (/^(box|pap)$/.test(k) || /jug|speed|revive|double|stamin|perk/i.test(k)) { p.object.visible = false; if (p.collider) p.collider.disabled = true; seen.push(k); }
      });
    } catch (_) {}
    c.scene.traverse(function (o) { if (/^glx-v2-wallbuy-/.test(o.name || '') && !/^glx-v2-wallbuy-ed_/.test(o.name)) o.visible = false; });
    return seen;
  }

  // ---------------------------------------------------------------- session hooks
  var wrapped = [];
  function useCustom() { return ls(LS_USE) === '1' && !!loadDoc(); }
  function wrapModules() {
    var Z = W.__glxZombies; if (!Z || !Z.getModule || U.disabled) return false;
    var sk = Z.getModule('skulpter'), bz = Z.getModule('bugz');
    if (!sk || !bz) return false;
    if (sk.__editorWrapped) return true;
    var sInit = sk.init, bInit = bz.init, bStart = bz.start, bUpdate = bz.update, bDispose = bz.dispose;
    sk.__editorWrapped = true;
    sk.init = async function (c) {
      var r = sInit ? await sInit.apply(this, arguments) : undefined;
      try { onMapReady(c); } catch (e) { U.err = 'map: ' + (e && e.stack || e); }
      return r;
    };
    bz.init = async function (c) {
      try { if (S && S.ctx === c) applyLayout(c, U.editorSession || (useCustom() && doc.stripDefaults)); } catch (e) { U.err = 'layout: ' + e; }
      return bInit ? bInit.apply(this, arguments) : undefined;
    };
    bz.start = function (c) {
      var r = bStart ? bStart.apply(this, arguments) : undefined;
      try { if (U.editorSession) { suppress(c); beginEditor(c); } else if (S) { hideEditorOnly(); } } catch (e) { U.err = 'start: ' + e; }
      return r;
    };
    bz.update = function (c, dt, t) {
      if (U.editorSession && S) {
        suppress(c);
        var r = bUpdate ? bUpdate.apply(this, arguments) : undefined;
        try { tickEditor(c, dt || 0.016); } catch (e) { U.err = 'tick: ' + e; }
        suppress(c);
        return r;
      }
      return bUpdate ? bUpdate.apply(this, arguments) : undefined;
    };
    bz.dispose = function () { try { endSession(); } catch (_) {} return bDispose ? bDispose.apply(this, arguments) : undefined; };
    wrapped.push(function () { sk.init = sInit; bz.init = bInit; bz.start = bStart; bz.update = bUpdate; bz.dispose = bDispose; sk.__editorWrapped = false; });
    return true;
  }
  /* v1.2.428: zombies are OFF by default in the editor. The live zombie list is c.game.zombies and the
     spawn counters live inside the gameplay module, so block the spawn entry points instead. */
  var zombOn = false;
  U.zombiesOn = false;
  function liveZombies(c) { return (c && c.game && c.game.zombies) || []; }
  function hookSpawns(c) {
    var G = c && c.gameplay; if (!G) return;
    var v2 = G.v2;
    if (v2 && typeof v2.spawnNext === 'function' && !v2.__edSpawn428) {
      v2.__edSpawn428 = v2.spawnNext;
      v2.spawnNext = function () { if (U.editorSession && !zombOn) return null; return v2.__edSpawn428.apply(this, arguments); };
    }
    if (typeof G.spawnZombie === 'function' && !G.__edSpawn428) {
      G.__edSpawn428 = G.spawnZombie;
      G.spawnZombie = function () { if (U.editorSession && !zombOn) return null; return G.__edSpawn428.apply(this, arguments); };
    }
  }
  function clearZombies(c) {
    var zs = liveZombies(c);
    if (!zs.length) return;
    try { if (c.gameplay && c.gameplay.killAll) c.gameplay.killAll(); } catch (_) {}
    for (var i = zs.length - 1; i >= 0; i--) {
      var z = zs[i];
      if (z && z.root) { z.root.visible = false; if (z.root.parent) z.root.parent.remove(z.root); }
      zs.splice(i, 1);
    }
  }
  function suppress(c) {
    if (!U.editorSession || zombOn) return;
    hookSpawns(c);
    clearZombies(c);
  }
  function setZombies(on) {
    zombOn = !!on; U.zombiesOn = zombOn;
    var c = S && S.ctx;
    if (c) {
      hookSpawns(c);
      if (!zombOn) clearZombies(c);
      else { try { if (c.gameplay && c.gameplay.startRound) c.gameplay.startRound(1); } catch (_) {} }
    }
    flash(zombOn ? 'ZOMBIES: ON (TEST ROUND)' : 'ZOMBIES: OFF');
    syncUI();
    return zombOn;
  }
  function onMapReady(c) {
    var editor = !!U.pendingEditor || q('zombiesEditor');
    var custom = !editor && useCustom();
    U.pendingEditor = null;
    if (!editor && !custom) { S = null; return; }
    if (editor) { var saved = loadDoc(); if (saved) doc = saved; if (U.editorBase) doc.baseMap = U.editorBase; zombOn = false; U.zombiesOn = false; undoStack.length = 0; redoStack.length = 0; }
    else { doc = loadDoc() || doc; }
    var T = c.THREE;
    S = { ctx: c, group: new T.Group(), voxel: false };
    S.group.name = 'glx-zombies-editor'; S.group.userData.editorOwned = true;
    S.assetGroup = new T.Group(); S.assetGroup.userData.editorOwned = true; S.group.add(S.assetGroup);
    c.scene.add(S.group);
    S.voxel = !!(c.shared && c.shared.skulpter && typeof c.shared.skulpter.getLocal === 'function' && c.map && c.map.object && /Clydebank/i.test(c.map.object.name || ''));
    U.editorSession = editor;
    installCollision();
    if ((editor || custom) && doc.stripDefaults && S.voxel && !doc.__strippedVoxel) { stripVoxelDefaults(); doc.__strippedVoxel = true; }
    if (doc.baseMap === 'blank' && editor) blankCanvas(c);
    refreshCollisionSets();
    rebuildAssets();
    refreshBaseVisuals();
    if (editor || doc.stripDefaults) hideDefaults(c);
    U.customApplied = custom;
  }
  function blankCanvas(c) {
    var root = c.map && c.map.object; if (root) root.visible = false;
    var T = c.THREE, g = new T.Group(); g.userData.editorOwned = true;
    var m = new T.Mesh(new T.BoxGeometry(80, 1, 80), matFor(T, 0x9a9a96)); m.position.set(0, -0.5, 0); m.userData.editorOwned = true; g.add(m);
    S.group.add(g);
  }
  function hideEditorOnly() {}
  function endSession() {
    if (!S) return;
    removeUI();
    if (S.group && S.group.parent) S.group.parent.remove(S.group);
    if (S.gun && S.gun.parent) S.gun.parent.remove(S.gun);
    restoreFire();
    S = null; U.active = false; U.editorSession = false; fly = false; tool.held = null;
  }

  // ---------------------------------------------------------------- editor runtime
  var origFire = null;
  function beginEditor(c) {
    if (!S) return;
    U.active = true;
    if (c.guns && c.guns.fire && !origFire) { origFire = c.guns.fire; c.guns.fire = function () { if (U.active) { fire(); return false; } return origFire.apply(this, arguments); }; }
    hideViewGuns(c, true);
    makeToolGun(c);
    buildUI();
    hideDefaults(c);
  }
  function restoreFire() { if (origFire && S && S.ctx.guns) S.ctx.guns.fire = origFire; origFire = null; }
  function hideViewGuns(c, hide) {
    try { Object.keys(c.viewmodels || {}).forEach(function (k) { var v = c.viewmodels[k]; if (v && v.holder) { if (hide) { v.holder.__edVis = v.holder.visible; v.holder.visible = false; } else if (v.holder.__edVis != null) v.holder.visible = v.holder.__edVis; } }); } catch (_) {}
  }
  function makeToolGun(c) {
    var T = c.THREE, g = new T.Group(); g.name = 'glx-editor-zapgun';
    part(T, g, 0x2b2f36, .16, .18, .5, 0, 0, -.2);
    part(T, g, 0x1a1c20, .1, .26, .12, 0, -.18, -.02);
    part(T, g, 0x33e0ff, .1, .1, .3, 0, .02, -.55, { glow: true });
    part(T, g, 0xffb02a, .2, .06, .12, 0, .12, -.35, { glow: true });
    part(T, g, 0x8a8e92, .22, .22, .06, 0, 0, -.42);
    g.position.set(.32, -.28, -.55);
    c.viewCamera.add(g); S.gun = g;
    var bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0, 0, -1], 3));
    var beam = new T.Line(bg, new T.LineBasicMaterial({ color: 0x33e0ff, transparent: true, opacity: .9 }));
    beam.frustumCulled = false; c.scene.add(beam); S.beam = beam; S.group.add(beam);
    var ghost = new T.Group(); S.group.add(ghost); S.ghost = ghost;
  }
  function tickEditor(c, dt) {
    if (!U.active) return;
    hideViewGuns(c, true);
    if (fly) {
      var p = c.player, i = c.input || {};
      var up = (i.jump ? 1 : 0) - ((p.crouching && !flyDown) || flyDown ? 1 : 0);
      p.vy = 0; p.grounded = false; p.position.y += (up * 5 + flyAxis * 5) * dt;
    }
    // ghost + beam
    var hit = trace();
    tool.target = hit;
    var T = c.THREE;
    if (S.ghost) {
      while (S.ghost.children.length) S.ghost.remove(S.ghost.children[0]);
      var show = null, ok = true;
      if (tool.held && !tool.held.base) {
        var a = findAsset(tool.held.uid), pl = placementFor(hit);
        if (a && pl) { show = Object.assign({}, a, { x: pl.x, y: pl.y, z: pl.z }); if (a.kind === 'wallbuy' || a.kind === 'window') show.rot = pl.rot; if (show.kind === 'build' || show.kind === 'basechunk') ok = validPlacement(show); }
      } else if (!tool.held && tool.mode === 'place') { show = placementFor(hit); ok = validPlacement(show); }
      if (show) {
        var g = buildAsset(T, show);
        g.traverse(function (o) { if (o.isMesh) { o.material = matFor(T, ok ? 0x33ff66 : 0xff3333, { glass: true }); } });
        S.ghost.add(g);
      }
      if (hit && (tool.mode === 'delete' || tool.mode === 'grab' || tool.mode === 'clone') && !tool.held) {
        var cells = hit.uid != null ? assetCells(findAsset(hit.uid) || { kind: 'build', id: 'block', x: hit.cell[0], y: hit.cell[1], z: hit.cell[2] }) : cellsForZap(hit, tool.mode === 'grab' && tool.zapSize === 'block' ? 'prop' : tool.zapSize);
        cells.slice(0, 800).forEach(function (cc) { var b = blockMesh(T, cc[0], cc[1], cc[2], tool.mode === 'delete' ? 0xff3333 : 0xffb02a); b.material = matFor(T, tool.mode === 'delete' ? 0xff3333 : 0xffb02a, { glass: true }); b.scale.setScalar(1.02); S.ghost.add(b); });
      }
    }
    if (S.beam) {
      var pos = S.beam.geometry.attributes.position;
      var cam = c.camera, o = new T.Vector3(); cam.getWorldPosition(o);
      var end = hit ? hit.point : [o.x, o.y - 1, o.z];
      pos.setXYZ(0, o.x + .2, o.y - .25, o.z); pos.setXYZ(1, end[0], end[1], end[2]); pos.needsUpdate = true;
      S.beam.material.color.setHex(tool.held ? 0xffb02a : 0x33e0ff);
    }
    padEdges(c);
  }
  var flyDown = false, flyAxis = 0;

  // controller: edge-detect extra buttons while editor active
  var padPrev = {};
  function padEdges(c) {
    var pads = W.navigator && W.navigator.getGamepads ? W.navigator.getGamepads() : [];
    var p = null; for (var i = 0; i < pads.length; i++) if (pads[i]) { p = pads[i]; break; }
    if (!p) return;
    var pressed = function (n) { return !!(p.buttons[n] && (p.buttons[n].pressed || p.buttons[n].value > .5)); };
    var edge = function (n) { var on = pressed(n), was = padPrev[n]; padPrev[n] = on; return on && !was; };
    if (edge(0)) fire();            // A / cross: use tool
    if (edge(2)) rotate();          // X
    if (edge(3)) cloneSel();        // Y
    if (edge(1)) { tool.mode = 'delete'; zap(); } // B
    if (edge(4)) undo();            // LB
    if (edge(5)) redo();            // RB
    if (edge(10)) setFly(!fly);
    if (edge(11)) { tool.zapSize = tool.zapSize === 'block' ? 'section' : tool.zapSize === 'section' ? 'prop' : 'block'; updateHud(); }
    flyAxis = fly ? ((pressed(7) ? 1 : 0) - (pressed(6) ? 1 : 0)) : 0;
  }

  // ---------------------------------------------------------------- UI (v1.2.428 clean creator layout)
  // Slim top bar + collapsible picture drawer. The drawer closes as soon as an item is picked, and never
  // covers the crosshair column edges where the touch LT/RT/D-pad/ABXY controls sit... (drawer is centred).
  var ui = null, flashT = null, drawerOpen = false, menuOpen = false, styleEl = null;
  var HIDE_CSS = 'html body.glx-zombies-active>#glxZombiesEditorUI{display:block!important}' + 'body.glx-zediting #glx-zombies-root,body.glx-zediting #clydeBanner,body.glx-zediting #clydeFlash,body.glx-zediting #glxZombiesNotice{visibility:hidden!important;opacity:0!important;pointer-events:none!important}body.glx-zediting #bCam,body.glx-zediting #bPause{visibility:hidden!important;pointer-events:none!important}' +
    '#glxZombiesEditorUI canvas{position:static!important;inset:auto!important;display:block!important}' +
    '#glxZombiesEditorUI button{pointer-events:auto;touch-action:manipulation;-webkit-tap-highlight-color:transparent;cursor:pointer}' +
    '#glxZombiesEditorUI .zt-bar{position:absolute;left:50%;top:max(4px,env(safe-area-inset-top));transform:translateX(-50%);display:flex;align-items:center;gap:3px;padding:3px 5px;border-radius:10px;background:rgba(10,12,16,.82);border:1px solid rgba(255,255,255,.14);box-shadow:0 2px 10px rgba(0,0,0,.45);max-width:calc(100vw - 200px);pointer-events:auto}' +
    '#glxZombiesEditorUI .zt-b{min-width:34px;height:32px;padding:0 8px;border:0;border-radius:7px;background:rgba(255,255,255,.07);color:#eef3f6;font:700 12px system-ui,sans-serif;letter-spacing:.03em;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap}' +
    '#glxZombiesEditorUI .zt-b.on{background:#f2a93b;color:#1a1206}' +
    '#glxZombiesEditorUI .zt-b.zed-on{background:#b3261e;color:#fff}' +
    '#glxZombiesEditorUI .zt-sep{width:1px;height:20px;background:rgba(255,255,255,.18);margin:0 2px}' +
    '#glxZombiesEditorUI .zt-sel{height:32px;max-width:120px;padding:0 6px;border-radius:7px;background:rgba(255,255,255,.04);display:flex;align-items:center;gap:5px;color:#cfd8de;font:600 11px system-ui,sans-serif;overflow:hidden}' +
    '#glxZombiesEditorUI .zt-sel canvas{width:24px;height:24px;flex:none}' +
    '#glxZombiesEditorUI .zt-sel span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#glxZombiesEditorUI .zt-drawer{position:absolute;left:50%;top:46px;transform:translateX(-50%);width:min(560px,calc(100vw - 230px));max-height:calc(100vh - 58px);display:flex;flex-direction:column;border-radius:12px;background:rgba(10,12,16,.94);border:1px solid rgba(255,255,255,.16);box-shadow:0 8px 30px rgba(0,0,0,.6);pointer-events:auto;overflow:hidden}' +
    '#glxZombiesEditorUI .zt-tabs{display:flex;gap:3px;padding:6px;border-bottom:1px solid rgba(255,255,255,.1);overflow-x:auto}' +
    '#glxZombiesEditorUI .zt-tab{flex:1;height:30px;border:0;border-radius:6px;background:transparent;color:#aeb9c0;font:700 11px system-ui,sans-serif;letter-spacing:.06em;white-space:nowrap;padding:0 8px}' +
    '#glxZombiesEditorUI .zt-tab.on{background:rgba(255,255,255,.12);color:#fff}' +
    '#glxZombiesEditorUI .zt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px;padding:8px;overflow-y:auto}' +
    '#glxZombiesEditorUI .zt-card{border:2px solid transparent;border-radius:9px;background:rgba(255,255,255,.06);color:#e6edf1;padding:4px 3px 5px;display:flex;flex-direction:column;align-items:center;gap:2px;font:600 10.5px system-ui,sans-serif;line-height:1.15;text-align:center;min-height:84px}' +
    '#glxZombiesEditorUI .zt-card canvas{width:60px;height:60px}' +
    '#glxZombiesEditorUI .zt-card.on{border-color:#f2a93b;background:rgba(242,169,59,.16)}' +
    '#glxZombiesEditorUI .zt-mats{display:flex;gap:5px;padding:6px 8px;border-top:1px solid rgba(255,255,255,.1);overflow-x:auto;align-items:center}' +
    '#glxZombiesEditorUI .zt-mat{width:34px;height:34px;flex:none;border-radius:7px;border:2px solid rgba(255,255,255,.18);padding:0}' +
    '#glxZombiesEditorUI .zt-mat.on{border-color:#f2a93b}' +
    '#glxZombiesEditorUI .zt-menu{position:absolute;left:50%;top:46px;transform:translateX(-50%);width:330px;max-width:calc(100vw - 240px);padding:6px;border-radius:12px;background:rgba(10,12,16,.95);border:1px solid rgba(255,255,255,.16);box-shadow:0 8px 30px rgba(0,0,0,.6);pointer-events:auto;display:grid;grid-template-columns:1fr 1fr;gap:4px;max-height:calc(100vh - 54px);overflow-y:auto}' +
    '#glxZombiesEditorUI .zt-menu button.zt-b{position:static!important;inset:auto!important;display:flex!important;align-items:center;flex:none;width:100%;height:42px!important;min-height:0!important;margin:0!important;font-size:12px;line-height:1.15;border:0;border-radius:8px;background:rgba(255,255,255,.07);color:#eef3f6;font:700 13px system-ui,sans-serif;text-align:left;padding:0 12px}' +
    '#glxZombiesEditorUI .zt-menu button.main-on{color:#7dff9a}' +
    '#glxZombiesEditorUI .zt-menu .zt-h{grid-column:1/-1;color:#8f9ba3;font:700 10px system-ui;letter-spacing:.12em;padding:4px 12px 0}' +
    '#glxZombiesEditorUI .zt-flash{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);color:#fff;font:700 14px system-ui;text-shadow:0 2px 3px #000;pointer-events:none;padding:3px 10px;border-radius:8px}' +
    '#glxZombiesEditorUI .zt-fly{position:absolute;right:calc(50% - 150px);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:6px;pointer-events:none}' +
    '#glxZombiesEditorUI .zt-fly button{width:44px;height:40px;border-radius:9px;border:1px solid rgba(255,255,255,.25);background:rgba(10,12,16,.7);color:#fff;font:800 16px system-ui;pointer-events:auto}';

  function mkBtn(text, fn, cls, data) {
    var b = D.createElement('button'); b.type = 'button'; b.className = cls || 'zt-b';
    if (typeof text === 'string') b.textContent = text; else if (text) b.appendChild(text);
    if (data) Object.keys(data).forEach(function (k) { b.dataset[k] = data[k]; });
    b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(e); });
    return b;
  }
  function setDrawer(open) { drawerOpen = !!open; if (drawerOpen) menuOpen = false; syncUI(); }
  function setMenu(open) { menuOpen = !!open; if (menuOpen) drawerOpen = false; syncUI(); }
  function closePanels() { drawerOpen = false; menuOpen = false; syncUI(); }

  // ---- item pictures: render the real editor mesh once into a small thumbnail ----
  var thumbCache = {}, thumbR = null;
  function thumbFor(it, mat) {
    var ck = it.kind + ':' + it.id + ':' + (it.kind === 'build' ? (mat || tool.mat) : '');
    if (thumbCache[ck]) return thumbCache[ck];
    var url = null;
    try {
      var T = T3();
      if (T && S) {
        if (!thumbR) { thumbR = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); thumbR.setSize(120, 120, false); thumbR.setClearColor(0x000000, 0); }
        var a = { kind: it.kind, id: it.id, x: 0, y: 0, z: 0, rot: 0, mat: mat || tool.mat, cost: it.cost, gunId: it.gunId };
        var g = buildAsset(T, a);
        g.position.set(0, 0, 0);
        var box = new T.Box3().setFromObject(g), size = new T.Vector3(), ctr = new T.Vector3();
        box.getSize(size); box.getCenter(ctr);
        var rad = Math.max(size.x, size.y, size.z, 0.6);
        var sc = new T.Scene(); sc.add(g);
        sc.add(new T.HemisphereLight(0xffffff, 0x556070, 1.1));
        var dl = new T.DirectionalLight(0xffffff, 0.9); dl.position.set(3, 5, 4); sc.add(dl);
        var cam = new T.PerspectiveCamera(32, 1, 0.05, 200);
        var dist = rad * 2.1 + 0.8;
        cam.position.set(ctr.x + dist * 0.62, ctr.y + dist * 0.55, ctr.z + dist * 0.78); cam.lookAt(ctr);
        thumbR.render(sc, cam);
        url = thumbR.domElement.toDataURL('image/png');
      }
    } catch (e) { url = null; }
    if (!url) url = fallbackThumb(it, mat);
    thumbCache[ck] = url;
    return url;
  }
  function fallbackThumb(it, mat) {
    var cv = D.createElement('canvas'); cv.width = 120; cv.height = 120; var x = cv.getContext('2d');
    var col = '#9aa3aa';
    if (it.kind === 'perk') { var P = perkDef(it.id); col = '#' + ('000000' + P.main.toString(16)).slice(-6); }
    else if (it.kind === 'build') { var M = MATERIALS[mat || tool.mat] || MATERIALS.marble; col = '#' + ('000000' + M.color.toString(16)).slice(-6); }
    else if (it.kind === 'pap') col = '#33e0ff'; else if (it.kind === 'box') col = '#7a4f2a';
    x.fillStyle = col; x.fillRect(24, 24, 72, 72);
    return cv.toDataURL('image/png');
  }
  function thumbImg(it, mat) {
    var im = D.createElement('canvas'); im.width = 120; im.height = 120;
    var pic = new Image(); pic.onload = function () { im.getContext('2d').drawImage(pic, 0, 0, 120, 120); }; pic.src = thumbFor(it, mat);
    return im;
  }

  function hideGameHud(on) {
    if (!D || !D.body) return;
    if (on && !styleEl) { styleEl = D.createElement('style'); styleEl.id = 'glxZedEditorCss428'; styleEl.textContent = HIDE_CSS; D.head.appendChild(styleEl); }
    D.body.classList.toggle('glx-zediting', !!on);
    if (!on && styleEl) { styleEl.remove(); styleEl = null; }
  }

  function buildUI() {
    if (!D || ui) return;
    hideGameHud(true);
    ui = D.createElement('div'); ui.id = 'glxZombiesEditorUI';
    ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483030;font-family:system-ui,sans-serif';
    ui.setAttribute('data-glx-zombies-keep', '1'); D.body.appendChild(ui);

    var bar = D.createElement('div'); bar.className = 'zt-bar'; ui.appendChild(bar); ui.bar = bar;
    bar.appendChild(mkBtn('ITEMS', function () { setDrawer(!drawerOpen); }, 'zt-b', { items: '1' }));
    var sel = D.createElement('div'); sel.className = 'zt-sel'; sel.dataset.sel = '1'; bar.appendChild(sel);
    var sep = function () { var s = D.createElement('div'); s.className = 'zt-sep'; bar.appendChild(s); };
    sep();
    [['PLACE', 'place'], ['GRAB', 'grab'], ['DELETE', 'delete']].forEach(function (m) {
      bar.appendChild(mkBtn(m[0], function () { tool.mode = m[1]; if (tool.held && m[1] !== 'grab') { } closePanels(); syncUI(); }, 'zt-b', { mode: m[1] }));
    });
    bar.appendChild(mkBtn('ROTATE', function () { rotate(); }, 'zt-b', { rot: '1' }));
    sep();
    bar.appendChild(mkBtn('UNDO', function () { undo(); }, 'zt-b', { undo: '1' }));
    bar.appendChild(mkBtn('FLY', function () { setFly(!fly); }, 'zt-b', { fly: '1' }));
    bar.appendChild(mkBtn('Zombies: OFF', function () { setZombies(!zombOn); }, 'zt-b', { zed: '1' }));
    bar.appendChild(mkBtn('MENU', function () { setMenu(!menuOpen); }, 'zt-b', { menu: '1' }));

    var drawer = D.createElement('div'); drawer.className = 'zt-drawer'; drawer.dataset.drawer = '1'; ui.appendChild(drawer); ui.drawer = drawer;
    var menu = D.createElement('div'); menu.className = 'zt-menu'; menu.dataset.menu = '1'; ui.appendChild(menu); ui.menu = menu;
    var mh = D.createElement('div'); mh.className = 'zt-h'; mh.textContent = 'MAP'; menu.appendChild(mh);
    menu.appendChild(mkBtn('Save map', function () { autosave(); savedSnap = snapshot(); flash('MAP SAVED'); setMenu(false); }, '', { save: '1' }));
    menu.appendChild(mkBtn('Load saved map', function () { loadSaved(); setMenu(false); }, '', { load: '1' }));
    menu.appendChild(mkBtn('Set as Main Map', function () { autosave(); var on = ls(LS_USE) === '1'; lsSet(LS_USE, on ? '0' : '1'); flash(on ? 'MAIN MAP: DEFAULT' : 'MAIN MAP: YOUR MAP'); syncUI(); }, '', { main: '1' }));
    menu.appendChild(mkBtn('Redo', function () { redo(); }, '', { redo: '1' }));
    menu.appendChild(mkBtn('Delete size: Block', function () { tool.zapSize = tool.zapSize === 'block' ? 'section' : tool.zapSize === 'section' ? 'prop' : 'block'; syncUI(); }, '', { zap: '1' }));
    menu.appendChild(mkBtn('Export map file', function () { exportJson(); setMenu(false); }, ''));
    menu.appendChild(mkBtn('Import map file', function () { importJson(); setMenu(false); }, ''));
    menu.appendChild(mkBtn('Reset map', function () { var before = snapshot(); var base = doc.baseMap; doc = blankDoc(base); commit(before); flash('MAP RESET'); setMenu(false); }, ''));
    menu.appendChild(mkBtn('Exit editor', function () { autosave(); setMenu(false); if (W.__glxZombies && W.__glxZombies.exit) W.__glxZombies.exit(); }, '', { exit: '1' }));

    var flyBox = D.createElement('div'); flyBox.className = 'zt-fly'; flyBox.dataset.flybox = '1'; ui.appendChild(flyBox); ui.flyBox = flyBox;
    var up = mkBtn('\u25B2', function () {}); up.addEventListener('pointerdown', function () { flyAxis = 1; }); up.addEventListener('pointerup', function () { flyAxis = 0; }); up.addEventListener('pointercancel', function () { flyAxis = 0; });
    var dn = mkBtn('\u25BC', function () {}); dn.addEventListener('pointerdown', function () { flyDown = true; flyAxis = -1; }); dn.addEventListener('pointerup', function () { flyDown = false; flyAxis = 0; }); dn.addEventListener('pointercancel', function () { flyDown = false; flyAxis = 0; });
    flyBox.appendChild(up); flyBox.appendChild(dn);

    ui.flash = D.createElement('div'); ui.flash.className = 'zt-flash'; ui.appendChild(ui.flash);
    ui.tab = ui.tab || 'build';
    drawerOpen = false; menuOpen = false;
    keyHandler = function (e) {
      if (!U.active) return;
      var k = e.code;
      if (k === 'KeyR') rotate(); else if (k === 'KeyG') { tool.mode = 'grab'; grab(); } else if (k === 'KeyC') cloneSel();
      else if (k === 'KeyX') zap(); else if (k === 'KeyZ') undo(); else if (k === 'KeyY') redo();
      else if (k === 'KeyV') setFly(!fly); else if (k === 'KeyE') setDrawer(!drawerOpen); else if (k === 'Escape') closePanels();
    };
    U.handleKey = function (e) {
      var keys = ['KeyR','KeyG','KeyC','KeyX','KeyZ','KeyY','KeyV','KeyE'];
      if (!U.active || keys.indexOf(e.code) < 0 || e.altKey || e.metaKey) return false;
      if (!e.repeat) keyHandler(e);
      return true;
    };
    W.addEventListener('keydown', keyHandler);
    syncUI();
  }
  var savedSnap = null;
  function loadSaved() {
    var d = loadDoc();
    if (!d) { flash('NO SAVED MAP'); return false; }
    var before = snapshot(); doc = d; commit(before); flash('MAP LOADED'); return true;
  }
  function setFly(on) {
    fly = !!on; flyAxis = 0; flyDown = false;
    if (fly) closePanels();
    flash(fly ? 'FLY ON' : 'WALK');
    syncUI();
  }
  var keyHandler = null;
  function removeUI() {
    if (ui && ui.parentNode) ui.parentNode.removeChild(ui); ui = null;
    if (keyHandler) W.removeEventListener('keydown', keyHandler); keyHandler = null;
    hideGameHud(false);
    drawerOpen = false; menuOpen = false;
  }
  function flash(t) {
    if (!ui || !ui.flash) return;
    ui.flash.textContent = t; ui.flash.style.background = 'rgba(10,12,16,.7)';
    if (flashT) W.clearTimeout(flashT);
    flashT = W.setTimeout(function () { if (ui && ui.flash) { ui.flash.textContent = ''; ui.flash.style.background = 'transparent'; } }, 1400);
  }
  function updateHud() { syncUI(); }
  function syncUI() {
    if (!ui) return;
    Array.prototype.forEach.call(ui.bar.querySelectorAll('[data-mode]'), function (b) { b.classList.toggle('on', b.dataset.mode === tool.mode); });
    var fb = ui.bar.querySelector('[data-fly]'); if (fb) { fb.classList.toggle('on', fly); fb.textContent = fly ? 'WALK' : 'FLY'; }
    var zb = ui.bar.querySelector('[data-zed]'); if (zb) { zb.textContent = zombOn ? 'Zombies: ON' : 'Zombies: OFF'; zb.classList.toggle('zed-on', zombOn); }
    var ib = ui.bar.querySelector('[data-items]'); if (ib) ib.classList.toggle('on', drawerOpen);
    var mb = ui.bar.querySelector('[data-menu]'); if (mb) mb.classList.toggle('on', menuOpen);
    var sel = ui.bar.querySelector('[data-sel]');
    if (sel) {
      var sk = tool.sel.kind + ':' + tool.sel.id + ':' + tool.mat + ':' + (tool.held ? 'h' : '');
      if (sel.dataset.k !== sk) {
        sel.dataset.k = sk; sel.innerHTML = '';
        sel.appendChild(thumbImg(tool.sel, tool.mat));
        var sp = D.createElement('span'); sp.textContent = tool.held ? 'Moving...' : (tool.sel.name || tool.sel.id); sel.appendChild(sp);
      }
    }
    ui.flyBox.style.display = fly && !drawerOpen && !menuOpen ? 'flex' : 'none';
    ui.menu.style.display = menuOpen ? 'grid' : 'none';
    var mainB = ui.menu.querySelector('[data-main]'); if (mainB) { var on = ls(LS_USE) === '1'; mainB.textContent = on ? 'Main Map: yours (undo)' : 'Set as Main Map'; mainB.classList.toggle('main-on', on); }
    var zs = ui.menu.querySelector('[data-zap]'); if (zs) zs.textContent = 'Delete size: ' + tool.zapSize.charAt(0).toUpperCase() + tool.zapSize.slice(1);
    var dr = ui.drawer;
    dr.style.display = drawerOpen ? 'flex' : 'none';
    if (!drawerOpen) return;
    dr.innerHTML = '';
    var tabs = catalogue();
    var row = D.createElement('div'); row.className = 'zt-tabs'; dr.appendChild(row);
    tabs.forEach(function (t) { var b = mkBtn(t.name, function () { ui.tab = t.id; syncUI(); }, 'zt-tab' + (ui.tab === t.id ? ' on' : '')); row.appendChild(b); });
    var tab = tabs.filter(function (t) { return t.id === ui.tab; })[0] || tabs[0];
    var grid = D.createElement('div'); grid.className = 'zt-grid'; dr.appendChild(grid);
    tab.items.forEach(function (it) {
      var card = mkBtn('', function () { tool.sel = clone(it); tool.mode = 'place'; setDrawer(false); }, 'zt-card' + (tool.sel.kind === it.kind && tool.sel.id === it.id ? ' on' : ''));
      card.dataset.item = it.kind + ':' + it.id;
      card.appendChild(thumbImg(it, tool.mat));
      var nm = D.createElement('span'); nm.textContent = it.name; card.appendChild(nm);
      grid.appendChild(card);
    });
    if (tab.materials) {
      var mr = D.createElement('div'); mr.className = 'zt-mats'; dr.appendChild(mr);
      Object.keys(MATERIALS).forEach(function (k) {
        var M = MATERIALS[k];
        var b = mkBtn('', function () { tool.mat = k; thumbCache = {}; var s2 = ui.bar.querySelector('[data-sel]'); if (s2) s2.dataset.k = ''; syncUI(); }, 'zt-mat' + (tool.mat === k ? ' on' : ''));
        b.style.background = '#' + ('000000' + M.color.toString(16)).slice(-6); b.title = M.name; b.setAttribute('aria-label', M.name);
        mr.appendChild(b);
      });
    }
  }
  function exportJson() {
    var s = JSON.stringify(doc);
    try { if (W.navigator.clipboard && W.navigator.clipboard.writeText) W.navigator.clipboard.writeText(s); } catch (_) {}
    try {
      var a = D.createElement('a'); a.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(s); a.download = 'glencraft-zombies-map.json';
      D.body.appendChild(a); a.click(); a.remove();
    } catch (_) {}
    U.lastExport = s; flash('MAP EXPORTED'); return s;
  }
  function importJson(text) {
    try {
      if (typeof text !== 'string') text = W.prompt ? W.prompt('Paste map JSON') : null;
      if (!text) return false;
      var d = JSON.parse(text); if (!d || d.v !== 1) return false;
      var before = snapshot(); doc = normalize(d); commit(before); flash('MAP IMPORTED'); return true;
    } catch (e) { flash('IMPORT FAILED'); return false; }
  }

  // ---------------------------------------------------------------- public API
  function wantBase(base) { if (base) U.editorBase = base; }
  U.enter = function (opts) {
    opts = opts || {};
    if (U.disabled || offSwitch()) return Promise.resolve(false);
    var Z = W.__glxZombies; if (!Z) return Promise.resolve(false);
    wrapModules();
    wantBase(opts.baseMap);
    if (opts.baseMap === 'clydebank') { try { W.__glxZombiesMapChoice = 'clydebank'; var M = W.__glxZombiesMaps && W.__glxZombiesMaps.clydebank; if (M && M.install && !Z.active) M.install(); } catch (_) {} }
    U.pendingEditor = true;
    return Promise.resolve(Z.enter(opts.enterOptions || {}));
  };
  U.exit = function () { autosave(); return W.__glxZombies && W.__glxZombies.exit ? W.__glxZombies.exit() : undefined; };
  U.disable = function () { endSession(); wrapped.forEach(function (f) { try { f(); } catch (_) {} }); wrapped = []; U.disabled = true; removeMenuButton(); };
  U.save = function () { autosave(); return clone(doc); };
  U.load = function () { var d = loadDoc(); if (d) { doc = d; if (S) { refreshCollisionSets(); rebuildAssets(); refreshBaseVisuals(); } } return clone(doc); };
  U.setAsMainMap = function (on) { autosave(); lsSet(LS_USE, on === false ? '0' : '1'); return ls(LS_USE) === '1'; };
  U.exportJson = function () { return JSON.stringify(doc); };
  U.importJson = importJson;
  U.reset = function () { var before = snapshot(); doc = blankDoc(doc.baseMap); if (S) commit(before); else autosave(); };
  U.catalogue = catalogue;
  U.materials = MATERIALS;
  U.buildAsset = function (T, a) { return buildAsset(T, a); };
  U.getDoc = function () { return clone(doc); };
  U.session = function () { return S; };
  // direct tool API (also used by smoke tests)
  U.tool = tool;
  U.setMode = function (m) { tool.mode = m; };
  U.select = function (kind, id, mat) { tool.sel = { kind: kind, id: id, name: id }; if (mat) tool.mat = mat; tool.mode = 'place'; };
  U.setZapSize = function (s) { tool.zapSize = s; };
  U.fire = fire; U.place = place; U.grab = grab; U.rotate = rotate; U.clone = cloneSel; U.zap = zap; U.undo = undo; U.redo = redo;
  U.trace = function () { return S ? trace() : null; };
  U.setFly = function (on) { fly = !!on; };
  U.collision = function () { return S ? { solidCell: S.solidCell, removed: S.removed, added: S.added } : null; };
  U.applyLayout = applyLayout;
  U.useCustom = useCustom;

  function removeMenuButton() { var b = D && D.getElementById('glxZombiesEditorBtn'); if (b) b.remove(); }
  U.addMenuButton = function () {
    if (!D || U.disabled || offSwitch()) return null;
    var z = D.getElementById('glxZombiesBtn'); if (!z || !z.parentElement) return null;
    var b = D.getElementById('glxZombiesEditorBtn');
    if (!b) {
      b = D.createElement('button'); b.type = 'button'; b.id = 'glxZombiesEditorBtn';
      b.textContent = 'MAP EDITOR';
      b.style.cssText = 'display:block;width:100%;min-height:44px;margin:6px 0 0;border:2px solid #33e0ff;border-radius:10px;background:linear-gradient(180deg,#0b4a5c,#052530);color:#9ff0ff;font:900 20px GlenBold,Impact,sans-serif;letter-spacing:.14em;cursor:pointer;touch-action:manipulation;position:relative;z-index:5';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); U.enter(); });
    }
    if (b.previousSibling !== z) z.parentElement.insertBefore(b, z.nextSibling);
    return b;
  };

  // finite hook attempts (modules may register after this script)
  var tries = 0;
  function tryMountBtn() { if (!U.disabled && !offSwitch()) U.addMenuButton(); }
  function tryWrap() {
    if (U.disabled) return;
    tryMountBtn();
    if (wrapModules()) { if (q('zombiesEditor')) U.pendingEditor = true; return; }
    if (++tries < 40) W.setTimeout(tryWrap, 250);
  }
  tryWrap();
  if (D && D.readyState === 'loading') D.addEventListener('DOMContentLoaded', tryMountBtn, { once: true });
  if (W && W.addEventListener) W.addEventListener('load', tryMountBtn, { once: true });
  if (q('zombiesEditor')) U.pendingEditor = true;
})(typeof window !== 'undefined' ? window : globalThis);
