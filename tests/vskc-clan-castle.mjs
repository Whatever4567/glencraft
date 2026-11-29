// GLX-SKCASTLE (Sculpter): Clansman castle rebuilt from Frankie's reference art, one castle at a time.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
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
let clear = true; for (let z = 2; z <= 10; z++) for (let x = -3; x <= 3; x++) for (let y = 1; y <= 4; y++) if (g2(x, b0 + y, z)) clear = false;
ok(clear && g2(0, b0, 5) && g2(0, b0 + 7, 9), 'walk-in passage under the arch: clear 3 high, cobble floor, raised portcullis in the top of the arch');
ok([-1, 0, 1].every(x => g2(x, b0 + 1, 1) === (T.DOOR || 65) && g2(x, b0 + 2, 1) === (T.DOORTOP || 66) && mt.get(x + ',' + (b0 + 1) + ',1')), 'triple door from the passage into the great hall (existing door block, facing set)');
let hall = 0; for (let x = -7; x <= 7; x++) for (let z = -11; z <= -1; z++) for (let y = 2; y <= 12; y++) if (!g2(x, b0 + y, z)) hall++;
ok(hall > 1000, 'two-storey great hall inside the keep (' + hall + ' open cells)');
const vals = [...b2.values()]; const has = v => vals.includes(v);
const tid = (k, d) => T[k] !== undefined ? T[k] : d;
ok(has(tid('RCARPET', 221)) && has(tid('TAPESTRY', 222)) && has(tid('MAGMA', 208)) && has(164) && has(tid('TORCH', 67)) && has(tid('LAMP', 161)), 'hall dressed with existing blocks: red carpet, clan tapestries, hearth embers, benches/stairs, torches, lamps');
const posts = win.__skc.halls.clanEA;
ok(posts && posts.length === 2 && posts.every(q => g2(q[0], q[1] - 1, q[2]) && !g2(q[0], q[1], q[2]) && !g2(q[0], q[1] + 1, q[2]) && q[2] < 0 && q[2] > -13), 'two hall posts on the hall floor, standing room above');
ok(src.includes("spawnMob('clansman')") && src.includes('a.skcHall === k') && src.includes('st.lost[a.skcPost] = 1') && src.includes('mobs are not saved'), 'hall clansmen: the game clansman, once per castle, not replaced when killed, no duplicates on reload');
ok(src.includes("for (const k of ['clanIre', 'clanEA'])") && src.includes('if (!on() ||'), 'hall clansmen at both map clan castles, only when the new castle is on');
// ---- interior pass: a furnished tower-house keep, and the model keeper ----
{ const b3 = new Map(), m3 = new Map();
  const K3 = {cx: 2449, cz: 3842, gy: 48, kind: 'clanEA', B: (x, y, z, v) => b3.set(x + ',' + y + ',' + z, v), G: (x, y, z) => b3.get(x + ',' + y + ',' + z) || 0, meta: (x, y, z, m) => m3.set(x + ',' + y + ',' + z, m), lamp() {}, chest(x, y, z) { K3.B(x, y, z, 64); }, wp: (x, y, z) => [2449 + x, 48 + y, 3842 + z]};
  win.__skc.designs.clan(K3);
  const g = (x, y, z) => b3.get(x + ',' + y + ',' + z) || 0, mf = (x, y, z) => (m3.get(x + ',' + y + ',' + z) || {}).face;
  const F1 = b0 + 10, F2 = b0 + 16, RF = b0 + 28, CF = b0 - 5, U1 = F1 + 1, DW = T.ALDERLOG || 8, FLR = DW;
  const inside = []; for (let x = -8; x <= 8; x++) for (let z = -12; z <= 0; z++) for (let y = CF; y <= RF; y++) inside.push([x, y, z, g(x, y, z)]);
  let cel = 0; for (const [x, y, z, v] of inside) if (y > CF && y < b0 && !v) cel++;
  ok(cel > 300 && g(0, CF, -5) && g(0, b0, -5), 'cellar cut under the keep: flagstone floor, hall floor over it (' + cel + ' open cells)');
  ok(g(8, b0 - 4, -11) === 14 && g(8, b0 - 4, -7) === 14 && mf(8, b0 - 4, -11) === 3 && g(6, b0 - 4, -6) === 18 && g(5, b0 - 4, -10) === 13 && g(8, b0 - 5, -9) === 208 && g(7, b0 - 4, -9) === 162, 'kitchen: range hearth with embers behind a fence guard, two furnaces, cauldron, worktables');
  ok([0, 1, 2, 3, 4].every(k => g(-7, b0 - 4 + k, -6 - k) === 164 && mf(-7, b0 - 4 + k, -6 - k) === 0 && !g(-7, b0 - 3 + k, -6 - k) && !g(-7, b0 - 2 + k, -6 - k)), 'cellar stair: five steps up into the hall, rising toward -z, headroom over every step');
  ok([...Array(10).keys()].every(k => [-8, -7].every(x => g(x, b0 + 1 + k, -1 - k) === 164 && mf(x, b0 + 1 + k, -1 - k) === 0 && !g(x, b0 + 2 + k, -1 - k) && !g(x, b0 + 3 + k, -1 - k) && !g(x, b0 + 4 + k, -1 - k))), 'main stair: two wide, ten steps from the hall floor to the upper floor, three clear above every step');
  ok(inside.every(([x, y, z, v]) => v !== 164 || mf(x, y, z) === 0), 'every stair block inside the keep faces 0 (the far-chunk mesher draws stairs as face 0, so drawn and walked steps match)');
  ok([[-2, -4], [2, -4], [-2, -7], [2, -7]].every(([x, z]) => [...Array(9).keys()].every(q => g(x, b0 + 1 + q, z))) && [-4, -7, -10].every(z => g(0, b0 + 9, z) === DW && g(6, b0 + 9, z) === DW) && g(2, b0 + 9, -9) === DW, 'great hall: four stone pillars with bases and capitals carrying timber beams, beams on wall corbels');
  ok(g(3, b0 + 1, -11) === FLR && g(3, b0 + 1, -9) === 164 && g(0, b0 + 2, -11) === 164 && g(0, b0 + 3, -12) === DW && g(0, b0 + 4, -12) === DW && g(1, b0 + 8, -11) === DW && g(0, b0 + 6, -12) === T.TAPESTRY, "raised dais with a step, the high table, the laird's chair with a tall back under a canopy and the cloth of estate");
  ok([-6, -4, -2].every(z => g(7, b0 + 6, z) && g(8, b0 + 9, z)) && [-5, -4, -3].every(z => !g(7, b0 + 1, z) && !g(8, b0 + 2, z) && g(8, b0, z) === 208 && g(6, b0 + 1, z) === 162 && g(9, b0 + 1, z)) && g(6, b0 + 4, -4) && g(6, b0 + 2, -6) && g(6, b0 + 2, -2), 'carved fireplace: chimney breast to the beams, jambs and mantel, embers behind a fence guard, closed fire-back');
  ok([-6, 0, 8].every(x => g(x, b0 + 5, -1) === FLR && g(x, b0 + 5, 0) === FLR) && [-4, 0, 4].every(x => g(x, b0 + 6, -2) === 162) && g(-6, b0 + 5, -5) === FLR && g(-7, b0 + 5, -5) === 164, "minstrels' gallery over the entrance with a balustrade, reached from a side landing at the fifth stair step");
  ok([0, -2, -4, -6, -8].every(z => !g(0, b0 + 1, z) && !g(0, b0 + 2, z) && !g(0, b0 + 3, z)) && [-1, 0, 1].every(x => g(x, b0, -3) === 221), 'clear way from the triple door down the carpet to the dais');
  ok(g(-3, U1, -8) === 65 && g(-3, U1, -2) === 65 && g(-3, U1 + 2, -10) && [-9, -5, -1].every(z => !g(-8, F1, z) && !g(-7, F1, z) && g(-6, U1, z) === 162), 'upper floor: stairwell with a rail, timber-framed partition with two doors off the corridor');
  ok([2, 3].every(x => g(x, U1, -11) === 19 && g(x, U1, -12) === 19 && (m3.get(x + ',' + U1 + ',-11') || {}).bed === 'foot' && (m3.get(x + ',' + U1 + ',-12') || {}).bed === 'head') && [[1, -12], [4, -12], [1, -10], [4, -10]].every(([x, z]) => g(x, U1 + 2, z) === 162) && g(2, U1 + 3, -11) && g(7, U1 + 2, -12) && g(6, U1, -9) === 164, 'bedchamber: four-poster bed with a tester, wardrobe, desk and chair');
  ok([-2, 0, 2].every(x => g(x, U1, 0) === 162 && g(x, U1 + 2, 0) === DW) && [0, 2].every(x => g(x, U1 + 1, -3) === 74) && g(-2, U1, -4) === 64, 'armoury: weapon racks, armour stands, a chest of arms');
  ok(g(5, U1, -5) === T.PLANKS && g(6, U1, -1) === 32 && g(5, U1 + 1, 0) === DW && g(4, U1, -3) === 0 && [-5, -4, -3].every(z => g(8, RF + 2, z)), 'store room off the armoury (crates, sacks, barrels), chimney stack up through the roof');
  ok([0, 1, 2, 3, 4, 5].every(k => g(-5, U1 + k, -1 - k) === 164 && mf(-5, U1 + k, -1 - k) === 0) && g(0, F2, -8) === FLR && [-11, -7, -3].every(z => g(-8, b0 + 21, z) === DW && g(0, RF - 1, z) === DW), 'garret stair from the corridor; garret under king-post roof trusses');
  { let solid = true; for (let y = CF; y < b0; y++) { for (let z = -13; z <= 1; z++) for (const x of [-9, 9]) if (!g(x, y, z) || g(x, y, z) === T.GRASS || g(x, y, z) === T.DIRT) solid = false; for (let x = -9; x <= 9; x++) for (const z of [-13, 1]) if (!g(x, y, z) || g(x, y, z) === T.GRASS) solid = false; }
    let shell = true; for (let y = b0; y <= RF; y++) { for (let z = -13; z <= 1; z++) for (const x of [-9, 9]) if (!g(x, y, z)) shell = false; for (let x = -9; x <= 9; x++) for (const z of [-13, 1]) if (!g(x, y, z)) shell = false; }
    ok(solid && shell && [-4, -1, 0, 1, 4].every(x => g(x, b0, 1)), 'keep shell closed where the corner spires cut it, solid stone cellar walls, a threshold under the triple door'); }
  const posts = win.__skc.halls.clanEA; ok(posts.every(q => g(q[0] - 0, q[1], q[2]) === 0 && g(q[0], q[1] + 1, q[2]) === 0 && g(q[0], q[1] - 1, q[2])), 'the two hall clansman posts are left standing room (clansmen untouched)');
  const known = new Set([0, 8, 12, 13, 14, 18, 19, 32, 64, 65, 66, 67, 74, 161, 162, 164, 208, 221, 222, 223, 229, ...Object.values(T)]);
  ok(inside.every(([, , , v]) => known.has(v)), 'interior uses existing blocks only (no new block ids, no texture work)');
  const E = win.__skc.ents.clanEA || [], ty = {}; for (const q of E) { const v = g(q[0], q[1], q[2]); ty[v] = (ty[v] || 0) + 1; }
  ok(E.length > 80 && E.length < 260 && ty[67] >= 15 && ty[162] >= 40 && ty[161] >= 6 && ty[64] >= 5 && ty[65] >= 7 && ty[14] === 2 && ty[19] === 4 && ty[18] === 1, 'special-model blocks recorded for the model keeper (' + E.length + ': ' + JSON.stringify(ty) + ')');
  // model keeper, run against a stand-in of the game's own entity plumbing
  const lists = new Map([[5, {67: [1, 2, 3]}]]); let syncs = 0, cauls = 0, lastAll = null;
  Object.assign(ctx, {chunkLists: lists, P: {x: 2449.5, y: 60, z: 3850}, current: {skc: 1}, getB: (x, y, z) => g(x - 2449, y - 48, z - 3842), syncEntities: a => { syncs++; lastAll = a; }, syncCauldrons: () => { cauls++; }});
  win.__gb6 = {OS: {clanEA: {X: 2449, Z: 3842, gy: 48}}};
  win.__skc.entKeep(); const L = lists.get('skc-models');
  ok(L && L[67].length / 3 === ty[67] && L[162].length / 3 === ty[162] && syncs === 1 && cauls === 1 && lastAll[67].length / 3 === ty[67] + 1 && lastAll[65].length / 3 === ty[65], 'model keeper hands the standing castle blocks to the game entity sync, alongside the normal chunks');
  win.__skc.entKeep(); ok(syncs === 1, 'model keeper does nothing while the set is unchanged');
  b3.set('0,' + (b0 + 7) + ',-5', 0); win.__skc.entKeep(); ok(syncs === 2 && lists.get('skc-models')[161].length / 3 === ty[161] - 1, 'a broken lamp drops out of the set and the game sync runs again');
  lists.delete('skc-models'); win.__skc.entKeep(); ok(syncs === 3 && lists.get('skc-models'), 'the entry comes back if the game clears chunkLists');
  ctx.P.x = 2449 + 200; win.__skc.entKeep(); ok(!lists.has('skc-models') && syncs === 4 && lists.has(5), 'model keeper removes its entry when you leave the castle (normal chunks untouched)');
  ctx.P.x = 2449.5; win.__noClansman = 1; win.__skc.entKeep(); win.__noClansman = 0; ok(!lists.has('skc-models'), 'model keeper is off with __noClansman'); }
console.log('PASS ' + n + '/' + n);
