// GLX-SKRAIN test (Skulpter rain detail). Phone mode 844x390, touch, Android UA, seed 7.
// Usage: URL=http://127.0.0.1:PORT/game.html?glen=1 node tests/sk-rain-detail.mjs
//   MODE=check (default): patch loads, flag __skRainDetail, heavy rain spawns splashes / ripples / drips / spread,
//                         every pool stays at its cap, no new geometries or materials while raining, clear weather
//                         stops new spawns, no new page errors. Then reloads with ?noRainDetail=1 (kill switch).
//   MODE=shots SHOT_DIR=... : close-up before/after shots (before = this patch's meshes hidden) of splashes,
//                         puddle spread, ripples on water, drips and runoff off a test porch roof.
// Run one heavy job at a time: flock /workspace/qa/headless.lock node tests/sk-rain-detail.mjs
import {mkdirSync, writeFileSync} from 'node:fs';
import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {chromium} = pkg;
const URL0 = process.env.URL || 'http://127.0.0.1:15610/game.html?glen=1';
const MODE = process.env.MODE || 'check';
const SHOT_DIR = process.env.SHOT_DIR || '/workspace/gc-skulpter-shots/rain';
const SEED = Number(process.env.SEED || 7);
const KNOWN = /Unexpected token '<'|Failed to load resource|404|net::ERR|bg\/.*\.webp/i;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome', headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio'],
});
async function open(url) {
  const ctx = await browser.newContext({viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'});
  const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  const errs = [];
  page.on('pageerror', e => { const s = String(e && e.stack || e).slice(0, 300); errs.push(s); log('PAGEERROR', s); });
  page.on('console', m => { if (/skrain/.test(m.text())) log('CONS', m.text().slice(0, 300)); });
  await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 180000});
  await page.waitForFunction(() => typeof screen !== 'undefined' && (screen === 'title' || screen === 'boot' || screen === 'worlds'), null, {timeout: 180000});
  return {ctx, page, errs};
}
async function boot(page) {
  const gen = await page.evaluate(async (seed) => {
    current = {id: 'skrain-' + seed + '-' + Date.now(), name: 'SkRain', mode: 'survival', created: Date.now(), l94: true, g12: true, g15: true, g21: true, g24: true, g25: true, g35: true, g36: true, g42: true, g89: true, newCastles: true};
    try { if (window.__islandLayout) window.__islandLayout(864); } catch (_) {}
    try { g9Island = true; } catch (_) {}
    try { NEW_W = 864; setWorldSize(864); } catch (e) { return {err: 'size ' + e}; }
    gSeed = 0; genVer = (typeof GEN9 !== 'undefined' ? GEN9 : 9); cityGen = false;
    try { showScreen('loading'); } catch (_) {}
    let _s = (Math.imul(seed ^ 0x9e3779b9, 1664525) + 1013904223) >>> 0 || 1;
    const rnd0 = Math.random;
    Math.random = function () { _s ^= _s << 13; _s >>>= 0; _s ^= _s >>> 17; _s ^= _s << 5; _s >>>= 0; return _s / 4294967296; };
    try { if (window.__glenLoad && __glenLoad.generate) { try { await __glenLoad.boot('hash'); } catch (_) {} await __glenLoad.generate(); } else generate(); }
    catch (e) { return {err: 'generate ' + String(e && e.stack || e).slice(0, 400)}; }
    Math.random = rnd0;
    started = true; paused = false; dead = false;
    return {ok: 1, W, ver: GAME_VERSION};
  }, SEED);
  log('gen', JSON.stringify(gen)); if (!gen || gen.err) throw new Error('gen ' + JSON.stringify(gen));
  await page.evaluate(async () => { const t0 = performance.now(); while (performance.now() - t0 < 30000) { if (window.__v1308 && __v1308.surfMs != null && __v1308.surfMs >= 0) break; await new Promise(r => setTimeout(r, 200)); } });
  return page.evaluate(() => {
    try { showScreen('none'); } catch (_) {}
    started = true; paused = false; dead = false; menuOpen = false;
    try { document.body.classList.remove('inmenu'); } catch (_) {}
    try { resize(); } catch (_) {}
    try { flying = false; if (MODE) { MODE.fly = false; MODE.noDamage = true; } camMode = 0; if (held) held.visible = false; } catch (_) {}
    try { dayClock = CYCLE * 0.3; } catch (_) {}
    const snow = SEA + 30;
    const top = (x, z) => { for (let y = H - 2; y > 0; y--) { const b = getB(x, y, z); if (b && !(LEAFY[b]) && PLANT[b] !== 1) return [y, b]; } return [0, 0]; };
    const sp = (window.__v1308 && __v1308.spawn) || [W >> 1, 60, D >> 1];
    let best = null;
    for (let r = 0; r <= 90 && !best; r++) for (let dx = -r; dx <= r && !best; dx++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = (sp[0] + dx) | 0, z = (sp[2] + dz) | 0, [y, b] = top(x, z);
      if (b === T.WATER || y + 1 >= snow - 1 || y < SEA + 2) continue;
      let flat = 0; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const t = top(x + i, z + j); if (t[0] === y && t[1] !== T.WATER) flat++; }
      if (flat >= 40) { best = [x, y + 1, z]; break; }
    }
    if (!best) { const [y] = top(sp[0] | 0, sp[2] | 0); best = [sp[0] | 0, y + 1, sp[2] | 0]; }
    P.x = best[0] + 0.5; P.z = best[2] + 0.5; P.y = best[1] + 0.02; P.vy = 0; P.yaw = 0.7; P.pitch = -0.4;
    return {best};
  });
}
const buildPorch = page => page.evaluate(() => {   // a test porch by the player: flat stone roof 5x4 on posts, 3 up (drips + runoff)
  const bx = Math.floor(P.x) + 2, bz = Math.floor(P.z) + 2, gy = Math.floor(P.y), S = T.STONEBRICK || T.STONE || T.COBBLE;
  for (let x = 0; x < 5; x++) for (let z = 0; z < 4; z++) setB(bx + x, gy + 3, bz + z, S);
  for (const [x, z] of [[0, 0], [4, 0], [0, 3], [4, 3]]) for (let y = 0; y < 3; y++) setB(bx + x, gy + y, bz + z, S);
  window.__porch = {bx, bz, gy}; return window.__porch;
});
const GROUND = 'window.__gnd = (x, z) => { const s = skyTop(Math.floor(x), Math.floor(z)); return s > 0 ? s + 0.02 : P.y; };';
const setRain = (page, w) => page.evaluate(w => { window.__labRain = w; const f = () => { try { if (window.__labRain === 'clear') { if (weather.type !== 'clear') setWeather('clear'); } else if (weather.type !== window.__labRain) { if (window.__c164 && __c164.force) __c164.force(window.__labRain); else setWeather(window.__labRain); } weather.pending = null; } catch (e) {} }; f(); if (!window.__labRainI) window.__labRainI = setInterval(f, 1000); }, w);
const info = page => page.evaluate(() => ({sk: window.__skRain && __skRain.info && __skRain.info(), flag: window.__skRainDetail, ws: window.__weatherState && Object.assign({}, __weatherState), wet: window.__rainWet, pud: (window.__rainPuddles && __rainPuddles.list || []).length, pos: [+P.x.toFixed(1), +P.y.toFixed(1), +P.z.toFixed(1)], geo: renderer.info.memory.geometries, mine: (() => { const u = []; __skRain.scene.traverse(o => { if (/^skrain-/.test(o.name)) u.push(o.geometry.uuid + o.material.uuid); }); return u.sort().join(','); })(), prog: (renderer.info.programs || []).length, ver: GAME_VERSION}));
const hud = page => page.evaluate(() => { try { paused = false; menuOpen = false; if (held) held.visible = false; } catch (_) {} ['hotbar','statBar','xpBar','hearts','hungerPips','acts','crosshair','loadTip','scr-loading','scr-title','touchUI','joy','tbtns'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; }); });

