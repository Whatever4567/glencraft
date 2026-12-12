// GLX-BUFFPLAYER: static checks (placement before the pilot loader, off switch, 58-joint relax scoped to the buff scene,
// fallback to the original file, cloth/kilt reweight/torso sides gated for the buff model only, assets present)
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const a = html.indexOf('<script id="glx-buffplayer">'); ok(a > 0, 'block present');
const src = html.slice(a, html.indexOf('</script>', a));
const pilot = html.indexOf('/* GLX-APPROVED-PILOT-1235 */'), pn = html.indexOf('<script id="glx-mdlphonenear">');
ok(a > pn && a < pilot, 'between GLX-MDLPHONENEAR and the pilot loader (must patch GLTFLoader before the player loads)');
ok(/W\.__noBuffPlayer === true/.test(src) && /noBuffPlayer=1/.test(src), 'off switch ?noBuffPlayer=1 / window.__noBuffPlayer');
ok(/scottish-buff-with-jetpack\.glb/.test(src) && /scottish-buff-near-jetpack\.glb/.test(src) && !/scottish-buff-far/.test(src), 'TV + phone near files; far LOD untouched');
ok(/__noMdlPhoneNear !== true/.test(src) && /QUALITY === 'phone'/.test(src), 'phone path follows GLX-MDLPHONENEAR');
ok(/prior\.call\(self, url, onLoad, onProgress, onError\)/.test(src), 'load failure falls back to the original file');
ok(/isInterleavedBufferAttribute/.test(src), 'de-interleaves once after load');
ok(/buffPlayer1286 = 1/.test(src), 'marks the buff scene');
const relax = html.slice(pilot, pilot + 20000);
ok(/bones\.length!==40&&!\(o\.skeleton\.bones\.length===58&&r\.userData&&r\.userData\.buffPlayer1286/.test(relax), '40-joint check relaxed for the marked 58-joint buff scene only');
ok(/throw Error\('Pilot skeleton mismatch'\)/.test(relax), 'mismatch check kept for every other model');
ok(/__mergeScottish1236/.test(src) && /setAttribute\('skinIndex', si\)/.test(src), 'load-time kilt reweight undone for the buff scene');
ok(/W\.__noMdlCloth = true/.test(src) && /U\.cloth/.test(src), 'GLX-MDLCLOTH off for the buff model, restored if the pilot fails');
ok(/userData\.torsoSides1262 = 1/.test(src) && /Linen\|eee6d6/.test(src), 'torsoSides1262 side panels skipped on the buff linen shirt');
ok(!/requestAnimationFrame|onBeforeRender/.test(src), 'no per-frame work');
for (const f of ['scottish-buff-with-jetpack.glb', 'scottish-buff-near-jetpack.glb']) ok(fs.existsSync(path.join(root, 'assets/models/scottish-buff-v1', f)), 'asset ' + f);
const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1], bv = (src.match(/\(v(\d+\.\d+\.\d+),/) || [])[1];
const cmp = (x, y) => { const p = x.split('.').map(Number), q = y.split('.').map(Number); for (let i = 0; i < 3; i++) if (p[i] !== q[i]) return p[i] - q[i]; return 0; };
ok(gv && bv && cmp(gv, bv) >= 0, 'GAME_VERSION ' + gv + ' >= block version ' + bv);
console.log(pass + '/' + (pass + fail) + ' passed'); process.exit(fail ? 1 : 0);
