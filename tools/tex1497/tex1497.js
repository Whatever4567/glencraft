/* ===================== GLX-TEX1497 (v1.2.196, Grook): last low-res block faces up to the 1024 Glencraft look, the furnace
   front back in the world, and block icons that follow the live textures.
   1) TEX1403 fix: its mapsFor() wrote the polished cobblestone onto EVERY face of any block that only had cobblestone on one
      face, so the furnace showed plain cobble on all sides (front, sides and top) in the world while its icon was right.
      TEX1403 now only touches the faces that use the key (its own code, one extra test, off with this flag).
   2) New 1024 maps (CC0 scans graded into each block's own colours, same layouts; phones and TVs load 512):
      bookshelf, ench_top, ench_side, silver_ore, lazurite_ore, fence, railing, keep_red, keep_orange, keep_green, fern,
      reeds and the cobweb (plants and the cobweb keep their cut-outs). Source: tools/tex-polish-source/make_tex1497.py.
      NOT touched: any Visualz key (TEX1470 / TEX1472 / USERTEX1478), castles, grass, wood blocks.
   3) Icon sync (ICS1497): any block whose face picture changes after the icons were built (these maps, Visualz's packs,
      any later pack) gets its inventory / hotbar icon re-drawn from the picture the world now uses. Dropped blocks already
      use the block's own material, so they follow on their own; flat item cards are rebuilt from the new icon.
   Originals stay in the game. Off: window.__noTex1497 = 1 (or localStorage glen_tex1497 = 'off', or ?notex1497);
   icon sync only: window.__noIconSync1497 = 1. Runtime: __tex1497.set(0 / 1). ===================== */
