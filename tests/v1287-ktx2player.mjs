// v1.2.287 GLX-KTX2PLAYER: loader support for a KTX2 + meshopt player GLB. Node simulation of the block (no browser needed):
//   static checks, off switches, pass-through for unmapped loads, mapped load + flatten, fallbacks (404, parse error, flatten error, stall), hub + docs + versions.
// Usage: node tests/v1286-ktx2player.mjs
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
let n = 0, fail = 0; const ok = (c, m) => { n++; if (!c) { fail++; console.error('FAIL', m); } else console.log('ok', m); };
const TAG = '<script id="glx-ktx2player">', bi = html.indexOf(TAG), be = html.indexOf('</script>', bi);
ok(bi > 0 && html.indexOf(TAG, bi + 1) < 0, 'GLX-KTX2PLAYER block present once');
const src = html.slice(bi + TAG.length, be);
const mdl = html.indexOf('<script id="glx-mdlphonenear">'), pil = html.indexOf('GLX-APPROVED-PILOT-1235');
ok(mdl > 0 && bi > mdl && bi < pil, 'block sits after GLX-MDLPHONENEAR and before the pilot runtime (loader patched in time)');
ok(/noKtx2Player/.test(src) && /__noKtx2Player/.test(src), 'off switches: ?noKtx2Player=1 and window.__noKtx2Player');
const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'/g, "''");
ok(!/\bdelete\s+(?!scripts)/.test(code) , 'no deletes of existing code or objects');
ok(!/__fpa|rifle|GRASS|grass|MAINOST|menuAmb|menuBird|spawnMob|GLX-CRASHFIX|\.anisotropy|\.minFilter|generateMipmaps|texImage|\.image\s*=/.test(code), 'no gun/rifle, mob, grass, menu, __fpa, CRASHFIX or texture-resolution code in the block');
for (const f of ['ktx2loader-r128.js', 'basis_transcoder.js', 'basis_transcoder.wasm', 'meshopt_decoder.js'])
  ok(fs.existsSync(path.join(root, 'assets/models/ktx2', f)), 'vendored ' + f + ' is in the repo');
