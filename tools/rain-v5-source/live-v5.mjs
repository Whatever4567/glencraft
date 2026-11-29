// Live Pages check for Glencraft v1.2.x / GLX-RAIN1490.
// Phone 844x390, Android UA, new world, ?rain=heavy. Stand below the snow line,
// wait ~30s for wetness, confirm drops + far cylinder + wet/puddles, no loop/fog errors.
import {writeFileSync, mkdirSync} from 'node:fs';
import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {chromium} = pkg;

const SHOT_DIR = '/workspace/glencraft-main-out/shots';
const WIDE = process.env.WIDE || `${SHOT_DIR}/v5-live-wide.png`;
const CLOSE = process.env.CLOSE || `${SHOT_DIR}/v5-live-close.png`;
const URL = process.env.URL || `https://whatever4567.github.io/glencraft/?rain=heavy&nosw=1&t=${Date.now()}`;
const SEED = Number(process.env.SEED || 7);
const WANT_VER = process.env.WANT_VER || '1.2.182';
const verParts = v => String(v || '').split('.').map(n => +n || 0);
const verGte = (a, b) => { const A = verParts(a), B = verParts(b); for (let i = 0; i < 3; i++) { if ((A[i] || 0) > (B[i] || 0)) return true; if ((A[i] || 0) < (B[i] || 0)) return false; } return true; };

const pageErrs = [];
const consErrs = [];
const loopHits = [];
const log = (...a) => console.log(new Date().toISOString(), ...a);
const KNOWN = /Unexpected token '<'|Failed to load resource|404|net::ERR|bg\/.*\.webp/i;
const FOG_RE = /refreshFogUniforms|fog-uniform|fog uniform|Cannot read propert(?:y|ies) of undefined \(reading 'value'\)/i;

mkdirSync(SHOT_DIR, {recursive: true});
const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({
  viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36',
});
const page = await context.newPage();
page.setDefaultTimeout(180000);
page.on('pageerror', e => {
  const s = String(e && e.stack || e && e.message || e).slice(0, 400);
  pageErrs.push(s); log('PAGEERROR', s);
  if (FOG_RE.test(s) || /loop/i.test(s)) loopHits.push('page:' + s);
});
page.on('console', msg => {
  if (msg.type() !== 'error' && msg.type() !== 'warning') return;
  const s = (msg.text() || '').slice(0, 300);
  if (msg.type() === 'error') consErrs.push(s);
  log(msg.type() === 'error' ? 'CONSERR' : 'CONSWARN', s);
  if (FOG_RE.test(s) || /loop error/i.test(s)) loopHits.push('cons:' + s);
});

const diag = () => page.evaluate(() => {
  const rain = (window.__rain1440 && __rain1440.info) ? __rain1440.info() : null;
  const sculpt = (window.__rain1471 && __rain1471.info) ? __rain1471.info() : null;
  const v4 = (window.__rain1480 && __rain1480.info) ? __rain1480.info() : null;
  const v5 = (window.__rain1490 && __rain1490.info) ? __rain1490.info() : null;
  const pudApi = window.__rainPuddles || null;
  let sky = null, fog = null;
  try { if (typeof skyUniforms !== 'undefined' && skyUniforms && skyUniforms.top) sky = [+skyUniforms.top.value.r.toFixed(3), +skyUniforms.top.value.g.toFixed(3), +skyUniforms.top.value.b.toFixed(3)]; } catch (_) {}
  try { if (scene.fog) fog = [Math.round(scene.fog.near), Math.round(scene.fog.far), '#' + scene.fog.color.getHexString()]; } catch (_) {}
  const puddles = (window.__rain1440 && __rain1440.puddleAt) ? __rain1440.puddleAt() : [];
  let snowy = null, snowY = null, farMesh = null;
  try { snowy = !!(window.__snowWx && __snowWx()); } catch (_) {}
  try { snowY = window.__snowY || ((typeof SEA === 'number') ? SEA + 30 : 71); } catch (_) {}
  try {
    const m = (window.__rain1480 && __rain1480.meshes && __rain1480.meshes.far) || (window.__rain1471 && __rain1471.meshes && __rain1471.meshes.far);
    farMesh = m ? {present: true, visible: !!m.visible, type: m.geometry && m.geometry.type} : {present: false};
  } catch (e) { farMesh = {present: false, err: String(e)}; }
  return {
    ver: (typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : null),
    w: (typeof weather !== 'undefined' ? weather.type : null),
    dark: (typeof weather !== 'undefined' ? weather.dark : null),
    pos: (typeof P !== 'undefined') ? [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2)] : null,
    SEA: (typeof SEA !== 'undefined' ? SEA : null),
    snowy, snowY,
    below: (typeof P !== 'undefined' && snowY != null) ? P.y < snowY : null,
    rain, sculpt, v4, v5, sky, fog, pudApi: pudApi && {n:(pudApi.list||[]).length,rev:pudApi.rev,wet:pudApi.wet,level:pudApi.level}, puddles: puddles.slice(0, 8), pudN: puddles.length,
    farMesh,
    quality: (typeof QUALITY !== 'undefined' ? QUALITY : null),
    gfx: (typeof GFX !== 'undefined' ? GFX : null),
    started: (typeof started !== 'undefined' ? started : null),
    paused: (typeof paused !== 'undefined' ? paused : null),
    hookErrs: window.__liveHookErrs || [],
  };
});

