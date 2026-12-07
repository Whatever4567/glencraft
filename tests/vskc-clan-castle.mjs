// GLX-SKCASTLE (Sculpter): Clansman castle rebuilt from Frankie's reference art, one castle at a time.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, fs.existsSync(path.join(root, 'game.html')) ? 'game.html' : 'index.html'), 'utf8');   // the game moved to game.html (index.html is the lobby)
let n = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++n) + ' ' + l); };
const END = "})(typeof window !== 'undefined' ? window : this);";
const a = html.indexOf('GLX-SKCASTLE (Sculpter)'), b = html.indexOf(END, a);
ok(a > 0 && b > a, 'GLX-SKCASTLE block is inlined');
const src = html.slice(html.lastIndexOf('/*', a), b + END.length);
ok(html.indexOf('GLX-CASTLE1437 (t1437)') < a && html.indexOf('const U = WIN.__gb6') < a, 'runs after GB6 and CASTLE1437');
ok(src.includes('WIN.__noClansman') && src.includes('noClansman=1'), 'new look sits behind window.__noClansman');
ok(/SCOPE = U\.scope = \{clan: 1, mossy: 0, black: 0\}/.test(src), 'only the Clansman castle is switched on');
ok(src.includes('current.skc = 1') && src.includes('d.skc = 1') && src.includes('current.skc = !!d.skc'), 'new/Reset worlds only; flag saved, old saves keep their castle');
ok(html.includes('fresh(K, (U.designs && U.designs.clan) || designClan)') && html.includes('U.B.human = function'), 'GB6 clan build goes through the design table; C151 and GB6 builders kept');
ok(html.includes("__skc.owns(c[0])") && html.includes("c[0] === 'clanIre' || c[0] === 'clanEA') && WIN.__skc") && html.includes('dressHuman(c)'), 'CASTLE1437 does not re-dress the rebuilt clan castle; old dresser kept');
ok(src.includes('tartan') && src.includes('portcullis') && src.includes('HEATHER') && src.includes('pineCone') && src.includes('WATER') && src.includes('hill('), 'tartan banners, dark wood portcullis, heather tufts, tiered pines, stepped hill and lochan');
ok(src.includes("id('BLOSSOM', 134)") && src.includes("id('THISTLE', 16)") && !/CLANCOBBLE|CLANTARTAN|__noClanMat/.test(src), 'heather clumps use the existing purple blossom bush and thistle; no new blocks or textures');
ok(html.includes('"v":"v1.2.165"'), 'patch note entry');
ok(html.includes(': ((U.designs && U.designs.clan) || designClan)(K)) || {};'), 'GB6 map clan castles (Ireland, East Anglia) are built through the design table, not the old design directly');
ok(/isClan = U\.isClan = \(kind\) => kind === 'human' \|\| kind === 'clanIre' \|\| kind === 'clanEA'/.test(src), 'all three clan castle kinds use the new design');
const blocks = new Map();
const T = {}; let id = 301; for (const k of ['STONEBRICK','COBBLE','STONE','MOSSYBRICK','GRAVEL','WSTONE','SLATE','DEEPSLATE','RAILING','ROTPLANKS','PLANKS','DSBRICK','DSCOBBLE','BLACKSTONE','ECHOSLATE','TAPESTRY','HELLBRICK','RTILE','LEAVES','DARKSTONE','WOOLYELLOW','HEATHER','GRASS','FERN','TALLGRASS','PINELOG','PINELEAVES','WATER','BASALT','ALDERLOG','ROTLOG','YEWLEAVES','DIRT','COBBLE']) T[k] = id++;
const win = {}; const ctx = vm.createContext({window: win, T, H: 128, IT: {}, location: {search: ''}, Math, Set, Map, String, Object, Uint8Array});
vm.runInContext(src.replace(/try \{ const gen = generate[\s\S]*?catch \(e\) \{ ERR\('ap', e\); \}/, ''), ctx);
const K = {cx: 600, cz: 830, gy: 60, B: (x, y, z, v) => blocks.set(x + ',' + y + ',' + z, v), G: (x, y, z) => blocks.get(x + ',' + y + ',' + z) || 0, lamp() {}, chest() {}, door() {}, wp: (x, y, z) => [600 + x, y, 830 + z]};
win.__skc.designs.clan(K);
let solid = 0; for (const v of blocks.values()) if (v) solid++;
console.log('  clan blocks', solid, 'err', win.__skc.err);
ok(!win.__skc.err && solid > 8000 && solid < 60000, 'clan design builds without errors in a phone-cheap block budget');
// ---- pass 5: walk-in entrance, great hall, two hall clansmen ----
const b2 = new Map(), mt = new Map();
const K2 = {cx: 2449, cz: 3842, gy: 48, kind: 'clanEA', B: (x, y, z, v) => b2.set(x + ',' + y + ',' + z, v), G: (x, y, z) => b2.get(x + ',' + y + ',' + z) || 0, meta: (x, y, z, m) => mt.set(x + ',' + y + ',' + z, m), lamp() {}, chest() {}, wp: (x, y, z) => [2449 + x, 48 + y, 3842 + z]};
win.__skc.designs.clan(K2);
const g2 = (x, y, z) => b2.get(x + ',' + y + ',' + z) || 0, b0 = 9;
let clear = true; for (let z = 2; z <= 13; z++) for (let x = -3; x <= 3; x++) for (let y = 1; y <= 4; y++) if (g2(x, b0 + y, z)) clear = false;
ok(clear && g2(0, b0, 5) && g2(0, b0 + 9, 13), 'walk-in passage under the gatehouse arch: clear 4 high, cobble floor, raised portcullis in the top of the arch');
ok([-1, 0, 1].every(x => g2(x, b0 + 1, 1) === (T.DOOR || 65) && g2(x, b0 + 2, 1) === (T.DOORTOP || 66) && mt.get(x + ',' + (b0 + 1) + ',1')), 'triple door from the passage into the great hall (existing door block, facing set)');
let hall = 0; for (let x = -7; x <= 7; x++) for (let z = -10; z <= -1; z++) for (let y = 2; y <= 15; y++) if (!g2(x, b0 + y, z)) hall++;
ok(hall > 1500, 'great hall sixteen high inside the bigger keep (' + hall + ' open cells in the nave)');
const vals = [...b2.values()]; const has = v => vals.includes(v);
const tid = (k, d) => T[k] !== undefined ? T[k] : d;
ok(has(tid('RCARPET', 221)) && has(tid('TAPESTRY', 222)) && has(tid('MAGMA', 208)) && has(164) && has(tid('TORCH', 67)) && has(tid('LAMP', 161)), 'castle dressed with existing blocks: red carpet, tapestry canvases, hearth embers, stairs, torches, lamps');
const posts = win.__skc.halls.clanEA;
ok(posts && posts.length === 2 && posts.every(q => g2(q[0], q[1] - 1, q[2]) && !g2(q[0], q[1], q[2]) && !g2(q[0], q[1] + 1, q[2]) && q[2] < 0 && q[2] > -13), 'two hall posts on the hall floor, standing room above');
ok(src.includes("spawnMob('clansman')") && src.includes('a.skcHall === k') && src.includes('st.lost[a.skcPost] = 1') && src.includes('mobs are not saved'), 'hall clansmen: the game clansman, once per castle, not replaced when killed, no duplicates on reload');
ok(src.includes("for (const k of ['clanIre', 'clanEA'])") && src.includes('if (!on() ||'), 'hall clansmen at both map clan castles, only when the new castle is on');
// ---- grand pass: every Clansman castle (both map castles and the in-world C151 keep) gets the bigger keep ----
ok(src.includes("if (K.kind === 'clanIre' || K.kind === 'clanEA' || K.kind === 'human') return designClanGrand(K);") && g2(15, b0 + 20, -20) && g2(-15, b0 + 20, -30) && !blocks.get('15,' + (b0 + 20) + ',-30'), 'grand keep (31 x 33) at the clan castles; a design call without a kind still gets the earlier keep');
{ const b3 = new Map(); const K3 = {cx: 700, cz: 1100, gy: 52, kind: 'human', B: (x, y, z, v) => b3.set(x + ',' + y + ',' + z, v), G: (x, y, z) => b3.has(x + ',' + y + ',' + z) ? b3.get(x + ',' + y + ',' + z) : (y < 52 ? 1 : 0), meta() {}, lamp() {}, chest() {}, door() {}, wp: (x, y, z) => [700 + x, 52 + y, 1100 + z]};   // C151 levels the plot at gy: solid ground below, air above
  win.__skc.ents.human = null; win.__skc.designs.clan(K3); const g3 = (x, y, z) => b3.get(x + ',' + y + ',' + z) || 0; let s3 = 0; for (const v of b3.values()) if (v) s3++;
  console.log('  in-world human keep blocks', s3, 'models', (win.__skc.ents.human || []).length);
  ok(!win.__skc.err && g3(15, b0 + 20, -20) && g3(-15, b0 + 20, -30) && s3 > 60000 && s3 <= 78600 && (win.__skc.ents.human || []).length <= 330, 'the in-world Clansman keep (C151 kind human, the one near spawn) is the grand keep too, inside the phone budget'); }
ok(src.includes('function islandKeep()') && src.includes('W !== ISL_W') && src.includes('g9PlaceCastles = function') && src.includes('Math.hypot(X - q[0], Z - q[1]) < 92') && src.includes("const c = ['human', X, Z]; C1.clearSite(c, gy, 34, 62);"), 'Creative/Test World island worlds (448) get the grand keep too, clear of spawn, only when the new look is on');
{ const DK = tid('DSBRICK', 228), IR = tid('IRONBLOCK', 74); let chim = false; for (let y = b0 + 36; y <= b0 + 80; y++) if (g2(-15, y, -15) === DK && g2(-15, y + 1, -15) === DK) chim = true;
  ok(src.includes('4b) exterior detail') && g2(16, b0, -15) && g2(16, b0 + 8, -13) === DK && g2(-16, b0 + 10, 10) && chim && g2(0, b0 + 9, 13) === IR && g2(0, b0 + 12, 13) === IR && g2(-2, b0 + 7, 13) === IR && !g2(0, b0 + 2, 13),
    'exterior detail: battered base, dark string course, flanking drum tower, gable chimney stack and iron-tied portcullis on the grand keep'); }
ok(!/BAR\);\s*}\s*\/\/ chimney/.test(src) && (win.__skc.ents.clanEA || []).length <= 330, 'exterior pass adds no model blocks (still within the 330 model budget)');
ok(html.includes("R = {human: (window.__skc && __skc.clearR && __skc.clearR('human')) || 22, mossy: 22, black: 23}") && src.includes("U.clearR = k => (on() && SCOPE.clan && k === 'human') ? 34 : 0;"), 'C151 clears a 34-block plot for the grand in-world keep only when the new castle is on (else 22 as before)');
ok(html.includes('sp = Object.assign({}, SPEC[k], (U.specFor && U.specFor(k)) || {})') && src.includes("G6.specFor = k => (on() && SCOPE.clan && (k === 'clanIre' || k === 'clanEA')) ? {RM: 54, CR: 32} : null;") && /const RMAX = 56/.test(html), 'GB6 raises a wider, longer mound under the bigger castle (RM 54 inside RMAX 56), only when the new castle is on');
{ let xs = [0, 0], zs = [0, 0], ym = 0, sol = 0; for (const [kk, v] of b2) { if (!v) continue; sol++; const [x, y, z] = kk.split(',').map(Number); xs = [Math.min(xs[0], x), Math.max(xs[1], x)]; zs = [Math.min(zs[0], z), Math.max(zs[1], z)]; ym = Math.max(ym, y); }
  console.log('  grand blocks', sol, 'x', xs, 'z', zs, 'top', ym);
  ok(xs[0] >= -56 && xs[1] <= 56 && zs[0] >= -56 && zs[1] <= 56 && ym <= 128 - 2 - 48 && sol < 240000, 'grand castle fits the map castle box (RMAX 56), under the world top, in its block budget'); }
