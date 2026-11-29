// GLX-REAL1460: static checks for the golden-hour atmosphere / relief / heather / pine needle patch, plus (when a glslang
// binary is available via GLSLANG=/path/to/glslang or on PATH) a real GLSL compile of every shader it changes:
// three.js r128 Phong / Lambert / Basic (plain and instanced), the shared texture-array terrain shader (WebGL2) and the two
// decoration card materials, on WebGL1 and WebGL2 prefixes. No browser: three.js runs in node, only shader strings are built.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const lines = html.split('\n');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.error('FAIL', m); } else console.log('ok', m); };

const start = html.indexOf('GLX-REAL1460 (');
ok(start > 0, 'GLX-REAL1460 is inlined');
const sTag = html.lastIndexOf('<script>', start), eTag = html.indexOf('</script>', start);
const src = html.slice(sTag + 8, eTag);
try { new vm.Script(src, {filename: 'real1460.js'}); ok(true, 'real1460 script parses'); } catch (e) { ok(false, 'real1460 script parses: ' + e.message); }
ok(src.trim() === fs.readFileSync(path.join(root, 'tools/realism-source/real1460.js'), 'utf8').trim(), 'inlined block matches tools/realism-source/real1460.js');
for (const f of ['__noReal1460', "glen_real1460", '__noReal1460Atmo', '__noReal1460Bump', '__noReal1460Heather', '__noReal1460Pine']) ok(src.includes(f), 'off switch ' + f);
ok(!/WebGLRenderTarget|EffectComposer|CubeCamera|Reflector|castShadow = true|setPixelRatio/.test(src), 'no render targets, post-processing, shadow casters or pixel-ratio changes');
ok(/if \(PF \|\| G === 'fast'\) \{ U\.tier = 'off'; return; \}/.test(src), 'Fast graphics and Performance mode get nothing');
ok(/const FOL = REAL &&/.test(src), 'decoration only on Realistic / Photo-real');
ok(!/transparent: true/.test(src) && /alphaTest: 0\.5/.test(src), 'decoration cards are alpha-tested, not blended');
ok(!/LEAVES[^\n]*transparent|\.transparent = true|alphaTest = /.test(src), 'leaf blocks are never made transparent');
ok(!/__noGrass1435|grass1435\(/.test(src), 'does not touch the 3D grass code');
ok(html.includes("if (WIN.__noGrass1435 === undefined) WIN.__noGrass1435 = 1;"), '3D grass default unchanged');
ok(!/world\[[^\]]*\]\s*=[^=]/.test(src), 'never writes block data');
ok(/__lminU/.test(src), 'decoration respects the minimum block light');
const gv = html.match(/const GAME_VERSION = '([^']*)';/)[1], jv = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
ok(gv === jv, 'GAME_VERSION matches version.json (' + gv + ')');
ok(html.includes('{"v":"v' + gv + '"'), 'patch notes entry for ' + gv);
{ const m = html.match(new RegExp('\\{"v":"v' + gv.replace(/\./g, '\\.') + '","d":"[^"]+","notes":(\\[[^\\]]+\\])')); ok(!!m && /heather/i.test(html.slice(html.indexOf('{"v":"v1.2.159-realism"'), html.indexOf('{"v":"v1.2.158"', html.indexOf('{"v":"v1.2.159-realism"')))) && !/\b(food|hungry|eat|eaten|meal|dinner|lunch|breakfast|haggis|tatties|neeps|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe)\b/i.test(m[1]), 'patch notes present, no food words'); }
const adir = path.join(root, 'assets/realism');
let tot = 0; for (const f of ['heather_clump.webp', 'pine_sprigs.webp']) { const p = path.join(adir, f); ok(fs.existsSync(p), 'asset ' + f); if (fs.existsSync(p)) tot += fs.statSync(p).size; ok(src.includes("'" + f + "'"), 'asset referenced ' + f); }
ok(tot < 200 * 1024, 'realism assets are small (' + Math.round(tot / 1024) + ' KB)');
ok(fs.existsSync(path.join(adir, 'CREDITS.md')) && /CC0/.test(fs.readFileSync(path.join(adir, 'CREDITS.md'), 'utf8')), 'assets/realism/CREDITS.md lists CC0 sources');
ok(/paintHeather/.test(src) && /paintPine/.test(src), 'painted fallback textures when assets fail to load');

