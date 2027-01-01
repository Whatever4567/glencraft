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

  // Helper to build clean voxel cell lists [{dx, dy, dz, id, col}]
  function box(cells, x0, x1, y0, y1, z0, z1, id, col, hollow) {
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) {
      if (hollow && x > x0 && x < x1 && z > z0 && z < z1 && y > y0 && y < y1) continue;
      cells.push([x, y, z, id, col]);
    }
  }
  function tower(cells, cx, cz, r, h, id, col) {
    for (var y = 0; y < h; y++) {
      for (var dx = -r; dx <= r; dx++) for (var dz = -r; dz <= r; dz++) {
        if (Math.abs(dx) === r || Math.abs(dz) === r || y === 0 || y === h - 1) {
          if (y === h - 1 && ((dx + dz) & 1)) continue; // crenellations
          cells.push([cx + dx, y, cz + dz, id, col]);
        }
      }
    }
  }
  function pitchedHouse(cells, ox, oz, w, d, h, wallId, wallCol, roofId, roofCol) {
    var hw = Math.floor(w / 2), hd = Math.floor(d / 2);
    box(cells, ox - hw, ox + hw, 0, h - 1, oz - hd, oz + hd, wallId, wallCol, true);
    // doorway
    for (var i = cells.length - 1; i >= 0; i--) {
      if (cells[i][0] === ox && cells[i][2] === oz + hd && (cells[i][1] === 1 || cells[i][1] === 2)) cells.splice(i, 1);
    }
    for (var ry = 0; ry <= hw + 1; ry++) {
      box(cells, ox - hw - 1 + ry, ox + hw + 1 - ry, h + ry, h + ry, oz - hd - 1, oz + hd + 1, roofId, roofCol, false);
    }
  }

  function makeCatalog() {
    var B = getT();
    var STONE = B.STONEBRICK || B.COBBLE || 4;
    var MOSSY = B.MOSSYBRICK || B.COBBLE || 4;
    var BLACK = B.OBSIDIAN || B.SLATE || B.STONE || 3;
    var SLATE = B.SLATE || B.STONE || 3;
    var PLANKS = B.PLANKS || 10;
    var LOG = B.LOG || 8;
    var BIRCH = B.BIRCHLOG || 136;
    var PINE = B.PINELOG || 135;
    var YEW = B.YEWLOG || 143;
    var ROT = B.ROTLOG || 138;
    var LEAVES = B.LEAVES || 9;
    var BLEAVES = B.BIRCHLEAVES || 147;
    var PLEAVES = B.PINELEAVES || 146;
    var YLEAVES = B.YEWLEAVES || 240;
    var BLOSSOM = B.BLOSSOM || 134;
    var TORCH = B.TORCH || 50;
    var GLASS = B.GLASS || 152;
    var LAVA = B.LAVA || 11;

    return [
      // ---- CASTLES ----
      {
        id: 'castle_clansman', name: 'Clansman Keep', category: 'Castles', size: [19, 14, 19],
        build: function () {
          var c = [];
          box(c, -8, 8, 0, 5, -8, 8, STONE, '#8b8f94', true);
          tower(c, -8, -8, 2, 11, STONE, '#7a7e84'); tower(c, 8, -8, 2, 11, STONE, '#7a7e84');
          tower(c, -8, 8, 2, 11, STONE, '#7a7e84');  tower(c, 8, 8, 2, 11, STONE, '#7a7e84');
          box(c, -4, 4, 0, 12, -4, 4, STONE, '#989ca2', true);
          box(c, -1, 1, 1, 4, 8, 8, 0, '#000', false);
          return c.filter(function (v) { return v[3] !== 0; });
        }
      },
      {
        id: 'castle_black', name: 'Black Skeleton Castle', category: 'Castles', size: [19, 16, 19],
        build: function () {
          var c = [];
          box(c, -8, 8, 0, 6, -8, 8, BLACK, '#2b2832', true);
          tower(c, -8, -8, 2, 13, BLACK, '#221f28'); tower(c, 8, -8, 2, 13, BLACK, '#221f28');
          tower(c, -8, 8, 2, 13, BLACK, '#221f28');  tower(c, 8, 8, 2, 13, BLACK, '#221f28');
          box(c, -4, 4, 0, 15, -4, 4, BLACK, '#342e3d', true);
          box(c, -9, 9, 0, 0, 9, 9, LAVA, '#e85d1a', false);
          return c;
        }
      },
      {
        id: 'castle_mossy', name: 'Abandoned Mossy Castle', category: 'Castles', size: [15, 11, 15],
        build: function () {
          var c = [];
          box(c, -6, 6, 0, 5, -6, 6, MOSSY, '#687a62', true);
          tower(c, -6, -6, 2, 9, MOSSY, '#5b6d55'); tower(c, 6, -6, 2, 8, MOSSY, '#5b6d55');
          tower(c, -6, 6, 2, 7, MOSSY, '#5b6d55');  tower(c, 6, 6, 2, 9, MOSSY, '#5b6d55');
          return c;
        }
      },
      {
        id: 'castle_highland', name: 'Highland Fortress', category: 'Castles', size: [17, 13, 17],
        build: function () {
          var c = [];
          box(c, -7, 7, 0, 5, -7, 7, SLATE, '#6f7782', true);
          tower(c, -7, -7, 2, 12, SLATE, '#616974'); tower(c, 7, -7, 2, 12, SLATE, '#616974');
          pitchedHouse(c, 0, 0, 8, 8, 6, SLATE, '#7a828c', PLANKS, '#7c5534');
          return c;
        }
      },
      {
        id: 'castle_hawthorn', name: 'Hawthorn Citadel', category: 'Castles', size: [17, 14, 17],
        build: function () {
          var c = [];
          box(c, -7, 7, 0, 6, -7, 7, BLACK, '#3c312b', true);
          tower(c, -7, -7, 2, 13, BLACK, '#2d2420'); tower(c, 7, -7, 2, 13, BLACK, '#2d2420');
          tower(c, 0, -7, 3, 14, BLACK, '#352a24');
          return c;
        }
      },
      // ---- VILLAGES & HOMES ----
      {
        id: 'village_oak', name: 'Oak Village Cluster', category: 'Villages', size: [19, 9, 17],
        build: function () {
          var c = [];
          pitchedHouse(c, -5, -3, 6, 6, 4, PLANKS, '#9b7248', LOG, '#5a3f24');
          pitchedHouse(c, 5, -2, 6, 6, 4, PLANKS, '#9b7248', LOG, '#5a3f24');
          pitchedHouse(c, 0, 5, 6, 6, 4, STONE, '#8a8d91', PLANKS, '#7a5230');
          return c;
        }
      },
      {
        id: 'village_highland', name: 'Highland Crofts', category: 'Villages', size: [17, 8, 15],
        build: function () {
          var c = [];
          pitchedHouse(c, -4, 0, 6, 7, 4, SLATE, '#7a8088', PLANKS, '#6e4c2e');
          pitchedHouse(c, 5, 1, 6, 6, 4, SLATE, '#7a8088', PLANKS, '#6e4c2e');
          return c;
        }
      },
      {
        id: 'village_snowdonia', name: 'Snowdonia Slate House', category: 'Villages', size: [9, 8, 9],
        build: function () {
          var c = []; pitchedHouse(c, 0, 0, 7, 7, 4, SLATE, '#5f6874', BLACK, '#3f4650'); return c;
        }
      },
      {
        id: 'house_oak', name: 'Oak Cottage', category: 'Villages', size: [9, 8, 9],
        build: function () {
          var c = []; pitchedHouse(c, 0, 0, 6, 6, 4, PLANKS, '#9e754a', LOG, '#5e4126'); return c;
        }
      },
      {
        id: 'house_juniper', name: 'Juniper Croft', category: 'Villages', size: [9, 7, 9],
        build: function () {
          var c = []; pitchedHouse(c, 0, 0, 6, 7, 3, MOSSY, '#6e7c66', PLANKS, '#7f5b3a'); return c;
        }
      },
      // ---- SHRINES & LANDMARKS ----
      {
        id: 'shrine_yew', name: 'Yew Elder Shrine', category: 'Shrines', size: [11, 10, 11],
        build: function () {
          var c = [];
          box(c, -4, 4, 0, 1, -4, 4, MOSSY, '#5b7258', false);
          box(c, -3, -3, 2, 7, -3, -3, YEW, '#4c3826', false); box(c, 3, 3, 2, 7, -3, -3, YEW, '#4c3826', false);
          box(c, -3, -3, 2, 7, 3, 3, YEW, '#4c3826', false);   box(c, 3, 3, 2, 7, 3, 3, YEW, '#4c3826', false);
          box(c, -4, 4, 8, 8, -4, 4, YLEAVES, '#24582e', false);
          return c;
        }
      },
      {
        id: 'shrine_pink', name: 'Pink Woods Sanctuary', category: 'Shrines', size: [11, 9, 11],
        build: function () {
          var c = [];
          box(c, -4, 4, 0, 0, -4, 4, STONE, '#b6b0b8', false);
          box(c, -3, -3, 1, 6, -3, -3, BIRCH, '#dcd8cc', false); box(c, 3, 3, 1, 6, 3, 3, BIRCH, '#dcd8cc', false);
          box(c, -3, 3, 7, 8, -3, 3, BLOSSOM, '#e888b4', false);
          return c;
        }
      },
      {
        id: 'landmark_stone_circle', name: 'Standing Stone Circle', category: 'Shrines', size: [13, 6, 13],
        build: function () {
          var c = [];
          for (var a = 0; a < 8; a++) {
            var ang = (a / 8) * Math.PI * 2;
            var sx = Math.round(Math.cos(ang) * 5), sz = Math.round(Math.sin(ang) * 5);
            box(c, sx, sx, 0, 4 + (a & 1), sz, sz, MOSSY, '#747c78', false);
          }
          box(c, -1, 1, 0, 1, -1, 1, STONE, '#888c90', false);
          return c;
        }
      },
      {
        id: 'landmark_broch', name: 'Highland Broch Tower', category: 'Shrines', size: [11, 11, 11],
        build: function () {
          var c = []; tower(c, 0, 0, 4, 11, STONE, '#7c8086'); return c;
        }
      },
      {
        id: 'landmark_robot_head', name: 'Fallen Robot Head', category: 'Shrines', size: [11, 10, 11],
        build: function () {
          var c = [];
          box(c, -4, 4, 0, 7, -4, 4, SLATE, '#6c747e', true);
          box(c, -2, -1, 4, 5, 4, 4, GLASS, '#62d4ff', false);
          box(c, 1, 2, 4, 5, 4, 4, GLASS, '#62d4ff', false);
          box(c, -2, 2, 2, 2, 4, 4, BLACK, '#2b3036', false);
          return c;
        }
      },
      {
        id: 'landmark_cairn', name: 'Mountain Stone Cairn', category: 'Shrines', size: [5, 5, 5],
        build: function () {
          var c = [];
          box(c, -2, 2, 0, 0, -2, 2, STONE, '#84888e', false);
          box(c, -1, 1, 1, 2, -1, 1, STONE, '#8e9298', false);
          box(c, 0, 0, 3, 4, 0, 0, STONE, '#9ca0a6', false);
          return c;
        }
      },
      // ---- HARBOURS & WATER ----
      {
        id: 'harbour_scottish', name: 'Scottish Harbour Pier', category: 'Harbours', size: [13, 6, 15],
        build: function () {
          var c = [];
          box(c, -3, 3, 1, 1, -6, 6, PLANKS, '#8d643c', false);
          box(c, -3, -3, 0, 3, -6, -6, LOG, '#5a3d22', false); box(c, 3, 3, 0, 3, -6, -6, LOG, '#5a3d22', false);
          box(c, -3, -3, 0, 3, 6, 6, LOG, '#5a3d22', false);   box(c, 3, 3, 0, 3, 6, 6, LOG, '#5a3d22', false);
          pitchedHouse(c, 0, -4, 5, 4, 3, STONE, '#7d8288', PLANKS, '#704b2c');
          return c;
        }
      },
      {
        id: 'crannog_loch', name: 'Loch Crannog', category: 'Harbours', size: [11, 8, 11],
        build: function () {
          var c = [];
          box(c, -4, 4, 1, 1, -4, 4, PLANKS, '#88603a', false);
          box(c, -3, -3, 0, 1, -3, -3, LOG, '#56391f', false); box(c, 3, 3, 0, 1, 3, 3, LOG, '#56391f', false);
          pitchedHouse(c, 0, 0, 6, 6, 3, LOG, '#6d4a2b', PLANKS, '#967042');
          return c;
        }
      },
      {
        id: 'bridge_stone', name: 'Arched Stone Bridge', category: 'Harbours', size: [5, 4, 13],
        build: function () {
          var c = [];
          for (var z = -6; z <= 6; z++) {
            var y = z === 0 ? 2 : (Math.abs(z) <= 3 ? 1 : 0);
            box(c, -2, 2, y, y, z, z, STONE, '#8b8f94', false);
            c.push([-2, y + 1, z, STONE, '#7a7e84']); c.push([2, y + 1, z, STONE, '#7a7e84']);
          }
          return c;
        }
      },
      // ---- TREES ----
      {
        id: 'tree_oak', name: 'Giant Oak Tree', category: 'Trees', size: [9, 13, 9],
        build: function () {
          var c = [];
          box(c, 0, 0, 0, 9, 0, 0, LOG, '#6b4a2b', false);
          box(c, -3, 3, 6, 10, -3, 3, LEAVES, '#488834', false);
          box(c, -2, 2, 11, 12, -2, 2, LEAVES, '#549a3c', false);
          return c;
        }
      },
      {
        id: 'tree_birch', name: 'Silver Birch Tree', category: 'Trees', size: [7, 13, 7],
        build: function () {
          var c = [];
          box(c, 0, 0, 0, 10, 0, 0, BIRCH, '#dedad0', false);
          box(c, -2, 2, 7, 11, -2, 2, BLEAVES, '#78b446', false);
          box(c, -1, 1, 12, 12, -1, 1, BLEAVES, '#88c452', false);
          return c;
        }
      },
      {
        id: 'tree_pine', name: 'Tall Scots Pine', category: 'Trees', size: [7, 16, 7],
        build: function () {
          var c = [];
          box(c, 0, 0, 0, 13, 0, 0, PINE, '#5a3f28', false);
          box(c, -3, 3, 5, 6, -3, 3, PLEAVES, '#2c5c34', false);
          box(c, -2, 2, 8, 10, -2, 2, PLEAVES, '#32683a', false);
          box(c, -1, 1, 12, 14, -1, 1, PLEAVES, '#3a7442', false);
          c.push([0, 15, 0, PLEAVES, '#42804a']);
          return c;
        }
      },
      {
        id: 'tree_yew', name: 'Ancient Yew Tree', category: 'Trees', size: [9, 12, 9],
        build: function () {
          var c = [];
          box(c, 0, 0, 0, 8, 0, 0, YEW, '#4c3420', false);
          box(c, -3, 3, 4, 9, -3, 3, YLEAVES, '#224c28', false);
          box(c, -2, 2, 10, 11, -2, 2, YLEAVES, '#28582e', false);
          return c;
        }
      },
      {
        id: 'tree_dead', name: 'Gnarled Dead Tree', category: 'Trees', size: [5, 9, 5],
        build: function () {
          var c = [];
          box(c, 0, 0, 0, 7, 0, 0, ROT, '#4a3a2e', false);
          c.push([-1, 5, 0, ROT, '#4a3a2e']); c.push([-2, 6, 0, ROT, '#4a3a2e']);
          c.push([1, 6, 0, ROT, '#4a3a2e']);  c.push([2, 7, 0, ROT, '#4a3a2e']);
          c.push([0, 6, 1, ROT, '#4a3a2e']);  c.push([0, 7, -1, ROT, '#4a3a2e']);
          return c;
        }
      },
      // ---- PROPS ----
      {
        id: 'prop_watchtower', name: 'Timber Watchtower', category: 'Props', size: [5, 10, 5],
        build: function () {
          var c = [];
          box(c, -2, -2, 0, 7, -2, -2, LOG, '#69482a', false); box(c, 2, 2, 0, 7, -2, -2, LOG, '#69482a', false);
          box(c, -2, -2, 0, 7, 2, 2, LOG, '#69482a', false);   box(c, 2, 2, 0, 7, 2, 2, LOG, '#69482a', false);
          box(c, -2, 2, 6, 6, -2, 2, PLANKS, '#987046', false);
          box(c, -2, 2, 9, 9, -2, 2, PLANKS, '#7c5634', false);
          return c;
        }
      },
      {
        id: 'prop_market_stall', name: 'Market Stall', category: 'Props', size: [5, 4, 5],
        build: function () {
          var c = [];
          box(c, -2, 2, 0, 0, -1, 1, PLANKS, '#966e44', false);
          c.push([-2, 1, -1, LOG, '#624226']); c.push([-2, 2, -1, LOG, '#624226']);
          c.push([2, 1, -1, LOG, '#624226']);  c.push([2, 2, -1, LOG, '#624226']);
          box(c, -2, 2, 3, 3, -2, 1, BLOSSOM, '#c94040', false);
          return c;
        }
      },
      {
        id: 'prop_stone_wall', name: 'Highland Stone Wall', category: 'Props', size: [9, 3, 1],
        build: function () {
          var c = []; box(c, -4, 4, 0, 2, 0, 0, STONE, '#80848a', false); return c;
        }
      },
      {
        id: 'prop_torch_post', name: 'Lantern Post', category: 'Props', size: [1, 5, 1],
        build: function () {
          var c = []; box(c, 0, 0, 0, 3, 0, 0, LOG, '#624226', false); c.push([0, 4, 0, TORCH, '#ffca44']); return c;
        }
      }
    ];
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
    ver: '1.2.422',
    getCatalog: getCatalog,
    stampItem: stampItem,
    undoStamp: undoStamp,
    rotCoord: rotCoord
  };
  WIN.__glxBareMap422 = { ver: '1.2.422', bare: !autoOn };
})(typeof window !== 'undefined' ? window : globalThis);
