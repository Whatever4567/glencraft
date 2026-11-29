// t1441: phone/TV Low view-distance default (shorter rdist + fog at the edge).
// Flag: window.__noTerr1441 or ?noterr1441. Does not touch grass or cave view.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let n = 0, fail = 0;
function ok(cond, msg) { n++; if (!cond) { fail++; console.error('FAIL', msg); } else console.log('ok', msg); }

ok(ver === '1.2.164' || ver === '1.2.165' || ver === '1.2.166', 'version.json is 1.2.164 or later');
ok(html.includes("const GAME_VERSION = '" + ver + "';"), 'GAME_VERSION matches version.json');

const bi = html.indexOf('<script id="glx-terr1441">');
ok(bi > 0 && html.indexOf('<script id="glx-terr1441">', bi + 1) < 0, 'GLX-TERR1441 script block is present once');
const be = html.indexOf('</script>', bi);
const next = html.indexOf('<script', bi + 10);
ok(be > bi && (next < 0 || be < next), 'the new script element is closed before any later script');
const src = html.slice(html.indexOf('\n', bi) + 1, be);
ok(src.includes('window.__noTerr1441') || src.includes('WIN.__noTerr1441'), 'off switch: window.__noTerr1441');
ok(src.includes('noterr1441'), 'off switch also accepts ?noterr1441');
ok(src.includes('LOW_RD = 3') && src.includes('SET.rdist = LOW_RD'), 'Low render distance is 3 chunks (48 blocks)');
ok(src.includes('cv.owns') && src.includes('__cv1417'), 'fog hook leaves GLX-CV1417 cave view alone');
ok(src.includes('vf - 4') || src.includes('vf-4'), 'surface fog is capped so it hides a chunk before cull');
ok(src.includes('glen_q') && src.includes('glen_terr1441'), 'does not override a player who already picked quality or was migrated');

ok(html.includes("if (_low && !localStorage.getItem('glen_q')) QUALITY = 'phone';"),
  'phones and TVs default to Phone quality when glen_q is unset');
ok(html.includes("try { QUALITY = localStorage.getItem('glen_q') || '4k'; } catch (_) { QUALITY = '4k'; }"),
  'old QUALITY assignment is still there');
ok(html.includes("if (typeof SET.rdist !== 'number') SET.rdist = touchMode ? 4 : 8;"),
  'old rdist default is still there');
ok(html.includes('GLX-CV1417') && html.includes('function caveR()'), 'cave far-view (CV1417) is unchanged');
ok(html.includes('__fpa =') && html.includes('function chooseQuality'), 'first-person rig and quality menu stay');
ok(html.includes('GLX-GRASS1458') || html.includes('__noGrass1435'), 'grass code is still present and not owned by this patch');
ok(html.includes('__bio1316') && html.includes('__islandLayout'), 'biomes and the UK map loader stay');