// ---------- run the patch in node against three.js r128 ----------
const threeLine = lines.findIndex(l => l.startsWith('!function(t,e){') && l.includes('const e="128"'));
const base = {console, Math, Date, Float32Array, Uint16Array, Uint8Array, Int32Array, Uint32Array, Int8Array, Int16Array, Float64Array, ArrayBuffer, DataView, Map, Set, WeakMap, WeakSet, Symbol, Promise, JSON, Object, Array, String, Number, Boolean, Error, RegExp, parseInt, parseFloat, isNaN, performance};
const sb = Object.assign({}, base, {setTimeout: () => 0, setInterval: () => 0, clearInterval() {}});
sb.window = sb; sb.self = sb; sb.navigator = {userAgent: 'node', deviceMemory: 8, hardwareConcurrency: 8};
sb.document = {createElementNS: () => ({style: {}, getContext: () => null}), createElement: () => ({style: {}, getContext: () => null})};
vm.createContext(sb); vm.runInContext(lines[threeLine], sb);
const THREE = sb.THREE; ok(!!THREE && THREE.REVISION === '128', 'three.js r128 loaded in node');
function runTier(gfx, perf) {
  const s2 = Object.assign({}, base, {THREE, setTimeout: () => 0, setInterval: () => 0, clearInterval() {}});
  s2.window = s2; s2.navigator = sb.navigator; s2.document = sb.document;
  vm.createContext(s2);
  vm.runInContext(`var GFX = ${JSON.stringify(gfx)}; var PERF = ${perf}; var scene = new THREE.Scene(); var camera = new THREE.PerspectiveCamera(); var localStorage = {getItem: () => null};
    var skyUniforms = {sunDir: {value: new THREE.Vector3(90, 10, 30)}}; var daylight = 1; var started = true; var caveK = 0, caveL = 0; var weather = {dark: 0};
    var matCache = {stone: new THREE.MeshPhongMaterial({map: new THREE.Texture()}), water: new THREE.MeshLambertMaterial({transparent: true})};
    var updateSky = function () { return 1; };\n` + src, s2);
  return s2;
}
for (const [g, p] of [['fast', false], ['photo', true]]) { const s = runTier(g, p); ok(s.__real1460.tier === 'off', 'tier off for ' + g + (p ? ' + Performance' : '')); }
const S = runTier('photo', false), R = S.__real1460;
ok(!R.err && R.tier === 'real', 'photo tier on a computer (' + R.tier + (R.err ? ' ' + R.err : '') + ')');
ok(runTier('fancy', false).__real1460.tier === 'mid', 'fancy tier is mid on a computer (atmosphere only)');
{ const sp = runTier.bind(null); sb.navigator.deviceMemory = 2; ok(runTier('fancy', false).__real1460.tier === 'off-phone-fancy', 'fancy on a 2 GB phone is unchanged'); ok(runTier('realistic', false).__real1460.tier === 'real-phone', 'realistic on a 2 GB phone is the phone tier'); sb.navigator.deviceMemory = 8; }
vm.runInContext('__real1460.sweep(); updateSky(0.016);', S);
ok(R.wrapped >= 1, 'materials wrapped by the sweep (' + R.wrapped + ')');
ok(R.k && R.k[0] > 0 && R.k[1] > 0, 'atmosphere uniforms live in daylight (' + R.k + ')');
vm.runInContext('caveK = 1; updateSky(0.016);', S);
ok(R.k[0] === 0 && R.k[1] === 0 && R.k[2] === 0, 'atmosphere fully off in caves');
vm.runInContext('caveK = 1; updateSky(0.016);', S);
ok(R.k[3] === 0 && R.k[4] >= 0.28, 'in caves: no bounce fill, only the game minimum light (' + R.k + ')');
vm.runInContext('caveK = 0; updateSky(0.016);', S);
ok(R.k[3] > 0 && R.k[4] >= 0.28, 'daylight: bounce fill on, minimum light about 30% (' + R.k + ')');
ok(/__noReal1460Fill/.test(src) && /__noReal1460Sky/.test(src), 'fill and sky off switches');
ok(/const BUMP = !WIN.__noReal1460Bump && REAL && !PHONE;/.test(src), 'relief never on phones');
vm.runInContext('caveK = 0; DIM = {cur: "hell"}; updateSky(0.016);', S);
ok(R.k[0] === 0 && R.k[1] === 0, 'atmosphere off in other realms');

