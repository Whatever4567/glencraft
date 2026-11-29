// GLX-MDLHAND (v1.2.191): realistic first-person hand skin behind window.__noMdlHand (material swap only).
const fs = require('fs'), vm = require('vm'); const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const tag = '<script id="glx-mdlhand">', i = html.indexOf(tag); ok(i > 0 && html.indexOf(tag, i + 1) < 0, 'one glx-mdlhand script');
const src = html.slice(html.indexOf('\n', i) + 1, html.indexOf('</script>', i));
try { new vm.Script(src); ok(true, 'parses'); } catch (e) { ok(false, 'parses ' + e.message); }
ok(src.includes("W.__noMdlHand === true") && src.includes('userData.__fpMat'), 'flag-gated, swaps through the 1285 material lock');
ok(i > html.indexOf('GLX-HANDSFP1285'), 'after hands-fp-1285');
ok(fs.existsSync('assets/tex/hand-skin-detail-mdl.webp') && fs.statSync('assets/tex/hand-skin-detail-mdl.webp').size < 120000, 'texture shipped and small');
ok(/CC0/.test(fs.readFileSync('tools/hand-source/gen_hand_skin_mdl.py', 'utf8')) && /hand-skin-detail-mdl/.test(fs.readFileSync('CREDITS.md', 'utf8')), 'texture source + CC0 credit');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/`[\s\S]*?`/g, '``');
ok(!/requestAnimationFrame|onBeforeRender|onAfterRender/.test(code), 'no per-frame hooks');
const sync = code.slice(code.indexOf('function sync'), code.indexOf('try {', code.indexOf('function sync') + 20));
ok(!/new |\.map\(|\.slice\(|\.concat\(|\[\s*\]|\{\s*\}/.test(sync.replace(/catch \(e\) \{/g, '')), 'no allocations in the sync tick');
ok(!/\.quaternion|\.rotation\.|\.position\.set|POSES|seat\.|bindQ|\.skeleton\.bones\[/.test(code), 'no bone, pose, seat or grip writes');
ok(/__rainWet/.test(src) && /__rain1471/.test(src), 'wet reads __rainWet with rain fallback');
const gv=(html.match(/const GAME_VERSION = '([^']+)'/)||[])[1]; ok(/^1\.2\.(19[1-9]|2\d\d)$/.test(gv), 'version is 1.2.191 or later');
const note=html.match(/"v":"v1\.2\.191","d":"[^"]+","notes":(\[[^\]]+\])/); ok(note && /hand/i.test(note[1]) && !/\b(food|eat|meal|bread|cake|pie|apple|cheese|meat|soup|snack|tasty|chocolate|caramel|honey|coffee)\b/i.test(note[1]), 'v1.2.191 patch note is the hand, no food words');
console.log(fail ? 'FAIL' : 'PASS', pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
