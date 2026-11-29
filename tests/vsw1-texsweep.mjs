// GLX-TEXSWEEP1 (v1.2.206): every-block texture sweep, batch 1 - static checks.
// Run: node tests/vsw1-texsweep.mjs   (browser checks: tests/vsw1-texsweep-browser.mjs)
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

const m = /<script id="glx-texsweep1">([\s\S]*?)<\/script>/.exec(html);
ok(!!m, 'glx-texsweep1 present');
const blk = m ? m[1] : '';
{ let e = null; try { new Function(blk); } catch (x) { e = x; } ok(!e, 'glx-texsweep1 parses' + (e ? ': ' + e.message : '')); }
ok((html.match(/<script id="glx-texsweep1">/g) || []).length === 1, 'exactly one GLX-TEXSWEEP1 block');
ok(html.indexOf('<script id="glx-texsweep1">') > html.indexOf('<script id="glx-tex1472">') && html.indexOf('<script id="glx-texsweep1">') > html.indexOf('<script id="glx-tex1403">'), 'runs after TEX1403 and TEX1472');
ok(html.indexOf('<script id="glx-texsweep1">') > html.indexOf('<script id="glx-cave1366">') && html.indexOf('<script id="glx-cave1366">') > 0, 'runs after the pool-room tile blocks are registered (GLX-CAVE1366)');
// flags
ok(/WIN\.__noTexSweep1\)/.test(blk) && blk.includes("getItem('glen_texsweep1') === 'off'") && blk.includes('notexsweep1'), 'parent off switches: __noTexSweep1 / glen_texsweep1 / ?notexsweep1');
ok(/'__noSw1' \+ n/.test(blk) && /function keyOff\(key\)/.test(blk), 'per-key sub-flags (__noSw1<Name>)');
ok(/WIN\.__texSweep1 = /.test(blk) && !/WIN\.__(texPolish|texPolish2|userTex) = /.test(blk), 'own state object __texSweep1');
ok(/const CAP = LOW \? 512 : 1024;/.test(blk), 'phones/TVs 512 px, others 1024');
ok(/BAK\.set\(cur, \{w: /.test(blk) && /ORIG\[key\] = copyOf\(cur\)/.test(blk) && /function restore\(\)/.test(blk) && /function restoreKey\(key\)/.test(blk), 'originals kept (backup) and restorable, per key too');
ok(/draw\(cur, src, s, s\)/.test(blk) && /t\.needsUpdate = true/.test(blk) && /texImg\[key\] = c/.test(blk), 'writes into the current canvas, sets needsUpdate and texImg');
ok(/__tsw1/.test(blk) && !/__tp147[028]/.test(blk), 'own paint mark (__tsw1)');
ok(/CHK\[key\] && now - CHK\[key\] < 4000/.test(blk), '1 px read-back throttled to every 4 s per key');
// keys
const KEYS = Function('return ' + /\n  const KEYS = (\[[^\]]*\])/.exec(blk)[1])();
const WANT = ['cave_cream', 'cave_iri', 'cave_light', 'cave_pearl', 'cave_pool', 'cave_rose', 'farmland_top', 'glowgrass', 'peat', 'sand', 'sandstone'];
ok(JSON.stringify(KEYS.slice().sort()) === JSON.stringify(WANT), 'exactly the 11 batch-1 keys');
const DONE = ['moss_block', 'cobblestone', 'house_brick', 'stone_bricks', 'blackstone', 'gravel', 'dirt', 'heather', 'lava', 'magma', 'flowstone', 'hmoss', 'hellrock',
  'packsnow', 'snow_layer', 'harl', 'slate_roof', 'coal_ore', 'iron_ore', 'copper_ore', 'diamond_ore', 'red_sandstone', 'white_stone', 'tile_roof', 'asphalt', 'pavement'];
ok(!KEYS.some(k => DONE.includes(k)), 'no overlap with TEX1470 / TEX1472 / USERTEX1478 keys');
const GROOK = ['furnace_front', 'furnace_top', 'furnace_side', 'bookshelf', 'ench_side', 'ench_top', 'lazurite_ore', 'silver_ore', 'cobweb', 'fern', 'reeds', 'fence', 'railing', 'keep_red', 'keep_green', 'keep_orange'];
ok(!KEYS.some(k => GROOK.includes(k)), "no overlap with Grook's GLX-TEX1497 keys");
ok(!KEYS.some(k => /^(grass_top|grass_side|glass|CLANCOBBLE|CLANCOBBLEDAMP)$|^(leaves|log_|planks|mplank)/.test(k)), 'never grass, glass, wood, leaves or clan cobble');
const NEVER = new RegExp(/const NEVER = \/(.*)\/;/.exec(blk)[1]);
ok(['grass_top', 'grass_side', 'glass', 'CLANCOBBLE', 'CLANCOBBLEDAMP', 'leaves_pine', 'log_side', 'planks_yew', 'furnace_front', 'bookshelf', 'ench_top', 'lazurite_ore', 'silver_ore', 'fern', 'reeds', 'fence', 'railing', 'keep_red'].every(k => NEVER.test(k)), 'NEVER guard covers grass, glass, wood, leaves, clan cobble and Grook keys');
ok(!KEYS.some(k => NEVER.test(k)), 'no batch key is caught by NEVER');
// glow grass emissive left alone
ok(!/emissive/.test(blk.replace(/\/\*[\s\S]*?\*\//g, '')), 'does not touch any emissive (glow grass keeps its glow)');
ok(/m\.emissive = new THREE\.Color\(0x2bb6e8\); m\.emissiveIntensity = 0\.55/.test(html), 'GLX-C298 glow grass emissive still in place');
// older code kept
ok(['GLX-C298', 'GLX-CAVE1366', 'GLX-TEX1403', 'GLX-TEX1470', 'GLX-TEX1472', 'GLX-BRICK1459', 'GLX-TEX1393'].every(s => html.includes(s)), 'older texture code kept');
ok(/T\.CAVECREAM = reg\(863, 'cave_cream'/.test(html) && /TEX\.glowgrass = c\.toDataURL/.test(html), 'original painters still in the file');
// assets
const webpSize = b => { const f = b.toString('ascii', 12, 16);
  if (f === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (f === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  if (f === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; return null; };
let total = 0;
for (const k of KEYS) {
  const p = new URL('assets/tex/' + k + '-sw1.webp', root);
  const ex = fs.existsSync(p); ok(ex, 'asset ' + k + '-sw1.webp');
  if (ex) { const b = fs.readFileSync(p); total += b.length; const s = webpSize(b); ok(b.toString('ascii', 0, 4) === 'RIFF' && s && s[0] === 1024 && s[1] === 1024, k + ' is 1024x1024 webp (' + (s && s.join('x')) + ')'); }
}
ok(total < 2.5 * 1048576, 'new assets total ' + Math.round(total / 1024) + ' KB (< 2.5 MB)');
ok(blk.includes("'assets/tex/' + k + '-sw1.webp?v=' + v"), 'loads assets/tex/<key>-sw1.webp');
ok(fs.existsSync(new URL('tools/tex-polish-source/make_texsweep1.py', root)), 'generator in tools/tex-polish-source');
const src = fs.readFileSync(new URL('tools/tex-polish-source/SOURCES.md', root), 'utf8');
ok(['GLX-TEXSWEEP1', 'sand_02', 'cliff_side', 'mud_forest', 'farm_furrows', 'sparse_grass', 'concrete_floor_02', 'white_stucco_02'].every(s => src.includes(s)), 'CC0 sources listed in SOURCES.md');
const cred = fs.readFileSync(new URL('CREDITS.md', root), 'utf8');
ok(cred.includes('GLX-TEXSWEEP1') && cred.includes('CC0'), 'CREDITS entry');
// version + patch note
const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1];
const jv = JSON.parse(fs.readFileSync(new URL('version.json', root), 'utf8')).v;
ok(!!gv && gv === jv && gv === '1.2.206', 'GAME_VERSION matches version.json and is 1.2.206 (' + gv + ')');
const note = /\{"v":"v1\.2\.198"[^\n]*\n/.exec(html);
ok(!!note, 'patch note entry v1.2.206');
ok(html.indexOf('{"v":"v1.2.206"') < html.indexOf('{"v":"v1.2.204"'), 'v1.2.206 note is above v1.2.204 (newest first)');
ok(note && !/\b(food|eat|eats|bread|cake|crust|meat|cookie|pie|apple|soup|haggis|neep|tattie|porridge|cheese|sugar|candy|chocolate|biscuit|toast|butter|cream|honey|salt|pepper|spice|sauce|recipe|flavou?r|tasty|delicious|bake|baked|cook|chips?|crisps?|fruit|egg|jam|tea|coffee|milk)\b/i.test(note[0]), 'patch note has no food words');
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