// ---------- GLSL ----------
let glslang = process.env.GLSLANG || '';
if (!glslang) { try { glslang = cp.execSync('command -v glslang || command -v glslangValidator', {encoding: 'utf8'}).trim(); } catch (_) {} }
if (!glslang && fs.existsSync('/tmp/glslang/bin/glslang')) glslang = '/tmp/glslang/bin/glslang';
if (!glslang) console.log('skip GLSL compile (no glslang binary)');
else {
  const resolve = s => s.replace(/^[ \t]*#include +<([\w\d./]+)>/gm, (m, k) => resolve(THREE.ShaderChunk[k]));
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'r1460-'));
  const LIGHTS = ['#define NUM_DIR_LIGHTS 1', '#define NUM_POINT_LIGHTS 2', '#define NUM_SPOT_LIGHTS 0', '#define NUM_RECT_AREA_LIGHTS 0', '#define NUM_HEMI_LIGHTS 1', '#define NUM_DIR_LIGHT_SHADOWS 0', '#define NUM_POINT_LIGHT_SHADOWS 0', '#define NUM_SPOT_LIGHT_SHADOWS 0', '#define NUM_CLIPPING_PLANES 0', '#define UNION_CLIPPING_PLANES 0'];
  function compile(tag, sh, defs, gl2) {
    const d = defs.concat(LIGHTS).join('\n');
    const vPre = (gl2 ? '#version 300 es\n#define average three_average\n#define attribute in\n#define varying out\n#define texture2D texture\n' : '#version 100\n') + 'precision highp float;\nprecision highp int;\n' + d + `
uniform mat4 modelMatrix; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform mat4 viewMatrix; uniform mat3 normalMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;
#ifdef USE_INSTANCING
attribute mat4 instanceMatrix;
#endif
attribute vec3 position; attribute vec3 normal; attribute vec2 uv;
`;
    const fPre = (gl2 ? '#version 300 es\n#define average three_average\n#define varying in\nout highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n#define texture2D texture\n' : '#version 100\n') + 'precision highp float;\nprecision highp int;\n' + d + `
uniform mat4 viewMatrix; uniform vec3 cameraPosition; uniform bool isOrthographic;
vec4 linearToOutputTexel( vec4 value ) { return value; }
vec4 mapTexelToLinear( vec4 value ) { return value; }
`;
    const v = vPre + resolve(sh.vertexShader), f = fPre + resolve(sh.fragmentShader);
    fs.writeFileSync(path.join(tmp, tag + '.vert'), v); fs.writeFileSync(path.join(tmp, tag + '.frag'), f);
    for (const ext of ['vert', 'frag']) {
      let out = '', code = 0; try { out = cp.execFileSync(glslang, [path.join(tmp, tag + '.' + ext)], {encoding: 'utf8'}); } catch (e) { code = 1; out = (e.stdout || '') + (e.stderr || ''); }
      ok(code === 0, 'GLSL ' + ext + ' compiles (' + tag + ')' + (code ? '\n' + out.split('\n').filter(l => /ERROR/.test(l)).slice(0, 6).join('\n') : ''));
    }
    // the varying is written in the vertex shader whenever the fragment shader reads it
    if (/vR60P/.test(f)) ok(/vR60P\s*=/.test(v), 'vR60P written in the vertex shader (' + tag + ')');
  }
  const lib = k => ({uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib[k].uniforms), vertexShader: THREE.ShaderLib[k].vertexShader, fragmentShader: THREE.ShaderLib[k].fragmentShader});
  for (const gl2 of [false, true]) for (const inst of [false, true]) {
    const sfx = (inst ? '-inst' : '') + (gl2 ? '-gl2' : '');
    for (const [k, def] of [['phong', '#define PHONG'], ['lambert', '#define LAMBERT'], ['basic', '#define BASIC']]) {
      const sh = lib(k); ok(R.inject(sh) === true, 'inject ' + k + sfx);
      ok(sh.uniforms.uR60A && sh.uniforms.uR60A.value === R.uni.UA.value, 'shared uniforms attached ' + k + sfx);
      compile(k + sfx, sh, [def, '#define USE_MAP', '#define USE_UV', '#define USE_FOG'].concat(inst ? ['#define USE_INSTANCING'] : []), gl2);
    }
  }
  // fill is in lit Phong / Lambert blocks only
  { const p = lib('phong'); R.inject(p); ok(/#define R60_FILL/.test(p.fragmentShader) && /#define R60_NRM/.test(p.fragmentShader) && p.uniforms.uR60F, 'Phong gets fill + floor');
    const l = lib('lambert'); R.inject(l); ok(/#define R60_FILL/.test(l.fragmentShader) && !/#define R60_NRM/.test(l.fragmentShader), 'Lambert gets the floor');
    const b = lib('basic'); R.inject(b); ok(!/#define R60_FILL/.test(b.fragmentShader), 'unlit Basic gets no fill');
    const pp = lib('phong'); pp.fragmentShader = 'varying vec3 vWorldPos1312;\n' + pp.fragmentShader; R.inject(pp); ok(/#define R60_FILL/.test(pp.fragmentShader), 'fill still found when other patches prepend lines'); }
  // sky plate: the real PLATE_FRAG with the zenith / seam fix applied
  { const i0 = html.indexOf('const PLATE_FRAG = ['), i1 = html.indexOf("].join('\\n');", i0);
    const arr = vm.runInNewContext('[' + html.slice(html.indexOf('[', i0) + 1, i1) + ']');
    let f = arr.join('\n'); ok(f.includes(R.SKY.A1) && f.includes(R.SKY.A2) && f.includes(R.SKY.A3), 'sky plate anchors found');
    const m = {fragmentShader: f, uniforms: {}, userData: {}};
    const sb4 = {__sky1312: {plateMat: m}}; const old = S.__sky1312; S.__sky1312 = sb4.__sky1312; R.skyFix(); S.__sky1312 = old;
    ok(m.userData.r60sky === 1 && m.uniforms.uZen60, 'sky fix applied');
    const vert = 'varying vec3 vDir;\nvoid main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
    for (const gl2 of [false, true]) compile('sky' + (gl2 ? '-gl2' : ''), {vertexShader: vert, fragmentShader: m.fragmentShader.replace('precision highp float;', '')}, [], gl2); }
  // bump-mapped Phong (Photo-real relief)
  { const sh = lib('phong'); R.inject(sh); compile('phong-bump-gl2', sh, ['#define PHONG', '#define USE_MAP', '#define USE_UV', '#define USE_FOG', '#define USE_BUMPMAP'], true); }
  // texture-array terrain (WebGL2 only)
  { const i = html.indexOf('(function c79ta() {'), vs0 = html.indexOf('const VS = `', i), fs0 = html.indexOf('const FS = `', i);
    const grab = a => html.slice(html.indexOf('`', a) + 1, html.indexOf('`;', a)).replace(/\$\{NEM\}/g, '8');
    const sh = {uniforms: {}, vertexShader: grab(vs0), fragmentShader: grab(fs0)};
    ok(R.inject(sh) === true, 'inject texture-array terrain shader');
    compile('terrain-ta-gl2', sh, ['#define USE_FOG'], true); }
  // decoration cards (instanced, alpha tested)
  for (const [kind, far, sway] of [['h', 24, 0.09], ['p', 26, 0.05]]) {
    const m = R.cardMat(new THREE.Texture(), far, sway, kind);
    for (const gl2 of [false, true]) { const sh = lib('basic'); m.onBeforeCompile(sh); ok(sh.uniforms.uT && sh.uniforms.uR60A, 'card uniforms ' + kind);
      compile('card-' + kind + (gl2 ? '-gl2' : ''), sh, ['#define BASIC', '#define USE_MAP', '#define USE_UV', '#define USE_FOG', '#define USE_INSTANCING', '#define ALPHATEST 0.5', '#define DOUBLE_SIDED'], gl2); }
  }
  console.log('shader sources in', tmp);
}
if (fail) { console.error('FAIL', fail + '/' + n); process.exit(1); }
console.log('PASS', n + '/' + n);
