// GLX-MDLARM + MDLSLEEVE + MDLSHADE + MDLJAG: forearm reshape + tool sleeve, grazing shade, bump fade.
const fs = require('fs'), vm = require('vm'); const html = fs.readFileSync(process.argv[2] || 'index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) { pass++; console.log('ok  ', m); } else { fail++; console.log('FAIL', m); } };
const strip = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
function srcOf(id) {
  const tag = '<script id="' + id + '">', i = html.indexOf(tag);
  ok(i > 0 && html.indexOf(tag, i + 1) < 0, 'one ' + id + ' script');
  return i < 0 ? '' : html.slice(html.indexOf('\n', i) + 1, html.indexOf('</script>', i));
}
function parses(id, src) { try { new vm.Script(src); ok(true, id + ' parses'); } catch (e) { ok(false, id + ' parses ' + e.message); } }
const arm = srcOf('glx-mdlarm'), sl = srcOf('glx-mdlsleeve'), sh = srcOf('glx-mdlshade'), jag = srcOf('glx-mdljag');
parses('glx-mdlarm', arm); parses('glx-mdlsleeve', sl); parses('glx-mdlshade', sh); parses('glx-mdljag', jag);
ok(/W\.__noMdlArm === true/.test(arm) && /mdlArm\.orig/.test(arm), 'arm flag restores original Forearm1279 geometry');
ok(/fpForearm1279/.test(arm) && /LatheGeometry/.test(arm), 'arm targets Forearm1279 with a lathe, keeps the name');
ok(/W\.__noMdlArm !== true/.test(sl) && /forearmR/.test(sl) && /fb\.add\(m\)/.test(sl), 'sleeve parented to forearm.R, same arm flag');
ok(/KINDS = \{pick: 1, p760: 1, p761: 1, sword: 1, axe: 1, shovel: 1, hoe: 1\}/.test(sl), 'sleeve is for sword/tool kinds, not guns');
ok(/onBeforeRender = gate/.test(sl) && /FAR = \[1,0,0,0/.test(sl), 'hidden sleeve is parked far below the world, not collapsed at the origin');
ok(/W\.__noMdlShade === true/.test(sh) && /uMdlShade/.test(sh), 'shade is a material uniform behind __noMdlShade');
ok(/W\.__noMdlJag === true/.test(jag) && /uMdlJag/.test(jag) && /smoothstep\(0\.06, 0\.24/.test(jag), 'jag fades derivative bump at grazing angles');
const all = arm + '\n' + sl + '\n' + sh + '\n' + jag;
ok(!/morphTargetInfluences/.test(strip(all)), 'no morphTargetInfluences writes');
ok(!/requestAnimationFrame|onAfterRender/.test(all), 'no rAF or onAfterRender hooks');
ok((all.match(/onBeforeRender/g) || []).length <= 2, 'onBeforeRender is only the sleeve hide gate');
function syncBody(src) {
  const c = strip(src); const i = c.indexOf('function sync'); if (i < 0) return '';
  const j = c.indexOf('setInterval', i); return c.slice(i, j < 0 ? undefined : j);
}
for (const [n, src] of [['arm', arm], ['sleeve', sl], ['shade', sh], ['jag', jag]]) {
  let body = syncBody(src);
  // one-time first-discovery constructors are allowed; strip them before checking the recurrent path
  body = body.replace(/if \(!sl &&[\s\S]*?U\.sleeveTries[\s\S]*?\n\s*\}\s*\n\s*\}/, '/*setup*/')
             .replace(/if \(!tv\.[^;]+;/g, '')
             .replace(/if \(!uni\.[^;]+;/g, '');
  ok(!/new |\.map\(|\.concat\(/.test(body), n + ' recurrent sync has no allocations');
}
ok(!/\.quaternion|\.rotation\.|\.position\.set|POSES|seat\.|bindQ|\.skeleton\.bones\[/.test(strip(all)), 'no bone, pose, seat or grip writes');
ok(html.indexOf('<script id="glx-mdlarm">') > html.indexOf('<script id="glx-mdlhandmesh">'), 'after glx-mdlhandmesh');
console.log(fail ? 'FAIL' : 'PASS', pass + '/' + (pass + fail)); process.exit(fail ? 1 : 0);
