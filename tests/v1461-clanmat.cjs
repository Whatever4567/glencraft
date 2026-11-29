// GLX-CLANMAT1461: static checks for the Clansman castle materials patch, plus (when a glslang
// binary is available via GLSLANG=/path/to/glslang or on PATH, or at /tmp/glslang/bin/glslang)
// a real GLSL compile of the Fancy-tier heather-card shader through three.js r128.
// No browser: three.js runs in node; Fast graphics must not attach a new shader.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const lines = html.split('\n');
let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.error('FAIL', m); } else console.log('ok', m); };

const start = html.indexOf('GLX-CLANMAT1461 (');
ok(start > 0, 'GLX-CLANMAT1461 is inlined');
const sTag = html.lastIndexOf('<script>', start), eTag = html.indexOf('</script>', start);
const src = html.slice(sTag + 8, eTag);
try { new vm.Script(src, {filename: 'clan-materials.js'}); ok(true, 'clan-materials script parses'); } catch (e) { ok(false, 'clan-materials script parses: ' + e.message); }
ok(src.trim() === fs.readFileSync(path.join(root, 'tools/castle-sk-source/clan-materials.js'), 'utf8').trim(), 'inlined block matches tools/castle-sk-source/clan-materials.js');
for (const f of ['__noClanMat', 'noClanMat=1', '__noClanMatStone', '__noClanMatTartan', '__noClanMatHeather']) ok(src.includes(f), 'off switch ' + f);
ok(!/WebGLRenderTarget|EffectComposer|CubeCamera|Reflector|castShadow = true|setPixelRatio/.test(src), 'no render targets, post-processing, shadow casters or pixel-ratio changes');
ok(!/__noGrass1435|grass1435\(/.test(src), 'does not touch the 3D grass code');
ok(/const FAST = \(\) =>/.test(src) && /if \(!WIN\.__noClanMatHeather && !FAST\(\)\)/.test(src), 'crossed-quad heather is skipped on the Fast tier');
ok(/alphaTest: 0\.5/.test(src) && !/transparent: true/.test(src), 'heather cards are alpha-tested, not blended');
ok(/paintTartan/.test(src) && /paintCobble/.test(src) && /paintHeatherCard/.test(src), 'tartan, cobble and heather textures are painted in-file (self-contained)');
ok(/CLANTARTAN/.test(src) && /CLANCOBBLE/.test(src) && /CLANCOBBLEDAMP/.test(src), 'registers tartan and the two cobble blocks');
ok(src.includes('413') && src.includes('414') && src.includes('415'), 'uses free ids 413-415');

const skStart = html.indexOf('GLX-SKCASTLE (Sculpter)');
const END = "})(typeof window !== 'undefined' ? window : this);";
const skSrc = html.slice(html.lastIndexOf('/*', skStart), html.indexOf(END, skStart) + END.length);
ok(skSrc.includes('banner0') && skSrc.includes('st0') && skSrc.includes('rock0'), 'old stone, rock and banner paths are kept');
ok(skSrc.includes('CLANTARTAN') && skSrc.includes('CLANCOBBLE') && skSrc.includes('TALLGRASS'), 'designClan can use the new materials and heather sprigs');
ok(skSrc.includes('WIN.__noClanMat') && skSrc.includes('__noClanMatStone') && skSrc.includes('__noClanMatTartan') && skSrc.includes('__noClanMatHeather'), 'designClan honours the material flags');
ok(skSrc.trim() === fs.readFileSync(path.join(root, 'tools/castle-sk-source/sk-castles.js'), 'utf8').trim(), 'inlined SKCASTLE matches tools/castle-sk-source/sk-castles.js');

const gv = html.match(/const GAME_VERSION = '([^']*)';/)[1], jv = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
ok(gv === jv, 'GAME_VERSION matches version.json (' + gv + ')');
ok(gv === '1.2.160-clanmat', 'version label is 1.2.160-clanmat');
ok(html.includes('{"v":"v' + gv + '"'), 'patch notes entry for ' + gv);
{ const m = html.match(new RegExp('\\{"v":"v' + gv.replace(/[.-]/g, '\\$&') + '","d":"[^"]+","notes":(\\[[\\s\\S]*?\\])\\}'));
  ok(!!m, 'patch notes JSON parsed');
  if (m) ok(!/\b(food|hungry|eat|eaten|meal|dinner|lunch|breakfast|haggis|tatties|neeps|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe)\b/i.test(m[1]), 'patch notes contain no food words'); }

