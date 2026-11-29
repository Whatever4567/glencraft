// GLX-MDLFACE (v1.2.170): visible blink + livelier eye darts on the Scottish player, flag window.__noMdlFace.
const fs = require('fs'); const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1];
ok(/^1\.2\.(17\d|1[89]\d)$/.test(gv), 'version is 1.2.170 or later');
ok(html.includes('"v":"v1.2.170"'), 'patch notes include v1.2.170');
const i = html.indexOf('/* GLX-MDLFACE'), j = html.indexOf('</script>', i), src = html.slice(i, j);
ok(i > 0 && src.includes('window.__noMdlFace = true puts the old behaviour back'), 'patch present and documented');
ok(src.includes('W.__noMdlFace') && src.includes('P.sync = wrapped'), 'flag-gated, runs after __pilot1235.sync');
ok(html.indexOf('/* GLX-MDLFACE') > html.indexOf('W.PilotRuntimeFactory=create'), 'installed after the pilot runtime');
const apply = src.slice(src.indexOf('function blinkK'), src.indexOf('U.apply = apply'));
ok(!/new |\[\s*\]|\{\s*\}|=>\s*\(|\.map\(|\.slice\(|\.concat\(/.test(apply.replace(/\/\/[^\n]*/g, '')), 'no allocations in the per-frame path');
ok(!/bone\(|\.quaternion|\.rotation|__fpa|restore\(/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no bones, rest pose or __fpa touched');
global.window = {}; global.performance = {now: () => 0};
const realSet = global.setInterval; global.setInterval = () => 0;
eval(src); global.setInterval = realSet;
const U = window.__mdlFace; ok(U && typeof U.apply === 'function' && !U.err, 'IIFE runs');
// simulated model: blink timer, shut hold and intervals at 12 fps
let t = 0; U.clock = () => t; const inf = [0, 0, 0, 0, 0, 0];
const near = {regions: {visual_head_hair_eyes: {o: {traverse: f => f({isMesh: true, morphTargetDictionary: {blink: 0, look_left: 1, look_right: 2, look_up: 3, look_down: 4, helm_hair: 5}, morphTargetInfluences: inf})}}}};
const model = {userData: {pilot: {near}, pilotLife: {look: [0.45, -0.2]}}};
let shutRun = 0, maxShut = 0, peak = 0;
for (t = 0; t < 120; t += 1 / 12) { U.apply(model); peak = Math.max(peak, inf[0]); if (inf[0] >= U.PEAK - 1e-9) { shutRun += 1 / 12; maxShut = Math.max(maxShut, shutRun); } else shutRun = 0; }
const ints = Array.from(U.log.slice(0, Math.min(U.logN, 64))), single = ints.filter(v => v > 1);
ok(Math.abs(peak - 1.25) < 1e-9, 'blink peak 1.25');
ok(single.length > 15 && Math.min(...single) >= 2 - 1e-9 && Math.max(...single) <= 6 + 1e-9, 'single-blink intervals 2-6 s (' + single.length + ')');
ok(ints.every(v => v > 1 || Math.abs(v - 0.34) < 1e-6), 'double blinks at 0.34 s only');
ok(maxShut >= 0.08, 'shut hold seen at 12 fps (' + maxShut.toFixed(3) + ' s)');
ok(Math.abs(inf[1] - 0.9) < 1e-9, 'eye darts doubled (0.45 -> 0.9)');
window.__noMdlFace = true; inf.fill(0.33); U.apply(model); ok(inf.every(v => v === 0.33), '__noMdlFace = true leaves the old morphs alone');
console.log(fail ? 'FAIL' : 'PASS', pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
