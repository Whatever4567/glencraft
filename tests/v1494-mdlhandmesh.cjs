// GLX-MDLHANDMESH (v1.2.194): one Loop subdivision of the FP glove at load, behind window.__noMdlHandMesh (geometry swap only).
const fs = require('fs'), vm = require('vm'); const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const tag = '<script id="glx-mdlhandmesh">', i = html.indexOf(tag); ok(i > 0 && html.indexOf(tag, i + 1) < 0, 'one glx-mdlhandmesh script');
const src = html.slice(html.indexOf('\n', i) + 1, html.indexOf('</script>', i));
try { new vm.Script(src); ok(true, 'parses'); } catch (e) { ok(false, 'parses ' + e.message); }
ok(/GLX-MDLHANDMESH \(v1\.2\.194/.test(src), 'version line in the block header');
ok(src.includes('W.__noMdlHandMesh === true') && src.includes('s.orig'), 'flag-gated, original geometry restored');
ok(i > html.indexOf('<script id="glx-mdlhand">') && html.indexOf('<script id="glx-mdlhand">') > 0, 'after glx-mdlhand');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
ok(!/requestAnimationFrame|onBeforeRender|onAfterRender/.test(code), 'no per-frame hooks');
ok(/cache\.get\(g\)/.test(code) && /new WeakMap/.test(code), 'built once per geometry (cached)');
const sync = code.slice(code.indexOf('function sync'), code.indexOf('setInterval'));
ok(!/new |\.map\(|\.slice\(|\.concat\(|\{\s*\}/.test(sync.replace(/catch \(e\) \{/g, '')), 'no allocations in the sync tick (rescan only until found / every 4th tick)');
ok(!/\.quaternion|\.rotation\.|\.position\.set|POSES|seat\.|bindQ|\.skeleton\.bones|\.material\s*=|\.name\s*=\s*[^=]/.test(code.replace(/g\.name = \(src\.name/, '')), 'no bone, pose, seat, grip, material or node-name writes');
ok(/skinIndex/.test(code) && /skinWeight/.test(code), 'skin weights carried to new vertices');
const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1]; ok(/^1\.2\.(19[4-9]|2\d\d)$/.test(gv), 'version is 1.2.194 or later');
const note = html.match(/"v":"v1\.2\.194","d":"[^"]+","notes":(\[[^\]]+\])/); ok(note && /hand/i.test(note[1]) && !/\b(food|eat|meal|bread|cake|pie|apple|cheese|meat|soup|snack|tasty|chocolate|caramel|honey|coffee|sugar|sweet|juicy|crisp)\b/i.test(note[1]), 'v1.2.194 patch note is the hand, no food words');
console.log(fail ? 'FAIL' : 'PASS', pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