const notes = html.match(/window\.PATCH_NOTES = \[\n(\{[^\n]*\})/);
const top = notes ? notes[1] : '';
ok(top.includes('"v' + ver + '"') || top.includes('"v":"v' + ver + '"'), 'patch notes lead with the current version');
const own = (html.match(/\{"v":"v1\.2\.164",[^\n]*\}/) || [''])[0];   // the v1.2.164 entry (later versions lead with their own notes)
ok(/shorter view|3 chunks|48 blocks|Render distance/i.test(own), 'notes describe the shorter phone/TV view');
ok(!/\b(food|eat|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe)\b/i.test(top), 'no food words in the notes');
const n152 = html.match(/\{"v":"v1\.2\.152","d":"[^"]+","notes":(\[[^\]]+\])/);
ok(n152 && /caves/i.test(n152[1]) && /Reset world/.test(n152[1]), '1.2.152 notes still mention caves and Reset world');

function run(opts) {
  const store = Object.assign({}, opts.store || {});
  const saved = [];
  const SET = Object.assign({sens: 1.8, rdist: opts.rdist}, opts.set || {});
  let sky = 0, fog = {near: 14, far: opts.fogFar != null ? opts.fogFar : 89.6};
  const WIN = {
    __noTerr1441: opts.flag || 0,
    location: {search: opts.search || ''},
    navigator: {userAgent: opts.ua || 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile Safari/537.36'},
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); saved.push(k + '=' + v); }
    },
    __cv1417: {owns: () => !!opts.cave}
  };
  const ctx = {
    WIN, window: WIN, SET, touchMode: !!opts.touch,
    saveSet: () => { store.glen_set = JSON.stringify(SET); saved.push('saveSet'); },
    updateSky: function () { sky++; },
    DIM: {cur: opts.dim || 0},
    W: opts.W != null ? opts.W : 1728,
    scene: {fog},
    location: WIN.location,
    navigator: WIN.navigator,
    localStorage: WIN.localStorage
  };
  // The IIFE uses unaliased SET, updateSky, scene, DIM, W, touchMode, and WIN from the wrapper arg.
  vm.createContext(ctx);
  vm.runInContext('(function(){ ' + src.replace(/\(typeof window !== \'undefined\' \? window : this\)/, 'WIN') + ' })()', ctx);
  // If the IIFE still references `typeof window !== 'undefined' ? window : this` as its call arg,
  // the replace above should pass WIN. If src already used WIN only as param, call with WIN via eval of last line.
  return {WIN, SET, fog, store, saved, sky, tick: () => ctx.updateSky()};
}

// The IIFE ends with `(typeof window !== 'undefined' ? window : this);` — in vm, `window` is our ctx.window if we assign it.
function run2(opts) {
  const store = Object.assign({}, opts.store || {});
  const SET = Object.assign({sens: 1.8}, opts.rdist != null ? {rdist: opts.rdist} : {});
  if (opts.set) Object.assign(SET, opts.set);
  let fog = {near: 14, far: opts.fogFar != null ? opts.fogFar : 89.6};
  const WIN = {};
  const ctx = {
    window: WIN,
    SET,
    touchMode: !!opts.touch,
    saveSet() { store.glen_set = JSON.stringify(SET); },
    updateSky() {},
    DIM: {cur: opts.dim || 0},
    W: opts.W != null ? opts.W : 1728,
    scene: {fog},
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem(k, v) { store[k] = String(v); }
    },
    location: {search: opts.search || ''},
    navigator: {userAgent: opts.ua || 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile Safari/537.36'}
  };
  WIN.__noTerr1441 = opts.flag || 0;
  WIN.location = ctx.location;
  WIN.navigator = ctx.navigator;
  WIN.localStorage = ctx.localStorage;
  WIN.__cv1417 = {owns: () => !!opts.cave};
  // Bind global-like names the IIFE closes over, and pass window.
  vm.createContext(ctx);
  // Make unqualified identifiers resolve on the context
  Object.defineProperty(ctx, 'window', {value: WIN, writable: true});
  vm.runInContext(src, ctx);
  return {WIN, SET, fog, store, tick() { ctx.updateSky(); }};
}

const phoneUA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/122.0.0.0 Mobile Safari/537.36';
const tvUA = 'Mozilla/5.0 (Linux; Android 11; SMART-TV) AppleWebKit/537.36 Chrome/88.0.4324.152 Safari/537.36';
const deskUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36';

let r = run2({touch: true, ua: phoneUA, rdist: 4});
ok(r.WIN.__terr1441 && r.WIN.__terr1441.on === 1, 'on by default on a phone');
ok(r.SET.rdist === 3 && r.WIN.__terr1441.migrated === 1, 'stock phone rdist 4 migrates to 3');
ok(r.store.glen_terr1441 === '1', 'migration is marked so it will not run again');

r = run2({touch: true, ua: phoneUA, rdist: 4, store: {glen_terr1441: '1'}});
ok(r.SET.rdist === 4 && !r.WIN.__terr1441.migrated, 'already-migrated phone keeps the slider value');

r = run2({touch: true, ua: phoneUA, rdist: 10});
ok(r.SET.rdist === 10, 'a custom render distance is left alone');

r = run2({touch: true, ua: phoneUA, rdist: 4, store: {glen_q: '4k'}});
ok(r.SET.rdist === 4, 'a player who already picked 4K UHD keeps their view distance');

r = run2({touch: false, ua: tvUA, rdist: 8});
ok(r.SET.rdist === 3 && r.WIN.__terr1441.lowDev, 'stock TV rdist 8 migrates to 3');

r = run2({touch: false, ua: deskUA, rdist: 8});
ok(r.SET.rdist === 8 && !r.WIN.__terr1441.lowDev, 'a desktop computer keeps the 8-chunk default');

r = run2({touch: true, ua: phoneUA, rdist: 4, flag: 1});
ok(r.WIN.__terr1441.on === 0 && r.SET.rdist === 4, 'window.__noTerr1441 restores the old rdist');

r = run2({touch: true, ua: phoneUA, rdist: 4, search: '?nosw=1&noterr1441'});
ok(r.WIN.__terr1441.on === 0 && r.SET.rdist === 4, '?noterr1441 restores the old rdist');

r = run2({touch: true, ua: phoneUA, rdist: 3, fogFar: 89.6, cave: false});
r.tick();
ok(r.fog.far <= (3 * 16 - 4) && r.fog.far > 0, 'on the surface, fog is pulled in to hide the 3-chunk edge (far <= 44)');
ok(r.fog.near <= r.fog.far * 0.5 && r.fog.near >= r.fog.far * 0.3 - 0.01, 'surface fog near stays in the 0.3–0.5 band of far');

r = run2({touch: true, ua: phoneUA, rdist: 3, fogFar: 200, cave: true});
r.tick();
ok(r.fog.far === 200, 'inside a cave, CV1417 fog is not overwritten');

console.log(fail ? `FAILED ${fail}/${n}` : `PASS ${n}/${n}`);
process.exit(fail ? 1 : 0);