try {
  if (MODE === 'check') {
    const {ctx, page, errs} = await open(URL0);
    const pre = await page.evaluate(() => ({flag: window.__skRainDetail, err: window.__skRain && __skRain.err, tier: window.__skRain && __skRain.tier}));
    ok(pre.flag === true && !pre.err, 'patch active on load, __skRainDetail = true ' + JSON.stringify(pre));
    log('boot', JSON.stringify(await boot(page)));
    log('porch', JSON.stringify(await buildPorch(page)));
    const dry = await info(page);
    ok(dry.sk && dry.sk.on === false && dry.sk.splashes === 0, 'dry weather: nothing spawned ' + JSON.stringify({k: dry.sk && dry.sk.k, s: dry.sk && dry.sk.splashes}));
    await setRain(page, 'heavy');
    await page.waitForTimeout(25000);
    const a = await info(page); log('A', JSON.stringify(a));
    await page.waitForTimeout(12000);
    const b = await info(page); log('B', JSON.stringify(b));
    const s = b.sk;
    ok(s && s.on && s.k > 0.3, 'heavy rain read from __weatherState: k=' + (s && s.k) + ' ws=' + JSON.stringify(b.ws));
    ok(s.splashes > a.sk.splashes + 20, 'splashes keep spawning (' + a.sk.splashes + ' -> ' + s.splashes + ')');
    ok(s.drops > 0, 'splash droplets spawned: ' + s.drops);
    ok(s.src > 0 || s.drips > 0, 'drip sources found near the player: src=' + s.src + ' drips=' + s.drips);
    ok(s.spread > 0, 'puddle spread growing: ' + s.spread);
    ok(!s.err, 'no patch error: ' + s.err);
    ok(b.mine === a.mine && b.mine.split(',').length <= 6, 'pooled: same ' + b.mine.split(',').length + ' skrain geometries/materials reused while raining (game total ' + a.geo + ' -> ' + b.geo + ')');
    const caps = await page.evaluate(() => { const c = __skRain.caps, out = {}; __skRain.scene.traverse(o => { if (/^skrain-/.test(o.name)) { const g = o.geometry; out[o.name] = g.isInstancedBufferGeometry ? g.instanceCount : g.attributes.position.count; } }); return {c, out}; });
    log('caps', JSON.stringify(caps));
    const cm = {'skrain-crowns': 'crown', 'skrain-drops': 'drop', 'skrain-ripples': 'ring', 'skrain-drips': 'drip', 'skrain-runoff': 'stream', 'skrain-puddle-spread': 'film'};
    ok(Object.keys(caps.out).every(n => caps.out[n] <= caps.c[cm[n]]), 'every pool within its hard cap');
    ok(caps.c.drop <= 112 && caps.c.crown <= 32, 'phone tier caps (mid or low) on Android UA: ' + JSON.stringify(caps.c));
    // wind lean: wind comes from Dezign's state
    ok(Array.isArray(s.wind) && (Math.abs(s.wind[0]) + Math.abs(s.wind[1])) > 0, 'wind vector read: ' + JSON.stringify(s.wind));
    await setRain(page, 'clear');
    await page.waitForFunction(() => window.__skRain.k === 0, null, {timeout: 120000, polling: 500});
    await page.waitForTimeout(1000);
    const c1 = await info(page); await page.waitForTimeout(4000); const c2 = await info(page);
    log('clear', JSON.stringify(c2.sk));
    ok(c2.sk.splashes === c1.sk.splashes, 'clear weather: no new splashes (' + c1.sk.splashes + ' -> ' + c2.sk.splashes + ')');
    const newErr = errs.filter(e => !KNOWN.test(e));
    ok(newErr.length === 0, 'no new page errors ' + JSON.stringify(newErr.slice(0, 3)));
    await ctx.close();
    // kill switch
    const k = await open(URL0 + (URL0.includes('?') ? '&' : '?') + 'noRainDetail=1');
    const kk = await k.page.evaluate(() => ({flag: window.__skRainDetail, off: window.__skRain && __skRain.off, rain1500: !!window.__rain1500}));
    ok(kk.flag === undefined && kk.off === 1 && kk.rain1500, 'kill switch ?noRainDetail=1: patch off, Dezign rain untouched ' + JSON.stringify(kk));
    await k.ctx.close();
  } else {
    mkdirSync(SHOT_DIR, {recursive: true});
    const {page, errs} = await open(URL0);
    const st = await boot(page); log('boot', JSON.stringify(st));
    const porch = await buildPorch(page);
    await page.evaluate(GROUND);
    await setRain(page, 'heavy');
    await page.waitForTimeout(6000);
    const sv = async (name, setup, wait) => {
      await page.evaluate(() => { try { dayClock = CYCLE * 0.3; } catch (_) {} });
      await page.evaluate(setup); await hud(page);
      await page.evaluate(() => __skRain.hide(true)); await page.waitForTimeout(900);
      await page.screenshot({path: `${SHOT_DIR}/before-${name}.jpg`, type: 'jpeg', quality: 85});
      await page.evaluate(() => __skRain.hide(false)); await page.waitForTimeout(wait || 1600);
      await page.screenshot({path: `${SHOT_DIR}/after-${name}.jpg`, type: 'jpeg', quality: 85});
      const i = await info(page); log('SHOT', name, JSON.stringify(i.sk)); return i;
    };
    await page.waitForTimeout(30000);
    await sv('splashes', () => { P.yaw = 3.9; P.pitch = -0.62; });
    await sv('drips-runoff', () => { const c = window.__porch; P.x = c.bx + 2.5; P.z = c.bz - 4.5; P.y = __gnd(P.x, P.z); P.vy = 0; P.yaw = Math.PI; P.pitch = 0.12; });
    await page.waitForTimeout(40000);   // let puddles spread
    const aim = await page.evaluate(() => {
      const L = (window.__rainPuddles && __rainPuddles.list) || []; let b = null, bd = 1e9;
      for (const q of L) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (q.y < SEA + 29 && d < bd && Math.abs(__gnd(q.x, q.z) - q.y) < 0.6 && Math.abs(__gnd(q.x, q.z + q.r + 3.2) - q.y) < 2.5) { bd = d; b = q; } }
      return b && {x: b.x, y: b.y, z: b.z, r: b.r};
    });
    log('puddle', JSON.stringify(aim));
    if (aim) await page.evaluate(a => { window.__aim = a; }, aim), await sv('puddle-spread', () => { const a = window.__aim; P.x = a.x + 0.3; P.z = a.z + a.r + 3.2; P.y = __gnd(P.x, P.z) + 0.6; P.vy = 0; try { flying = true; if (MODE) MODE.fly = true; } catch (_) {} P.yaw = 0; P.pitch = -0.6; }, 2500);
    const wat = await page.evaluate(() => {
      for (let r = 2; r < 140; r++) for (let a = 0; a < 48; a++) {
        const x = Math.floor(P.x + Math.cos(a / 48 * 6.283) * r), z = Math.floor(P.z + Math.sin(a / 48 * 6.283) * r);
        const st = skyTop(x, z); if (getB(x, st, z) !== T.WATER) continue;
        let wy = st; while (getB(x, wy, z) === T.WATER) wy++;
        if (wy < SEA - 2 || wy > SEA + 25) continue;
        return {x: x + 0.5, z: z + 0.5, wy};
      }
      return null;
    });
    log('water', JSON.stringify(wat));
    if (wat) { await page.evaluate(w => { window.__wat = w; }, wat); await sv('ripples-water', () => { const w = window.__wat; P.x = w.x; P.z = w.z + 3.5; P.y = w.wy + 1.2; P.vy = 0; try { flying = true; if (MODE) MODE.fly = true; } catch (_) {} P.yaw = 0; P.pitch = -0.75; }, 2000); }
    if (process.env.PROBE && wat) {   // rings pinned at three heights over the water to find the visible surface
      await page.evaluate(() => { const w = window.__wat; P.x = w.x; P.z = w.z + 3.5; P.y = w.wy + 1.2; P.yaw = 0; P.pitch = -0.75; dayClock = CYCLE * 0.3; __skRain.solo('skrain-ripples');
        __skRain.dbg(); window.__pin = setInterval(() => [-0.12, -0.02, 0.1].forEach((dy, i) => __skRain.testRing(w.x - 1.2 + i * 1.2, w.wy + dy, w.z + 1.5, 1.4, 1.5)), 400); });
      log('PROBE-D', JSON.stringify(await page.evaluate(() => { const o = __skRain.scene.getObjectByName('skrain-ripples'); let n = 0; o.onAfterRender = () => { n++; }; const out = {};
        const ob = o.onBeforeRender; let nb = 0; o.onBeforeRender = () => { nb++; };
        try { renderer.render(scene, camera); } catch (e) { out.e1 = String(e); } out.direct = n; out.directB = nb;
        const sc2 = new THREE.Scene(); const par = o.parent; sc2.add(o); n = 0; try { renderer.render(sc2, camera); } catch (e) { out.e2 = String(e); } out.alone = n; par.add(o);
        const R = renderer.info.render; out.calls = R.calls; out.visParents = []; let q = o; while (q) { out.visParents.push((q.name || q.type) + ':' + q.visible); q = q.parent; }
        out.mat = {type: o.material.type, vis: o.material.visible, tr: o.material.transparent, side: o.material.side, prog: !!(renderer.properties.get(o.material).program)};
        return out; })));
      log('PROBE-L', JSON.stringify(await page.evaluate(() => new Promise(res => { const names = ['rain1500-rings', 'rain1500-drips', 'skrain-ripples', 'skrain-drops', 'skrain-crowns']; const cnt = {}; names.forEach(n => { const o = scene.getObjectByName(n) || __skRain.scene.getObjectByName(n); if (!o) { cnt[n] = 'none'; return; } cnt[n] = 0; const prev = o.onAfterRender; o.onAfterRender = function () { cnt[n]++; }; o.userData.prevAR = prev; }); setTimeout(() => { const info = {}; names.forEach(n => { const o = scene.getObjectByName(n) || __skRain.scene.getObjectByName(n); if (o) info[n] = {vis: o.visible, fc: o.frustumCulled, mv: o.material.visible, ic: o.geometry.instanceCount, dr: o.geometry.drawRange.count, idx: !!o.geometry.index, pos: o.geometry.attributes.position.count, ro: o.renderOrder}; }); let lists = null; try { const L = renderer.renderLists.get(scene, 0); lists = {op: L.opaque.length, tr: L.transparent.length, names: L.transparent.map(x => x.object.name).filter(Boolean).slice(0, 40)}; } catch (e) { lists = String(e); } res({cnt, info, lists}); }, 1500); }))));
      log('PROBE-R', JSON.stringify(await page.evaluate(() => new Promise(res => { const rd = renderer.render, seen = []; renderer.render = function (sc, cam) { const m = sc.getObjectByName && sc.getObjectByName('skrain-ripples'); seen.push({isScene: sc === scene, type: sc.type, name: sc.name || '', has: !!m, vis: m && m.visible, par: m && m.parent && m.parent.type, camL: cam && cam.layers && cam.layers.mask, ml: m && m.layers.mask, n: sc.children.length}); return rd.apply(this, arguments); }; setTimeout(() => { renderer.render = rd; const m = __skRain.scene.getObjectByName('skrain-ripples'); res({seen: seen.slice(0, 6), count: seen.length, inMain: !!m, wrapped: typeof updateWeather}); }, 1500); }))));
      await page.waitForTimeout(2500); log('PROBE0', JSON.stringify((await page.evaluate(() => __skRain.dbg())).drawn)); await page.waitForTimeout(1500); await page.screenshot({path: `${SHOT_DIR}/probe-water-heights.jpg`, type: 'jpeg', quality: 90});
      log('PROBE', JSON.stringify(await page.evaluate(() => { clearInterval(window.__pin); const d = __skRain.dbg(); return {drawn: d.drawn, vis: d.vis, rings: d.rings.slice(-4), cam: camera.position.toArray(), layers: camera.layers.mask}; })));
    }
    if (process.env.DIAG) {   // one shot per skrain mesh (solo) from the porch and the water
      for (const view of ['porch', 'water']) {
        await page.evaluate(v => { try { dayClock = CYCLE * 0.3; } catch (_) {} if (v === 'porch') { const c = window.__porch; P.x = c.bx + 2.5; P.z = c.bz - 4.5; P.y = __gnd(P.x, P.z); P.yaw = Math.PI; P.pitch = 0.12; } else if (window.__wat) { const w = window.__wat; P.x = w.x; P.z = w.z + 3.5; P.y = w.wy + 1.2; P.yaw = 0; P.pitch = -0.75; } }, view);
        for (const n of ['skrain-crowns', 'skrain-drops', 'skrain-ripples', 'skrain-puddle-spread', 'skrain-drips', 'skrain-runoff']) {
          await page.evaluate(n => __skRain.solo(n), n); await page.waitForTimeout(1500);
          await page.screenshot({path: `${SHOT_DIR}/diag-${view}-${n}.jpg`, type: 'jpeg', quality: 80});
          if (n === 'skrain-ripples') log('DBG', view, JSON.stringify(await page.evaluate(() => Object.assign(__skRain.dbg(), {cam: [camera.position.x, camera.position.y, camera.position.z].map(v => +v.toFixed(2)), wat: window.__wat}))));
        }
        await page.evaluate(() => __skRain.solo(''));
      }
    }
    const newErr = errs.filter(e => !KNOWN.test(e));
    ok(newErr.length === 0, 'no new page errors ' + JSON.stringify(newErr.slice(0, 3)));
  }
} catch (e) { log('FATAL', String(e && e.stack || e)); fails++; }
await browser.close();
console.log(fails ? `RESULT FAIL (${fails})` : 'RESULT PASS');
process.exit(fails ? 1 : 0);
