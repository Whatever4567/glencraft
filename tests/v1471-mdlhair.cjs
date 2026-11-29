// GLX-MDLHAIR (v1.2.173): shared hair material, root shade, scalp tint and far tint behind window.__noMdlHair.
const fs = require('fs'), vm = require('vm'); const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const tag = '<script id="glx-mdlhair">', i = html.indexOf(tag); ok(i > 0 && html.indexOf(tag, i + 1) < 0, 'one glx-mdlhair script');
const src = html.slice(html.indexOf('\n', i) + 1, html.indexOf('</script>', i));
try { new vm.Script(src); ok(true, 'parses'); } catch (e) { ok(false, 'parses ' + e.message); }
ok(src.includes('W.__noMdlHair') && src.includes('P.sync = wrapped'), 'flag-gated, runs after __pilot1235.sync');
ok(i > html.indexOf('W.PilotRuntimeFactory=create'), 'after the pilot runtime');
ok(fs.existsSync('assets/tex/hair-strand-1471.webp') && fs.existsSync('assets/tex/hair-strand-1471-n.webp'), 'textures shipped');
ok(fs.statSync('assets/tex/hair-strand-1471.webp').size < 120000 && fs.statSync('assets/tex/hair-strand-1471-n.webp').size < 120000, 'textures are small');
ok(fs.existsSync('tools/hair-source/gen_hair_1471.py') && /CC0/.test(fs.readFileSync('tools/hair-source/gen_hair_1471.py', 'utf8')), 'texture source + CC0 note in repo');
const apply = src.slice(src.indexOf('function apply'), src.indexOf('U.apply = apply'));
ok(!/new |\[\s*\]|\{\s*\}|\.map\(|\.slice\(|\.concat\(/.test(apply), 'no allocations in the per-frame path');
ok(!/bone\(|\.quaternion|\.rotation|__fpa|restore\(|helm_hair\]\s*=/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no bones, rest pose, __fpa or helm_hair writes');
ok(!/transparent\s*=\s*true|alphaTest/.test(src), 'hair stays opaque (no sorting)');
ok(/<script id="glx-mdlface">[\s\S]*<script id="glx-mdlhair">/.test(html), 'face patch still present before hair');
const gv=(html.match(/const GAME_VERSION = '([^']+)'/)||[])[1]; ok(/^1\.2\.(17[3-9]|1[89]\d|2\d\d)$/.test(gv), 'version is 1.2.173 or later');
const note=html.match(/"v":"v1\.2\.173","d":"[^"]+","notes":(\[[^\]]+\])/); ok(note && /hair/i.test(note[1]) && !/\b(food|eat|meal|bread|cake|pie|apple|cheese|meat|soup|snack|tasty|chocolate|caramel|honey|coffee)\b/i.test(note[1]), 'v1.2.173 patch note is the hair, no food words');
console.log(fail ? 'FAIL' : 'PASS', pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