// ---- grand interior, and the model keeper ----
{ const b3 = new Map(), m3 = new Map();
  const K3 = {cx: 2449, cz: 3842, gy: 48, kind: 'clanEA', B: (x, y, z, v) => b3.set(x + ',' + y + ',' + z, v), G: (x, y, z) => b3.get(x + ',' + y + ',' + z) || 0, meta: (x, y, z, m) => m3.set(x + ',' + y + ',' + z, m), lamp() {}, chest(x, y, z) { K3.B(x, y, z, 64); }, wp: (x, y, z) => [2449 + x, 48 + y, 3842 + z]};
  win.__skc.designs.clan(K3);
  const g = (x, y, z) => b3.get(x + ',' + y + ',' + z) || 0, mf = (x, y, z) => (m3.get(x + ',' + y + ',' + z) || {}).face;
  const CF = b0 - 6, M = b0 + 8, F1 = b0 + 17, F2 = b0 + 25, U1 = F1 + 1, DW = T.ALDERLOG || 8, FLR = DW, KH = 36 + 0, RF = b0 + Math.max(36, Math.round(44 * Math.max(0.6, Math.min(1, (77 - 13) / 70)))) - 2;
  const DBK = T.DSBRICK || 228, free = (x, y, z, n) => [...Array(n).keys()].every(q => !g(x, y + q, z));
  const inside = []; for (let x = -14; x <= 14; x++) for (let z = -30; z <= 0; z++) for (let y = CF; y <= RF; y++) inside.push([x, y, z, g(x, y, z)]);
  let cel = 0; for (const [x, y, z, v] of inside) if (y > CF && y < b0 && !v) cel++;
  ok(cel > 3000 && g(0, CF, -5) === T.DSTILE || (cel > 3000 && g(0, CF, -5) === 229), 'roomy vaulted cellar five high under the whole keep (' + cel + ' open cells)');
  ok([-27, -17].every(z => g(14, CF + 1, z) === 14 && mf(14, CF + 1, z) === 3) && g(10, CF + 1, -12) === 18 && g(10, CF + 1, -27) === 18 && g(5, CF + 1, -21) === 13 && [-23, -22, -21].every(z => g(14, CF, z) === 208 && g(13, CF + 1, z) === 162 && free(14, CF + 1, z, 2)), 'cellar kitchen: range hearth with embers behind a fence guard, two furnaces, two cauldrons, worktables');
  ok([0, 1, 2, 3, 4, 5].every(k => [-13, -12].every(x => g(x, CF + 1 + k, -9 - k) === 164 && mf(x, CF + 1 + k, -9 - k) === 0 && free(x, CF + 2 + k, -9 - k, 2))), 'cellar stair: two wide, six steps up into the west aisle, rising toward -z, headroom over every step');
  ok([...Array(8).keys()].every(k => [-3, -2, -1, 0, 1, 2, 3].every(x => g(x, b0 + 1 + k, -11 - k) === 164 && mf(x, b0 + 1 + k, -11 - k) === 0 && free(x, b0 + 2 + k, -11 - k, 2))) && [-3, 0, 3].every(x => g(x, M, -19)) && [-4, 4].every(x => g(x, b0 + 5, -14) === DBK), 'grand stair: seven wide, eight steps up the middle to the landing, stone balustrades, standing room over every step');
  ok(inside.every(([x, y, z, v]) => v !== 164 || mf(x, y, z) === 0), 'every stair block inside the keep faces 0 (the far-chunk mesher draws stairs as face 0, so drawn and walked steps match)');
  ok([-9, 9].every(x => [-3, -8, -13, -18].every(z => [...Array(15).keys()].every(q => g(x, b0 + 1 + q, z)) && g(x, b0 + 16, z) === DW)) && [-12, -6, 6, 12].every(x => g(x, b0 + 16, -8) === DW) && g(0, b0 + 16, -10) === DW && g(14, b0 + 15, -13) === DBK, 'two rows of four stone pillars under a timber-beamed ceiling, cross beams on wall corbels');
  ok([-1, 1].every(sx => g(sx * 12, M, -10) === FLR && g(sx * 11, M + 1, -10) === 162 && g(sx * 11, b0 + 3, -8) === DW && free(sx * 12, M + 1, -16, 3)) && g(0, M, -21) && g(6, M + 1, -19) === 162 && !g(0, M + 1, -19), 'side galleries on timber posts with railings, joined by a back gallery at the landing');
  ok([-1, 0, 1].every(x => g(x, M + 1, -23) === 65 && mf(x, M + 1, -23) === 2) && g(-1, M + 4, -23) === 63 && g(1, M + 6, -23) === 63 && g(0, M + 5, -23) === DBK && g(-2, M + 7, -23) === DBK, 'arched triple door off the landing with a tall mullioned window over it');
  ok([-14, 14].every(x => g(x, b0 + 15, -16) === T.WOOLYELLOW && g(x, b0 + 12, -14)) && g(-7, b0 + 14, 0) === T.WOOLYELLOW && [-7, -12, -17].every(z => g(11, M - 2, z) && free(12, b0 + 1, z + 1, 4)), 'tall tartan hangings on the walls and cloths between the gallery posts (walk-under height left)');
  ok([[-6, -4], [6, -4], [-6, -16], [6, -16]].every(([x, z]) => g(x, b0 + 1, z) === DBK && [2, 3, 4].every(q => g(x, b0 + 1 + q, z) === 74) && g(x - 1, b0 + 4, z) === 162) && [-6, 6].every(x => g(x, b0 + 4, -10) === T.WSTONE), 'knights in armour and stone statues on plinths');
  ok([[-3, -1], [3, -1], [-13, -3], [13, -21]].every(([x, z]) => g(x, b0 + 1, z) === 78 && g(x, b0 + 2, z) === T.LEAVES), 'potted plants');
  ok([-6, -15].every(z => g(0, b0 + 15, z) === 162 && g(2, b0 + 11, z) === 162 && g(2, b0 + 10, z) === 161 && g(0, b0 + 11, z) === 161), 'two big hanging chandeliers down the nave');
  ok(g(0, b0, -3) === 221 && g(-6, b0, -5) === 229 && g(-5, b0, -5) === 32 && g(-4, b0, -5) === 221 && g(0, M, -21) === 221 && g(-7, M, -21) === 32, 'layered rugs: red runner on a bordered rug, rugs in the aisles and on the landing');
  ok([-1, 0, 1].every(x => [-1, -3, -5, -7, -9, -10].every(z => free(x, b0 + 1, z, 3))), 'clear way from the triple door down the runner to the stair foot');
  ok([-7, 7].every(x => g(x, b0 + 1, -23) === 65) && g(-8, b0 + 2, -26) === 74 && g(-2, b0 + 1, -30) === 64 && g(14, b0 + 2, -26) === 223 && g(9, b0 + 3, -30) === DW, 'armoury (racks, armour stands, chest of arms) and store (barrels, shelves) behind the hall');
  ok(g(-11, M, -30) === 208 && g(-11, M + 1, -29) === 162 && g(5, M + 2, -30) === 223 && g(7, M + 1, -26) === DW && g(7, M + 1, -27) === 164, "the laird's solar off the landing: fireplace, bookshelves, desk and chair");
  ok([-14, 14].every(x => [...Array(9).keys()].every(k => g(x, M + 1 + k, -2 - k) === 164 && mf(x, M + 1 + k, -2 - k) === 0 && free(x, M + 2 + k, -2 - k, 2)) && !g(x, F1, -5) && g(x - Math.sign(x), U1, -5) === 162), 'gallery flights up each side wall to the upper floor, rail round the wells');
  ok([-7, 7].every(x => g(x, U1, -12) === 65) && g(0, U1, -9) === 65 && free(0, U1, -10, 3) && free(-10, U1, -11, 3), 'upper floor: corridor between the flights, doors to the bedchamber, library and long gallery');
  ok([7, 8].every(x => g(x, U1, -29) === 19 && (m3.get(x + ',' + U1 + ',-29') || {}).bed === 'head' && g(x, U1, -28) === 19 && (m3.get(x + ',' + U1 + ',-28') || {}).bed === 'foot' && g(x, U1, -27) === 64) && g(6, U1 + 2, -28) === 162 && g(14, U1 + 3, -20) === 223 && g(11, U1, -15) === 164 && g(11, U1, -14) === DW && g(12, U1 + 1, -14) === 161 && g(4, U1 + 3, -16) && g(4, F2 - 1, -20) === DW && g(2, U1 + 3, -13) === T.TAPESTRY && g(8, F2 - 3, -21) === 161, 'bedchamber: carved bed with a chest at the foot, tall bookshelves, desk and chair, pillars and beams, a picture, a chandelier');
  ok(g(-5, U1 + 4, -30) === 223 && g(-14, F1, -20) === 208 && g(-14, RF + 2, -20) && g(-8, U1, -23) === 164 && g(-7, U1, -22) === DW && g(-9, U1 + 2, -13) === T.TAPESTRY && g(-8, U1 + 2, 0) === T.TAPESTRY && g(-9, U1, -3) === 164, 'library with a fireplace and chimney stack, reading tables; long gallery with pictures and benches');
  ok([...Array(F2 - U1 + 1).keys()].every(k => g(11, U1 + k, -1 - k) === 164 && mf(11, U1 + k, -1 - k) === 0) && g(0, F2, -12) === FLR && [-28, -16, -4].every(z => g(0, RF - 1, z) === DW && g(-10, F2 + 6, z) === DW), 'garret stair from the long gallery; garret under king-post roof trusses');
  { let solid = true; for (let y = CF; y < b0; y++) { for (let z = -31; z <= 1; z++) for (const x of [-15, 15]) if (!g(x, y, z) || g(x, y, z) === T.GRASS || g(x, y, z) === T.DIRT) solid = false; for (let x = -15; x <= 15; x++) for (const z of [-31, 1]) if (!g(x, y, z) || g(x, y, z) === T.GRASS) solid = false; }
    let shell = true; for (let y = b0; y <= RF; y++) { for (let z = -31; z <= 1; z++) for (const x of [-15, 15]) if (!g(x, y, z) || g(x, y, z) === FLR) shell = false; for (let x = -15; x <= 15; x++) for (const z of [-31, 1]) if (!g(x, y, z) || (g(x, y, z) === FLR)) shell = false; }
    ok(solid && shell && [-6, -1, 0, 1, 6].every(x => g(x, b0, 1)), 'keep shell closed where the corner spires cut it (no timber patches), solid stone cellar walls, a threshold under the triple door'); }
  const posts = win.__skc.halls.clanEA; ok(posts.every(q => g(q[0] - 0, q[1], q[2]) === 0 && g(q[0], q[1] + 1, q[2]) === 0 && g(q[0], q[1] - 1, q[2])), 'the two hall clansman posts are left standing room (clansmen untouched)');
  const known = new Set([0, 8, 9, 12, 13, 14, 18, 19, 32, 63, 64, 65, 66, 67, 74, 78, 161, 162, 164, 208, 221, 222, 223, 228, 229, ...Object.values(T)]);
  ok(inside.every(([, , , v]) => known.has(v)), 'interior uses existing blocks only (no new block ids, no texture work)');
  const E = win.__skc.ents.clanEA || [], ty = {}; for (const q of E) { const v = g(q[0], q[1], q[2]); ty[v] = (ty[v] || 0) + 1; }
  ok(E.length > 200 && E.length < 420 && ty[67] >= 30 && ty[162] >= 120 && ty[161] >= 30 && ty[64] >= 6 && ty[65] >= 10 && ty[14] === 2 && ty[19] === 4 && ty[18] === 2, 'special-model blocks recorded for the model keeper (' + E.length + ': ' + JSON.stringify(ty) + ')');
  // model keeper, run against a stand-in of the game's own entity plumbing
  const lists = new Map([[5, {67: [1, 2, 3]}]]); let syncs = 0, cauls = 0, lastAll = null;
  Object.assign(ctx, {chunkLists: lists, P: {x: 2449.5, y: 60, z: 3850}, current: {skc: 1}, getB: (x, y, z) => g(x - 2449, y - 48, z - 3842), syncEntities: a => { syncs++; lastAll = a; }, syncCauldrons: () => { cauls++; }});
  win.__gb6 = {OS: {clanEA: {X: 2449, Z: 3842, gy: 48}}};
  win.__skc.entKeep(); const L = lists.get('skc-models');
  ok(L && L[67].length / 3 === ty[67] && L[162].length / 3 === ty[162] && syncs === 1 && cauls === 1 && lastAll[67].length / 3 === ty[67] + 1 && lastAll[65].length / 3 === ty[65], 'model keeper hands the standing castle blocks to the game entity sync, alongside the normal chunks');
  win.__skc.entKeep(); ok(syncs === 1, 'model keeper does nothing while the set is unchanged');
  b3.set('0,' + (b0 + 11) + ',-6', 0); win.__skc.entKeep(); ok(syncs === 2 && lists.get('skc-models')[161].length / 3 === ty[161] - 1, 'a broken lamp drops out of the set and the game sync runs again');
  lists.delete('skc-models'); win.__skc.entKeep(); ok(syncs === 3 && lists.get('skc-models'), 'the entry comes back if the game clears chunkLists');
  ctx.P.x = 2449 + 200; win.__skc.entKeep(); ok(!lists.has('skc-models') && syncs === 4 && lists.has(5), 'model keeper removes its entry when you leave the castle (normal chunks untouched)');
  ctx.P.x = 2449.5; win.__noClansman = 1; win.__skc.entKeep(); win.__noClansman = 0; ok(!lists.has('skc-models'), 'model keeper is off with __noClansman'); }
console.log('PASS ' + n + '/' + n);
