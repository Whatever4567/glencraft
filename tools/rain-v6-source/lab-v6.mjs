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
if (process.env.RDIAG) await page.addInitScript(() => {
  // GLX-RAIN1502 diag: name the object whose draw throws 'isInterleavedBufferAttribute' (every later object in the list is skipped that frame)
  window.__rdiag = {fails: {}, n: 0};
  const iv = setInterval(() => { try { if (typeof renderer === 'undefined' || !renderer || renderer.__rdiag) return; renderer.__rdiag = 1; clearInterval(iv);
    const rb = renderer.renderBufferDirect.bind(renderer);
    renderer.renderBufferDirect = function (cam, sc, geo, mat, obj, grp) { try { return rb(cam, sc, geo, mat, obj, grp); } catch (e) { let p = obj, path = []; while (p) { path.push((p.name || p.type) + (p.userData && Object.keys(p.userData).length ? '{' + Object.keys(p.userData).slice(0, 4).join(',') + '}' : '')); p = p.parent; } const bad = []; try { for (const k in geo.attributes) if (!geo.attributes[k]) bad.push(k); } catch (_) {} const key = path.slice(0, 7).join('<'); const f = window.__rdiag.fails[key] = window.__rdiag.fails[key] || {n: 0, geo: geo && geo.type, attrs: geo && Object.keys(geo.attributes || {}), bad, mat: mat && mat.type, prog: mat && mat.isShaderMaterial ? 'shader' : '', inst: !!(obj && obj.isInstancedMesh), ic: obj && obj.instanceColor === undefined ? 'undef' : (obj && obj.instanceColor ? 'set' : 'null'), err: String(e).slice(0, 120)}; f.n++; window.__rdiag.n++; throw e; } };
  } catch (_) {} }, 200);
});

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
    const starts = window.__labFar ? [] : [[sp[0], sp[2]]];
    try {
      const c = __c339, xz = (lat, lon) => [
        Math.round((W >> 1) + (lon - c.LON0) * c.K * Math.cos(lat * Math.PI / 180)),
        Math.round((D >> 1) + (c.LAT0 - lat) * c.K)
      ];
      starts.push(xz(56.35, -3.5), xz(57.15, -5.1), xz(56.8, -4.2));
      if (window.__labFar) starts.push([sp[0], sp[2]]);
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
          // GLX-RAIN1501d lab framing: also need open ground around (no houses / walls within ~14 blocks) so the storm reads from ground level
          let open = 0;
          if (flat >= 18 && !window.__labNoOpen) { for (let k = 0; k < (window.__labFar ? 48 : 24); k++) { const an = (k % 12) * 0.2618 * 1.0, rr = window.__labFar ? [6, 12, 20, 28][k / 12 | 0] : (k < 12 ? 8 : 16); const t = top((x + Math.cos(an * 2) * rr) | 0, (z + Math.sin(an * 2) * rr) | 0); if (t[0] <= y + 3) open++; } }
          if (flat >= 18 && (window.__labNoOpen || open >= (window.__labFar ? 46 : 24))) { best = [x, y + 1, z, b, flat, open]; break; }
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
  const hud = () => page.evaluate(() => { try { const cu = document.getElementById('chestUI'); if (cu && getComputedStyle(cu).display !== 'none') { const b = document.getElementById('chestClose'); if (b) b.click(); cu.style.display = 'none'; } } catch (_) {} try { paused = false; menuOpen = false; } catch (_) {} ['hotbar','statBar','xpBar','hearts','hungerPips','acts','loadTip','scr-loading','scr-title'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; }); try { if (held) held.visible = false; } catch (_) {} });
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
    if (process.env.FRANKIE) {
      // GLX-RAIN1501d: 3 outdoor shots for review: storm wide (open view), wet ground + puddle, distance mist. UI hidden.
      const yaw = await page.evaluate(() => { let best = 0, bd = -1; for (let k = 0; k < 24; k++) { const a = k * 0.2618; let d = 0; for (let r = 2; r <= 70; r += 2) { const x = Math.floor(P.x + Math.sin(a) * -r), z = Math.floor(P.z + Math.cos(a) * -r); let t = 0; try { t = groundTop(x, z); } catch (_) {} if (t > P.y + 1.5 + r * 0.05) break; d = r; } if (d > bd) { bd = d; best = a; } } return [best, bd]; });
      log('FRANKIE yaw', JSON.stringify(yaw));
      await page.evaluate(() => { const cv = renderer.domElement; for (const e of Array.from(document.body.children)) { if (e === cv || e.contains(cv) || e.tagName === 'SCRIPT') continue; e.style.visibility = 'hidden'; } try { if (held) held.visible = false; } catch (_) {} });
      for (const [nm, dy, pt] of (process.env.DROPS ? [['storm-wide', 0, 0.06], ['drops-close', 0.15, 0.24], ['drops-dark', 0.35, -0.12]] : [['storm-wide', 0, 0.06], ['wet-ground', 0.35, -0.42], ['distance-mist', -0.3, 0.0]])) {   // GLX-RAIN1503: DROPS=1 = drop-focused review shots
        await page.evaluate(([y, p]) => { P.yaw = y; P.pitch = p; }, [yaw[0] + dy, pt]);
        await page.waitForTimeout(2200); await shot('F-' + nm);
        if (nm === (process.env.CARDSHOT || 'storm-wide') && process.env.CARDDIAG) {
          // GLX-RAIN1502f diag: hide each transparent rain-ish mesh in turn and measure mean luminance of the card region (CARDDIAG=x,y,w,h)
          const [cx, cy, cw, ch] = process.env.CARDDIAG.split(',').map(Number);
          const lum = async () => { const b = await page.screenshot({clip: {x: cx, y: cy, width: cw, height: ch}}); return page.evaluate(async (d) => { const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const px = x.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11; return Math.round(s / (px.length / 4)); }, b.toString('base64')); };
          const base = await lum(); log('CARDBASE', base);
          const cand = await page.evaluate(() => { window.__cd = []; const out = []; const add = (o, n) => { if (o && o.material && !Array.isArray(o.material) && o.material.transparent && o.visible && window.__cd.indexOf(o) < 0) { window.__cd.push(o); out.push(n); } }; scene.traverse(o => { if (!(o.isMesh || o.isPoints)) return; if (o.renderOrder >= 4 || /rain/.test(o.name || '')) add(o, (o.name || o.type) + '#' + o.renderOrder + ':' + (o.geometry ? o.geometry.type + ':' + (o.geometry.instanceCount != null && o.geometry.instanceCount < 1e9 ? 'i' + o.geometry.instanceCount : (o.geometry.attributes.position ? o.geometry.attributes.position.count : 0)) : '')); }); try { const ov = window.__rain1500 && __rain1500.ovScene; if (ov) ov.traverse(o => { if (o.isMesh) add(o, 'ov:' + (o.name || o.type)); }); } catch (_) {} for (const k of ['__rain1440', '__rain1480', '__rain1490']) { try { const r0 = window[k]; if (r0 && r0.meshes) for (const q in r0.meshes) add(r0.meshes[q], k + '.' + q + '#' + r0.meshes[q].renderOrder); } catch (_) {} } return out; });
          log('CARDCAND', JSON.stringify(cand));
          for (let i = 0; i < cand.length; i++) {
            await page.evaluate(i => { window.__cd[i].material.visible = false; }, i);
            await page.waitForTimeout(350); const l = await lum();
            await page.evaluate(i => { window.__cd[i].material.visible = true; }, i);
            log('CARDHIDE', cand[i], l, 'base', base);
          }
        }
      }
    }
    if (process.env.PUDCLOSE) {
      // GLX-RAIN1502f: angled, closer look at the nearest wet puddle (Fresnel sheen + concentric splash rings). UI stays hidden.
      const pc = await page.evaluate(() => {
        const L = (window.__rainPuddles && __rainPuddles.list) || [], snowY = (typeof SEA === 'number' ? SEA + 30 : 71);
        let b = null, bd = 1e9; for (const q of L) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (q.y < snowY - 1 && Math.abs(q.y - P.y) < 6 && q.k >= 0.2 && d < bd) { bd = d; b = q; } }
        if (!b) return null;
        const dx0 = P.x - b.x, dz0 = P.z - b.z, dl = Math.hypot(dx0, dz0) || 1, d = Math.max(3.0, Math.min(4.2, b.r * 0.35 + 1.6));
        const nx = b.x + dx0 / dl * d, nz = b.z + dz0 / dl * d;
        let gy = b.y; try { gy = groundTop(Math.floor(nx), Math.floor(nz)) + 1; } catch (_) {}
        P.x = nx; P.z = nz; P.y = Math.min(Math.max(gy, b.y - 0.2), snowY - 1.05); P.vy = 0;
        P.yaw = Math.atan2(nx - b.x, nz - b.z); P.pitch = -Math.atan2(1.0 + (P.y - b.y), d) * 0.8;
        return {x: +b.x.toFixed(1), y: +b.y.toFixed(1), z: +b.z.toFixed(1), r: +b.r.toFixed(1), k: +(b.k || 0).toFixed(2), d: +d.toFixed(1), py: +P.y.toFixed(2), n: L.length};
      });
      log('PUDCLOSE', JSON.stringify(pc)); result.pudclose = pc;
      await page.waitForTimeout(2600); await shot('F-puddle-close');
    }
    if (process.env.SBFORCE) {
      // GLX-RAIN1502f: force a Storm Bogle (nm22) into view and look at it, to prove the storm-cloud recolour holds (dumps puff colours before drawing)
      const sb = await page.evaluate(() => {
        const yaw = P.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
        const out = {};
        try { const x = P.x + fx * 14, z = P.z + fz * 14; const m = (window.__c123 && __c123.spawnKind) ? __c123.spawnKind('nm22', x, P.y + 7, z, {home: 'rain'}) : spawn('nm22', x, P.y + 7, z, 'rain'); out.spawned = !!m; if (m && m.g) m.g.position.set(x, P.y + 7, z); } catch (e) { out.err = String(e).slice(0, 120); }
        try { P.pitch = 0.2; } catch (_) {}
        return out;
      });
      log('SBFORCE', JSON.stringify(sb));
      await page.waitForTimeout(3500);
      const dump = await page.evaluate(() => { const o = []; for (const m of mobs) { if (!m || m.kind !== 'nm22' || !m.g) continue; m.g.traverse(x => { if (x.isMesh && x.material && !Array.isArray(x.material) && x.material.emissive && !x.material.transparent && !x.material.isMeshBasicMaterial) o.push([x.material.emissive.getHexString(), x.material.color.getHexString(), !!(x.material.userData && x.material.userData.sb1502), !!x.onBeforeRender.toString().match(/sbApply|prevOBR/)]); }); } return {n: o.length, sample: o.slice(0, 8), sb: window.__rain1500 && __rain1500.skyBlob1502, fog: scene.fog && scene.fog.color.getHexString()}; });
      log('SBDUMP', JSON.stringify(dump)); result.sbdump = dump;
      await hud(); await page.screenshot({path: SHOT_DIR + '/' + TAG + '-bogle.png'});
    }
    if (process.env.SPHPROBE) {
      // GLX-RAIN1502 diag: the 1.2.268 navy blob was a near textured MeshLambert SphereGeometry in a Group; list any such meshes near the player
      const sp = await page.evaluate(() => { const out = []; const wp = new THREE.Vector3(); scene.traverse(o => { if (!o.isMesh || !o.geometry || o.geometry.type !== 'SphereGeometry') return; const m = o.material; if (!m || m.type !== 'MeshLambertMaterial') return; o.getWorldPosition(wp); const d = Math.hypot(wp.x - P.x, wp.y - P.y, wp.z - P.z); if (d > 40) return; let p = o, path = []; while (p && p !== scene) { path.push((p.name || p.type) + (p.userData && Object.keys(p.userData).length ? '{' + Object.keys(p.userData).slice(0, 4).join(',') + '}' : '')); p = p.parent; } out.push({d: Math.round(d), y: Math.round(wp.y), vis: o.visible, path: path.slice(0, 6).join('<'), col: m.color && m.color.getHexString(), r: o.geometry.parameters && o.geometry.parameters.radius}); }); return out.slice(0, 20); });
      log('SPHPROBE', JSON.stringify(sp)); result.sphprobe = sp;
    }
    if (process.env.WETDIAG) {
      // GLX-RAIN1502 diag: which mesh has a null attribute (render loop error 'isInterleavedBufferAttribute' when looking down)
      await page.evaluate(() => { P.pitch = -0.42; });
      await page.waitForTimeout(1500);
      const wd = await page.evaluate(() => { const out = []; const chk = (o, sc) => { const g = o.geometry; if (!g || !g.attributes) return; const bad = []; for (const k in g.attributes) if (!g.attributes[k]) bad.push(k); if (g.morphAttributes) for (const k in g.morphAttributes) { const a = g.morphAttributes[k]; if (Array.isArray(a)) a.forEach((x, i) => { if (!x) bad.push('morph.' + k + i); }); } if (g.index === undefined) bad.push('index-undef'); if (bad.length) { let p = o, path = []; while (p) { path.push(p.name || p.type); p = p.parent; } out.push({sc, path: path.slice(0, 6).join('<'), bad, vis: o.visible}); } }; scene.traverse(o => chk(o, 'main')); try { const ov = window.__rain1500 && __rain1500.ovScene; if (ov) ov.traverse(o => chk(o, 'ov')); } catch (_) {} return out.slice(0, 30); });
      log('WETDIAG', JSON.stringify(wd));
      log('RDIAG', JSON.stringify(await page.evaluate(() => window.__rdiag || null)).slice(0, 3000));
      result.wetdiag = wd;
    }
    if (process.env.BLOB) {
      // GLX-RAIN1502 diag: find the dark-navy sky blob: count navy pixels, raycast through its centroid, hide each hit/candidate in turn
      const navy = async () => { const b = await page.screenshot(); return page.evaluate(async (d) => { const im = new Image(); im.src = 'data:image/png;base64,' + d; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const a = x.getImageData(0, 0, c.width, c.height).data; let n = 0, sx = 0, sy = 0; for (let y = 0; y < c.height * 0.6; y++) for (let q = 0; q < c.width; q++) { const i = (y * c.width + q) * 4, r = a[i], g = a[i + 1], bb = a[i + 2]; if (bb - r >= 18 && bb - g >= 10 && r < 40 && bb < 110) { n++; sx += q; sy += y; } } return {n, cx: n ? Math.round(sx / n) : -1, cy: n ? Math.round(sy / n) : -1, w: c.width, h: c.height}; }, b.toString('base64')); };
      let found = null;
      for (let k = 0; k < 24 && !found; k++) for (const pt of [0.06, 0.35, 0.7]) {
        await page.evaluate(([y, p]) => { P.yaw = y; P.pitch = p; }, [k * 0.2618, pt]);
        await page.waitForTimeout(700); const c = await navy();
        if (c.n > 150) { found = {yaw: k * 0.2618, pitch: pt, c}; break; }
      }
      log('BLOBSCAN', JSON.stringify(found));
      log('SB1502', JSON.stringify(await page.evaluate(() => window.__rain1500 && __rain1500.skyBlob1502)));
      log('BLOBSKY', JSON.stringify(await page.evaluate(() => { const o = {}; try { o.daylight = daylight; o.c249 = window.__c249 && {vis: __c249.vis, op: __c249.op, err: __c249.err}; o.nsky = window.__nsky && __nsky.k; o.w = weather.type; o.dayClock = dayClock / CYCLE; } catch (e) { o.err = String(e); } const vis = []; scene.children.forEach(c => { if (c.visible && c.name && !/^ch|chunk/i.test(c.name)) vis.push(c.name); }); o.vis = vis.slice(0, 120); return o; })));
      result.blob = {found};
      if (!found) { await page.evaluate(() => { P.yaw = 2.2; P.pitch = 0.3; }); await page.waitForTimeout(2200); await shot('sky-check'); }
      if (found) {
        await hud(); await page.screenshot({path: SHOT_DIR + '/' + TAG + '-blob-found.png'});
        const hits = await page.evaluate(([cx, cy, w, h]) => {
          camera.updateMatrixWorld(); const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(cx / w * 2 - 1, -(cy / h) * 2 + 1), camera); rc.far = 1e6;
          const all = []; scene.traverse(o => { if ((o.isMesh || o.isPoints || o.isSprite) && o.visible) all.push(o); });
          try { const ov = window.__rain1500 && __rain1500.ovScene; if (ov) ov.traverse(o => { if ((o.isMesh || o.isSprite) && o.visible) all.push(o); }); } catch (_) {}
          let hs = []; try { hs = rc.intersectObjects(all, false); } catch (e) { return {err: String(e)}; }
          window.__blobHits = hs.map(hh => hh.object);
          const big = []; for (const o of all) { try { const g = o.geometry; if (!g) continue; if (!g.boundingSphere) g.computeBoundingSphere(); const s = new THREE.Vector3(); o.getWorldScale(s); const rr = g.boundingSphere.radius * Math.max(s.x, s.y, s.z); const wp = new THREE.Vector3(); o.getWorldPosition(wp); if (rr > 30 || wp.y > 100 || o.frustumCulled === false) big.push(o); } catch (_) {} }
          window.__blobBig = big;
          const d = o => { const m = Array.isArray(o.material) ? o.material[0] : o.material; const wp = new THREE.Vector3(); o.getWorldPosition(wp); let pp = o, path = []; while (pp && pp !== scene) { path.push((pp.name || pp.type) + (pp.userData && Object.keys(pp.userData).length ? '{' + Object.keys(pp.userData).slice(0, 5).join(',') + '}' : '')); pp = pp.parent; } const ws = new THREE.Vector3(); o.getWorldScale(ws); return {path: path.slice(0, 8).join('<'), gp: o.geometry && o.geometry.parameters ? JSON.stringify(o.geometry.parameters).slice(0, 90) : null, ws: ws.toArray().map(v => +v.toFixed(2)), mapsrc: (() => { try { const m0 = Array.isArray(o.material) ? o.material[0] : o.material; const im = m0 && m0.map && m0.map.image; return im ? String(im.src || im.currentSrc || (im.width + 'x' + im.height)).slice(0, 90) : null; } catch (_) { return null; } })(), n: o.name || o.type, t: o.type, g: o.geometry && o.geometry.type, ro: o.renderOrder, wp: wp.toArray().map(v => Math.round(v)), par: o.parent && (o.parent.name || o.parent.type), mt: m && m.type, col: m && m.color ? '#' + m.color.getHexString() : null, em: m && m.emissive ? '#' + m.emissive.getHexString() : null, sb: m && m.userData && m.userData.sb1502 ? 1 : 0, tr: m && m.transparent, op: m && m.opacity, dt: m && m.depthTest, dw: m && m.depthWrite, fog: m && m.fog, side: m && m.side, map: !!(m && m.map), sh: !!(m && m.fragmentShader)}; };
          return {hits: hs.slice(0, 20).map(hh => Object.assign(d(hh.object), {dist: Math.round(hh.distance)})), big: big.map(d)};
        }, [found.c.cx, found.c.cy, found.c.w, found.c.h]);
        log('BLOBHITS', JSON.stringify(hits).slice(0, 6000)); result.blob.hits = hits;
        const n0 = found.c.n; const tests = [];
        const nBig = (hits.big || []).length, nHit = (hits.hits || []).length;
        for (const [arr, cnt] of (process.env.BLOBNOHIDE ? [] : [['__blobHits', Math.min(nHit, 20)], ['__blobBig', Math.min(nBig, 40)]])) for (let i = 0; i < cnt; i++) {
          const nm = await page.evaluate(([a, i]) => { const o = window[a][i]; window.__blobPrevVis = o.visible; o.visible = false; return (o.name || o.type) + ':' + (o.geometry && o.geometry.type); }, [arr, i]);
          await page.waitForTimeout(400); const c = await navy();
          await page.evaluate(([a, i]) => { window[a][i].visible = window.__blobPrevVis; }, [arr, i]);
          tests.push({arr, i, nm, n: c.n}); log('BLOBHIDE', arr, i, nm, c.n, 'of', n0);
        }
        result.blob.tests = tests;
      }
    }
    if (process.env.DRAWS) {
      // GLX-RAIN1501d diag: how often each rain mesh is actually drawn (onBeforeRender fires only for real draws) over 3 s
      const dc = await page.evaluate(async () => {
        const out = {}, objs = [];
        const add = (o, n) => { if (!o || o.__dcHook) return; o.__dcHook = 1; const prev = o.onBeforeRender; out[n] = {n: 0, vis: o.visible, inScene: false, cnt: null}; o.onBeforeRender = function () { out[n].n++; return prev.apply(this, arguments); }; objs.push([o, n]); };
        try { const r0 = window.__rain1440; if (r0 && r0.meshes) for (const k in r0.meshes) add(r0.meshes[k], '1440.' + k); } catch (_) {}
        try { const r8 = window.__rain1480; if (r8 && r8.meshes) for (const k in r8.meshes) add(r8.meshes[k], '1480.' + k); } catch (_) {}
        try { const r5 = window.__rain1490; if (r5 && r5.meshes) for (const k in r5.meshes) add(r5.meshes[k], '1490.' + k); } catch (_) {}
        scene.traverse(o => { if (/^rain1(4|5)\d\d|^skrain/.test(o.name || '')) add(o, o.name); });
        try { const ov = window.__rain1500 && __rain1500.ovScene; if (ov) ov.traverse(o => { if (o !== ov) add(o, 'ov:' + (o.name || o.type)); }); } catch (_) {}
        const i0 = {calls: renderer.info.render.calls, frame: renderer.info.render.frame};
        await new Promise(r => setTimeout(r, 3000));
        for (const [o, n] of objs) { let inS = false; let q = o; while (q) { if (q === scene) inS = true; q = q.parent; } out[n].inScene = inS; out[n].vis = o.visible; try { out[n].cnt = o.geometry && (o.geometry.instanceCount != null ? o.geometry.instanceCount : o.count); } catch (_) {} }
        return {out, info: {calls: renderer.info.render.calls, frame: renderer.info.render.frame, i0}, drops: window.__rain1440 && __rain1440.drops, scale: window.__rain1440 && __rain1440.scale};
      });
      log('DRAWCOUNT', JSON.stringify(dc)); result.draws = dc;
    }
    if (process.env.SKIPREST) { result.pageErrs = pageErrs; result.newPage = pageErrs.filter(s => !KNOWN.test(s)); writeFileSync(OUT_JSON, JSON.stringify(result, null, 2)); log('DONE skiprest errs', JSON.stringify(pageErrs.slice(0, 5))); try { await browser.close(); } catch (_) {} process.exit(result.newPage.length ? 8 : 0); }
    if (process.env.DIAG) {
      const list = await page.evaluate(() => { const out = []; scene.traverse(o => { const m = o.material; if (!o.isMesh && !o.isPoints && !o.isLine) return; if (!m || Array.isArray(m)) return; if (!m.transparent) return; if (!o.visible) return; if (o.renderOrder === 0 && m.depthWrite) return; const g = o.geometry; out.push({n: (o.name || '(' + o.type + ')') + ':' + (g && g.type) + ':' + (g && g.parameters ? JSON.stringify(g.parameters).slice(0, 80) : ''), ro: o.renderOrder, u: o.uuid, dw: m.depthWrite, op: m.opacity, side: m.side}); }); return out; });
      log('DIAGLIST', JSON.stringify(list));
      let k = 0;
      for (const o of list.slice(0, 24)) {
        await page.evaluate(u => { scene.traverse(x => { if (x.uuid === u) x.material.visible = false; }); }, o.u);
        await page.waitForTimeout(350);
        await hud(); await page.screenshot({path: `${SHOT_DIR}/${TAG}-diag${k}.png`});
        log('DIAGSHOT', k, o.n, o.ro, o.op);
        await page.evaluate(u => { scene.traverse(x => { if (x.uuid === u) x.material.visible = true; }); }, o.u);
        k++;
      }
    }
    const doToggle = async (tag) => {
      // GLX-RAIN1501b diag: hide each candidate mesh in turn at the wide view
      const groups = JSON.parse(process.env.TOGGLE);
      for (const [nm, names] of groups) {
        await page.evaluate(ns => { window.__tg = window.__tg || []; scene.traverse(o => { let hit = ns.includes(o.name); try { const r0 = window.__rain1440; if (ns.includes('pud1440') && r0 && r0.meshes && r0.meshes.puddles === o) hit = true; try { const r0b = window.__rain1440; if (ns.includes('mist1440') && r0b && r0b.meshes && r0b.meshes.mist === o) hit = true; } catch (_) {} const r5 = window.__rain1490; if (ns.includes('extra1490') && r5 && r5.meshes && r5.meshes.extra === o) hit = true; } catch (_) {} if (hit && o.material) { window.__tg.push(o.material); o.material.visible = false; } }); }, names);
        await page.waitForTimeout(500); await hud(); await page.screenshot({path: `${SHOT_DIR}/${TAG}-tg${tag}-${nm}.png`}); log('TOGGLE' + tag, nm, names.join(','));
        await page.evaluate(() => { (window.__tg || []).forEach(m => { m.visible = true; }); window.__tg = []; });
      }
      const lst = await page.evaluate(() => { const out = []; scene.traverse(o => { if (!(o.isMesh || o.isPoints)) return; const m = o.material; if (!m || Array.isArray(m) || !o.visible) return; if (!m.transparent) return; out.push([o.name || o.type, o.renderOrder, m.depthTest ? 1 : 0, m.opacity]); }); return out; });
      log('TGLIST', JSON.stringify(lst));
    }
    if (process.env.TOGGLE) await doToggle('');
    await page.evaluate(() => { P.yaw = 2.2; P.pitch = 0.25; });
    await page.waitForTimeout(2500); await shot('clouds');
    const aim = await page.evaluate(() => {
      const L = (window.__rainPuddles && __rainPuddles.list) || [], snowY = (typeof SEA === 'number' ? SEA + 30 : 71);
      let b = null, bd = 1e9; for (const q of L) { const d = Math.hypot(q.x - P.x, q.z - P.z); if (q.y < snowY - 1 && d < bd) { bd = d; b = q; } }
      if (b) {
        const dx0 = P.x - b.x, dz0 = P.z - b.z, dl = Math.hypot(dx0, dz0) || 1, ux = dx0 / dl, uz = dz0 / dl, d = Math.max(4, b.r + 2.5);
        const nx = b.x + ux * d, nz = b.z + uz * d;
        let gy = b.y; try { gy = groundTop(Math.floor(nx), Math.floor(nz)) + 1; } catch (_) {}
        P.x = nx; P.z = nz; P.y = Math.min(Math.max(gy, b.y - 0.2), snowY - 1.05); P.vy = 0;
        P.yaw = Math.atan2(nx - b.x, nz - b.z); P.pitch = -Math.atan2(1.7 + (P.y - b.y), d) * 0.9;
      } else P.pitch = -0.75;
      return b ? {x: b.x, y: b.y, z: b.z, r: b.r} : null;
    });
    log('aim', JSON.stringify(aim)); result.aim = aim;
    if (process.env.PD && aim) {
      const pd = await page.evaluate(a => {
        const out = {aim: a, P: {x: P.x, y: P.y, z: P.z}, objs: []};
        try { out.gTop = groundTop(Math.floor(a.x), Math.floor(a.z)); } catch (e) { out.gTop = String(e).slice(0, 60); }
        scene.traverse(o => {
          const n = o.name || '';
          if (!/pud|pool|rain1490|rain1480|rain1500/i.test(n)) return;
          const g = o.geometry; let cnt = null, aa = null, bb = null;
          try { cnt = g.instanceCount; const A = g.attributes.aA, B = g.attributes.aB; if (A) aa = Array.from(A.array.slice(0, 16)).map(v => +v.toFixed(2)); if (B) bb = Array.from(B.array.slice(0, 8)).map(v => +v.toFixed(2)); } catch (_) {}
          const m = o.material;
          out.objs.push({n, vis: o.visible, ro: o.renderOrder, cnt, aa, bb, op: m && m.opacity, dt: m && m.depthTest, dw: m && m.depthWrite, tr: m && m.transparent});
        });
        return out;
      }, aim);
      log('PD', JSON.stringify(pd).slice(0, 2500));
    if (process.env.POOLDBG && aim) {
      const r = await page.evaluate(() => {
        let o = null; scene.traverse(x => { if (x.name === 'rain1500-pools') o = x; });
        if (!o) return 'none';
        const m = o.material; window.__dbgOld = {c: m.color && m.color.clone()};
        m.fragmentShader = 'void main(){ gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0); }'; m.depthTest = false; m.needsUpdate = true; o.renderOrder = 999;
        const gg = o.geometry; const pr = new THREE.Vector3(); o.getWorldPosition(pr);
        let cam = null; try { cam = camera.position.toArray().map(v => +v.toFixed(2)); } catch (_) {}
        return JSON.stringify({idx: gg.index ? gg.index.count : null, pos: gg.attributes.position.count, ic: gg.instanceCount, aA: Array.from(gg.attributes.aA.array.slice(0, 8)).map(v => +v.toFixed(2)), wp: pr.toArray(), cam, parent: o.parent && (o.parent.name || o.parent.type), vis: o.visible, fr: gg.attributes.position.array.slice(0, 12).join(','), layers: o.layers.mask});
      });
      log('POOLDBG', r);
      await page.waitForTimeout(600); await hud(); await page.screenshot({path: `${SHOT_DIR}/${TAG}-pooldbg.png`});
    }
    if (process.env.POOLPROBE && aim) {
      const pr = await page.evaluate(() => {
        const out = {};
        try {
          camera.updateMatrixWorld();
          const W2 = renderer.domElement.width, H2 = renderer.domElement.height;
          const proj = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(camera); return [Math.round((v.x * 0.5 + 0.5) * W2), Math.round((1 - (v.y * 0.5 + 0.5)) * H2), +v.z.toFixed(3)]; };
          out.canvas = [W2, H2];
          out.cam = camera.position.toArray().map(v => +v.toFixed(2)); out.yaw = +P.yaw.toFixed(2); out.pitch = +P.pitch.toFixed(2);
          const L = (window.__rainPuddles && __rainPuddles.list) || [];
          out.list = L.slice(0, 8).map(p => ({x: +p.x.toFixed(1), y: +p.y.toFixed(2), z: +p.z.toFixed(1), r: +p.r.toFixed(1), k: +p.k.toFixed(2), scr: proj(p.x, p.y, p.z), gt: (() => { try { return groundTop(Math.floor(p.x), Math.floor(p.z)); } catch (_) { return null; } })()}));
          for (const nm of ['rain1500-pools', 'rain1501-poolb']) {
            let o = null; scene.traverse(x => { if (x.name === nm) o = x; });
            if (!o) { out[nm] = 'none'; continue; }
            const g = o.geometry, d = {vis: o.visible, ro: o.renderOrder, ic: g.instanceCount, maxIc: g._maxInstanceCount, dr: g.drawRange && g.drawRange.count, dt: o.material.depthTest};
            if (nm === 'rain1501-poolb') { const a = g.attributes.position.array; d.p0 = Array.from(a.slice(0, 9)).map(v => +v.toFixed(2)); d.scr = proj(a[0], a[1], a[2]); }
            out[nm] = d;
          }
          const r0 = window.__rain1440; if (r0 && r0.meshes && r0.meshes.puddles) { const pm = r0.meshes.puddles; out.pud1440 = {vis: pm.visible, ro: pm.renderOrder, ic: pm.geometry.instanceCount}; }
        } catch (e) { out.err = String(e); }
        return out;
      });
      log('POOLPROBE', JSON.stringify(pr));
    }
    if (process.env.DROPD && !aim) {}
    if (process.env.DROPD) {
      const dd = await page.evaluate(() => {
        const out = {objs: []};
        scene.traverse(o => {
          if (!(o.isMesh || o.isPoints || o.isLine)) return;
          const m = o.material; if (!m || Array.isArray(m)) return;
          if (!m.transparent) return;
          if (o.renderOrder < 4) return;
          const g = o.geometry;
          out.objs.push({n: o.name || o.type, vis: o.visible, mv: m.visible, ro: o.renderOrder, ic: g && g.instanceCount, pv: g && g.attributes.position ? g.attributes.position.count : null, op: m.opacity});
        });
        try { const r0 = window.__rain1440; out.r0 = r0 && {drops: r0.drops, on: r0.on}; } catch (_) {}
        return out;
      });
      log('DROPD', JSON.stringify(dd).slice(0, 3000));
    }
    if (process.env.HIDEPOOL && aim) {
      for (const nm of ['pools', 'nopools']) {
        await page.evaluate(h => { scene.traverse(o => { if (o.name === 'rain1500-pools') o.visible = !h; }); }, nm === 'nopools');
        await page.waitForTimeout(700); await hud(); await page.screenshot({path: `${SHOT_DIR}/${TAG}-${nm}.png`});
      }
      await page.evaluate(() => { scene.traverse(o => { if (o.name === 'rain1500-pools') o.visible = true; }); });
    }
    }
    await page.waitForTimeout(2500); await shot('puddle');
    if (process.env.PUD2 && aim) {
      for (const [nm, dm, ex] of [['puddle2', 0.6, 0], ['puddle3', 2.5, 0]]) {
        const pj = await page.evaluate(([a, dm]) => {
          const snowY = (typeof SEA === 'number' ? SEA + 30 : 71);
          const dx0 = P.x - a.x, dz0 = P.z - a.z, dl = Math.hypot(dx0, dz0) || 1, d = Math.max(3, a.r * dm + 2.2);
          const nx = a.x + dx0 / dl * d, nz = a.z + dz0 / dl * d;
          let gy = a.y; try { gy = groundTop(Math.floor(nx), Math.floor(nz)) + 1; } catch (_) {}
          P.x = nx; P.z = nz; P.y = Math.min(Math.max(gy, a.y + 0.8), snowY - 1.05); P.vy = 0;
          P.yaw = Math.atan2(nx - a.x, nz - a.z); P.pitch = -Math.atan2(1.6 + (P.y - a.y), d);
          return {d, py: P.y};
        }, [aim, dm]);
        log('PUD2', nm, JSON.stringify(pj));
        await page.waitForTimeout(1800); await shot(nm);
        if (process.env.TOGGLE && nm === 'puddle2') await doToggle('-p2');
      }
    }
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
