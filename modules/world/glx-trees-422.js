/* GLX-TREES-422: Single unified Poisson-disc voxel tree system + invisible-tree collision sync fix.
   Replaces all overlapping tree placers (glx-disc-map-364 treeBlock, glx-main-biomes-364 addedTree,
   legacy placeTrees in UK overworld) so zero oak/birch trunks or canopies ever merge.
   Same foliage across all graphics tiers. */
(function glxTrees422(WIN) {
  'use strict';
  if (!WIN || WIN.__glxTrees422) return;

  function hs(i, j) {
    var s = Math.sin(i * 127.1 + j * 311.7 + 19.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // Poisson-disc spacing: 11x11 cell grid with strict min trunk distance >= 9.0 blocks!
  // Max canopy radius is 3..4, so trunks >= 9 blocks apart guarantee clean separation (zero merging).
  var CELL = 11;
  var MIN_DIST = 9.0;

  var BIOME_TREES = {
    oak_woods:       { dens: 0.56, kinds: [['oak', 0.88], ['birch', 1.0]], h: [9, 13] },
    birch_woods:     { dens: 0.52, kinds: [['birch', 0.80], ['oak', 1.0]], h: [9, 13] },
    scots_pine:      { dens: 0.54, kinds: [['pine', 0.92], ['birch', 1.0]], h: [11, 16] },
    heather_moor:    { dens: 0.50, kinds: [['blossom', 0.88], ['juniper', 1.0]], h: [7, 10] },
    juniper_moor:    { dens: 0.50, kinds: [['blossom', 0.88], ['juniper', 1.0]], h: [7, 10] },
    alder_fens:      { dens: 0.38, kinds: [['alder', 0.85], ['oak', 1.0]], h: [7, 10] },
    snowdonia:       { dens: 0.22, kinds: [['pine', 0.80], ['oak', 1.0]], h: [7, 11] },
    yew_woods:       { dens: 0.74, kinds: [['yew', 0.90], ['pine', 1.0]], h: [10, 14] },
    hawthorn_scrub:  { dens: 0.44, kinds: [['dead', 0.94], ['blackthorn', 1.0]], h: [6, 10] },
    emerald_glens:   { dens: 0.44, kinds: [['oak', 0.82], ['alder', 1.0]], h: [8, 12] },
    killarney_woods: { dens: 0.72, kinds: [['yew', 0.88], ['alder', 1.0]], h: [10, 14] },
    outer_continent: { dens: 0.36, kinds: [['pine', 0.5], ['oak', 1.0]], h: [8, 12] },
    outer_realms:    { dens: 0.42, kinds: [['pine', 0.6], ['oak', 1.0]], h: [9, 13] }
  };

  function blockIds(kind) {
    var T0 = (typeof T !== 'undefined' && T) ? T : {};
    switch (kind) {
      case 'oak':        return [T0.LOG || 8, T0.LEAVES || 9];
      case 'birch':      return [T0.BIRCHLOG || 136, T0.BIRCHLEAVES || 147];
      case 'pine':       return [T0.PINELOG || 135, T0.PINELEAVES || 146];
      case 'yew':        return [T0.YEWLOG || 143, T0.YEWLEAVES || 240];
      case 'alder':      return [T0.ALDERLOG || 139, T0.ALDERLEAVES || 215];
      case 'blossom':    return [T0.YEWLOG || 143, T0.BLOSSOM || 134]; /* v1.2.438: sculpted Pink Woods blossom tree, dark yew trunk + pink T.BLOSSOM (134) canopy */
      case 'juniper':    return [T0.PINELOG || 135, T0.JUNIPERLEAVES || 253];
      case 'dead':       return [T0.ROTLOG || 138, 0];
      case 'blackthorn': return [T0.ROTLOG || 138, T0.BLACKTHORNLEAVES || 252];
    }
    return [T0.LOG || 8, T0.LEAVES || 9];
  }

  var _candCache = new Map();
  var _finalCache = new Map();
  var _cacheGen = 0;

  function clearCache() { _candCache.clear(); _finalCache.clear(); _cacheGen++; }

  function rawCandidate(cx, cz, dm) {
    var key = (cx + 16384) * 32768 + (cz + 16384);
    var v = _candCache.get(key);
    if (v !== undefined) return v;

    var prio = hs(cx * 3.17 + 1.3, cz * 7.73 - 2.9);
    var tx = cx * CELL + 1 + Math.floor(hs(cx * 1.91 + 5.2, cz * 2.73 - 1.4) * (CELL - 2));
    var tz = cz * CELL + 1 + Math.floor(hs(cx * 4.13 - 2.8, cz * 1.57 + 6.1) * (CELL - 2));

    var sm = dm.sample(tx, tz);
    if (!sm || sm.void || !sm.land || sm.river || sm.lava || sm.path || sm.h < 2.2) {
      _candCache.set(key, null);
      if (_candCache.size > 90000) _candCache.clear();
      return null;
    }
    var reg = sm.region;
    var cfg = BIOME_TREES[reg];
    if (!cfg) { _candCache.set(key, null); return null; }
    // No trees on snowline / sandy beach
    var T0 = (typeof T !== 'undefined' && T) ? T : {};
    if (sm.top === T0.SAND || sm.top === T0.WATER || sm.top === T0.SNOW || sm.top === T0.SNOWBLOCK) {
      _candCache.set(key, null); return null;
    }
    if ((reg === 'scots_pine' || reg === 'snowdonia') && sm.h > (reg === 'scots_pine' ? 27 : 23)) { _candCache.set(key, null); return null; }

    // Keep spawn clearing open (radius 26 blocks around dm.spawn)
    if (dm.spawn && Math.hypot(tx - dm.spawn[0], tz - dm.spawn[2]) < 26) { _candCache.set(key, null); return null; }

    var density = cfg.dens;
    if ((reg === 'scots_pine' || reg === 'snowdonia') && sm.h > 21) {
      var limit = reg === 'scots_pine' ? 27 : 23;
      density *= 1 - 0.75 * (sm.h - 21) / (limit - 21);
      if (sm.top === T0.STONE || sm.top === 255) density = 0;
    }
    if (prio > density) { _candCache.set(key, null); return null; }

    var kr = hs(cx * 6.7 + 3.1, cz * 9.3 - 4.5);
    var kind = cfg.kinds[cfg.kinds.length - 1][0];
    for (var i = 0; i < cfg.kinds.length; i++) {
      if (kr < cfg.kinds[i][1]) { kind = cfg.kinds[i][0]; break; }
    }
    var th = Math.round(cfg.h[0] + hs(cx * 8.1 - 1.9, cz * 5.3 + 4.7) * (cfg.h[1] - cfg.h[0]));
    var SEA0 = typeof SEA === 'number' ? SEA : 41;
    var top = Math.round(SEA0 + sm.h);
    var ids = blockIds(kind);
    var out = { cx: cx, cz: cz, tx: tx, tz: tz, top: top, th: th, kind: kind, log: ids[0], leaf: ids[1], prio: prio };
    _candCache.set(key, out);
    if (_candCache.size > 90000) _candCache.clear();
    return out;
  }

  // True Poisson-disc acceptance: reject candidate if any higher-priority neighbour is within MIN_DIST!
  function treeAtCell(cx, cz, dm) {
    var key = (cx + 16384) * 32768 + (cz + 16384);
    var cached = _finalCache.get(key);
    if (cached !== undefined) return cached;

    var me = rawCandidate(cx, cz, dm);
    if (!me) { _finalCache.set(key, null); return null; }

    for (var dx = -1; dx <= 1; dx++) {
      for (var dz = -1; dz <= 1; dz++) {
        if (dx === 0 && dz === 0) continue;
        var nb = rawCandidate(cx + dx, cz + dz, dm);
        if (!nb) continue;
        var dist = Math.hypot(me.tx - nb.tx, me.tz - nb.tz);
        if (dist < MIN_DIST) {
          // Higher priority (smaller prio) wins deterministically
          if (nb.prio < me.prio || (nb.prio === me.prio && (nb.cx < me.cx || (nb.cx === me.cx && nb.cz < me.cz)))) {
            _finalCache.set(key, null);
            return null;
          }
        }
      }
    }
    _finalCache.set(key, me);
    if (_finalCache.size > 90000) _finalCache.clear();
    return me;
  }



  /* v1.2.438: Recolour existing registered T.BLOSSOM (134) leaf texture from purple to crisp blossom pink,
     keeping petal detail, green leaf specks and shading. Reuses id 134 so it never clashes with bootWool (256-258)
     and keeps FASTLEAF, leaf sway, shears/drops and __TA atlas layers intact. */
  function installPinkLeaf438() {
    try {
      var BID = (typeof T !== 'undefined' && T && T.BLOSSOM) ? T.BLOSSOM : 134;
      if (typeof BLOCK_MATS === 'undefined' || !BLOCK_MATS || !BLOCK_MATS[BID] || typeof THREE === 'undefined') return false;
      var mats = Array.isArray(BLOCK_MATS[BID]) ? BLOCK_MATS[BID] : [BLOCK_MATS[BID]];
      var src = mats[0];
      if (!src) return false;
      if (src.userData && src.userData.pink438) return true;
      var img = src.map && src.map.image;
      if (!img || !(img.width || img.videoWidth)) return false;
      var w = img.width || img.videoWidth, h0 = img.height || img.videoHeight;
      var c = document.createElement('canvas'); c.width = w; c.height = h0;
      var g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h0);
      var id = g.getImageData(0, 0, w, h0), d = id.data;
      for (var i = 0; i < d.length; i += 4) {
        var r = d[i] / 255, gg = d[i + 1] / 255, b = d[i + 2] / 255;
        var mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dd = mx - mn;
        var h = 0, s = mx === 0 ? 0 : dd / mx, v = mx;
        if (dd > 0) {
          if (mx === r) h = ((gg - b) / dd) % 6; else if (mx === gg) h = (b - r) / dd + 2; else h = (r - gg) / dd + 4;
          h /= 6; if (h < 0) h += 1;
        }
        // Shift purple/violet petals to crisp blossom pink; preserve green leaf specks and shading
        if (s > 0.12 && h > 0.62 && h < 0.86) { h = 0.925; s = Math.min(1, s * 0.92); v = Math.min(1, v * 1.12); }
        var q = h * 6, f = q - Math.floor(q), pp = v * (1 - s), qq = v * (1 - f * s), tt = v * (1 - (1 - f) * s), k = Math.floor(q) % 6;
        var rr, g2, bb;
        if (k === 0) { rr = v; g2 = tt; bb = pp; } else if (k === 1) { rr = qq; g2 = v; bb = pp; } else if (k === 2) { rr = pp; g2 = v; bb = tt; }
        else if (k === 3) { rr = pp; g2 = qq; bb = v; } else if (k === 4) { rr = tt; g2 = pp; bb = v; } else { rr = v; g2 = pp; bb = qq; }
        d[i] = Math.round(rr * 255); d[i + 1] = Math.round(g2 * 255); d[i + 2] = Math.round(bb * 255);
      }
      g.putImageData(id, 0, 0);
      var tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = src.map.magFilter; tex.minFilter = src.map.minFilter;
      tex.colorSpace = src.map.colorSpace;
      tex.needsUpdate = true;
      for (var mi = 0; mi < mats.length; mi++) {
        if (!mats[mi]) continue;
        mats[mi].map = tex;
        if (mats[mi].color && mats[mi].color.setHex) mats[mi].color.setHex(0xffffff);
        mats[mi].userData = mats[mi].userData || {};
        mats[mi].userData.pink438 = 1;
        mats[mi].needsUpdate = true;
      }
      try { if (typeof texImg !== 'undefined' && texImg) texImg.blossom = c; } catch (_) {}
      try { if (typeof texCache !== 'undefined' && texCache) texCache.blossom = tex; } catch (_) {}
      try { if (WIN.__TA && typeof WIN.__TA.flush === 'function') WIN.__TA.flush(); } catch (_) {}
      try { if (typeof dirtyAll !== 'undefined') dirtyAll = true; } catch (_) {}
      return true;
    } catch (e) { return false; }
  }
  if (!installPinkLeaf438()) {
    var _pk438 = setInterval(function () { if (installPinkLeaf438()) clearInterval(_pk438); }, 300);
  }

  /* v1.2.438: Sculpted Pink Woods Blossom Tree (Creator Mode library "Pink Woods Blossom Tree",
     from the Pink Woods sanctuary builder): 2x2 kinked dark yew trunk, buttress roots, four branches,
     rounded 6-tier stepped pink blossom crown with hanging rim blossom. Shifted by (-1,-1) so every
     block stays within [-3..4] of the trunk column (inside treeBlockAt's +/-4 window). */
  var _pink438 = {};
  function pinkShape438(salt) {
    if (_pink438[salt]) return _pink438[salt];
    var m = {}, YEW = 1, LEAF = 2;
    function P(x, y, z, b) { m[x + ',' + y + ',' + z] = b; }
    var th = 6, ox = 0, oz = 0;
    for (var y = 0; y <= th + 1; y++) {
      if (y === 3) ox = salt % 2 ? 1 : 0;
      if (y === 5) oz = salt % 2 ? 0 : 1;
      for (var dx = 0; dx <= 1; dx++) for (var dz = 0; dz <= 1; dz++) P(ox + dx, y, oz + dz, YEW);
      if (y === 3 && ox) for (var dz2 = 0; dz2 <= 1; dz2++) P(0, y, dz2, YEW);
      if (y === 5 && oz) for (var dx2 = 0; dx2 <= 1; dx2++) P(ox + dx2, y, 0, YEW);
    }
    var roots = [[2, 0], [-1, 1], [0, 2], [1, -1]];
    for (var d = 0; d < 4; d++) P(roots[d][0], 0, roots[d][1], YEW);
    var by = th - 1, brs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (var b = 0; b < 4; b++) for (var q = 2; q <= 3; q++) P(ox + brs[b][0] * q, by + (q - 2), oz + brs[b][1] * q, YEW);
    var tiers = [[th, 2, 1], [th + 1, 3, 1], [th + 2, 3, 2], [th + 3, 3, 1], [th + 4, 2, 1], [th + 5, 1, 0]];
    for (var t = 0; t < tiers.length; t++) {
      var yy = tiers[t][0], r = tiers[t][1], cut = tiers[t][2];
      for (var ax = -r; ax <= r + 1; ax++) for (var az = -r; az <= r + 1; az++) {
        var ddx = ax < 0 ? -ax : ax - 1, ddz = az < 0 ? -az : az - 1;
        if (ddx + ddz > r + 1 - cut + 1 && cut) continue;
        if (Math.max(ddx, ddz) > r) continue;
        var X = ox + ax, Z = oz + az;
        if (m[X + ',' + yy + ',' + Z] === YEW && t < 2) continue;
        P(X, yy, Z, LEAF);
      }
    }
    var yb = th - 1, hang = [[-2, 0], [3, 1], [0, -2], [1, 3], [-2, 2], [3, -1]];
    for (var h = 0; h < hang.length; h++) {
      var hx = ox + hang[h][0], hz = oz + hang[h][1];
      if (m[hx + ',' + (yb + 1) + ',' + hz] !== undefined && m[hx + ',' + yb + ',' + hz] === undefined) P(hx, yb, hz, LEAF);
    }
    var out = {};
    for (var k in m) {
      var c = k.split(','), X2 = +c[0] - 1, Z2 = +c[2] - 1;
      if (Math.max(Math.abs(X2), Math.abs(Z2)) > 4) continue;
      out[X2 + ',' + (+c[1] + 1) + ',' + Z2] = m[k];
    }
    _pink438[salt] = out;
    return out;
  }
  function pinkBlossom438(t, dx, dy, dz) {
    var salt = hs(t.tx * 0.73 + 1.7, t.tz * 0.91 - 2.3) < 0.5 ? 3 : 4;
    var b = pinkShape438(salt)[dx + ',' + dy + ',' + dz];
    if (!b) return 0;
    return b === 1 ? t.log : t.leaf;
  }

  // Sculpted bigger voxel tree shapes (fewer, bigger, cleaner crowns matching b54c65e3)
  function evalTree(t, x, y, z) {
    var dx = x - t.tx, dz = z - t.tz, dy = y - t.top;
    if (t.kind === 'blossom') return (dy < 1 || dy > 12) ? 0 : pinkBlossom438(t, dx, dy, dz);
    if (dy < 1 || dy > t.th + 3) return 0;
    var ax = Math.abs(dx), az = Math.abs(dz), md = ax > az ? ax : az, man = ax + az;
    if (md > 4) return 0;

    // Trunk + subtle root flare at base on big oaks/yews/pines
    if (dx === 0 && dz === 0 && dy <= t.th) return t.log;
    if (dy === 1 && man === 1 && (t.kind === 'oak' || t.kind === 'yew' || t.kind === 'pine') && hs(t.tx + dx * 3, t.tz + dz * 5) < 0.35) {
      return t.log;
    }

    if (t.kind === 'dead') {
      // Gnarled bare dead tree with crooked upper limbs & forked tips (zero leaves) for the burnt SW Hawthorn island
      if (dy === 1 && man === 1 && hs(t.tx + dx * 5.3, t.tz + dz * 7.1) < 0.45) return t.log;
      if (dy >= t.th - 4 && dy <= t.th + 2 && md <= 3 && (dx === 0 || dz === 0 || ax === az)) {
        var armY = dy - (t.th - 3);
        if (armY >= 0 && md === 1 && man === 1 && hs(t.tx + dx * 3.7 + dy, t.tz - dz * 2.9) < 0.62) return t.log;
        if (armY >= 1 && md === 2 && man <= 3 && hs(t.tx + dx * 2.3 + dy * 1.9, t.tz + dz * 4.1) < 0.48) return t.log;
        if (dy === t.th + 1 && md === 2 && man === 2 && hs(t.tx + dx * 6.1, t.tz - dz * 5.3) < 0.42) return t.log;
      }
      return 0;
    }
    if (!t.leaf) return 0;

    if (t.kind === 'pine') {
      if (dy < Math.max(3, Math.floor(t.th * 0.25))) return 0;
      if (dy === t.th + 1) return md === 0 ? t.leaf : 0;
      if (dy >= t.th + 2) return 0;
      var k = t.th + 1 - dy;
      var rad = k <= 1 ? 1 : (k <= 3 ? 2 : (k % 2 === 0 ? 3 : 2));
      if (md > rad || (rad === 3 && man > 4)) return 0;
      return t.leaf;
    }

    if (t.kind === 'birch') {
      if (dy < t.th - 4 || dy > t.th + 2) return 0;
      if (dy === t.th + 2) return md === 0 ? t.leaf : 0;
      if (dy === t.th + 1) return md <= 1 && man <= 1 ? t.leaf : 0;
      var brad = (dy === t.th - 4 || dy === t.th) ? 2 : 3;
      if (md > brad || (brad === 3 && man > 4)) return 0;
      if (ax === brad && az === brad && hs(x * 1.9 + dy, z * 2.7 - dy) < 0.5) return 0;
      return t.leaf;
    }

    if (t.kind === 'juniper' || t.kind === 'blackthorn') {
      if (dy < 2 || dy > t.th + 1) return 0;
      var srad = dy === t.th + 1 ? 1 : 2;
      if (md > srad || (ax === 2 && az === 2)) return 0;
      return t.leaf;
    }

    // Sculpted layered crown for Oak, Yew, Alder, Blossom (radius 3..4, airy edges)
    var bot = t.kind === 'yew' ? 3 : Math.max(4, t.th - 4);
    if (dy < bot || dy > t.th + 2) return 0;
    if (dy === t.th + 2) return (md <= 1 && man <= 1) ? t.leaf : 0;
    if (dy === t.th + 1) return (md <= 2 && man <= 3) ? t.leaf : 0;
    var orad = (dy === bot || dy >= t.th) ? 3 : 3;
    if (t.th >= 11 && dy >= bot + 1 && dy <= t.th - 1) orad = 4;
    if (md > orad) return 0;
    if (orad === 4 && (man > 5 || (md === 4 && hs(x * 1.7 + dy, z * 2.3 - dy) < 0.35))) return 0;
    if (orad === 3 && man > 4) return 0;
    return t.leaf;
  }

  function treeBlockAt(x, y, z, dm) {
    var cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    var leafHit = 0;
    for (var dx = -1; dx <= 1; dx++) {
      for (var dz = -1; dz <= 1; dz++) {
        var t = treeAtCell(cx + dx, cz + dz, dm);
        if (!t) continue;
        if (Math.abs(x - t.tx) > 4 || Math.abs(z - t.tz) > 4) continue;
        var b = evalTree(t, x, y, z);
        if (!b) continue;
        if (b === t.log) return b;
        leafHit = b;
      }
    }
    return leafHit;
  }

  // Invisible-tree fix: gate streamed tree collision on chunk mesh readiness AND prioritise player chunk meshing!
  function isStreamChunkReady(x, z) {
    var W0 = typeof W === 'number' ? W : 864, D0 = typeof D === 'number' ? D : 864;
    if (x >= 0 && x < W0 && z >= 0 && z < D0) return true;
    try {
      var c324 = WIN.__c324;
      if (!c324 || !c324.meshes) return true;
      var k = Math.floor(x / 16) + ',' + Math.floor(z / 16);
      return !!c324.meshes.get(k);
    } catch (_) { return true; }
  }

  
  WIN.__glxTrees422 = {
    ver: '1.2.422',
    cell: CELL,
    minDist: MIN_DIST,
    treeBlockAt: treeBlockAt,
    treeAtCell: treeAtCell,
    evalTree: evalTree,
    clearCache: clearCache,
    isStreamChunkReady: isStreamChunkReady
  };
})(typeof window !== 'undefined' ? window : globalThis);
