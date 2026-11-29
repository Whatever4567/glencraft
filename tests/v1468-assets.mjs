// GLX-ASSETFIX1468 (preview) - lava icon, missing title backgrounds, lib.js loaded once.
// Static + unit checks:  node tests/v1468-assets.mjs
// Headless browser (phone mode 844x390, Android, touch):
//   flock /workspace/qa/headless.lock node tests/v1468-assets.mjs --browser [mainDir]
//   mainDir (optional) = a folder whose index.html is origin/main, to compare flag-off against main.   env: PORT (14710), PW, CHROME
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import http from 'node:http'; import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

// ---------- static ----------
const tag = '<script id="glx-assetFix1468">', bi = html.indexOf(tag);
ok(bi > 0 && html.indexOf(tag, bi + 1) < 0, 'GLX-ASSETFIX1468 block is present once');
const be = html.indexOf('</script>', bi), nx = html.indexOf('<script', bi + 10);
ok(be > bi && be < nx, 'the block is closed before the next script');
const src = html.slice(bi + tag.length, be);
ok(src.includes('__noAssetFix1468') && src.includes('noassetfix1468'), 'off switch: window.__noAssetFix1468 and ?noassetfix1468');
const mainS = html.indexOf('<script>(function(){ const gc = HTMLCanvasElement.prototype.getContext');
ok(be < mainS && mainS < html.indexOf("const SH = ['castle', 'sunset', 'isle', 'mossy'];") && mainS < html.indexOf('const TEX = {'), 'block runs before the main game script (title probes and TEX)');
ok(html.includes('.ic-lava,.rec .ic.ic-lava{background-image:url(assets/x/4a5d80f9ab82.jpg)}'), 'old lava icon CSS is kept (not deleted)');
ok(html.includes("const SH = ['castle', 'sunset', 'isle', 'mossy'];"), 'old title slideshow list is kept');
ok(html.includes("s.src = BASE + 'lib.js?' + VER;") && html.includes("s.src = 'assets/models/lib.js?v1018';") && html.includes("const path='assets/models/lib.js?v1018'"), 'all three lib.js loaders (mobs, guns, player) are unchanged');
ok(fs.existsSync(path.join(ROOT, 'assets/models/lib.js')) && fs.existsSync(path.join(ROOT, 'bg/sunset.webp')), 'lib.js and bg/sunset.webp exist');
ok(!fs.existsSync(path.join(ROOT, 'assets/x/4a5d80f9ab82.jpg')), 'the old lava jpg really is missing (why the fix exists)');
for (const f of ['castle', 'isle', 'mossy']) ok(!fs.existsSync(path.join(ROOT, 'bg/' + f + '.webp')), 'bg/' + f + '.webp really is missing');
ok(/"lava": "data:image\//.test(html), 'TEX.lava picture is in the file');
{ const ver = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).v; const top = (html.match(/window\.PATCH_NOTES = \[\n(\{[^\n]*\})/) || [])[1] || '';
  ok(html.includes("const GAME_VERSION = '" + ver + "';") && top.includes('"v' + ver + '"'), 'version.json, GAME_VERSION and top patch notes agree (' + ver + ')');
  ok(!/\b(food|eat|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe)\b/i.test(top), 'no food words in the top notes'); }
ok(!/__fpa|gunBang|jitter|grass|foliage|__noMenu1377|menuAmb|menuBird|MAINOST|spawnEgg|mobs\s*=/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'block code does not touch __fpa, guns, jitter, grass, menu audio or mob code');

// ---------- unit (vm, fake DOM) ----------
function sandbox(search, noFlag) {
  class Ev { constructor(t) { this.type = t; } }
  class El { constructor(tag) { this.tagName = tag.toUpperCase(); this.L = {}; this._src = ''; }
    get src() { return this._src ? new URL(this._src, 'http://x/').href : ''; } set src(v) { this._src = v; }
    addEventListener(t, f) { (this.L[t] = this.L[t] || []).push(f); }
    dispatchEvent(e) { (this.L[e.type] || []).forEach(f => f(e)); if (this['on' + e.type]) this['on' + e.type](e); } }
  const added = [], imgSet = [];
  function Img() {} Object.defineProperty(Img.prototype, 'src', {configurable: true, get() { return this._s; }, set(v) { this._s = v; imgSet.push(v); }});
  const head = {appendChild(n) { added.push(n); return n; }};
  const G = {location: {search, href: 'http://x/index.html'}, URL, Event: Ev, HTMLImageElement: Img, setTimeout: (f) => f(), document: {head, readyState: 'complete', addEventListener() {}, createElement: t => new El(t)}};
  if (noFlag) G.__noAssetFix1468 = 1;
  G.window = G; vm.createContext(G); vm.runInContext(src, G);
  return {G, added, imgSet, El, Img, head};
}
{ const {G, added, imgSet, El, Img, head} = sandbox('');
  for (const u of ['bg/castle.webp', 'bg/sunset.webp', 'bg/isle.webp', 'bg/mossy.webp']) { const i = new Img(); i.src = u; }
  ok(JSON.stringify(imgSet) === '["bg/sunset.webp"]', 'unit: only bg/sunset.webp is requested of the 4 title probes');
  const a = new El('script'), b = new El('script'), c = new El('script'); a.src = 'assets/models/lib.js?v1018'; b.src = 'assets/models/lib.js?v1018'; c.src = 'assets/models/other.js';
  let bl = 0; b.onload = () => bl++;
  head.appendChild(a); head.appendChild(b); head.appendChild(c);
  ok(added.some(x => x.id === 'glx-assetFix1468-lava' && /:root \.ic-lava\.ic-lava/.test(x.textContent)), 'unit: lava stand-in style is added at once, with higher specificity than the old rule');
  const libs = added.filter(x => /lib\.js/.test(x.src));
  ok(libs.length === 1 && added.includes(c), 'unit: second lib.js script is not added, other scripts are');
  a.dispatchEvent(new G.Event('load'));
  ok(bl === 1, 'unit: the second loader still gets its load event');
  const d = new El('script'); d.src = 'assets/models/lib.js?v1018'; let dl = 0; d.addEventListener('load', () => dl++); head.appendChild(d);
  ok(dl === 1 && added.filter(x => /lib\.js/.test(x.src)).length === 1, 'unit: a late third loader gets load straight away, still one script');
  ok(G.__assetFix1468.libDup === 2 && G.__assetFix1468.bgSkip.length === 3, 'unit: counters libDup=2 bgSkip=3');
}
{ const {added, imgSet, El, Img, head} = sandbox('', false);
  // error path: the first fails, the next attempt is allowed to try again
  const a = new El('script'); a.src = 'assets/models/lib.js?v1018'; head.appendChild(a); const b = new El('script'); b.src = a._src; let be2 = 0; b.onerror = () => be2++; head.appendChild(b);
  a.dispatchEvent({type: 'error'}); ok(be2 === 1, 'unit: a failed lib.js passes the error to the waiting loader');
  const c = new El('script'); c.src = a._src; head.appendChild(c); ok(added.filter(x => /lib\.js/.test(x.src)).length === 2, 'unit: after an error a retry adds a fresh script');
}
for (const [s, f, m] of [['?noassetfix1468', false, '?noassetfix1468'], ['', true, 'window.__noAssetFix1468']]) {
  const {G, added, imgSet, El, Img, head} = sandbox(s, f);
  for (const u of ['bg/castle.webp', 'bg/isle.webp']) { const i = new Img(); i.src = u; }
  const a = new El('script'), b = new El('script'); a.src = b.src = 'assets/models/lib.js?v1018'; head.appendChild(a); head.appendChild(b);
  ok(imgSet.length === 2 && added.length === 2 && !added.some(x => x.id) && G.__assetFix1468.on === 0, 'unit: ' + m + ' turns everything off (old behaviour)');
}

if (!process.argv.includes('--browser')) { console.log(`\n${n - bad}/${n} passed`); process.exit(bad ? 1 : 0); }

// ---------- browser ----------
const mainDir = process.argv[process.argv.indexOf('--browser') + 1];
const PORT = Number(process.env.PORT || 14710);
const PW = process.env.PW || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {default: pw} = await import(PW);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg'};
const serve = (dir, port) => new Promise(r => { const s = http.createServer((q, w) => { try { let p = decodeURIComponent((q.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(dir, p); const d = fs.readFileSync(f); w.writeHead(200, {'Content-Type': MIME[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); w.end(d); } catch (e) { w.writeHead(404); w.end(); } }); s.listen(port, '127.0.0.1', () => r(s)); });
const servers = [await serve(ROOT, PORT)]; if (mainDir) servers.push(await serve(path.resolve(mainDir), PORT + 1));
const browser = await pw.chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage']});
const PHONE = {viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'};

async function session(label, port, q, save) {   // save: 'make' = return serialize(); a string = applySave it (old save)
  const ctx = await browser.newContext(PHONE); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  const errs = [], http4 = [], libReq = [];
  page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 160)));
  page.on('response', r => { if (r.status() >= 400) http4.push(r.status() + ' ' + r.url().replace(/^https?:\/\/[^/]+\//, '')); });
  page.on('request', r => { if (/assets\/models\/lib\.js/.test(r.url())) libReq.push(r.url().replace(/^https?:\/\/[^/]+\//, '')); });
  await page.addInitScript(() => { // count how many times lib.js actually runs: each run assigns a new THREE.GLTFLoader class
    window.__libRuns1468 = 0; let T; Object.defineProperty(window, 'THREE', {configurable: true, get() { return T; }, set(v) { T = v; try { let L; Object.defineProperty(v, 'GLTFLoader', {configurable: true, get() { return L; }, set(c) { L = c; window.__libRuns1468++; }}); } catch (_) {} }}); });
  await page.goto(`http://127.0.0.1:${port}/index.html?nosw=1${q}`, {waitUntil: 'load', timeout: 300000});
  await page.waitForFunction(() => { const e = document.getElementById('scr-title'); return e && getComputedStyle(e).display !== 'none' && typeof GAME_VERSION !== 'undefined'; }, null, {timeout: 300000, polling: 200});
  await page.waitForTimeout(6000);
  const title = await page.evaluate(async () => {
    const d = document.querySelector('#scr-title .c122bg'); const on = d && d.querySelector('i.on');
    const el = document.createElement('div'); el.className = 'ic ic-lava'; document.body.appendChild(el); const bg = getComputedStyle(el).backgroundImage; el.remove();
    const u = (bg.match(/url\("?([^")]+)"?\)/) || [])[1] || ''; const loads = u ? await new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth); i.onerror = () => r(0); i.src = u; }) : -1;
    return {ver: GAME_VERSION, bgTiles: d ? d.children.length : 0, bgOk: d ? [...d.children].filter(x => x.dataset.ok).map(x => x.style.backgroundImage.replace(/.*bg\//, '').replace(/["')]/g, '')) : [], bgShown: on ? on.style.backgroundImage.replace(/.*bg\//, '').replace(/["')]/g, '') : '',
      lava: u.slice(0, 40), lavaW: loads, fix: window.__assetFix1468 ? Object.assign({}, __assetFix1468, {bgSkip: __assetFix1468.bgSkip.length}) : null};
  });
  const http4Boot = [...new Set(http4)];
  // world: 1x seeded generation (short), then the mob, gun and player model loaders all at once (the race)
  const g = await page.evaluate(async (seed) => {
    current = {id: 't1468-' + seed, name: 'AssetTest', mode: 'survival', created: Date.now(), l94: true, g12: true, g15: true, g21: true, g24: true, g25: true, g35: true, g36: true, g42: true, g89: true, newCastles: true};
    try { if (window.__islandLayout) window.__islandLayout(864); } catch (_) {} try { g9Island = true; } catch (_) {}
    NEW_W = 864; setWorldSize(864); gSeed = 0; genVer = (typeof GEN9 !== 'undefined' ? GEN9 : 9); cityGen = false;
    try { showScreen('loading'); } catch (_) {}
    let _s = (Math.imul(seed ^ 0x9e3779b9, 1664525) + 1013904223) >>> 0 || 1; const R0 = Math.random;
    Math.random = function () { _s ^= _s << 13; _s >>>= 0; _s ^= _s >>> 17; _s ^= _s << 5; _s >>>= 0; return _s / 4294967296; };
    window.__forceSeed = seed; const t0 = performance.now();
    if (window.__glenLoad && __glenLoad.generate) { try { await __glenLoad.boot('hash'); } catch (_) {} await __glenLoad.generate(); } else generate();
    Math.random = R0; started = true; paused = false; dead = false;
    await new Promise(r => setTimeout(r, 4000));
    try { showScreen('none'); } catch (_) {} try { menuOpen = false; document.body.classList.remove('inmenu'); } catch (_) {}
    return {ms: Math.round(performance.now() - t0), W, started: !!started};
  }, 7);
  await page.evaluate(() => { try { __c322.load('pistol'); __c322.load('rifle'); } catch (e) { window.__t1468e = String(e); } });   // guns now; mob models load as the game spawns mobs near the player
  await page.waitForFunction(() => { const m = window.__c135 && __c135.models; return m && Object.keys(m).some(k => m[k].ready) && window.__c322 && (__c322.ok.pistol || __c322.fail.pistol) && (__c322.ok.rifle || __c322.fail.rifle); }, null, {timeout: 120000, polling: 500}).catch(() => {});
  let pilot = null; try { pilot = await page.evaluate(() => Promise.race([window.__pilot1235 && __pilot1235.ready ? __pilot1235.ready().then(() => 'ready', e => 'fail ' + String(e).slice(0, 80)) : Promise.resolve('none'), new Promise(r => setTimeout(() => r('timeout'), 60000))])); } catch (e) { pilot = 'err ' + e.message; }
  const w = await page.evaluate(() => ({libRuns: window.__libRuns1468, libTags: document.querySelectorAll('script[src*="assets/models/lib.js"]').length,
    mobModels: Object.keys(__c135.models).filter(k => __c135.models[k].ready), mobFail: Object.keys(__c135.models).filter(k => __c135.models[k].fail), pistol: !!__c322.ok.pistol, rifle: !!__c322.ok.rifle,
    gunErr: __c322.err, fpa: typeof window.__fpa !== 'undefined' && !!window.__fpa, gltf: !!(THREE.GLTFLoader && THREE.SkeletonUtils), meshopt: !!window.MeshoptDecoder, e: window.__t1468e || null}));
  let saveOut = null, loadOld = null;
  if (save === 'make' || save === 'make+') saveOut = await page.evaluate(() => JSON.stringify(serialize()));
  else if (save) loadOld = await page.evaluate(s => { try { const o = JSON.parse(s); applySave(o); const b = serialize(); return {ok: true, sameSeedKeys: Object.keys(o).filter(k => k !== 'updated' && JSON.stringify(o[k]) !== JSON.stringify(b[k])).slice(0, 8), started: !!started}; } catch (e) { return {ok: false, e: String(e).slice(0, 200)}; } }, save);
  const r = {label, title, http4Boot, http4All: [...new Set(http4)], libReq: libReq.length, gen: g, pilot, ...w, errs: errs.slice(0, 5), loadOld};
  console.log('SESSION', JSON.stringify(r)); await ctx.close(); return {r, saveOut};
}
const res = {};
let oldSave = null;
if (mainDir) { const m = await session('main', PORT + 1, '', 'make'); res.main = m.r; oldSave = m.saveOut; console.log('old save from main:', oldSave ? (oldSave.length / 1048576).toFixed(1) + ' MB' : 'none'); }
res.on = (await session('fix-on', PORT, '', oldSave)).r;
res.off = process.env.SKIP_OFF ? null : (await session('fix-off', PORT, '&noassetfix1468', oldSave)).r; oldSave = null;
const A = res.on;
ok(A.title.fix && A.title.fix.on === 1 && !A.title.fix.err, 'fix on, no error');
ok(A.http4Boot.length === 0, 'zero 4xx on boot to title: ' + JSON.stringify(A.http4Boot));
ok(A.http4All.length === 0, 'zero 4xx through world start and model loads: ' + JSON.stringify(A.http4All));
ok(A.title.lava.startsWith('blob:') && A.title.lavaW === 96, 'lava icon resolves to the drawn TEX.lava picture (' + A.title.lava + ', ' + A.title.lavaW + 'px)');
ok(A.title.bgOk.join() === 'sunset.webp' && A.title.bgShown === 'sunset.webp', 'title background still shows sunset (' + JSON.stringify(A.title.bgOk) + ')');
ok(A.libReq === 1 && A.libTags === 1 && A.libRuns === 1, `lib.js fetched once and run once (req ${A.libReq}, tags ${A.libTags}, runs ${A.libRuns})`);
ok(A.mobModels.length > 0 && !A.mobFail.length, 'mob models load: ' + JSON.stringify(A.mobModels));
ok(A.pistol && A.rifle && !A.gunErr, 'gun models (pistol, rifle) load');
ok(A.pilot === 'ready', 'player model (pilot) ready: ' + A.pilot);
ok(A.fpa && A.gltf && A.meshopt, '__fpa rig, GLTFLoader, SkeletonUtils, MeshoptDecoder present');
ok(A.gen.started, 'world starts');
ok(!A.errs.length, 'no page errors: ' + JSON.stringify(A.errs));
if (res.main) { ok(A.loadOld && A.loadOld.ok && A.loadOld.started, 'old save (made by main) loads in the fixed build: ' + JSON.stringify(A.loadOld));
  if (res.off) ok(JSON.stringify(A.loadOld.sameSeedKeys) === JSON.stringify(res.off.loadOld && res.off.loadOld.sameSeedKeys), 'old save: fixed build re-saves it exactly like the flag-off build (same changed fields ' + JSON.stringify(res.off.loadOld && res.off.loadOld.sameSeedKeys) + ')'); }
const B = res.off, M = res.main || res.off;
if (B) {
ok(B.title.fix && B.title.fix.on === 0 && B.libReq === 2 && B.http4Boot.length === 4, 'flag off: fix does nothing (old 404s and double lib.js come back)');
ok(B.mobModels.length > 0 && B.pistol && B.rifle && B.pilot === 'ready', 'flag off: mobs, guns and player model load too');
if (res.main) {
  ok(JSON.stringify(B.http4Boot.sort()) === JSON.stringify(M.http4Boot.sort()), 'flag off: same boot 404s as main ' + JSON.stringify(M.http4Boot));
  ok(B.libReq === M.libReq && B.libRuns === M.libRuns && B.title.lava.replace(/^https?:\/\/[^/]+/, '') === M.title.lava.replace(/^https?:\/\/[^/]+/, '') && B.title.bgShown === M.title.bgShown, `flag off matches main (lib req ${B.libReq}/${M.libReq}, runs ${B.libRuns}/${M.libRuns}, lava ${B.title.lava}/${M.title.lava})`);
}
}
console.log('RESULT', JSON.stringify({main: res.main && {http4Boot: res.main.http4Boot, libReq: res.main.libReq, libRuns: res.main.libRuns, lava: res.main.title.lava}}));
await browser.close(); servers.forEach(s => s.close());
console.log(`\n${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
