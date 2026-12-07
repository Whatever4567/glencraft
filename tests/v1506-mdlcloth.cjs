// GLX-MDLCLOTH: kilt, pin and sporran sway (vertex shader after skinning) behind window.__noMdlCloth, driven by __aniState.
const fs = require('fs'), vm = require('vm'); const html = fs.readFileSync(process.argv[2] || 'game.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const tag = '<script id="glx-mdlcloth">', i = html.indexOf(tag); ok(i > 0 && html.indexOf(tag, i + 1) < 0, 'one glx-mdlcloth script');
const src = html.slice(html.indexOf('\n', i) + 1, html.indexOf('</script>', i));
try { new vm.Script(src); ok(true, 'parses'); } catch (e) { ok(false, 'parses ' + e.message); }
ok(i > html.indexOf('<script id="glx-ani-state"') && i > html.indexOf('<script id="glx-ani-gait"'), 'after the Animations layers and GLX-ANISTATE');
ok(src.includes('W.__noMdlCloth === true') && src.includes('wrapped.mdlCloth = true') && /for \(const k in prior\) wrapped\[k\] = prior\[k\]/.test(src), 'flag-gated, wraps __pilot1235.sync once, keeps markers');
ok(/!W\.__noAniState/.test(src) && /W\.__aniState/.test(src) && /'velocity'/.test(src), 'reads __aniState (off switch respected) with a velocity fallback');
ok(/A\.heldKind === 'gun'/.test(src) && /GUN\[selId\]/.test(src) && /A\.dead/.test(src), 'eases out while a gun is held or when dead');
ok(/#include <skinning_vertex>/.test(src), 'sway is applied after skinning');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/`[\s\S]*?`/g, '``');
ok(!/morphTargetInfluences|\.quaternion|\.rotation\.|bindMatrix|boneInverses|\.skeleton\.bones\[|requestAnimationFrame/.test(code), 'no morph, bone, rest pose or rAF writes');
const stp = code.slice(code.indexOf('function step'), code.indexOf('function apply'));
ok(stp.length > 200 && !/new |\.map\(|\.slice\(|\.concat\(|\[\s*\]|\{\s*\}/.test(stp), 'no allocations in the per-frame step');
ok(/DRAG: 0\.05/.test(src) && /FLARE: 0\.03/.test(src) && /U\.DRAG \/ dl/.test(src), 'drag capped at 5 cm, flare at 3 cm');
ok(/s\.made\.size >= 24/.test(src), 'material re-wraps are cached and bounded');
const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1]; ok(!!gv && src.includes('(v' + gv + ','), 'block header names the shipped version ' + gv);
const note = html.match(new RegExp('\\{"v": "v' + (gv || '').replace(/\./g, '\\.') + '", "d": "[^"]+", "notes": ("[^"]+")'));
ok(note && /kilt/i.test(note[1]) && !/\b(food|eat|eating|meal|bread|cake|pie|apple|cheese|meat|soup|snack|tasty|chocolate|caramel|honey|coffee|cream|peach|butter)\b/i.test(note[1]), 'patch note is the kilt, no food words');
console.log(fail ? 'FAIL' : 'PASS', pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