try {
  await page.addInitScript(() => {
    window.__liveHookErrs = [];
    const push = (k, s) => { try { window.__liveHookErrs.push(k + ':' + String(s).slice(0, 240)); } catch (_) {} };
    window.addEventListener('error', ev => push('err', ev && (ev.error && ev.error.stack || ev.message || ev)));
    window.addEventListener('unhandledrejection', ev => push('rej', ev && ev.reason));
  });

  log('GOTO', URL);
  await page.goto(URL, {waitUntil: 'domcontentloaded', timeout: 120000});
  await page.waitForFunction(() => typeof screen !== 'undefined' && (screen === 'title' || screen === 'boot' || screen === 'worlds'), null, {timeout: 120000});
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
  if (!gen || gen.err) { writeFileSync(WIDE.replace(/-wide\.png$/, '.json'), JSON.stringify({gen, pageErrs, consErrs}, null, 2)); await browser.close(); process.exit(1); }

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

  // Force heavy rain, but let uRainWet ramp naturally (~20s).
  await page.evaluate(() => {
    const f = () => { try { if (weather.type !== 'heavy' || (window.__c164 && !__c164.on)) __c164.force('heavy'); weather.pending = null; } catch (e) { console.log('rainerr', e); } };
    f(); setInterval(f, 1000);
    try { if (P.y >= ((window.__snowY || (SEA + 30)) - 0.05)) P.y = (window.__snowY || (SEA + 30)) - 1.05; } catch (_) {}
  });

  const t0 = Date.now();
  let d = await diag();
  log('diag0', JSON.stringify(d));
  // Wait ~30s for wetness to build (design ramp is ~20s).
  while (Date.now() - t0 < 30000) {
    d = await diag();
    if (d.pos && d.snowY && d.pos[1] >= d.snowY - 0.05) {
      await page.evaluate(lim => { try { P.y = Math.min(P.y, lim); P.vy = 0; } catch (_) {} }, (d.snowY || 71) - 1.05);
    }
    await page.waitForTimeout(2000);
  }
  d = await diag();
  log('after30s', JSON.stringify(d));

  await page.evaluate(() => {
    try { paused = false; menuOpen = false; } catch (_) {}
    ['hotbar','statBar','xpBar','hearts','hungerPips','acts','loadTip','scr-loading','scr-title'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
    try { if (held) held.visible = false; } catch (_) {}
    P.yaw = 0.7; P.pitch = -0.2;
  });
  await page.waitForTimeout(1500);
  const wideInfo = await diag();
  await page.screenshot({path: WIDE});
  log('SHOT_WIDE', WIDE, JSON.stringify({ver: wideInfo.ver, rain: wideInfo.rain, sculpt: wideInfo.sculpt, y: wideInfo.pos && wideInfo.pos[1], far: wideInfo.farMesh, pudN: wideInfo.pudN}));

  const aim = await page.evaluate(() => {
    const L = (window.__rain1440 && __rain1440.puddleAt) ? __rain1440.puddleAt() : [];
    let b = null, bd = 1e9;
    for (const q of L) {
      const dist = Math.hypot(q[0] - P.x, q[2] - P.z);
      if (dist < bd) { bd = dist; b = q; }
    }
    const snowLine = (window.__snowY || (SEA + 30));
    if (b) {
      P.x = b[0] + 0.2; P.z = b[2] + 2.6; P.y = Math.min(b[1] + 0.08, snowLine - 1.05); P.vy = 0;
      P.yaw = 0; P.pitch = -0.78;
    } else {
      P.pitch = -0.85;
    }
    try { paused = false; menuOpen = false; } catch (_) {}
    try { __c164.force('heavy'); weather.pending = null; } catch (_) {}
    return {count: L.length, nearest: b, bd: b ? +bd.toFixed(2) : null, y: P.y};
  });
  log('aim', JSON.stringify(aim));
  await page.waitForTimeout(2000);
  // Physics can lift the player onto the snow line during the settle; clamp again before the close shot and final check.
  await page.evaluate(() => {
    try {
      const snowLine = (window.__snowY || (typeof SEA === 'number' ? SEA + 30 : 71));
      if (P.y >= snowLine - 0.2) { P.y = snowLine - 1.05; P.vy = 0; }
    } catch (_) {}
  });
  const closeInfo = await diag();
  await page.screenshot({path: CLOSE});
  log('SHOT_CLOSE', CLOSE);

  const hookErrs = closeInfo.hookErrs || [];
  for (const s of hookErrs) {
    if (FOG_RE.test(s) || /loop error/i.test(s)) loopHits.push('hook:' + s);
  }
  const newPage = pageErrs.filter(s => !KNOWN.test(s));
  const newCons = consErrs.filter(s => !KNOWN.test(s));
  const fogErrs = [...pageErrs, ...consErrs, ...hookErrs].filter(s => FOG_RE.test(s));

  const info = closeInfo;
  const drops = (info.rain && info.rain.drops) || (info.sculpt && info.sculpt.near) || 0;
  const rainOn = !!(info.rain && info.rain.on);
  const farPresent = !!(info.farMesh && info.farMesh.present) || !!(info.sculpt && info.sculpt.far);
  const farOn = !!(info.sculpt && info.sculpt.far === 1) || !!(info.farMesh && info.farMesh.visible);
  const wet = (info.sculpt && info.sculpt.wet) || 0;
  const pudN = info.pudN || (info.rain && info.rain.puddles) || 0;
  const y = info.pos && info.pos[1];
  const below = !!(info.below && y != null && y < (info.snowY || 71));
  // Accept WANT_VER or a later live build that still has GLX-RAIN1490 (v4 info present).
  const verOk = info.ver === WANT_VER || (verGte(info.ver, WANT_VER) && !!(info.v4 && info.v4.err === null));

  const result = {
    pass: false, verOk, ver: info.ver, rainOn, drops, farPresent, farOn, wet, pudN, below, y,
    snowy: info.snowy, snowY: info.snowY, quality: info.quality, gfx: info.gfx,
    tier: info.sculpt && info.sculpt.tier, sculptErr: info.sculpt && info.sculpt.err,
    rainErr: info.rain && info.rain.err, newPage, newCons, fogErrs, loopHits,
    hookErrs, pageErrs, consErrs: consErrs.slice(0, 40),
    gen, ready, enter, aim, wideInfo, closeInfo, url: URL, want: WANT_VER
  };

  let code = 0, why = [];
  if (!verOk) { code = 2; why.push('ver=' + info.ver); }
  if (!rainOn || !(drops > 0)) { code = code || 4; why.push('rain on=' + rainOn + ' drops=' + drops); }
  if (!farPresent && !(info.sculpt && info.sculpt.tier === 'low')) { code = code || 6; why.push('far cylinder missing (tier=' + (info.sculpt && info.sculpt.tier) + ')'); }
  if (info.sculpt && info.sculpt.tier === 'low' && !farPresent) why.push('NOTE far off by design on low tier');
  if (!(wet > 0) && pudN === 0) { code = code || 5; why.push('wet=' + wet + ' pudN=' + pudN); }
  if (fogErrs.length || loopHits.length) { code = code || 7; why.push('fog/loop ' + (fogErrs[0] || loopHits[0])); }
  if (newPage.length) { code = code || 8; why.push('pageerror ' + newPage[0]); }
  if (!below) { code = code || 9; why.push('not below snow line y=' + y + ' snowY=' + info.snowY); }
  result.pass = code === 0;
  result.why = why;
  result.code = code;

  writeFileSync(`${SHOT_DIR}/v3-live.json`, JSON.stringify(result, null, 2));
  log('INFO', JSON.stringify({pass: result.pass, code, why, ver: info.ver, rainOn, drops, farPresent, farOn, wet, pudN, y, below, snowy: info.snowy, tier: result.tier, quality: info.quality, gfx: info.gfx, fogErrs, loopHits, newPage, newCons}));
  log('PAGEERRS', JSON.stringify(pageErrs));
  log('CONSERRS', JSON.stringify(consErrs.slice(0, 40)));
  await browser.close();
  process.exit(code);
} catch (e) {
  log('FATAL', String(e && e.stack || e));
  try { await browser.close(); } catch (_) {}
  process.exit(1);
}
