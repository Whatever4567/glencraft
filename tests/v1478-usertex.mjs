// GLX-USERTEX1478 (v1.2.195): Frankie photo surfaces - static checks.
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
ok(html.indexOf('<script id="glx-usertex1478">') > html.indexOf('<script id="glx-tex1393">'), 'runs after GLX-TEX1393');
ok(/WIN\.__noUserTex \|\| WIN\.__noUserTex1478/.test(blk) && blk.includes("getItem('glen_usertex') === 'off'") && blk.includes('nousertex'), 'parent off: __noUserTex / glen_usertex / ?nousertex');
ok(/WIN\.__userTex = /.test(blk), 'own state object __userTex');
ok(['__noMossPhoto','__noPhotoCobble','__noPhotoBrick','__noPhotoStoneBrick','__noPhotoBlackstone','__noPhotoGravel','__noPhotoDirt','__noPhotoHeather','__noPhotoLava','__noPhotoMagma','__noPhotoFlowstone','__noPhotoHangMoss','__noPhotoHellrock'].every(f => blk.includes(f)), 'sub-flags for all 13 wired keys');
ok(blk.includes('__noPhotoMossyCobble') && !/FILE[^;]*mossy/.test(blk), 'mossy cobble flag reserved; no mossy key in FILE');
ok(/const CAP = LOW \? 512 : 1024;/.test(blk), 'phones/TVs 512 px, others 1024');
ok(/BAK\.set\(cur, \{w: cur\.width/.test(blk) && /function restore\(\)/.test(blk), 'originals kept (backup) and restorable');
ok(/__tp1478/.test(blk), 'own paint mark (__tp1478)');
ok(!/cur\.__b1459 = 0/.test(blk) && /if \(key === 'stone_bricks'\) cur\.__b1459 = 1/.test(blk), 'stone_bricks photo is excluded from the BRICK1459 retint (__b1459 = 1)');
ok(/Dirt is only the dirt block/.test(blk) && !/\bdirt: 'grass_side'/.test(blk), 'dirt is only the dirt block');
ok(/GLX-C265/.test(blk) && /MeshBasic/.test(blk), 'lava shader / magma glow called out and left alone');
const FILEm = /\n  const FILE = (\{[^}]*\})/.exec(blk);
const FILE = FILEm ? Function('return ' + FILEm[1])() : {};
const WANT = ['blackstone','cobblestone','dirt','flowstone','gravel','heather','hellrock','hmoss','house_brick','lava','magma','moss_block','stone_bricks'];
ok(JSON.stringify(Object.keys(FILE).sort()) === JSON.stringify(WANT), 'exactly the 13 existing-block keys (' + Object.keys(FILE).sort() + ')');
ok(!Object.keys(FILE).some(k => /grass|planks|log_|leaves|wood|glass|CLANCOBBLE|mossy/.test(k)), 'never grass, wood, leaves, glass, clan cobble or a new mossy block');
ok(/const NEVER = \/\^\(grass_top\|grass_side\|glass\|CLANCOBBLE\|CLANCOBBLEDAMP\)\$\|\^\(leaves\|log_\|planks\)\//.test(blk), 'NEVER guard includes clan cobble, grass, glass, leaves and wood');
ok(html.includes('GLX-C107') && html.includes('GLX-TEX1470') && html.includes('GLX-TEX1472') && html.includes('GLX-TEX1403') && html.includes('GLX-BRICK1459') && html.includes('GLX-TEX1393') && html.includes('GLX-C265'), 'older texture and lava-flow code kept');
ok(!/T\.MOSSYCOBBLE\s*=/.test(blk), 'this pack does not assign T.MOSSYCOBBLE');
ok(html.includes('__noMdlHandMesh') && html.includes('"v":"v1.2.194"') && /Smoother first-person hand/.test(html), 'keeps Modelz v1.2.194 hand-mesh note and flag');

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
ok(total < 6.5 * 1048576, 'new assets total ' + Math.round(total / 1024) + ' KB (< 6.5 MB)');
ok(fs.existsSync(new URL('tools/tex-polish-source/make_usertex1478.py', root)), 'generator in tools/tex-polish-source');
ok(fs.existsSync(new URL('tools/tex-polish-source/user-photos/gravel-photo-v2.jpg', root)), 'newer gravel photo kept');
ok(fs.existsSync(new URL('tools/tex-polish-source/user-photos/dirt-photo.jpg', root)), 'original dirt photo kept');
ok(fs.existsSync(new URL('tools/tex-polish-source/user-photos/stone-bricks-photo.jpg', root)), 'original stone brick photo kept');
const src = fs.readFileSync(new URL('tools/tex-polish-source/SOURCES.md', root), 'utf8');
ok(['dirt-photo.jpg','gravel-photo-v2.jpg','heather-photo.jpg','lava-photo.jpg','magma-photo.jpg','flowstone-photo.jpg','hanging-moss-photo.jpg','hellrock-photo.jpg','stone-bricks-photo.jpg','Frankie'].every(s => src.includes(s)), 'SOURCES.md lists Frankie photos');
const cred = fs.readFileSync(new URL('CREDITS.md', root), 'utf8');
ok(cred.includes('GLX-USERTEX1478') && cred.includes('Frankie Maxwell'), 'CREDITS names Frankie and the pack');

const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1];
const jv = JSON.parse(fs.readFileSync(new URL('version.json', root), 'utf8')).v;
ok(!!gv && gv === jv && gv === '1.2.195', 'GAME_VERSION matches version.json and is 1.2.195 (' + gv + ')');
const note = /\{"v":"v1\.2\.195"[^\n]*\n/.exec(html);
ok(!!note, 'patch note entry v1.2.195');
ok(html.includes('"v":"v1.2.194"') && /Smoother first-person hand/.test(html), 'keeps the live v1.2.194 Modelz patch note');
ok(note && !/\b(food|eat|eats|bread|cake|crust|meat|cookie|pie|apple|soup|haggis|neep|tattie|porridge|cheese|sugar|candy|chocolate|biscuit|toast|butter|cream|honey|salt|pepper|spice|sauce|recipe|flavou?r|tasty|delicious|bake|baked|cook|chips?|crisps?|fruit|egg|jam|tea|coffee|milk)\b/i.test(note[0]), 'patch note has no food words');
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
