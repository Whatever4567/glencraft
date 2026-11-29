// GLX-TEX1470 / GLX-TEXF1470 / GLX-SCRIPTFIX1470 (v1.2.171): texture polish phase 1 - static checks.
// Run: node tests/v1470-tex.mjs   (browser checks: tests/v1470-tex-browser.mjs)
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

// 1) every <script> element closes before the next one opens (the glx-menuBird1397 tag did not, which dropped glx-tex1403)
{
  const re = /<script\b[^>]*>|<\/script>/gi; let open = null, m, unclosed = [];
  // skip script tags that live inside JS template strings (written as <\/script>)
  while ((m = re.exec(html))) {
    const t = m[0];
    if (t[1] === '/') { open = null; continue; }
    if (open) unclosed.push(open);
    open = (/id="([^"]+)"/.exec(t) || [, '@' + m.index])[1];
  }
  ok(!unclosed.includes('glx-menuBird1397'), 'glx-menuBird1397 is closed before glx-tex1403 (GLX-SCRIPTFIX1470)');
  ok(/U\.tick = tick;\n\}\)\(window\);\n<\/script><!-- GLX-SCRIPTFIX1470/.test(html), 'closing tag sits right after the menuBird1397 IIFE');
  const named = unclosed.filter(x => !String(x).startsWith('@'));
  ok(named.length === 0, 'no named script element left unclosed (' + named.join(',') + ')');
}
// 2) the two new blocks parse as JS
for (const id of ['glx-tex1470', 'glx-texf1470']) {
  const m = new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>').exec(html);
  ok(!!m, id + ' present');
  if (m) { let e = null; try { new Function(m[1]); } catch (x) { e = x; } ok(!e, id + ' parses' + (e ? ': ' + e.message : '')); }
}
// 3) flags and off switches
ok(/WIN\.__noTexPolish\)/.test(html) && html.includes("getItem('glen_texpolish') === 'off'") && html.includes('notexpolish'), 'TEX1470 off: __noTexPolish / glen_texpolish / ?notexpolish');
ok(html.includes('__noTexFilter1470') && html.includes("getItem('glen_texfilter') === 'off'"), 'TEXF1470 off: __noTexFilter1470 / glen_texfilter');
ok(/const CAP = LOW \? 512 : 1024;/.test(html), 'phones/TVs get 512 px maps, others 1024');
ok(/const ACAP = 4, BIAS = -0\.35/.test(html) && /if \(LOW \|\| U\.bias/.test(html), 'aniso cap 4 on phone/TV; mip bias only off phone/TV');
ok(/BAK\.set\(cur, \{w: cur\.width/.test(html) && /function restore\(\)/.test(html), 'originals kept (backup) and restorable');
ok(/if \(cur\.__b1459\) cur\.__b1459 = 0;/.test(html), 'GLX-BRICK1459 re-tints the new brick');
// 4) untouched: grass, wood, leaves, old blocks
const blk = /<script id="glx-tex1470">([\s\S]*?)<\/script>/.exec(html)[1];
const FILEm = /\n  const FILE = (\{[^}]*\})/.exec(blk);
const FILE = FILEm ? Function('return ' + FILEm[1])() : {};
ok(JSON.stringify(Object.keys(FILE).sort()) === JSON.stringify(['gravel', 'harl', 'house_brick', 'packsnow', 'slate_roof', 'snow_layer']), 'exactly the 6 polished keys (stone_bricks gated out)');
ok(!('stone_bricks' in FILE) && /const FILE_1470_FULL = \{stone_bricks/.test(blk), 'castle stone_bricks left to GLX-BRICK1459 (gated out, not deleted)');
ok(fs.existsSync(new URL('assets/tex/stone_bricks-1470.webp', root)), 'stone_bricks-1470.webp kept in the tree (unused)');
ok(!Object.keys(FILE).some(k => /grass|planks|log|leaves|wood/.test(k)), 'no grass, wood or leaves keys');
ok(html.includes("28:'stone_bricks'") && html.includes("78:'house_brick'"), 'old face mapping kept');
ok(html.includes('GLX-TEX1403') && html.includes('GLX-BRICK1459') && html.includes('GLX-TEX1393'), 'older texture packs kept');
// 5) assets: 1024 webp, present
const webpSize = b => { const f = b.toString('ascii', 12, 16);
  if (f === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (f === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  if (f === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; return null; };
let total = 0;
for (const f of new Set(Object.values(FILE))) {
  const p = new URL('assets/tex/' + f + '-1470.webp', root);
  const ex = fs.existsSync(p); ok(ex, 'asset ' + f + '-1470.webp');
  if (ex) { const b = fs.readFileSync(p); total += b.length; const s = webpSize(b); ok(b.toString('ascii', 0, 4) === 'RIFF' && s && s[0] === 1024 && s[1] === 1024, f + ' is 1024x1024 webp (' + (s && s.join('x')) + ')'); }
}
ok(total < 2.2 * 1048576, 'new assets total ' + Math.round(total / 1024) + ' KB (< 2.2 MB)');
ok(fs.existsSync(new URL('tools/tex-polish-source/make_tex1470.py', root)) && fs.existsSync(new URL('tools/tex-polish-source/SOURCES.md', root)), 'generator + CC0 source list in tools/tex-polish-source');
// 6) version + patch note (no food words)
const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1];
const jv = JSON.parse(fs.readFileSync(new URL('version.json', root), 'utf8')).v;
ok(!!gv && gv === jv && /^1\.2\.(17[1-9]|1[89]\d|2\d\d)$/.test(gv), 'GAME_VERSION matches version.json and is 1.2.171 or later (' + gv + ')');
const note = /\{"v":"v1\.2\.171"[^\n]*\n/.exec(html);
ok(!!note, 'patch note entry v1.2.171');
ok(note && !/\b(food|eat|eats|bread|cake|crust|meat|cookie|pie|apple|soup|haggis|neep|tattie|porridge|cheese|sugar|candy|chocolate|biscuit|toast|butter|cream|honey|salt|pepper|spice|sauce|recipe|flavou?r|tasty|delicious|bake|baked|cook)\b/i.test(note[0]), 'patch note has no food words');
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
