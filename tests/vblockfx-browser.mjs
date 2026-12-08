// GLX-BLOCKFX (v1.2.261) headless browser checks + the review sheet.
// Run (box): flock /workspace/qa/headless.lock node tests/vblockfx-browser.mjs   env: PORT, PW, SHEET (png path), OUT (dir for json/shots)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 15993);
const PW = process.env.PW || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const SHEET = process.env.SHEET || '/workspace/visualz-tex-shots/blockfx-sheet.png';
const OUT = process.env.OUT || '/workspace/visualz-blockfx-notes/out'; fs.mkdirSync(OUT, {recursive: true});
const {default: pw} = await import(PW);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.wasm': 'application/wasm'};
const server = http.createServer((q, r) => { try { let p = decodeURIComponent((q.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } const d = fs.readFileSync(f); r.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); r.end(d); } catch (e) { r.writeHead(404); r.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const browser = await pw.chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage']});
const PHONE = {viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'};
const DESK = {viewport: {width: 960, height: 540}, deviceScaleFactor: 1};
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };
const near = (a, b, t) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= t);

async function open(ctxOpt, init, qs, settle) {
  const ctx = await browser.newContext(ctxOpt); const page = await ctx.newPage(); page.setDefaultTimeout(300000);
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' && !/Failed to load resource/.test(t)) || /shader error|WebGLProgram|ERROR: 0:/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
  if (init) await page.addInitScript(init);
  await page.goto(`http://127.0.0.1:${PORT}/game.html?glen=1&nosw=1${qs || ''}&t=${Date.now()}`, {waitUntil: 'domcontentloaded', timeout: 240000});
  try { await page.waitForFunction(() => { try { return texTotal > 0 && texDone >= texTotal; } catch (e) { return false; } }, null, {timeout: 240000}); }
  catch (e) { const dg = await page.evaluate(() => { try { return {texDone, texTotal, fx: !!window.__glxBlockFX && {on: __glxBlockFX.on, off: __glxBlockFX.off, err: __glxBlockFX.err}}; } catch (x) { return String(x); } }).catch(x => 'eval failed ' + x); console.log('LOAD TIMEOUT', JSON.stringify(dg), JSON.stringify(errs)); throw e; }
  console.log('loaded', ctxOpt === DESK ? 'desk' : 'phone', qs || '', new Date().toISOString());
  await page.waitForTimeout(settle || 9000);
  return {ctx, page, errs};
}

/* ---------- in-page helpers, injected as a string so every context shares them ---------- */
const HELP = `
window.__bfRef = function (id) { const e = FACES[id]; const k = Array.isArray(e) ? (e.indexOf('grass_top') >= 0 ? e.indexOf('grass_top') : 0) : 0; const bm = BLOCK_MATS[id]; const m = Array.isArray(bm) ? (bm[k] || bm[0]) : bm; const im = m && m.map && m.map.image; if (!im) return null;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 64, 64); const d = g.getImageData(0, 0, 64, 64).data; let r = 0, gg = 0, b = 0, q = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 24) continue; r += d[i]; gg += d[i + 1]; b += d[i + 2]; q++; } return [r / q / 255, gg / q / 255, b / q / 255]; };
window.__bfIdByKey = function (re) { for (const id in FACES) { const f = FACES[id], k = Array.isArray(f) ? f[0] : f; if (re.test(k)) return +id; } return -1; };
window.__bfInk = function (tex) { const im = tex.image, c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return n; };
window.__bfPng = function (im, s) { const c = document.createElement('canvas'); c.width = c.height = s; c.getContext('2d').drawImage(im, 0, 0, s, s); return c.toDataURL('image/png'); };
`;

const result = {};
let ctx, page, errs;
try {
  try {
  /* ================= desktop: 256 px cracks ================= */
  ({ctx, page, errs} = await open(DESK, "Object.defineProperty(window, '__glxAniHooks', {get() { return undefined; }, set(v) {}, configurable: true});", '', 9000));
  await page.waitForTimeout(5000);
  const hm = await page.evaluate(() => ({t: typeof window.__glxAniHooks, hooked: __glxBlockFX.hooked, err: __glxBlockFX.err, on: __glxBlockFX.on}));
  ok(hm.t === 'undefined' && hm.hooked === 0 && !hm.err && hm.on === 1, 'hooks missing is harmless (desktop, __glxAniHooks hidden): hooked 0, err ' + hm.err);
  await page.evaluate(HELP);
  let d = await page.evaluate(() => { const f = __glxBlockFX; const o = {on: f.on, err: f.err, low: f.low, size: f.crackSize, cnt: f.crackCount(), w: [], png: []}; for (let s = 0; s < 10; s++) { const t = f.crackTex(s); o.w.push(t.image.width); o.png.push(__bfPng(t.image, 256)); } return o; });
  ok(errs.length === 0, 'desktop: no page/console errors ' + errs.join(' | '));
  ok(d.on === 1 && !d.err && d.low === 0 && d.size === 256 && d.w.every(w => w === 256), 'desktop: crack textures are 256 px (' + d.w.join(',') + ') err=' + d.err);
  result.deskPng = d.png;
  await ctx.close();

  } catch (e) { bad++; console.log('FAIL desktop phase', e && e.stack || e); }
  try {
  /* ================= switches: all three off paths ================= */
  const OFFS = [['window.__noBlockFX flag', 'window.__noBlockFX = 1', ''], ['localStorage glen_blockfx=off', "try{localStorage.setItem('glen_blockfx','off')}catch(e){}", ''], ['?noblockfx', null, '&noblockfx']];
  for (const [lab, init, qs] of OFFS) {
    const o = await open(PHONE, init, qs, 4000);
    const s = await o.page.evaluate(() => { const f = window.__glxBlockFX; return {has: !!f, off: f && f.off, on: f && f.on, hasTint: !!(f && f.tint), mapIsOld: crackMat.map === crackTex[0], oldN: crackTex.length}; });
    ok(o.errs.length === 0 && s.has && s.off === 1 && !s.on && !s.hasTint, lab + ': API is a bare {off:1}, no functions ' + o.errs.join(' | '));
    ok(s.mapIsOld && s.oldN === 8, lab + ': original 8-stage crack overlay untouched');
    await o.page.evaluate(() => { try { localStorage.removeItem('glen_blockfx'); } catch (e) {} });
    await o.ctx.close();
  }

  } catch (e) { bad++; console.log('FAIL off-switch phase', e && e.stack || e); }
  /* ================= phone: everything else ================= */
  ({ctx, page, errs} = await open(PHONE, null, '', 14000));
  await page.evaluate(HELP);
  const cdp = await ctx.newCDPSession(page);
  const api = await page.evaluate(() => { const f = __glxBlockFX; return {on: f.on, err: f.err, low: f.low, size: f.crackSize, ver: GAME_VERSION, hooked: f.hooked, aniHooks: typeof window.__glxAniHooks, fn: ['tint', 'dustFor', 'crackTex', 'crackActive', 'tintActive', 'family', 'warm'].every(k => typeof f[k] === 'function'), cnt: f.crackCount(), samples: f.samples}; });
  console.log('api', JSON.stringify(api));
  ok(api.ver === '1.2.261', 'phone: version 1.2.261 (' + api.ver + ')');
  ok(api.on === 1 && !api.err && api.low === 1 && api.size === 128 && api.fn, 'phone: __glxBlockFX on, 128 px, all functions present, err=' + api.err);
  ok(api.aniHooks === 'object' && api.hooked === 1, 'phone: the real __glxAniHooks (v1.2.242) is found and subscribed (hooked ' + api.hooked + ')');
  ok(api.cnt === 10, 'phone: all 10 crack stages generated in the background (' + api.cnt + ')');
  ok(errs.length === 0, 'phone: no page/console errors after load ' + errs.join(' | '));

  /* tint matches the live texture, and a second read gives the same numbers */
  const tintRes = await page.evaluate(() => { const f = __glxBlockFX, out = {r: 0, g: 0, b: 0}, res = {}; const ids = {stone: 3, mud: 79, sand: 6, moss: Math.max(__bfIdByKey(/^moss/), __bfIdByKey(/moss_block|^moss$/)), mossy_bricks: 29, dirt: 2, deepslate: 133}; if (ids.moss < 0) ids.moss = 29;
    for (const k in ids) { const id = ids[k], ref = __bfRef(id); f.tint(id, out); const a = [out.r, out.g, out.b]; f.tint(id, out); res[k] = {id, ref, tint: a, again: [out.r, out.g, out.b], inRange: a.every(v => v >= 0 && v <= 1), fam: f.family(id), hex: typeof blockColor === 'function' ? blockColor(id) : null}; }
    const cached = f.tint(3); res.cachedObj = cached === f.tint(3) && typeof cached.r === 'number'; return res; });
  console.log('tint', JSON.stringify(tintRes));
  for (const k of ['stone', 'mud', 'sand', 'moss', 'mossy_bricks', 'dirt', 'deepslate']) { const t = tintRes[k]; ok(t.ref && near(t.tint, t.ref, 0.03) && t.inRange && near(t.tint, t.again, 1e-9), `tint ${k} (id ${t.id}) = texture colour: tint ${t.tint.map(v => v.toFixed(3))} vs texture ${t.ref && t.ref.map(v => v.toFixed(3))}`); }
  ok(tintRes.cachedObj, 'tint(id) without out returns a cached object');

  /* allocation-free: 1M tint + 1M dustFor calls, sampling heap profiler incl. collected objects */
  await page.evaluate(() => { const o = {r: 0, g: 0, b: 0}; for (const id of [3, 79, 6, 2, 133, 29, 1, 9, 52, 5]) { __glxBlockFX.tint(id, o); __glxBlockFX.dustFor(id, 0); __glxBlockFX.dustFor(id, 1); } });
  await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.startSampling', {samplingInterval: 64, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true});
  const loopMs = await page.evaluate(() => { const f = __glxBlockFX, out = {r: 0, g: 0, b: 0}, ids = [3, 79, 6, 2, 133, 29, 1, 9, 52, 5], t0 = performance.now(); let s = 0; for (let i = 0; i < 1000000; i++) { f.tint(ids[i % 10], out); s += out.r; } for (let i = 0; i < 1000000; i++) { s += f.dustFor(ids[i % 10], i & 1).r; } window.__bfSink = s; return performance.now() - t0; });
  const prof = (await cdp.send('HeapProfiler.stopSampling')).profile;
  let allocBytes = 0, allocAll = 0; const MINE = new Set(['tint', 'dustFor', 'refresh', 'texOf', 'recolor', 'sample', 'NOW', 'mkEnt', 'famOf']); (function walk(nd, inMine) { const m = inMine || MINE.has(nd.callFrame.functionName); allocAll += nd.selfSize; if (m) allocBytes += nd.selfSize; (nd.children || []).forEach(c => walk(c, m)); })(prof.head, false);
  console.log('alloc during 2M calls: in BLOCKFX functions', allocBytes, 'B, whole page incl. the game loop between CDP calls', allocAll, 'B;', 'loop ms', loopMs.toFixed(0));
  ok(allocBytes < 400000, '2,000,000 tint/dustFor calls: under 0.2 B per call attributed to tint/dustFor/refresh/sample, i.e. only the rare texture re-sample (' + allocBytes + ' B, ' + loopMs.toFixed(0) + ' ms)');

  /* dustFor: families, cached, wet, glow, live colour */
  const dust = await page.evaluate(() => { const f = __glxBlockFX; const pick = re => __bfIdByKey(re); const ids = {stone: 3, cobble: 12, deepslate: 133, bricks: 28, mud: 79, dirt: 2, peat: 7, sand: 6, sandstone: 77, grass: 1, leaves: 9, planks: 10, log: 8, wool: 32, glass: 63, iron: 74, water: 5, lava: 52, coal: 49, snow: pick(/snow/), gravel: pick(/gravel/), glowgrass: pick(/glowgrass/), podzol: pick(/podzol/), magma: pick(/magma/)};
    const o = {}, c = x => ({r: +x.r.toFixed(3), g: +x.g.toFixed(3), b: +x.b.toFixed(3), size: x.size, count: x.count, gravity: x.gravity, drag: x.drag, kind: x.kind, family: x.family, glow: x.glow, wet: x.wet});
    for (const k in ids) { const id = ids[k]; if (id < 0) continue; o[k] = {id, dry: c(f.dustFor(id)), wet: c(f.dustFor(id, 1)), same: f.dustFor(id) === f.dustFor(id) && f.dustFor(id, 1) === f.dustFor(id, 1), distinct: f.dustFor(id) !== f.dustFor(id, 1)}; }
    return o; });
  console.log('dust', JSON.stringify(Object.fromEntries(Object.entries(dust).map(([k, v]) => [k, v.dry.kind + '/' + v.dry.family + ' wet:' + v.wet.kind]))));
  const kinds = ['chip', 'dust', 'fleck', 'splash', 'puff'];
  ok(Object.values(dust).every(v => v.same && v.distinct && kinds.includes(v.dry.kind) && kinds.includes(v.wet.kind) && [v.dry.r, v.dry.g, v.dry.b, v.dry.size, v.dry.count, v.dry.drag].every(x => isFinite(x))), 'dustFor: cached descriptor per block (same object each call, dry and wet differ), valid fields');
  ok(['stone', 'cobble', 'deepslate', 'bricks', 'coal'].every(k => dust[k].dry.kind === 'chip' && dust[k].dry.family === 'stone'), 'dustFor: stone and masonry give chips');
  ok(dust.mud.dry.kind === 'fleck' && dust.mud.wet.kind === 'splash' && dust.dirt.dry.kind === 'fleck' && dust.peat.dry.kind === 'fleck', 'dustFor: mud and dirt give flecks; mud with the wet flag gives a splash');
  ok(dust.sand.dry.kind === 'dust' && dust.sand.wet.kind === 'splash' && (!dust.gravel || dust.gravel.dry.kind === 'dust'), 'dustFor: sand and gravel give dust; wet sand splashes');
  ok(dust.water.dry.kind === 'splash' && dust.water.wet.kind === 'splash', 'dustFor: water always splashes');
  ok(dust.leaves.dry.family === 'leaf' && dust.leaves.dry.kind === 'fleck' && dust.leaves.dry.gravity < 0.6 && dust.grass.dry.family === 'leaf', 'dustFor: leaves and grass give light green flecks');
  ok(dust.lava.dry.glow === 1 && dust.lava.dry.gravity < 0 && (!dust.glowgrass || dust.glowgrass.dry.glow === 1), 'dustFor: lava (and glowgrass) give rising glowing embers');
  ok(dust.planks.dry.kind === 'chip' && dust.planks.dry.family === 'wood' && dust.wool.dry.kind === 'puff', 'dustFor: wood chips, wool puffs');
  ok(!dust.snow || dust.snow.dry.kind === 'puff', 'dustFor: snow gives puffs' + (dust.snow ? '' : ' (no snow block in this build)'));
  ok(dust.stone.dry.count <= 6 || dust.stone.dry.count < 8, 'dustFor: counts trimmed on phones (stone ' + dust.stone.dry.count + ')');
  /* debris colour follows the block's own texture */
  ok(near([dust.stone.dry.r, dust.stone.dry.g, dust.stone.dry.b], tintRes.stone.tint, 0.01) && near([dust.mud.dry.r, dust.mud.dry.g, dust.mud.dry.b], tintRes.mud.tint.map(v => v * 0.88), 0.01), 'dustFor colours come from tint (stone exact, mud x0.88)');

  /* texture pack swap: image swap, and needsUpdate on the same canvas */
  const swap = await page.evaluate(async () => { const f = __glxBlockFX, out = {r: 0, g: 0, b: 0}, t = (Array.isArray(BLOCK_MATS[71]) ? BLOCK_MATS[71][0] : BLOCK_MATS[71]).map, orig = t.image, w = orig.width || 64, res = {};
    f.tint(71, out); res.before = [out.r, out.g, out.b];
    const red = document.createElement('canvas'); red.width = red.height = w; const g = red.getContext('2d'); g.fillStyle = 'rgb(220,30,30)'; g.fillRect(0, 0, w, w);
    t.image = red; t.needsUpdate = true; await new Promise(r => setTimeout(r, 400)); f.tint(71, out); res.red = [out.r, out.g, out.b]; res.dustRed = (d => [d.r, d.g, d.b])(f.dustFor(71));
    g.fillStyle = 'rgb(20,40,200)'; g.fillRect(0, 0, w, w); t.needsUpdate = true; await new Promise(r => setTimeout(r, 400)); f.tint(71, out); res.blue = [out.r, out.g, out.b];
    t.image = orig; t.needsUpdate = true; await new Promise(r => setTimeout(r, 400)); f.tint(71, out); res.back = [out.r, out.g, out.b]; res.samples = f.samples; return res; });
  ok(near(swap.red, [0.863, 0.118, 0.118], 0.03) && near(swap.dustRed, swap.red, 0.01), 'tint re-samples when the texture image is swapped (red ' + swap.red.map(v => v.toFixed(2)) + ')');
  ok(near(swap.blue, [0.078, 0.157, 0.784], 0.03), 'tint re-samples when the same canvas is repainted and needsUpdate is set (blue ' + swap.blue.map(v => v.toFixed(2)) + ')');
  ok(near(swap.back, swap.before, 0.01), 'tint returns to the original colour when the pack is swapped back');

  /* crack stages: all 10 render, grow, are distinct, soft-edged */
  const crack = await page.evaluate(() => { const f = __glxBlockFX, ink = [], tex = [], im = []; for (let s = 0; s < 10; s++) { const t = f.crackTex(s); tex.push(t); ink.push(__bfInk(t)); } 
    const g = document.createElement('canvas'); g.width = g.height = 128; const x = g.getContext('2d'); const d = tex[9].image.getContext('2d').getImageData(0, 0, 128, 128).data; let soft = 0, dark = 0, light = 0; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3]; if (a > 10 && a < 200) soft++; if (a > 200 && d[i] < 60) dark++; if (a > 40 && d[i] > 200) light++; }
    return {ink, distinct: new Set(tex.map(t => t.uuid)).size, isCanvas: tex.every(t => t.isCanvasTexture), size: tex.map(t => t.image.width), clampLow: f.crackTex(-3) === tex[0] && f.crackTex(99) === tex[9] && f.crackTex(NaN) === tex[0], same: f.crackTex(4) === tex[4], soft, dark, light, newPng: tex.map(t => __bfPng(t.image, 128)), oldPng: crackTex.map(t => __bfPng(t.image, 128)), oldN: crackTex.length}; });
  console.log('ink', crack.ink.join(','), 'soft/dark/light', crack.soft, crack.dark, crack.light);
  ok(crack.distinct === 10 && crack.isCanvas && crack.size.every(w => w === 128), 'crack: 10 distinct canvas textures at 128 px on the phone');
  ok(crack.ink[0] > 20 && crack.ink.every((v, i, a) => i === 0 || v > a[i - 1]) && crack.ink[9] > crack.ink[0] * 4, 'crack: stage 0 has a hairline and every stage adds more cracks (' + crack.ink.join(',') + ')');
  ok(crack.soft > crack.dark * 0.15 && crack.dark > 50 && crack.light > 10, 'crack: soft dark edges, dark core and a light rim are all present (soft ' + crack.soft + ', dark ' + crack.dark + ', light ' + crack.light + ')');
  ok(crack.clampLow && crack.same && crack.oldN === 8, 'crack: stage is clamped and cached; the original 8 textures still exist');

  /* real hooks: our own listener sees pooled payloads; ours (warm-up only) must not throw or spawn */
  const hk = await page.evaluate(() => { const H = window.__glxAniHooks; window.__bfEv = {mineHit: 0, blockBreak: 0, footstep: 0, land: 0, ids: {}}; for (const n of ['mineHit', 'blockBreak', 'footstep', 'land']) H.on(n, p => { __bfEv[n]++; __bfEv.ids[p.blockId] = 1; }); return {names: Object.keys(H), before: window.__part1461 ? __part1461.hits + __part1461.created : 0, hasPlace: typeof H.on === 'function'}; });
  ok(hk.hasPlace, 'real hooks object has on()');

  /* per-part flags at runtime: Tint off = the game's old average, back on = the new colour */
  const tf = await page.evaluate(() => { const f = __glxBlockFX, out = {r: 0, g: 0, b: 0}; f.tint(79, out); const on = [out.r, out.g, out.b]; window.__noBlockFXTint = 1; f.tint(79, out); const off = [out.r, out.g, out.b]; const hex = blockColor(79), want = [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; const dOff = f.dustFor(79); const dr = [dOff.r, dOff.g, dOff.b]; window.__noBlockFXTint = 0; f.tint(79, out); const back = [out.r, out.g, out.b]; return {on, off, want, back, dr}; });
  ok(near(tf.off, tf.want, 0.002) && near(tf.back, tf.on, 0.002) && near(tf.dr, tf.want.map(v => v * 0.88), 0.01), '__noBlockFXTint: tint falls back to the old blockColor() and returns when cleared');

  /* ================= enter the world, mine for real ================= */
  const mineRes = {shots: {}};
  try {
    await page.waitForFunction(() => { try { return screen === 'title'; } catch (e) { return false; } }, null, {timeout: 240000}).catch(() => {});
    await page.evaluate(() => { window.__forceSeed = 12345; current = {id: 'bf' + Date.now(), name: 'bf', mode: 'survival', created: Date.now(), seed: 12345}; enterWorld(null); });
    await page.waitForFunction(() => { try { return started; } catch (e) { return false; } }, null, {timeout: 420000});
    await page.waitForTimeout(4000);
    const m1 = await page.evaluate(async () => { MODE.noDamage = true; const origUI = window.updateInteraction; window.__origUI = origUI; const d = lookDir(); P.pitch = -0.55; const r = raycast(5); if (!r) return {err: 'no block in reach'}; const [x, y, z] = r.hit; setB(x, y, z, T.DIRT); try { rebuild(); } catch (e) {} window.__bfHit = r.hit; window.__raOverride = {hit: r.hit, prev: r.prev, t: r.t};
      const seen = new Set(), seq = []; attackMouse = true; mine.key = null; mine.t = 0; let steps = 0, vis = false, lastMapOk = true; const arr = [];
      for (let i = 0; i < 900; i++) { updateInteraction(0.01); steps++; const u = crackMat.map && crackMat.map.userData && crackMat.map.userData.glxCrack; if (crackMesh.visible) { vis = true; if (u === undefined) lastMapOk = false; else { seen.add(u); if (!seq.length || seq[seq.length - 1] !== u) seq.push(u); } } if (!mine.key) break; }
      attackMouse = false; return {steps, seen: [...seen].sort(), seq, vis, lastMapOk, brokeTo: getB(r.hit[0], r.hit[1], r.hit[2])}; });
    console.log('mine', JSON.stringify(m1));
    ok(!m1.err && m1.vis && m1.lastMapOk && m1.seen.length === 10 && m1.seq.every((v, i) => i === 0 || v > m1.seq[i - 1]), 'in-game mining: the overlay walks through all 10 new crack stages in order (' + (m1.seen || []).join(',') + ')');
    /* flag back to the originals */
    const m2 = await page.evaluate(() => { const [x, y, z] = __bfHit; setB(x, y, z, T.DIRT); window.__noBlockFXCrack = 1; attackMouse = true; mine.key = null; mine.t = 0; let old = true, vis = false, n8 = new Set(); for (let i = 0; i < 400; i++) { updateInteraction(0.01); if (crackMesh.visible) { vis = true; const k = crackTex.indexOf(crackMat.map); if (k < 0) old = false; else n8.add(k); } if (!mine.key) break; } attackMouse = false; window.__noBlockFXCrack = 0; return {old, vis, stages: [...n8].sort()}; });
    ok(m2.vis && m2.old && m2.stages.length === 8, '__noBlockFXCrack: mining uses the original 8 crack textures again (' + m2.stages.join(',') + ')');
    const m3 = await page.evaluate(() => { const [x, y, z] = __bfHit; setB(x, y, z, T.DIRT); attackMouse = true; mine.key = null; mine.t = 0; window.__noBlockFX = 1; let old = true, vis = false; for (let i = 0; i < 400; i++) { updateInteraction(0.01); if (crackMesh.visible) { vis = true; if (crackTex.indexOf(crackMat.map) < 0) old = false; } if (!mine.key) break; } attackMouse = false; window.__noBlockFX = 0; return {old, vis}; });
    const ev = await page.evaluate(() => ({ev: __bfEv, err: __glxBlockFX.err, hooked: __glxBlockFX.hooked}));
    console.log('real hook events', JSON.stringify(ev));
    ok(ev.hooked === 1 && !ev.err, 'real hooks: BLOCKFX subscription stayed healthy through real mining, err ' + ev.err);
    ok(m3.vis && m3.old, 'window.__noBlockFX set at runtime also sends the overlay back to the originals');
    /* place debris: fire the real blockPlace hook and see which colour the burst chips get */
    const pl = await page.evaluate(async () => { const H = window.__glxAniHooks; const seen = []; const orig = burst; burst = function (x, y, z, col, n, spread) { seen.push({col, n}); return orig.apply(this, arguments); };
      const out = {r: 0, g: 0, b: 0}, res = {hasFire: !!(H && typeof H.fire === 'function'), aniPlace: window.__aniPlace ? {on: __aniPlace.on, err: __aniPlace.err, places: __aniPlace.places, bursts: __aniPlace.bursts} : null, cases: {}};
      for (const [k, id] of [['stone', 3], ['mud', 79], ['sand', 6]]) {
        seen.length = 0; __glxBlockFX.tint(id, out); const want = (Math.round(out.r * 255) << 16) | (Math.round(out.g * 255) << 8) | Math.round(out.b * 255); const old = blockColor(id);
        if (res.hasFire) H.fire('blockPlace', {blockId: id, x: Math.floor(P.x) + 1, y: Math.floor(P.y), z: Math.floor(P.z) + 1, nx: 0, ny: 1, nz: 0});
        res.cases[k] = {calls: seen.length, cols: seen.map(c => c.col.toString(16)), want: want.toString(16), old: old.toString(16)};
      }
      /* flag off: debris colour falls back to the old blockColor */
      window.__noBlockFX = 1; seen.length = 0; if (res.hasFire) H.fire('blockPlace', {blockId: 79, x: Math.floor(P.x) + 1, y: Math.floor(P.y), z: Math.floor(P.z) + 1, nx: 0, ny: 1, nz: 0});
      res.offCols = seen.map(c => c.col.toString(16)); res.offOld = blockColor(79).toString(16); window.__noBlockFX = 0;
      burst = orig; return res; });
    console.log('place', JSON.stringify(pl));
    ok(pl.hasFire && ['stone', 'mud', 'sand'].every(k => pl.cases[k].calls > 0 && pl.cases[k].cols.every(v => [16, 8, 0].every(sh => Math.abs(((parseInt(v, 16) >> sh) & 255) - ((parseInt(pl.cases[k].want, 16) >> sh) & 255)) <= 1))), 'place debris (real blockPlace hook) uses __glxBlockFX.tint colour for stone/mud/sand (within 1 per channel): ' + JSON.stringify(pl.cases));

    /* real WebGL shots: freeze the interaction loop, put each crack stage on the block */
    await page.evaluate(() => { window.updateInteraction = function () {}; const [x, y, z] = __bfHit; crackMesh.position.set(x + .5, y + .5, z + .5); crackMesh.visible = true; });
    const shot = async (tag, id, stage, old) => { await page.evaluate(([id, stage, old]) => { const [x, y, z] = __bfHit; if (id) { setB(x, y, z, id); try { rebuild(); } catch (e) {} } crackMesh.visible = true; crackMat.map = old ? crackTex[stage] : __glxBlockFX.crackTex(stage); crackMat.needsUpdate = true; }, [id, stage, old]); await page.waitForTimeout(id ? 3500 : 1200);
      const buf = await page.screenshot({clip: {x: 222, y: 45, width: 400, height: 300}}); mineRes.shots[tag] = buf.toString('base64'); fs.writeFileSync(path.join(OUT, `shot-${tag}.png`), buf); };
    await shot('stone-new-2', 3, 2, false); await shot('stone-new-5', 0, 5, false); await shot('stone-new-9', 0, 9, false); await shot('stone-old-4', 0, 4, true); await shot('mud-new-6', 79, 6, false); await shot('sand-new-6', 6, 6, false);
    ok(Object.keys(mineRes.shots).length === 6, 'real WebGL phone shots taken (6)');
  } catch (e) { ok(false, 'in-world part: ' + (e && e.stack || e)); }
  ok(errs.length === 0, 'phone: no page/console errors for the whole run ' + errs.join(' | '));

  /* ================= data for the sheet ================= */
  const sheetData = await page.evaluate(() => { const f = __glxBlockFX; const want = [3, 12, 133, 28, 29, 77, 2, 79, 7, 6, 1, 9, 10, 8, 32, 63, 74, 5, 52, 49]; for (const re of [/podzol/, /gravel/, /snow/, /glowgrass/, /^moss/, /concrete/, /basalt/, /kerb/, /soul/, /magma/]) { const id = __bfIdByKey(re); if (id > 0 && !want.includes(id)) want.push(id); }
    const rows = want.filter(id => FACES[id]).map(id => { const o = {r: 0, g: 0, b: 0}; f.tint(id, o); const c = x => ({r: x.r, g: x.g, b: x.b, size: x.size, count: x.count, gravity: x.gravity, drag: x.drag, kind: x.kind, glow: x.glow}); const fc = FACES[id], key = Array.isArray(fc) ? fc[0] : fc; const bm = BLOCK_MATS[id], m = Array.isArray(bm) ? bm[0] : bm; return {id, name: (NAMES[id] || key), key, fam: f.family(id), tint: [o.r, o.g, o.b], dry: c(f.dustFor(id)), wet: c(f.dustFor(id, 1)), thumb: m && m.map && m.map.image ? __bfPng(m.map.image, 96) : null}; });
    const tile = id => { const bm = BLOCK_MATS[id], m = Array.isArray(bm) ? bm[0] : bm; return __bfPng(m.map.image, 128); };
    return {rows, tiles: {stone: tile(3), mud: tile(79), sand: tile(6), deepslate: tile(133), moss: tile(29)}}; });
  result.sheetData = sheetData; result.crack = crack;
  fs.writeFileSync(path.join(OUT, 'sheet-data.json'), JSON.stringify({rows: sheetData.rows, ink: crack.ink}));
  await ctx.close();

  /* ================= compose the sheet in a clean page ================= */
  const cp = await (await browser.newContext({viewport: {width: 1400, height: 900}})).newPage();
  const data = {rows: sheetData.rows, tiles: sheetData.tiles, newPng: crack.newPng, oldPng: crack.oldPng, deskPng: result.deskPng || [], shots: mineRes.shots};
  const dataUrl = await cp.evaluate(async (D) => {
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = s; });
    const W = 1380, TS = 104, GAP = 6, X0 = 150;
    const rowsN = Math.ceil(D.rows.length / 2), H = 100 + 4 * (TS + 26) + 150 + 36 + 28 + rowsN * 66 + 30 + 330;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    g.fillStyle = '#101216'; g.fillRect(0, 0, W, H); g.fillStyle = '#f3ead0'; g.font = 'bold 20px system-ui,sans-serif'; g.fillText('GLX-BLOCKFX v1.2.261  -  crack overlay (old vs new) and per-block tint + debris descriptors', 16, 28);
    let y = 44; const lab = (t, yy) => { g.fillStyle = '#e9b649'; g.font = 'bold 13px system-ui,sans-serif'; g.fillText(t, 10, yy); };
    const tiles = {}; for (const k in D.tiles) tiles[k] = await load(D.tiles[k]);
    const olds = []; for (const s of D.oldPng) olds.push(await load(s)); const news = []; for (const s of D.newPng) news.push(await load(s)); const desk = []; for (const s of D.deskPng) desk.push(await load(s));
    const band = async (title, base, list, labels) => { lab(title + '  (on ' + base + ')', y + 12); y += 16; for (let i = 0; i < list.length; i++) { const x = X0 + i * (TS + GAP); g.drawImage(tiles[base], x, y, TS, TS); g.drawImage(list[i], x, y, TS, TS); g.fillStyle = '#aab'; g.font = '11px system-ui,sans-serif'; g.fillText(labels[i], x + 2, y + TS + 12); } y += TS + 22; };
    await band('OLD: 8 pixel stages', 'stone', olds, olds.map((_, i) => 'stage ' + i + '/7'));
    await band('NEW: 10 stages (phone 128)', 'stone', news, news.map((_, i) => 'stage ' + i));
    await band('NEW 256 (desktop)', 'stone', desk, desk.map((_, i) => 'stage ' + i));
    g.fillStyle = '#e9b649'; g.font = 'bold 13px system-ui,sans-serif'; g.fillText('NEW on other blocks (stages 3, 6, 9): mud, sand, deep slate, mossy bricks', 10, y + 12); y += 16;
    for (const [bi, base] of ['mud', 'sand', 'deepslate', 'moss'].entries()) for (const [si, s] of [3, 6, 9].entries()) { const x = X0 + (bi * 3 + si) * (TS * 0.8 + GAP), sz = TS * 0.8; g.drawImage(tiles[base], x, y, sz, sz); g.drawImage(news[s], x, y, sz, sz); } y += TS * 0.8 + 18;
    /* swatch grid */
    g.fillStyle = '#e9b649'; g.font = 'bold 14px system-ui,sans-serif'; g.fillText('tint(blockId) and dustFor(blockId[, wet]) per block family   (swatch = tint; dots = debris, dry then wet; each dot is one particle, drawn at its size)', 10, y + 16); y += 28;
    const colW = (W - 20) / 2, hex = (r, gg, b, k) => `rgb(${Math.round(Math.min(255, r * 255 * k))},${Math.round(Math.min(255, gg * 255 * k))},${Math.round(Math.min(255, b * 255 * k))})`;
    let rr = 7;
    const dots = (d, x0, y0) => { g.fillStyle = '#6d727b'; g.fillRect(x0, y0, 62, 56); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < d.count; i++) { const k = 0.82 + rnd() * 0.36, side = Math.max(4, d.size * 110), px = x0 + 4 + rnd() * (62 - 8 - side), py = y0 + 4 + rnd() * (56 - 8 - side); g.fillStyle = hex(d.r, d.g, d.b, k); if (d.kind === 'puff') { g.globalAlpha = 0.75; g.beginPath(); g.arc(px + side / 2, py + side / 2, side * 0.65, 0, 7); g.fill(); g.globalAlpha = 1; } else if (d.kind === 'splash') { g.beginPath(); g.arc(px + side / 2, py + side / 2, side * 0.5, 0, 7); g.fill(); } else g.fillRect(px, py, side, side); if (d.glow) { g.strokeStyle = 'rgba(255,200,90,.8)'; g.strokeRect(px - 1, py - 1, side + 2, side + 2); } } };
    for (let i = 0; i < D.rows.length; i++) { const R = D.rows[i], col = i % 2, row = (i / 2) | 0, x = 10 + col * colW, yy = y + row * 66;
      g.fillStyle = '#171a20'; g.fillRect(x, yy, colW - 10, 62);
      const th = await load(R.thumb); if (th) g.drawImage(th, x + 3, yy + 3, 56, 56);
      g.fillStyle = hex(R.tint[0], R.tint[1], R.tint[2], 1); g.fillRect(x + 64, yy + 3, 56, 56); g.strokeStyle = '#000'; g.strokeRect(x + 64, yy + 3, 56, 56);
      dots(R.dry, x + 128, yy + 3); dots(R.wet, x + 196, yy + 3);
      g.fillStyle = '#f3ead0'; g.font = 'bold 12px system-ui,sans-serif'; g.fillText('#' + R.id + ' ' + (String(R.name) + ' ' + R.key).slice(0, 26), x + 264, yy + 16);
      g.fillStyle = '#9fb0c8'; g.font = '11px system-ui,sans-serif'; g.fillText(R.fam + ': ' + R.dry.kind + (R.glow || R.dry.glow ? ' +glow' : '') + '  |  wet: ' + R.wet.kind, x + 264, yy + 32);
      g.fillText('size ' + R.dry.size + ' n ' + R.dry.count + ' g ' + R.dry.gravity + ' drag ' + R.dry.drag, x + 264, yy + 46);
      g.fillText('tint ' + R.tint.map(v => v.toFixed(2)).join(' '), x + 264, yy + 59 - 2); }
    y += rowsN * 66 + 12;
    g.fillStyle = '#e9b649'; g.font = 'bold 13px system-ui,sans-serif'; g.fillText('Real WebGL, phone 844x390: new stages 2, 5, 9 on stone | old stage 4 on stone | new stage 6 on mud | new stage 6 on sand', 10, y + 14); y += 22;
    const order = ['stone-new-2', 'stone-new-5', 'stone-new-9', 'stone-old-4', 'mud-new-6', 'sand-new-6']; const sw = (W - 20) / 6;
    for (let i = 0; i < order.length; i++) { const im = D.shots[order[i]] ? await load('data:image/png;base64,' + D.shots[order[i]]) : null; if (im) g.drawImage(im, 10 + i * sw, y, sw - 6, (sw - 6) * 0.75); g.fillStyle = '#aab'; g.font = '11px system-ui,sans-serif'; g.fillText(order[i], 12 + i * sw, y + (sw - 6) * 0.75 + 12); }
    const out = document.createElement('canvas'); out.width = W; out.height = Math.ceil(y + (sw - 6) * 0.75 + 26); out.getContext('2d').drawImage(c, 0, 0); return out.toDataURL('image/png');
  }, data);
  fs.mkdirSync(path.dirname(SHEET), {recursive: true}); fs.writeFileSync(SHEET, Buffer.from(dataUrl.split(',')[1], 'base64')); console.log('sheet written', SHEET);
} catch (e) { bad++; console.log('FAIL exception', e && e.stack || e); }
await browser.close(); server.close();
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
