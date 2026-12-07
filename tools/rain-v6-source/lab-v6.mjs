// GLX-RAIN1500 lab: local or live, phone 844x390 Android UA, seed 7, 2x world, stands below the snow line (Y < 71).
// MODE=shots  TAG=v6-before|v6-after|v6-live : wide, puddle close-up, lightning, mist, rainbow shots + info JSON
// MODE=perf   RAIN=heavy|clear WALK_MS=60000 : per-frame JS time while walking -> PERFWALK {js50, js95, ...}
// INIT='window.__noRain1500=1' adds an init script (flags). URL defaults to the live site.
import {writeFileSync, mkdirSync} from 'node:fs';
import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {chromium} = pkg;
const SHOT_DIR = process.env.SHOT_DIR || '/workspace/glencraft-main-out/shots';
const MODE = process.env.MODE || 'shots';
const TAG = process.env.TAG || 'v6-live';
const URL = process.env.URL || `https://whatever4567.github.io/glencraft/game.html?glen=1&rain=heavy&nosw=1&t=${Date.now()}`;
const SEED = Number(process.env.SEED || 7);
const RAIN = process.env.RAIN || 'heavy';
const WALK_MS = Number(process.env.WALK_MS || 60000);
const INIT = process.env.INIT || '';
const OUT_JSON = process.env.OUT_JSON || `${SHOT_DIR}/${TAG}.json`;
const pageErrs = [], consErrs = [];
const log = (...a) => console.log(new Date().toISOString(), ...a);
const KNOWN = /Unexpected token '<'|Failed to load resource|404|net::ERR|bg\/.*\.webp/i;
mkdirSync(SHOT_DIR, {recursive: true});
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome', headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'],
});
const context = await browser.newContext({
  viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36',
});
const page = await context.newPage();
page.setDefaultTimeout(240000);
page.on('pageerror', e => { const s = String(e && e.stack || e && e.message || e).slice(0, 400); pageErrs.push(s); log('PAGEERROR', s); });
page.on('console', msg => { const t = msg.type(), s = (msg.text() || '').slice(0, 300); if (t === 'error') { consErrs.push(s); log('CONSERR', s); } else if (/rain1500/.test(s)) log('CONS', s); });
await page.addInitScript(() => {
  // per-frame JS time: time every requestAnimationFrame callback
  // per-frame JS time = sum of every rAF callback that runs in the same frame (same timestamp)
  window.__jsT = []; window.__jsOn = false; let curTs = -1, acc = 0;
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) { return raf(function (ts) { if (ts !== curTs) { if (window.__jsOn && curTs >= 0 && acc > 0) window.__jsT.push(acc); curTs = ts; acc = 0; } const t0 = performance.now(); try { return cb(ts); } finally { acc += performance.now() - t0; } }); };
});
if (INIT) await page.addInitScript(INIT);
const info = () => page.evaluate(() => {
  const g = o => { try { return o && o.info ? o.info() : null; } catch (e) { return {err: String(e)}; } };
  let snowy = null; try { snowy = !!(window.__snowWx && __snowWx()); } catch (_) {}
  const snowY = (typeof SEA === 'number' ? SEA + 30 : 71);
  return {ver: typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : null, w: weather && weather.type, pos: [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2)],
    snowy, snowY, below: P.y < snowY, quality: typeof QUALITY !== 'undefined' ? QUALITY : null, gfx: typeof GFX !== 'undefined' ? GFX : null,
    r1440: g(window.__rain1440), r1490: g(window.__rain1490), v6: g(window.__rain1500), ws: window.__weatherState || null,
    wamb: (window.__weatherAmb && __weatherAmb.status) ? (() => { try { const s = __weatherAmb.status(); return {on: s.on, active: s.active, awake: s.awake, src: s.src, S: s.S, thunders: __weatherAmb.thunders, lightningEv: __weatherAmb.lightningEv, swallowed: __weatherAmb.swallowed, lastEv: __weatherAmb.lastEv, err: __weatherAmb.err}; } catch (e) { return {err: String(e)}; } })() : null, lastBolt: window.__rain1500 && __rain1500.lastBolt, wet: window.__rainWet, pud: window.__rainPuddles ? (window.__rainPuddles.list || []).length : null,
    fog: scene.fog ? [Math.round(scene.fog.near), Math.round(scene.fog.far), '#' + scene.fog.color.getHexString()] : null};
});
let code = 0;
const result = {mode: MODE, tag: TAG, url: URL, init: INIT};
try {
  log('GOTO', URL);
  await page.goto(URL, {waitUntil: 'domcontentloaded', timeout: 180000});
  await page.waitForFunction(() => typeof screen !== 'undefined' && (screen === 'title' || screen === 'boot' || screen === 'worlds'), null, {timeout: 180000});
  log('title/boot', await page.evaluate(() => screen));
  const gen = await page.evaluate(async (SEEDV) => {
    const seed = SEEDV;
    current = {
      id: 'live-rain-' + seed + '-' + Date.now(), name: 'LiveRain', mode: 'survival', created: Date.now(),
      l94: true, g12: true, g15: true, g21: true, g24: true, g25: true,
      g35: true, g36: true, g42: true, g89: true, newCastles: true
    };
    try { if (typeof ORE18 !== 'undefined') ORE18 = true; } catch (_) {}
    try { if (window.__v1308) __v1308.want = true; } catch (_) {}
    try { if (window.__islandLayout) window.__islandLayout(864); } catch (e) { return {err: 'layout ' + e}; }
    try { g9Island = true; } catch (_) {}
    const nw = (window.__v1308 && __v1308.want) ? 1728 : 864;
    try { NEW_W = nw; setWorldSize(nw); } catch (e) { return {err: 'size ' + e}; }
    gSeed = 0;
    genVer = (typeof GEN9 !== 'undefined' ? GEN9 : 9);
    cityGen = false;
    try { if (typeof showScreen === 'function') showScreen('loading'); } catch (_) {}
    const t0 = performance.now();
    try {
      let _s = (Math.imul(seed ^ 0x9e3779b9, 1664525) + 1013904223) >>> 0 || 1;
      Math.random = function () {
        _s ^= _s << 13; _s >>>= 0; _s ^= _s >>> 17; _s ^= _s << 5; _s >>>= 0;
        return _s / 4294967296;
      };
      window.__forceSeed = seed;
      if (window.__glenLoad && __glenLoad.generate) {
        try { await __glenLoad.boot('hash'); } catch (_) {}
        await __glenLoad.generate();
      } else generate();
    } catch (e) {
      return {err: 'generate ' + String(e && e.stack || e).slice(0, 800)};
    }
    try { started = true; paused = false; dead = false; } catch (_) {}
    return {ok: 1, ms: Math.round(performance.now() - t0), W, ver: GAME_VERSION};
  }, SEED);
  log('generate', JSON.stringify(gen));
  if (!gen || gen.err) throw new Error('gen ' + JSON.stringify(gen));

  const ready = await page.evaluate(async () => {
    const t0 = performance.now();
    function marked() {
      try {
        const mk = (typeof T !== 'undefined' && T.OBSIDIAN) || 73;
        return world[(1 * H + 1) * D + 1] === mk && world[(1 * H + 1) * D + 2] === mk;
      } catch (_) { return false; }
    }
    try { started = true; paused = false; menuOpen = false; } catch (_) {}
    try { if (!marked() && window.__c341 && typeof __c341.scot === 'function') __c341.scot(); } catch (_) {}
    while (performance.now() - t0 < 120000) {
      const finished = window.__v1308 && __v1308.surfMs != null && __v1308.surfMs >= 0;
      if (marked() && finished && (current && current.v1300sb || performance.now() - t0 > 20000)) break;
      await new Promise(r => setTimeout(r, 100));
    }
    return {wait: Math.round(performance.now() - t0), marked: marked(), ver: GAME_VERSION, spawn: (window.__v1308 && __v1308.spawn) || null};
  });
  log('ready', JSON.stringify(ready));

  const enter = await page.evaluate(() => {
    try { if (typeof showScreen === 'function') showScreen('none'); } catch (_) {}
    try { started = true; paused = false; dead = false; menuOpen = false; } catch (_) {}
    try { if (document.body) document.body.classList.remove('inmenu'); } catch (_) {}
    try { if (typeof resize === 'function') resize(); } catch (_) {}
    ['hotbar','statBar','xpBar','hearts','hungerPips','acts','crosshair','loadTip','scr-loading','scr-title'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
    try { flying = false; if (MODE) { MODE.fly = false; MODE.noDamage = true; } camMode = 0; } catch (_) {}
    try { if (held) held.visible = false; } catch (_) {}
    try { dayClock = CYCLE * 0.3; } catch (_) {}

    const top = (x, z) => {
      for (let y = H - 2; y > 0; y--) {
        const b = world[(x * H + y) * D + z];
        if (b && !(LEAFY && LEAFY[b]) && PLANT[b] !== 1) return [y, b];
      }
      return [0, 0];
    };
    const grass = new Set([T.GRASS, T.DIRT, T.PEAT, T.MUD].filter(v => v !== undefined));
    const snowLine = (window.__snowY || (SEA + 30));
    const maxY = snowLine - 0.2; // stand at Y < 71 when SEA+30 === 71
    const sp = (window.__v1308 && __v1308.spawn) || (typeof g9spawn !== 'undefined' && g9spawn) || [680, 71, 948];
    const starts = [[sp[0], sp[2]]];
    try {
      const c = __c339, xz = (lat, lon) => [
        Math.round((W >> 1) + (lon - c.LON0) * c.K * Math.cos(lat * Math.PI / 180)),
        Math.round((D >> 1) + (c.LAT0 - lat) * c.K)
      ];
      starts.push(xz(56.35, -3.5), xz(57.15, -5.1), xz(56.8, -4.2));
    } catch (_) {}

    let best = null;
    for (const [cx, cz] of starts) {
      for (let r = 0; r <= 90; r++) {
        for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const x = (cx + dx) | 0, z = (cz + dz) | 0;
          if (x < 4 || z < 4 || x >= W - 4 || z >= D - 4) continue;
          const [y, b] = top(x, z);
          if (!grass.has(b) || (y + 1) >= snowLine || y < SEA + 2) continue;
          let flat = 0;
          for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
            const t = top(x + i, z + j);
            if (t[0] === y && grass.has(t[1])) flat++;
          }
          if (flat >= 18) { best = [x, y + 1, z, b, flat]; break; }
        }
        if (best) break;
      }
      if (best) break;
    }
    if (!best) {
      const [y] = top(sp[0] | 0, sp[2] | 0);
      const useY = Math.min(y + 1, maxY - 0.5);
      best = [sp[0], useY, sp[2], 0, 0];
    }
    P.x = best[0] + 0.5; P.z = best[2] + 0.5; P.y = Math.min(best[1] + 0.05, maxY - 0.05); P.vy = 0;
    P.yaw = 0.7; P.pitch = -0.22;
    return {best, snowLine, SEA, y: P.y};
  });
  log('enter', JSON.stringify(enter));


  result.gen = gen; result.ready = ready; result.enter = enter;
  try { await page.touchscreen.tap(30, 30); } catch (_) {}
  const clampY = () => page.evaluate(() => { try { const s = (typeof SEA === 'number' ? SEA + 30 : 71); if (P.y >= s - 0.2) { P.y = s - 1.05; P.vy = 0; } } catch (_) {} });
  const setRain = w => page.evaluate(w => { window.__labRain = w; const f = () => { try { if (window.__labRain === 'clear') { if (weather.type !== 'clear') setWeather('clear'); } else if (weather.type !== window.__labRain) { if (window.__c164 && __c164.force) __c164.force(window.__labRain); else setWeather(window.__labRain); } weather.pending = null; } catch (e) { console.log('rainerr', e); } }; f(); if (!window.__labRainI) window.__labRainI = setInterval(f, 1000); }, w);
  const hud = () => page.evaluate(() => { try { paused = false; menuOpen = false; } catch (_) {} ['hotbar','statBar','xpBar','hearts','hungerPips','acts','loadTip','scr-loading','scr-title'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; }); try { if (held) held.visible = false; } catch (_) {} });
  const shot = async n => { await hud(); await clampY(); const p = `${SHOT_DIR}/${TAG}-${n}.png`; await page.screenshot({path: p}); const i = await info(); log('SHOT', p, JSON.stringify({pos: i.pos, w: i.w, snowy: i.snowy, v6: i.v6 && {k: i.v6.k, vis: i.v6.vis, cloud: i.v6.cloud, rings: i.v6.rings, mist: i.v6.mist, drips: i.v6.drips, rainbow: i.v6.rainbow, err: i.v6.err}, wet: i.wet, pud: i.pud})); result.shots = result.shots || {}; result.shots[n] = {path: p, info: i}; return i; };
  if (MODE === 'perf') {
    await setRain(RAIN);
    await page.waitForTimeout(25000); await clampY();
    result.wambRain = (await info()).wamb;
    const pf = await page.evaluate(async (ms) => {
      const sx = P.x, sz = P.z, t0 = performance.now(); let yaw = P.yaw;
      window.__jsT = []; window.__jsOn = true;
      window.__rJs = []; const rd = renderer.render.bind(renderer); const rw = function () { const t = performance.now(); const r = rd.apply(this, arguments); window.__rJs.push(performance.now() - t); return r; }; const prevR = renderer.render; renderer.render = rw;
      const snowY = (typeof SEA === 'number' ? SEA + 30 : 71);
      await new Promise(res => { const iv = setInterval(() => {
        const t = (performance.now() - t0) / 1000; yaw += 0.01; P.yaw = yaw;
        // walk a slow 40 m square-ish loop at ~3 m/s, staying below the snow line
        const a = t * 0.075; const nx = sx + Math.sin(a) * 20, nz = sz + (1 - Math.cos(a)) * 20;
        try { const gy = groundTop(Math.floor(nx), Math.floor(nz)) + 1; P.x = nx; P.z = nz; P.y = Math.min(Math.max(gy, P.y - 0.5), snowY - 1.05); P.vy = 0; } catch (_) {}
        if (performance.now() - t0 > ms) { clearInterval(iv); res(); } }, 50); });
      window.__jsOn = false; renderer.render = prevR;
      const rj = window.__rJs.slice().sort((a, b) => a - b), rq = p => rj.length ? +rj[Math.min(rj.length - 1, Math.floor(p * rj.length))].toFixed(1) : null;
      const j = window.__jsT.slice().sort((a, b) => a - b), q = p => j.length ? +j[Math.min(j.length - 1, Math.floor(p * j.length))].toFixed(1) : null;
      return {frames: j.length, js50: q(0.5), js95: q(0.95), jsMean: j.length ? +(j.reduce((s, x) => s + x, 0) / j.length).toFixed(2) : null, jsMax: q(1), secs: ms / 1000, render95: rq(0.95), renderN: rj.length};
    }, WALK_MS);
    const i = await info();
    result.perf = pf; result.info = i;
    log('PERFWALK', JSON.stringify(Object.assign({}, pf, {ver: i.ver, rain: RAIN, w: i.w, y: i.pos[1], snowy: i.snowy, v6: i.v6 && {tier: i.v6.tier, vis: i.v6.vis, err: i.v6.err, off: i.v6.off}, init: INIT})));
  } else {
    await setRain(RAIN);
    await page.evaluate(() => { P.yaw = 0.7; P.pitch = -0.1; });
    await page.waitForTimeout(32000);
    await shot('wide');
    await page.evaluate(() => { P.yaw = 2.2; P.pitch = 0.25; });
    await page.waitForTimeout(2500); await shot('clouds');
    const aim = await page.evaluate(() => {
      const L = (window.__rainPuddles && __rainPuddles.list) || [], snowY = (typeof SEA === 'number' ? SEA + 30 : 71);
      let b = null, bd = 1e9; for (const q of L) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (q.y < snowY - 1 && d < bd) { bd = d; b = q; } }
      if (b) { P.x = b.x + 0.2; P.z = b.z + 2.8; P.y = Math.min(b.y + 0.05, snowY - 1.05); P.vy = 0; P.yaw = 0; P.pitch = -0.7; } else P.pitch = -0.75;
      return b ? {x: b.x, y: b.y, z: b.z, r: b.r} : null;
    });
    log('aim', JSON.stringify(aim)); result.aim = aim;
    await page.waitForTimeout(2500); await shot('puddle');
    await page.evaluate(() => { P.yaw = 0.7; P.pitch = 0.05; try { if (window.__rain1500 && __rain1500.testBolt) __rain1500.testBolt(30); else if (typeof strike === 'function') strike(); } catch (_) {} });
    await page.waitForTimeout(170); await shot('lightning');
    await page.waitForTimeout(2500); result.afterBolt = await info(); log('AFTERBOLT', JSON.stringify({wamb: result.afterBolt.wamb, lastBolt: result.afterBolt.lastBolt, ws: result.afterBolt.ws}));
    if (process.env.BOW !== '0') {
      await page.evaluate(() => { try { dayClock = CYCLE * 0.03; } catch (_) {} });
      await setRain('clear');
      await page.waitForTimeout(6000);
      await page.evaluate(() => { try { if (window.__rain1500 && __rain1500.forceBow) __rain1500.forceBow(); } catch (_) {} try { const s = skyUniforms.sunDir.value; P.yaw = Math.atan2(s.x, s.z); P.pitch = 0.45; } catch (_) {} });
      await page.waitForTimeout(12000); await shot('rainbow');
    }
  }
  const newPage = pageErrs.filter(s => !KNOWN.test(s));
  result.pageErrs = pageErrs; result.consErrs = consErrs.slice(0, 40); result.newPage = newPage;
  if (newPage.length) code = 8;
} catch (e) {
  log('FATAL', String(e && e.stack || e)); result.fatal = String(e && e.stack || e); code = 1;
}
try { writeFileSync(OUT_JSON, JSON.stringify(result, null, 2)); } catch (_) {}
log('DONE code', code, 'errs', JSON.stringify(pageErrs.slice(0, 5)));
try { await browser.close(); } catch (_) {}
process.exit(code);
