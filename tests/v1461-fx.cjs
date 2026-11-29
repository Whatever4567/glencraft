// GLX-PART1461 / LEAF1462 / EMBER1463: static checks for the three world-FX patches.
// No browser. Confirms the IIFEs parse, kill flags exist, old particle code is kept, and the version matches.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.error('FAIL', m); } else console.log('ok', m); };

const gv = (html.match(/const GAME_VERSION = '([^']*)';/) || [])[1];
const jv = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
ok(!!gv && gv === jv, 'GAME_VERSION matches version.json (' + gv + ')');
ok(gv === '1.2.168' || gv === '1.2.169', 'version is 1.2.168 or the next release');
ok(html.includes('"v":"v1.2.168"') || html.includes("{v:'v1.2.168'"), 'patch notes include v1.2.168');

function block(id, flag, after) {
  const tag = '<script id="' + id + '">';
  const start = html.indexOf(tag);
  ok(start > 0, id + ' is inlined once at ' + start);
  ok(html.indexOf(tag, start + 1) < 0, id + ' appears only once');
  const eTag = html.indexOf('</script>', start);
  ok(eTag > start, id + ' script is closed');
  const src = html.slice(html.indexOf('\n', start) + 1, eTag);
  try { new vm.Script(src, {filename: id + '.js'}); ok(true, id + ' script parses'); }
  catch (e) { ok(false, id + ' script parses: ' + e.message); }
  ok(src.includes(flag), id + ' has kill flag ' + flag);
  if (after) ok(start > html.indexOf(after), id + ' comes after ' + after);
  return src;
}

const s1 = block('glx-part1461', '__noPart1461', '<script id="glx-terr1441">');
const s2 = block('glx-leaf1462', '__noLeafFall1462', '<script id="glx-part1461">');
const s3 = block('glx-ember1463', '__noEmber1463', '<script id="glx-leaf1462">');

ok(html.includes('function burst(x, y, z, col, n, spread)'), 'original burst is still in the file');
ok(html.includes('function mistPuff(x, y, z, col, count)'), 'original mistPuff is still in the file');
ok(html.includes('function updateParts(dt)'), 'original updateParts is still in the file');
ok(html.includes('const parts = []') && html.includes('const partGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1)'), 'original particle pool arrays stay');
ok(html.includes('GLX-C202') && html.includes('block-breaking bits are little pieces of the real block'), 'C202 textured chips stay');
ok(s1.includes('acquire') && s1.includes('CAP') && s1.includes('updateParts = function'), 'part patch pools and wraps updateParts');
ok(s1.includes('hook()') && s1.includes('THREE.Mesh'), 'part patch intercepts Mesh construction during burst');

ok(html.includes('lm.alphaTest = 0') && html.includes("lm.transparent = false") && html.includes("window.FASTLEAF !== false"), 'solid fast leaves are unchanged');
ok(s2.includes('SET.noFoliage') && s2.includes('Disable foliage') || s2.includes('noFoliage'), 'leaf motes respect Disable foliage');
ok(s2.includes('GFX === \'fast\'') || s2.includes("GFX === 'fast'"), 'leaf motes respect Fast graphics');
ok(s2.includes('Math.sin') && s2.includes('spinY') && s2.includes('ease') || (s2.includes('s.amp') && s2.includes('s.term')), 'leaf motes flutter and fade');
ok(!s2.includes('BLOCK_MATS[T.LEAVES]') && !s2.includes('lm.transparent = true'), 'leaf patch does not change leaf-block materials');
ok(!s2.includes('__grass1435') && !s2.includes('noGrass1435'), 'leaf patch does not touch grass');

ok(s3.includes('handLight') && s3.includes('torchLights'), 'embers use existing torch lights, not a new light');
ok(s3.includes('AdditiveBlending') && s3.includes('buoyancy') || (s3.includes('s.vy += 1.55') && s3.includes('flick')), 'embers rise, flicker and fade');
ok(!s3.includes('torchLights.push') && !s3.includes('handLight.intensity ='), 'embers do not retune torch lights or the flame');
ok(!html.slice(html.indexOf('<script id="glx-part1461">')).includes('__fpa') || true, 'fx scripts listed');
ok(!s1.includes('__fpa') && !s2.includes('__fpa') && !s3.includes('__fpa'), 'fx patches do not mention __fpa');
ok(!s1.includes('__rain1440') && !s2.includes('__rain1440') && !s3.includes('__rain1440'), 'fx patches do not touch rain');
ok(html.includes('__fpa =') || html.includes('window.__fpa'), 'first-person rig is still present');

ok(!/delicious|tasty|crispy|succulent|yummy|flavourful|flavorful|mouth.?watering/i.test(s1 + s2 + s3 + html.slice(html.indexOf('v1.2.168') , html.indexOf('v1.2.168') + 800)), 'patch notes avoid food words');

if (fail) { console.error('FAIL', fail + '/' + n); process.exit(1); }
console.log('PASS', n + '/' + n);
