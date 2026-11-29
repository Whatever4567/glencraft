/* ===================== GLX-SKCASTLE (Sculpter): the clan castle (skeleton and black to follow) rebuilt block by block
   from the reference art in qa/t1432-refs (cfbc0ee4 clan, f0620aeb skeleton, 107cdd76 black), replacing the
   GB6 designs on NEW or Reset worlds only (world flag skc, saved with the world). Existing worlds keep the
   castles they already have. Off: window.__noClansman = 1 (or ?noClansman=1; __noSkCastle also works).
   Designs use the GB6 / C151 builder kit: local coords, gate toward local +z, y = 0 is the castle floor. ===================== */
(function skCastles(WIN) {
  const U = WIN.__skc = {err: null, on: 0, ran: {}, version: 'skc-1', hooks: 0};
  const ERR = (w, e) => { if (!U.err) U.err = w + ' ' + String(e && (e.stack || e.message) || e).slice(0, 300); };
  try { if (/[?&]noSkCastle=1/.test(location.search)) WIN.__noSkCastle = 1; if (/[?&]noClansman=1/.test(location.search)) WIN.__noClansman = 1; } catch (_) {}
  const h3 = (x, y, z) => { let k = Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663) ^ Math.imul(z | 0, 83492791) ^ 0x5c1; k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  const id = (k, d) => (typeof T !== 'undefined' && T[k] !== undefined) ? T[k] : d;

  /* ---------- shared helpers ---------- */
  function kit(K) {
    const B = K.B, G = K.G;
    const hh = (x, y, z, s) => h3(K.cx + x * 5 + (s || 0) * 131, y + (s || 0) * 17, K.cz + z * 11);
    const box = (x0, y0, z0, x1, y1, z1, b) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) B(x, y, z, typeof b === 'function' ? b(x, y, z) : b); };
    const disc = (tx, tz, R, y, b) => { const r2 = R * R; for (let a = -Math.ceil(R); a <= Math.ceil(R); a++) for (let q = -Math.ceil(R); q <= Math.ceil(R); q++) if (a * a + q * q <= r2) B(tx + a, y, tz + q, typeof b === 'function' ? b(tx + a, y, tz + q) : b); };
    const ring = (tx, tz, R, r, y, b) => { const R2 = R * R, r2 = r * r; for (let a = -Math.ceil(R); a <= Math.ceil(R); a++) for (let q = -Math.ceil(R); q <= Math.ceil(R); q++) { const d = a * a + q * q; if (d <= R2 && d > r2) B(tx + a, y, tz + q, typeof b === 'function' ? b(tx + a, y, tz + q) : b); } };
    // hollow round tower, wall ~1.3 thick, floors every 6
    const rtower = (tx, tz, R, y0, y1, wall, floor) => { const r2 = R * R, i2 = (R - 1.3) * (R - 1.3);
      for (let a = -Math.ceil(R); a <= Math.ceil(R); a++) for (let q = -Math.ceil(R); q <= Math.ceil(R); q++) { const d2 = a * a + q * q; if (d2 > r2) continue;
        for (let y = y0; y <= y1; y++) B(tx + a, y, tz + q, d2 > i2 ? wall(tx + a, y, tz + q) : ((y - y0) % 6 === 0 && floor ? floor : 0)); } };
    // hollow square block
    const sbox = (x0, z0, x1, z1, y0, y1, wall, floor) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const e = x === x0 || x === x1 || z === z0 || z === z1;
      for (let y = y0; y <= y1; y++) B(x, y, z, e ? wall(x, y, z) : ((y - y0) % 6 === 0 && floor ? floor : 0)); } };
    // crenellation on the outline of a rectangle
    const crenR = (x0, z0, x1, z1, y, b, keep) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { if (!(x === x0 || x === x1 || z === z0 || z === z1)) continue; if (((x + z) & 1) === 0 && (!keep || keep(x, y, z))) B(x, y, z, b(x, y, z)); } };
    const crenC = (tx, tz, R, y, b, keep) => { const R2 = R * R, r2 = (R - 1.1) * (R - 1.1); for (let a = -Math.ceil(R); a <= Math.ceil(R); a++) for (let q = -Math.ceil(R); q <= Math.ceil(R); q++) { const d = a * a + q * q; if (d > R2 || d <= r2) continue; if (((a + q) & 1) === 0 && (!keep || keep(tx + a, y, tz + q))) B(tx + a, y, tz + q, b(tx + a, y, tz + q)); } };
    const cone = (tx, tz, R, y0, n, b) => { for (let L = 0; L < n; L++) { const rr = R - L * (R - 0.45) / Math.max(1, n - 1); disc(tx, tz, Math.max(0.5, rr), y0 + L, b); } return y0 + n; };
    return {B, G, hh, box, disc, ring, rtower, sbox, crenR, crenC, cone};
  }
  function pineTall(K, x, z, y0, n) { const L = id('PINELOG', 135), F = id('PINELEAVES', 146);
    for (let y = 0; y < n; y++) K.B(x, y0 + y, z, L);
    for (let y = Math.round(n * 0.3); y <= n + 1; y++) { const t = (n + 1 - y) / (n * 0.75); let r = Math.max(0, Math.round(t * 3.2)); if ((y & 1) && r > 1) r--;
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (!a && !b && y < n) continue; if (a * a + b * b > r * r + 0.6) continue; if (K.G(x + a, y0 + y, z + b) === 0) K.B(x + a, y0 + y, z + b, F); } }
    K.B(x, y0 + n + 1, z, F); K.B(x, y0 + n + 2, z, F); }
  function deadTreeBig(K, x, z, y0, n, wood, s) {
    let cx = x, cz = z; for (let y = 0; y < n; y++) { K.B(cx, y0 + y, cz, wood); if (y === 3 || y === 6) { const v = h3(x, y + s, z); cx += v < 0.25 ? 1 : v < 0.5 ? -1 : 0; cz += v > 0.75 ? 1 : v > 0.5 ? -1 : 0; K.B(cx, y0 + y, cz, wood); } }
    const top = y0 + n - 1;
    const arms = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]];
    for (let i = 0; i < arms.length; i++) { const [a, b] = arms[i]; const st = Math.round(n * (0.45 + 0.1 * (i % 3))), L = 2 + ((h3(x + i, s, z) * 3) | 0);
      for (let k = 1; k <= L; k++) K.B(cx + a * k, y0 + st + Math.round(k * 0.8), cz + b * k, wood);
      const ex = cx + a * L, ey = y0 + st + Math.round(L * 0.8), ez = cz + b * L; K.B(ex, ey + 1, ez, wood); if (h3(i, x, z) < 0.5) K.B(ex + a, ey + 2, ez + b, wood); }
    K.B(cx, top + 1, cz, wood); K.B(cx + 1, top + 2, cz, wood); K.B(cx - 1, top + 2, cz + 1, wood);
  }

  /* ======================= CLAN (cfbc0ee4) ======================= */
  function designClan(K) { U.ran.clan = (U.ran.clan || 0) + 1;
    const k = kit(K), {B, G, hh, box, disc, rtower, sbox, crenR, crenC, cone} = k;
    const ST = id('STONEBRICK', 28), CB = id('COBBLE', 12), SN = id('STONE', 3), MB = id('MOSSYBRICK', 29), GV = id('GRAVEL', 202), WS = id('WSTONE', 156);
    const SL = id('SLATE', 152), DS = id('DEEPSLATE', 133), BAR = id('RAILING', 163), PL = id('ROTPLANKS', 141) , PLK = id('PLANKS', 10);
    const room = (typeof H === 'number' ? H - 3 : 125) - K.gy;
    const s = Math.max(0.6, Math.min(1, room / 47)), Y = v => Math.round(v * s);
    // rough rubble stone: cobble + stone brick + stone, a little moss
    const DBK = id('DSBRICK', 228), DCB = id('DSCOBBLE', 249), BK = id('BLACKSTONE', 248), EC = id('ECHOSLATE', 128);
    const st = (x, y, z) => { const v = hh(x, y, z); return v < 0.4 ? DCB : v < 0.65 ? EC : v < 0.8 ? DBK : v < 0.92 ? DS : v < 0.95 ? BK : v < 0.98 ? CB : MB; };   // dark grey cobble like Frankie's refs, not beige
    const roof = (x, y, z) => { const v = hh(x, y, z, 3); return v < 0.55 ? SL : v < 0.85 ? EC : BK; };
    const P = 3;                        // stone plinth the castle sits on
    // plinth / rocky terraces: irregular edge, stepped down to the ground
    for (let x = -20; x <= 20; x++) for (let z = -17; z <= 19; z++) {
      const ex = Math.max(Math.abs(x) - 18, z - 14, -z - 15), n = hh(x, 0, z, 7);
      let top = ex <= 0 ? P - 1 : ex <= 2 ? P - 2 - (n < 0.4 ? 1 : 0) : ex <= 4 && n < 0.5 ? 0 : -9;
      for (let y = 0; y <= top; y++) B(x, y, z, n < 0.15 ? MB : (y === top && n < 0.55 ? CB : st(x, y, z)));
    }
    // front stair from the path up to the gate
    for (let z = 14; z <= 19; z++) { const t = P - 1 - Math.max(0, Math.floor((z - 14) / 2)); for (let x = -3; x <= 3; x++) { for (let y = 0; y <= t; y++) B(x, y, z, CB); for (let y = t + 1; y <= P + 1; y++) B(x, y, z, 0); } }
    const b0 = P;                       // castle base level
    // ---- curtain wall: x -17..17, z -14..10, 2 thick, corbelled parapet with merlons ----
    const CW = Y(11);
    for (let x = -17; x <= 17; x++) for (let z = -14; z <= 10; z++) { const d = Math.min(17 - Math.abs(x), z + 14, 10 - z); if (d > 1) continue;
      for (let y = b0; y <= b0 + CW; y++) B(x, y, z, st(x, y, z)); }
    // corbel band (one out) + merlons on the outer line
    for (let x = -18; x <= 18; x++) for (let z = -15; z <= 11; z++) { const out = Math.abs(x) === 18 || z === -15 || z === 11; if (!out) continue;
      B(x, b0 + CW, z, st(x, b0 + CW, z)); B(x, b0 + CW + 1, z, st(x, b0 + CW + 1, z)); if (((x + z) & 1) === 0) B(x, b0 + CW + 2, z, st(x, b0 + CW + 2, z)); }
    // arrow slits along the curtain
    for (let x = -15; x <= 15; x += 5) for (const z of [10, 11]) { B(x, b0 + 5, z, 0); B(x, b0 + 6, z, 0); }
    // ---- end towers on the curtain: right round tower (no roof, crenellated), left one too ----
    for (const [tx, tz, R, h] of [[17, 9, 3.6, Y(16)], [-17, 9, 3.2, Y(14)], [17, -13, 3, Y(14)], [-17, -13, 3, Y(14)]]) {
      rtower(tx, tz, R, b0, b0 + h, st, PLK);
      k.ring(tx, tz, R + 0.9, R - 0.3, b0 + h, st); crenC(tx, tz, R + 0.9, b0 + h + 1, st);
      for (const [a, q] of [[R | 0, 0], [0, R | 0], [-(R | 0), 0], [0, -(R | 0)]]) { B(tx + a, b0 + 6, tz + q, 0); B(tx + a, b0 + 7, tz + q, 0); }
    }
    // ---- the keep (tower house) behind the gate: x -9..9, z -11..1 ----
    const KH = Y(29), KX = 9, KZ0 = -11, KZ1 = 1;
    sbox(-KX, KZ0, KX, KZ1, b0, b0 + KH, st, PLK);
    // corbelled crenellated band two thirds up
    const BY = b0 + Y(19);
    for (let x = -KX - 1; x <= KX + 1; x++) for (let z = KZ0 - 1; z <= KZ1 + 1; z++) { const e = x === -KX - 1 || x === KX + 1 || z === KZ0 - 1 || z === KZ1 + 1; if (!e) continue;
      B(x, BY, z, st(x, BY, z)); if (((x + z) & 1) === 0) B(x, BY + 1, z, st(x, BY + 1, z)); }
    // windows: small dark openings in rows
    for (let y = b0 + 4; y <= b0 + KH - 3; y += 4) for (let x = -KX + 2; x <= KX - 2; x += 3) { if (Math.abs(y - BY) < 2) continue; B(x, y, KZ1, 0); B(x, y + 1, KZ1, 0); }
    for (let y = b0 + 4; y <= b0 + KH - 3; y += 4) for (let z = KZ0 + 2; z <= KZ1 - 2; z += 4) for (const x of [-KX, KX]) { if (Math.abs(y - BY) < 2) continue; B(x, y, z, 0); B(x, y + 1, z, 0); }
    // steep slate roof along x with crow-stepped gables at the x ends
    const RY = b0 + KH + 1, half = (KZ1 - KZ0) >> 1, zc = (KZ0 + KZ1) >> 1;
    for (let L = 0; L <= half + 1; L++) { const y = RY + Math.round(L * 1.4), y2 = RY + Math.round((L + 1) * 1.4) - 1;
      for (let x = -KX + 1; x <= KX - 1; x++) for (const z of [KZ0 + L, KZ1 - L]) for (let yy = y; yy <= Math.max(y, y2); yy++) if (Math.abs(z - zc) <= half + 1) B(x, yy, z, roof(x, yy, z));
      // crow-stepped gable walls
      for (const x of [-KX, KX]) for (let z = KZ0 + L; z <= KZ1 - L; z++) for (let yy = y; yy <= Math.max(y, y2) + 1; yy++) B(x, yy, z, st(x, yy, z)); }
    const ridge = RY + Math.round((half + 1) * 1.4);
    for (const x of [-KX, KX]) { B(x, ridge + 1, zc, st(x, ridge + 1, zc)); B(x, ridge + 2, zc, st(x, ridge + 2, zc)); }
    // central front crow-stepped gable rising from the keep face
    for (let L = 0; L <= 5; L++) for (let x = -5 + L; x <= 5 - L; x++) for (let yy = 0; yy <= 1; yy++) { const y = RY - 2 + L * 2 + yy; B(x, y, KZ1, st(x, y, KZ1)); for (let z = KZ1 - 1; z >= zc; z--) if (Math.abs(x) === 5 - L) B(x, y, z, roof(x, y, z)); }
    B(0, RY + 10, KZ1, st(0, RY + 10, KZ1)); B(0, RY + 11, KZ1, st(0, RY + 11, KZ1));
    // ---- round towers on the keep corners with tall slate cones and a finial ----
    const spire = (tx, tz, R, y0, y1, n) => { rtower(tx, tz, R, y0, y1, st, PLK);
      k.ring(tx, tz, R + 0.9, R - 0.3, y1 - 1, st); k.ring(tx, tz, R + 0.9, R - 0.3, y1, st);       // corbel ring
      for (let y = y0 + 5; y <= y1 - 3; y += 5) for (const [a, q] of [[0, Math.round(R)], [Math.round(R), 0], [-Math.round(R), 0]]) B(tx + a, y, tz + q, 0);
      const top = cone(tx, tz, R + 0.9, y1 + 1, n, roof); B(tx, top, tz, BAR); B(tx, top + 1, tz, BAR); B(tx, top + 2, tz, BAR); return top; };
    spire(-KX, KZ1, 3.6, b0, b0 + Y(28), Y(14));
    spire(KX, KZ1, 4.0, b0, b0 + Y(27), Y(15));
    spire(-KX, KZ0, 3.0, b0, b0 + Y(26), Y(11));
    spire(KX, KZ0, 3.0, b0, b0 + Y(26), Y(11));
    // corbelled bartizans on the front face
    for (const tx of [-4, 4]) { const y0 = BY + 2, y1 = b0 + KH + Y(3); rtower(tx, KZ1 + 1, 2.1, y0, y1, st, 0); disc(tx, KZ1 + 1, 1.2, y0 - 1, st); const top = cone(tx, KZ1 + 1, 2.6, y1 + 1, Y(9), roof); B(tx, top, KZ1 + 1, BAR); }
    // ---- gatehouse: x -6..6, z 6..13, corbelled parapet, big round arch, portcullis, tartan banners ----
    const GH = Y(16), GX = 6, GZ0 = 4, GZ1 = 13;
    sbox(-GX, GZ0, GX, GZ1, b0, b0 + GH, st, PLK);
    for (let x = -GX - 1; x <= GX + 1; x++) for (let z = GZ0; z <= GZ1 + 1; z++) { const e = Math.abs(x) === GX + 1 || z === GZ1 + 1; if (!e) continue;
      B(x, b0 + GH, z, st(x, b0 + GH, z)); B(x, b0 + GH + 1, z, st(x, b0 + GH + 1, z)); if (((x + z) & 1) === 0) B(x, b0 + GH + 2, z, st(x, b0 + GH + 2, z)); }
    // machicolation holes under the parapet
    for (let x = -GX; x <= GX; x += 2) B(x, b0 + GH - 1, GZ1 + 1, 0);
    // square corner turret on the gatehouse front left, a bit higher
    box(-GX - 1, b0 + GH, GZ1 - 2, -GX + 2, b0 + GH + 3, GZ1 + 1, st); crenR(-GX - 1, GZ1 - 2, -GX + 2, GZ1 + 1, b0 + GH + 4, st);
    // the arch: 5 wide, 8 high, round top, passage through to the bailey
    const arch = (x, y) => { const ax = Math.abs(x); return ax <= 1 ? y <= 8 : ax === 2 ? y <= 7 : ax === 3 ? y <= 5 : false; };
    for (let x = -3; x <= 3; x++) for (let y = 0; y <= 8; y++) if (arch(x, y)) for (let z = GZ0 - 1; z <= GZ1 + 1; z++) B(x, b0 + y, z, 0);
    // voussoir ring round the arch
    for (let x = -4; x <= 4; x++) for (let y = 0; y <= 9; y++) if (!arch(x, y) && (arch(x - 1, y) || arch(x + 1, y) || arch(x, y - 1))) B(x, b0 + y, GZ1, ST);
    // portcullis half raised (upper half bars) and dark oak doors set back inside
    for (let x = -3; x <= 3; x++) for (let y = 1; y <= 8; y++) if (arch(x, y)) B(x, b0 + y, GZ1, ((x + 3) % 2 === 0 || y % 3 === 0) ? PL : 0);   // wooden portcullis lattice
    for (let x = -3; x <= 3; x++) for (let y = 0; y <= 8; y++) if (arch(x, y)) B(x, b0 + y, GZ1 - 2, PLK);
    // tall tartan banners either side of the gate and one on the right curtain
    const TP = id('TAPESTRY', 222);
    // block tartan: red sett with dark green and black crossing lines, a gold heading bar, ragged foot
    const RB = id('HELLBRICK', 235), RC = id('RTILE', 221), LF = id('LEAVES', 9), BKK = id('DARKSTONE', 248), GD = id('WOOLYELLOW', 72);
    const banner = (x0, ytop, z, L) => { for (let x = x0; x <= x0 + 1; x++) for (let y = ytop - L + 1; y <= ytop; y++) { const r = ytop - y;
      if (r === L - 1 && x === x0 + 1) continue;
      B(x, y, z, r === 0 ? GD : (r % 4 === 2) ? (x === x0 ? BKK : LF) : (r % 4 === 0 && x === x0 + 1) ? LF : ((r + x) & 1 ? RB : RC)); } };
    banner(-6, b0 + Y(12), GZ1 + 1, Y(9)); banner(5, b0 + Y(12), GZ1 + 1, Y(9));
    banner(11, b0 + Y(9), 11, Y(7)); banner(-13, b0 + Y(9), 11, Y(7));
    // lanterns either side of the gate
    try { K.lamp(-4, b0 + 1, GZ1 + 2, -1, {}); K.lamp(4, b0 + 1, GZ1 + 2, -1, {}); } catch (_) {}
    // courtyard: gravel + cobble
    for (let x = -15; x <= 15; x++) for (let z = 2; z <= 8; z++) if (G(x, b0, z) === 0) B(x, b0 - 1, z, hh(x, 1, z) < 0.5 ? GV : CB);
    try { K.chest(-6, b0 + 1, -9, 2, [[IT.IRONINGOT, 6], [IT.BREAD, 6], [IT.DIAMOND, 3]]); } catch (_) {}
    try { K.door(0, b0 + 1, KZ1, 2); } catch (_) { B(0, b0 + 1, KZ1, 0); B(0, b0 + 2, KZ1, 0); }
    // ---- grounds: heather on the terraces and banks, Scots pines behind and to the right, the wee loch on the far side ----
    const HE = id('HEATHER', 4), GRS = id('GRASS', 1), FRN = id('FERN', 4), TG = id('TALLGRASS', 4);
    for (let x = -21; x <= 21; x++) for (let z = -21; z <= 21; z++) { const d = Math.hypot(x, z); if (d > 21.5) continue;
      if (Math.abs(x) <= 3 && z > 12) continue;
      let ty = -99; for (let y = P + 1; y >= -1; y--) { const b = G(x, y, z); if (b && b !== HE) { ty = y; break; } }
      if (ty < -1 || G(x, ty + 1, z)) continue;
      const v = hh(x, 9, z, 2); if (ty > P - 1) continue;
      if (hh(x, 4, z, 5) < 0.45 && G(x, ty, z) !== HE) B(x, ty, z, GRS);          // grass over part of the rock terraces
      if (v < 0.2) B(x, ty + 1, z, HE); else if (v < 0.3) B(x, ty + 1, z, FRN); else if (v < 0.42) B(x, ty + 1, z, TG); }
    // cobble path from the stair out across the hillside, and a wee lochan to the front right
    for (let z = 20; z <= 34; z++) { const w = z < 26 ? 2 : 1, sx = Math.round(Math.sin(z * 0.35) * 1.5); for (let x = -w + sx; x <= w + sx; x++) { let ty = -1; for (let y = P + 1; y >= -3; y--) if (G(x, y, z)) { ty = y; break; } if (ty < -2) continue; B(x, ty, z, hh(x, 2, z, 8) < 0.6 ? CB : GV); B(x, ty + 1, z, 0); } }
    const WA = id('WATER', 8); for (let a = -6; a <= 6; a++) for (let q = -4; q <= 4; q++) { if (a * a / 36 + q * q / 16 > 1) continue; const x = 27 + a, z = 22 + q; for (let y = -2; y <= 3; y++) B(x, y, z, y <= -1 ? WA : 0); B(x, -3, z, GV); }
    const wz = (x, z) => { try { return K.wp(x, 0, z)[2] - K.cz; } catch (_) { return z; } };
    const pines = [[-19, -4], [-20, 5], [19, -2], [20, -9], [12, -19], [-11, -19], [3, -20], [-6, -20], [20, 14], [-20, 14], [-24, -12], [-25, 0], [-23, 10], [24, -14], [25, 2], [23, 9], [-16, -23], [16, -23], [-2, -25], [8, -24], [-26, 18], [26, 18]];
    for (let i = 0; i < pines.length; i++) { const [x, z] = pines[i]; let ty = -1; for (let y = P + 2; y >= -2; y--) if (G(x, y, z)) { ty = y; break; } if (G(x, ty + 1, z)) continue; pineTall(K, x, z, ty + 1, Y(15) + ((hh(x, 1, z) * 7) | 0)); }
    return {top: ridge + 2};
  }

  /* ======================= SKELETON + BLACK (f0620aeb / 107cdd76: same ruin, two palettes) ======================= */
  function ruinSK(K, P) {
    const k = kit(K), {B, G, hh, box, disc, sbox, crenR} = k;
    const room = (typeof H === 'number' ? H - 3 : 125) - K.gy;
    const s = Math.max(0.55, Math.min(1, (P.H0 != null ? Math.min(room, P.H0) : room) / (P.crag + 36))), Y = v => Math.round(v * s);
    const C = P.crag;                         // crag height under the castle (0 when the site mound already does it)
    const W = P.wall, AIR = 0;
    // ---- the crag: a steep jagged rock cone, plateau r ~14 for the castle ----
    if (C > 0) for (let x = -21; x <= 21; x++) for (let z = -21; z <= 21; z++) {
      const th = Math.atan2(z, x), r = Math.hypot(x, z) * (1 + 0.08 * Math.sin(5 * th + 1.1) + 0.05 * Math.sin(11 * th));
      let t; if (r <= 14.5) t = C - 1; else { const u = (r - 14.5) / 7; if (u >= 1) continue; t = Math.round((C - 1) * Math.pow(1 - u, 0.85) + (hh(x, 0, z, 4) - 0.5) * 3); }
      for (let y = 0; y <= t; y++) B(x, y, z, P.rock(x, y, z));
    }
    // ramp/stair up the front left to the gate
    const GXc = -9;
    if (C > 0) for (let i = 0; i <= C + 1; i++) { const z = 11 + C + 1 - i; for (let x = GXc - 1; x <= GXc + 1; x++) { for (let y = 0; y < i; y++) B(x, y, z, P.rock(x, y, z)); B(x, i, z, P.step(x, i, z)); for (let y = i + 1; y <= i + 4; y++) if (z > 11) B(x, y, z, AIR); } }
    const b0 = C;
    const dec = (x, y, z, f) => hh(x, y, z, 9) < f;
    // ---- curtain wall: x -13..13, z -11..10, 2 thick, broken merlons ----
    const CW = Y(10);
    for (let x = -13; x <= 13; x++) for (let z = -11; z <= 10; z++) { const d = Math.min(13 - Math.abs(x), z + 11, 10 - z); if (d > 1) continue;
      const top = b0 + CW - (hh(x, 0, z, 5) < 0.18 ? 1 + ((hh(x, 1, z, 5) * 3) | 0) : 0);
      for (let y = b0; y <= top; y++) B(x, y, z, W(x, y, z));
      if (d === 0 && ((x + z) & 1) === 0 && top === b0 + CW && !dec(x, top + 1, z, 0.25)) B(x, top + 1, z, W(x, top + 1, z)); }
    // big round gate arch on the front left, dark passage
    for (let x = GXc - 2; x <= GXc + 2; x++) for (let y = 0; y <= 6; y++) { const ax = Math.abs(x - GXc); if (ax === 2 && y > 4 || ax === 1 && y > 5) continue; for (const z of [9, 10]) B(x, b0 + y, z, AIR); }
    // ---- front buildings behind the wall (bulk), z 3..8 ----
    for (const [x0, x1, h] of [[-12, -5, 13], [-4, 3, 15], [4, 12, 12]]) { sbox(x0, 3, x1, 8, b0, b0 + Y(h), W, 0);
      for (let x = x0; x <= x1; x++) { if (!dec(x, 0, 8, 0.45)) B(x, b0 + Y(h) + 1, 8, W(x, b0 + Y(h) + 1, 8)); }
      for (let x = x0 + 2; x < x1; x += 3) { B(x, b0 + Y(h) - 3, 8, AIR); B(x, b0 + Y(h) - 4, 8, AIR); } }
    // ---- left tower: 7x7 at (-11, 1), jagged broken top, arched window ----
    const tower = (tx, tz, r, h, gable) => { const y1 = b0 + Y(h); sbox(tx - r, tz - r, tx + r, tz + r, b0, y1, W, P.floor);
      if (!gable) { for (let x = tx - r - 1; x <= tx + r + 1; x++) for (let z = tz - r - 1; z <= tz + r + 1; z++) { const e = Math.abs(x - tx) === r + 1 || Math.abs(z - tz) === r + 1; if (!e) continue; if (dec(x, y1, z, 0.3)) continue; B(x, y1 - 1, z, W(x, y1 - 1, z)); B(x, y1, z, W(x, y1, z)); if (((x + z) & 1) === 0) { const n = 1 + ((hh(x, y1, z, 2) * 3) | 0); for (let y = 1; y <= n; y++) B(x, y1 + y, z, W(x, y1 + y, z)); } } }
      else { // pitched gable roof along z, broken
        for (let L = 0; L <= r + 1; L++) for (let z = tz - r - 1; z <= tz + r + 1; z++) for (const x of [tx - r - 1 + L, tx + r + 1 - L]) { const y = y1 + 1 + L; if (dec(x, y, z, 0.12 + L * 0.05)) continue; B(x, y, z, W(x, y, z)); }
        for (let y = y1 + r + 3; y <= y1 + r + 5; y++) if (!dec(tx, y, tz, 0.3)) B(tx, y, tz - r, W(tx, y, tz - r));
        for (let L = 0; L <= r; L++) for (let x = tx - r + L; x <= tx + r - L; x++) for (const z of [tz - r - 1, tz + r + 1]) B(x, y1 + 1 + L, z, W(x, y1 + 1 + L, z)); }
      // arched windows high up on the front and sides
      for (const wy of [y1 - 6, y1 - 12]) { if (wy < b0 + 6) continue; for (let y = wy; y <= wy + 2; y++) { B(tx, y, tz + r, AIR); B(tx + r, y, tz, AIR); B(tx - r, y, tz, AIR); } if (gable) for (let y = wy; y <= wy + 2; y++) { B(tx - 2, y, tz + r, AIR); B(tx + 2, y, tz + r, AIR); } }
      // decay holes on the faces
      for (let x = tx - r; x <= tx + r; x++) for (let z = tz - r; z <= tz + r; z++) { if (!(Math.abs(x - tx) === r || Math.abs(z - tz) === r)) continue; for (let y = b0 + 8; y <= y1; y++) if (dec(x, y, z, 0.07 * P.ruin)) B(x, y, z, AIR); }
      return y1; };
    tower(-11, 1, 3, 21, false);
    tower(11, 0, 3, 22, true);
    // ---- thin broken spires between (pointed, chunks missing) ----
    const spireT = (tx, tz, h, w) => { const y1 = b0 + Y(h); box(tx - w, b0, tz - w, tx + w, y1, tz + w, W);
      for (let L = 1; L <= w + 3; L++) { const r = Math.max(0, w - Math.floor(L / 2)); for (let x = tx - r; x <= tx + r; x++) for (let z = tz - r; z <= tz + r; z++) if (!dec(x, y1 + L, z, 0.2 + L * 0.06)) B(x, y1 + L, z, W(x, y1 + L, z)); }
      if (!dec(tx, y1 + w + 4, tz, 0.4)) B(tx, y1 + w + 4, tz, W(tx, y1 + w + 4, tz)); };
    spireT(-6, 0, 20, 1); spireT(-3, 4, 17, 1); spireT(-8, -5, 18, 1); spireT(6, 3, 16, 1); spireT(7, -5, 19, 1); spireT(-1, -8, 15, 1); spireT(4, -9, 17, 1);
    // ---- the great keep: 9x9 at (1, -2), tallest, crenellated with stacked corner merlons ----
    const KH = Y(31), kx = 1, kz = -2, kr = 4, ky1 = b0 + KH;
    sbox(kx - kr, kz - kr, kx + kr, kz + kr, b0, ky1, W, P.floor);
    for (let x = kx - kr - 1; x <= kx + kr + 1; x++) for (let z = kz - kr - 1; z <= kz + kr + 1; z++) { const e = Math.abs(x - kx) === kr + 1 || Math.abs(z - kz) === kr + 1; if (!e) continue;
      B(x, ky1, z, W(x, ky1, z)); if (((x + z) & 1) === 0 && !dec(x, ky1 + 1, z, 0.25)) { const corner = Math.abs(x - kx) === kr + 1 && Math.abs(z - kz) === kr + 1; const n = corner ? 3 : 1 + ((hh(x, 2, z) * 2) | 0); for (let y = 1; y <= n; y++) B(x, ky1 + y, z, W(x, ky1 + y, z)); } }
    for (let x = kx - kr; x <= kx + kr; x++) for (let z = kz - kr; z <= kz + kr; z++) { if (!(Math.abs(x - kx) === kr || Math.abs(z - kz) === kr)) continue; for (let y = b0 + 10; y <= ky1 - 1; y++) if (dec(x, y, z, 0.09 * P.ruin)) B(x, y, z, AIR); }
    for (const wy of [ky1 - 7, ky1 - 14]) for (let y = wy; y <= wy + 2; y++) { B(kx, y, kz + kr, AIR); B(kx + kr, y, kz, AIR); B(kx - kr, y, kz, AIR); }
    // ---- dead branches poking out of the keep and towers ----
    const WD = P.wood;
    for (const [x, y, z, a, q] of [[kx + kr, ky1 - 9, kz, 1, 0], [kx - kr, ky1 - 6, kz + 2, -1, 0], [kx, ky1 - 12, kz + kr, 0, 1], [-11 + 3, b0 + Y(16), 1, 1, 0], [11 - 3, b0 + Y(15), 0, -1, 0]]) {
      let px = x, py = y, pz = z; for (let i = 1; i <= 4; i++) { px += a; pz += q; py += (i & 1); B(px, py, pz, WD); } B(px, py + 1, pz + q, WD); B(px + a, py + 2, pz, WD); }
    // ---- tattered dark banner by the gate, ladder up the right wall, cobwebs, moss, skulls on the battlements ----
    for (let x = GXc + 3; x <= GXc + 5; x++) for (let y = Y(3); y <= Y(9); y++) if (!dec(x, y, 11, 0.18)) B(x, b0 + y, 11, P.banner(x, y));
    for (let y = 1; y <= CW; y++) B(8, b0 + y, 11, id('ROPE', 412));
    const CWB = id('COBWEB', 90), HM = id('HMOSS', 402);
    for (let x = -14; x <= 14; x++) for (let z = -12; z <= 11; z++) { const out = Math.abs(x) === 14 || z === -12 || z === 11; if (!out) continue;
      for (let y = b0 + 1; y <= b0 + CW; y++) { if (G(x, y, z)) continue; const v = hh(x, y, z, 6); if (v < 0.025) B(x, y, z, CWB); else if (P.moss && v < 0.09 && G(x, y + 1, z) !== 0) { const n = 2 + ((v * 50) | 0) % 4; for (let i = 0; i < n; i++) if (!G(x, y - i, z)) B(x, y - i, z, HM); } } }
    for (let x = -12; x <= 12; x += 4) { const y = b0 + CW + 1; if (!G(x, y, 10)) { B(x, y, 10, P.post); B(x, y + 1, 10, id('WOOL', 32)); } }
    // ---- dead trees on the crag flanks ----
    for (const [x, z, n] of [[-19, 6, 10], [19, 4, 11], [-16, -14, 8], [17, -13, 9]]) { let ty = -1; for (let y = C + 3; y >= -1; y--) if (G(x, y, z)) { ty = y; break; } deadTreeBig(K, x, z, ty + 1, n, WD, 3); }
    return {b0, ky1, s};
  }
  function designSkeleton(K) { U.ran.mossy = (U.ran.mossy || 0) + 1;
    const ST = id('STONEBRICK', 28), CB = id('COBBLE', 12), MB = id('MOSSYBRICK', 29), SN = id('STONE', 3), DB = id('DSBRICK', 228), DC = id('DSCOBBLE', 249), GV = id('GRAVEL', 202), MS = id('MOSSBLK', 401);
    const hk = (x, y, z, s) => h3(K.cx + x * 5 + s * 31, y + s, K.cz + z * 11);
    const r = ruinSK(K, {crag: 9, ruin: 1, moss: 1,
      wall: (x, y, z) => { const v = hk(x, y, z, 1); return v < 0.34 ? ST : v < 0.56 ? MB : v < 0.74 ? CB : v < 0.86 ? SN : v < 0.95 ? DB : DC; },
      rock: (x, y, z) => { const v = hk(x, y, z, 2); return v < 0.35 ? SN : v < 0.6 ? CB : v < 0.75 ? DC : v < 0.88 ? MB : v < 0.95 ? GV : MS; },
      step: (x, y, z) => hk(x, y, z, 3) < 0.5 ? CB : ST,
      floor: CB, wood: id('ROTLOG', 138), post: CB, banner: (x, y) => ((x + y) % 3 === 0 ? id('WOOL', 32) : id('DEEPSLATE', 133))});
    // a dusting of snow on the very tops only (the skeleton castle stands in the snowy NW Highlands)
    return r;
  }
  function designBlackSK(K, H0) { U.ran.black = (U.ran.black || 0) + 1;
    const BS = id('BLACKSTONE', 248), DB = id('DSBRICK', 228), DC = id('DSCOBBLE', 249), OB = id('OBSIDIAN', 189), BA = id('BASALT', 406), MG = id('MAGMA', 208), LV = id('LAVA', 52), DK = id('DARKSTONE', 405);
    const hk = (x, y, z, s) => h3(K.cx + x * 5 + s * 31, y + s, K.cz + z * 11);
    const P = {crag: 6, ruin: 1, moss: 0, H0: H0,
      wall: (x, y, z) => { const v = hk(x, y, z, 1); return v < 0.42 ? BS : v < 0.72 ? DB : v < 0.86 ? DC : v < 0.95 ? DK : OB; },
      rock: (x, y, z) => { const v = hk(x, y, z, 2); return v < 0.4 ? BS : v < 0.65 ? BA : v < 0.85 ? DC : v < 0.95 ? DK : MG; },
      step: () => DB, floor: DC, wood: id('ROTLOG', 138), post: BS, banner: (x, y) => ((x * 3 + y) % 4 === 0 ? MG : id('DEEPSLATE', 133))};
    const r = ruinSK(K, P);
    // lava running down: pick outward-facing surface columns and turn them into glowing rivulets down to the crag foot
    const G = K.G, B = K.B;
    const isAir = b => !b || b === id('COBWEB', 90) || b === id('HMOSS', 402);
    const rivulet = (x, z, ytop, dx, dz) => { // walk down the face; dx,dz = outward direction
      let cx = x, cz = z, y = ytop;
      for (let step = 0; step < 90 && y > -14; step++) {
        const b = G(cx, y, cz);
        if (!isAir(b)) { B(cx, y, cz, (hk(cx, y, cz, 7) < 0.7) ? LV : MG); y--; }
        else { // stepped out over an edge: move one outward and down to find the surface
          let found = false; for (let k2 = 0; k2 < 3 && !found; k2++) { if (!isAir(G(cx - dx, y, cz - dz))) { cx -= dx; cz -= dz; found = true; } else y--; }
          if (!found) { cx += dx; cz += dz; let n = 0; while (isAir(G(cx, y, cz)) && n++ < 30) y--; if (n >= 30) break; }
        }
        if (hk(cx, y, cz, 8) < 0.12) { cx += Math.abs(dz) ? (hk(cx, y, cz, 9) < 0.5 ? 1 : -1) : 0; cz += Math.abs(dx) ? (hk(cx, y, cz, 9) < 0.5 ? 1 : -1) : 0; }
      }
    };
    const b0 = r.b0, ky1 = r.ky1;
    // keep front + sides
    for (const [x, z, dx, dz, yt] of [[-2, 3, 0, 1, ky1 - 2], [2, 3, 0, 1, ky1 - 6], [4, 3, 0, 1, ky1 - 1], [6, -4, 1, 0, ky1 - 3], [6, 0, 1, 0, ky1 - 10], [-4, -1, -1, 0, ky1 - 4]]) rivulet(x, z, yt, dx, dz);
    // towers and walls
    for (const [x, z, dx, dz, yt] of [[-12, 4, 0, 1, b0 + 18], [-9, 4, 0, 1, b0 + 15], [10, 3, 0, 1, b0 + 19], [13, 1, 1, 0, b0 + 20], [-14, 0, -1, 0, b0 + 16],
      [-5, 10, 0, 1, b0 + 9], [-1, 10, 0, 1, b0 + 9], [3, 10, 0, 1, b0 + 8], [6, 10, 0, 1, b0 + 9], [11, 10, 0, 1, b0 + 9], [-12, 10, 0, 1, b0 + 8], [13, 6, 1, 0, b0 + 9], [-13, 6, -1, 0, b0 + 9]]) rivulet(x, z, yt, dx, dz);
    return Object.assign(r, {top: ky1 + 4});
  }

  /* ---------- world flag: new or Reset worlds only, saved with the world ---------- */
  const want = () => !WIN.__noSkCastle && !WIN.__noClansman;
  try { const gen = generate; generate = function () { try { if (typeof current !== 'undefined' && current && !(typeof DIM !== 'undefined' && DIM && DIM.cur) && want()) current.skc = 1; } catch (e) { ERR('gen', e); } return gen.apply(this, arguments); }; } catch (e) { ERR('gen0', e); }
  try { const ser = serialize; serialize = function () { const d = ser.apply(this, arguments); try { if (d && !d.dim && current && current.skc) d.skc = 1; } catch (_) {} return d; }; } catch (e) { ERR('ser', e); }
  try { const ap = applySave; applySave = function (d) { try { if (d && !d.dim && typeof current !== 'undefined' && current) current.skc = !!d.skc; } catch (_) {} return ap.apply(this, arguments); }; } catch (e) { ERR('ap', e); }
  const on = U.on = () => { try { return want() && !!(current && current.skc); } catch (_) { return false; } };
  // one castle at a time: only the clan (Clansman) castle is switched on; skeleton and black stay on their GB6 / C1437 builds
  const SCOPE = U.scope = {clan: 1, mossy: 0, black: 0};
  U.owns = (kind) => on() && ((kind === 'human' && SCOPE.clan) || (kind === 'mossy' && SCOPE.mossy) || (kind === 'black' && SCOPE.black));
  U.designs = {clan: designClan, mossy: designSkeleton, black: designBlackSK};

  /* ---------- plug into GB6: its design table is looked up at build time ---------- */
  try { const G6 = WIN.__gb6; if (G6 && G6.designs) { const d0 = Object.assign({}, G6.designs); U.d0 = d0;
      G6.designs.clan = function (K) { if (on() && SCOPE.clan && (K.kind === 'human')) { try { return designClan(K); } catch (e) { ERR('clan', e); } } return d0.clan.apply(this, arguments); };
      G6.designs.mossy = function (K) { if (on() && SCOPE.mossy) { try { return designSkeleton(K); } catch (e) { ERR('mossy', e); } } return d0.mossy.apply(this, arguments); };
      G6.designs.black = function (K, H0) { if (on() && SCOPE.black) { try { return designBlackSK(K, H0); } catch (e) { ERR('black', e); } } return d0.black.apply(this, arguments); };
      if (SCOPE.black) G6.headBlack = () => on() ? 40 : 31;
      U.hooks++; } } catch (e) { ERR('gb6', e); }
})(typeof window !== 'undefined' ? window : this);
