/* GLX-BARE-MAP-422: Bare UK land mode (turns OFF automatic UK castles, villages, settlements,
   landmarks, Clansmen, harbours, crannogs, cairns, shrines & roads) + Shared Build Registry
   for Creator Mode placement tool. Pass ?autoBuilds=1 to re-enable automatic builds. */
(function glxBareMap422(WIN) {
  'use strict';
  if (!WIN || WIN.__glxBareMap422) return;

  var autoOn = false;
  try { autoOn = /[?&]autoBuilds=1(?:&|$)/.test((WIN.location && WIN.location.search) || ''); } catch (_) {}

  if (!autoOn) {
    // Turn off all automatic UK builds, castles, settlements, landmarks, roads & Clansmen
    var OFF_FLAGS = [
      '__noSkCastle', '__noClansman', '__noClansmanHall',
      '__noClansmanHighland349', '__noClansmanMind349', '__noClansmanInteriors378',
      '__noBlackCastleLava369', '__noBlackCastleBlocks372',
      '__noHighlandCastlesBlocks372', '__noHawthornCastle390',
      '__noFirmamentSettlements365', '__noSpawnHighlandVillage379',
      '__noOakVillage374', '__noSnowdoniaVillages373', '__noJuniperCrofts373',
      '__noYewElderShrine373', '__noPinkWoodsSanctuary374',
      '__noStoneCircleCairn375', '__noScottishHarbour375', '__noLochCrannog376',
      '__noLandmarks335', '__noLandmarks347', '__noLandmarks350', '__noLandmarks369',
      '__noVillageProps336', '__noUkRoads368', '__noBridgesCairns371'
    ];
    for (var i = 0; i < OFF_FLAGS.length; i++) WIN[OFF_FLAGS[i]] = true;
  }

  // ---- Shared Build Registry: every Glencraft castle, village, shrine, harbour, crannog, cairn, landmark, tree & prop ----
  function getT() { return (typeof T !== 'undefined' && T) ? T : {}; }

  /* ---- v1.2.424: Creator catalogue = the REAL sculpted Glencraft builds (block-for-block from the
     game's own builders, stored in glx-creator-library-424.js) + every real tree type grown by the
     game's own tree shapers. The old simplified stand-in props are gone. ---- */
  var COL424 = {
    0: '#000000', 1: '#5b9a3c', 2: '#7a5636', 3: '#808080', 4: '#8a6f8a', 5: '#3264b4', 6: '#d7c88c', 7: '#5a4632',
    8: '#6b5032', 9: '#3c7a2e', 10: '#a07d4b', 12: '#6e6e6e', 15: '#8c8c8c', 16: '#7d7d7d', 19: '#a08050', 28: '#969696',
    29: '#8c8c82', 32: '#b0a070', 52: '#e0641c', 60: '#8a8a8a', 61: '#8a8a8a', 62: '#8a8a8a', 63: '#8a6a3a', 64: '#8a6a3a',
    70: '#7a4fa0', 71: '#c8c8c8', 72: '#c8c8c8', 73: '#8a8a8a', 74: '#8a8a8a', 75: '#8a8a8a', 77: '#6a6a6a', 78: '#f0f4f8',
    128: '#9a9a9a', 133: '#505055', 134: '#e58fc0', 135: '#5a4028', 136: '#d8d4c8', 138: '#3c3228', 141: '#8a8a8a',
    142: '#5a4630', 143: '#463728', 144: '#50783c', 146: '#285032', 147: '#5a8c3c', 148: '#7a7a7a', 151: '#646464',
    152: '#464b55', 156: '#c8c8d2', 189: '#14101a', 202: '#8a8478', 208: '#d0501a', 209: '#7a7a7a', 215: '#4a7a3a',
    216: '#7a7a7a', 220: '#7a7a7a', 221: '#7a7a7a', 222: '#7a7a7a', 223: '#7a7a7a', 228: '#7a7a7a', 229: '#8a6a3a',
    234: '#7a7a7a', 238: '#3a6a30', 240: '#1e3c1e', 245: '#7a7a7a', 248: '#1e1e23', 249: '#646464', 250: '#7a7a7a',
    252: '#2c3a28', 253: '#3a5a3a', 255: '#eef3f8', 258: '#e39ac4', 401: '#466e32', 405: '#19191e', 406: '#23232a'
  };
  function col424(id) {
    if (COL424[id]) return COL424[id];
    var h = Math.imul(id, 2654435761) >>> 0;
    function hx(v) { var s = v.toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + hx(80 + (h & 127)) + hx(80 + ((h >> 8) & 127)) + hx(80 + ((h >> 16) & 127));
  }

  var LIB = { ready: false, items: {}, err: null, started: false };
  function b64bytes(s) {
    var bin = atob(s), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function inflate(u8) {
    var ds = new DecompressionStream('gzip');
    var stream = new Blob([u8]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function decodeItem(it) {
    var blob = b64bytes(it.data), off = 0, jobs = [];
    for (var s = 0; s < 4; s++) {
      var len = blob[off] | (blob[off + 1] << 8) | (blob[off + 2] << 16) | (blob[off + 3] << 24);
      off += 4;
      jobs.push(inflate(blob.subarray(off, off + len)));
      off += len;
    }
    return Promise.all(jobs).then(function (st) {
      var n = it.n, xs = st[0], ys = st[1], zs = st[2], ps = st[3], pal = it.pal;
      var cells = new Array(n);
      for (var i = 0; i < n; i++) {
        var id = pal[ps[i]];
        cells[i] = [xs[i] - 128, ys[i], zs[i] - 128, id, col424(id)];
      }
      return cells;
    });
  }
  function loadLibrary() {
    if (LIB.started) return;
    var L = WIN.__glxCreatorLib424;
    if (!L || !L.items) return;
    LIB.started = true;
    Promise.all(L.items.map(function (it) {
      return decodeItem(it).then(function (cells) { LIB.items[it.id] = cells; }, function (e) { LIB.err = String(e && e.message || e); });
    })).then(function () {
      LIB.ready = true;
      _catCache = null;
      try { if (WIN.__glxCreatorMode422 && WIN.__glxCreatorMode422.onLibraryReady) WIN.__glxCreatorMode422.onLibraryReady(); } catch (_) {}
    });
  }

  /* ---- Real trees ---- */
  function hsT(i, j) { var s = Math.sin(i * 127.1 + j * 311.7 + 19.7) * 43758.5453; return s - Math.floor(s); }
  function hsh3(x, z, s) { var n = Math.sin(x * 127.1 + z * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); }
  function treeIds(kind) {
    var T0 = getT();
    switch (kind) {
      case 'oak': return [T0.LOG || 8, T0.LEAVES || 9];
      case 'birch': return [T0.BIRCHLOG || 136, T0.BIRCHLEAVES || 147];
      case 'pine': return [T0.PINELOG || 135, T0.PINELEAVES || 146];
      case 'yew': return [T0.YEWLOG || 143, T0.YEWLEAVES || 240];
      case 'alder': return [T0.ALDERLOG || 139, T0.ALDERLEAVES || 215];
      case 'blossom': return [T0.BIRCHLOG || 136, T0.BLOSSOM || 134];
      case 'juniper': return [T0.PINELOG || 135, T0.JUNIPERLEAVES || 253];
      case 'dead': return [T0.ROTLOG || 138, 0];
      case 'blackthorn': return [T0.ROTLOG || 138, T0.BLACKTHORNLEAVES || 252];
    }
    return [T0.LOG || 8, T0.LEAVES || 9];
  }
  /* grown by GLX-TREES-422 evalTree, the shaper that plants every woodland tree in Survival */
  function growWoodlandTree(kind, th, tx, tz) {
    var ids = treeIds(kind);
    var t = { tx: tx || 0, tz: tz || 0, top: 0, th: th, kind: kind, log: ids[0], leaf: ids[1] };
    var ev = WIN.__glxTrees422 && WIN.__glxTrees422.evalTree;
    var m = {};
    if (typeof ev !== 'function') return [];
    for (var x = t.tx - 5; x <= t.tx + 5; x++) for (var z = t.tz - 5; z <= t.tz + 5; z++) for (var y = 1; y <= th + 3; y++) {
      var b = ev(t, x, y, z);
      if (b) m[(x - t.tx) + ',' + (y - 1) + ',' + (z - t.tz)] = b;
    }
    return mapCells(m);
  }
  function mapCells(m) {
    var out = [];
    for (var k in m) {
      var p = k.split(','), id = m[k];
      if (!id) continue;
      out.push([+p[0], +p[1], +p[2], id, col424(id)]);
    }
    return out;
  }
  /* big branching oak / tall Scots pine / yew / birch / juniper from the landmark tree painter (mcPaint) */
  function growPaintedTree(kind, u) {
    var T0 = getT(), m = {};
    var PL = T0.PINELOG || T0.LOG || 135, PF = T0.PINELEAVES || T0.LEAVES || 146;
    var BLg = T0.BIRCHLOG || T0.LOG || 136, BF = T0.BIRCHLEAVES || T0.LEAVES || 147;
    var OL = T0.LOG || 8, OF = T0.LEAVES || 9;
    var JF = T0.JUNIPERLEAVES || PF, YL = T0.YEWLOG || T0.LOG || 143, YF = T0.YEWLEAVES || T0.LEAVES || 240;
    function set(x, y, z, b) { m[x + ',' + y + ',' + z] = b; }
    function blob(cx, cy, cz, r, F) {
      var r2 = r * r + 0.6;
      for (var dx = -Math.ceil(r); dx <= r; dx++) for (var dy = -Math.ceil(r); dy <= r; dy++) for (var dz = -Math.ceil(r); dz <= r; dz++) {
        var d2 = dx * dx + dy * dy * 1.3 + dz * dz;
        if (d2 <= r2 && !(d2 > r2 - 1.2 && hsT(cx + dx * 3.1 + dy, cz + dz * 2.7 - dy) < 0.35)) set(cx + dx, cy + dy, cz + dz, F);
      }
    }
    function trunk(x, y, z, h, Lg, w2) {
      for (var k = 0; k < h; k++) {
        set(x, y + k, z, Lg);
        if (w2) { set(x + 1, y + k, z, Lg); set(x, y + k, z + 1, Lg); set(x + 1, y + k, z + 1, Lg); }
      }
    }
    var x = 0, y = 0, z = 0;
    if (kind === 'pine') {
      var mega = u < 0.15, h = mega ? 22 + (u * 60 | 0) % 7 : 15 + (u * 97 | 0) % 7, w2 = mega ? 1 : 0;
      trunk(x, y, z, h, PL, w2);
      var c0 = Math.round(h * (mega ? 0.45 : 0.55)), R = mega ? 5.6 : 4.0, flat = hsT(x * 1.3, z * 0.7) < 0.35;
      for (var k = c0; k <= h + 1; k++) {
        var t = (k - c0) / (h + 1 - c0);
        var r = flat ? (t < 0.6 ? R * (0.45 + 0.4 * t) : R * (1.1 - t * 0.9)) : R * (1 - t) + 0.6;
        if (!flat && (k - c0) % 2 === 1) r -= 0.9;
        r = Math.max(0.6, r);
        var ri = Math.ceil(r);
        for (var dx = -ri; dx <= ri + w2; dx++) for (var dz = -ri; dz <= ri + w2; dz++) {
          var ex = dx > 0 && w2 ? dx - 1 : dx, ez = dz > 0 && w2 ? dz - 1 : dz;
          if (ex * ex + ez * ez <= r * r + 0.3) set(x + dx, y + k, z + dz, PF);
        }
      }
    } else if (kind === 'birch') {
      var hb = 11 + (u * 89 | 0) % 5;
      trunk(x, y, z, hb, BLg);
      for (var kb = hb - 4; kb <= hb + 1; kb++) {
        var rb = kb > hb - 1 ? 1.6 : 2.8, rib = Math.ceil(rb);
        for (var bx = -rib; bx <= rib; bx++) for (var bz = -rib; bz <= rib; bz++) {
          if (bx * bx + bz * bz > rb * rb + 0.5) continue;
          if (hsT(x + bx * 5.3, z + bz * 4.1 + kb) <= 0.12) continue;
          set(x + bx, y + kb, z + bz, BF);
        }
      }
    } else if (kind === 'oak') {
      var big = u < 0.85, ho = big ? 8 + (u * 31 | 0) % 4 : 6 + (u * 13 | 0) % 2;
      trunk(x, y, z, ho, OL);
      if (!big) blob(x, y + ho, z, 3.4, OF);
      else {
        var nb = 4 + (u * 7 | 0) % 2;
        for (var b = 0; b < nb; b++) {
          var a = b / nb * 6.283 + u * 9, L = 4 + (hsT(x + b, z - b) * 2 | 0), by = y + ho - 2 - (b % 2);
          for (var kk = 1; kk <= L; kk++) set(Math.round(x + Math.cos(a) * kk), by + (kk >> 1), Math.round(z + Math.sin(a) * kk), OL);
          blob(Math.round(x + Math.cos(a) * L), by + (L >> 1) + 1, Math.round(z + Math.sin(a) * L), 3.0, OF);
        }
        blob(x, y + ho + 1, z, 4.2, OF);
      }
    } else if (kind === 'juniper') {
      set(x, y, z, PL); blob(x, y + 1, z, 1.4 + u, JF);
    } else if (kind === 'yew') {
      trunk(x, y, z, 6, YL); blob(x, y + 5, z, 4.8 + u * 0.8, YF); blob(x, y + 9, z, 3.2, YF);
    }
    return mapCells(m);
  }
  /* Pink Woods blossom tree, from the Pink Woods sanctuary builder (buildTree) */
  function growPinkTree(salt) {
    var T0 = getT(), m = {};
    var YEW = T0.YEWLOG || 143, BLOSS = T0.BLOSSOM || 134, PINKW = 258, PURPLEW = 70;
    function P(x, y, z, b) { m[x + ',' + y + ',' + z] = b; }
    function blossomTone(x, y, z, s) {
      var p = hsh3(Math.floor(x / 2) + y, Math.floor(z / 2) - y, s);
      if (p > 0.86) return BLOSS;
      if (p < 0.10) return PURPLEW;
      return PINKW;
    }
    var tx = 0, tz = 0, base = 0, th = 6, ox = 0, oz = 0;
    for (var y = 0; y <= th + 1; y++) {
      if (y === 3) ox = salt % 2 ? 1 : 0;
      if (y === 5) oz = salt % 2 ? 0 : 1;
      for (var dx = 0; dx <= 1; dx++) for (var dz = 0; dz <= 1; dz++) P(tx + ox + dx, base + y, tz + oz + dz, YEW);
      if (y === 3 && ox) for (var dz2 = 0; dz2 <= 1; dz2++) P(tx, base + y, tz + dz2, YEW);
      if (y === 5 && oz) for (var dx2 = 0; dx2 <= 1; dx2++) P(tx + ox + dx2, base + y, tz, YEW);
    }
    for (var d = 0; d < 4; d++) {
      var rx = [2, -1, 0, 1][d], rz = [0, 1, 2, -1][d];
      P(tx + rx, base, tz + rz, YEW);
    }
    var by = base + th - 1, brs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var b = 0; b < 4; b++) for (var s = 2; s <= 3; s++) P(tx + ox + brs[b][0] * s, by + (s - 2), tz + oz + brs[b][1] * s, YEW);
    var tiers = [[th, 2, 1], [th + 1, 3, 1], [th + 2, 3, 2], [th + 3, 3, 1], [th + 4, 2, 1], [th + 5, 1, 0]];
    var cx = tx + ox, cz = tz + oz;
    for (var t = 0; t < tiers.length; t++) {
      var yy = base + tiers[t][0], r = tiers[t][1], cut = tiers[t][2];
      for (var ax = -r; ax <= r + 1; ax++) for (var az = -r; az <= r + 1; az++) {
        var ddx = ax < 0 ? -ax : ax - 1, ddz = az < 0 ? -az : az - 1;
        if (ddx + ddz > r + 1 - cut + 1 && cut) continue;
        if (Math.max(ddx, ddz) > r) continue;
        var X = cx + ax, Z = cz + az;
        if (m[X + ',' + yy + ',' + Z] === YEW && t < 2) continue;
        P(X, yy, Z, blossomTone(X, yy, Z, 40 + salt));
      }
    }
    return mapCells(m);
  }
  /* Gnarled dead tree with roots, from the Black Castle valley planter (deadTree) */
  function growBlackDeadTree(salt) {
    var T0 = getT(), WOOD = T0.ROTLOG || 138, m = {};
    function put(x, y, z) { m[x + ',' + y + ',' + z] = WOOD; }
    var wx = 0, wz = 0, g = -1;
    var hgt = 9 + Math.floor(hsh3(wx, wz, salt) * 5);
    var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
    for (var d = 0; d < dirs.length; d++) {
      if (hsh3(d, salt, 3) < 0.35) continue;
      var rx = wx + dirs[d][0], rz = wz + dirs[d][1];
      for (var yr = g - 2; yr <= g + 1; yr++) put(rx, yr, rz);
      if (hsh3(d, salt, 4) > 0.52) put(rx + dirs[d][0], g, rz + dirs[d][1]);
    }
    var x = wx, z = wz, nodes = [];
    for (var y = 0; y <= hgt; y++) {
      if (y > 2 && hsh3(y, salt, 5) > 0.62) {
        var step = hsh3(y, salt, 6) > 0.5 ? 1 : -1;
        if (hsh3(y, salt, 8) > 0.5) x += step; else z += step;
        put(x, g + y - 1, z);
      }
      put(x, g + y, z);
      if (y < 4) put(x + (salt % 2 ? 1 : -1), g + y, z);
      nodes.push([x, g + y, z]);
    }
    var nb = 5 + Math.floor(hsh3(wx, wz, 12) * 3);
    for (var b = 0; b < nb; b++) {
      var ni = Math.floor(nodes.length * (0.42 + 0.52 * hsh3(b, salt, 13)));
      var nd = nodes[Math.max(0, Math.min(nodes.length - 1, ni))];
      var bx = nd[0], by = nd[1], bz = nd[2];
      var dx = hsh3(b, salt, 14) > 0.5 ? 1 : -1, dz = hsh3(b, salt, 15) > 0.5 ? 1 : -1;
      var useX = hsh3(b, salt, 16) > 0.5;
      var len = 4 + Math.floor(hsh3(b, salt, 17) * 4);
      for (var s = 0; s < len; s++) {
        if (s % 2 === 0) { if (useX) bx += dx; else bz += dz; } else by++;
        put(bx, by, bz);
        if (s >= 2 && hsh3(s, b + salt, 18) > 0.68) put(bx, by + 1, bz);
      }
    }
    var out = mapCells(m), y0 = Infinity;
    for (var i = 0; i < out.length; i++) if (out[i][1] < y0) y0 = out[i][1];
    for (var j = 0; j < out.length; j++) out[j][1] -= y0;
    return out;
  }
  /* Hawthorn dead tree, from the Hawthorn castle island planter (deadTree) */
  function growHawthornDeadTree(h, salt) {
    var T0 = getT(), ROT = T0.ROTLOG || 138, m = {}, nat = -1;
    function plan(x, y, z) { m[x + ',' + (y - nat - 1) + ',' + z] = ROT; }
    var x = 0, z = 0, dx = 0, dz = 0;
    plan(x, nat, z);
    for (var y = 1; y <= h; y++) {
      plan(x + dx, nat + y, z + dz);
      if (y === 2 || y === 4) { dx += (salt % 2 ? 1 : -1); plan(x + dx, nat + y, z + dz); }
      if (y === 3) { dz += (salt % 3 ? 1 : -1); plan(x + dx, nat + y, z + dz); }
    }
    var tx = x + dx, tz = z + dz, ty = nat + h;
    plan(tx + 1, ty, tz); plan(tx + 2, ty, tz); plan(tx + 2, ty + 1, tz);
    plan(tx - 1, ty, tz); plan(tx - 2, ty, tz); plan(tx - 2, ty + 1, tz + 1); plan(tx - 2, ty, tz + 1);
    plan(tx, ty, tz + 1); plan(tx, ty + 1, tz + 1);
    plan(tx, ty, tz - 1); plan(tx, ty + 1, tz - 1);
    plan(x + 1, nat + 1, z); plan(x - 1, nat + 1, z + 1); plan(x, nat + 1, z - 1);
    var out = mapCells(m);
    for (var i = 0; i < out.length; i++) if (out[i][1] < 0) out[i][1] = 0;
    return out;
  }

  function sizeOf(cells) {
    if (!cells.length) return [1, 1, 1];
    var x0 = 1e9, x1 = -1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      if (c[0] < x0) x0 = c[0]; if (c[0] > x1) x1 = c[0];
      if (c[1] > y1) y1 = c[1];
      if (c[2] < z0) z0 = c[2]; if (c[2] > z1) z1 = c[2];
    }
    return [x1 - x0 + 1, y1 + 1, z1 - z0 + 1];
  }

  function makeCatalog() {
    loadLibrary();
    var list = [];
    var L = WIN.__glxCreatorLib424;
    if (L && L.items) {
      L.items.forEach(function (it) {
        list.push({
          id: it.id, name: it.name, category: it.cat, size: it.size, real: 1,
          build: function () { return LIB.items[it.id] || []; }
        });
      });
    }
    var trees = [
      ['tree_big_oak', 'Big Branching Oak', function () { return growPaintedTree('oak', 0.3); }],
      ['tree_oak', 'Oak Tree', function () { return growWoodlandTree('oak', 12, 3, 5); }],
      ['tree_giant_pine', 'Giant Scots Pine', function () { return growPaintedTree('pine', 0.05); }],
      ['tree_pine', 'Scots Pine', function () { return growWoodlandTree('pine', 15, 2, 7); }],
      ['tree_birch', 'Silver Birch', function () { return growWoodlandTree('birch', 12, 4, 1); }],
      ['tree_tall_birch', 'Tall Silver Birch', function () { return growPaintedTree('birch', 0.6); }],
      ['tree_yew', 'Ancient Yew', function () { return growWoodlandTree('yew', 12, 6, 2); }],
      ['tree_elder_yew', 'Elder Yew', function () { return growPaintedTree('yew', 0.7); }],
      ['tree_alder', 'Alder', function () { return growWoodlandTree('alder', 9, 1, 3); }],
      ['tree_blossom', 'Heather Blossom Tree', function () { return growWoodlandTree('blossom', 8, 5, 5); }],
      ['tree_pink_woods', 'Pink Woods Blossom Tree', function () { return growPinkTree(3); }],
      ['tree_juniper', 'Juniper', function () { return growWoodlandTree('juniper', 7, 2, 2); }],
      ['tree_blackthorn', 'Blackthorn', function () { return growWoodlandTree('blackthorn', 7, 8, 4); }],
      ['tree_dead', 'Dead Woodland Tree', function () { return growWoodlandTree('dead', 8, 3, 3); }],
      ['tree_hawthorn_dead', 'Gnarled Hawthorn Dead Tree', function () { return growHawthornDeadTree(8, 2); }],
      ['tree_black_dead', 'Black Valley Dead Tree', function () { return growBlackDeadTree(4); }]
    ];
    trees.forEach(function (t) {
      var cache = null;
      var item = {
        id: t[0], name: t[1], category: 'Trees', size: [5, 10, 5], real: 1,
        build: function () {
          if (!cache || !cache.length) {
            cache = t[2]();
            if (cache.length) item.size = sizeOf(cache);
          }
          return cache;
        }
      };
      list.push(item);
    });
    return list;
  }

  function rotCoord(dx, dz, rot) {
    var r = ((rot | 0) % 4 + 4) % 4;
    if (r === 1) return [-dz, dx];
    if (r === 2) return [-dx, -dz];
    if (r === 3) return [dz, -dx];
    return [dx, dz];
  }

  function setWorldBlock(x, y, z, id) {
    x = x | 0; y = y | 0; z = z | 0;
    if (y < 1 || y >= (typeof H === 'number' ? H : 128) - 1) return;
    if (typeof W === 'number' && typeof D === 'number' && x >= 0 && x < W && z >= 0 && z < D && typeof world !== 'undefined' && world) {
      var k = (x * H + y) * D + z;
      world[k] = id;
      try { if (typeof placedSet !== 'undefined' && placedSet) { if (id) placedSet.add(k); else placedSet.delete(k); } } catch (_) {}
      try { if (typeof markDirty === 'function') markDirty(x >> 4, z >> 4); } catch (_) {}
      return;
    }
    // Streamed UK world outside 0..W: write into __c320.edits so it renders & collides immediately!
    try {
      var c320 = WIN.__c320;
      if (c320 && c320.edits) {
        c320.edits.set(x + ',' + y + ',' + z, id);
        if (WIN.__c324 && WIN.__c324.dirty) WIN.__c324.dirty.add(Math.floor(x / 16) + ',' + Math.floor(z / 16));
      }
    } catch (_) {}
  }

  function stampItem(itemId, wx, wy, wz, rot) {
    var list = getCatalog();
    var item = list.find(function (it) { return it.id === itemId; });
    if (!item) return null;
    var cells = item.build();
    var prev = [];
    for (var i = 0; i < cells.length; i++) {
      var rc = rotCoord(cells[i][0], cells[i][2], rot);
      var bx = Math.round(wx) + rc[0], by = Math.round(wy) + cells[i][1], bz = Math.round(wz) + rc[1];
      var oldB = typeof getB === 'function' ? getB(bx, by, bz) : 0;
      prev.push([bx, by, bz, oldB]);
      setWorldBlock(bx, by, bz, cells[i][3]);
    }
    try { if (typeof rebuild === 'function') rebuild(); } catch (_) {}
    return { itemId: itemId, x: Math.round(wx), y: Math.round(wy), z: Math.round(wz), rot: ((rot | 0) % 4 + 4) % 4, prev: prev };
  }

  function undoStamp(rec) {
    if (!rec || !rec.prev) return;
    for (var i = rec.prev.length - 1; i >= 0; i--) {
      var p = rec.prev[i];
      setWorldBlock(p[0], p[1], p[2], p[3]);
    }
    try { if (typeof rebuild === 'function') rebuild(); } catch (_) {}
  }

  var _catCache = null;
  function getCatalog() {
    if (!_catCache || (typeof T !== 'undefined' && T && !_catCache._hasT)) {
      _catCache = makeCatalog();
      _catCache._hasT = (typeof T !== 'undefined' && !!T);
    }
    return _catCache;
  }

  WIN.__glxBuildRegistry = {
    ver: '1.2.424',
    getCatalog: getCatalog,
    library: LIB,
    stampItem: stampItem,
    undoStamp: undoStamp,
    rotCoord: rotCoord
  };
  WIN.__glxBareMap422 = { ver: '1.2.422', bare: !autoOn };
})(typeof window !== 'undefined' ? window : globalThis);