(function tex1497(WIN) {
  const U = WIN.__tex1497 = {on: 0, err: null, loaded: 0, size: 0, keys: [], swapped: {}, fights: 0, restored: 0, ics: {on: 0, icons: 0, css: 0, checks: 0, dirty: [], last: null}};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && (e.stack || e.message) || e).slice(0, 240); };
  function offNow() {
    try { if (WIN.__noTex1497) return true; } catch (_) {}
    try { if (WIN.localStorage && WIN.localStorage.getItem('glen_tex1497') === 'off') return true; } catch (_) {}
    try { if (/[?&]notex1497\b/.test(WIN.location.search || '')) return true; } catch (_) {}
    return false;
  }
  const ua = (WIN.navigator && WIN.navigator.userAgent) || '';
  const TV = /SMART-TV|SmartTV|SmartTv|AppleTV|BRAVIA|WebOS|webOS|Tizen|\bTV Safari\b|CrKey|AFT[A-Z0-9]|Android TV|AndroidTV|GoogleTV|HbbTV|Roku/i.test(ua);
  const LOW = !!((typeof touchMode !== 'undefined' && touchMode) || TV || /Android|iPhone|iPad|Mobile/i.test(ua));
  const CAP = LOW ? 512 : 1024;
  U.size = CAP; U.low = LOW ? 1 : 0;
  /* key -> extra materials that draw it without a FACES entry (plant cards) */
  const KEYS = ['bookshelf', 'ench_top', 'ench_side', 'silver_ore', 'lazurite_ore', 'fence', 'railing', 'keep_red', 'keep_orange', 'keep_green', 'fern', 'reeds', 'cobweb'];
  /* never ours: Visualz's packs, castle brick, wood, grass, leaves, glass */
  const NEVER = /^(stone_bricks|grass_top|grass_side|glass|house_brick|gravel|packsnow|snow_layer|harl|slate_roof|coal_ore|iron_ore|copper_ore|diamond_ore|red_sandstone|white_stone|tile_roof|asphalt|pavement|moss_block|cobblestone|blackstone|dirt|heather|stone|sand|sandstone|peat|gold_ore)$|^(leaves|log_|planks)/;
  U.keys = KEYS.filter(k => !NEVER.test(k));
  const PLANT_ID = {cobweb: (typeof T !== 'undefined' && T.COBWEB) || 90, fern: (typeof T !== 'undefined' && T.FERN) || 238, reeds: (typeof T !== 'undefined' && T.REEDS) || 239};
  const IMG = {}, MINE = {}, OLDIMG = {};   // key -> loaded img / our canvas / Set of pictures it replaced
  const TOUCHED = new Map();                 // texture -> its picture before us

  function allMats() {
    const out = [];
    const add = m => { if (!m) return; if (Array.isArray(m)) m.forEach(add); else if (m.map) out.push(m); };
    try { if (typeof BLOCK_MATS !== 'undefined') for (const id in BLOCK_MATS) add(BLOCK_MATS[id]); } catch (_) {}
    try { if (typeof PLANT_MATS !== 'undefined') for (const id in PLANT_MATS) add(PLANT_MATS[id]); } catch (_) {}
    try { if (typeof matCache !== 'undefined') for (const k in matCache) add(matCache[k]); } catch (_) {}
    return out;
  }
  /* every texture that draws `key`: by name, by face, by plant id, and by sharing a picture the key had */
  function texsFor(key) {
    const ts = new Set(), old = OLDIMG[key] || (OLDIMG[key] = new Set());
    const keep = t => { if (t && t.image) { ts.add(t); if (t.image !== MINE[key] && !t.image.__tex1497) old.add(t.image); } };
    try { if (typeof texCache !== 'undefined' && texCache[key]) keep(texCache[key]); } catch (_) {}
    try { if (typeof matCache !== 'undefined' && matCache[key] && matCache[key].map) keep(matCache[key].map); } catch (_) {}
    try {
      for (const id in FACES) {
        const f = FACES[id]; if (f !== key && !(Array.isArray(f) && f.indexOf(key) >= 0)) continue;
        const mm = [].concat(BLOCK_MATS[id] || []);
        mm.forEach((m, i) => { if (m && m.map && (f === key || f[i] === key || (mm.length === 1))) keep(m.map); });
      }
    } catch (_) {}
    try { const pid = PLANT_ID[key]; if (pid && typeof PLANT_MATS !== 'undefined' && PLANT_MATS[pid]) [].concat(PLANT_MATS[pid]).forEach(m => m && m.map && keep(m.map)); } catch (_) {}
    try { if (typeof texImg !== 'undefined' && texImg[key] && texImg[key] !== MINE[key] && !texImg[key].__tex1497) old.add(texImg[key]); } catch (_) {}
    if (old.size) allMats().forEach(m => { if (m.map && old.has(m.map.image)) ts.add(m.map); });
    return ts;
  }
  function avg1(c) { try { const s = document.createElement('canvas'); s.width = s.height = 1; const g = s.getContext('2d'); g.drawImage(c, 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return (d[0] << 16) | (d[1] << 8) | d[2]; } catch (_) { return null; } }
  /* the canvas the game's own painters hand out for this key (they re-assert it for a minute or so after load) */
  function current(key) {
    let c = null;
    try { if (typeof texImg !== 'undefined' && texImg[key]) c = texImg[key]; } catch (_) {}
    try { const pid = PLANT_ID[key]; if (!c && pid && typeof PLANT_MATS !== 'undefined' && PLANT_MATS[pid]) { const m = [].concat(PLANT_MATS[pid])[0]; if (m && m.map) c = m.map.image; } } catch (_) {}
    try { if (!c && typeof texCache !== 'undefined' && texCache[key]) c = texCache[key].image; } catch (_) {}
    return c;
  }
  const BAK = new Map();   // canvas -> {w, h, px}
  function draw(c, src, s) { const g = c.getContext('2d'); g.save(); g.globalCompositeOperation = 'copy'; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, s, s); g.restore(); }
  /* written INTO the painter's own canvas (like GLX-TEX1472), so their re-assert loops find "their" picture already in place
     and nothing flips back and forth; a plain image is swapped for a canvas instead */
  function make(key) {
    const src = IMG[key]; if (!src) return null;
    let cur = current(key);
    if (cur && cur.__tex1497 === key) return cur;
    if (cur && cur.getContext && (cur.width | 0) >= 8) {
      if (!BAK.has(cur)) { const b = document.createElement('canvas'); b.width = cur.width; b.height = cur.height; b.getContext('2d').drawImage(cur, 0, 0); BAK.set(cur, {w: cur.width, h: cur.height, px: b}); }
      if (cur.width !== CAP || cur.height !== CAP) { cur.width = CAP; cur.height = CAP; }
      draw(cur, src, CAP); cur.__tex1497 = key; MINE[key] = cur; return cur;
    }
    if (MINE[key] && !MINE[key].__bak) return MINE[key];
    const c = document.createElement('canvas'); c.width = c.height = CAP; draw(c, src, CAP); c.__tex1497 = key; MINE[key] = c; return c;
  }
  function paint(key) {
    const c = make(key); if (!c) return 0;
    let n = 0;
    texsFor(key).forEach(t => { if (t.image !== c) { if (!TOUCHED.has(t)) TOUCHED.set(t, t.image); t.image = c; t.needsUpdate = true; n++; } });
    try { if (typeof texImg !== 'undefined' && texImg[key] !== c) { texImg[key] = c; n++; } } catch (_) {}
    if (n || !U.swapped[key]) { try { const a = avg1(c); if (a != null && typeof AVG !== 'undefined') AVG[key] = a; } catch (_) {} }
    if (n) U.swapped[key] = (U.swapped[key] || 0) + 1;
    return n;
  }
  function restore() {
    BAK.forEach((b, c) => { try { c.width = b.w; c.height = b.h; draw(c, b.px, b.w); c.__tex1497 = 0; } catch (_) {} });
    BAK.clear();
    TOUCHED.forEach((img, t) => { try { t.image = img; t.needsUpdate = true; } catch (_) {} });
    TOUCHED.clear();
    for (const k in OLDIMG) { try { const first = OLDIMG[k].values().next().value; if (first && typeof texImg !== 'undefined' && texImg[k] === MINE[k] && !BAK.has(MINE[k])) texImg[k] = first; } catch (_) {} }
    for (const k in MINE) delete MINE[k];
    try { if (WIN.__TA && __TA.flush) __TA.flush(); } catch (_) {}
    U.on = 0; U.restored++;
  }
  let first = 1;
  function pass() {
    if (offNow()) { if (U.on) restore(); return; }
    if (!U.loaded) return;
    let any = 0;
    for (const k of U.keys) { try { const n = paint(k); if (n) { any = 1; if (!first) U.fights++; if (ICS.on) ICS.dirty.add(k); } } catch (e) { ERR('paint ' + k, e); } }
    if (any) { U.on = 1; try { if (WIN.__TA && __TA.flush) __TA.flush(); } catch (_) {} }
    first = 0;
  }
  U.pass = pass;
  U.set = function (on) {
    try { WIN.__noTex1497 = on ? 0 : 1; if (WIN.localStorage) { if (on) WIN.localStorage.removeItem('glen_tex1497'); else WIN.localStorage.setItem('glen_tex1497', 'off'); } } catch (_) {}
    if (on) pass(); else restore();
    U.keys.forEach(k => ICS.dirty.add(k));
    return U.on;
  };

  /* ---------------- ICS1497: icons follow the live face pictures ---------------- */
  const ICS = {on: 0, dirty: new Set(), fp: {}, order: [], i: 0, t0: 0};
  const cv = n => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
  const small = s => { if (!s || !s.width) return null; let c = s; while (c.width > 256) { const n = cv(c.width / 2), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, n.width, n.width); c = n; } if (c === s) { const n = cv(c.width); n.getContext('2d').drawImage(c, 0, 0); c = n; } return c; };
  function fp(c) { try { if (!c || !c.width) return 'none'; const s = cv(6), g = s.getContext('2d'); g.drawImage(c, 0, 0, 6, 6); const d = g.getImageData(0, 0, 6, 6).data; let h = c.width | 0; for (let i = 0; i < d.length; i++) h = (Math.imul(h, 33) + d[i]) >>> 0; return h.toString(16); } catch (_) { return 'x'; } }
  /* the picture the world draws for this key (block material first, then the cache) */
  function live(key) {
    if (MINE[key] && U.on) return MINE[key];
    try { for (const id in FACES) { const f = FACES[id]; const i = f === key ? 0 : (Array.isArray(f) ? f.indexOf(key) : -1); if (i < 0) continue; const m = [].concat(BLOCK_MATS[id] || [])[i] || [].concat(BLOCK_MATS[id] || [])[0]; if (m && m.map && m.map.image && m.map.image.width) return m.map.image; } } catch (_) {}
    try { const pid = PLANT_ID[key]; if (pid && PLANT_MATS[pid]) { const m = [].concat(PLANT_MATS[pid])[0]; if (m && m.map && m.map.image) return m.map.image; } } catch (_) {}
    try { return texImg[key] || (texCache[key] && texCache[key].image) || null; } catch (_) { return null; }
  }
  const ISO = 256, PJ = (x, y, z) => [ISO * (.5 + (x - z) * .44), ISO * (.04 + (x + z) * .22 + (1 - y) * .5)];
  function face(g, img, O, Ua, Va, u0, u1, v0, v1, dark) { if (!img) return; const w = img.width, sx = u0 * w, sy = v0 * w, sw = Math.max(1, (u1 - u0) * w), sh = Math.max(1, (v1 - v0) * w);
    const path = () => { g.beginPath(); g.moveTo(O[0], O[1]); g.lineTo(Ua[0], Ua[1]); g.lineTo(Ua[0] + Va[0] - O[0], Ua[1] + Va[1] - O[1]); g.lineTo(Va[0], Va[1]); g.closePath(); };
    g.save(); path(); g.clip(); g.setTransform((Ua[0] - O[0]) / sw, (Ua[1] - O[1]) / sw, (Va[0] - O[0]) / sh, (Va[1] - O[1]) / sh, O[0], O[1]); g.drawImage(img, sx, sy, sw, sh, -.6, -.6, sw + 1.2, sh + 1.2); g.setTransform(1, 0, 0, 1, 0, 0);
    if (dark) { g.fillStyle = 'rgba(0,0,0,' + dark + ')'; g.fill(); } g.restore(); path(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(0,0,0,.35)'; g.stroke(); }
  function box(g, F, x0, y0, z0, x1, y1, z1) { const [top, front, right] = F;
    face(g, top, PJ(x0, y1, z0), PJ(x1, y1, z0), PJ(x0, y1, z1), x0, x1, z0, z1, 0);
    face(g, front, PJ(x0, y1, z1), PJ(x1, y1, z1), PJ(x0, y0, z1), x0, x1, 1 - y1, 1 - y0, .2);
    face(g, right, PJ(x1, y1, z1), PJ(x1, y1, z0), PJ(x1, y0, z1), 1 - z1, 1 - z0, 1 - y1, 1 - y0, .38);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.4; g.beginPath(); const a = PJ(x0, y1, z1), b = PJ(x1, y1, z1), c = PJ(x1, y1, z0); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.stroke(); }
  const SH = {cube: [[0, 0, 0, 1, 1, 1]], slab: [[0, 0, 0, 1, .5, 1]], stairs: [[0, 0, 0, 1, .5, 1], [0, .5, 0, 1, 1, .5]], ench: [[0, 0, 0, 1, .75, 1]]};
  function shadow(g) { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(ISO / 2, ISO * .93, ISO * .34, ISO * .06, 0, 0, 7); g.fill(); }
  function isoIcon(F, shape) { const c = cv(ISO), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; shadow(g); for (const b of SH[shape] || SH.cube) box(g, F, ...b); return c; }
  function book(c) { const g = c.getContext('2d'), [bx, by] = PJ(.5, 1.05, .5); g.save(); g.translate(bx, by - 18);
    g.fillStyle = '#5a2a10'; g.beginPath(); g.moveTo(-44, 4); g.lineTo(0, 18); g.lineTo(44, 4); g.lineTo(0, -10); g.closePath(); g.fill();
    g.fillStyle = '#f4ead0'; g.beginPath(); g.moveTo(-40, 0); g.lineTo(0, 12); g.lineTo(0, -14); g.lineTo(-38, -24); g.closePath(); g.fill(); g.beginPath(); g.moveTo(40, 0); g.lineTo(0, 12); g.lineTo(0, -14); g.lineTo(38, -24); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(90,60,30,.6)'; g.lineWidth = 1.4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-32, -14 + i * 6); g.lineTo(-6, -6 + i * 6); g.moveTo(32, -14 + i * 6); g.lineTo(6, -6 + i * 6); g.stroke(); }
    g.fillStyle = 'rgba(160,120,255,.45)'; g.beginPath(); g.arc(0, -10, 26, 0, 7); g.fill(); g.restore(); return c; }
  /* a flat cut-out (fence, railings, cobweb) stands on its shadow like the other item cards */
  function cardIcon(img) { const c = cv(ISO), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; shadow(g); g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 8; g.shadowOffsetY = 4; g.drawImage(img, ISO * .08, ISO * .02, ISO * .84, ISO * .84); g.restore(); return c; }
  const nm = id => String((typeof NAMES !== 'undefined' && NAMES[id]) || '').toLowerCase();
  const CARD = /fence\b|railing|cobweb|\bweb\b/;
  const SKIPN = /door|gate|pane|torch|lamp|lantern|carpet|bed\b|cauldron|\btv\b|hive|ladder|lever|painting|water|lava|portal|wheat|potato|neep|farmland|flower|thistle|sapling|bluebell|daffodil|dandelion|chest|^grass$|glass|crystal|spire|fire|sign/;
  function kindOf(id) {
    const n = nm(id); if (!n) return null;
    if (id === 251 || /enchant/.test(n)) return 'ench';
    if (/gate/.test(n)) return null;
    if (CARD.test(n)) return 'card';
    if (SKIPN.test(n)) return null;
    try { if (typeof isPlant === 'function' && isPlant(id)) return null; } catch (_) {}
    if (/slab/.test(n)) return 'slab';
    try { if (/stairs/.test(n) || (typeof IS_STAIR !== 'undefined' && IS_STAIR[id] && id !== 145)) return 'stairs'; } catch (_) {}
    return 'cube';
  }
  function facesKeys(id) { let f = FACES[id]; if (!f) return null; if (!Array.isArray(f)) f = [f, f, f, f, f, f]; return f; }
  function stairBase(id) { try { if (typeof STAIRS !== 'undefined' && STAIRS[id] && STAIRS[id][0] && FACES[STAIRS[id][0]]) return STAIRS[id][0]; } catch (_) {} return id; }
  function setIcon(id, url) {
    try { const K = WIN.__c187 && __c187.kit && __c187.kit(); if (K && K.setIc) { K.setIc(id, url); return; } } catch (_) {}
    try { if (WIN.__c122 && __c122.setIcon) __c122.setIcon(id, url); } catch (_) {}
    ICONS[id] = url; try { delete ICON_KEY[id]; delete spriteMats[id]; } catch (_) {}
  }
  function cssFor(key, c) { try { const s = cv(96); s.getContext('2d').drawImage(c, 0, 0, 96, 96);
    let el = document.getElementById('ics1497css'); if (!el) { el = document.createElement('style'); el.id = 'ics1497css'; document.head.appendChild(el); }
    const rule = '.ic-' + key + ',.rec .ic.ic-' + key + '{background-image:url(' + s.toDataURL() + ') !important}';
    el.textContent = el.textContent.split('\n').filter(l => l && l.indexOf('.ic-' + key + ',') !== 0).concat(rule).join('\n'); U.ics.css++; } catch (e) { ERR('css', e); } }
  function redraw(key) {
    const img = live(key); if (!img || !img.width) return 0;
    let n = 0;
    cssFor(key, img);
    for (const k in FACES) {
      const id = +k, f = facesKeys(id); if (!f || f.indexOf(key) < 0) continue;
      try { if (!(id in ICONS) && !ICON_KEY[id]) continue; } catch (_) {}
      const kind = kindOf(id); if (!kind) continue;
      let c = null;
      if (kind === 'card') c = cardIcon(small(live(f[4]) || img));
      else {
        const b = facesKeys(stairBase(id)) || f, F = [small(live(b[2])), small(live(b[4])), small(live(b[0]))];
        if (!F[0] || !F[1] || !F[2]) continue;
        c = isoIcon(F, kind); if (kind === 'ench') book(c);
      }
      setIcon(id, c.toDataURL()); n++; U.ics.icons++;
    }
    /* plants and the cobweb have no FACES entry */
    for (const pk in PLANT_ID) { if (pk !== key) continue; const id = PLANT_ID[pk];
      if (pk === 'cobweb') { setIcon(id, cardIcon(small(img)).toDataURL()); n++; U.ics.icons++; }
      else { try { if (ICON_KEY[id] === pk) { /* the css rule above is the icon */ } else { const c = cv(ISO); c.getContext('2d').drawImage(small(img), 0, 0, ISO, ISO); setIcon(id, c.toDataURL()); n++; U.ics.icons++; } } catch (_) {} } }
    return n;
  }
  function icsTick() {
    if (!ICS.on) return;
    try {
      if (!ICS.order.length) { const s = new Set(); for (const id in FACES) { const f = facesKeys(+id); if (f) f.forEach(k => s.add(k)); } KEYS.forEach(k => s.add(k)); ICS.order = [...s]; }
      const late = performance.now() - ICS.t0 > 600000, per = late ? 1 : 6;
      for (let j = 0; j < per; j++) {
        const k = ICS.order[ICS.i++ % ICS.order.length]; U.ics.checks++;
        const v = fp(live(k)); if (ICS.fp[k] === undefined) ICS.fp[k] = v; else if (ICS.fp[k] !== v) { ICS.fp[k] = v; ICS.dirty.add(k); }
      }
      if (ICS.dirty.size) {
        const ks = [...ICS.dirty]; ICS.dirty.clear(); let n = 0;
        for (const k of ks) { try { ICS.fp[k] = fp(live(k)); n += redraw(k); } catch (e) { ERR('redraw ' + k, e); } }
        U.ics.dirty = ks.slice(0, 40); U.ics.last = Date.now();
        if (n) try { renderHotbar(); } catch (_) {}
      }
    } catch (e) { ERR('ics', e); }
  }
  function icsStart() {
    if (ICS.on || WIN.__noIconSync1497 || offNow()) return;
    ICS.on = 1; U.ics.on = 1; ICS.t0 = performance.now();
    /* baseline every key now; ours are redrawn straight away so the icon always matches what the world draws */
    try { const s = new Set(); for (const id in FACES) { const f = facesKeys(+id); if (f) f.forEach(k => s.add(k)); } KEYS.forEach(k => s.add(k)); ICS.order = [...s]; ICS.order.forEach(k => { ICS.fp[k] = fp(live(k)); }); } catch (e) { ERR('base', e); }
    if (U.on) U.keys.forEach(k => ICS.dirty.add(k));
    ICS.dirty.add('furnace_front'); ICS.dirty.add('furnace_side');   // the furnace now draws its own faces in the world
    setInterval(() => { if (!document.hidden) icsTick(); }, late() ? 5000 : 2000);
  }
  const late = () => false;

  function load() {
    const v = (typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : '1497');
    let left = U.keys.length;
    U.keys.forEach(function (k) {
      const im = new Image(); im.decoding = 'async';
      im.onload = function () { IMG[k] = im; if (--left === 0) { U.loaded = 1; pass(); } };
      im.onerror = function () { ERR('load', k); if (--left === 0) { U.loaded = 1; pass(); } };
      im.src = 'assets/tex/' + k + '-1497.webp?v=' + v;
    });
  }
  function boot() {
    let n = 0;
    const iv = setInterval(function () {
      try {
        const ready = typeof texDone !== 'undefined' && typeof texTotal !== 'undefined' && texDone >= texTotal && typeof texCache !== 'undefined';
        if (ready || ++n > 240) { clearInterval(iv); if (!offNow()) load(); }
      } catch (e) { ERR('boot', e); clearInterval(iv); }
    }, 250);
    setInterval(function () { try { pass(); } catch (e) { ERR('pass', e); } }, 1000);
    /* icon sync starts once the icon painters (GLX-C122 / C187) have finished their first round */
    let m = 0; const iw = setInterval(function () { try { const c = WIN.__c122, d = WIN.__c187; if ((c && (c.ready || (c.log && c.log.some(l => /^iso /.test(l))))) || (d && d.iso > 0 && ++m > 8) || ++m > 90) { clearInterval(iw); setTimeout(icsStart, 4000); } } catch (e) { ERR('icsboot', e); clearInterval(iw); } }, 1000);
  }
  if (offNow()) { U.off = 1; return; }
  try { boot(); } catch (e) { ERR('boot', e); }
})(typeof window !== 'undefined' ? window : this);
