/* GLX-ZOMBIES-CLYDEBANK: Glencraft COD Zombies map of the Clyde Shopping Centre, Clydebank.
   Solid 1x1x1 Glencraft blocks only, using real Glencraft block IDs (T.*). Never touches textures.
   Staged drop-in. It does NOT register itself as the shell's "skulpter" module, because the live
   Clyde map (clyde-shopping-centre.js) already owns "skulpter" and "earth", and the shell throws on a
   duplicate name. Instead it publishes:
     window.__glxZombiesClydebankMap   standalone API (blocks, doors, metadata, scene builder, install)
     window.__glxZombiesMaps.clydebank_shopping_centre   map registry entry {id, api, module, install}
     window.__zombiesClydebankMap      optional off-grid world placement on window.__glxOffgridLayers
   install() swaps this map into the shell's "skulpter" slot (and "earth" anchors) only when asked,
   and only outside a running session. uninstall() puts the previous modules back.
   No animation-frame loops. Only short yielding timers while an explicitly requested build is in progress. */
(function glxZombiesClydebank(WIN) {
  'use strict';
  if (!WIN || WIN.__glxZombiesClydebankMap) return;

  function gv(name) {
    try { var v = (0, eval)(name); if (v !== undefined) return v; } catch (_) {}
    try { return WIN[name]; } catch (_) { return undefined; }
  }
  function hsh(x, z, s) { var v = Math.sin(x * 127.1 + z * 311.7 + (s || 0) * 74.7) * 43758.5453; return v - Math.floor(v); }

  /* ---------- real Glencraft block ids (defaults; live T overrides) ---------- */
  var B = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, LOG: 8, PLANKS: 10, COBBLE: 12, FURNACE: 14,
    STONEBRICK: 28, MOSSYBRICK: 29, WOOL: 32, LAVA: 52, CHEST: 64, TORCH: 67, WOOLPURPLE: 70,
    WOOLBLUE: 71, WOOLYELLOW: 72, ORANGEWOOL: 73, IRONBLOCK: 74, GOLDBLOCK: 75, COPPERBLOCK: 76, SANDSTONE: 77,
    BRICK: 78, MUD: 79, COBWEB: 90, DEEPSLATE: 133, ROTLOG: 138, MOSS: 144, SLATE: 152, RTILE: 153,
    ASPHALT: 154, PAVE: 155, WSTONE: 156, CONCRETE: 157, KERB: 158, MARKW: 159, LPOST: 160, LAMP: 161,
    FENCE: 162, RAILING: 163, OBSIDIAN: 189, BASALT: 193, GRAVEL: 202, MAGMA: 208, GLOWROCK: 209,
    HELLBRICK: 210, QLANTERN: 216, PEATBRICK: 220, BOOKSHELF: 223, DSBRICK: 228, DSTILE: 229, RUBYBLOCK: 235,
    LAZBLOCK: 236, COBALTBLOCK: 237, CRYCYAN: 245, CRYVIOLET: 246, CRYWHITE: 247, BLACKSTONE: 248, MOSSBLK: 401,
    DARKSTONE: 405
  };
  function loadIds() {
    var T = gv('T') || {};
    for (var k in B) {
      var tn = k === 'BASALT' ? 'MOONBASALT' : (k === 'ORANGEWOOL' ? 'WOOL' + 'ORANGE' : k);
      if (typeof T[tn] === 'number') B[k] = T[tn];
    }
  }
  function isSolid(b) { return !!b && b !== B.LAVA && b !== B.COBWEB && b !== B.TORCH; }

  /* ---------- local grid ---------- */
  var X0 = -36, X1 = 36, Z0 = -64, Z1 = 64, Y0 = 0, Y1 = 32;
  var SX = X1 - X0 + 1, SZ = Z1 - Z0 + 1, SY = Y1 - Y0 + 1;
  var G = 8;                 /* lower concourse surface block y; feet stand at G+1 = 9 */
  var UY = 14;               /* upper level surface block y; feet stand at 15 */
  var VOL = new Uint16Array(SX * SY * SZ);
  function idx(x, y, z) { return ((x - X0) * SY + (y - Y0)) * SZ + (z - Z0); }
  function inside(x, y, z) { return x >= X0 && x <= X1 && z >= Z0 && z <= Z1 && y >= Y0 && y <= Y1; }
  function S(x, y, z, b) { if (inside(x, y, z)) VOL[idx(x, y, z)] = b; }
  function Gt(x, y, z) { return inside(x, y, z) ? VOL[idx(x, y, z)] : 0; }
  function box(x0, y0, z0, x1, y1, z1, b) {
    var t;
    if (x0 > x1) { t = x0; x0 = x1; x1 = t; }
    if (y0 > y1) { t = y0; y0 = y1; y1 = t; }
    if (z0 > z1) { t = z0; z0 = z1; z1 = t; }
    for (var x = x0; x <= x1; x++) for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) S(x, y, z, b);
  }
  function carve(x0, y0, z0, x1, y1, z1) { box(x0, y0, z0, x1, y1, z1, 0); }
  function col(x, z, y0, y1, b) { for (var y = y0; y <= y1; y++) S(x, y, z, b); }

  var META = { boardedWindows: [], mysteryBoxSpots: [], perkMachines: [], lavaPits: [], landmarks: {}, zombieSpawns: [], shops: [] };
  var DOORS = {};
  var DOOR_ORDER = [];

  /* ================= FLOORS & SHELL ================= */
  var CZ0 = -22, CZ1 = 56;          /* lower concourse length along z */
  function marble(x, z) {
    var ax = Math.abs(x);
    if (ax === 8 || ax === 9) return B.BLACKSTONE;                 /* dark border strips */
    if (((z % 12) + 12) % 12 === 0 || ((z % 12) + 12) % 12 === 1) return ax <= 9 ? B.BLACKSTONE : B.SLATE; /* cross bands */
    var h = hsh(x, z, 3);
    if (ax >= 10) return h > 0.5 ? B.CONCRETE : B.PAVE;
    if (h > 0.93) return B.MARKW;
    return h > 0.45 ? B.WSTONE : B.MARKW;
  }
  function buildShell() {
    /* solid foundation under everything */
    box(X0, Y0, Z0, X1, G - 1, Z1, B.CONCRETE);
    for (var x = X0; x <= X1; x++) for (var z = Z0; z <= Z1; z++) {
      var h = hsh(x, z, 5);
      S(x, G - 1, z, h > 0.8 ? B.SLATE : B.CONCRETE);
      S(x, G, z, B.PAVE);
    }
    /* lower concourse marble */
    for (x = -11; x <= 11; x++) for (z = CZ0; z <= CZ1; z++) S(x, G, z, marble(x, z));
    /* outer building walls */
    box(X0, G + 1, Z0, X0 + 1, 20, Z1, B.CONCRETE);
    box(X1 - 1, G + 1, Z0, X1, 20, Z1, B.CONCRETE);
    box(X0, G + 1, Z0, X1, 20, Z0 + 1, B.CONCRETE);
    box(X0, G + 1, Z1 - 1, X1, 20, Z1, B.CONCRETE);
    /* south entrance wall of the concourse, with a boarded entrance */
    box(-11, G + 1, CZ1 + 1, 11, 17, CZ1 + 2, B.WSTONE);
  }

  /* ================= SHOP UNITS ================= */
  /* side: -1 west, +1 east. front plane at x = side*12, back wall at x = side*26 */
  var UNITS = [
    { id: 'trespass', side: -1, z0: 40, z1: 54, fascia: B.SLATE, sign: B.CRYWHITE, open: false },
    { id: 'greggs', side: -1, z0: 24, z1: 39, fascia: B.BLACKSTONE, sign: B.WOOLBLUE, open: false },
    { id: 'boots', side: -1, z0: 8, z1: 23, fascia: B.WOOLBLUE, sign: B.CRYWHITE, open: false },
    { id: 'cafe', side: -1, z0: -21, z1: 7, fascia: B.BRICK, sign: B.WOOL, open: true },
    { id: 'pandora', side: 1, z0: 40, z1: 54, fascia: B.WSTONE, sign: B.BLACKSTONE, open: false },
    { id: 'warren_james', side: 1, z0: 24, z1: 39, fascia: B.WOOL, sign: B.BLACKSTONE, open: false },
    { id: 'greenstore', side: 1, z0: 8, z1: 23, fascia: B.MOSSBLK, sign: B.WOOLYELLOW, open: false },
    { id: 'east_corridor', side: 1, z0: -21, z1: 7, fascia: B.WSTONE, sign: B.SLATE, open: true }
  ];
  function unitById(id) { for (var i = 0; i < UNITS.length; i++) if (UNITS[i].id === id) return UNITS[i]; return null; }

  function buildUnits() {
    UNITS.forEach(function (u) {
      var s = u.side;
      var fx = s * 12, bx = s * 26;
      var ix0 = Math.min(s * 13, s * 25), ix1 = Math.max(s * 13, s * 25);
      /* shop floor */
      for (var x = ix0; x <= ix1; x++) for (var z = u.z0; z <= u.z1; z++) S(x, G, z, B.PAVE);
      /* back wall and side partitions */
      box(bx, G + 1, u.z0 - 1, bx, 16, u.z1 + 1, B.WSTONE);
      box(Math.min(fx, bx), G + 1, u.z0 - 1, Math.max(fx, bx), 16, u.z0 - 1, B.WSTONE);
      box(Math.min(fx, bx), G + 1, u.z1 + 1, Math.max(fx, bx), 16, u.z1 + 1, B.WSTONE);
      /* ceiling over shop (underside y=15) so upper level can sit above */
      box(Math.min(fx, bx), 13, u.z0 - 1, Math.max(fx, bx), 13, u.z1 + 1, B.WOOL);
      /* front wall: stall riser, open display windows, fascia */
      var zc = Math.round((u.z0 + u.z1) / 2);
      for (z = u.z0; z <= u.z1; z++) {
        var entrance = z >= zc - 1 && z <= zc + 1;
        var post = z === u.z0 || z === u.z1 || z === zc - 2 || z === zc + 2;
        if (post) { col(fx, z, G + 1, 14, B.SLATE); continue; }
        if (!entrance) { S(fx, G + 1, z, B.SLATE); S(fx, G + 2, z, B.SLATE); } /* two-block stall riser under window */
        /* window opening y 10..13 (entrance open y 9..13) */
        for (var y = 14; y <= 14; y++) S(fx, y, z, u.fascia);
      }
      /* fascia band y 14 across the front, plus upper band */
      for (z = u.z0; z <= u.z1; z++) { S(fx, 14, z, u.fascia); }
      u.zc = zc; u.fx = fx; u.bx = bx;
      META.shops.push({ id: u.id, side: s < 0 ? 'west' : 'east', front: fx, back: bx, z0: u.z0, z1: u.z1, entranceZ: zc });
    });
    /* back service alleys behind shops, floor already paved */
    for (var z = -21; z <= 54; z++) {
      for (var x = -32; x <= -27; x++) S(x, G, z, ((x + z) & 1) ? B.CONCRETE : B.PAVE);
      for (x = 27; x <= 32; x++) S(x, G, z, ((x + z) & 1) ? B.CONCRETE : B.PAVE);
    }
  }

  /* ================= WHITE PILLARS ================= */
  function buildPillars() {
    for (var z = CZ1 - 2; z >= CZ0; z -= 7) {
      [-11, 11].forEach(function (x) {
        box(x, G + 1, z, x, 16, z, B.WOOL);
        S(x, G + 1, z, B.SLATE);
      });
    }
  }

  /* ================= BARREL-VAULT SKYLIGHT ROOF ================= */
  var VZ0 = -40, VZ1 = 56;
  function archY(x) {
    var r = 12.5;
    var t = 1 - (x * x) / (r * r);
    if (t < 0) t = 0;
    return 16 + Math.round(9 * Math.sqrt(t));
  }
  function buildVault() {
    for (var z = VZ0; z <= VZ1; z++) {
      var rib = ((z - VZ0) % 5) === 0;
      var rib2 = ((z - VZ0) % 5) === 1;
      for (var x = -12; x <= 12; x++) {
        var y = archY(x);
        if (rib || rib2) {
          /* white steel rib, two blocks thick along z; perforations punched in the second slice only */
          var hole = rib2 && (Math.abs(x) % 3 === 1) && y < 24 && y > 17;
          if (!hole) S(x, y, z, B.WOOL);
          else S(x, y, z, B.COBALTBLOCK);
          if (rib) S(x, y + 1, z, B.WOOL);
        } else {
          /* twilight-blue skylight panes, a cracked section near the middle */
          var cracked = z >= 6 && z <= 8 && x >= 2 && x <= 5;
          S(x, y, z, cracked ? B.SLATE : (((x + z) & 3) === 0 ? B.LAZBLOCK : B.COBALTBLOCK));
        }
      }
      /* side spring walls above the shop fascias */
      [-12, 12].forEach(function (sx) { for (var yy = 15; yy <= 16; yy++) if (!Gt(sx, yy, z)) S(sx, yy, z, B.WOOL); });
    }
    /* central ceiling spine beam under the crown, with hanging mall lights */
    for (z = VZ0; z <= VZ1; z++) S(0, 24, z, B.WOOL);
    for (z = VZ0 + 3; z <= VZ1; z += 8) {
      S(0, 23, z, B.IRONBLOCK);
      S(0, 22, z, (z % 16 === 3) ? B.IRONBLOCK : B.LAMP);
    }
  }

  /* ================= ESCALATORS & UPPER LEVEL ================= */
  /* twin escalators rise northward: bottom at z=-22 (surface 8) to top step z=-28 (surface 14) */
  function buildEscalators() {
    var lanes = [[-5, -2], [2, 5]];
    lanes.forEach(function (ln) {
      for (var i = 0; i < 6; i++) {
        var z = -23 - i, top = G + 1 + i;
        for (var x = ln[0]; x <= ln[1]; x++) {
          for (var y = G; y < top; y++) S(x, y, z, B.BLACKSTONE);
          /* dark grooved tread with a bright yellow safety lip on the front edge */
          S(x, top, z, (x === ln[0] || x === ln[1]) ? B.WOOLYELLOW : ((i % 2) ? B.BLACKSTONE : B.DEEPSLATE));
        }
      }
    });
    /* narrow centre divider and outer balustrades */
    [-6, 0, 6].forEach(function (x) {
      box(x, G + 1, -21, x, G + 2, -21, B.BLACKSTONE);
      S(x, G + 3, -21, B.IRONBLOCK);
      for (var i = 0; i < 6; i++) {
        var z = -23 - i, top = G + 1 + i;
        for (var y = G; y <= top; y++) S(x, y, z, B.SLATE);
        S(x, top + 1, z, B.BLACKSTONE);
        S(x, top + 2, z, B.IRONBLOCK);
        S(x, top + 3, z, B.IRONBLOCK);
      }
      box(x, UY + 1, -29, x, UY + 2, -29, B.BLACKSTONE);
      S(x, UY + 3, -29, B.IRONBLOCK);
    });
    /* glass-framed side panels: dark base already, silver posts every step on outer sides */
    [-6, 6].forEach(function (x) {
      for (var i = 0; i < 6; i += 2) {
        var z = -23 - i, top = G + 1 + i;
        S(x, top + 2, z, B.CRYWHITE);
      }
    });
  }

  function upperFloorTile(x, z) {
    var h = hsh(x, z, 11);
    if (((z % 8) + 8) % 8 === 0) return B.SLATE;
    return h > 0.6 ? B.PAVE : B.CONCRETE;
  }
  function buildUpper() {
    /* upper landing at the top of the escalators */
    for (var x = -16; x <= 16; x++) for (var z = -40; z <= -29; z++) S(x, UY, z, upperFloorTile(x, z));
    /* short upper balcony arms beside the escalator head, overlooking the concourse */
    for (z = -28; z <= -23; z++) {
      for (x = -16; x <= -12; x++) S(x, UY, z, upperFloorTile(x, z));
      for (x = 12; x <= 16; x++) S(x, UY, z, upperFloorTile(x, z));
    }
    /* support under the balcony arms */
    box(-16, 13, -28, -13, 13, -23, B.WOOL);
    box(13, 13, -28, 16, 13, -23, B.WOOL);
    /* north upper corridor */
    for (x = -16; x <= 16; x++) for (z = -58; z <= -41; z++) S(x, UY, z, upperFloorTile(x, z));
    /* support: galleries rest on shop ceilings (y=15) already; landing rests on filled mass */
    box(-16, G + 1, -40, 16, UY - 1, -29, B.CONCRETE);
    /* keep escalator stair volume: re-stamp steps after fill */
    /* railings along gallery inner edges, glass-framed: dark posts + silver top rail */
    for (z = -28; z <= -23; z++) {
      [-12, 12].forEach(function (rx) {
        if (z >= 14 && z <= 15 && rx === 12) return; /* drop-down gap on the east gallery */
        S(rx, UY + 1, z, (z % 3 === 0) ? B.BLACKSTONE : B.IRONBLOCK);
        S(rx, UY + 2, z, B.IRONBLOCK);
      });
    }
    /* landing south edge railing, open where escalators arrive */
    for (x = -16; x <= 16; x++) {
      if ((x >= -5 && x <= -2) || (x >= 2 && x <= 5)) continue;
      if (x <= -12 || x >= 12) continue;
      S(x, UY + 1, -29, (x % 3 === 0) ? B.BLACKSTONE : B.IRONBLOCK);
      S(x, UY + 2, -29, B.IRONBLOCK);
    }
    /* upper outer walls */
    box(-27, UY + 1, -58, -27, 22, 30, B.WSTONE);
    box(27, UY + 1, -58, 27, 22, 30, B.WSTONE);
    box(-27, UY + 1, -59, 27, 22, -59, B.WSTONE);
    /* gallery south ends closed */
    box(-26, UY + 1, 31, -12, 20, 31, B.WSTONE);
    box(12, UY + 1, 31, 26, 20, 31, B.WSTONE);
  }

  /* ================= FONT FOR SHOP SIGNS ================= */
  var FONT = {
    A: ['0110', '1001', '1111', '1001', '1001'], B: ['1110', '1001', '1110', '1001', '1110'],
    C: ['0111', '1000', '1000', '1000', '0111'], D: ['1110', '1001', '1001', '1001', '1110'],
    E: ['1111', '1000', '1110', '1000', '1111'], F: ['1111', '1000', '1110', '1000', '1000'],
    G: ['0111', '1000', '1011', '1001', '0111'], H: ['1001', '1001', '1111', '1001', '1001'],
    I: ['111', '010', '010', '010', '111'], J: ['0011', '0001', '0001', '1001', '0110'],
    K: ['1001', '1010', '1100', '1010', '1001'], L: ['1000', '1000', '1000', '1000', '1111'],
    M: ['10001', '11011', '10101', '10001', '10001'], N: ['1001', '1101', '1011', '1001', '1001'],
    O: ['0110', '1001', '1001', '1001', '0110'], P: ['1110', '1001', '1110', '1000', '1000'],
    R: ['1110', '1001', '1110', '1010', '1001'], S: ['0111', '1000', '0110', '0001', '1110'],
    T: ['11111', '00100', '00100', '00100', '00100'], U: ['1001', '1001', '1001', '1001', '0110'],
    W: ['10001', '10001', '10101', '11011', '10001'], Y: ['10001', '01010', '00100', '00100', '00100'],
    ' ': ['00', '00', '00', '00', '00']
  };
  function textWidth(chars) {
    var w = 0;
    for (var i = 0; i < chars.length; i++) { var g = FONT[chars[i]]; w += (g ? g[0].length : 3) + 1; }
    return w - 1;
  }
  /* sign on a plane of constant x, facing the concourse; letters sit one block toward the concourse */
  function signX(chars, x, yTop, zStart, dir, b) {
    var z = zStart;
    for (var i = 0; i < chars.length; i++) {
      var g = FONT[chars[i]];
      if (!g) continue;
      var w = g[0].length;
      for (var r = 0; r < 5; r++) for (var c = 0; c < w; c++) {
        var on = dir > 0 ? g[r][c] : g[r][w - 1 - c];
        if (on === '1') S(x, yTop - r, z + c, b);
      }
      z += w + 1;
    }
  }

  /* ================= SHOP INTERIORS ================= */
  function shelfRun(x, z0, z1, y0, b, item) {
    for (var z = z0; z <= z1; z++) for (var y = y0; y <= y0 + 3; y++) S(x, y, z, (y === y0 || y === y0 + 2) ? b : item);
  }
  function tableSet(x, z, top) {
    S(x, G + 1, z, B.LPOST);
    S(x, G + 2, z, top);
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
      if (!Gt(x + d[0], G + 1, z + d[1])) S(x + d[0], G + 1, z + d[1], B.BLACKSTONE);
    });
  }
  function counter(x0, z0, x1, z1, base, top) {
    box(x0, G + 1, z0, x1, G + 1, z1, base);
    box(x0, G + 2, z0, x1, G + 2, z1, top);
  }

    /* sign backing boards so letters read against the fascia */
    UNITS.forEach(function (u) {
      if (u.id === 'cafe' || u.id === 'east_corridor') return;
      var bx2 = u.side < 0 ? -13 : 13;
      for (var zz = u.z0; zz <= u.z1; zz++) for (var yy = 14; yy <= 18; yy++) S(bx2, yy, zz, u.fascia);
    });

  function buildInteriors() {
    var u, z, x;
    /* ---- GREGGS (west) ---- */
    u = unitById('greggs');
    for (x = -25; x <= -13; x++) for (z = u.z0; z <= u.z1; z++) S(x, G, z, x <= -20 ? (((x + z) & 1) ? B.BLACKSTONE : B.WOOL) : (((z % 2) + 2) % 2 ? B.PLANKS : B.SANDSTONE));
    /* chilled grab-and-go shelves on the back wall */
    shelfRun(-25, u.z0 + 1, u.z1 - 1, G + 1, B.IRONBLOCK, B.CRYWHITE);
    /* service counter island */
    counter(-19, u.z0 + 4, -17, u.z1 - 4, B.BLACKSTONE, B.PLANKS);
    /* cafe tables on the right (south) side */
    tableSet(-15, u.z0 + 2, B.PLANKS); tableSet(-15, u.z0 + 6, B.PLANKS);
    /* back service shutter */
    /* sign: blue fascia with four yellow squares and GREGGS */
    for (z = u.z0; z <= u.z1; z++) S(-12, 14, z, B.BLACKSTONE);
    signX(['G', 'R', 'E', 'G', 'G', 'S'], -12, 18, u.zc - 8, 1, B.WOOLBLUE);
    for (var q = 0; q < 2; q++) for (var q2 = 0; q2 < 2; q2++) S(-12, 18 - q, u.zc - 11 + q2, B.WOOLYELLOW);

    /* ---- BOOTS (west) ---- */
    u = unitById('boots');
    for (x = -25; x <= -13; x++) for (z = u.z0; z <= u.z1; z++) S(x, G, z, B.MARKW);
    shelfRun(-25, u.z0 + 1, u.z1 - 1, G + 1, B.WOOL, B.CRYCYAN);
    shelfRun(-21, u.z0 + 2, u.z0 + 6, G + 1, B.WOOL, B.WOOLBLUE);
    counter(-16, u.z1 - 5, -14, u.z1 - 2, B.WOOLBLUE, B.WOOL);
    for (z = u.z0; z <= u.z1; z++) S(-12, 14, z, B.WOOLBLUE);
    signX(['B', 'O', 'O', 'T', 'S'], -12, 18, u.zc - 6, 1, B.CRYWHITE);

    /* ---- TRESPASS (west) ---- */
    u = unitById('trespass');
    for (x = -25; x <= -13; x++) for (z = u.z0; z <= u.z1; z++) S(x, G, z, B.SLATE);
    shelfRun(-25, u.z0 + 1, u.z1 - 1, G + 1, B.DARKSTONE, B.ORANGEWOOL);
    /* clothing racks */
    for (z = u.z0 + 3; z <= u.z0 + 9; z++) { S(-18, G + 1, z, B.IRONBLOCK); S(-18, G + 2, z, (z & 1) ? B.WOOLBLUE : B.DARKSTONE); }
    for (z = u.z0; z <= u.z1; z++) S(-12, 14, z, B.SLATE);
    signX(['T', 'R', 'E', 'S', 'P', 'A', 'S', 'S'], -12, 18, u.zc - 12, 1, B.CRYWHITE);

    /* ---- CAFE NOOK (west, beside escalators) ---- */
    u = unitById('cafe');
    for (x = -25; x <= -13; x++) for (z = u.z0; z <= u.z1; z++) S(x, G, z, ((z % 3) + 3) % 3 ? B.PLANKS : B.SANDSTONE);
    box(-26, G + 1, u.z0, -26, 12, u.z1, B.BRICK);
    box(-25, G + 1, u.z0, -13, 12, u.z0, B.BRICK);
    /* menu boards */
    box(-25, G + 3, -18, -25, G + 5, -14, B.BLACKSTONE);
    S(-25, G + 4, -17, B.WOOL); S(-25, G + 4, -15, B.WOOLYELLOW);
    /* round cafe tables */
    tableSet(-20, -16, B.WOOL); tableSet(-16, -12, B.WOOL); tableSet(-20, -8, B.WOOL); tableSet(-16, -3, B.WOOL); tableSet(-21, 2, B.WOOL);
    /* service counter at the back */
    counter(-24, 4, -22, 6, B.LOG, B.PLANKS);

    /* ---- PANDORA (east, replaces the former club shop) ---- */
    u = unitById('pandora');
    for (x = 13; x <= 25; x++) for (z = u.z0; z <= u.z1; z++) S(x, G, z, B.MARKW);
    /* white jewellery wall cabinets with lit shelves */
    shelfRun(25, u.z0 + 1, u.z1 - 1, G + 1, B.WOOL, B.CRYWHITE);
    counter(18, u.z0 + 3, 20, u.z0 + 6, B.WOOL, B.CRYWHITE);
    counter(18, u.z1 - 6, 20, u.z1 - 3, B.WOOL, B.CRYWHITE);
    for (z = u.z0; z <= u.z1; z++) S(12, 14, z, B.WOOL);
    signX(['P', 'A', 'N', 'D', 'O', 'R', 'A'], 12, 18, u.z1 - 2, -1, B.BLACKSTONE);

    /* ---- WARREN JAMES (east) ---- */
    u = unitById('warren_james');
    for (x = 13; x <= 25; x++) for (z = u.z0; z <= u.z1; z++) S(x, G, z, ((x + z) & 1) ? B.WSTONE : B.MARKW);
    shelfRun(25, u.z0 + 1, u.z1 - 1, G + 1, B.BLACKSTONE, B.GLOWROCK);
    /* gold-lit glass display cabinets */
    counter(17, u.z0 + 2, 18, u.z0 + 6, B.BLACKSTONE, B.GOLDBLOCK);
    counter(17, u.z1 - 6, 18, u.z1 - 2, B.BLACKSTONE, B.GOLDBLOCK);
    counter(21, u.zc - 1, 22, u.zc + 1, B.BLACKSTONE, B.GLOWROCK);
    for (z = u.z0; z <= u.z1; z++) S(12, 14, z, B.WOOL);
    signX(['W', 'A', 'R', 'R', 'E', 'N'], 12, 18, u.z1 - 1, -1, B.BLACKSTONE);
    signX(['J', 'A', 'M', 'E', 'S'], 12, 18, u.zc - 2, -1, B.BLACKSTONE);

    /* ---- GREEN & YELLOW STORE (east) ---- */
    u = unitById('greenstore');
    for (x = 13; x <= 25; x++) for (z = u.z0; z <= u.z1; z++) S(x, G, z, B.PAVE);
    /* freezer aisles */
    for (var fz = u.z0 + 2; fz <= u.z1 - 2; fz++) {
      S(17, G + 1, fz, B.IRONBLOCK); S(17, G + 2, fz, (fz & 1) ? B.CRYCYAN : B.CRYWHITE);
      S(21, G + 1, fz, B.IRONBLOCK); S(21, G + 2, fz, (fz & 1) ? B.CRYWHITE : B.CRYCYAN);
    }
    shelfRun(25, u.z0 + 1, u.z1 - 1, G + 1, B.IRONBLOCK, B.WOOLBLUE);
    for (z = u.z0; z <= u.z1; z++) { S(12, 14, z, B.MOSSBLK); S(12, 13, z, (z === u.z0 || z === u.z1) ? B.MOSSBLK : B.WOOLYELLOW); }
    signX(['F', 'A', 'R', 'M', 'F', 'O', 'O', 'D', 'S'].map(function (c) { return c; }), 12, 18, u.z1 - 1, -1, B.WOOLYELLOW);

    /* ---- EAST SIDE CORRIDOR with vending machines ---- */
    u = unitById('east_corridor');
    for (x = 13; x <= 25; x++) for (z = u.z0; z <= u.z1; z++) S(x, G, z, ((x + z) & 1) ? B.SLATE : B.PAVE);
    for (var vz = -18; vz <= -10; vz += 4) {
      box(25, G + 1, vz, 25, G + 4, vz + 2, B.BLACKSTONE);
      S(24, G + 2, vz + 1, B.CRYCYAN); S(24, G + 3, vz + 1, B.WOOLBLUE);
    }
  }

  /* ================= UPPER LEVEL SHOPS ================= */
  function buildUpperShops() {
    /* Alan Barber Shop, upper east, facing the north upper corridor */
    var x0 = 17, x1 = 26, z0 = -57, z1 = -42;
    for (var x = x0; x <= x1; x++) for (var z = z0; z <= z1; z++) S(x, UY, z, ((z % 2) + 2) % 2 ? B.PLANKS : B.SANDSTONE);
    /* glass front along x=17: framed openings, black stall band */
    for (z = z0; z <= z1; z++) {
      var entrance = z >= -50 && z <= -48;
      var post = z === z0 || z === z1 || z === -51 || z === -47 || ((z - z0) % 4 === 0);
      if (post) col(17, z, UY + 1, UY + 6, B.BLACKSTONE);
      else if (!entrance) S(17, UY + 1, z, B.BLACKSTONE);
      S(17, UY + 6, z, B.BLACKSTONE);
    }
    box(x0, UY + 7, z0, x1, UY + 7, z1, B.WOOL);
    /* horizontal wood-slat accent walls */
    for (x = x0 + 1; x <= x1; x++) for (var y = UY + 1; y <= UY + 5; y++) {
      S(x, y, z0, (y & 1) ? B.PLANKS : B.LOG);
      S(x, y, z1, (y & 1) ? B.PLANKS : B.LOG);
    }
    for (z = z0; z <= z1; z++) for (y = UY + 1; y <= UY + 5; y++) S(x1, y, z, (y & 1) ? B.PLANKS : B.LOG);
    /* long black padded waiting bench against the front glass */
    box(18, UY + 1, -56, 18, UY + 1, -53, B.BLACKSTONE);
    /* gold-and-black barber chairs */
    [[21, -54], [21, -50], [21, -46]].forEach(function (p) {
      S(p[0], UY + 1, p[1], B.GOLDBLOCK);
      S(p[0], UY + 2, p[1], B.BLACKSTONE);
      S(p[0] + 1, UY + 2, p[1], B.BLACKSTONE);
      S(p[0] + 1, UY + 3, p[1], B.BLACKSTONE);
    });
    /* mirror and sink stations with product shelves along the back wall */
    for (z = -56; z <= -44; z += 3) {
      S(25, UY + 2, z, B.LOG);
      S(25, UY + 3, z, B.CRYWHITE);
      S(25, UY + 4, z, B.IRONBLOCK);
      S(24, UY + 1, z, B.LOG);
    }
    /* bright white ceiling light panels */
    for (x = 20; x <= 23; x++) for (z = -54; z <= -45; z += 4) S(x, UY + 7, z, B.QLANTERN);
    /* barber pole inside the door */
    col(18, -47, UY + 1, UY + 4, B.WOOL);
    S(18, UY + 2, -47, B.RUBYBLOCK); S(18, UY + 4, -47, B.WOOLBLUE);
    /* black and gold sign above the front */
    box(16, UY + 6, z0, 16, UY + 6, z1, B.BLACKSTONE);

    /* upper west shop: Supercuts-style salon, so the upper floor is not a blank wall */
    x0 = -26; x1 = -17;
    for (x = x0; x <= x1; x++) for (z = z0; z <= z1; z++) S(x, UY, z, B.PAVE);
    for (z = z0; z <= z1; z++) {
      entrance = z >= -50 && z <= -48;
      post = z === z0 || z === z1 || z === -51 || z === -47 || ((z - z0) % 4 === 0);
      if (post) col(-17, z, UY + 1, UY + 6, B.SLATE);
      else if (!entrance) S(-17, UY + 1, z, B.SLATE);
      S(-17, UY + 6, z, B.RUBYBLOCK);
    }
    box(x0, UY + 7, z0, x1, UY + 7, z1, B.WOOL);
    for (z = -55; z <= -44; z += 3) { S(-25, UY + 1, z, B.BLACKSTONE); S(-25, UY + 2, z, B.BLACKSTONE); S(-25, UY + 3, z, B.CRYWHITE); }
  }

  /* ================= CENTRAL KIOSKS ================= */
  function buildKiosks() {
    /* black-framed display kiosk */
    box(-3, G + 1, 30, 3, G + 1, 36, B.BLACKSTONE);
    box(-3, G + 2, 30, 3, G + 2, 36, B.PLANKS);
    for (var x = -3; x <= 3; x++) { S(x, G + 3, 30, B.BLACKSTONE); S(x, G + 3, 36, B.BLACKSTONE); }
    for (var z = 30; z <= 36; z++) { S(-3, G + 3, z, B.BLACKSTONE); S(3, G + 3, z, B.BLACKSTONE); }
    box(-2, G + 3, 31, 2, G + 3, 35, B.SANDSTONE);
    /* canopy */
    box(-4, G + 6, 29, 4, G + 6, 37, B.BLACKSTONE);
    [[-3, 30], [3, 30], [-3, 36], [3, 36]].forEach(function (p) { col(p[0], p[1], G + 4, G + 5, B.BLACKSTONE); });

    /* circular market stall */
    for (x = -3; x <= 3; x++) for (z = 12; z <= 18; z++) {
      var dx = x, dz = z - 15;
      if (dx * dx + dz * dz <= 10) { S(x, G + 1, z, B.LOG); S(x, G + 2, z, B.PLANKS); }
      if (dx * dx + dz * dz <= 3) S(x, G + 3, z, B.WOOLYELLOW);
    }
    col(0, 15, G + 3, G + 5, B.LOG);
    box(-3, G + 6, 12, 3, G + 6, 18, B.RUBYBLOCK);

    /* information totem */
    box(0, G + 1, -2, 0, G + 6, -1, B.BLACKSTONE);
    box(-1, G + 1, -2, 1, G + 1, -1, B.SLATE);
    S(0, G + 5, -2, B.CRYWHITE); S(0, G + 4, -2, B.CRYWHITE); S(0, G + 3, -2, B.CRYCYAN);
    S(0, G + 2, -2, B.CRYWHITE);
  }

  /* ================= DOORS, WINDOWS, FEATURES ================= */
  function shutterDoor(id, name, x0, z0, x1, z1, y0, h, zoneFrom, zoneTo, cost) {
    var cells = [];
    for (var x = x0; x <= x1; x++) for (var z = z0; z <= z1; z++) for (var y = y0; y < y0 + h; y++) {
      var b = ((y - y0) % 2 === 0) ? B.IRONBLOCK : B.SLATE;
      if (y === y0) b = B.BLACKSTONE;
      S(x, y, z, b);
      cells.push([x, y, z, b]);
    }
    DOORS[id] = { id: id, name: name, cells: cells, open: false, zoneFrom: zoneFrom, zoneTo: zoneTo, cost: cost,
      x: (x0 + x1) / 2, y: y0, z: (z0 + z1) / 2, bounds: [x0, y0, z0, x1, y0 + h - 1, z1] };
    DOOR_ORDER.push(id);
  }
  function boardedShutter(wx, wz, axis, face, y0, width, tag) {
    var cells = [], boards = [];
    for (var i = 0; i < width; i++) for (var y = y0; y <= y0 + 2; y++) {
      var x = axis === 'x' ? wx + i : wx, z = axis === 'x' ? wz : wz + i;
      var board = y === y0 || y === y0 + 2 || (y === y0 + 1 && (i === 0 || i === width - 1));
      S(x, y, z, board ? (hsh(x, z, y) > 0.7 ? B.ROTLOG : B.PLANKS) : B.SLATE);
      cells.push([x, y, z]);
      if (board) boards.push([x, y, z]);
    }
    var cx = axis === 'x' ? wx + (width - 1) / 2 : wx, cz = axis === 'x' ? wz : wz + (width - 1) / 2;
    var dx = face === 'east' ? 1 : face === 'west' ? -1 : 0, dz = face === 'south' ? 1 : face === 'north' ? -1 : 0;
    var out = [Math.round(cx + dx * 2), y0, Math.round(cz + dz * 2)];
    META.boardedWindows.push({ id: tag, x: cx, y: y0, z: cz, facing: face, width: width, height: 3, cells: cells, boards: boards, zombieApproach: out });
    META.zombieSpawns.push({ window: tag, x: out[0], y: out[1], z: out[2] });
  }

  function perkMachine(id, name, x, z, y, face, main, accent, spot) {
    var dx = face === 'east' ? 1 : face === 'west' ? -1 : 0, dz = face === 'south' ? 1 : face === 'north' ? -1 : 0;
    var wx = dz !== 0 ? 1 : 0, wz = dx !== 0 ? 1 : 0;
    for (var w = 0; w < 3; w++) {
      var px = x + wx * w, pz = z + wz * w;
      S(px, y, pz, B.BLACKSTONE);
      S(px, y + 1, pz, w === 1 ? B.BLACKSTONE : main);
      S(px, y + 2, pz, w === 1 ? accent : main);
      S(px, y + 3, pz, w === 1 ? main : accent);
      S(px, y + 4, pz, w === 1 ? main : accent);
    }
    META.perkMachines.push({ id: id, name: name, x: x, y: y, z: z, facing: face, interact: spot || [x + wx + dx, y, z + wz + dz] });
  }
  function mysteryBox(id, x, z, y, face, primary) {
    var dx = face === 'east' ? 1 : face === 'west' ? -1 : 0, dz = face === 'south' ? 1 : face === 'north' ? -1 : 0;
    var wx = dz !== 0 ? 1 : 0, wz = dx !== 0 ? 1 : 0;
    for (var w = 0; w < 3; w++) {
      var px = x + wx * w, pz = z + wz * w;
      S(px, y, pz, w === 1 ? B.COPPERBLOCK : B.LOG);
      S(px, y + 1, pz, w === 1 ? B.CRYCYAN : B.PLANKS);
      S(px, y + 2, pz, B.IRONBLOCK);
    }
    S(x + wx, y + 3, z + wz, B.CRYCYAN);
    if (primary) { S(x + wx, y + 4, z + wz, B.CRYCYAN); }
    META.mysteryBoxSpots.push({ id: id, primary: !!primary, x: x, y: y, z: z, facing: face, pad: [x, y - 1, z], interact: [x + wx + dx, y, z + wz + dz] });
  }
  function buildPackAPunch() {
    var x = -1, z = -36, y = UY + 1;
    box(x, y, z, x + 2, y, z + 1, B.BLACKSTONE);
    box(x, y + 1, z, x + 2, y + 3, z + 1, B.DSBRICK);
    S(x, y + 1, z + 1, B.IRONBLOCK); S(x + 2, y + 1, z + 1, B.IRONBLOCK);
    S(x + 1, y + 1, z + 1, B.CRYCYAN); S(x + 1, y + 2, z + 1, B.CRYCYAN); S(x + 1, y + 3, z + 1, B.LAZBLOCK);
    S(x, y + 4, z, B.IRONBLOCK); S(x + 2, y + 4, z, B.IRONBLOCK); S(x + 1, y + 4, z, B.CRYCYAN);
    S(x + 1, y + 4, z + 1, B.CRYCYAN);
    META.packAPunch = { id: 'pack_a_punch', x: x + 1, y: y, z: z, facing: 'south', interact: [x + 1, y, z + 3] };
  }

  function buildDoorsAndFeatures() {
    /* shop entrance shutters, 3 wide, 5 high */
    UNITS.forEach(function (u) {
      if (u.open) return;
      var zc = u.zc;
      shutterDoor(u.id + '_shutter', u.id + ' security shutter', u.fx, zc - 1, u.fx, zc + 1, G + 1, 5, 'concourse', u.id, u.id === 'greggs' ? 750 : 1000);
    });
    /* upper mezzanine shutter across the landing approach, and upper shop shutters */
    shutterDoor('alan_shutter', 'Alan Barber Shop shutter', 17, -50, 17, -48, UY + 1, 5, 'upper', 'alan', 1250);
    shutterDoor('salon_shutter', 'Upper west salon shutter', -17, -50, -17, -48, UY + 1, 5, 'upper', 'salon', 1000);
    shutterDoor('mezz_west', 'West gallery shutter', -16, -29, -12, -29, UY + 1, 4, 'upper', 'gallery_west', 1000);
    shutterDoor('mezz_east', 'East gallery shutter', 12, -29, 16, -29, UY + 1, 4, 'upper', 'gallery_east', 1000);
    shutterDoor('escalator_left', 'Left escalator top shutter', -5, -29, -2, -29, UY + 1, 4, 'concourse', 'upper', 1250);
    shutterDoor('escalator_right', 'Right escalator top shutter', 2, -29, 5, -29, UY + 1, 4, 'concourse', 'upper', 1250);
    shutterDoor('service_west', 'West service alley shutter', -32, 6, -27, 6, G + 1, 4, 'alley_west', 'alley_west_north', 750);
    shutterDoor('service_east', 'East service alley shutter', 27, 6, 32, 6, G + 1, 4, 'alley_east', 'alley_east_north', 750);

    /* boarded back shutters: two per lower shop, plus upper and south entrance */
    UNITS.forEach(function (u) {
      var face = u.side < 0 ? 'west' : 'east';
      boardedShutter(u.bx, u.z0 + 2, 'z', face, G + 1, 3, u.id + '_back_a');
      boardedShutter(u.bx, u.z1 - 4, 'z', face, G + 1, 3, u.id + '_back_b');
    });
    boardedShutter(-4, CZ1 + 1, 'x', 'south', G + 1, 3, 'south_entrance_a');
    boardedShutter(2, CZ1 + 1, 'x', 'south', G + 1, 3, 'south_entrance_b');

    /* perks */
    perkMachine('quick_revive', 'Quick Revive', -1, 2, G + 1, 'south', B.CRYCYAN, B.WOOLBLUE);
    perkMachine('speed_cola', 'Speed Cola', -24, -6, G + 1, 'east', B.MOSSBLK, B.WOOL);
    perkMachine('juggernog', 'Juggernog', 20, -52, UY + 1, 'west', B.RUBYBLOCK, B.WOOL);
    perkMachine('double_tap', 'Double Tap', 23, 30, G + 1, 'west', B.ORANGEWOOL, B.WOOLYELLOW, [21, G + 1, 30]);
    perkMachine('stamin_up', 'Stamin-Up', 23, 12, G + 1, 'west', B.WOOLYELLOW, B.GOLDBLOCK);

    /* mystery boxes */
    mysteryBox('cafe_nook', -23, -18, G + 1, 'east', true);
    mysteryBox('greggs_back', -23, 26, G + 1, 'east', false);
    mysteryBox('alan_barber', 23, -44, UY + 1, 'west', false);
    mysteryBox('greenstore_back', 23, 20, G + 1, 'west', false);

    buildPackAPunch();

    /* zombies grit: cracked tiles, overturned bench */
    [[-4, 44], [5, 20], [-6, 8], [3, -10], [0, 38]].forEach(function (p) { S(p[0], G, p[1], B.SLATE); });
    box(-7, G + 1, 46, -5, G + 1, 46, B.LOG);
    S(-6, G + 2, 46, B.PLANKS);

    META.spawn = { x: 0, y: G + 1, z: 50, yaw: 'north', note: 'south end of the main concourse, looking north toward the kiosks and escalators' };
    META.landmarks = {
      concourse: { x: 0, y: G + 1, z: 16 },
      escalators: { x: 0, y: G + 1, z: -20 },
      upperMezzanine: { x: 0, y: UY + 1, z: -33 },
      cafeNook: { x: -19, y: G + 1, z: -8 },
      greggs: { x: -18, y: G + 1, z: 31 },
      alanBarber: { x: 21, y: UY + 1, z: -49 },
      pandora: { x: 19, y: G + 1, z: 47 },
      warrenJames: { x: 19, y: G + 1, z: 31 },
      greenstore: { x: 19, y: G + 1, z: 15 },
      boots: { x: -19, y: G + 1, z: 15 },
      trespass: { x: -19, y: G + 1, z: 47 },
      infoTotem: { x: 0, y: G + 1, z: -1 },
      displayKiosk: { x: 0, y: G + 1, z: 33 },
      marketStall: { x: 0, y: G + 1, z: 15 }
    };
  }

  function connectSigns() {
    /* signs are drawn after fascia; nothing else */
  }


  /* ================= POLISH: projecting signs and richer shop windows ================= */
  function projectSigns() {
    UNITS.forEach(function (u) {
      if (u.id === 'cafe' || u.id === 'east_corridor') return;
      var px = u.side < 0 ? -10 : 10;
      var back = u.side < 0 ? -11 : 11;
      for (var z = u.z0 + 1; z <= u.z1 - 1; z++) {
        for (var y = 14; y <= 18; y++) {
          var letter = Gt(u.fx, y, z);
          /* copy the sign one step into the concourse, in front of the columns */
          if (letter && letter !== u.fascia && letter !== B.SLATE && letter !== B.WOOL) {
            S(px, y, z, letter);
            if (!Gt(back, y, z)) S(back, y, z, u.fascia);
          } else if (!Gt(px, y, z) && letter === u.fascia) {
            S(px, y, z, u.fascia);
          }
        }
      }
      /* connect panel ends back to the shop front so nothing floats */
      [u.z0 + 1, u.z1 - 1].forEach(function (z) {
        for (var y = 14; y <= 18; y++) {
          S(px, y, z, u.fascia);
          if (!Gt(back, y, z)) S(back, y, z, u.fascia);
        }
      });
    });
  }
  function enrichWindows() {
    /* Greggs: menu boards and more counter goods */
    var u = unitById('greggs');
    box(-25, G + 4, u.z0 + 2, -25, G + 5, u.z0 + 6, B.BLACKSTONE);
    S(-24, G + 4, u.z0 + 3, B.WOOLBLUE); S(-24, G + 5, u.z0 + 5, B.WOOLYELLOW);
    for (var z = u.z0 + 5; z <= u.z1 - 5; z += 2) S(-18, G + 3, z, (z & 1) ? B.SANDSTONE : B.WOOLYELLOW);
    /* Pandora lit cabinets */
    u = unitById('pandora');
    for (z = u.z0 + 2; z <= u.z1 - 2; z += 3) {
      counter(16, z, 17, z + 1, B.WOOL, B.CRYWHITE);
      S(16, G + 3, z, B.GOLDBLOCK);
    }
    /* Warren James extra gold cases */
    u = unitById('warren_james');
    for (z = u.z0 + 3; z <= u.z1 - 3; z += 4) S(19, G + 3, z, B.GLOWROCK);
    /* Boots product colour on shelves */
    u = unitById('boots');
    for (z = u.z0 + 2; z <= u.z1 - 2; z += 2) S(-24, G + 3, z, (z & 1) ? B.WOOLBLUE : B.CRYCYAN);
    /* green store freezer glow already; add aisle end caps */
    u = unitById('greenstore');
    S(17, G + 3, u.zc, B.WOOLYELLOW); S(21, G + 3, u.zc, B.MOSSBLK);
    /* cafe menu colour and hanging lights */
    S(-25, G + 5, -16, B.WOOLYELLOW);
  }


  function dropLoose() {
    var dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    for (var pass = 0; pass < 4; pass++) {
      var kill = [];
      for (var x = X0; x <= X1; x++) for (var y = Y0 + 1; y <= Y1; y++) for (var z = Z0; z <= Z1; z++) {
        var b = Gt(x, y, z);
        if (!b) continue;
        var touch = false;
        for (var i = 0; i < 6; i++) if (Gt(x + dirs[i][0], y + dirs[i][1], z + dirs[i][2])) touch = true;
        if (!touch) kill.push([x, y, z]);
      }
      kill.forEach(function (p) { S(p[0], p[1], p[2], 0); });
    }
  }

  var BUILT = false;
  var buildIterator = null;
  function* buildSteps() {
    loadIds();
    VOL.fill(0);
    META.boardedWindows = []; META.mysteryBoxSpots = []; META.perkMachines = []; META.lavaPits = []; META.landmarks = {}; META.zombieSpawns = []; META.shops = [];
    DOORS = {}; DOOR_ORDER = [];
    var steps = [buildShell, buildUnits, buildPillars, buildVault, buildEscalators, buildUpper, function () {
      /* re-stamp escalator steps in case later fills touched them */
    }, buildUpperShops, buildInteriors, buildKiosks, buildDoorsAndFeatures, enrichWindows, polishPass, dropLoose];
    for (var i = 0; i < steps.length; i++) { steps[i](); yield i; }
    BUILT = true;
  }
  function buildAll() {
    if (BUILT) { refreshLazyExports(); return; }
    if (!buildIterator) buildIterator = buildSteps();
    while (!buildIterator.next().done) {}
    buildIterator = null;
    refreshLazyExports();
  }
  function refreshLazyExports() {
    if (!exported && typeof refreshExports === 'function') refreshExports();
  }
  var exported = false;

  /* ================= PEAK POLISH PASS ================= */
  var MINI = {
    A: ['010', '101', '111', '101', '101'],
    B: ['110', '101', '110', '101', '110'],
    C: ['011', '100', '100', '100', '011'],
    D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '110', '100', '111'],
    F: ['111', '100', '110', '100', '100'],
    G: ['011', '100', '101', '101', '011'],
    I: ['111', '010', '010', '010', '111'],
    J: ['011', '001', '001', '101', '010'],
    L: ['100', '100', '100', '100', '111'],
    M: ['101', '111', '111', '101', '101'],
    N: ['101', '111', '111', '111', '101'],
    O: ['010', '101', '101', '101', '010'],
    P: ['110', '101', '110', '100', '100'],
    R: ['110', '101', '110', '101', '101'],
    S: ['011', '100', '010', '001', '110'],
    T: ['111', '010', '010', '010', '010'],
    W: ['101', '101', '111', '111', '101'],
    Y: ['101', '101', '010', '010', '010']
  };
  var MINI3 = {
    A: ['010', '111', '101'], B: ['110', '110', '110'], C: ['011', '100', '011'],
    D: ['110', '101', '110'], E: ['111', '110', '111'], G: ['011', '101', '011'],
    I: ['111', '010', '111'], J: ['011', '001', '110'], M: ['101', '111', '101'],
    N: ['101', '111', '101'], O: ['111', '101', '111'], P: ['110', '110', '100'],
    R: ['110', '110', '101'], S: ['011', '010', '110'], T: ['111', '010', '010'],
    W: ['101', '111', '101'], Y: ['101', '010', '010']
  };
  function drawMini(chars, x, yTop, zStart, dir, b, font) {
    var z = zStart;
    font = font || MINI;
    for (var i = 0; i < chars.length; i++) {
      var g = font[chars[i]];
      if (!g) { z += 2; continue; }
      var w = g[0].length;
      for (var r = 0; r < g.length; r++) for (var c = 0; c < w; c++) {
        var on = dir > 0 ? g[r][c] : g[r][w - 1 - c];
        if (on === '1') S(x, yTop - r, z + c, b);
      }
      z += (dir > 0 ? 1 : -1) * (w + 1);
    }
    return z;
  }
  function miniWidth(chars, font) {
    var w = 0;
    font = font || MINI;
    for (var i = 0; i < chars.length; i++) w += ((font[chars[i]] && font[chars[i]][0].length) || 1) + 1;
    return w - 1;
  }

  function clearProjectedSigns() {
    UNITS.forEach(function (u) {
      if (u.id === 'cafe' || u.id === 'east_corridor') return;
      var px = u.side < 0 ? -10 : 10;
      var mid = u.side < 0 ? -11 : 11;
      for (var z = u.z0; z <= u.z1; z++) for (var y = 14; y <= 20; y++) {
        S(px, y, z, 0);
        /* keep columns at mid */
        if (y >= 14 && Gt(mid, y, z) && Gt(mid, y, z) !== B.WOOL && Gt(mid, y, z) !== B.SLATE) {
          /* leave columns */
        }
      }
      /* wipe old letters on the shop front fascia */
      for (z = u.z0; z <= u.z1; z++) for (y = 14; y <= 19; y++) {
        var b = Gt(u.fx, y, z);
        if (b && b !== B.SLATE) S(u.fx, y, z, 0);
      }
    });
  }

  function fasciaBoard(u, board, y0, y1) {
    var px = u.side < 0 ? -10 : 10;
    var mid = u.side < 0 ? -11 : 11;
    for (var z = u.z0; z <= u.z1; z++) {
      for (var y = y0; y <= y1; y++) {
        S(px, y, z, board);
        if (!Gt(mid, y, z)) S(mid, y, z, board);
        if (y >= 14) S(u.fx, y, z, board);
      }
    }
  }

  var F2 = {
    A: ['01','11','11','10','10'],
    B: ['11','11','10','11','11'],
    C: ['11','10','10','10','11'],
    D: ['10','11','11','11','10'],
    E: ['11','10','11','10','11'],
    F: ['11','10','11','10','10'],
    G: ['11','10','11','01','11'],
    I: ['11','01','01','01','11'],
    J: ['01','01','01','11','10'],
    L: ['10','10','10','10','11'],
    M: ['10','11','11','11','10'],
    N: ['10','11','11','11','01'],
    O: ['11','10','10','10','11'],
    P: ['11','11','11','10','10'],
    R: ['11','10','11','11','10'],
    S: ['11','10','11','01','11'],
    T: ['11','01','01','01','01'],
    W: ['10','10','11','11','11'],
    Y: ['10','11','01','01','01'],
    ' ': ['00','00','00','00','00']
  };
  var F23 = {
    A: ['010','101','111'],
    B: ['110','110','110'],
    C: ['011','100','011'],
    D: ['110','101','110'],
    E: ['111','110','111'],
    F: ['111','110','100'],
    G: ['011','100','011'],
    I: ['010','010','010'],
    J: ['001','001','110'],
    L: ['100','100','111'],
    M: ['101','111','101'],
    N: ['101','111','101'],
    O: ['010','101','010'],
    P: ['110','110','100'],
    R: ['110','110','101'],
    S: ['011','010','110'],
    T: ['111','010','010'],
    W: ['101','101','111'],
    Y: ['101','010','010'],
    ' ': ['000','000','000']
  };
  var F4 = {
    A: ['010','101','111','101'],
    B: ['110','111','101','110'],
    C: ['011','100','100','011'],
    D: ['110','101','101','110'],
    E: ['111','110','100','111'],
    F: ['111','110','100','100'],
    G: ['011','100','101','011'],
    I: ['111','010','010','111'],
    J: ['011','001','101','010'],
    L: ['100','100','100','111'],
    M: ['101','111','101','101'],
    N: ['101','111','111','101'],
    O: ['010','101','101','010'],
    P: ['110','101','110','100'],
    R: ['110','101','110','101'],
    S: ['011','100','001','110'],
    T: ['111','010','010','010'],
    W: ['101','101','111','101'],
    Y: ['101','101','010','010'],
    ' ': ['000','000','000','000']
  };
  function textSpan(chars, font, gap) {
    var w = 0;
    for (var i = 0; i < chars.length; i++) {
      var g = font[chars[i]];
      w += (g ? g[0].length : 2) + (i ? gap : 0);
    }
    return w;
  }
  function drawText(chars, x, yTop, zLeft, rightDir, color, font, gap) {
    var z = zLeft;
    for (var i = 0; i < chars.length; i++) {
      var g = font[chars[i]];
      if (!g) continue;
      var w = g[0].length;
      for (var r = 0; r < g.length; r++) for (var c = 0; c < w; c++) {
        if (g[r][c] === '1') S(x, yTop - r, z + rightDir * c, color);
      }
      z += rightDir * (w + gap);
    }
  }
  function viewerLeft(u) { return u.side < 0 ? u.z1 : u.z0; }
  function rightDirOf(u) { return u.side < 0 ? -1 : 1; }
  function shiftZ(z, dir, n) { return z + dir * n; }

  function rebuildSigns() {
    clearProjectedSigns();
    var u, px, left, dir, span, pad;
    /* GREGGS */
    u = unitById('greggs'); px = -10;
    fasciaBoard(u, B.WOOLBLUE, 13, 20);
    left = viewerLeft(u); dir = rightDirOf(u);
    S(px, 19, left, B.WOOLYELLOW); S(px, 19, shiftZ(left, dir, 2), B.WOOLYELLOW);
    S(px, 17, left, B.WOOLYELLOW); S(px, 17, shiftZ(left, dir, 2), B.WOOLYELLOW);
    S(px, 16, left, B.WOOLYELLOW); S(px, 16, shiftZ(left, dir, 2), B.WOOLYELLOW);
    S(px, 14, left, B.WOOLYELLOW); S(px, 14, shiftZ(left, dir, 2), B.WOOLYELLOW);
    var gLeft = shiftZ(left, dir, 4);
    for (var k = 0; k < 12; k++) for (var y = 13; y <= 20; y++) S(px, y, shiftZ(gLeft, dir, k), B.BLACKSTONE);
    span = textSpan(['G','R','E'], F4, 1);
    pad = Math.floor((12 - span) / 2);
    drawText(['G','R','E'], px, 20, shiftZ(gLeft, dir, pad), dir, B.WOOL, F4, 1);
    span = textSpan(['G','G','S'], F4, 1);
    pad = Math.floor((12 - span) / 2);
    drawText(['G','G','S'], px, 16, shiftZ(gLeft, dir, pad), dir, B.WOOL, F4, 1);

    /* BOOTS */
    u = unitById('boots'); px = -10;
    fasciaBoard(u, B.WOOLBLUE, 14, 18);
    left = viewerLeft(u); dir = rightDirOf(u);
    span = textSpan(['B','O','O','T','S'], MINI, 0);
    pad = Math.floor(((u.z1 - u.z0 + 1) - span) / 2);
    drawText(['B','O','O','T','S'], px, 18, shiftZ(left, dir, pad), dir, B.WOOL, MINI, 0);

    /* TRESPASS */
    u = unitById('trespass'); px = -10;
    fasciaBoard(u, B.SLATE, 13, 20);
    left = viewerLeft(u); dir = rightDirOf(u);
    span = textSpan(['T','R','E','S'], F4, 1);
    pad = Math.floor(((u.z1 - u.z0 + 1) - span) / 2);
    drawText(['T','R','E','S'], px, 20, shiftZ(left, dir, pad), dir, B.WOOL, F4, 1);
    span = textSpan(['P','A','S','S'], F4, 1);
    pad = Math.floor(((u.z1 - u.z0 + 1) - span) / 2);
    drawText(['P','A','S','S'], px, 16, shiftZ(left, dir, pad), dir, B.WOOL, F4, 1);

    /* PANDORA */
    u = unitById('pandora'); px = 10;
    fasciaBoard(u, B.WOOL, 13, 20);
    left = viewerLeft(u); dir = rightDirOf(u);
    span = textSpan(['P','A','N'], F4, 1);
    pad = Math.floor(((u.z1 - u.z0 + 1) - span) / 2);
    drawText(['P','A','N'], px, 20, shiftZ(left, dir, pad), dir, B.BLACKSTONE, F4, 1);
    span = textSpan(['D','O','R','A'], F4, 1);
    pad = Math.floor(((u.z1 - u.z0 + 1) - span) / 2);
    drawText(['D','O','R','A'], px, 16, shiftZ(left, dir, pad), dir, B.BLACKSTONE, F4, 1);

    /* WARREN JAMES */
    u = unitById('warren_james'); px = 10;
    fasciaBoard(u, B.WOOL, 13, 20);
    left = viewerLeft(u); dir = rightDirOf(u);
    span = textSpan(['W','A','R','R','E','N'], F4, 0);
    pad = Math.max(0, Math.floor(((u.z1 - u.z0 + 1) - span) / 2));
    drawText(['W','A','R','R','E','N'], px, 20, shiftZ(left, dir, pad), dir, B.BLACKSTONE, F4, 0);
    span = textSpan(['J','A','M','E','S'], F4, 1);
    pad = Math.floor(((u.z1 - u.z0 + 1) - span) / 2);
    drawText(['J','A','M','E','S'], px, 16, shiftZ(left, dir, pad), dir, B.BLACKSTONE, F4, 1);

    /* green and yellow store */
    u = unitById('greenstore'); px = 10;
    fasciaBoard(u, B.MOSSBLK, 13, 20);
    for (var z = u.z0; z <= u.z1; z++) S(px, 13, z, B.WOOLYELLOW);
    left = viewerLeft(u); dir = rightDirOf(u);
    span = textSpan(['F','A','R','M'], F4, 1);
    pad = Math.floor(((u.z1 - u.z0 + 1) - span) / 2);
    drawText(['F','A','R','M'], px, 20, shiftZ(left, dir, pad), dir, B.WOOLYELLOW, F4, 1);
    span = textSpan(['F','O','O','D','S'], F4, 0);
    pad = Math.max(0, Math.floor(((u.z1 - u.z0 + 1) - span) / 2));
    drawText(['F','O','O','D','S'], px, 16, shiftZ(left, dir, pad), dir, B.WOOLYELLOW, F4, 0);

    /* Alan */
    for (z = -57; z <= -42; z++) for (y = 20; y <= 27; y++) S(16, y, z, B.BLACKSTONE);
    left = -57; dir = 1;
    span = textSpan(['A','L','A','N'], F4, 1);
    pad = Math.floor((16 - span) / 2);
    drawText(['A','L','A','N'], 16, 27, left + pad, dir, B.GOLDBLOCK, F4, 1);
    span = textSpan(['B','A','R','B','E','R'], F4, 0);
    pad = Math.max(0, Math.floor((16 - span) / 2));
    drawText(['B','A','R','B','E','R'], 16, 23, left + pad, dir, B.WOOLYELLOW, F4, 0);
    col(16, -47, 15, 19, B.WOOL);
    S(16, 16, -47, B.RUBYBLOCK); S(16, 17, -47, B.WOOL); S(16, 18, -47, B.WOOLBLUE); S(16, 19, -47, B.WOOL);
  }

  function openWindows() {
    UNITS.forEach(function (u) {
      if (u.id === 'cafe' || u.id === 'east_corridor') return;
      var zc = u.zc;
      var inside = u.fx + (u.side < 0 ? -1 : 1);
      for (var z = u.z0 + 1; z <= u.z1 - 1; z++) {
        var entrance = z >= zc - 1 && z <= zc + 1;
        var post = z === zc - 2 || z === zc + 2;
        if (entrance || post) continue;
        /* full-height opening, no sill and no mid rail */
        for (var y = G + 1; y <= 13; y++) S(u.fx, y, z, 0);
        if ((z - u.z0) % 4 === 0) col(u.fx, z, G + 1, 13, B.IRONBLOCK);
        /* two-high display just inside blocks walking in, view stays open above it */
        S(inside, G + 1, z, B.BLACKSTONE);
        S(inside, G + 2, z, B.IRONBLOCK);
      }
    });
    for (var z = -56; z <= -43; z++) {
      var entrance = z >= -50 && z <= -48;
      if (entrance) continue;
      for (var y = UY + 1; y <= UY + 5; y++) S(17, y, z, 0);
      if ((z + 57) % 4 === 0) col(17, z, UY + 1, UY + 5, B.BLACKSTONE);
    }
  }

  function enrichInteriors2() {
    var u, z, x;
    u = unitById('greggs');
    for (x = -25; x <= -13; x++) for (z = u.z0; z <= u.z1; z++) {
      S(x, G, z, x <= -20 ? (((x + z) & 1) ? B.BLACKSTONE : B.WOOL) : (((z % 2) + 2) % 2 ? B.PLANKS : B.SANDSTONE));
    }
    /* chilled shelves closer to the window so they read from the concourse */
    shelfRun(-23, u.z0 + 1, u.z0 + 5, G + 1, B.IRONBLOCK, B.CRYWHITE);
    shelfRun(-23, u.z1 - 5, u.z1 - 1, G + 1, B.IRONBLOCK, B.CRYCYAN);
    tableSet(-15, u.zc + 3, B.PLANKS);
    tableSet(-15, u.zc - 3, B.PLANKS);
    for (z = u.z0 + 2; z <= u.z1 - 2; z += 3) S(-18, 12, z, B.QLANTERN);

    u = unitById('boots');
    shelfRun(-22, u.z0 + 1, u.z1 - 1, G + 1, B.WOOL, B.CRYCYAN);
    for (z = u.z0 + 2; z <= u.z1 - 2; z += 2) {
      S(-20, G + 1, z, B.WOOL);
      S(-20, G + 2, z, (z & 1) ? B.WOOLBLUE : B.RUBYBLOCK);
      S(-20, G + 3, z, B.WOOLYELLOW);
    }

    u = unitById('pandora');
    for (z = u.z0 + 2; z <= u.z1 - 2; z += 2) {
      counter(15, z, 16, z, B.WOOL, B.CRYWHITE);
      S(15, G + 3, z, B.GOLDBLOCK);
      S(16, 12, z, B.QLANTERN);
    }

    u = unitById('warren_james');
    for (z = u.z0 + 2; z <= u.z1 - 2; z += 2) {
      counter(15, z, 15, z + 1, B.BLACKSTONE, B.GOLDBLOCK);
      S(15, G + 3, z, B.GLOWROCK);
      S(16, 12, z, B.QLANTERN);
    }

    u = unitById('greenstore');
    for (z = u.z0 + 2; z <= u.z1 - 2; z++) {
      S(15, G + 1, z, B.IRONBLOCK);
      S(15, G + 2, z, (z & 1) ? B.CRYCYAN : B.WOOLBLUE);
      S(15, G + 3, z, B.CRYWHITE);
    }

    /* bright goods sitting on the front displays so interiors read from the concourse */
    u = unitById('greggs');
    for (z = u.z0 + 1; z <= u.z1 - 1; z++) {
      if (z >= u.zc - 1 && z <= u.zc + 1) continue;
      if (Gt(-13, G + 2, z)) S(-13, G + 3, z, (z & 1) ? B.CRYWHITE : B.WOOLYELLOW);
    }
    u = unitById('boots');
    for (z = u.z0 + 1; z <= u.z1 - 1; z++) {
      if (z >= u.zc - 1 && z <= u.zc + 1) continue;
      if (Gt(-13, G + 2, z)) S(-13, G + 3, z, (z & 1) ? B.WOOLBLUE : B.RUBYBLOCK);
    }
    u = unitById('pandora');
    for (z = u.z0 + 1; z <= u.z1 - 1; z++) {
      if (z >= u.zc - 1 && z <= u.zc + 1) continue;
      if (Gt(13, G + 2, z)) { S(13, G + 2, z, B.WOOL); S(13, G + 3, z, B.GOLDBLOCK); }
    }
    u = unitById('warren_james');
    for (z = u.z0 + 1; z <= u.z1 - 1; z++) {
      if (z >= u.zc - 1 && z <= u.zc + 1) continue;
      if (Gt(13, G + 2, z)) { S(13, G + 2, z, B.BLACKSTONE); S(13, G + 3, z, B.GOLDBLOCK); }
    }
    u = unitById('greenstore');
    for (z = u.z0 + 1; z <= u.z1 - 1; z++) {
      if (z >= u.zc - 1 && z <= u.zc + 1) continue;
      if (Gt(13, G + 2, z)) S(13, G + 3, z, (z & 1) ? B.CRYCYAN : B.WOOLBLUE);
    }
    /* Alan bench back so the waiting bench reads, still locked */
    for (z = -56; z <= -52; z++) S(18, UY + 2, z, B.BLACKSTONE);
    for (z = -46; z <= -43; z++) S(18, UY + 2, z, B.BLACKSTONE);

    /* Alan bench behind the window, chairs, mirrors */
    box(18, UY + 1, -56, 18, UY + 1, -52, B.BLACKSTONE);
    box(18, UY + 1, -46, 18, UY + 1, -43, B.BLACKSTONE);
    [[20, -54], [20, -50], [20, -46]].forEach(function (p) {
      S(p[0], UY + 1, p[1], B.GOLDBLOCK);
      S(p[0], UY + 2, p[1], B.BLACKSTONE);
      S(p[0] + 1, UY + 2, p[1], B.BLACKSTONE);
      S(p[0] + 1, UY + 3, p[1], B.BLACKSTONE);
    });
    for (z = -56; z <= -44; z += 3) {
      S(25, UY + 3, z, B.CRYWHITE);
      S(25, UY + 4, z, B.QLANTERN);
    }
  }

  function rebuildPap() {
    var y = UY + 1;
    /* clear old machine */
    box(-2, y, -37, 2, y + 6, -34, 0);
    /* chunky housing 5 wide, 4 tall */
    box(-2, y, -37, 2, y, -35, B.BLACKSTONE);
    box(-2, y + 1, -37, 2, y + 3, -35, B.DARKSTONE);
    box(-2, y + 1, -35, 2, y + 3, -35, B.DARKSTONE);
    box(-2, y + 1, -35, -2, y + 3, -35, B.IRONBLOCK);
    box(2, y + 1, -35, 2, y + 3, -35, B.IRONBLOCK);
    box(-2, y + 3, -35, 2, y + 3, -35, B.IRONBLOCK);
    /* glowing cyan core */
    S(0, y + 1, -35, B.CRYCYAN);
    S(0, y + 2, -35, B.CRYCYAN);
    S(0, y + 3, -35, B.LAZBLOCK);
    /* side chutes / gears */
    S(-2, y + 2, -35, B.COPPERBLOCK); S(2, y + 2, -35, B.COPPERBLOCK);
    S(-3, y + 1, -36, B.COPPERBLOCK); S(3, y + 1, -36, B.COPPERBLOCK);
    S(-3, y + 2, -36, B.IRONBLOCK); S(3, y + 2, -36, B.IRONBLOCK);
    S(-3, y + 1, -35, B.IRONBLOCK); S(3, y + 1, -35, B.IRONBLOCK);
    S(-2, y + 2, -34, B.IRONBLOCK); S(2, y + 2, -34, B.IRONBLOCK);
    /* overhead gantry arch */
    box(-2, y + 4, -37, -2, y + 5, -35, B.IRONBLOCK);
    box(2, y + 4, -37, 2, y + 5, -35, B.IRONBLOCK);
    box(-2, y + 5, -36, 2, y + 5, -35, B.IRONBLOCK);
    S(0, y + 4, -35, B.CRYCYAN);
    META.packAPunch = { id: 'pack_a_punch', x: 0, y: y, z: -35, facing: 'south', interact: [0, y, -33] };
  }

  function rebuildSouthEntrance() {
    /* framed glass-and-steel vestibule behind spawn */
    box(-11, G + 1, 57, 11, 16, 58, B.SLATE);
    /* opening for double doors */
    carve(-2, G + 1, 57, 2, G + 5, 58);
    /* steel frame */
    col(-3, 57, G + 1, G + 6, B.IRONBLOCK);
    col(3, 57, G + 1, G + 6, B.IRONBLOCK);
    box(-3, G + 6, 57, 3, G + 6, 57, B.IRONBLOCK);
    /* barricaded security grille across the doors */
    for (var x = -2; x <= 2; x++) for (var y = G + 1; y <= G + 5; y++) {
      S(x, y, 57, ((x + y) & 1) ? B.IRONBLOCK : B.BLACKSTONE);
    }
    /* signage header */
    box(-6, 14, 57, 6, 16, 57, B.WOOLBLUE);
    (function(){
      var chars=['C','L','Y','D','E'], x=8;
      for (var i=0;i<chars.length;i++){
        var g=MINI[chars[i]];
        for (var r=0;r<5;r++) for (var c=0;c<3;c++) if (g[r][c]==='1') S(x-c, 16-r, 56, B.WOOL);
        x -= 4;
      }
    })();
    /* side window frames */
    [-8, -7, -6, 6, 7, 8].forEach(function (x) {
      for (var y = G + 2; y <= G + 5; y++) S(x, y, 57, B.IRONBLOCK);
    });
    /* boarded side windows stay, redrawn on the new frame */
    boardedShutter(-9, 57, 'x', 'south', G + 1, 3, 'south_entrance_a');
    boardedShutter(7, 57, 'x', 'south', G + 1, 3, 'south_entrance_b');
  }

  function polishPass() {
    rebuildSigns();
    openWindows();
    enrichInteriors2();
    rebuildPap();
    /* replace south window records before redrawing them */
    META.boardedWindows = META.boardedWindows.filter(function (w) { return w.id !== 'south_entrance_a' && w.id !== 'south_entrance_b'; });
    META.zombieSpawns = META.zombieSpawns.filter(function (w) { return w.window !== 'south_entrance_a' && w.window !== 'south_entrance_b'; });
    rebuildSouthEntrance();
    /* steel posts and solid glass panels along the mezzanine edge */
    for (var x = -11; x <= 11; x++) {
      if ((x >= -5 && x <= -2) || (x >= 2 && x <= 5)) continue;
      if (!Gt(x, UY, -29) && !Gt(x, UY + 1, -29)) continue;
      if (x % 3 === 0) {
        S(x, UY + 1, -29, B.IRONBLOCK);
        S(x, UY + 2, -29, B.IRONBLOCK);
        S(x, UY + 3, -29, B.IRONBLOCK);
      } else {
        S(x, UY + 1, -29, B.CRYWHITE);
        S(x, UY + 2, -29, B.CRYWHITE);
        S(x, UY + 3, -29, B.IRONBLOCK);
      }
    }
    heroPass();
  }

  /* ================= HERO PASS ================= */
  function clearBoxSafe(x0, y0, z0, x1, y1, z1) {
    box(x0, y0, z0, x1, y1, z1, 0);
  }

  function moveColumnsToBayEdges() {
    var keep = { '-16': 1, '-9': 1, '-2': 1, '5': 1, '7': 1, '23': 1, '39': 1, '40': 1, '54': 1 };
    [-11, 11].forEach(function (x) {
      for (var z = -22; z <= 56; z++) {
        var b = Gt(x, 12, z);
        if ((b === B.WOOL || b === B.SLATE) && !keep[String(z)]) {
          for (var y = G + 1; y <= 17; y++) {
            var c = Gt(x, y, z);
            if (c === B.WOOL || c === B.SLATE) S(x, y, z, 0);
          }
        }
      }
      [7, 23, 39, 54].forEach(function (z) {
        for (var y = G + 1; y <= 16; y++) {
          if (!Gt(x, y, z) || Gt(x, y, z) === B.WOOL || Gt(x, y, z) === B.SLATE) S(x, y, z, y === G + 1 ? B.SLATE : B.WOOL);
        }
      });
    });
  }

  function paintBoard(px, z0, z1, y0, y1, b) {
    for (var z = z0; z <= z1; z++) for (var y = y0; y <= y1; y++) S(px, y, z, b);
  }

  function paintGlyphs(chars, x, yTop, zLeft, rightDir, color, font, gap) {
    var z = zLeft;
    for (var i = 0; i < chars.length; i++) {
      var g = font[chars[i]];
      if (!g) { z += rightDir * (2 + gap); continue; }
      var w = g[0].length;
      for (var r = 0; r < g.length; r++) for (var c = 0; c < w; c++) {
        var col = c;
        if (g[r][col] === '1') S(x, yTop - r, z + rightDir * c, color);
      }
      z += rightDir * (w + gap);
    }
  }
  function glyphSpan(chars, font, gap) {
    var w = 0;
    for (var i = 0; i < chars.length; i++) {
      var g = font[chars[i]];
      w += (g ? g[0].length : 2) + (i ? gap : 0);
    }
    return w;
  }

  function heroSigns() {
    var px, z, y;
    for (z = 6; z <= 56; z++) for (y = 13; y <= 20; y++) {
      S(-10, y, z, 0);
      S(10, y, z, 0);
    }

    /* GREGGS: blue fascia, four separated yellow squares on viewer left, white single-row GREGGS */
    px = -10;
    paintBoard(px, 21, 41, 14, 18, B.WOOLBLUE);
    S(px, 18, 41, B.WOOLYELLOW); S(px, 18, 39, B.WOOLYELLOW);
    S(px, 16, 41, B.WOOLYELLOW); S(px, 16, 39, B.WOOLYELLOW);
    S(px, 17, 40, B.WOOLBLUE); S(px, 15, 40, B.WOOLBLUE);
    paintGlyphs(['G','R','E','G','G','S'], px, 18, 37, -1, B.WOOL, MINI, 0);

    /* BOOTS */
    px = -10;
    paintBoard(px, 8, 22, 14, 18, B.WOOLBLUE);
    paintGlyphs(['B','O','O','T','S'], px, 18, 21, -1, B.WOOL, MINI, 0);

    /* closed unit, single row */
    px = -10;
    paintBoard(px, 42, 55, 14, 18, B.SLATE);
    paintGlyphs(['T','R','E','S','P','A','S','S'], px, 18, 54, -1, B.WOOL, F2, 0);

    /* WARREN + gold diamond, single row */
    px = 10;
    paintBoard(px, 23, 40, 14, 18, B.WOOL);
    paintGlyphs(['W','A','R','R','E','N'], px, 18, 24, 1, B.BLACKSTONE, MINI, 0);
    S(px, 16, 42, B.GOLDBLOCK);
    S(px, 17, 43, B.GOLDBLOCK);
    S(px, 16, 44, B.GOLDBLOCK);
    S(px, 15, 43, B.GOLDBLOCK);
    S(px, 16, 43, B.GOLDBLOCK);

    /* PANDORA: extend the white fascia so one 3x5 row fits */
    px = 10;
    paintBoard(px, 40, 56, 14, 18, B.WOOL);
    paintGlyphs(['P','A','N','D','O','R','A'], px, 18, 41, 1, B.BLACKSTONE, F2, 0);

    /* green and yellow store, single row of separate letters */
    px = 10;
    paintBoard(px, -4, 22, 14, 19, B.MOSSBLK);
    for (z = -4; z <= 22; z++) { S(px, 14, z, B.WOOLYELLOW); S(px, 19, z, B.WOOLYELLOW); }
    paintGlyphs(['F','A','R','M','F','O','O','D','S'], px, 18, -3, 1, B.WOOLYELLOW, MINI, 0);

    /* ALAN BARBER on a long black fascia, gold single row. 2-wide glyphs so the full name fits one row. */
    for (z = -62; z <= -36; z++) for (y = 20; y <= 26; y++) S(16, y, z, B.BLACKSTONE);
    paintGlyphs(['A','L','A','N',' ','B','A','R','B','E','R'], 16, 25, -61, 1, B.GOLDBLOCK, F2, 1);
    /* barber pole at the glass front */
    for (y = 15; y <= 19; y++) S(17, y, -42, (y % 3 === 0) ? B.RUBYBLOCK : (y % 3 === 1) ? B.WOOL : B.WOOLBLUE);

    /* south CLYDE, viewer left is high x, drawn on the front face of the blue board */
    box(-9, 14, 57, 9, 17, 57, B.WOOLBLUE);
    box(-9, 14, 56, 9, 17, 56, 0);
    (function () {
      var chars = ['C','L','Y','D','E'];
      var x = 7;
      for (var i = 0; i < chars.length; i++) {
        var g = MINI[chars[i]];
        var w = g[0].length;
        for (var r = 0; r < 5; r++) for (var c = 0; c < w; c++) {
          if (g[r][c] === '1') S(x - c, 16 - r, 56, B.WOOL);
        }
        x -= w + 1;
      }
    })();
  }

  function machineFrame(face, x, z, y, w, d) {
    /* returns helpers via closure placement */
  }

  function putLocal(ox, oz, face, u, v, yy, b) {
    /* u along width, v along depth toward the back (opposite front) */
    var dx = face === 'east' ? 1 : face === 'west' ? -1 : 0;
    var dz = face === 'south' ? 1 : face === 'north' ? -1 : 0;
    var wx = dz !== 0 ? 1 : 0, wz = dx !== 0 ? 1 : 0;
    var x = ox + wx * u - dx * v;
    var z = oz + wz * u - dz * v;
    S(x, yy, z, b);
  }

  function clearMachine(ox, oz, face, y) {
    for (var u = -1; u <= 5; u++) for (var v = 0; v <= 2; v++) for (var yy = y; yy <= y + 7; yy++) {
      putLocal(ox, oz, face, u, v, yy, 0);
    }
  }

  function buildHeroPerk(ox, oz, y, face, kind) {
    clearMachine(ox, oz, face, y);
    var body = B.RUBYBLOCK, trim = B.WOOL, bottle = B.RUBYBLOCK, crown = B.WOOL;
    if (kind === 'speed') { body = B.MOSSBLK; trim = B.WOOL; bottle = B.MOSS; crown = B.WOOL; }
    if (kind === 'revive') { body = B.CRYCYAN; trim = B.WOOL; bottle = B.CRYCYAN; crown = B.WOOL; }
    if (kind === 'double') { body = B.GOLDBLOCK; trim = B.COPPERBLOCK; bottle = B.WOOLYELLOW; crown = B.WOOLYELLOW; }
    if (kind === 'stamina') { body = B.WOOLYELLOW; trim = B.BLACKSTONE; bottle = B.GOLDBLOCK; crown = B.GOLDBLOCK; }
    var W = 5, D = 3, u, h, v;
    for (u = 0; u < W; u++) for (v = 0; v < D; v++) {
      putLocal(ox, oz, face, u, v, y, B.BLACKSTONE);
      for (h = 1; h <= 4; h++) putLocal(ox, oz, face, u, v, y + h, body);
    }
    /* side trim posts on the front */
    for (h = 1; h <= 5; h++) {
      putLocal(ox, oz, face, 0, 0, y + h, trim);
      putLocal(ox, oz, face, W - 1, 0, y + h, trim);
    }
    /* recessed bottle window */
    for (h = 2; h <= 4; h++) for (u = 1; u <= 3; u++) putLocal(ox, oz, face, u, 0, y + h, B.BLACKSTONE);
    putLocal(ox, oz, face, 1, 0, y + 3, bottle);
    putLocal(ox, oz, face, 2, 0, y + 3, bottle);
    putLocal(ox, oz, face, 3, 0, y + 3, bottle);
    putLocal(ox, oz, face, 1, 0, y + 2, bottle);
    putLocal(ox, oz, face, 3, 0, y + 2, bottle);
    putLocal(ox, oz, face, 2, 0, y + 4, bottle);
    /* coin plate and dispenser */
    putLocal(ox, oz, face, 1, 0, y + 1, B.IRONBLOCK);
    putLocal(ox, oz, face, 2, 0, y + 1, B.BLACKSTONE);
    putLocal(ox, oz, face, 3, 0, y + 1, B.IRONBLOCK);
    /* marquee band */
    for (u = 0; u < W; u++) putLocal(ox, oz, face, u, 0, y + 5, crown);
    for (v = 1; v < D; v++) for (u = 0; u < W; u++) putLocal(ox, oz, face, u, v, y + 5, body);

    if (kind === 'jug') {
      for (u = 0; u < W; u++) putLocal(ox, oz, face, u, 0, y + 5, B.WOOL);
      putLocal(ox, oz, face, 2, 0, y + 5, B.RUBYBLOCK);
      putLocal(ox, oz, face, 1, 0, y + 6, B.WOOL);
      putLocal(ox, oz, face, 2, 0, y + 6, B.RUBYBLOCK);
      putLocal(ox, oz, face, 3, 0, y + 6, B.WOOL);
      putLocal(ox, oz, face, 2, 0, y + 7, B.RUBYBLOCK);
      putLocal(ox, oz, face, 0, 0, y + 6, B.RUBYBLOCK);
      putLocal(ox, oz, face, 4, 0, y + 6, B.RUBYBLOCK);
    } else if (kind === 'revive') {
      for (u = 0; u < W; u++) putLocal(ox, oz, face, u, 0, y + 5, B.WOOL);
      putLocal(ox, oz, face, 1, 0, y + 6, B.WOOL);
      putLocal(ox, oz, face, 2, 0, y + 6, B.CRYCYAN);
      putLocal(ox, oz, face, 3, 0, y + 6, B.WOOL);
      putLocal(ox, oz, face, 2, 0, y + 7, B.CRYCYAN);
      putLocal(ox, oz, face, 0, 0, y + 5, B.CRYCYAN);
      putLocal(ox, oz, face, 4, 0, y + 5, B.CRYCYAN);
    } else if (kind === 'speed') {
      for (u = 0; u < W; u++) putLocal(ox, oz, face, u, 0, y + 5, B.WOOL);
      putLocal(ox, oz, face, 1, 0, y + 5, B.MOSS);
      putLocal(ox, oz, face, 2, 0, y + 5, B.WOOL);
      putLocal(ox, oz, face, 3, 0, y + 5, B.MOSS);
      putLocal(ox, oz, face, 0, 0, y + 6, B.MOSSBLK);
      putLocal(ox, oz, face, 1, 0, y + 6, B.WOOL);
      putLocal(ox, oz, face, 2, 0, y + 6, B.MOSS);
      putLocal(ox, oz, face, 3, 0, y + 6, B.WOOL);
      putLocal(ox, oz, face, 4, 0, y + 6, B.MOSSBLK);
      putLocal(ox, oz, face, 2, 0, y + 7, B.WOOL);
    } else if (kind === 'double') {
      for (u = 0; u < W; u++) putLocal(ox, oz, face, u, 0, y + 5, B.WOOLYELLOW);
      /* double chevron */
      putLocal(ox, oz, face, 0, 0, y + 6, B.GOLDBLOCK);
      putLocal(ox, oz, face, 1, 0, y + 6, B.WOOLYELLOW);
      putLocal(ox, oz, face, 2, 0, y + 6, B.GOLDBLOCK);
      putLocal(ox, oz, face, 3, 0, y + 6, B.WOOLYELLOW);
      putLocal(ox, oz, face, 4, 0, y + 6, B.GOLDBLOCK);
      putLocal(ox, oz, face, 1, 0, y + 7, B.WOOLYELLOW);
      putLocal(ox, oz, face, 3, 0, y + 7, B.WOOLYELLOW);
    } else {
      for (u = 0; u < W; u++) putLocal(ox, oz, face, u, 0, y + 5, B.GOLDBLOCK);
      putLocal(ox, oz, face, 0, 0, y + 6, B.WOOLYELLOW);
      putLocal(ox, oz, face, 1, 0, y + 6, B.GOLDBLOCK);
      putLocal(ox, oz, face, 2, 0, y + 6, B.WOOLYELLOW);
      putLocal(ox, oz, face, 3, 0, y + 6, B.GOLDBLOCK);
      putLocal(ox, oz, face, 4, 0, y + 6, B.WOOLYELLOW);
      putLocal(ox, oz, face, 1, 0, y + 7, B.WOOLYELLOW);
      putLocal(ox, oz, face, 2, 0, y + 7, B.GOLDBLOCK);
      putLocal(ox, oz, face, 3, 0, y + 7, B.WOOLYELLOW);
    }
    /* side pipes / fins, attached to the body */
    for (h = 1; h <= 4; h++) {
      var pipe = (kind === 'double') ? B.COPPERBLOCK : B.IRONBLOCK;
      putLocal(ox, oz, face, -1, 1, y + h, pipe);
      putLocal(ox, oz, face, W, 1, y + h, pipe);
    }
    putLocal(ox, oz, face, -1, 1, y + 5, trim);
    putLocal(ox, oz, face, W, 1, y + 5, trim);
  }

  function buildHeroBox(ox, oz, y, face, primary) {
    clearMachine(ox, oz, face, y);
    var u, v, h;
    for (u = -1; u <= 4; u++) for (v = -1; v <= 2; v++) putLocal(ox, oz, face, u, v, y - 1, B.CRYCYAN);
    for (u = 0; u < 4; u++) for (v = 0; v < 2; v++) {
      var edge = (u === 0 || u === 3 || v === 0 || v === 1);
      putLocal(ox, oz, face, u, v, y, (u === 0 || u === 3) ? B.IRONBLOCK : B.LOG);
      putLocal(ox, oz, face, u, v, y + 1, (u === 0 || u === 3) ? B.IRONBLOCK : B.LOG);
      putLocal(ox, oz, face, u, v, y + 2, B.IRONBLOCK);
    }
    /* iron bands across the lid and front */
    putLocal(ox, oz, face, 1, 0, y, B.IRONBLOCK);
    putLocal(ox, oz, face, 2, 0, y, B.IRONBLOCK);
    putLocal(ox, oz, face, 1, 0, y + 1, B.COPPERBLOCK);
    putLocal(ox, oz, face, 2, 0, y + 1, B.GOLDBLOCK);
    putLocal(ox, oz, face, 1, 1, y + 2, B.LOG);
    putLocal(ox, oz, face, 2, 1, y + 2, B.LOG);
    if (primary) {
      putLocal(ox, oz, face, 2, 0, y + 3, B.IRONBLOCK);
      /* cyan question mark */
      putLocal(ox, oz, face, 1, 0, y + 4, B.CRYCYAN);
      putLocal(ox, oz, face, 2, 0, y + 4, B.CRYCYAN);
      putLocal(ox, oz, face, 3, 0, y + 4, B.CRYCYAN);
      putLocal(ox, oz, face, 3, 0, y + 5, B.CRYCYAN);
      putLocal(ox, oz, face, 2, 0, y + 5, B.CRYCYAN);
      putLocal(ox, oz, face, 2, 0, y + 6, B.CRYCYAN);
      putLocal(ox, oz, face, 2, 0, y + 3, B.IRONBLOCK);
      putLocal(ox, oz, face, 1, 0, y + 5, B.CRYCYAN);
    }
  }

  function buildHeroPap() {
    var y = UY + 1;
    box(-5, y, -39, 5, y + 8, -33, 0);
    box(-4, y, -38, 4, y, -35, B.OBSIDIAN);
    box(-3, y + 1, -38, 3, y + 4, -36, B.DARKSTONE);
    box(-3, y + 1, -35, 3, y + 4, -35, B.DARKSTONE);
    /* iron frame around furnace */
    box(-3, y + 1, -35, -3, y + 4, -35, B.IRONBLOCK);
    box(3, y + 1, -35, 3, y + 4, -35, B.IRONBLOCK);
    box(-3, y + 4, -35, 3, y + 4, -35, B.IRONBLOCK);
    box(-2, y + 1, -35, 2, y + 1, -35, B.IRONBLOCK);
    /* cyan furnace and intake */
    box(-1, y + 2, -35, 1, y + 3, -35, B.CRYCYAN);
    S(0, y + 2, -35, B.BLACKSTONE);
    S(-2, y + 2, -35, B.IRONBLOCK); S(2, y + 2, -35, B.IRONBLOCK);
    S(-2, y + 3, -35, B.IRONBLOCK); S(2, y + 3, -35, B.IRONBLOCK);
    /* side pipes and coils */
    for (var h = 1; h <= 5; h++) {
      S(-4, y + h, -36, h % 2 ? B.COPPERBLOCK : B.IRONBLOCK);
      S(4, y + h, -36, h % 2 ? B.IRONBLOCK : B.COPPERBLOCK);
      S(-4, y + h, -37, B.COPPERBLOCK);
      S(4, y + h, -37, B.IRONBLOCK);
    }
    /* marquee */
    box(-3, y + 5, -36, 3, y + 5, -35, B.BLACKSTONE);
    S(-2, y + 5, -35, B.CRYCYAN); S(-1, y + 5, -35, B.CRYWHITE); S(0, y + 5, -35, B.CRYCYAN);
    S(1, y + 5, -35, B.CRYWHITE); S(2, y + 5, -35, B.CRYCYAN);
    /* gantry */
    box(-4, y + 5, -38, -4, y + 8, -35, B.IRONBLOCK);
    box(4, y + 5, -38, 4, y + 8, -35, B.IRONBLOCK);
    box(-4, y + 8, -38, 4, y + 8, -35, B.IRONBLOCK);
    S(0, y + 7, -35, B.CRYCYAN);
    S(-1, y + 6, -35, B.IRONBLOCK); S(1, y + 6, -35, B.IRONBLOCK);
    S(0, y + 6, -35, B.CRYWHITE);
    META.packAPunch = { id: 'pack_a_punch', x: 0, y: y, z: -35, facing: 'south', interact: [0, y, -33] };
  }

  function heroInteriors() {
    var u = unitById('greggs');
    for (var x = -25; x <= -13; x++) for (var z = u.z0; z <= u.z1; z++) {
      S(x, G, z, x <= -20 ? (((x + z) & 1) ? B.BLACKSTONE : B.WOOL) : B.PLANKS);
    }
    shelfRun(-22, u.z0 + 1, u.z0 + 6, G + 1, B.IRONBLOCK, B.CRYWHITE);
    shelfRun(-22, u.z1 - 6, u.z1 - 1, G + 1, B.IRONBLOCK, B.CRYCYAN);
    counter(-18, u.zc - 2, -17, u.zc + 2, B.BLACKSTONE, B.PLANKS);
    tableSet(-15, u.zc + 4, B.PLANKS);
    tableSet(-15, u.zc - 4, B.PLANKS);
    box(-25, G + 4, u.z0 + 2, -25, G + 5, u.z0 + 6, B.BLACKSTONE);
    for (z = u.z0 + 2; z <= u.z1 - 2; z += 3) S(-18, 12, z, B.QLANTERN);

    /* Alan bench, chairs, mirrors */
    box(18, UY + 1, -56, 18, UY + 2, -52, B.BLACKSTONE);
    box(18, UY + 1, -46, 18, UY + 2, -43, B.BLACKSTONE);
    [[20, -54], [22, -50], [20, -46]].forEach(function (p) {
      S(p[0], UY + 1, p[1], B.GOLDBLOCK);
      S(p[0], UY + 2, p[1], B.BLACKSTONE);
      S(p[0] + 1, UY + 2, p[1], B.BLACKSTONE);
      S(p[0] + 1, UY + 3, p[1], B.BLACKSTONE);
      S(p[0], UY + 2, p[1] + 1, B.GOLDBLOCK);
      S(p[0] - 1, UY + 1, p[1], B.GOLDBLOCK);
    });
    for (z = -56; z <= -44; z += 3) {
      S(25, UY + 2, z, B.LOG);
      S(25, UY + 3, z, B.CRYWHITE);
      S(25, UY + 4, z, B.QLANTERN);
      S(24, UY + 2, z, B.WOOLBLUE);
      S(24, UY + 3, z, B.RUBYBLOCK);
    }
    for (x = 19; x <= 23; x++) for (z = -55; z <= -44; z += 3) S(x, UY + 7, z, B.QLANTERN);
  }

  function heroEscalators() {
    [-6, 0, 6].forEach(function (x) {
      for (var i = 0; i < 6; i++) {
        var z = -23 - i, top = G + 1 + i;
        S(x, top + 3, z, B.BLACKSTONE);
      }
    });
    /* stainless landing plates */
    for (var x = -5; x <= 5; x++) {
      if (x === -1 || x === 0 || x === 1) continue;
      S(x, G, -22, B.IRONBLOCK);
      S(x, UY, -29, B.IRONBLOCK);
    }
  }

  function heroPass() {
    moveColumnsToBayEdges();
    heroSigns();
    buildHeroPerk(-2, 2, G + 1, 'south', 'revive');
    buildHeroPerk(-22, -7, G + 1, 'east', 'speed');
    META.perkMachines.forEach(function (p) {
      if (p.id === 'speed_cola') { p.x = -22; p.z = -7; p.interact = [-21, G + 1, -5]; }
      if (p.id === 'juggernog') { p.x = 18; p.interact = [17, UY + 1, -54]; }
      if (p.id === 'double_tap') { p.x = 19; p.z = 29; p.interact = [18, G + 1, 31]; }
      if (p.id === 'stamin_up') { p.x = 19; p.z = 11; p.interact = [18, G + 1, 13]; }
      if (p.id === 'quick_revive') { p.x = -2; p.interact = [0, G + 1, 4]; }
    });
    buildHeroPerk(18, -56, UY + 1, 'west', 'jug');
    buildHeroPerk(19, 29, G + 1, 'west', 'double');
    buildHeroPerk(19, 11, G + 1, 'west', 'stamina');
    buildHeroBox(-23, -18, G + 1, 'east', true);
    buildHeroBox(-23, 26, G + 1, 'east', false);
    buildHeroBox(23, -44, UY + 1, 'west', false);
    buildHeroBox(23, 20, G + 1, 'west', false);
    buildHeroPap();
    heroInteriors();
    heroEscalators();
    S(-10, 18, 41, B.WOOLYELLOW); S(-10, 18, 39, B.WOOLYELLOW);
    S(-10, 16, 41, B.WOOLYELLOW); S(-10, 16, 39, B.WOOLYELLOW);
    heroSigns();
    /* clear display clutter sitting directly in front of perk fronts */
    for (var cz = 30; cz <= 32; cz++) for (var cy = G + 2; cy <= G + 4; cy++) {
      if (Gt(18, cy, cz) === B.WOOLYELLOW || Gt(18, cy, cz) === B.GLOWROCK) S(18, cy, cz, 0);
    }
    for (cz = 12; cz <= 14; cz++) for (cy = G + 2; cy <= G + 4; cy++) {
      if (Gt(18, cy, cz) === B.WOOLYELLOW || Gt(18, cy, cz) === B.GLOWROCK || Gt(18, cy, cz) === B.CRYCYAN) S(18, cy, cz, 0);
    }
    heroSigns();
    /* restore intended fascia colours after later passes */
    (function () {
      var z, y, b;
      for (z = 21; z <= 41; z++) for (y = 14; y <= 18; y++) {
        b = Gt(-10, y, z);
        if (b === B.WOOL) S(-10, y, z, B.WOOLBLUE);
        else if (b === B.WOOLBLUE) S(-10, y, z, B.WOOL);
      }
      for (z = 8; z <= 22; z++) for (y = 14; y <= 18; y++) {
        b = Gt(-10, y, z);
        if (b === B.WOOL) S(-10, y, z, B.WOOLBLUE);
        else if (b === B.WOOLBLUE) S(-10, y, z, B.WOOL);
      }
      for (z = 23; z <= 40; z++) for (y = 14; y <= 18; y++) {
        b = Gt(10, y, z);
        if (b === B.BLACKSTONE) S(10, y, z, B.WOOL);
        else if (b === B.WOOL) S(10, y, z, B.BLACKSTONE);
      }
      for (z = 41; z <= 56; z++) for (y = 15; y <= 17; y++) {
        b = Gt(10, y, z);
        if (b === B.BLACKSTONE) S(10, y, z, B.WOOL);
        else if (b === B.WOOL) S(10, y, z, B.BLACKSTONE);
      }
      for (z = -4; z <= 22; z++) for (y = 15; y <= 18; y++) {
        b = Gt(10, y, z);
        if (b === B.WOOLYELLOW) S(10, y, z, B.MOSSBLK);
        else if (b === B.MOSSBLK) S(10, y, z, B.WOOLYELLOW);
      }
      S(-10, 18, 41, B.WOOLYELLOW); S(-10, 18, 39, B.WOOLYELLOW);
      S(-10, 16, 41, B.WOOLYELLOW); S(-10, 16, 39, B.WOOLYELLOW);
    })();

    (function () {
      var glyphs = {
        W: ['101','101','111','111','101'], A: ['010','101','111','101','101'], R: ['110','101','110','101','101'],
        E: ['111','100','110','100','111'], N: ['101','111','111','111','101'], P: ['110','101','110','100','100'],
        D: ['110','101','101','101','110'], O: ['010','101','101','101','010']
      };
      function stamp(text, x, yTop, z0, color, bg, gap) {
        var z = z0;
        for (var i = 0; i < text.length; i++) {
          var g = glyphs[text[i]];
          if (!g) { z += 2 + gap; continue; }
          for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) S(x, yTop - r, z + c, g[r][c] === '1' ? color : bg);
          z += 3 + gap;
        }
      }
      for (var z = 23; z <= 40; z++) for (var y = 14; y <= 18; y++) S(10, y, z, B.WOOL);
      stamp('WARREN', 10, 18, 23, B.BLACKSTONE, B.WOOL, 0);
      for (z = 41; z <= 56; z++) for (y = 14; y <= 18; y++) S(10, y, z, B.WOOL);
      var two = {
        P: ['11','11','10','10','10'], A: ['01','11','11','10','10'], N: ['10','11','11','11','01'],
        D: ['10','11','11','11','10'], O: ['11','10','10','10','11'], R: ['11','10','11','11','10'],
        L: ['10','10','10','10','11'], B: ['11','11','10','11','11'], E: ['11','10','11','10','11'],
        F: ['11','10','11','10','10'], M: ['10','11','11','11','10'], S: ['11','10','11','01','11'],
        C: ['11','10','10','10','11'], Y: ['10','11','01','01','01']
      };
      function stamp2(text, x, yTop, z0, dir, color, bg) {
        var z = z0;
        for (var i = 0; i < text.length; i++) {
          var g = two[text[i]];
          if (!g) { z += dir * 2; continue; }
          for (var r = 0; r < 5; r++) for (var c = 0; c < 2; c++) {
            var col = dir < 0 ? (1 - c) : c;
            S(x, yTop - r, z + dir * c, g[r][col] === '1' ? color : bg);
          }
          z += dir * 2;
        }
      }
      for (z = 40; z <= 56; z++) for (y = 14; y <= 18; y++) S(10, y, z, B.WOOL);
      stamp2('PANDORA', 10, 18, 42, 1, B.BLACKSTONE, B.WOOL);
      var three = {
        P:['110','101','110','100','100'], A:['010','101','111','101','101'], N:['101','111','111','111','101'],
        D:['110','101','101','101','110'], O:['010','101','101','101','010'], R:['110','101','110','101','101'],
        F:['111','100','110','100','100'], M:['101','111','111','101','101'], S:['011','100','010','001','110'],
        L:['100','100','100','100','111'], B:['110','101','110','101','110'], E:['111','100','110','100','111'],
        C:['011','100','100','100','011'], Y:['101','101','010','010','010'], G:['011','100','101','101','011']
      };
      function stamp3(text, x, yTop, z0, dir, color, bg, gap) {
        var z = z0;
        for (var i = 0; i < text.length; i++) {
          var g = three[text[i]];
          if (!g) { z += dir * (2 + gap); continue; }
          for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) {
            var col = dir < 0 ? (2 - c) : c;
            S(x, yTop - r, z + dir * c, g[r][col] === '1' ? color : bg);
          }
          z += dir * (3 + gap);
        }
      }
      for (z = -4; z <= 22; z++) for (y = 15; y <= 18; y++) S(10, y, z, B.MOSSBLK);
      stamp3('FARMF', 10, 18, -3, 1, B.WOOLYELLOW, B.MOSSBLK, 0);
      S(10, 19, -4, B.RUBYBLOCK);
      stamp3('OODS', 10, 18, 12, 1, B.WOOLYELLOW, B.MOSSBLK, 0);
      for (z = -62; z <= -36; z++) for (y = 20; y <= 26; y++) S(16, y, z, B.BLACKSTONE);
      stamp2('ALAN BARBER', 16, 25, -61, 1, B.GOLDBLOCK, B.BLACKSTONE);
      for (var x = -9; x <= 9; x++) for (y = 14; y <= 17; y++) S(x, y, 56, 0);
      box(-9, 14, 57, 9, 17, 57, B.WOOLBLUE);
      (function () {
        var word = 'CLYDE';
        var x = 8;
        for (var i = 0; i < word.length; i++) {
          var g = three[word[i]];
          for (var r = 0; r < 5; r++) for (var c = 0; c < 3; c++) {
            if (g[r][2 - c] === '1') S(x - c, 16 - r, 56, B.WOOL);
          }
          x -= 4;
        }
      })();
    })();

    UNITS.forEach(function (u) {
      var face = u.side < 0 ? 'west' : 'east';
      boardedShutter(u.bx, u.z0 + 2, 'z', face, G + 1, 3, u.id + '_back_a');
      boardedShutter(u.bx, u.z1 - 4, 'z', face, G + 1, 3, u.id + '_back_b');
    });
  }
