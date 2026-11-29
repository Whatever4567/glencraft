// GLX-USERTEX1478 (v1.2.194): Frankie photo surfaces - static checks.
// Run: node tests/v1478-usertex.mjs   (browser checks: tests/v1478-usertex-browser.mjs)
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const html = fs.readFileSync(new URL('index.html', root), 'utf8');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

const m = /<script id="glx-usertex1478">([\s\S]*?)<\/script>/.exec(html);
ok(!!m, 'glx-usertex1478 present');
const blk = m ? m[1] : '';
{ let e = null; try { new Function(blk); } catch (x) { e = x; } ok(!e, 'glx-usertex1478 parses' + (e ? ': ' + e.message : '')); }
ok(html.indexOf('<script id="glx-usertex1478">') > html.indexOf('<script id="glx-tex1472">'), 'runs after GLX-TEX1472');
ok(html.indexOf('<script id="glx-usertex1478">') > html.indexOf('<script id="glx-tex1470">'), 'runs after GLX-TEX1470');
ok(html.indexOf('<script id="glx-usertex1478">') > html.indexOf('<script id="glx-tex1403">'), 'runs after GLX-TEX1403');
ok(/WIN\.__noUserTex \|\| WIN\.__noUserTex1478/.test(blk) && blk.includes("getItem('glen_usertex') === 'off'") && blk.includes('nousertex'), 'parent off: __noUserTex / glen_usertex / ?nousertex');
ok(/WIN\.__userTex = /.test(blk), 'own state object __userTex');
ok(blk.includes('__noMossPhoto') && blk.includes('__noPhotoCobble') && blk.includes('__noPhotoBrick') && blk.includes('__noPhotoBlackstone') && blk.includes('__noPhotoGravel'), 'sub-flags for moss, cobble, brick, blackstone, gravel');
ok(blk.includes('__noPhotoMossyCobble') && !/FILE[^;]*mossy/.test(blk), 'mossy cobble flag reserved; no mossy key in FILE');
ok(/const CAP = LOW \? 512 : 1024;/.test(blk), 'phones/TVs 512 px, others 1024');
ok(/BAK\.set\(cur, \{w: cur\.width/.test(blk) && /function restore\(\)/.test(blk), 'originals kept (backup) and restorable');
ok(/__tp1478/.test(blk), 'own paint mark (__tp1478)');
ok(!/cur\.__b1459 = 0/.test(blk), 'does not hand anything to GLX-BRICK1459');
const FILEm = /\n  const FILE = (\{[^}]*\})/.exec(blk);
const FILE = FILEm ? Function('return ' + FILEm[1])() : {};
const WANT = ['blackstone', 'cobblestone', 'gravel', 'house_brick', 'moss_block'];
ok(JSON.stringify(Object.keys(FILE).sort()) === JSON.stringify(WANT), 'exactly the 5 existing-block keys (' + Object.keys(FILE).sort() + ')');
ok(!Object.keys(FILE).some(k => /stone_bricks|grass|planks|log_|leaves|wood|glass|CLANCOBBLE|mossy/.test(k)), 'never castle stone_bricks, grass, wood, leaves, glass, clan cobble or a new mossy block');
ok(/const NEVER = \/\^\(stone_bricks\|grass_top\|grass_side\|glass\|CLANCOBBLE\|CLANCOBBLEDAMP\)\$\|\^\(leaves\|log_\|planks\)\//.test(blk), 'NEVER guard includes castle brick, clan cobble, grass, glass, leaves and wood');
ok(html.includes('GLX-C107') && html.includes('GLX-TEX1470') && html.includes('GLX-TEX1472') && html.includes('GLX-TEX1403') && html.includes('GLX-BRICK1459'), 'older texture code kept');
ok(!/T\.MOSSYCOBBLE\s*=/.test(blk) && !/T\.MOSSYCOBBLE\s*=/.test(html.split('<script id="glx-usertex1478">')[1].split('</script>')[0]), 'this pack does not assign T.MOSSYCOBBLE');
ok(!/T\.BLACKSTONE_BRICK|polished_blackstone/.test(blk), 'this pack does not invent a blackstone-bricks block');

const webpSize = b => { const f = b.toString('ascii', 12, 16);
  if (f === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (f === 'VP8L') { const v = b.readUInt32LE(21); return [(v & 0x3fff) + 1, ((v >> 14) & 0x3fff) + 1]; }
  if (f === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; return null; };
let total = 0;
const files = [...new Set(Object.values(FILE)), 'mossy_cobble'];
for (const f of files) {
  const p = new URL('assets/tex/' + f + '-1478.webp', root);
  const ex = fs.existsSync(p); ok(ex, 'asset ' + f + '-1478.webp');
  if (ex) { const b = fs.readFileSync(p); total += b.length; const s = webpSize(b); ok(b.toString('ascii', 0, 4) === 'RIFF' && s && s[0] === 1024 && s[1] === 1024, f + ' is 1024x1024 webp (' + (s && s.join('x')) + ')'); }
}
ok(total < 3.2 * 1048576, 'new assets total ' + Math.round(total / 1024) + ' KB (< 3.2 MB)');
ok(fs.existsSync(new URL('tools/tex-polish-source/make_usertex1478.py', root)), 'generator in tools/tex-polish-source');
ok(fs.existsSync(new URL('tools/tex-polish-source/user-photos/moss-photo.jpg', root)), 'original moss photo kept');
ok(fs.existsSync(new URL('tools/tex-polish-source/user-photos/gravel-photo.jpg', root)), 'original gravel photo kept');
const src = fs.readFileSync(new URL('tools/tex-polish-source/SOURCES.md', root), 'utf8');
ok(['moss-photo.jpg', 'cobble-photo.jpg', 'house-brick-photo.jpg', 'blackstone-bricks-photo.jpg', 'gravel-photo.jpg', 'mossy-cobble-photo.jpg', 'Frankie'].every(s => src.includes(s)), 'SOURCES.md lists Frankie photos');
const cred = fs.readFileSync(new URL('CREDITS.md', root), 'utf8');
ok(cred.includes('GLX-USERTEX1478') && cred.includes('Frankie Maxwell'), 'CREDITS names Frankie and the pack');

const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1];
const jv = JSON.parse(fs.readFileSync(new URL('version.json', root), 'utf8')).v;
ok(!!gv && gv === jv && gv === '1.2.194', 'GAME_VERSION matches version.json and is 1.2.194 (' + gv + ')');
const note = /\{"v":"v1\.2\.194"[^\n]*\n/.exec(html);
ok(!!note, 'patch note entry v1.2.194');
ok(note && !/\b(food|eat|eats|bread|cake|crust|meat|cookie|pie|apple|soup|haggis|neep|tattie|porridge|cheese|sugar|candy|chocolate|biscuit|toast|butter|cream|honey|salt|pepper|spice|sauce|recipe|flavou?r|tasty|delicious|bake|baked|cook|chips?|crisps?|fruit|egg|jam|tea|coffee|milk)\b/i.test(note[0]), 'patch note has no food words');
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
