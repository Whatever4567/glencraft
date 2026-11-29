// GLX-TEX1472 (v1.2.175): texture polish phase 2 - static checks.
// Run: node tests/v1472-tex.mjs   (browser checks: tests/v1472-tex-browser.mjs)
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

const m = /<script id="glx-tex1472">([\s\S]*?)<\/script>/.exec(html);
ok(!!m, 'glx-tex1472 present');
const blk = m ? m[1] : '';
{ let e = null; try { new Function(blk); } catch (x) { e = x; } ok(!e, 'glx-tex1472 parses' + (e ? ': ' + e.message : '')); }
ok(html.indexOf('<script id="glx-tex1472">') > html.indexOf('<script id="glx-tex1470">'), 'runs after GLX-TEX1470');
// flags
ok(/WIN\.__noTexPolish2\)/.test(blk) && blk.includes("getItem('glen_texpolish2') === 'off'") && blk.includes('notexpolish2'), 'own off switches: __noTexPolish2 / glen_texpolish2 / ?notexpolish2');
ok(/WIN\.__texPolish2 = /.test(blk) && !/WIN\.__texPolish = /.test(blk), 'own state object __texPolish2 (does not clobber __texPolish)');
ok(/const CAP = LOW \? 512 : 1024;/.test(blk), 'phones/TVs 512 px, others 1024');
ok(/BAK\.set\(cur, \{w: cur\.width/.test(blk) && /function restore\(\)/.test(blk), 'originals kept (backup) and restorable');
ok(/__tp1472/.test(blk) && !/__tp1470/.test(blk), 'own paint mark (__tp1472)');
// keys
const FILEm = /\n  const FILE = (\{[^}]*\})/.exec(blk);
const FILE = FILEm ? Function('return ' + FILEm[1])() : {};
const WANT = ['asphalt', 'coal_ore', 'copper_ore', 'diamond_ore', 'iron_ore', 'moss_block', 'pavement', 'red_sandstone', 'tile_roof', 'white_stone'];
ok(JSON.stringify(Object.keys(FILE).sort()) === JSON.stringify(WANT), 'exactly the 10 phase-2 keys');
ok(!Object.keys(FILE).some(k => /stone_bricks|grass|planks|log|leaves|wood|glass/.test(k)), 'never castle stone_bricks, grass, wood, leaves or glass');
ok(/const NEVER = \/\^\(stone_bricks\|grass_top\|grass_side\|glass\)\$\|\^\(leaves\|log_\|planks\)\//.test(blk), 'NEVER guard for castle brick, grass, glass, leaves and wood');
ok(!/cur\.__b1459 = 0/.test(blk), 'does not hand anything to GLX-BRICK1459');
const TEX1470 = /<script id="glx-tex1470">([\s\S]*?)<\/script>/.exec(html)[1];
const F1470 = Function('return ' + /\n  const FILE = (\{[^}]*\})/.exec(TEX1470)[1])();
ok(!Object.keys(FILE).some(k => k in F1470), 'no overlap with the TEX1470 blocks');
ok(!Object.keys(FILE).some(k => ['stone', 'sand', 'sandstone', 'peat', 'cobblestone', 'gold_ore', 'deepslate', 'dirt', 'grass_top'].includes(k)), 'no overlap with TEX1403 / TEX1393 blocks');
// ores: the ore pieces come from GLX-C107, never a bare stone
ok(/const ORE = \{coal_ore: 1, iron_ore: 1, copper_ore: 1, diamond_ore: 1\}/.test(blk), 'four ores marked');
ok(/const C = WIN\.__c107; if \(!C \|\| typeof C\.paint !== 'function'\) return null;/.test(blk) && /const c = C\.paint\(key, b\);/.test(blk), 'ore pieces drawn by GLX-C107 over the polished stone (none without C107)');
ok(/if \(ORE\[key\]\) src = oreSrc\(key, src\); if \(!src\) return false;/.test(blk), 'ore never painted as bare stone');
ok(html.includes('GLX-C107') && html.includes('GLX-TEX1470') && html.includes('GLX-TEX1403') && html.includes('GLX-BRICK1459'), 'older texture code kept');
// assets
const webpSize = b => { const f = b.toString('ascii', 12, 16);
  if (f === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (f === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  if (f === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; return null; };
let total = 0;
for (const f of new Set(Object.values(FILE))) {
  const p = new URL('assets/tex/' + f + '-1472.webp', root);
  const ex = fs.existsSync(p); ok(ex, 'asset ' + f + '-1472.webp');
  if (ex) { const b = fs.readFileSync(p); total += b.length; const s = webpSize(b); ok(b.toString('ascii', 0, 4) === 'RIFF' && s && s[0] === 1024 && s[1] === 1024, f + ' is 1024x1024 webp (' + (s && s.join('x')) + ')'); }
}
ok(total < 2.8 * 1048576, 'new assets total ' + Math.round(total / 1024) + ' KB (< 2.8 MB)');
ok(fs.existsSync(new URL('tools/tex-polish-source/make_tex1472.py', root)), 'generator in tools/tex-polish-source');
const src = fs.readFileSync(new URL('tools/tex-polish-source/SOURCES.md', root), 'utf8');
ok(['rock_surface', 'sandstone_cracks', 'rock_05', 'roof_tiles', 'concrete_floor_01', 'concrete_floor_02', 'Moss002'].every(s => src.includes(s)), 'CC0 sources listed in SOURCES.md');
// version + patch note
const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1];
const jv = JSON.parse(fs.readFileSync(new URL('version.json', root), 'utf8')).v;
ok(!!gv && gv === jv && /^1\.2\.(17[2-9]|1[89]\d|2\d\d)$/.test(gv), 'GAME_VERSION matches version.json and is 1.2.172 or later (' + gv + ')');
const note = /\{"v":"v1\.2\.174"[^\n]*\n/.exec(html);
ok(!!note, 'patch note entry v1.2.175');
ok(note && !/\b(food|eat|eats|bread|cake|crust|meat|cookie|pie|apple|soup|haggis|neep|tattie|porridge|cheese|sugar|candy|chocolate|biscuit|toast|butter|cream|honey|salt|pepper|spice|sauce|recipe|flavou?r|tasty|delicious|bake|baked|cook|chips?|crisps?|fruit|egg|jam|tea|coffee|milk)\b/i.test(note[0]), 'patch note has no food words');
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