/* ================= PUBLIC API ================= */
  var ORIGIN = null;          /* { ox, oz, dy } when placed in the Glencraft world */
  var LAYER = null;
  var listeners = [];
  var U = WIN.__zombiesClydebankMap = {
    ver: 'glx-zombies-clydebank-map', placed: 0, origin: null, layerId: 'zc44', err: null,
    builtDuringLoading: false, rafLoops: 0, drawCalls: 0, restored: 0
  };
  function localGet(x, y, z) { return inside(x, y, z) ? VOL[idx(x, y, z)] : -1; }

  function doorInfo(d) {
    return { id: d.id, name: d.name, open: d.open, cost: d.cost, zoneFrom: d.zoneFrom, zoneTo: d.zoneTo,
      x: d.x, y: d.y, z: d.z, bounds: d.bounds.slice(), blocks: d.cells.length,
      world: ORIGIN ? toWorld(d.x, d.y, d.z) : null };
  }
  function toWorld(x, y, z) { return ORIGIN ? [ORIGIN.ox + x, ORIGIN.dy + y, ORIGIN.oz + z] : [x, y, z]; }
  function toLocal(x, y, z) { return ORIGIN ? [x - ORIGIN.ox, y - ORIGIN.dy, z - ORIGIN.oz] : [x, y, z]; }

  function layerWrite(x, y, z, v) {
    if (!LAYER) return;
    var wx = ORIGIN.ox + x, wy = ORIGIN.dy + y, wz = ORIGIN.oz + z;
    var lx = wx - LAYER.x0, lz = wz - LAYER.z0;
    if (lx < 0 || lx >= LAYER.w || lz < 0 || lz >= LAYER.d || wy < 0 || wy >= LAYER.h) return;
    LAYER.buf[(lx * LAYER.h + wy) * LAYER.d + lz] = v;
  }
  function layerRetop(wx, wz) {
    if (!LAYER) return;
    var lx = wx - LAYER.x0, lz = wz - LAYER.z0;
    if (lx < 0 || lx >= LAYER.w || lz < 0 || lz >= LAYER.d) return;
    var t = -1;
    for (var y = LAYER.h - 1; y >= 0; y--) if (LAYER.buf[(lx * LAYER.h + y) * LAYER.d + lz] > 0) { t = y; break; }
    LAYER.top[lx * LAYER.d + lz] = t;
  }
  var _CH = 26, SEA = 41;
  function rebuildC324Chunks(chunkSet, syncMode) {
    try {
      var c = WIN.__c324;
      if (!c) return;
      var list = [];
      chunkSet.forEach(function (ck) { list.push(ck); });
      if (!list.length) return;
      var P0 = gv('P');
      var Csz = gv('CH') || _CH || 26;
      var pcx = P0 ? Math.floor(P0.x / Csz) : 0;
      var pcz = P0 ? Math.floor(P0.z / Csz) : 0;
      var rn = (typeof c.RN === 'function') ? c.RN() : 4;
      if (!rn || rn < 3) rn = 4;
      var inRange = [], outRange = {};
      for (var m = 0; m < list.length; m++) {
        var ck = list[m], sp = ck.split(','), cx = +sp[0], cz = +sp[1];
        var d = Math.max(Math.abs(cx - pcx), Math.abs(cz - pcz));
        if (d <= rn) inRange.push([Math.hypot(cx - pcx, cz - pcz), cx, cz, ck]);
        else outRange[ck] = 1;
      }
      inRange.sort(function (a, b) { return a[0] - b[0]; });
      function clearChunkSlabs(ckKey) {
        if (!c.cache || typeof c.cache.forEach !== 'function') return;
        var del = [];
        c.cache.forEach(function (_v, k) {
          var bar = k.lastIndexOf('|');
          if (bar < 0) return;
          var rest = k.slice(bar + 1);
          var c2 = rest.lastIndexOf(',');
          if (c2 < 0) return;
          if (rest.slice(0, c2) === ckKey) del.push(k);
        });
        for (var di = 0; di < del.length; di++) c.cache.delete(del[di]);
      }
      if (c.cache && typeof c.cache.forEach === 'function') {
        var odel = [];
        c.cache.forEach(function (_v, k) {
          var bar = k.lastIndexOf('|');
          if (bar < 0) return;
          var rest = k.slice(bar + 1);
          var c2 = rest.lastIndexOf(',');
          if (c2 < 0) return;
          if (outRange[rest.slice(0, c2)]) odel.push(k);
        });
        for (var oi = 0; oi < odel.length; oi++) c.cache.delete(odel[oi]);
      }
      if (c.dirty && typeof c.dirty.add === 'function') for (var ok in outRange) c.dirty.add(ok);
      if (!inRange.length) return;
      if (typeof c.mesh !== 'function') {
        for (var fi = 0; fi < inRange.length; fi++) {
          clearChunkSlabs(inRange[fi][3]);
          if (c.dirty && typeof c.dirty.add === 'function') c.dirty.add(inRange[fi][3]);
        }
        return;
      }
      var f1 = WIN.__c321;
      var ax0 = (f1 && f1.ax != null) ? f1.ax : 2;
      var piv0 = ax0 === 2 ? [0, 0, 0] : ((f1 && f1.piv) ? f1.piv.slice() : [0, 0, 0]);
      var band0 = (typeof c.band === 'number') ? c.band : (Math.floor(Math.min(SEA - 12, (P0 ? P0.y : SEA + 10) - 40) / 8) * 8);
      if (syncMode) {
        for (var si = 0; si < inRange.length; si++) {
          clearChunkSlabs(inRange[si][3]);
          if (c.dirty && typeof c.dirty.delete === 'function') c.dirty.delete(inRange[si][3]);
          try { c.mesh(ax0, piv0, inRange[si][1], inRange[si][2], band0); } catch (_) {}
        }
        return;
      }
      var Q = WIN.__glxC324Q;
      if (!Q) Q = WIN.__glxC324Q = { items: [], timer: 0 };
      var qSeen = {};
      for (var qi = 0; qi < Q.items.length; qi++) qSeen[Q.items[qi][3]] = 1;
      for (var ai = 0; ai < inRange.length; ai++) {
        var itA = inRange[ai];
        var dA = Math.max(Math.abs(itA[1] - pcx), Math.abs(itA[2] - pcz));
        if (dA <= 1) {
          clearChunkSlabs(itA[3]);
          if (c.dirty && typeof c.dirty.delete === 'function') c.dirty.delete(itA[3]);
          try { c.mesh(ax0, piv0, itA[1], itA[2], band0); } catch (_) {}
        } else if (!qSeen[itA[3]]) { qSeen[itA[3]] = 1; Q.items.push(itA); }
      }
      Q.items.sort(function (a, b) { return a[0] - b[0]; });
      function pumpQ() {
        Q.timer = 0;
        try {
          if (!Q.items.length) return;
          var P1 = gv('P');
          var f2 = WIN.__c321;
          var ax1 = (f2 && f2.ax != null) ? f2.ax : 2;
          var piv1 = ax1 === 2 ? [0, 0, 0] : ((f2 && f2.piv) ? f2.piv.slice() : [0, 0, 0]);
          var band1 = (typeof c.band === 'number') ? c.band : band0;
          var pcx1 = P1 ? Math.floor(P1.x / Csz) : pcx;
          var pcz1 = P1 ? Math.floor(P1.z / Csz) : pcz;
          var rn1 = (typeof c.RN === 'function') ? c.RN() : rn;
          var t0 = (typeof performance !== 'undefined' ? performance.now() : 0);
          var built = 0;
          while (Q.items.length) {
            var it = Q.items.shift();
            var d1 = Math.max(Math.abs(it[1] - pcx1), Math.abs(it[2] - pcz1));
            if (d1 > rn1) { clearChunkSlabs(it[3]); if (c.dirty && typeof c.dirty.add === 'function') c.dirty.add(it[3]); continue; }
            clearChunkSlabs(it[3]);
            if (c.dirty && typeof c.dirty.delete === 'function') c.dirty.delete(it[3]);
            try { c.mesh(ax1, piv1, it[1], it[2], band1); } catch (_) {}
            built++;
            if (built >= 3 || (typeof performance !== 'undefined' && (performance.now() - t0) >= 12)) break;
          }
          if (Q.items.length) Q.timer = WIN.setTimeout(pumpQ, 16);
        } catch (_) { Q.timer = 0; }
      }
      if (Q.items.length && !Q.timer) Q.timer = WIN.setTimeout(pumpQ, 0);
    } catch (e) { U.err = 'mesh: ' + String(e && e.message || e); }
  }


  function refreshChunks(cells) {
    try {
      if (!ORIGIN) return;
      var C = gv('CH'); C = (typeof C === 'number' && C > 0) ? C : 26;
      var set = {};
      cells.forEach(function (c) {
        var wx = ORIGIN.ox + c[0], wz = ORIGIN.oz + c[2];
        var cx = Math.floor(wx / C), cz = Math.floor(wz / C);
        set[cx + ',' + cz] = 1;
        var lx = wx - cx * C, lz = wz - cz * C;
        if (lx === 0) set[(cx - 1) + ',' + cz] = 1;
        if (lx === C - 1) set[(cx + 1) + ',' + cz] = 1;
        if (lz === 0) set[cx + ',' + (cz - 1)] = 1;
        if (lz === C - 1) set[cx + ',' + (cz + 1)] = 1;
        layerRetop(wx, wz);
      });
      rebuildC324Chunks(new Set(Object.keys(set)), true);
      var md = gv('markDirty');
      if (typeof md === 'function') cells.forEach(function (c) { try { md(ORIGIN.ox + c[0], ORIGIN.oz + c[2]); } catch (_) {} });
    } catch (e) { U.err = 'refresh: ' + String(e && e.message || e); }
  }

  function setDoor(id, open) {
    buildAll();
    var d = DOORS[id];
    if (!d) return false;
    if (d.open === open) return true;
    d.open = open;
    d.cells.forEach(function (c) {
      S(c[0], c[1], c[2], open ? 0 : c[3]);
      layerWrite(c[0], c[1], c[2], open ? 0 : c[3]);
    });
    refreshChunks(d.cells);
    listeners.forEach(function (fn) { try { fn(id, open, doorInfo(d)); } catch (_) {} });
    return true;
  }

  /* off-grid layer plumbing (shared registry, same as the village / castle packs) */
  function offgridRead(x, y, z) {
    var arr = WIN.__glxOffgridLayers;
    if (!arr || !arr.length) return -1;
    for (var i = arr.length - 1; i >= 0; i--) {
      var L = arr[i];
      if (!L || typeof L.read !== 'function') continue;
      if (x < L.minX || x > L.maxX || z < L.minZ || z > L.maxZ || y < L.minY || y > L.maxY) continue;
      var v = L.read(x, y, z);
      if (v >= 0) return v;
    }
    return -1;
  }
  var ownGetB = null, originalGetB = null;
  function restoreHooks() {
    try {
      if (ownGetB && getB === ownGetB) {
        var others = (WIN.__glxOffgridLayers || []).length;
        if (others) return; /* other layers still use this shared reader */
        getB = originalGetB;
      }
    } catch (_) {}
    ownGetB = null; originalGetB = null;
  }
  function ensureOffgridHooks() {
    var W = gv('W') || 864, H = gv('H') || 128, D = gv('D') || 864;
    try {
      if (typeof getB === 'function' && !getB.__glxOffgridV1) {
        var g0 = getB;
        var gf = function (x, y, z) {
          var arr = WIN.__glxOffgridLayers;
          if (arr && arr.length) {
            var ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
            if (iy >= 0 && iy < H && !(ix >= 0 && ix < W && iz >= 0 && iz < D)) {
              var e1 = WIN.__c320;
              if (e1 && e1.edits && e1.edits.size) {
                var ev = e1.edits.get(ix + ',' + iy + ',' + iz);
                if (ev !== undefined) return ev;
              }
              var q = offgridRead(ix, iy, iz);
              if (q >= 0) return q;
            }
          }
          return g0.apply(this, arguments);
        };
        for (var gk in g0) gf[gk] = g0[gk];
        gf.__glxOffgridV1 = 1;
        getB = gf;
        ownGetB = gf; originalGetB = g0;
      }
    } catch (e) { U.err = 'hook: ' + String(e && e.message || e); }
  }
  function registerLayer(layer) {
    if (!WIN.__glxOffgridLayers) WIN.__glxOffgridLayers = [];
    var arr = WIN.__glxOffgridLayers;
    for (var i = 0; i < arr.length; i++) if (arr[i].id === layer.id) { arr[i] = layer; ensureOffgridHooks(); return; }
    arr.push(layer);
    ensureOffgridHooks();
  }
  function unregisterLayer(id) {
    var arr = WIN.__glxOffgridLayers;
    if (!arr) return;
    for (var i = arr.length - 1; i >= 0; i--) if (arr[i].id === id) arr.splice(i, 1);
  }

  U.placeInWorld = function (ox, oz, floorY) {
    if (offSwitch()) return false;
    var W0 = gv('W') || 864, D0 = gv('D') || 864;
    var tx = ox == null ? 4096 : Math.round(ox), tz = oz == null ? 4096 : Math.round(oz);
    if (tx + X1 >= 0 && tx + X0 < W0 && tz + Z1 >= 0 && tz + Z0 < D0)
      throw new Error('Zombies Clydebank world placement must be outside the stored survival world.');
    var fy = floorY == null ? G : Math.round(floorY);
    if (fy + Y0 - G < 0 || fy + Y1 - G >= (gv('H') || 128))
      throw new Error('Zombies Clydebank placement is outside the world height.');
    buildAll();
    if (ox == null) ox = 4096;
    if (oz == null) oz = 4096;
    if (floorY == null) floorY = G;
    if (U.placed) U.removeFromWorld();
    ORIGIN = { ox: Math.round(ox), oz: Math.round(oz), dy: Math.round(floorY) - G };
    var x0 = ORIGIN.ox + X0 - 1, z0 = ORIGIN.oz + Z0 - 1;
    var w = SX + 2, d = SZ + 2, h = Math.min(128, ORIGIN.dy + Y1 + 2);
    LAYER = { x0: x0, z0: z0, w: w, d: d, h: h, buf: new Int16Array(w * h * d), top: new Int16Array(w * d) };
    LAYER.buf.fill(-1);
    LAYER.top.fill(-1);
    var all = [];
    for (var x = X0; x <= X1; x++) for (var z = Z0; z <= Z1; z++) {
      for (var y = Y0; y <= Y1; y++) {
        var v = VOL[idx(x, y, z)];
        /* store every cell inside the map box, air included, so rooms and streets override whatever is there */
        var wy = ORIGIN.dy + y;
        var lx = ORIGIN.ox + x - x0, lz = ORIGIN.oz + z - z0;
        if (wy >= 0 && wy < h) LAYER.buf[(lx * h + wy) * d + lz] = v;
      }
      /* clear sky above the map up to the layer top so nothing floats over it */
      for (var yy = ORIGIN.dy + Y1 + 1; yy < h; yy++) {
        var lx2 = ORIGIN.ox + x - x0, lz2 = ORIGIN.oz + z - z0;
        if (yy >= 0) LAYER.buf[(lx2 * h + yy) * d + lz2] = 0;
      }
      all.push([x, 0, z]);
    }
    var L = LAYER;
    registerLayer({
      id: U.layerId,
      minX: L.x0, maxX: L.x0 + L.w - 1, minZ: L.z0, maxZ: L.z0 + L.d - 1, minY: 0, maxY: L.h - 1,
      read: function (xi, yi, zi) {
        var lx = xi - L.x0, lz = zi - L.z0;
        if (lx < 0 || lx >= L.w || lz < 0 || lz >= L.d || yi < 0 || yi >= L.h) return -1;
        return L.buf[(lx * L.h + yi) * L.d + lz];
      },
      topAt: function (xi, zi) {
        var lx = xi - L.x0, lz = zi - L.z0;
        if (lx < 0 || lx >= L.w || lz < 0 || lz >= L.d) return -1;
        return L.top[lx * L.d + lz];
      }
    });
    refreshChunks(all);
    U.placed = 1;
    U.origin = [ORIGIN.ox, floorY, ORIGIN.oz];
    return { origin: U.origin, spawn: toWorld(META.spawn.x, META.spawn.y, META.spawn.z) };
  };
  U.removeFromWorld = function () {
    if (!ORIGIN) { U.placed = 0; return 0; }
    var all = [];
    for (var x = X0; x <= X1; x++) for (var z = Z0; z <= Z1; z++) all.push([x, 0, z]);
    unregisterLayer(U.layerId);
    var old = ORIGIN;
    refreshChunks(all);
    LAYER = null; ORIGIN = null;
    U.placed = 0; U.origin = null; U.restored++;
    return old;
  };
  U.disable = function () {
    API.resetDoors();
    return U.removeFromWorld();
  };
  U.toWorld = toWorld;
  U.toLocal = toLocal;

  function blockList() {
    var out = [];
    for (var x = X0; x <= X1; x++) for (var y = Y0; y <= Y1; y++) for (var z = Z0; z <= Z1; z++) {
      var b = VOL[idx(x, y, z)];
      if (b) out.push([x, y, z, b]);
    }
    return out;
  }
  function cloneMeta(o) { return JSON.parse(JSON.stringify(o)); }

  var API = WIN.__glxZombiesClydebankMap = {
    ver: 'glx-zombies-clydebank-map',
    name: 'Clyde Shopping Centre',
    groundY: G,
    localBounds: { minX: X0, maxX: X1, minY: Y0, maxY: Y1, minZ: Z0, maxZ: Z1 },
    blockIds: B,
    isSolid: isSolid,
    getLocal: function (x, y, z) { buildAll(); return inside(x, y, z) ? VOL[idx(x, y, z)] : 0; },
    /* world-aware getter: local coords when not placed, world coords when placed */
    getB: function (x, y, z) {
      buildAll();
      var l = toLocal(Math.floor(x), Math.floor(y), Math.floor(z));
      return inside(l[0], l[1], l[2]) ? VOL[idx(l[0], l[1], l[2])] : 0;
    },
    isWalkable: function (x, y, z) {
      buildAll();
      var l = toLocal(Math.floor(x), Math.floor(y), Math.floor(z));
      return isSolid(localGet(l[0], l[1] - 1, l[2])) && !isSolid(localGet(l[0], l[1], l[2])) && !isSolid(localGet(l[0], l[1] + 1, l[2]));
    },
    blocks: function () { buildAll(); return blockList(); },
    openDoor: function (id) { return setDoor(id, true); },
    closeDoor: function (id) { return setDoor(id, false); },
    resetDoors: function () { buildAll(); var n = 0; DOOR_ORDER.forEach(function (id) { if (DOORS[id].open) { setDoor(id, false); n++; } }); return n; },
    openAllDoors: function () { buildAll(); DOOR_ORDER.forEach(function (id) { setDoor(id, true); }); },
    isDoorOpen: function (id) { buildAll(); return DOORS[id] ? DOORS[id].open : null; },
    onDoorChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); },
    placeInWorld: function (ox, oz, fy) { return U.placeInWorld(ox, oz, fy); },
    removeFromWorld: function () { return U.removeFromWorld(); },
    disable: function () { return U.disable(); },
    toWorld: toWorld,
    toLocal: toLocal,
    buildIntoScene: function (THREE, scene, opts) {
      buildAll();
      opts = opts || {};
      if (!THREE || !scene) return null;
      var groups = {};
      var list = blockList();
      list.forEach(function (c) { (groups[c[3]] = groups[c[3]] || []).push(c); });
      var root = new THREE.Group();
      root.name = 'glxZombiesClydebank';
      var geo = new THREE.BoxGeometry(1, 1, 1);
      var palette = opts.palette || PALETTE;
      var m = new THREE.Matrix4();
      Object.keys(groups).forEach(function (bid) {
        var arr = groups[bid];
        var col = palette[bid] || [0.6, 0.6, 0.6];
        var mat = new THREE.MeshLambertMaterial({ color: new THREE.Color(col[0], col[1], col[2]) });
        var im = new THREE.InstancedMesh(geo, mat, arr.length);
        for (var i = 0; i < arr.length; i++) {
          m.makeTranslation(arr[i][0] + 0.5, arr[i][1] + 0.5, arr[i][2] + 0.5);
          im.setMatrixAt(i, m);
        }
        im.userData.blockId = +bid;
        root.add(im);
      });
      scene.add(root);
      API._sceneRoot = root;
      return root;
    }
  };
  function refreshExports() {
    if (!BUILT) buildAll();
    exported = true;
    API.spawn = cloneMeta(META.spawn);
    API.bounds = cloneMeta(API.localBounds);
    API.doors = DOOR_ORDER.map(function (id) { return doorInfo(DOORS[id]); });
    API.boardedWindows = cloneMeta(META.boardedWindows);
    API.zombieSpawns = cloneMeta(META.zombieSpawns);
    API.mysteryBoxSpots = cloneMeta(META.mysteryBoxSpots);
    API.packAPunch = cloneMeta(META.packAPunch);
    API.perkMachines = cloneMeta(META.perkMachines);
    API.lavaPits = cloneMeta(META.lavaPits);
    API.landmarks = cloneMeta(META.landmarks);
    API.zones = [
      { id: 'concourse', name: 'Main concourse, kiosks and cafe nook', open: true, doors: [] },
      { id: 'greggs', name: 'Greggs', open: false, doors: ['greggs_shutter'] },
      { id: 'boots', name: 'Boots', open: false, doors: ['boots_shutter'] },
      { id: 'trespass', name: 'Trespass', open: false, doors: ['trespass_shutter'] },
      { id: 'pandora', name: 'Pandora', open: false, doors: ['pandora_shutter'] },
      { id: 'warren_james', name: 'Warren James', open: false, doors: ['warren_james_shutter'] },
      { id: 'greenstore', name: 'Green and yellow store', open: false, doors: ['greenstore_shutter'] },
      { id: 'upper', name: 'Upper mezzanine and galleries', open: false, doors: ['mezz_west', 'mezz_east'] },
      { id: 'alan', name: 'Alan Barber Shop', open: false, doors: ['alan_shutter'] },
      { id: 'salon', name: 'Upper west salon', open: false, doors: ['salon_shutter'] }
    ];
    API.trainingLoops = [
      { id: 'concourse_loop', name: 'Loop around the central kiosks and information totem', zones: ['concourse'] },
      { id: 'shop_loop', name: 'Through Greggs, Boots and Trespass and back out to the concourse', zones: ['concourse', 'greggs', 'boots', 'trespass'] },
      { id: 'upper_loop', name: 'Up either escalator, across the upper mezzanine and galleries, drop down at the east gallery gap', zones: ['concourse', 'upper'] }
    ];
  }
  var exportData = {};
  var originalRefresh = refreshExports;
  /* Metadata is generated only when the Zombies mode first requests it. */
  ['spawn','bounds','doors','boardedWindows','zombieSpawns','mysteryBoxSpots','packAPunch','perkMachines','lavaPits','landmarks','zones','trainingLoops'].forEach(function(key){
    Object.defineProperty(API,key,{
      enumerable:true,configurable:true,
      get:function(){ if(!exported)buildAll(); return exportData[key]; },
      set:function(v){ exportData[key]=v; }
    });
  });
  API.prepare=async function(signal){
    if(offSwitch())return false;
    var last=now();
    if(!BUILT){
      if(!buildIterator)buildIterator=buildSteps();
      while(!BUILT){
        if(buildIterator.next().done)break;
        if(now()-last>8){
          await yieldTask();last=now();
          if(signal&&signal.aborted)return false;
          if(BUILT)break;
        }
      }
      if(BUILT)buildIterator=null;
    }
    buildAll();
    return true;
  };

  var _open = API.openDoor, _close = API.closeDoor, _reset = API.resetDoors, _all = API.openAllDoors;
  API.openDoor = function (id) { var r = _open(id); refreshExports(); return r; };
  API.closeDoor = function (id) { var r = _close(id); refreshExports(); return r; };
  API.resetDoors = function () { if (!BUILT) return 0; var r = _reset(); refreshExports(); return r; };
  API.openAllDoors = function () { _all(); refreshExports(); };
  API.refresh = refreshExports;
  API.off = offSwitchRef;
  function offSwitchRef(){ return offSwitch(); }
  API.enable=function(){
    API.disabled=false;
    try{WIN.__noZombiesClydebank=false;}catch(_){}
    return true;
  };
  var removeWorld=U.removeFromWorld;
  U.disable=function(){
    if(typeof disposeAdapter==='function')disposeAdapter();
    if(BUILT)API.resetDoors();
    API.removeScene();
    var result=removeWorld();
    restoreHooks();
    API.disabled=true;
    return result;
  };
  API.disable=U.disable;


  /* ================= STANDALONE SCENE AND SHELL ADAPTER ================= */
  var COLORS = {
    1:[84,128,54],2:[92,66,46],3:[118,118,120],8:[103,68,39],10:[143,105,63],12:[101,101,103],14:[80,80,84],
    28:[132,130,123],29:[96,113,80],32:[222,222,216],52:[255,112,15],64:[140,96,48],70:[120,60,150],
    71:[45,91,175],72:[230,204,65],73:[235,139,38],74:[174,179,184],75:[237,193,62],76:[173,98,53],
    77:[190,170,130],78:[137,66,51],79:[70,56,44],133:[65,67,75],138:[76,56,40],144:[62,96,40],
    152:[65,71,83],153:[112,53,43],154:[48,48,53],155:[112,109,102],156:[190,184,168],157:[133,130,122],
    158:[139,131,119],159:[205,200,180],160:[39,40,45],161:[255,220,135],162:[120,90,50],163:[90,90,96],
    189:[29,23,37],193:[65,66,72],202:[105,100,94],208:[240,89,17],209:[255,195,75],210:[104,38,34],
    216:[255,224,155],220:[100,76,50],223:[120,80,50],228:[65,65,73],229:[54,55,63],235:[177,32,39],
    236:[40,60,170],237:[38,75,145],245:[40,218,245],246:[207,65,233],247:[225,250,255],248:[37,36,42],
    401:[48,153,77],405:[57,64,77]
  };
  /* Colour lookup follows live T ids as well as the default ids. */
  var DEFAULT_IDS = {
    1:'GRASS',2:'DIRT',3:'STONE',8:'LOG',10:'PLANKS',12:'COBBLE',14:'FURNACE',28:'STONEBRICK',29:'MOSSYBRICK',
    32:'WOOL',52:'LAVA',64:'CHEST',70:'WOOLPURPLE',71:'WOOLBLUE',72:'WOOLYELLOW',73:'ORANGEWOOL',74:'IRONBLOCK',
    75:'GOLDBLOCK',76:'COPPERBLOCK',77:'SANDSTONE',78:'BRICK',79:'MUD',133:'DEEPSLATE',138:'ROTLOG',144:'MOSS',
    152:'SLATE',153:'RTILE',154:'ASPHALT',155:'PAVE',156:'WSTONE',157:'CONCRETE',158:'KERB',159:'MARKW',
    160:'LPOST',161:'LAMP',162:'FENCE',163:'RAILING',189:'OBSIDIAN',193:'BASALT',202:'GRAVEL',208:'MAGMA',
    209:'GLOWROCK',210:'HELLBRICK',216:'QLANTERN',220:'PEATBRICK',223:'BOOKSHELF',228:'DSBRICK',229:'DSTILE',
    235:'RUBYBLOCK',236:'LAZBLOCK',237:'COBALTBLOCK',245:'CRYCYAN',246:'CRYVIOLET',247:'CRYWHITE',
    248:'BLACKSTONE',401:'MOSSBLK',405:'DARKSTONE'
  };
  var PALETTE = {}, GLOWING = {};
  function makePalette() {
    PALETTE = {};
    for (var id in COLORS) {
      var c = COLORS[id], name = DEFAULT_IDS[id];
      PALETTE[B[name]] = [c[0] / 255, c[1] / 255, c[2] / 255];
    }
    [B.LAVA,B.LAMP,B.MAGMA,B.GLOWROCK,B.QLANTERN,B.CRYCYAN,B.CRYVIOLET,B.CRYWHITE].forEach(function(b){GLOWING[b]=1;});
    API.palette = PALETTE;
  }
  var SCENES = [];
  function offSwitch() {
    try { if (WIN.__noZombiesClydebank || API.disabled) return true; } catch (_) {}
    try { if (typeof location !== 'undefined' && /[?&]noZombiesClydebank=1/i.test(location.search || '')) return true; } catch (_) {}
    try { if (typeof localStorage !== 'undefined' && localStorage.getItem('glen_nozombiesclydebank') === '1') return true; } catch (_) {}
    return false;
  }
  function now() { return typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now(); }
  function yieldTask() {
    return new Promise(function(resolve) {
      if (typeof WIN.setTimeout === 'function') WIN.setTimeout(resolve, 0);
      else if(typeof setTimeout==='function')setTimeout(resolve, 0);
      else resolve();
    });
  }
  var FACES = [
    {n:[1,0,0], c:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]], s:.78},
    {n:[-1,0,0],c:[[0,0,1],[0,1,1],[0,1,0],[0,0,0]],s:.66},
    {n:[0,1,0], c:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]],s:1},
    {n:[0,-1,0],c:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]],s:.46},
    {n:[0,0,1], c:[[1,0,1],[1,1,1],[0,1,1],[0,0,1]],s:.88},
    {n:[0,0,-1],c:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]],s:.60}
  ];
  /* Ensure each face is wound counter-clockwise when viewed from outside. */
  FACES.forEach(function(f) {
    var a=f.c[0],b=f.c[1],c=f.c[2];
    var u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];
    var cr=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
    if(cr[0]*f.n[0]+cr[1]*f.n[1]+cr[2]*f.n[2]<0) f.c=[f.c[0],f.c[3],f.c[2],f.c[1]];
  });
  function doorMask() {
    var m = new Uint8Array(VOL.length);
    DOOR_ORDER.forEach(function(id){DOORS[id].cells.forEach(function(c){m[idx(c[0],c[1],c[2])]=1;});});
    return m;
  }
  function newBuffers(){ return {solid:{p:[],n:[],c:[],uv:[],i:[]},glow:{p:[],n:[],c:[],uv:[],i:[]}}; }
  function addCell(buf, x,y,z,b, mask, door, palette) {
    var glow=!!GLOWING[b], out=glow?buf.glow:buf.solid;
    var col=palette[b]||[.55,.55,.55];
    var variation=.94+hsh(x+y*.37,z-y*.71,8)*.12;
    for(var f=0;f<6;f++){
      var F=FACES[f],nx=x+F.n[0],ny=y+F.n[1],nz=z+F.n[2];
      if(y===Y0 && F.n[1]===-1) continue;
      if(!door && inside(nx,ny,nz)){
        var ni=idx(nx,ny,nz), nb=VOL[ni];
        if(nb && !mask[ni]) continue;
      } else if(door && inside(nx,ny,nz)){
        var di=idx(nx,ny,nz);
        if(mask[di]) continue;
      }
      var base=out.p.length/3;
      for(var k=0;k<4;k++){
        var c=F.c[k];
        out.p.push(x+c[0],y+c[1],z+c[2]);
        out.n.push(F.n[0],F.n[1],F.n[2]);
        var sh=glow?1:F.s*variation;
        out.c.push(Math.min(1,col[0]*sh),Math.min(1,col[1]*sh),Math.min(1,col[2]*sh));
        out.uv.push(k===0||k===3?0:1,k<2?0:1);
      }
      out.i.push(base,base+1,base+2,base,base+2,base+3);
    }
  }
  function makeGroupMeshes(THREE, parent, buf, materials, name) {
    ['solid','glow'].forEach(function(kind){
      var b=buf[kind]; if(!b.i.length)return;
      var g=new THREE.BufferGeometry();
      function attr(n,a,size){
        var v=new THREE.BufferAttribute(a,size);
        if(g.setAttribute)g.setAttribute(n,v);else g.addAttribute(n,v);
      }
      attr('position',new Float32Array(b.p),3);
      attr('normal',new Float32Array(b.n),3);
      attr('color',new Float32Array(b.c),3);
      attr('uv',new Float32Array(b.uv),2);
      if(g.setIndex)g.setIndex(new THREE.BufferAttribute(new Uint32Array(b.i),1));
      else g.setIndex(new THREE.BufferAttribute(new Uint32Array(b.i),1));
      g.computeBoundingSphere();g.computeBoundingBox();
      var mesh=new THREE.Mesh(g,materials[kind]);
      mesh.name=name+'_'+kind;mesh.matrixAutoUpdate=false;mesh.updateMatrix();
      parent.add(mesh);
    });
  }
  function* sceneSteps(THREE, scene, opts) {
    buildAll(); makePalette();
    opts=opts||{};
    var root=new THREE.Group();root.name='glxZombiesClydebank';
    /* Use vertex colours only; surrounding environment lighting supplies the mood.
       Basic materials keep solid blocks readable when no directional light exists. */
    var materials={
      solid:new THREE.MeshBasicMaterial({vertexColors:true}),
      glow:new THREE.MeshBasicMaterial({vertexColors:true})
    };
    var palette=opts.palette||PALETTE;
    var mask=doorMask(),C=gv('CH')||26,chunks=0;
    var handle={THREE:THREE,root:root,scene:scene,materials:materials,doors:{},disposed:false};
    try {
      for(var cx=Math.floor(X0/C);cx<=Math.floor(X1/C);cx++){
        for(var cz=Math.floor(Z0/C);cz<=Math.floor(Z1/C);cz++){
          var buf=newBuffers();
          var xa=Math.max(X0,cx*C),xb=Math.min(X1,cx*C+C-1);
          var za=Math.max(Z0,cz*C),zb=Math.min(Z1,cz*C+C-1);
          for(var x=xa;x<=xb;x++)for(var z=za;z<=zb;z++)for(var y=Y0;y<=Y1;y++){
            var k=idx(x,y,z),b=VOL[k];
            if(b&&!mask[k])addCell(buf,x,y,z,b,mask,false,palette);
          }
          makeGroupMeshes(THREE,root,buf,materials,'zombies_chunk_'+cx+'_'+cz);
          chunks++;
          yield root;
        }
      }
      DOOR_ORDER.forEach(function(id){
        var db=newBuffers(),dg=new THREE.Group();dg.name='zombies_door_'+id;
        DOORS[id].cells.forEach(function(c){addCell(db,c[0],c[1],c[2],c[3],mask,true,palette);});
        makeGroupMeshes(THREE,dg,db,materials,'zombies_door_'+id);
        dg.visible=!DOORS[id].open;root.add(dg);handle.doors[id]=dg;
      });
      root.userData.chunks=chunks;
      root.userData.dispose=function(){disposeScene(handle);};
      scene.add(root);SCENES.push(handle);API._sceneRoot=root;handle.added=true;
      return root;
    } catch(e) {
      disposeScene(handle);throw e;
    } finally {
      if(!handle.added)disposeScene(handle);
    }
  }
  function disposeScene(h) {
    if(!h||h.disposed)return;
    h.disposed=true;
    if(h.root.parent)h.root.parent.remove(h.root);
    h.root.traverse(function(o){if(o.geometry)o.geometry.dispose();});
    h.materials.solid.dispose();h.materials.glow.dispose();
    var i=SCENES.indexOf(h);if(i>=0)SCENES.splice(i,1);
    if(API._sceneRoot===h.root)API._sceneRoot=SCENES.length?SCENES[SCENES.length-1].root:null;
  }
  listeners.push(function(id,open){
    SCENES.forEach(function(h){if(h.doors[id])h.doors[id].visible=!open;});
  });
  API.buildIntoScene=function(THREE,scene,opts){
    if(!THREE||!scene||offSwitch())return null;
    var it=sceneSteps(THREE,scene,opts),r;
    do{r=it.next();}while(!r.done);
    return r.value;
  };
  API.removeScene=function(root){
    SCENES.slice().forEach(function(h){if(!root||h.root===root)disposeScene(h);});
  };
  API.buildIntoSceneAsync=async function(THREE,scene,opts){
    if(!THREE||!scene||offSwitch())return null;
    await API.prepare(opts&&opts.signal);
    if(opts&&opts.signal&&opts.signal.aborted)return null;
    var it=sceneSteps(THREE,scene,opts),r=null,last=now();
    try{
      do{
        r=it.next();
        if(!r.done&&now()-last>8){
          await yieldTask();last=now();
          if(opts&&opts.signal&&opts.signal.aborted){it.return();return null;}
        }
      }while(!r.done);
    }catch(e){throw e;}
    return r.value;
  };

  /* Local-coordinate collision for the standalone Zombies scene. */
  function localSolid(x,y,z){return isSolid(Gt(x,y,z));}
  function floorUnder(x,z,fromY){
    var ix=Math.floor(x),iz=Math.floor(z);
    if(ix<X0||ix>X1||iz<Z0||iz>Z1)return G+1;
    var top=Math.min(Y1,Math.floor(fromY+.05));
    for(var y=top;y>=Y0;y--){
      if(localSolid(ix,y,iz))return y+1;
    }
    return 0;
  }
  API.heightAt=function(x,z,fromY){
    buildAll();
    if(fromY===undefined)fromY=Y1;
    return floorUnder(x,z,fromY);
  };
  API.canMove=function(x,z,player){
    buildAll();
    var p=player&&player.position?player.position:player;
    var py=p&&typeof p.y==='number'?p.y:(player&&typeof player.y==='number'?player.y:G+1);
    var rad=.28;
    var ix=Math.floor(x),iz=Math.floor(z);
    if(ix<=X0||ix>=X1||iz<=Z0||iz>=Z1)return false;
    var base=Math.floor(py+.05);
    var centreFloor=floorUnder(x,z,py+1.01);
    var stepUp=centreFloor>py+.05&&centreFloor<=py+1.01;
    var feet=stepUp?centreFloor:py;
    if(Gt(ix,centreFloor-1,iz)===B.LAVA)return false;
    for(var fy=Math.max(0,centreFloor-1);fy<Math.ceil(feet+1.7);fy++){
      if(Gt(ix,fy,iz)===B.LAVA)return false;
    }
    var samples=[[x-rad,z-rad],[x+rad,z-rad],[x-rad,z+rad],[x+rad,z+rad],[x,z]];
    for(var i=0;i<samples.length;i++){
      var sx=Math.floor(samples[i][0]),sz=Math.floor(samples[i][1]);
      for(var y=Math.floor(feet+.05);y<=Math.floor(feet+1.7);y++){
        if(localSolid(sx,y,sz))return false;
      }
    }
    return base>=0;
  };

  var adapter=null;
  function disposeAdapter(){
    if(!adapter)return;
    var a=adapter;adapter=null;
    API.removeScene(a.object||undefined);
    if(a.ctx&&a.ctx.guns&&typeof a.ctx.guns.removeOccluder==='function')(a.occluders||[]).forEach(function(o){a.ctx.guns.removeOccluder(o);});
    if(a.ctx&&a.fog&&a.ctx.scene.fog===a.fog)a.ctx.scene.fog=a.previousFog;
    if(a.ctx&&a.ctx.shared&&a.ctx.shared.skulpter===API){delete a.ctx.shared.skulpter;delete a.ctx.shared.earthLayout;}
    if(a.ctx&&a.ctx.map===a.map)a.ctx.map=null;
    if(a.ctx&&a.ctx.layout===a.layout)a.ctx.layout=a.previousLayout;
    if(BUILT)API.resetDoors();
  }
  var shellModule={
    async init(ctx){
      if(offSwitch())return;
      disposeAdapter();
      var sig=ctx.signal&&ctx.signal.signal?ctx.signal.signal:ctx.signal;
      if(sig&&sig.aborted)return;
      API.resetDoors();
      var object=await API.buildIntoSceneAsync(ctx.THREE,ctx.scene,{signal:sig});
      if(!object)return;
      if((sig&&sig.aborted)||offSwitch()){API.removeScene(object);return;}
      var layout={
        zones:API.zones,streetY:G,spawn:API.spawn,doors:API.doors,windows:API.boardedWindows,
        zombieSpawns:API.zombieSpawns,mysteryBoxSpots:API.mysteryBoxSpots,packAPunch:API.packAPunch,
        perkMachines:API.perkMachines,lavaPits:API.lavaPits,trainingLoops:API.trainingLoops,
        landmarks:API.landmarks,bounds:API.bounds
      };
      layout.spawnPoints=[API.spawn];
      layout.perks=API.perkMachines;
      // v1.2.423: publish all 12 renamed perks at verified walkable floor coords (y = G+1 = 9 lower, UY+1 = 15 upper)
      layout.v2Perks={
        ironbark:       {x:18.5, y:UY+1, z:-51.5, ry:-Math.PI/2, zone:'upper'},
        secondwind:     {x:0.5,  y:G+1,  z:3.5,   ry:0,          zone:'concourse'},
        slickhands:     {x:-9.5, y:G+1,  z:6.5,   ry:Math.PI/2,  zone:'concourse'},
        hairtrigger:    {x:9.5,  y:G+1,  z:34.5,  ry:-Math.PI/2, zone:'concourse'},
        highlandstride: {x:9.5,  y:G+1,  z:6.5,   ry:-Math.PI/2, zone:'concourse'},
        shockproof:     {x:-9.5, y:G+1,  z:44.5,  ry:Math.PI/2,  zone:'concourse'},
        packhorse:      {x:9.5,  y:G+1,  z:44.5,  ry:-Math.PI/2, zone:'concourse'},
        bareknuckle:    {x:-9.5, y:G+1,  z:24.5,  ry:Math.PI/2,  zone:'concourse'},
        hawkeye:        {x:9.5,  y:G+1,  z:24.5,  ry:-Math.PI/2, zone:'concourse'},
        staticflux:     {x:-9.5, y:G+1,  z:-12.5, ry:Math.PI/2,  zone:'concourse'},
        frostweb:       {x:9.5,  y:G+1,  z:-12.5, ry:-Math.PI/2, zone:'concourse'},
        everafter:      {x:-10.5,y:UY+1, z:-35.5, ry:0,          zone:'upper'}
      };
      layout.mysteryBoxes=API.mysteryBoxSpots;
      layout.streetlamps=layout.streetlamps||[];
      layout.boardedWindows=API.boardedWindows;
      layout.heightAt=API.heightAt;
      layout.getB=API.getLocal;
      layout.canMove=API.canMove;
      var map={
        object:object,
        movePlayer:function(c,nx,nz,dt){
          var p=c.player,pos=p.position;
          function attempt(x,z){if(!API.canMove(x,z,p))return false;pos.x=x;pos.z=z;return true;}
          if(!attempt(nx,nz)){if(!attempt(nx,pos.z))attempt(pos.x,nz);}
          if(p.vy>0){
            var hy=Math.floor(pos.y+1.78+Math.max(0,p.vy)*(dt||0));
            if(localSolid(Math.floor(pos.x),hy,Math.floor(pos.z)))p.vy=0;
          }
        },
        spawn:{position:[API.spawn.x+.5,API.spawn.y,API.spawn.z+.5],yaw:0},
        heightAt:function(x,z){return floorUnder(x,z,ctx.player.position.y+1.01);},
        canMove:function(x,z,p){return API.canMove(x,z,p||ctx.player);},
        openDoor:function(id){ var r=API.openDoor(id); if(this.doors[id]) this.doors[id].open=true; return r; },
        closeDoor:function(id){ var r=API.closeDoor(id); if(this.doors[id]) this.doors[id].open=false; return r; },
        resetDoors:API.resetDoors,
        getB:API.getLocal,isSolid:isSolid,
        colliders:[],
        doors:(function(){ var o={}; (API.doors||[]).forEach(function(d){ o[d.id]={open:!!d.open, data:d}; }); return o; })(),
        addCollider:function(c){ if(this.colliders.indexOf(c)<0) this.colliders.push(c); return c; },
        reindex:function(){ return; },
        groundAt:function(x,z,y){ buildAll(); return floorUnder(x,z,y==null?Y1:y+1.01); },
        blocked:function(x,z,y,rad){
          buildAll();
          rad=rad==null?.32:rad;
          if(!API.canMove(x,z,{position:{x:x,y:y,z:z}})) return true;
          var list=this.colliders||[];
          for(var i=0;i<list.length;i++){
            var c=list[i]; if(!c||c.disabled) continue;
            if(x+rad<c.minX||x-rad>c.maxX||z+rad<c.minZ||z-rad>c.maxZ) continue;
            if(y+1.55<=c.minY||y+.48>=c.maxY) continue;
            return true;
          }
          return false;
        },
        moveEntity:function(pos,nx,nz,rad,allowDrop){
          var y=pos.y;
          var self=this;
          function ok(x,z){
            var h=self.groundAt(x,z,y);
            if(!allowDrop && y-h>.8) return false;
            return !self.blocked(x,z,Math.max(y,h),rad);
          }
          if(ok(nx,nz)){ pos.x=nx; pos.z=nz; return true; }
          if(Math.abs(nx-pos.x)>.00001 && ok(nx,pos.z)){ pos.x=nx; return true; }
          if(Math.abs(nz-pos.z)>.00001 && ok(pos.x,nz)){ pos.z=nz; return true; }
          return false;
        },
        clearLine:function(a,b,rad){
          var d=Math.hypot(b.x-a.x,b.z-a.z), n=Math.max(1,Math.ceil(d/.45)), y=a.y;
          for(var i=1;i<=n;i++){
            var x=a.x+(b.x-a.x)*i/n, z=a.z+(b.z-a.z)*i/n;
            var h=this.groundAt(x,z,y);
            if(Math.abs(h-y)>.8 || this.blocked(x,z,h,rad||.28)) return false;
            y=h;
          }
          return Math.abs(y-b.y)<.9;
        },
        rayDistance:function(origin,dir,max){
          buildAll();
          max=max||40;
          var step=.18;
          for(var t=step;t<=max;t+=step){
            var x=origin.x+dir.x*t, y=origin.y+dir.y*t, z=origin.z+dir.z*t;
            if(localSolid(Math.floor(x),Math.floor(y),Math.floor(z))) return t;
            var list=this.colliders||[];
            for(var i=0;i<list.length;i++){
              var c=list[i]; if(!c||c.disabled) continue;
              if(x>=c.minX&&x<=c.maxX&&y>=c.minY&&y<=c.maxY&&z>=c.minZ&&z<=c.maxZ) return t;
            }
          }
          return max;
        },
        zoneAt:function(x,y,z){ return (y>=UY)?'upper':'start'; },
        updateFlow:function(){},
        nextStep:function(pos){
          var pl=ctx.player&&ctx.player.position;
          if(!pl) return null;
          if(this.clearLine(pos,pl,.28)) return {x:pl.x,y:pl.y,z:pl.z};
          var dx=pl.x-pos.x, dz=pl.z-pos.z, len=Math.hypot(dx,dz)||1;
          var sx=pos.x+dx/len*.8, sz=pos.z+dz/len*.8;
          if(!this.blocked(sx,sz,pos.y,.28)) return {x:sx,y:this.groundAt(sx,sz,pos.y),z:sz};
          return {x:pos.x,y:pos.y,z:pos.z};
        }
      };
      adapter={ctx:ctx,object:object,map:map,layout:layout,previousLayout:ctx.layout,occluders:[]};
      var current=adapter;
      /* Keep the town readable through a longer, dark red haze. */
      if(ctx.scene.fog&&ctx.THREE.Fog){
        current.previousFog=ctx.scene.fog;
        current.fog=new ctx.THREE.Fog(0x2b1715,ctx.phone?28:40,ctx.phone?125:190);
        ctx.scene.fog=current.fog;
      }
      ctx.shared=ctx.shared||{};
      ctx.shared.skulpter=API;
      ctx.shared.earthLayout=ctx.layout;
      if(layout.zones){
        layout.zones.start=layout.zones.start||{id:'start',name:'Clyde Shopping Centre'};
        layout.zones.upper=layout.zones.upper||{id:'upper',name:'Upper mezzanine and galleries'};
      }
      ctx.layout=layout;
      ctx.map=map;
      if(ctx.guns&&typeof ctx.guns.addOccluder==='function'){
        object.traverse(function(o){if(o.isMesh){ctx.guns.addOccluder(o);current.occluders.push(o);}});
      }
      if(ctx.addCleanup)ctx.addCleanup(function(){if(adapter&&adapter.ctx===ctx)disposeAdapter();});
    },
    start:function(){},
    update:function(ctx){
      if(!adapter)return;
      if(offSwitch()){disposeAdapter();return;}
      var p=ctx.player&&ctx.player.position;
      if(p&&p.y<G){
        var ix=Math.floor(p.x),iz=Math.floor(p.z);
        if(Gt(ix,Math.floor(p.y),iz)===B.LAVA||p.y<1){
          ctx.player.health=Math.max(1,(ctx.player.health||100)-20);
          p.set(API.spawn.x+.5,API.spawn.y,API.spawn.z+.5);
          ctx.player.vy=0;
        }
      }
    },
    dispose:function(){disposeAdapter();}
  };
  API.shellModule=shellModule;
  API.mapId='clydebank_shopping_centre';
  var savedModules=null;
  function install(){
    var Z=WIN.__glxZombies;
    if(offSwitch())return false;
    if(Z&&typeof Z.register==='function'){
      if(Z.active)return false;
      savedModules={skulpter:Z.getModule?Z.getModule('skulpter'):null,earth:Z.getModule?Z.getModule('earth'):null};
      if(savedModules.skulpter&&Z.unregister)Z.unregister('skulpter');
      Z.register('skulpter',shellModule);
      return true;
    }
    var q=WIN.__glxZombiesQueue=WIN.__glxZombiesQueue||[];
    for(var k=q.length-1;k>=0;k--)if(q[k]&&q[k][0]==='skulpter')q.splice(k,1);
    q.push(['skulpter',shellModule]);
    return true;
  }
  function uninstall(){
    var Z=WIN.__glxZombies;
    if(!Z||typeof Z.unregister!=='function'||Z.active)return false;
    if(Z.getModule&&Z.getModule('skulpter')===shellModule){
      Z.unregister('skulpter');
      if(savedModules&&savedModules.skulpter)Z.register('skulpter',savedModules.skulpter);
    }
    savedModules=null;
    return true;
  }
  API.install=install;API.uninstall=uninstall;
  WIN.__glxZombiesMaps=WIN.__glxZombiesMaps||{};
  WIN.__glxZombiesMaps.clydebank_shopping_centre={id:'clydebank_shopping_centre',name:'Clyde Shopping Centre',api:API,module:shellModule,install:install,uninstall:uninstall};
  WIN.__glxZombiesMaps.clydebank=WIN.__glxZombiesMaps.clydebank_shopping_centre;
  /* Opt-in only: select this map with ?zombiesMap=clydebank, window.__glxZombiesMapChoice='clydebank'
     or localStorage glen_zombiesmap='clydebank'. Otherwise the live map stays untouched. */
  (function autoSelect(){
    var want=false;
    try{if(WIN.__glxZombiesMapChoice==='clydebank')want=true;}catch(_){}
    try{if(typeof location!=='undefined'&&/[?&]zombiesMap=clydebank/i.test(location.search||''))want=true;}catch(_){}
    try{if(typeof localStorage!=='undefined'&&localStorage.getItem('glen_zombiesmap')==='clydebank')want=true;}catch(_){}
    if(want&&!offSwitch())install();
  })();

})(typeof window !== 'undefined' ? window : globalThis);