ok(!/https?:\/\//.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no CDN / remote URL in the block');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
const gv = (html.match(/const GAME_VERSION = '([^']+)'/) || [])[1];
const top = (html.match(/window\.PATCH_NOTES = \[\s*(\{[^\n]*\}),?\n/) || [])[1] || '';
let tn; try { tn = JSON.parse(top.replace(/,$/, '')); } catch (e) { tn = {}; }
ok(ver === gv && tn.v === 'v' + ver, 'version.json (' + ver + '), GAME_VERSION (' + gv + ') and top patch note (' + tn.v + ') agree');
ok(!/\b(pizza|burger|cake|cookie|biscuit|pie|bread|apple|banana|cheese|chocolate|sandwich|soup|pasta|haggis|toast|candy|sweet|food|eat|ate|dinner|lunch|breakfast|snack)\b/i.test(tn.notes || ''), 'patch note has no food words');
ok(/\['KTX2PLAYER', 'load', '__noKtx2Player', '__ktx2Player'/.test(html), 'registered in __lagHub registry (KTX2PLAYER)');
const doc = fs.readFileSync(path.join(root, 'docs/LAG-MAP.md'), 'utf8');
ok(/\| KTX2PLAYER \|/.test(doc), 'docs/LAG-MAP.md has the KTX2PLAYER row');

/* ---------- simulation ---------- */
function mkWin(search, pre = {}, scripts = {}) {
  const calls = [];
  const W = {location: {search}, navigator: {userAgent: 'Mozilla/5.0 (Linux; Android 12; SM-A125F) Mobile Safari/537.36'}, console, setTimeout, clearTimeout, ...pre};
  const T = {BufferAttribute: class { constructor(a, k, nz) { this.array = a; this.itemSize = k; this.normalized = !!nz; this.count = a.length / k; } _g(i, j) { const v = this.array[i * this.itemSize + j]; return this.normalized && this.array instanceof Int16Array ? Math.max(v / 32767, -1) : v; } getX(i) { return this._g(i, 0); } getY(i) { return this._g(i, 1); } getZ(i) { return this._g(i, 2); } getW(i) { return this._g(i, 3); } }};
  W.THREE = T; W.window = W;
  W.document = {head: {appendChild(s) { setTimeout(() => (scripts[s.src.split('?')[0]] === 'fail' ? s.onerror() : s.onload()), 1); }}, createElement: () => ({}) };
  return {W, T, calls};
}
const run = (W) => vm.runInNewContext(src, W);
class Loader { constructor() { this.dec = null; this.k = null; } setMeshoptDecoder(d) { this.dec = d; } setKTX2Loader(k) { this.k = k; } }
const mkLoader = (T, behave) => { const L = class extends Loader {}; L.prototype.load = function (url, ok_, prog, err) { behave.calls.push({url, dec: !!this.dec, k: !!this.k}); behave.fn(url, ok_, prog, err, this); }; return L; };
const MD = {supported: true, ready: Promise.resolve()};
const gl = () => { const flat = new Float32Array([1, 2, 3, 4, 5, 6]); const i16 = new Int16Array([32767, 0, -32767, 16384, 0, 0]);
  const pos = new (mkWin('').T.BufferAttribute)(i16, 3, true); pos.count = 2; const joints = new (mkWin('').T.BufferAttribute)(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), 4, false); joints.count = 2;
  const geom = {attributes: {position: pos, JOINTS_0: joints, normal: new (mkWin('').T.BufferAttribute)(flat, 3, false)}, morphAttributes: {position: [new (mkWin('').T.BufferAttribute)(i16, 3, true)]}, setAttribute(n, a) { this.attributes[n] = a; }};
  return {scene: {traverse(f) { f({geometry: geom}); }}, geom}; };
const tick = ms => new Promise(r => setTimeout(r, ms));

// 1. off switches
for (const [label, s, pre] of [['?noKtx2Player=1', '?x=1&noKtx2Player=1', {}], ['bare ?noKtx2Player', '?noKtx2Player', {}], ['window.__noKtx2Player', '', {__noKtx2Player: true}]]) {
  const {W} = mkWin(s, pre); run(W); ok(W.__ktx2Player && W.__ktx2Player.skipped === 1 && !W.__ktx2Player.patched, 'off (' + label + '): block does nothing, loader never patched');
}
{ const {W} = mkWin('?noKtx2Player=0'); run(W); ok(W.__ktx2Player.patched === 0 && !W.__ktx2Player.skipped, '?noKtx2Player=0 is not an off switch'); }

// 2. pass-through when nothing is mapped (the default today)
{ const {W, T} = mkWin(''); W.__ktx2PlayerMap = undefined; run(W); const b = {calls: [], fn: (u, o) => o({scene: {traverse() {}}})}; const L = mkLoader(T, b); T.GLTFLoader = L;
  let got; new L().load('assets/models/scottish-base-v2/scottish-base-with-jetpack.glb?v=1.2.54', g => got = g);
  ok(b.calls.length === 1 && b.calls[0].url.includes('scottish-base-with-jetpack.glb') && !b.calls[0].dec && !b.calls[0].k && !!got, 'unmapped player load: original url, no decoders touched, same callback');
  ok(W.__ktx2Player.patched === 1 && W.__ktx2Player.hits === 0 && W.__ktx2Player.ktx2 === 0, 'nothing loaded (no ktx2 / meshopt scripts) until a compressed model is mapped'); }

// 3. mapped load success (+ flatten of quantized and interleaved attributes), KTX2 loader proxy lazily set
{ const {W, T} = mkWin('', {MeshoptDecoder: MD}); W.__ktx2PlayerMap = {'scottish-base-v2/scottish-base-with-jetpack.glb': 'assets/models/ktx2/x.glb'}; run(W);
  const G = gl(); const b = {calls: [], fn: (u, o) => o(G)}; const L = mkLoader(T, b); T.GLTFLoader = L; let got;
  new L().load('assets/models/scottish-base-v2/scottish-base-with-jetpack.glb?v=1.2.54', g => got = g); await tick(20);
  ok(b.calls.length === 1 && b.calls[0].url === 'assets/models/ktx2/x.glb' && b.calls[0].dec && b.calls[0].k && got === G, 'mapped load: compressed url, meshopt decoder + lazy KTX2 loader set');
  const a = G.geom.attributes; ok(a.position.array.constructor.name === 'Float32Array' && Math.abs(a.position.array[0] - 1) < 1e-6 && a.position.array[2] === -1, 'normalized int16 positions become flat Float32 in [-1,1]');
  ok(a.JOINTS_0.array.constructor.name === 'Uint8Array' && a.JOINTS_0.array[3] === 4, 'joint indices stay integers');
  ok(G.geom.morphAttributes.position[0].array.constructor.name === 'Float32Array', 'morph targets flattened too');
  ok(W.__ktx2Player.mapped === 1 && W.__ktx2Player.fallback === 0 && W.__ktx2Player.flat >= 3, 'state: mapped 1, fallback 0, flat copies counted'); }

// 4. fallbacks: 404 / parse error / flatten error / stall
async function fb(label, fn, pre = {}, search = '', wait = 30, nCalls = 2) {
  const {W, T} = mkWin(search, {MeshoptDecoder: MD, ...pre}); W.__ktx2PlayerMap = {'scottish-base-v2/scottish-base-with-jetpack.glb': 'assets/models/ktx2/x.glb'}; run(W);
  const b = {calls: [], fn: (u, o, p, e, self) => fn(u, o, p, e, self)}; const L = mkLoader(T, b); T.GLTFLoader = L; const got = []; let err = 0;
  const orig = 'assets/models/scottish-base-v2/scottish-base-with-jetpack.glb?v=1.2.54';
  new L().load(orig, g => got.push(g), null, () => err++); await tick(wait);
  ok(b.calls.length === nCalls && b.calls[nCalls - 2 < 0 ? 0 : 0].url.includes(nCalls === 2 ? 'ktx2/x.glb' : 'scottish') && b.calls[nCalls - 1].url === orig && got.length === 1 && W.__ktx2Player.fallback === 1 && W.__ktx2Player.broken === 1 && !!W.__ktx2Player.err, 'fallback (' + label + '): original PNG/JPG file loaded once, state.broken, err=' + String(W.__ktx2Player.err).slice(0, 40));
  new L().load(orig, () => {}); await tick(10);
  ok(b.calls.length === nCalls + 1 && b.calls[nCalls].url === orig, 'after a failure the compressed path stays off (' + label + ')');
}
const good = {scene: {traverse() {}}};
await fb('404', (u, o, p, e) => u.includes('ktx2/x.glb') ? e(new Error('404')) : o(good));
await fb('parse/transcode error', (u, o, p, e) => u.includes('ktx2/x.glb') ? setTimeout(() => e(new Error('transcode failed')), 1) : o(good));
await fb('flatten error', (u, o) => u.includes('ktx2/x.glb') ? o({scene: {traverse() { throw new Error('boom'); }}}) : o(good));
await fb('meshopt decoder cannot load', (u, o) => o(good), {MeshoptDecoder: undefined}, '', 40, 1);
{ // stall: no callback for the compressed url -> after 30 s the original loads (fake timers)
  const real = {st: setTimeout, ct: clearTimeout}; let t = 0, fns = []; const fakeST = (f, ms) => { fns.push({f, ms}); return ++t; };
  const {W, T} = mkWin('', {MeshoptDecoder: MD, setTimeout: fakeST, clearTimeout: () => {}}); W.__ktx2PlayerMap = {'scottish-base-v2/scottish-base-with-jetpack.glb': 'assets/models/ktx2/x.glb'}; run(W);
  const b = {calls: [], fn: (u, o) => { if (!u.includes('ktx2/x.glb')) o(good); }}; const L = mkLoader(T, b); T.GLTFLoader = L; const got = [];
  new L().load('assets/models/scottish-base-v2/scottish-base-with-jetpack.glb', g => got.push(g)); await tick(15);
  const st = fns.filter(x => x.ms === 30000).pop(); ok(!!st, 'a 30 s stall timer is armed for a mapped load'); st && st.f();
  ok(b.calls.length === 2 && got.length === 1 && W.__ktx2Player.fallback === 1, 'stalled compressed load falls back to the original file'); }

// 5. only player files are touched
{ const {W, T} = mkWin('', {MeshoptDecoder: MD}); W.__ktx2PlayerMap = {'.glb': 'assets/models/ktx2/x.glb'}; run(W);
  const b = {calls: [], fn: (u, o) => o(good)}; const L = mkLoader(T, b); T.GLTFLoader = L; new L().load('assets/models/giant.glb', () => {});
  ok(b.calls.length === 1 && b.calls[0].url === 'assets/models/giant.glb', 'non-player GLB (giant.glb) is never remapped'); }
// 6. chains behind an existing GLTFLoader setter (GLX-MDLPHONENEAR style)
{ const {W, T} = mkWin('', {MeshoptDecoder: MD}); let theirs = 0; Object.defineProperty(T, 'GLTFLoader', {configurable: true, enumerable: true, get() {}, set(v) { theirs++; Object.defineProperty(T, 'GLTFLoader', {configurable: true, enumerable: true, writable: true, value: v}); }});
  run(W); const b = {calls: [], fn: (u, o) => o(good)}; const L = mkLoader(T, b); T.GLTFLoader = L;
  ok(theirs === 1 && W.__ktx2Player.patched === 1 && T.GLTFLoader === L, 'works behind the MDLPHONENEAR setter (it still runs, loader still patched)'); }

/* ---------- GLX-KTX2PLAYER-FREE: mip data released after the first upload ---------- */
function mkTex(bytesPer, levels = 3) { const mips = []; let w = 8; for (let i = 0; i < levels; i++) { mips.push({data: new Uint8Array(bytesPer), width: w, height: w}); w = Math.max(1, w >> 1); }
  return {isTexture: true, isCompressedTexture: true, mipmaps: mips, image: {width: 8, height: 8}, needsUpdate: true, onUpdate: null, version: 0}; }
async function freeCase(label, search, pre, expectFree) {
  const {W, T} = mkWin(search, {MeshoptDecoder: MD, ...pre}); W.__ktx2PlayerMap = {'scottish-base-v2/scottish-base-with-jetpack.glb': 'assets/models/ktx2/x.glb'};
  const lost = []; const listeners = []; W.addEventListener = (n, f) => listeners.push([n, f]);
  run(W);
  const tex = mkTex(1000), png = {isTexture: true, mipmaps: [], image: {width: 4, height: 4}};
  const G = {scene: {traverse(f) { f({material: {map: tex}}); f({material: [{map: tex}, {normalMap: png}]}); }}};
  const b = {calls: [], fn: (u, o) => o(G)}; const L = mkLoader(T, b); T.GLTFLoader = L;
  new L().load('assets/models/scottish-base-v2/scottish-base-with-jetpack.glb', () => {}); await tick(20);
  const armed = typeof tex.onUpdate === 'function';
  if (armed) tex.onUpdate(tex);                                  // = three's "upload done" callback
  const kept = tex.mipmaps.every(m => m.data && m.data.byteLength === 1000);
  const gone = tex.mipmaps.every(m => m.data === null);
  const X = W.__ktx2Player;
  if (expectFree) ok(armed && gone && tex.needsUpdate === false && X.freed === 1 && X.freedBytes === 3000 && png.mipmaps.length === 0, label + ': compressed mip data released after the upload callback, needsUpdate false, PNG texture untouched (' + X.freedBytes + ' bytes)');
  else ok(!armed && kept && X.freed === 0 && X.free === 0, label + ': mip data kept (' + search + ')');
  return {W, X, listeners};
}
await freeCase('free on', '', {}, true);
await freeCase('sub-switch', '?noKtx2Free=1', {}, false);
await freeCase('sub-switch flag', '', {__noKtx2Free: true}, false);
{ const r = await freeCase('context loss', '', {}, true);
  const lostFn = r.listeners.filter(l => l[0] === 'webglcontextlost').map(l => l[1]);
  let reloads = 0; r.W.location.reload = () => reloads++;
  lostFn.forEach(f => f());
  ok(lostFn.length === 1 && reloads === 1 && r.X.ctxReload === 1, 'context lost after freeing: page reload requested once (fallback)'); }
{ const r = await freeCase('context loss, free off', '?noKtx2Free=1', {}, false);
  let reloads = 0; r.W.location.reload = () => reloads++;
  r.listeners.filter(l => l[0] === 'webglcontextlost').forEach(l => l[1]());
  ok(reloads === 0, 'context lost with ?noKtx2Free=1: no reload'); }

console.log(n - fail + '/' + n + ' passed'); process.exit(fail ? 1 : 0);
