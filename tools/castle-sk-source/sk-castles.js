/* ===================== GLX-SKCASTLE (Sculpter): the clan castle (skeleton and black to follow) rebuilt block by block
   from the reference art in qa/t1432-refs (cfbc0ee4 clan, f0620aeb skeleton, 107cdd76 black), replacing the
   GB6 designs on NEW or Reset worlds only (world flag skc, saved with the world). Existing worlds keep the
   castles they already have. Off: window.__noClansman = 1 (or ?noClansman=1; __noSkCastle also works).
   Designs use the GB6 / C151 builder kit: local coords, gate toward local +z, y = 0 is the castle floor. ===================== */
(function skCastles(WIN) {
  const U = WIN.__skc = {err: null, on: 0, ran: {}, version: 'skc-1', hooks: 0, halls: {}, hallN: 0, ents: {}, entN: 0};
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

  /* ======================= CLAN / Clansman (cfbc0ee4 + Frankie's refs), pass 2 =======================
     Layout seen from the front (local +z): a tall square gatehouse with the arch, the tower-house keep right behind it
     with spires spread across it, a long crenellated wall running off to the right to a round crenellated corner tower,
     a low wall stepping down to the left, all on a rocky stepped hillside with a cobble path climbing to the gate. */
  function pineCone(K, x, z, y0, n, LOGB, LEAF, LEAF2) {
    for (let y = 0; y < n - 1; y++) K.B(x, y0 + y, z, LOGB);
    const base = Math.max(3, Math.round(n * 0.28));
    for (let y = base; y <= n; y++) { const t = (n - y) / (n - base); let r = t * 2.6; if (((y - base) % 3) === 2) r -= 0.9;   // tiers: wide, wide, pulled in
      const R = Math.max(0, Math.round(r));
      for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) { if (!a && !b && y < n - 1) continue; if (Math.abs(a) + Math.abs(b) > R + (R >= 2 ? 0.5 : 0)) continue;
        if (K.G(x + a, y0 + y, z + b) === 0) K.B(x + a, y0 + y, z + b, h3(x + a, y0 + y, z + b) < 0.7 ? LEAF : LEAF2); } }
    K.B(x, y0 + n, z, LEAF); K.B(x, y0 + n + 1, z, LEAF);
  }
  function designClan(K) { U.ran.clan = (U.ran.clan || 0) + 1; U.at = [K.cx, K.gy, K.cz];
    // every special-model block the design stamps (torch, lamp, fence, railing, chest, door, furnace, bed, cauldron) is
    // recorded castle-relative, like the hall posts, so the model keeper below can draw it at the map castles
    { const SP = new Uint8Array(1024); for (const v of ENT_IDS()) SP[v] = 1; const seen = new Set(), L = [], B0 = K.B;
      const rel = (x, y, z) => { try { const w = K.wp(x, y, z); return [w[0] - K.cx, w[1] - K.gy, w[2] - K.cz]; } catch (_) { return [x, y, z]; } };
      K.B = function (x, y, z, v) { if (v > 0 && v < 1024 && SP[v]) { const kk = x + ',' + y + ',' + z; if (!seen.has(kk)) { seen.add(kk); L.push(rel(x, y, z)); } } return B0.apply(this, arguments); };
      if (K.kind) U.ents[K.kind] = L; }
    const k = kit(K), {B, G, hh, box, disc, rtower, crenC, cone} = k;
    const SL = id('SLATE', 152), BAR = id('RAILING', 163);
    const DBK = id('DSBRICK', 228), DCB = id('DSCOBBLE', 249), BK = id('BLACKSTONE', 248), EC = id('ECHOSLATE', 128), BAS = id('BASALT', 0) || DCB;
    const GRS = id('GRASS', 1), DRT = id('DIRT', 2), HE = id('HEATHER', 4), WA = id('WATER', 8);
    const DW = id('ALDERLOG', 0) || id('LOG', 8), DW2 = id('ROTLOG', 138), FLR = id('ALDERLOG', 0) || id('PLANKS', 10);
    const PLOG = id('ROTLOG', 138), PLF = id('YEWLEAVES', 0) || id('PINELEAVES', 146), PLF2 = id('PINELEAVES', 146);
    const room = (typeof H === 'number' ? H - 3 : 125) - K.gy;
    const P = 9;                                                       // hill plateau the castle stands on
    const s = Math.max(0.6, Math.min(1, (room - P - 4) / 52)), Y = v => Math.round(v * s);
    // dark grey rubble only: no pale deepslate / cobble speckles
    const st = (x, y, z) => { const v = hh(x, y, z); return v < 0.42 ? DCB : v < 0.7 ? EC : v < 0.88 ? DBK : v < 0.96 ? BAS : BK; };
    const rock = (x, y, z) => { const v = hh(x, y, z, 2); return v < 0.45 ? DCB : v < 0.75 ? BAS : v < 0.92 ? EC : BK; };
    const roof = (x, y, z) => { const v = hh(x, y, z, 3); return v < 0.6 ? SL : v < 0.88 ? EC : BK; };
    const win = (x, y, z) => B(x, y, z, BK);                           // dark window slot (not a see-through hole)

    /* ---- 1) rocky hillside: plateau over the footprint, stepped stone terraces falling away, grass + heather on the treads ---- */
    const FX0 = -17, FX1 = 26, FZ0 = -15, FZ1 = 9;
    // smooth value noise (coarse hash grid, bilinear) so the terraces wander and break instead of stepping evenly
    const vn = (x, z, S, sd) => { const gx = Math.floor(x / S), gz = Math.floor(z / S), fx = x / S - gx, fz = z / S - gz, q = (a, b) => h3(K.cx + a * 7 + sd * 97, sd * 13, K.cz + b * 7);
      return (q(gx, gz) * (1 - fx) + q(gx + 1, gz) * fx) * (1 - fz) + (q(gx, gz + 1) * (1 - fx) + q(gx + 1, gz + 1) * fx) * fz; };
    const hill = (x, z) => { const dx = Math.max(FX0 - x, 0, x - FX1), dz = Math.max(FZ0 - z, 0, z - FZ1) * (z > FZ1 ? 0.8 : 1.1);
      const d = Math.hypot(dx, dz) + (vn(x, z, 5, 1) - 0.5) * 5 + (hh(x, 0, z, 7) - 0.5) * 1.0; if (d <= 0.3) return P - 1;
      const sp = Math.floor(d / 1.7); return P - 1 - sp - Math.floor(sp * vn(x, z, 9, 2) * 1.25) - (hh(x, 9, z, 13) < 0.12 ? 1 : 0); };   // uneven 1-3 block drops and pits: craggy, broken steps
    for (let x = FX0 - 13; x <= FX1 + 11; x++) for (let z = FZ0 - 11; z <= FZ1 + 14; z++) { const t = hill(x, z); if (t < 0) continue;
      for (let y = 0; y <= t; y++) B(x, y, z, rock(x, y, z));
      const edge = Math.min(hill(x + 1, z), hill(x - 1, z), hill(x, z + 1), hill(x, z - 1)) < t;
      if (edge && hh(x, 3, z, 5) < 0.3) { B(x, t + 1, z, rock(x, t + 1, z)); if (hh(x, 4, z, 5) < 0.35) B(x, t + 2, z, rock(x, t + 2, z)); continue; }          // jagged lip / broken tooth on the step edge
      const v = hh(x, 5, z, 9); if (v < 0.6 && !(edge && v > 0.4)) B(x, t, z, GRS); }              // grass over the treads, bare rock on many edges
    // rock outcrops sticking out of the slope
    for (let i = 0; i < 46; i++) { const x = Math.round(FX0 - 11 + h3(K.cx + i, 31, K.cz) * (FX1 - FX0 + 21)), z = Math.round(FZ0 - 9 + h3(K.cx, 37 + i, K.cz) * (FZ1 - FZ0 + 22)); const t = hill(x, z);
      if (t < 0 || t >= P - 1 || (Math.abs(x) <= 4 && z > FZ1)) continue; const R = 1.2 + h3(i, 41, K.cz) * 1.6, Hh = 2 + ((h3(i, 43, K.cx) * 3) | 0);
      for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let y = 0; y <= Hh; y++) { const rr = R * (1 - y / (Hh + 1.5)); if (a * a + b * b > rr * rr + 0.4) continue; B(x + a, t + y, z + b, rock(x + a, t + y, z + b)); } }
    // heather clumps: the game's existing purple blossom bush block (BLOSSOM 134) sitting on the grass, with a little height,
    // and the odd thistle (16) between them. No new blocks or textures.
    const BL = id('BLOSSOM', 134), TH = id('THISTLE', 16);
    const put = (x, y, z) => { if (!G(x, y, z) && G(x, y - 1, z)) B(x, y, z, BL); };
    const clump = (x, y, z, n) => { B(x, y + 1, z, BL); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (hh(x + a, y, z + b, 11) < 0.7) put(x + a, y + 1, z + b);
      if (n > 0) { B(x, y + 2, z, BL); if (hh(x, y, z, 12) < 0.4) put(x + 1, y + 2, z); if (hh(x, y, z, 13) < 0.25) put(x, y + 2, z + 1); if (n > 1) B(x, y + 3, z, BL); } };
    for (let x = FX0 - 20; x <= FX1 + 16; x++) for (let z = FZ0 - 16; z <= FZ1 + 22; z++) { if (Math.abs(x) <= 2 && z > FZ1) continue; const t = hill(x, z), v = hh(x, 6, z, 4);
      const y = t >= 0 ? t : -1; if (G(x, y, z) !== GRS || G(x, y + 1, z)) continue;
      if (v < 0.075) clump(x, y, z, v < 0.02 ? 2 : v < 0.05 ? 1 : 0); else if (v < 0.11 && TH) B(x, y + 1, z, TH); }
    const b0 = P;                                                      // castle floor

    /* ---- 2) keep (tower house) right behind the gatehouse: x -9..9, z -13..1 ---- */
    const KX0 = -9, KX1 = 9, KZ0 = -13, KZ1 = 1, KH = Y(32);
    for (let x = KX0; x <= KX1; x++) for (let z = KZ0; z <= KZ1; z++) { const e = x === KX0 || x === KX1 || z === KZ0 || z === KZ1; for (let y = b0; y <= b0 + KH; y++) B(x, y, z, e ? st(x, y, z) : ((y - b0) % 14 === 0 ? FLR : 0)); }   // great hall two storeys high
    const BY = b0 + Y(25);                                             // corbelled crenellated band
    for (let x = KX0 - 1; x <= KX1 + 1; x++) for (let z = KZ0 - 1; z <= KZ1 + 1; z++) { if (!(x === KX0 - 1 || x === KX1 + 1 || z === KZ0 - 1 || z === KZ1 + 1)) continue; B(x, BY, z, st(x, BY, z)); if (((x + z) & 1) === 0) B(x, BY + 1, z, st(x, BY + 1, z)); }
    for (let y = b0 + 4; y <= b0 + KH - 2; y += 5) { if (Math.abs(y - BY) < 2) continue; for (let x = KX0 + 3; x <= KX1 - 3; x += 4) { win(x, y, KZ1); win(x, y + 1, KZ1); } for (let z = KZ0 + 3; z <= KZ1 - 2; z += 4) { win(KX0, y, z); win(KX1, y, z); win(KX0, y + 1, z); win(KX1, y + 1, z); } }
    // keep battlements: parapet corbelled one block out on brackets (machicolations), merlons two high
    const rim = (x0, z0, x1, z1, y, b) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) if (x === x0 || x === x1 || z === z0 || z === z1) b(x, y, z); };
    rim(KX0 - 1, KZ0 - 1, KX1 + 1, KZ1 + 1, b0 + KH - 1, (x, y, z) => { if (((x + z) & 1) === 0) B(x, y, z, st(x, y, z)); });   // brackets with gaps between
    rim(KX0 - 1, KZ0 - 1, KX1 + 1, KZ1 + 1, b0 + KH, (x, y, z) => B(x, y, z, st(x, y, z)));
    rim(KX0 - 1, KZ0 - 1, KX1 + 1, KZ1 + 1, b0 + KH + 1, (x, y, z) => { if (((x + z) % 3 + 3) % 3 !== 2) for (let q = 0; q <= 2; q++) B(x, y + q, z, st(x, y + q, z)); });   // big merlons, three high
    // protruding string course part way up, and stepped buttresses down the side walls
    rim(KX0 - 1, KZ0 - 1, KX1 + 1, KZ1 + 1, b0 + Y(11), (x, y, z) => B(x, y, z, st(x, y, z)));
    for (let z = KZ0 + 2; z <= KZ1 - 2; z += 5) for (const [x, o] of [[KX0 - 1, -1], [KX1 + 1, 1]]) for (let y = b0; y <= b0 + Y(9); y++) { B(x, y, z, st(x, y, z)); B(x, y, z + 1, st(x, y, z + 1)); if (y < b0 + Y(4)) { B(x + o, y, z, st(x + o, y, z)); B(x + o, y, z + 1, st(x + o, y, z + 1)); } }
    // tall window slits on the side walls between the windows
    for (let y = b0 + 13; y <= b0 + KH - 4; y += 6) for (let z = KZ0 + 5; z <= KZ1 - 2; z += 4) for (const x of [KX0, KX1]) for (let q = 0; q < 3; q++) win(x, y + q, z);
    // crow-stepped gables on both side walls, slate behind
    for (const [gx, o] of [[KX0, 1], [KX1, -1]]) for (let L2 = 0; L2 <= 4; L2++) for (let z = -6 - 4 + L2; z <= -6 + 4 - L2; z++) for (let yy = 0; yy <= 1; yy++) { const y = b0 + KH + 1 + L2 * 2 + yy; B(gx, y, z, st(gx, y, z)); for (let q = 1; q <= 4; q++) if (!G(gx + o * q, y, z)) B(gx + o * q, y, z, roof(gx + o * q, y, z)); }
    // corbelled bartizans: small round turrets hung off the walls, each on a tapering corbel, with a slate cap
    const bartizan = (tx, tz, y0, h, n) => { B(tx, y0 - 3, tz, st(tx, y0 - 3, tz)); disc(tx, tz, 0.8, y0 - 2, st); disc(tx, tz, 1.3, y0 - 1, st);
      k.rtower(tx, tz, 1.8, y0, y0 + h, st, 0); for (let y = y0 + 1; y <= y0 + h - 1; y += 3) win(tx, y, tz + (tz > 0 ? 2 : -2));
      crenC(tx, tz, 2.0, y0 + h + 1, st); const top = cone(tx, tz, 1.9, y0 + h + 1, n, roof); B(tx, top, tz, BAR); };
    bartizan(-4, KZ1 + 1, BY + 2, Y(7), Y(6)); bartizan(4, KZ1 + 1, BY + 2, Y(8), Y(7));
    bartizan(KX0 - 1, -7, b0 + KH - 8, Y(7), Y(6)); bartizan(KX1 + 1, -9, b0 + KH - 7, Y(6), Y(6));
    // stepped (crow-step) gable rising from the middle of the keep front, slate behind it
    const GY = b0 + KH + 1;
    for (let L = 0; L <= 5; L++) for (let x = -5 + L; x <= 5 - L; x++) for (let yy = 0; yy <= 1; yy++) { const y = GY + L * 2 + yy; B(x, y, KZ1, st(x, y, KZ1)); for (let z = KZ1 - 1; z >= KZ1 - 5; z--) B(x, y, z, roof(x, y, z)); }
    B(0, GY + 12, KZ1, st(0, GY + 12, KZ1)); win(0, GY + 4, KZ1); win(0, GY + 5, KZ1);
    // spires spread across the keep: big round towers at the front corners, a slimmer one at the back left, a turret on the roof
    const spire = (tx, tz, R, y0, y1, n) => { k.rtower(tx, tz, R, y0, y1, st, FLR);
      k.ring(tx, tz, R + 0.9, R - 0.3, y1 - 1, st); k.ring(tx, tz, R + 0.9, R - 0.3, y1, st);
      for (let y = y0 + 5; y <= y1 - 3; y += 5) for (const [a, q] of [[0, Math.round(R)], [Math.round(R), 0], [-Math.round(R), 0]]) win(tx + a, y, tz + q);
      crenC(tx, tz, R + 0.9, y1 + 1, st);
      const top = cone(tx, tz, R + 0.5, y1 + 1, n, roof); B(tx, top, tz, BAR); B(tx, top + 1, tz, BAR); return top; };
    spire(KX0 - 1, KZ1 - 1, 3.6, b0, b0 + Y(36), Y(13));                // front left
    spire(KX1 + 1, KZ1 - 2, 4.0, b0, b0 + Y(39), Y(15));                // front right, the tallest
    spire(KX0 + 1, KZ0 + 1, 3.0, b0, b0 + Y(34), Y(11));                // back left
    spire(KX1, KZ0 + 2, 2.6, b0 + Y(24), b0 + Y(38), Y(10));            // back right, corbelled out
    spire(3, -6, 2.2, b0 + KH - 2, b0 + KH + Y(6), Y(9));               // roof turret
    spire(-4, -9, 2.0, b0 + KH - 2, b0 + KH + Y(4), Y(8));              // second roof turret


    /* ---- 2b) GLX-SKCASTLE interior pass: a furnished Highland tower-house keep (existing blocks only) ----
       Inside the keep shell (x -8..8, z -12..0), from the bottom up:
         cellar + kitchen (vaulted piers, range hearth, furnaces, worktables, barrels, sacks, crates, shelves),
         great hall (stone pillars, timber beams on wall corbels, raised dais with the laird's chair under a canopy and
           the high table, carved fireplace with a chimney breast, mantel and fire guard, long tables and benches,
           minstrels' gallery over the entrance, blind arcade behind the dais, window embrasures, chandeliers),
         upper floor (corridor, bedchamber with a four-poster bed, wardrobe and desk, armoury with weapon racks and
           armour stands, store room), a garret under timber roof trusses, and the chimney stack on the roof.
       Stairs: a two-wide main stair up the west wall (hall -> upper floor, with a side landing onto the gallery), a
       cellar stair under it, and a garret stair from the corridor. Every stair block faces 0 (rising toward -z): the
       far-chunk mesher that draws the map castles always draws stairs as face 0, so this keeps the drawn step and the
       walked step the same. Special-model blocks (torches, lamps, fences, chests, doors, furnaces, bed) are drawn by the
       model keeper further down. */
    {
      const RCP = id('RCARPET', 221), TAP = id('TAPESTRY', 222), MAG = id('MAGMA', 208), LMP = id('LAMP', 161), FEN = id('FENCE', 162), STB = 164, TOR = id('TORCH', 67);
      const PL = id('PLANKS', 10), BSH = id('BOOKSHELF', 223), DST = id('DSTILE', 229), WL = id('WOOL', 32), TBL = id('TABLE', 13), FUR = id('FURNACE', 14), BED = id('BED', 19), IRB = id('IRONBLOCK', 74), CAU = id('CAULDRON', 18);
      const DOOR = id('DOOR', 65), DTOP = id('DOORTOP', 66);
      const meta = (x, y, z, m) => { try { if (K.meta) K.meta(x, y, z, m); } catch (_) {} };
      const stair = (x, y, z) => { B(x, y, z, STB); meta(x, y, z, {face: 0}); };
      const torch = (x, y, z, dx, dz) => { B(x, y, z, TOR); meta(x, y, z, {face: 0, wall: [dx, dz]}); };
      const door = (x, y, z, f) => { B(x, y, z, DOOR); B(x, y + 1, z, DTOP); meta(x, y, z, {face: f}); };
      const chest = (x, y, z, f, loot) => { try { K.chest(x, y, z, f, loot); } catch (_) { B(x, y, z, id('CHEST', 64)); } };
      const lamp = (x, y, z, n) => { for (let q = 1; q <= n; q++) B(x, y + q, z, FEN); B(x, y, z, LMP); };            // lantern hung on a chain of fence links
      const barrel = (x, y, z, h) => { for (let q = 0; q < (h || 1); q++) B(x, y + q, z, DW); };
      const I = IT || {}, ING = I.IRONINGOT, IX0 = KX0 + 1, IX1 = KX1 - 1, IZ0 = KZ0 + 1, IZ1 = KZ1 - 1;   // inside: x -8..8, z -12..0
      const F1 = b0 + 10, RF = KH >= 30 ? b0 + 28 : b0 + KH - 2, F2 = Math.min(b0 + 16, RF - 1), attic = RF - F2 >= 7;
      const CF = b0 - 5;                                                 // cellar floor (cut into the rock of the plateau)
      // 0) empty the shell, lay the floors: flagstone cellar, plank hall with a flagstone border, upper floor, garret floor
      for (let x = IX0; x <= IX1; x++) for (let z = IZ0; z <= IZ1; z++) {
        for (let y = CF + 1; y < RF; y++) B(x, y, z, 0);
        B(x, CF, z, DST);
        B(x, b0, z, (x === IX1 || z === IZ0 || z === IZ1 || x <= -6) ? DST : FLR);
        B(x, F1, z, FLR); if (attic) B(x, F2, z, FLR); B(x, RF, z, FLR); }
      // close the keep shell where the corner spires' hollow cores cut through it, so no floor opens into a tower shaft
      for (let y = CF; y <= RF; y++) { const cel = y < b0;   // cellar walls: solid stone all round (no turf showing through from the hill top)
        for (let z = KZ0; z <= KZ1; z++) for (const x of [KX0, KX1]) if (cel || !G(x, y, z)) B(x, y, z, st(x, y, z));
        for (let x = KX0; x <= KX1; x++) for (const z of [KZ0, KZ1]) if ((cel || !G(x, y, z)) && !(z === KZ1 && Math.abs(x) <= 4 && y > b0 && y <= b0 + 10)) B(x, y, z, st(x, y, z)); }

      /* ---- cellar and kitchen (CF+1 .. b0-1, four high) ---- */
      for (const px of [-3, 3]) for (const pz of [-4, -8]) { for (let y = CF + 1; y < b0; y++) B(px, y, pz, st(px, y, pz));
        for (const [a, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) B(px + a, b0 - 1, pz + q, DBK); }                  // piers with springers
      for (const pz of [-4, -8]) for (let x = -5; x <= IX1; x++) B(x, b0 - 1, pz, DBK);                                // transverse ribs
      // range hearth on the east wall: stone surround, embers behind a fence guard, furnaces either side, a cauldron
      for (let z = -10; z <= -8; z++) for (let y = CF + 1; y < b0; y++) B(IX1, y, z, DBK);
      B(IX1, CF + 1, -9, 0); B(IX1, CF + 2, -9, 0); B(IX1, CF, -9, MAG); B(IX1 - 1, CF + 1, -9, FEN);
      B(IX1, CF + 1, -11, FUR); meta(IX1, CF + 1, -11, {face: 3}); B(IX1, CF + 1, -7, FUR); meta(IX1, CF + 1, -7, {face: 3});
      B(6, CF + 1, -6, CAU);
      for (const z of [-10, -9]) { B(5, CF + 1, z, TBL); }                                                              // worktables
      barrel(2, CF + 1, -12, 2); barrel(3, CF + 1, -12, 1); barrel(2, CF + 1, -11, 1);
      B(7, CF + 1, -12, WL); B(8, CF + 1, -12, WL); B(8, CF + 2, -12, WL);                                              // sacks
      chest(4, CF + 1, -12, 0, [[ING, 2]]);
      // store: racks of barrels, stacked crates, shelves along the front wall
      for (let x = -6; x <= -1; x++) barrel(x, CF + 1, IZ0, (x & 1) ? 2 : 1);
      for (let x = -6; x <= -4; x++) barrel(x, CF + 1, IZ0 + 1, 1);
      for (const [x, z, h] of [[0, -1, 2], [1, -1, 1], [0, 0, 1], [1, 0, 3], [2, 0, 1]]) for (let q = 0; q < h; q++) B(x, CF + 1 + q, z, PL);
      for (let x = -4; x <= -1; x++) { B(x, CF + 1, IZ1, BSH); B(x, CF + 2, IZ1, BSH); }
      torch(-2, b0 - 2, -4, -1, 0); torch(4, b0 - 2, -4, -1, 0); torch(-2, b0 - 2, -8, -1, 0); torch(4, b0 - 2, -8, -1, 0);
      // cellar stair: one wide at x -7, rising toward -z up into the hall under the main stair
      for (let k2 = 0; k2 <= 4; k2++) { const z = -6 - k2; stair(-7, CF + 1 + k2, z); if (k2 < 4) B(-7, b0, z, 0); }
      for (let z = -9; z <= -6; z++) B(-6, b0 + 1, z, FEN);                                                             // rail round the stairwell

      /* ---- great hall (b0+1 .. F1-1) ---- */
      // main stair: two wide up the west wall, rising toward -z, stone stringer under it, fence balustrade on the open side
      for (let k2 = 0; k2 <= 9; k2++) { const z = -1 - k2, y = b0 + 1 + k2;
        for (const x of [-8, -7]) stair(x, y, z);
        for (let yy = b0 + 1; yy < y; yy++) { B(-8, yy, z, st(-8, yy, z)); if (k2 <= 4) B(-7, yy, z, st(-7, yy, z)); }
        if (k2 >= 5) B(-6, y + 1, z, FEN); }
      for (let z = -9; z <= -1; z++) for (const x of [-8, -7]) B(x, F1, z, 0);                                    // stairwell in the upper floor
      // side landing at the fifth step, a walkway along the stair to the minstrels' gallery over the entrance
      for (let z = -5; z <= -3; z++) { B(-6, b0 + 5, z, FLR); B(-5, b0 + 6, z, FEN); }
      for (let x = -6; x <= IX1; x++) for (let z = -2; z <= 0; z++) B(x, b0 + 5, z, FLR);
      for (let x = -5; x <= IX1; x++) B(x, b0 + 6, -2, FEN);
      for (let x = -6; x <= IX1; x++) B(x, b0 + 4, -2, DW);                                                              // gallery bressumer
      for (const x of [-5, -3, 3, 5]) for (let y = b0 + 1; y <= b0 + 3; y++) B(x, y, -2, DW);                            // carved posts, door path clear
      for (const x of [-4, 4]) B(x, b0 + 3, -2, DW);                                                                    // arched heads between the posts
      // screens under the walkway: shelves and panelling in front of the stair stringer
      for (let z = -5; z <= -3; z++) { B(-6, b0 + 1, z, BSH); B(-6, b0 + 2, z, BSH); B(-6, b0 + 3, z, PL); B(-6, b0 + 4, z, DW); }
      // pillars: two pairs of round-cut stone columns with a base and a capital, longitudinal and transverse beams on them
      for (const px of [-2, 2]) for (const pz of [-4, -7]) { B(px, b0 + 1, pz, DBK); for (let y = b0 + 2; y <= b0 + 8; y++) B(px, y, pz, st(px, y, pz)); B(px, b0 + 9, pz, DBK);
        B(px + (px < 0 ? -1 : 1), b0 + 8, pz, DBK); }
      for (const px of [-2, 2]) for (let z = -11; z <= -3; z++) B(px, b0 + 9, z, DW);
      for (const pz of [-4, -7, -10]) { for (let x = -5; x <= IX1; x++) B(x, b0 + 9, pz, DW); B(IX1, b0 + 8, pz, DBK); B(IX1, b0 + 7, pz, DBK); }   // beams on stepped wall corbels
      // carved fireplace on the east wall: chimney breast, jambs, mantel shelf, embers behind a fire guard, hearth apron
      for (let z = -6; z <= -2; z++) for (let y = b0 + 1; y <= b0 + 9; y++) for (const x of [7, 8]) B(x, y, z, (y <= b0 + 3 && z >= -5 && z <= -3) ? 0 : st(x, y, z));
      for (let z = -5; z <= -3; z++) { B(8, b0, z, MAG); B(6, b0 + 1, z, FEN); B(7, b0 + 3, z, DBK); for (let y = b0; y <= b0 + 3; y++) B(KX1, y, z, DBK); }   // fire-back
      for (const z of [-6, -2]) for (let y = b0 + 1; y <= b0 + 3; y++) B(6, y, z, DBK);
      for (let z = -6; z <= -2; z++) { B(6, b0 + 4, z, DBK); B(5, b0, z, DST); }
      for (let y = b0 + 5; y <= b0 + 8; y++) B(6, y, -4, y === b0 + 8 ? DBK : DST);                                      // carved panel up the breast
      torch(6, b0 + 6, -6, 1, 0); torch(6, b0 + 6, -2, 1, 0);
      // raised dais across the back: step along the front, the high table, the laird's chair under a canopy
      for (let x = -4; x <= IX1; x++) { for (let z = IZ0; z <= -10; z++) B(x, b0 + 1, z, FLR); stair(x, b0 + 1, -9); }
      for (let x = -3; x <= 3; x++) B(x, b0 + 2, -10, DW);
      stair(0, b0 + 2, -11); B(0, b0 + 3, IZ0, DW); B(0, b0 + 4, IZ0, DW); B(0, b0 + 5, IZ0, FEN); B(-1, b0 + 2, -11, FEN); B(1, b0 + 2, -11, FEN);
      for (const x of [-3, -2, 2, 3]) stair(x, b0 + 2, -11);
      for (let x = -1; x <= 1; x++) for (let y = b0 + 5; y <= b0 + 7; y++) if (x || y > b0 + 5) B(x, y, IZ0, TAP);         // cloth of estate behind the chair
      for (let x = -2; x <= 2; x++) { B(x, b0 + 8, IZ0, DW); B(x, b0 + 8, -11, DW); } B(-2, b0 + 7, -11, FEN); B(2, b0 + 7, -11, FEN);   // canopy (tester)
      // blind arcade along the back wall either side of the canopy: pilasters, arched heads, a string course
      for (const x of [-4, 4, 6, 8]) for (let y = b0 + 2; y <= b0 + 7; y++) B(x, y, IZ0, st(x, y, IZ0));
      for (const x of [-3, 5, 7]) B(x, b0 + 7, IZ0, DBK);
      for (let x = -4; x <= IX1; x++) if (x < -2 || x > 2) B(x, b0 + 8, IZ0, DBK);
      chest(5, b0 + 2, IZ0, 0, [[ING, 3], [I.GOLDNUGGET || ING, 2]]); B(7, b0 + 2, IZ0, BSH); B(7, b0 + 3, IZ0, BSH); B(-3, b0 + 2, IZ0, BSH);
      torch(-3, b0 + 5, IZ0, 0, -1); torch(5, b0 + 5, IZ0, 0, -1); torch(7, b0 + 5, IZ0, 0, -1);
      // window embrasure on the east wall over the dais
      B(IX1, b0 + 3, -10, DBK); for (const z of [-11, -9]) for (let y = b0 + 3; y <= b0 + 6; y++) B(IX1, y, z, DBK); B(IX1, b0 + 6, -10, DBK);
      // two long tables with benches either side, carpet runner from the doors to the dais
      for (const tx of [-4, 4]) for (let z = -7; z <= -3; z++) { B(tx, b0 + 1, z, DW); stair(tx - 1, b0 + 1, z); stair(tx + 1, b0 + 1, z); }
      for (let x = -1; x <= 1; x++) for (let z = -8; z <= IZ1; z++) B(x, b0, z, RCP);
      // chandeliers hung between the beams; torches on the pillars and under the gallery
      for (const z of [-5, -8]) { lamp(0, b0 + 7, z, 2); for (const a of [-1, 1]) { B(a, b0 + 7, z, FEN); B(a, b0 + 6, z, LMP); } }
      for (const pz of [-4, -7]) { torch(-1, b0 + 5, pz, -1, 0); torch(1, b0 + 5, pz, 1, 0); }
      torch(-3, b0 + 3, IZ1, 0, 1); torch(3, b0 + 3, IZ1, 0, 1);
      // by the entrance: barrels, a chest, the east door to the bailey with a step down
      barrel(7, b0 + 1, IZ1, 2); barrel(8, b0 + 1, IZ1, 1); barrel(8, b0 + 1, -1, 1);
      chest(-4, b0 + 1, IZ1, 2, [[ING, 2]]);
      // two clansmen keep the hall (spawned at run time, once per castle; see the hall keeper below)
      const post = (x, y, z) => { try { const w = K.wp(x, y, z); return [w[0] - K.cx, w[1] - K.gy, w[2] - K.cz]; } catch (_) { return [x, y, z]; } };
      if (K.kind) U.halls[K.kind] = [post(-2, b0 + 1, -6), post(2, b0 + 1, -5)];
      for (const z of [-8, -7]) { door(KX1, b0 + 1, z, 3); B(KX1, b0 + 3, z, DBK); B(KX1 + 1, b0, z, DBK); B(IX1, b0 + 1, z, 0); B(IX1, b0 + 2, z, 0); }

      /* ---- upper floor (F1+1 .. F2-1) ---- */
      const U1 = F1 + 1, UT = F2 - 1;
      for (let z = -9; z <= -1; z++) B(-6, U1, z, FEN); for (const x of [-8, -7]) B(x, U1, IZ1, FEN);                      // stairwell rail
      // timber-framed partition along the corridor: posts, plank infill, head beam, two doors
      for (let z = IZ0; z <= IZ1; z++) for (let y = U1; y <= UT; y++) B(-3, y, z, (z % 3 === 0 || y === UT) ? DW : PL);
      door(-3, U1, -8, 3); door(-3, U1, -2, 3);
      // cross partition between the bedchamber and the armoury / store, and between those two
      for (let x = -2; x <= IX1; x++) for (let y = U1; y <= UT; y++) B(x, y, -6, (x % 3 === 0 || y === UT) ? DW : PL);
      for (let z = -5; z <= IZ1; z++) for (let y = U1; y <= UT; y++) B(4, y, z, (y === UT || z === -5 || z === IZ1) ? DW : PL);
      B(4, U1, -3, 0); B(4, U1 + 1, -3, 0);
      // bedchamber: four-poster bed with a tester, chest at the foot, wardrobe, shelves, desk and chair, rug, hanging
      for (const x of [2, 3]) { B(x, U1, -11, BED); meta(x, U1, -11, {face: 0, bed: 'foot'}); B(x, U1, IZ0, BED); meta(x, U1, IZ0, {face: 0, bed: 'head'}); }
      for (const [x, z] of [[1, IZ0], [4, IZ0], [1, -10], [4, -10]]) for (let y = U1; y <= U1 + 2; y++) B(x, y, z, FEN);
      for (let x = 1; x <= 4; x++) for (let z = IZ0; z <= -10; z++) B(x, U1 + 3, z, (x === 1 || x === 4 || z === -10 || z === IZ0) ? DW : PL);
      chest(2, U1, -10, 2, [[I.WOOL || WL, 2]]);
      for (let x = 1; x <= 5; x++) for (let z = -11; z <= -8; z++) if (G(x, F1, z) === FLR) B(x, F1, z, RCP);
      for (const x of [7, 8]) { for (let y = U1; y <= U1 + 2; y++) B(x, y, IZ0, PL); B(x, U1 + 3, IZ0, DW); }               // wardrobe
      B(IX1, U1, -8, BSH); B(IX1, U1 + 1, -8, BSH); B(IX1, U1, -7, BSH);
      B(6, U1, -8, DW); stair(6, U1, -9);                                                        // desk and chair
      for (let y = U1 + 1; y <= U1 + 3; y++) B(-2, y, -10, TAP);
      B(IX1, U1 + 2, -10, DBK); for (const z of [-11, -9]) for (let y = U1 + 3; y <= U1 + 4; y++) B(IX1, y, z, DBK);      // window embrasure
      for (let x = -2; x <= IX1; x++) B(x, UT, -9, DW);                                                                 // ceiling beam
      torch(-2, U1 + 2, -7, -1, 0); torch(IX1, U1 + 2, -11, 1, 0);
      // armoury: weapon racks (rail over fence uprights) on two walls, armour stands, barrels, a chest of arms
      for (let x = -2; x <= 3; x++) { B(x, U1 + 2, IZ1, DW); if ((x & 1) === 0) { B(x, U1, IZ1, FEN); B(x, U1 + 1, IZ1, FEN); } }
      for (let x = -1; x <= 3; x++) { B(x, U1 + 2, -5, DW); if (x & 1) { B(x, U1, -5, FEN); B(x, U1 + 1, -5, FEN); } }
      for (const x of [0, 2]) { B(x, U1, -3, FEN); B(x, U1 + 1, -3, IRB); B(x, U1 + 2, -3, FEN); }                       // armour stands
      barrel(3, U1, -4, 1); barrel(3, U1, -1, 2);
      chest(-2, U1, -4, 1, [[I.ISWORD || ING, 1], [ING, 4]]);
      torch(-2, U1 + 3, -1, -1, 0);
      // store room: barrels in tiers, sacks, crates, shelves, a hanging lantern
      for (let x = 5; x <= 7; x++) barrel(x, U1, IZ1, x === 7 ? 1 : 2);
      B(6, U1, -1, WL); B(7, U1, -1, WL); B(7, U1 + 1, -1, WL);
      B(5, U1, -5, PL); B(5, U1 + 1, -5, PL); B(6, U1, -5, PL); B(7, U1, -5, BSH); B(7, U1 + 1, -5, BSH);
      chest(5, U1, -1, 2, [[ING, 2]]);
      lamp(6, UT - 1, -3, 1);
      // garret stair from the corridor (one wide at x -5, rising toward -z), rail round its well
      if (attic) { for (let k2 = 0; k2 <= F2 - U1; k2++) { const z = -1 - k2, y = U1 + k2; stair(-5, y, z); for (let yy = U1; yy < y; yy++) B(-5, yy, z, PL); if (y < F2) B(-5, F2, z, 0); }
        for (let z = -1 - (F2 - U1) + 1; z <= -1; z++) B(-4, F2 + 1, z, FEN); }
      /* ---- garret under king-post roof trusses: crates, barrels, sacks, chests, lanterns ---- */
      if (attic) { const A1 = F2 + 1, TB = Math.min(F2 + 5, RF - 3), RS = RF - 1 - TB;
        for (const tz of [-11, -7, -3]) { for (let x = IX0; x <= IX1; x++) B(x, TB, tz, DW);
          for (let y = TB + 1; y < RF; y++) B(0, y, tz, DW);
          for (let a = 1; a <= 8; a++) { const y = TB + Math.round((8 - a) * RS / 8); if (y > TB) { B(a, y, tz, DW); B(-a, y, tz, DW); } }
          for (const x of [-4, 4]) B(x, TB + 1, tz, DW); }
        for (let z = IZ0; z <= IZ1; z++) B(0, RF - 1, z, DW);
        for (const [x, z, h] of [[-7, IZ0, 2], [-6, IZ0, 1], [-7, -11, 1], [6, IZ0, 2], [7, IZ0, 1], [6, -11, 1], [-7, IZ1, 1], [-6, IZ1, 2]]) for (let q = 0; q < h; q++) B(x, A1 + q, z, PL);
        barrel(2, A1, IZ0, 2); barrel(3, A1, IZ0, 1); barrel(-2, A1, IZ0, 1);
        B(5, A1, -1, WL); B(6, A1, -1, WL); B(6, A1, IZ1, WL);
        chest(3, A1, IZ1, 2, [[ING, 2]]);
        lamp(-3, TB - 1, -7, 0); lamp(3, TB - 1, -7, 0); lamp(0, TB - 1, -3, 0); }
          // chimney stack from the hall fireplace up through the store room and the garret
      for (let z = -5; z <= -3; z++) for (let y = F1; y <= RF + 3; y++) B(8, y, z, st(8, y, z));
    }

    /* ---- 3) gatehouse in front of the keep: x -6..6, z 2..9; arch, dark wooden portcullis, banners either side ---- */
    const GX0 = -9, GX1 = 9, GZ0 = 2, GZ1 = 9, GH = Math.max(14, Y(16));   // lower than before so the keep rises well clear of it
    for (let x = GX0; x <= GX1; x++) for (let z = GZ0; z <= GZ1; z++) { const e = x === GX0 || x === GX1 || z === GZ0 || z === GZ1; for (let y = b0; y <= b0 + GH; y++) B(x, y, z, e ? st(x, y, z) : ((y - b0) % 7 === 0 && y > b0 ? FLR : 0)); }
    // gatehouse battlements: machicolation brackets, a parapet corbelled out, deep two-high merlons with wide crenels
    for (let x = GX0 - 1; x <= GX1 + 1; x++) for (let z = GZ0; z <= GZ1 + 1; z++) { if (!(x === GX0 - 1 || x === GX1 + 1 || z === GZ1 + 1)) continue;
      if (((x + z) & 1) === 0) B(x, b0 + GH - 1, z, st(x, b0 + GH - 1, z)); B(x, b0 + GH, z, st(x, b0 + GH, z));
      if ((((x + z) % 3) + 3) % 3 !== 2) for (let y = b0 + GH + 1; y <= b0 + GH + 4; y++) B(x, y, z, st(x, y, z)); }
    // stepped buttresses on the gatehouse front corners
    for (const bx of [GX0, GX1]) for (let y = b0 - 1; y <= b0 + Y(10); y++) { const o = y < b0 + Y(4) ? 2 : 1; for (let q = 1; q <= o; q++) B(bx, y, GZ1 + q, st(bx, y, GZ1 + q)); }   // 1 wide so the banners stay clear
    // string course across the front between the arch and the windows
    for (let x = GX0; x <= GX1; x++) B(x, b0 + 12, GZ1 + 1, st(x, b0 + 12, GZ1 + 1));
    // square corner turrets on the gatehouse, a little higher
    for (const tx of [GX0 - 1, GX1 - 2]) { box(tx, b0 + GH, GZ1 - 2, tx + 3, b0 + GH + 5, GZ1 + 1, st); k.crenR(tx, GZ1 - 2, tx + 3, GZ1 + 1, b0 + GH + 6, st); k.crenR(tx, GZ1 - 2, tx + 3, GZ1 + 1, b0 + GH + 7, st); }
    for (const x of [-2, 2]) { win(x, b0 + GH - 2, GZ1); win(x, b0 + GH - 3, GZ1); }
    for (const x of [-7, 7]) for (let y = b0 + GH - 4; y <= b0 + GH - 2; y++) win(x, y, GZ1);   // arrow slits
    const arch = (x, y) => { const ax = Math.abs(x); return ax <= 2 ? y <= 10 : ax === 3 ? y <= 9 : ax === 4 ? y <= 7 : false; };   // wider, taller arch
    for (let x = -4; x <= 4; x++) for (let y = 0; y <= 10; y++) if (arch(x, y)) for (let z = GZ0 - 1; z <= GZ1 + 2; z++) B(x, b0 + y, z, 0);
    for (let x = -5; x <= 5; x++) for (let y = 0; y <= 11; y++) if (!arch(x, y) && (arch(x - 1, y) || arch(x + 1, y) || arch(x, y - 1))) { B(x, b0 + y, GZ1, DBK); B(x, b0 + y, GZ1 + 1, DBK); B(x, b0 + y, GZ1 + 2, DBK); }   // deep voussoir ring
    // portcullis: dark timber lattice in the arch, solid dark wood doors just behind it
    for (let x = -4; x <= 4; x++) for (let y = 6; y <= 10; y++) if (arch(x, y) && (((x + 4) % 2 === 0) || (y >= 7 && y % 3 === 0))) B(x, b0 + y, GZ1, DW2);   // raised: lattice in the top, teeth hanging
    /* GLX-SKCASTLE pass 5: walk-in entrance. Vaulted passage under the arch, lamps in the side walls, cobble floor, step at the mouth */
    const COB = id('COBBLE', 12), LMP = id('LAMP', 161), STB = 164, DOOR = id('DOOR', 65), DTOP = id('DOORTOP', 66), TOR = id('TORCH', 67);
    const meta = (x, y, z, m) => { try { if (K.meta) K.meta(x, y, z, m); } catch (_) {} };
    const door = (x, y, z, f) => { B(x, y, z, DOOR); B(x, y + 1, z, DTOP); meta(x, y, z, {face: f}); };
    const torch = (x, y, z, dx, dz) => { B(x, y, z, TOR); meta(x, y, z, {face: 0, wall: [dx, dz]}); };
    for (let z = GZ0; z <= GZ1 - 1; z++) for (let x = -5; x <= 5; x++) for (let y = 1; y <= 11; y++) if (!arch(x, y)) B(x, b0 + y, z, st(x, b0 + y, z));
    for (let z = GZ0; z <= GZ1 + 1; z++) for (let x = -4; x <= 4; x++) B(x, b0, z, z === GZ1 + 1 ? STB : (hh(x, 2, z, 6) < 0.6 ? COB : DCB));
    for (let x = -4; x <= 4; x++) meta(x, b0, GZ1 + 1, {face: 0});
    for (const x of [-5, 5]) for (const z of [GZ0 + 1, GZ0 + 4]) B(x, b0 + 4, z, LMP);
    // tartan banners: crimson + red sett, green and black lines, gold heading bar
    const RB = id('HELLBRICK', 235), RC = id('RTILE', 221), LF = id('LEAVES', 9), BKK = id('DARKSTONE', 248), GD = id('WOOLYELLOW', 72);
    const banner = (x0, ytop, z, L, W) => { W = W || 3; for (let x = x0; x <= x0 + W - 1; x++) for (let y = ytop - L + 1; y <= ytop; y++) { const r = ytop - y, c = x - x0;   // tartan, W wide
      if (r === L - 1 && c === 1) continue;                                                     // swallow-tail notch at the foot
      B(x, y, z, r === 0 ? GD : (r % 4 === 2) ? (c === 1 ? BKK : LF) : (c === 1 && r % 4 === 0) ? LF : ((r + c) & 1 ? RB : RC)); } };
    banner(-8, b0 + GH - 2, GZ1 + 1, GH - 4, 3); banner(6, b0 + GH - 2, GZ1 + 1, GH - 4, 3);
    try { K.lamp(-5, b0 + 1, GZ1 + 3, -1, {}); K.lamp(5, b0 + 1, GZ1 + 3, -1, {}); } catch (_) {}
    // keep front wall rebuilt across the passage end, with a triple door into the great hall
    for (let x = -4; x <= 4; x++) for (let y = 1; y <= 10; y++) B(x, b0 + y, KZ1, st(x, b0 + y, KZ1));
    for (let x = -1; x <= 1; x++) { door(x, b0 + 1, KZ1, 2); B(x, b0 + 3, KZ1, DBK); }
    for (let x = -4; x <= 4; x++) B(x, b0, KZ1, DBK);   // threshold under the doors (the arch clearing had left a dip there)
    torch(-4, b0 + 3, GZ0, 0, -1); torch(4, b0 + 3, GZ0, 0, -1);

    /* ---- 4) long crenellated wall to the right, to a round corner tower; back wall closes the bailey ---- */
    const CW = Y(11), wall = (x0, z0, x1, z1, h, outZ) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0));
      for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), z = Math.round(z0 + (z1 - z0) * i / n);
        for (let t = 0; t <= 1; t++) { const xx = x1 === x0 ? x + t : x, zz = x1 === x0 ? z : z - t; for (let y = b0; y <= b0 + h; y++) B(xx, y, zz, st(xx, y, zz)); }
        const ox = x1 === x0 ? x + (outZ || 0) : x, oz = x1 === x0 ? z : z + (outZ || 1);
        B(ox, b0 + h, oz, st(ox, b0 + h, oz)); if ((i & 1) === 0) B(ox, b0 + h - 1, oz, st(ox, b0 + h - 1, oz));   // machicolation brackets
        if (i % 5 === 2) for (let y = b0 - 1; y <= b0 + h - 4; y++) B(ox, y, oz, st(ox, y, oz));                                   // buttress
        if ((i & 1) === 0) { B(ox, b0 + h + 1, oz, st(ox, b0 + h + 1, oz)); B(ox, b0 + h + 2, oz, st(ox, b0 + h + 2, oz)); B(x1 === x0 ? x - 1 : x, b0 + h + 1, x1 === x0 ? z : z - 2, st(x, b0 + h + 1, z)); } } };
    wall(GX1 + 1, 6, 22, 6, CW, 1);
    for (let x = 10; x <= 20; x += 5) { win(x, b0 + 5, 7); win(x, b0 + 6, 7); }
    banner(13, b0 + Y(10), 8, Y(8), 3);
    const RTX = 24, RTZ = 6, RTR = 4.3, RTH = Y(22);
    k.rtower(RTX, RTZ, RTR, b0 - 2, b0 + RTH, st, FLR); k.ring(RTX, RTZ, RTR + 0.9, RTR - 0.3, b0 + RTH, st); crenC(RTX, RTZ, RTR + 0.9, b0 + RTH + 1, st);
    { const R2 = (RTR + 0.9) * (RTR + 0.9); for (let a = -6; a <= 6; a++) for (let q = -6; q <= 6; q++) { const d = a * a + q * q; if (d <= R2 && d > RTR * RTR && ((a + q) & 1) === 0) B(RTX + a, b0 + RTH - 1, RTZ + q, st(RTX + a, b0 + RTH - 1, RTZ + q)); } }   // machicolation brackets
    k.ring(RTX, RTZ, RTR + 0.2, RTR - 1.2, b0 + Y(10), st);                                                                      // string course
    { const top = cone(RTX, RTZ, RTR - 0.1, b0 + RTH + 1, Y(11), roof); B(RTX, top, RTZ, BAR); B(RTX, top + 1, RTZ, BAR); }      // conical cap
    for (let y = b0 + 4; y <= b0 + RTH - 3; y += 5) { win(RTX, y, RTZ + 4); win(RTX + 4, y, RTZ); win(RTX - 3, y, RTZ + 3); }
    wall(24, 2, 24, -12, Y(9), 1); wall(10, -13, 23, -13, Y(9), -1);
    // low wall stepping down the hill to the left, with a small round turret
    for (let x = -15; x <= GX0 - 1; x++) { const h = Y(8) - Math.max(0, Math.floor((GX0 - 1 - x) / 4)); for (let z = 5; z <= 6; z++) for (let y = b0; y <= b0 + h; y++) B(x, y, z, st(x, y, z)); if ((x & 1) === 0) B(x, b0 + h + 1, 6, st(x, b0 + h + 1, 6)); }
    k.rtower(-16, 5, 2.6, b0 - 3, b0 + Y(10), st, 0); crenC(-16, 5, 3.4, b0 + Y(10) + 1, st); k.ring(-16, 5, 3.4, 2.3, b0 + Y(10), st);
    // stair up to the curtain wall walk from the bailey
    for (let k2 = 0; k2 <= CW; k2++) { const x = 11 + k2; for (let y = b0; y < b0 + k2; y++) B(x, y, 4, st(x, y, 4)); B(x, b0 + k2, 4, 164); try { if (K.meta) K.meta(x, b0 + k2, 4, {face: 3}); } catch (_) {} }
    // bailey floor
    for (let x = GX1 + 1; x <= 23; x++) for (let z = -12; z <= 5; z++) if (!G(x, b0, z)) B(x, b0 - 1, z, hh(x, 1, z) < 0.6 ? GRS : DCB);
    try { K.chest(-6, b0 + 1, -10, 2, [[IT.IRONINGOT, 6], [IT.DIAMOND, 3]]); } catch (_) {}

    /* ---- 5) cobble path climbing the terraces to the gate, bending down to the left ---- */
    for (let z = GZ1 + 2; z <= GZ1 + 24; z++) { const off = z <= GZ1 + 6 ? 0 : -Math.round((z - GZ1 - 6) * 0.6), w = z <= GZ1 + 6 ? 2 : 1;
      for (let x = off - w; x <= off + w; x++) { let t = -1; for (let y = P + 1; y >= -2; y--) { const b = G(x, y, z); if (b && b !== GRS && b !== HE) { t = y; break; } if (b === GRS || b === HE) { t = y; break; } }
        const ty = Math.min(t, P - 1 - Math.floor((z - GZ1 - 1) / 2)); if (ty < -1) continue;
        for (let y = -1; y <= ty; y++) B(x, y, z, y === ty ? (hh(x, 2, z, 8) < 0.55 ? id('COBBLE', 12) : id('GRAVEL', 202)) : rock(x, y, z)); for (let y = ty + 1; y <= P + 2; y++) B(x, y, z, 0); } }
    // a wee lochan below the hill to the front left
    for (let a = -7; a <= 7; a++) for (let q = -4; q <= 4; q++) { if (a * a / 49 + q * q / 16 > 1) continue; const x = -22 + a, z = 26 + q; for (let y = 0; y <= 4; y++) B(x, y, z, 0); B(x, -1, z, WA); B(x, -2, z, WA); B(x, -3, z, DCB); }

    /* ---- 6) dark Scots pines: behind the castle and down both flanks, narrow tiered cones on dark trunks ---- */
    const pines = [[-22, -6], [-24, 3], [-20, 12], [-27, -14], [-14, -22], [-5, -23], [4, -24], [14, -22], [22, -20], [31, -12], [33, 0], [32, 12], [-30, 8], [-32, -4], [27, 18], [-12, -27], [9, -29], [20, -27], [-26, 18], [36, 6], [-18, -18], [30, -22]];
    for (let i = 0; i < pines.length; i++) { const [x, z] = pines[i]; let ty = -2; for (let y = P + 2; y >= -2; y--) if (G(x, y, z)) { ty = y; break; } if (G(x, ty + 1, z)) continue;
      pineCone(K, x, z, ty + 1, Y(17) + ((hh(x, 1, z) * 8) | 0), PLOG, PLF, PLF2); }
    return {top: b0 + Y(39) + Y(15) + 2};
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
  const isClan = U.isClan = (kind) => kind === 'human' || kind === 'clanIre' || kind === 'clanEA';   // C151 grid castle + the two GB6 map castles
  U.owns = (kind) => on() && ((isClan(kind) && SCOPE.clan) || (kind === 'mossy' && SCOPE.mossy) || (kind === 'black' && SCOPE.black));
  U.designs = {clan: designClan, mossy: designSkeleton, black: designBlackSK};

  /* ---------- GLX-SKCASTLE interior pass: model keeper ----------
     The map castles stand outside the base world grid (W x D). Out there the far-chunk mesher (GLX-C324) draws the cubes
     but throws away each chunk's entity list, so torches, lamps, fences, railings, chests, doors, furnaces, beds and
     cauldrons had no model at all (GLX-C398 only covers deep, y < 0, blocks). The keeper puts one extra entry into the
     game's own chunkLists holding the recorded castle blocks that still stand (checked with getB) while you are within
     64 blocks of a castle, and runs the game's own entity sync (syncCauldrons / syncEntities, which also drives the fence,
     lamp and railing models) only when that set changes. The models are the normal ones, so opening doors and chests,
     torch light and breaking blocks all work as usual. Checked twice a second, only near a castle. Off: __noClansman. */
  function ENT_IDS() { return [id('TORCH', 67), id('LAMP', 161), id('FENCE', 162), id('RAILING', 163), id('LPOST', 160), 226, id('CHEST', 64), id('DOOR', 65),
    id('FURNACE', 14), id('BED', 19), id('CAULDRON', 18)]; }
  const EKEY = 'skc-models'; let eSig = '', eLive = null;
  function resyncEnts() { const all = {}, TS = [id('CAULDRON', 18), id('CHEST', 64), id('DOOR', 65), id('TORCH', 67), id('TV', 120), id('REDORE', 91), id('FURNACE', 14), id('BED', 19)];
    for (const L of chunkLists.values()) for (const t of TS) if (L[t]) (all[t] || (all[t] = [])).push(...L[t]);
    try { if (typeof syncCauldrons === 'function') syncCauldrons(all[TS[0]] || []); } catch (e) { ERR('cau', e); }
    try { syncEntities(all); } catch (e) { ERR('sync', e); } U.syncs = (U.syncs || 0) + 1; }
  function entKeep() {
    if (typeof chunkLists === 'undefined' || typeof syncEntities !== 'function' || typeof P === 'undefined' || typeof getB !== 'function') return;
    const OS = WIN.__gb6 && WIN.__gb6.OS, L = {}, SP = ENT_IDS(); let n = 0, near = '';
    if (on() && OS) for (const k in U.ents) { const S = OS[k], R = U.ents[k]; if (!S || !R || Math.hypot(P.x - S.X, P.z - S.Z) > 64) continue; near += k;
      for (const q of R) { const x = S.X + q[0], y = S.gy + q[1], z = S.Z + q[2]; let b = 0; try { b = getB(x, y, z); } catch (_) {} if (!SP.includes(b)) continue; (L[b] || (L[b] = [])).push(x, y, z); n++; } }
    const sig = near + ':' + n + ':' + Object.keys(L).map(t => t + '=' + L[t].length).join(','), cur = chunkLists.get(EKEY);
    if (sig === eSig && (n ? cur === eLive : !cur)) return;
    eSig = sig; U.entN = n; if (n) { eLive = L; chunkLists.set(EKEY, L); } else { eLive = null; chunkLists.delete(EKEY); }
    resyncEnts(); }
  U.entKeep = entKeep;

  /* ---------- plug into GB6: its design table is looked up at build time ---------- */
  try { const G6 = WIN.__gb6; if (G6 && G6.designs) { const d0 = Object.assign({}, G6.designs); U.d0 = d0;
      G6.designs.clan = function (K) { if (on() && SCOPE.clan && isClan(K.kind)) { try { return designClan(K); } catch (e) { ERR('clan', e); } } return d0.clan.apply(this, arguments); };
      G6.designs.mossy = function (K) { if (on() && SCOPE.mossy) { try { return designSkeleton(K); } catch (e) { ERR('mossy', e); } } return d0.mossy.apply(this, arguments); };
      G6.designs.black = function (K, H0) { if (on() && SCOPE.black) { try { return designBlackSK(K, H0); } catch (e) { ERR('black', e); } } return d0.black.apply(this, arguments); };
      if (SCOPE.black) G6.headBlack = () => on() ? 40 : 31;
      U.hooks++; } } catch (e) { ERR('gb6', e); }

  /* ---------- GLX-SKCASTLE pass 5: two clansmen keep the great hall of each map clan castle ----------
     The game's own clansman (spawnMob('clansman'): kilt, cyan eyes, own hair, normal friendly folk brain) is spawned
     at the two hall posts recorded by designClan, once per castle per session; mobs are not saved, so a reload never
     doubles them. They count toward the GB6 cap of 6 for that castle (same home), so no extra mobs overall.
     Unless angered or fighting they stay within a few blocks of their post (a soft leash, no pathfinding).
     Cheap: one check every half second, only within 64 blocks of the castle. Off with the rest: __noClansman. */
  const HK = {}; let hT = 0;
  const hallKey = k => { try { return (current && current.id) + ':' + k; } catch (_) { return k; } };
  function hall(dt) { hT -= dt; if (hT > 0) return; hT = 0.5;
    if (!on() || typeof mobs === 'undefined' || typeof P === 'undefined' || typeof spawnMob !== 'function') return;
    const OS = WIN.__gb6 && WIN.__gb6.OS; if (!OS) return;
    for (const k of ['clanIre', 'clanEA']) { const S = OS[k], posts = U.halls[k]; if (!S || !posts) continue;
      if (Math.hypot(P.x - S.X, P.z - S.Z) > 64) continue;
      const mine = mobs.filter(a => a && a.skcHall === k && a.hp > 0 && a.g);
      for (const a of mine) { const q = posts[a.skcPost]; if (!q) continue; const tx = S.X + q[0] + 0.5, tz = S.Z + q[2] + 0.5, p = a.g.position, d = Math.hypot(p.x - tx, p.z - tz);
        if (d > 3 && !(a.mad > 0) && !(a.angryT > 0) && !a.tgt && Math.abs(p.y - (S.gy + q[1])) < 3) { const f = 3 / d; p.x = tx + (p.x - tx) * f; p.z = tz + (p.z - tz) * f; a.wp = null; } }
      const st = HK[hallKey(k)] = HK[hallKey(k)] || {n: 0, lost: {}};
      for (let i = 0; i < posts.length; i++) { if (mine.some(a => a.skcPost === i)) continue;
        if (st.lost[i]) continue;   // killed: not replaced this session (a despawned one comes back when you return)
        const q = posts[i], x = S.X + q[0], y = S.gy + q[1], z = S.Z + q[2];
        try { if (!getB(x, y - 1, z) || getB(x, y, z) || getB(x, y + 1, z)) continue; } catch (_) { continue; }   // hall not stamped in yet
        let m = null; try { WIN.__egg = true; WIN.__eggSpot = [x + 0.5, y, z + 0.5, x, z]; m = spawnMob('clansman'); } catch (e) { ERR('hall', e); } finally { WIN.__egg = false; WIN.__eggSpot = null; }
        if (!m) break; try { m.g.position.set(x + 0.5, y, z + 0.5); } catch (_) {}
        m.home = [S.X, S.Z]; m.kind = 'clansman'; m.shaded = true; m.skcHall = k; m.skcPost = i; st.n++; U.hallN++; } } }
  U.hall = hall;
  /* the stock despawn pass drops unnamed mobs you have not looked at for 10 s; the hall pair is kept while you are within 96 blocks */
  if (typeof despawnPass === 'function') try { const dp = despawnPass; despawnPass = function () { const keep = [];
      try { for (let i = mobs.length - 1; i >= 0; i--) { const a = mobs[i]; if (a && a.skcHall && a.g && Math.hypot(a.g.position.x - P.x, a.g.position.z - P.z) < 96) { keep.push(a); mobs.splice(i, 1); } } } catch (_) {}
      try { return dp.apply(this, arguments); } finally { for (const a of keep) mobs.push(a); } }; } catch (e) { ERR('dp', e); }
  if (typeof killMob === 'function') try { const km = killMob; killMob = function (a) { try { if (a && a.skcHall) { const st = HK[hallKey(a.skcHall)]; if (st) st.lost[a.skcPost] = 1; } } catch (_) {} return km.apply(this, arguments); }; } catch (e) { ERR('km', e); }
  let eT = 0;
  if (typeof updateMobs === 'function') try { const um = updateMobs; updateMobs = function (dt) { const r = um.apply(this, arguments); try { if (!WIN.__noClansmanHall) hall(+dt || 0.016); } catch (e) { ERR('hall', e); } try { eT -= (+dt || 0.016); if (eT <= 0) { eT = 0.5; entKeep(); } } catch (e) { ERR('ents', e); } return r; }; } catch (e) { ERR('um', e); }
})(typeof window !== 'undefined' ? window : this);
