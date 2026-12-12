// GLX-MDLNECK: face and neck finish behind window.__noMdlNeck (collar edge, collar AO + cavity, CC0 skin detail, phone 1024 head map).
const fs = require('fs'), vm = require('vm'); const html = fs.readFileSync(process.argv[2] || 'game.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const tag = '<script id="glx-mdlneck">', i = html.indexOf(tag); ok(i > 0 && html.indexOf(tag, i + 1) < 0, 'one glx-mdlneck script');
const src = html.slice(html.indexOf('\n', i) + 1, html.indexOf('</script>', i));
try { new vm.Script(src); ok(true, 'parses'); } catch (e) { ok(false, 'parses ' + e.message); }
ok(i > html.indexOf('<script id="glx-mdlhair"') && i > html.indexOf('<script id="glx-mdlface"'), 'after mdlface and mdlhair (wraps the same sync chain)');
ok(src.includes('W.__noMdlNeck === true') && src.includes('wrapped.mdlNeck = true'), 'flag-gated, installs once on __pilot1235.sync');
ok(/for \(const k in prior\) wrapped\[k\] = prior\[k\]/.test(src), 'keeps earlier sync markers');
ok(fs.existsSync('assets/tex/skin-detail-mdl.webp') && fs.statSync('assets/tex/skin-detail-mdl.webp').size < 120000, 'skin detail texture shipped and small');
ok(/CC0/.test(fs.readFileSync('tools/face-source/gen_skin_detail_mdl.py', 'utf8')) && /tex\/skin-detail-mdl\.webp/.test(fs.readFileSync('CREDITS.md', 'utf8')), 'texture source + CC0 credit');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/`[\s\S]*?`/g, '``');
ok(!/requestAnimationFrame|onBeforeRender|onAfterRender|setInterval\(sync/.test(code), 'no per-frame hooks of its own');
ok(!/getContext|willReadFrequently|getImageData|toDataURL/.test(code) && /createImageBitmap\(img, \{resizeWidth: 1024/.test(code), 'phone head map: createImageBitmap once, no canvas');
const ap = code.slice(code.indexOf('function apply'), code.indexOf('U.apply = apply'));
ok(!/new |\.map\(|\.slice\(|\.concat\(|\[\s*\]/.test(ap.replace('makeMat(cur)', '')), 'no allocations in the per-frame apply (outside the one-time setup)');
ok(!/morphTargetInfluences|\.quaternion|\.rotation\.|bindMatrix|boneInverses|\.skeleton\.bones\[/.test(code), 'no morph, bone, rest pose or bind writes');
ok(/EDGE_MAX: 0\.009/.test(src) && /U\.EDGE_MAX \/ m/.test(src), 'collar edge move capped at 9 mm');
const gvNow = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1];
const gv = (src.match(/\(v(\d+\.\d+\.\d+),/) || [])[1];   // the block's own release; later game versions are fine
const vn = v => (v || '0.0.0').split('.').map(Number).reduce((a, x) => a * 1000 + x, 0);
ok(!!gv && !!gvNow && vn(gv) <= vn(gvNow), 'block header names a released version ' + gv + ' (game ' + gvNow + ')');
const note = html.match(new RegExp('\\{"v": "v' + (gv || '').replace(/\./g, '\\.') + '", "d": "[^"]+", "notes": ("[^"]+")'));
ok(note && /neck|face|collar/i.test(note[1]) && !/\b(food|eat|eating|meal|bread|cake|pie|apple|cheese|meat|soup|snack|tasty|chocolate|caramel|honey|coffee|cream|peach|butter)\b/i.test(note[1]), 'patch note is the face/neck, no food words');
console.log(fail ? 'FAIL' : 'PASS', pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