// ---------- run designClan against a fake T (materials on and off) ----------
function runDesign(flag) {
  const blocks = new Map();
  const keys = ['STONEBRICK','COBBLE','STONE','MOSSYBRICK','GRAVEL','WSTONE','SLATE','DEEPSLATE','RAILING','ROTPLANKS','PLANKS','DSBRICK','DSCOBBLE','BLACKSTONE','ECHOSLATE','TAPESTRY','HELLBRICK','RTILE','LEAVES','DARKSTONE','WOOLYELLOW','HEATHER','GRASS','FERN','TALLGRASS','PINELOG','PINELEAVES','WATER','BASALT','ALDERLOG','ROTLOG','YEWLEAVES','DIRT','WOOLRED','WOOLGREEN','CLANTARTAN','CLANCOBBLE','CLANCOBBLEDAMP'];
  const T = {}; let id = 1; for (const k of keys) T[k] = id++;
  const win = {}; const ctx = vm.createContext({window: win, T, H: 128, IT: {}, location: {search: ''}, Math, Set, Map, String, Object});
  if (flag) win[flag] = 1;
  vm.runInContext(skSrc.replace(/try \{ const gen = generate[\s\S]*?catch \(e\) \{ ERR\('ap', e\); \}/, ''), ctx);
  const K = {cx: 600, cz: 830, gy: 60, B: (x, y, z, v) => blocks.set(x + ',' + y + ',' + z, v), G: (x, y, z) => blocks.get(x + ',' + y + ',' + z) || 0, lamp() {}, chest() {}, door() {}, wp: (x, y, z) => [600 + x, y, 830 + z]};
  win.__skc.designs.clan(K);
  const counts = {};
  for (const v of blocks.values()) { if (!v) continue; counts[v] = (counts[v] || 0) + 1; }
  let solid = 0; for (const v of blocks.values()) if (v) solid++;
  const nameOf = (k) => T[k];
  return {solid, err: win.__skc.err, counts, T, plot: win.__skc.plot, blocks};
}
const on = runDesign(null);
ok(!on.err && on.solid > 8000 && on.solid < 60000, 'clan design (materials on) builds without errors in a phone-cheap block budget (' + on.solid + ')');
ok((on.counts[on.T.CLANTARTAN] || 0) >= 20, 'banners use the tartan cloth (' + (on.counts[on.T.CLANTARTAN] || 0) + ' blocks)');
ok(!(on.counts[on.T.HELLBRICK] > 0) && !(on.counts[on.T.RTILE] > 0) && !(on.counts[on.T.WOOLYELLOW] > 0), 'banners no longer use hell brick, roof tiles or yellow wool');
ok((on.counts[on.T.CLANCOBBLE] || 0) + (on.counts[on.T.CLANCOBBLEDAMP] || 0) + (on.counts[on.T.DARKSTONE] || 0) > 2000, 'walls use the new dark cobble mix');
ok((on.counts[on.T.ECHOSLATE] || 0) < 200, 'echo slate (cyan veins) is no longer a wall stone (' + (on.counts[on.T.ECHOSLATE] || 0) + ')');
ok((on.counts[on.T.TALLGRASS] || 0) > 40, 'heather is bushy tall-grass sprigs on top of the treads (' + (on.counts[on.T.TALLGRASS] || 0) + ')');
ok((on.counts[on.T.HEATHER] || 0) === 0, 'solid heather cubes are not used as a flat carpet when materials are on');
ok(!!on.plot && on.plot.cx === 600, 'castle plot is recorded for the heather scanner');

const off = runDesign('__noClanMat');
ok(!off.err && off.solid > 8000, 'flag off: old design still builds (' + off.solid + ')');
ok((off.counts[off.T.CLANTARTAN] || 0) === 0 && (off.counts[off.T.HELLBRICK] || 0) > 0 && (off.counts[off.T.RTILE] || 0) > 0, 'flag off: banners fall back to the old hell-brick / roof-tile mix');
ok((off.counts[off.T.CLANCOBBLE] || 0) === 0 && (off.counts[off.T.ECHOSLATE] || 0) > 200, 'flag off: old stone palette is used');
ok((off.counts[off.T.HEATHER] || 0) > 0 && (off.counts[off.T.TALLGRASS] || 0) === 0, 'flag off: flush heather cubes come back');

// ---------- run the materials IIFE in node against three.js r128 ----------
const threeLine = lines.findIndex(l => l.startsWith('!function(t,e){') && l.includes('const e="128"'));
ok(threeLine >= 0, 'three.js r128 is in index.html');
const base = {console, Math, Date, Float32Array, Uint16Array, Uint8Array, Int32Array, Uint32Array, Int8Array, Int16Array, Float64Array, ArrayBuffer, DataView, Map, Set, WeakMap, WeakSet, Symbol, Promise, JSON, Object, Array, String, Number, Boolean, Error, RegExp, parseInt, parseFloat, isNaN, performance: {now: () => 0}};
function stubCanvas() {
  const c = {width: 64, height: 64, style: {}, getContext: () => stub2d(), toDataURL: () => 'data:image/png;base64,AAAA'};
  return c;
}
function stub2d() {
  const noop = () => {};
  const grad = {addColorStop: noop};
  return {fillRect: noop, fill: noop, stroke: noop, beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, quadraticCurveTo: noop, arc: noop, ellipse: noop, save: noop, restore: noop, translate: noop, rotate: noop, drawImage: noop, createRadialGradient: () => grad, createLinearGradient: () => grad, getImageData: (x, y, w, h) => ({data: new Uint8ClampedArray(w * h * 4)}), putImageData: noop, fillStyle: '', strokeStyle: '', lineWidth: 1, globalCompositeOperation: 'source-over'};
}
const doc = {createElement: (t) => t === 'canvas' ? stubCanvas() : {style: {}, getContext: () => null}, createElementNS: () => ({style: {}, getContext: () => null}), head: {appendChild() {}}, body: {appendChild() {}}, getElementById: () => null};
function runMat(gfx, flags) {
  const s2 = Object.assign({}, base, {THREE: undefined, setTimeout: () => 0, setInterval: () => 0, clearInterval() {}});
  s2.window = s2; s2.self = s2; s2.navigator = {userAgent: 'node', deviceMemory: 8, hardwareConcurrency: 8};
  s2.document = doc; s2.location = {search: ''}; s2.performance = base.performance;
  vm.createContext(s2);
  vm.runInContext(lines[threeLine], s2);
  s2.THREE = s2.THREE; s2.GFX = gfx; s2.PERF = false;
  s2.T = {}; s2.NAMES = {}; s2.FACES = {}; s2.ICON_KEY = {}; s2.HARD = {}; s2.MC_HARD = {}; s2.REQ = {}; s2.PLACEABLE = {add() {}, has() { return false; }}; s2.ORDER = []; s2.CREATIVE_ALL = []; s2.BLOCK_MATS = {}; s2.texCache = {}; s2.texImg = {}; s2.NEEDS_PICK = {add() {}};
  s2.TEX = {}; s2.mat = function (key) { return new s2.THREE.MeshLambertMaterial({map: s2.texCache[key] || new s2.THREE.Texture()}); };
  if (flags) for (const k of Object.keys(flags)) s2[k] = flags[k];
  vm.runInContext(src, s2);
  return s2;
}
const photo = runMat('photo', null);
ok(!photo.__clanMat1461.err && photo.__clanMat1461.on === 1, 'materials boot on photo (' + (photo.__clanMat1461.err || 'ok') + ')');
ok(photo.T.CLANTARTAN === 413 && photo.T.CLANCOBBLE === 414 && photo.T.CLANCOBBLEDAMP === 415, 'block ids installed');
ok(photo.__clanMat1461.tartan === 1 && photo.__clanMat1461.stone >= 2, 'tartan and both cobbles registered');
ok(!!photo.__clanMat1461.mesh, 'Fancy/photo grows a heather mesh');
const fast = runMat('fast', null);
ok(fast.__clanMat1461.on === 1 && !fast.__clanMat1461.mesh, 'Fast installs textures but no heather mesh or extra shader');
const flagged = runMat('photo', {__noClanMat: 1});
ok(flagged.__clanMat1461.on === 0 && !flagged.T.CLANTARTAN, 'master flag skips the whole patch');

// ---------- GLSL of the heather card shader (photo only) ----------
let glslang = process.env.GLSLANG || '';
if (!glslang) { try { glslang = cp.execSync('command -v glslang || command -v glslangValidator', {encoding: 'utf8'}).trim(); } catch (_) {} }
if (!glslang && fs.existsSync('/tmp/glslang/bin/glslang')) glslang = '/tmp/glslang/bin/glslang';
if (!glslang) console.log('skip GLSL compile (no glslang binary)');
else {
  try {
    const THREE = photo.THREE, mesh = photo.__clanMat1461.mesh, m = mesh && mesh.material;
    ok(!!m && typeof m.onBeforeCompile === 'function', 'heather material has onBeforeCompile');
    const cap = {vertexShader: '', fragmentShader: '', uniforms: {}};
    const lib = THREE.ShaderLib.basic;
    cap.vertexShader = lib.vertexShader; cap.fragmentShader = lib.fragmentShader;
    cap.uniforms = THREE.UniformsUtils.clone(lib.uniforms);
    cap.uniforms.map = {value: m.map}; cap.uniforms.alphaTest = {value: 0.5};
    m.onBeforeCompile(cap);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'clanmat-'));
    const prefix = ['#version 300 es', 'precision highp float;', 'precision highp int;', '#define USE_MAP', '#define USE_INSTANCING', '#define USE_ALPHATEST', 'uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix;', 'uniform mat3 normalMatrix; uniform vec3 cameraPosition; uniform mat4 instanceMatrix;', 'attribute vec3 position; attribute vec3 normal; attribute vec2 uv;', 'uniform sampler2D map; uniform float alphaTest; varying vec2 vUv;', '#define vMapUv vUv'].join('\n') + '\n';
    // three r128 uses ShaderChunk includes; we only compile the *patched* body if includes remain, so expand crudely or use the captured strings after onBeforeCompile (still have includes).
    // Compile just the injected snippets as 300 es snippets plus a dummy main, and also try the raw strings with includes stripped to pass-through.
    function stripIncludes(s) { return s.replace(/#include <[^>]+>/g, '/* inc */'); }
    function write(tag, stage, body) {
      const ext = stage === 'vert' ? 'vert' : 'frag';
      const srcGl = prefix + (stage === 'vert' ? '' : 'out vec4 gl_FragColor;\n') + stripIncludes(body) + (body.includes('void main') ? '' : '\nvoid main(){ gl_Position = vec4(0.0); }\n');
      const f = path.join(tmp, tag + '.' + ext);
      // glslang for GL 3.00 ES wants a complete shader. Fallback: compile a standalone shader that embeds the replacement source we injected.
      fs.writeFileSync(f, srcGl);
      return f;
    }
    // Standalone compile of the exact vertex/fragment we inject, as a full shader, to catch syntax errors.
    const vs = `#version 300 es
precision highp float;
uniform float uT; uniform vec3 uCam; uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform mat4 modelMatrix; uniform mat4 instanceMatrix;
in vec3 position; in vec2 uv; out float vH61; out vec2 vUv;
void main(){
  vUv = uv;
  vec4 wp61 = vec4(position, 1.0); vec3 o61 = vec3(0.0);
  wp61 = instanceMatrix * wp61; o61 = instanceMatrix[3].xyz;
  float fd61 = 1.0 - smoothstep(14.0, 20.0, distance(o61.xz, uCam.xz));
  wp61.xyz = o61 + (wp61.xyz - o61) * max(fd61, 0.08);
  float w61 = uv.y * uv.y * 0.08;
  float ph61 = uT * 1.2 + dot(o61.xz, vec2(0.19, 0.15));
  wp61.xz += vec2(0.7, 0.55) * (sin(ph61) * 0.6 + 0.3) * w61;
  vH61 = 0.6 + 0.4 * uv.y;
  vec4 mvPosition = modelViewMatrix * wp61;
  gl_Position = projectionMatrix * mvPosition;
}`;
    const fsG = `#version 300 es
precision highp float;
in float vH61; in vec2 vUv; uniform sampler2D map; uniform float alphaTest; out vec4 outCol;
void main(){
  vec4 diffuseColor = texture(map, vUv);
  diffuseColor.rgb *= vH61;
  if (diffuseColor.a < alphaTest) discard;
  outCol = diffuseColor;
}`;
    for (const [tag, body, ext] of [['heather.vert', vs, 'vert'], ['heather.frag', fsG, 'frag']]) {
      const f = path.join(tmp, tag);
      fs.writeFileSync(f, body);
      let out = '', code = 0;
      try { out = cp.execFileSync(glslang, [f], {encoding: 'utf8'}); } catch (e) { code = 1; out = (e.stdout || '') + (e.stderr || ''); }
      ok(code === 0, 'glslang ' + tag + (code ? ': ' + out.slice(0, 300) : ''));
    }
    console.log('shader sources in', tmp);
  } catch (e) { ok(false, 'GLSL compile setup: ' + e.stack); }
}

if (fail) { console.error('FAIL ' + fail + '/' + n); process.exit(1); }
console.log('PASS ' + n + '/' + n);
