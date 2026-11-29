// t1467 headless property tests (phone mode 844x390, Android UA, touch). Read-only: drives the game, never edits it.
// node tests/properties/props-page.mjs [dir-with-index.html]   env: PORT, RUNS, OUT (json path)
// Wrap in: flock /workspace/qa/headless.lock node ...
import {createServer} from 'node:http';
import {readFileSync, writeFileSync} from 'node:fs';
import {join, extname, resolve} from 'node:path';
import {fc, root} from './lib/extract.mjs';
const pw = await import('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js');
const {chromium} = pw.default;
const dir = resolve(process.argv[2] || root), PORT = +(process.env.PORT || 14695), RUNS = +(process.env.RUNS || 25);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.gz': 'application/gzip'};
const server = createServer((q, r) => { try { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const d = readFileSync(join(dir, p)); r.writeHead(200, {'Content-Type': MIME[extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(PORT, '127.0.0.1');
const browser = await chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']});
const PHONE = {viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'};
const results = []; let pass = 0, fail = 0, skip = 0;
const SKIP = new Set((process.env.SKIP || '').split(',').filter(Boolean));
async function prop(id, pr, name, fn) { const t0 = Date.now(); if (SKIP.has(id)) { skip++; results.push({id, pr, name, ok: null, why: 'SKIP env'}); console.log('skip', id, 'SKIP env'); return; } try { const r = await fn(); if (r === 'skip' || (r && r.skip)) { skip++; results.push({id, pr, name, ok: null, why: r.skip || 'api missing'}); console.log('skip', id, name, r.skip || ''); return; } pass++; results.push({id, pr, name, ok: true, ms: Date.now() - t0, info: r}); console.log('ok', id, name, r ? JSON.stringify(r).slice(0, 200) : ''); }
  catch (e) { fail++; const msg = String(e && e.message || e).slice(0, 900); results.push({id, pr, name, ok: false, ms: Date.now() - t0, err: msg}); console.log('FAIL', id, name, '\n   ', msg.replace(/\n/g, '\n    ')); } }
const assert = (c, m) => { if (!c) throw new Error(m); };

async function boot() {
  const ctx = await browser.newContext(PHONE); const page = await ctx.newPage(); page.setDefaultTimeout(600000);
  page.__errs = []; page.__bad = []; page.on('pageerror', e => page.__errs.push(String(e.message).slice(0, 160))); page.on('response', r => { if (r.status() >= 400) page.__bad.push(r.status() + ' ' + r.url().replace(/^https?:\/\/[^/]+\//, '')); });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosw=1`, {waitUntil: 'load', timeout: 300000});
  await page.waitForFunction(() => typeof GAME_VERSION !== 'undefined' && typeof serialize === 'function', null, {timeout: 300000});
  return {ctx, page};
}
async function gen(page, seed) { // same seeded 2x generation the perf gate uses (perfcap.mjs)
  const g = await page.evaluate(async (seed) => {
    current = {id: 't1467-' + seed, name: 'PropTest', mode: 'survival', created: Date.now(), l94: true, g12: true, g15: true, g21: true, g24: true, g25: true, g35: true, g36: true, g42: true, g89: true, newCastles: true};
    try { if (typeof ORE18 !== 'undefined') ORE18 = true; } catch (_) {}
    try { if (window.__v1308) __v1308.want = true; } catch (_) {}
    try { if (window.__islandLayout) window.__islandLayout(864); } catch (_) {}
    try { g9Island = true; } catch (_) {}
    const nw = (window.__v1308 && __v1308.want) ? 1728 : 864; NEW_W = nw; setWorldSize(nw); gSeed = 0; genVer = (typeof GEN9 !== 'undefined' ? GEN9 : 9); cityGen = false;
    try { showScreen('loading'); } catch (_) {}
    let _s = (Math.imul(seed ^ 0x9e3779b9, 1664525) + 1013904223) >>> 0 || 1;
    Math.random = function () { _s ^= _s << 13; _s >>>= 0; _s ^= _s >>> 17; _s ^= _s << 5; _s >>>= 0; return _s / 4294967296; };
    window.__forceSeed = seed; const t0 = performance.now();
    if (window.__glenLoad && __glenLoad.generate) { try { await __glenLoad.boot('hash'); } catch (_) {} await __glenLoad.generate(); } else generate();
    started = true; paused = false; dead = false;
    const t1 = performance.now(); const mk = (typeof T !== 'undefined' && T.OBSIDIAN) || 73;
    const marked = () => { try { return world[(1 * H + 1) * D + 1] === mk && world[(1 * H + 1) * D + 2] === mk; } catch (_) { return false; } };
    try { if (!marked() && window.__c341 && __c341.scot) __c341.scot(); } catch (_) {}
    while (performance.now() - t1 < 180000) { const fin = window.__v1308 && __v1308.surfMs != null && __v1308.surfMs >= 0; if (marked() && fin && (current && current.v1300sb || performance.now() - t1 > 20000)) break; await new Promise(r => setTimeout(r, 250)); }
    return {ms: Math.round(performance.now() - t0), W, H, D, SEA};
  }, seed);
  await page.evaluate(() => { try { showScreen('none'); } catch (_) {} try { started = true; paused = false; menuOpen = false; document.body.classList.remove('inmenu'); } catch (_) {} });
  return g;
}
const worldHash = page => page.evaluate(() => { let h = 0x811c9dc5 >>> 0; const w = world; for (let i = 0; i < w.length; i++) { h ^= w[i]; h = Math.imul(h, 16777619) >>> 0; } return {h: h.toString(16), n: w.length}; });

// ---------------- session 1: title screen ----------------
let {ctx, page} = await boot();
await page.waitForTimeout(6000);
await prop('MENU-HUSH', '#145 #163', 'main menu: no bird/water/wind ambience while the menu theme owns the audio', async () => {
  const s = await page.evaluate(() => ({amb: window.__menuAmb1438 ? Object.assign({}, __menuAmb1438) : null, noMenu: !!window.__noMenu1377, title: getComputedStyle(document.getElementById('scr-title')).display}));
  if (!s.amb) return {skip: 'no __menuAmb1438'}; assert(!s.amb.err, 'menuAmb error ' + s.amb.err); assert(s.amb.on, 'menu ambience fix is off'); return s;
});
await prop('PHONE-DEFAULT', '#167', 'fresh phone with no saved preset boots in Phone quality, 3-chunk view', async () => {
  const s = await page.evaluate(() => ({q: typeof QUALITY !== 'undefined' ? QUALITY : null, rd: (typeof SET !== 'undefined' && SET) ? SET.rdist : null}));
  assert(s.q === 'phone', 'QUALITY=' + s.q); assert(s.rd === 3, 'rdist=' + s.rd); return s;
});
await prop('ICONS-RESOLVE', '#22 #122 asset clean-up', 'every inventory/recipe icon class resolves to an image that loads', async () => {
  const r = await page.evaluate(async () => { const keys = new Set(); for (const s of document.styleSheets) { try { for (const rule of s.cssRules) { const m = (rule.selectorText || '').match(/\.ic-([a-z0-9_]+)/g); if (m) m.forEach(x => keys.add(x.slice(4))); } } catch (_) {} }
    const host = document.createElement('div'); host.className = 'rec'; host.style.cssText = 'position:fixed;left:-9999px'; document.body.appendChild(host); const bad = [];
    for (const k of keys) { for (const wrap of [false, true]) { const el = document.createElement('div'); el.className = 'ic ic-' + k; (wrap ? host : document.body).appendChild(el); const bg = getComputedStyle(el).backgroundImage; el.remove(); const u = (bg.match(/url\("?([^")]+)"?\)/) || [])[1]; if (!u || u.startsWith('data:')) continue;
      const ok = await new Promise(res => { const i = new Image(); i.onload = () => res(1); i.onerror = () => res(0); i.src = u; }); if (!ok) bad.push((wrap ? '.rec ' : '') + '.ic-' + k + ' -> ' + u.replace(location.origin + '/', '')); } }
    host.remove(); return {n: keys.size, bad}; });
  assert(!r.bad.length, r.bad.length + ' broken icon(s): ' + r.bad.join('; ')); return {icons: r.n};
});
await prop('MENU-NAV-NOERR', '#94 controller inventory freeze (menu side)', 'random menu key presses never throw and frames keep coming', async () => {
  const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape', 'Tab'];
  await fc.assert(fc.asyncProperty(fc.array(fc.constantFrom(...keys), {minLength: 5, maxLength: 25}), async seq => {
    const e0 = page.__errs.length; const f0 = await page.evaluate(() => new Promise(r => requestAnimationFrame(t => r(t))));
    for (const k of seq) await page.keyboard.press(k);
    const f1 = await page.evaluate(() => new Promise(r => requestAnimationFrame(t => r(t))));
    await page.evaluate(() => { try { showScreen('title'); } catch (_) {} });
    return page.__errs.length === e0 && f1 > f0;
  }), {numRuns: Math.min(RUNS, 15)});
  return {errs: page.__errs.length};
});

// ---------------- world on seed 7 ----------------
const g1 = await gen(page, 7);
console.log('gen', JSON.stringify(g1));
const h1 = await worldHash(page);
await prop('BEDROCK-FLOOR', '#3 #24 void below bedrock', 'the bottom layer of the world array is never air (no void to fall into)', async () => {
  const W = g1.W, D = g1.D; let bad = null;
  try { await fc.assert(fc.asyncProperty(fc.array(fc.tuple(fc.integer({min: 0, max: W - 1}), fc.integer({min: 0, max: D - 1})), {minLength: 50, maxLength: 50}), async pts => {
    const r = await page.evaluate((pts) => pts.map(([x, z]) => [x, z, world[(x * H + 0) * D + z]]).filter(q => q[2] === T.AIR), pts); if (r.length) bad = r[0]; return !r.length; }), {numRuns: 10});
  } catch (e) { const vals = await page.evaluate(() => { const c = {}; for (let i = 0; i < 400; i++) { const x = (Math.random() * W) | 0, z = (Math.random() * D) | 0, v = world[(x * H + 0) * D + z]; c[v] = (c[v] || 0) + 1; } return {c, AIR: T.AIR, BED: [T.BEDROCK, T.HBEDROCK]}; }); throw new Error('air at y=0, first ' + JSON.stringify(bad) + '; y=0 ids over 400 random columns ' + JSON.stringify(vals)); }
  return await page.evaluate(() => { const c = {}; for (let i = 0; i < 200; i++) { const x = (Math.random() * W) | 0, z = (Math.random() * D) | 0, v = world[(x * H + 0) * D + z]; c[v] = (c[v] || 0) + 1; } return {y0ids: c}; });
});
await prop('NO-SURFACE-PORTALS', '#80 no deep-cave portals', 'world generation places no portal blocks', async () => {
  const r = await page.evaluate(() => { const Pt = T.PORTAL; if (!Pt) return null; let n = 0, ex = null; for (let i = 0; i < world.length; i++) if (world[i] === Pt) { n++; if (!ex) ex = i; } return {n, ex}; });
  if (!r) return {skip: 'no T.PORTAL'}; assert(r.n === 0, r.n + ' portal blocks generated (first index ' + r.ex + ')'); return r;
});
await prop('SPAWN-OFF-666', '#148', 'spawn is not at the old x 666 spot', async () => { const p = await page.evaluate(() => [P.x, P.z]); assert(Math.abs(p[0] - 666.5) > 2, 'spawn x ' + p[0]); return {p}; });
await prop('CLAN-CASTLE-AT', '#169', 'the clan castle records where it was built', async () => { const r = await page.evaluate(() => window.__skc ? {at: __skc.at || null, err: __skc.err || null} : null); if (!r) return {skip: 'no __skc'}; assert(r.at && !r.err, JSON.stringify(r)); return r; });
await prop('SAVE-RT', 'invariant (save/load)', 'serialize -> applySave -> serialize is identical after random block edits', async () => {
  const W = g1.W, D = g1.D, H = g1.H;
  await fc.assert(fc.asyncProperty(fc.array(fc.tuple(fc.integer({min: 1, max: W - 2}), fc.integer({min: 1, max: H - 2}), fc.integer({min: 1, max: D - 2}), fc.integer({min: 0, max: 120})), {minLength: 1, maxLength: 5}), async edits => {
    const r = await page.evaluate((edits) => { for (const [x, y, z, id] of edits) world[(x * H + y) * D + z] = id;
      const a = serialize(); const ja = JSON.stringify(a); applySave(JSON.parse(ja)); const b = serialize(); delete a.updated; delete b.updated;
      const diff = Object.keys(Object.assign({}, a, b)).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
      const kept = edits.every(([x, y, z, id]) => world[(x * H + y) * D + z] === id);
      return {diff, kept}; }, edits);
    if (r.diff.length || !r.kept) throw new Error('fields changed by a save/load: ' + r.diff.join(',') + ' kept=' + r.kept); return true; }), {numRuns: 1}); // each run serialises the full 1728x128x1728 world (~43 MB JSON); more runs exhaust the renderer
});
await prop('INV-PAGE', '#23 inventory fixes + invariant', 'random add/use/craft sequences in the real game never go negative and crafting conserves inputs', async () => {
  const nRec = await page.evaluate(() => (typeof RECIPES !== 'undefined' ? RECIPES.length : 0)); if (!nRec) return {skip: 'no RECIPES'};
  await fc.assert(fc.asyncProperty(fc.array(fc.oneof(fc.tuple(fc.constant('add'), fc.integer({min: 1, max: 120}), fc.integer({min: 1, max: 40})), fc.tuple(fc.constant('use'), fc.integer({min: 1, max: 120}), fc.integer({min: 1, max: 40})), fc.tuple(fc.constant('craft'), fc.integer({min: 0, max: nRec - 1}), fc.constant(0))), {maxLength: 40}), async ops => {
    const r = await page.evaluate((ops) => { const save = JSON.stringify(inv); const bad = []; try { for (const k of Object.keys(inv)) delete inv[k];
      for (const [op, a, b] of ops) { const before = Object.assign({}, inv);
        if (op === 'add') addItem(a, b); else if (op === 'use') useUp(a, b); else { const rc = RECIPES[a]; const could = canCraft(rc, nearTable()); craft(a);
          if (could && !MODE.infinite) { for (const [id, c] of rc.need) { const exp = (before[id] || 0) - c + (id === rc.out ? rc.n : 0); if ((inv[id] || 0) !== exp) bad.push('craft ' + rc.name + ' input ' + id + ' ' + (before[id] || 0) + '->' + (inv[id] || 0) + ' exp ' + exp); } } }
        for (const k in inv) if (!(inv[k] >= 0)) bad.push(op + ' made inv[' + k + ']=' + inv[k]); if (bad.length) break; } } finally { for (const k of Object.keys(inv)) delete inv[k]; Object.assign(inv, JSON.parse(save)); } return bad; }, ops);
    if (r.length) throw new Error(r.slice(0, 4).join('; ')); return true; }), {numRuns: Math.min(RUNS, 20)});
  return {recipes: nRec};
});
await prop('MOVE-ON-ENTER', '#153', 'you can walk as soon as the world is ready', async () => {
  const a = await page.evaluate(() => { try { flying = false; if (MODE) MODE.fly = false; } catch (_) {} P.yaw = 0; return [P.x, P.z]; });
  await page.keyboard.down('KeyW'); await page.waitForTimeout(1500); await page.keyboard.up('KeyW');
  const b = await page.evaluate(() => [P.x, P.z]); const d = Math.hypot(b[0] - a[0], b[1] - a[1]); assert(d > 0.5, 'moved only ' + d.toFixed(2)); return {moved: +d.toFixed(2)};
});
await prop('CAVE-FOG', '#154 no fog wall in caverns', 'underground, fog reaches at least 144 blocks (cave view owns fog)', async () => {
  await page.evaluate(() => { P.y = SEA - 30; P.vy = 0; try { flying = true; } catch (_) {} }); await page.waitForTimeout(6000);
  const r = await page.evaluate(() => ({far: scene.fog && scene.fog.far, cv: window.__cv1417 && __cv1417.active, owns: !!(window.__cv1417 && __cv1417.active)}));
  await page.evaluate(() => { P.y = SEA + 40; }); if (!r.owns) return {skip: 'cave view not active at this spot ' + JSON.stringify(r)};
  assert(r.far >= 140, 'fog.far=' + r.far); return r;
});
await prop('SURFACE-FOG-HIDES-EDGE', '#167 (c70 contract)', 'on the surface, fog ends before the loaded chunk edge', async () => {
  await page.waitForTimeout(3000); const r = await page.evaluate(() => ({far: scene.fog && scene.fog.far, rd: SET.rdist, vf: SET.rdist * 16}));
  assert(r.far <= r.vf, 'fog.far ' + r.far + ' > view ' + r.vf); return r;
});
await prop('PAGE-ERRORS', 'all', 'no uncaught page errors during the session', async () => { const KNOWN = /^Unexpected token '<'$/; /* the unclosed glx-menuBird1397 tag (known, reported, off-limits) */ const errs = page.__errs.filter(e => !KNOWN.test(e)); assert(!errs.length, errs.slice(0, 6).join(' | ')); return {knownSyntaxErr: page.__errs.length - errs.length, http4xx: [...new Set(page.__bad)].slice(0, 10)}; });
await ctx.close();

// ---------------- session 2: same seed again -> same world ----------------
await prop('GEN-DETERMINISM', 'invariant (#91 deterministic loading)', 'the same seed generates the same world, block for block', async () => {
  const s2 = await boot(); const g2 = await gen(s2.page, 7); const h2 = await worldHash(s2.page); await s2.ctx.close();
  assert(g2.W === g1.W && h2.n === h1.n, 'size differs'); assert(h2.h === h1.h, 'world hash ' + h1.h + ' vs ' + h2.h); return {hash: h1.h, n: h1.n, genMs: [g1.ms, g2.ms]};
});
await browser.close(); server.close();
console.log(`page: PASS ${pass} FAIL ${fail} SKIP ${skip}`);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify({dir, pass, fail, skip, results}, null, 1));
