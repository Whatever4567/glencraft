// Shared helpers for GLX-SKMOBS tests (Skulpter mob sculpt). Phone mode, Android UA.
import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {chromium} = pkg;
export const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
export const KNOWN = /Unexpected token '<'|Failed to load resource|404|net::ERR|bg\/.*\.webp/i;
export async function launch() {
  return chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio']});
}
export async function open(browser, url, vp) {
  vp = vp || {width: 844, height: 390};
  const ctx = await browser.newContext({viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'});
  const page = await ctx.newPage(); page.setDefaultTimeout(300000);
  const errs = [];
  page.on('pageerror', e => { const s = String(e && e.stack || e).slice(0, 300); errs.push(s); log('PAGEERROR', s); });
  page.on('console', m => { const t = m.text(); if (m.type() === 'error') errs.push('console: ' + t.slice(0, 300)); if (/skmobs/i.test(t)) log('CONS', t.slice(0, 300)); });
  await page.goto(url, {waitUntil: 'domcontentloaded', timeout: 240000});
  await page.waitForFunction(() => typeof screen !== 'undefined' && (screen === 'title' || screen === 'boot' || screen === 'worlds'), null, {timeout: 240000});
  return {ctx, page, errs};
}
export async function boot(page, seed = 7, mode = 'survival') {
  const gen = await page.evaluate(async ([seed, mode]) => {
    current = {id: 'skmobs-' + seed + '-' + Date.now(), name: 'SkMobs', mode, created: Date.now(), l94: true, g12: true, g15: true, g21: true, g24: true, g25: true, g35: true, g36: true, g42: true, g89: true, newCastles: true};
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
  }, [seed, mode]);
  log('gen', JSON.stringify(gen)); if (!gen || gen.err) throw new Error('gen ' + JSON.stringify(gen));
  await page.evaluate(async () => { const t0 = performance.now(); while (performance.now() - t0 < 30000) { if (window.__v1308 && __v1308.surfMs != null && __v1308.surfMs >= 0) break; await new Promise(r => setTimeout(r, 200)); } });
  return page.evaluate(() => {
    try { showScreen('none'); } catch (_) {}
    started = true; paused = false; dead = false; menuOpen = false;
    try { document.body.classList.remove('inmenu'); } catch (_) {}
    try { resize(); } catch (_) {}
    try { flying = false; if (MODE) { MODE.fly = false; MODE.noDamage = true; } camMode = 0; if (held) held.visible = false; } catch (_) {}
    try { dayClock = CYCLE * 0.3; } catch (_) {}
    try { if (typeof setWeather === 'function') setWeather('clear'); } catch (_) {}
    const snow = SEA + 30;
    const top = (x, z) => { for (let y = H - 2; y > 0; y--) { const b = getB(x, y, z); if (b && !(LEAFY[b]) && PLANT[b] !== 1) return [y, b]; } return [0, 0]; };
    const sp = (window.__v1308 && __v1308.spawn) || [W >> 1, 60, D >> 1];
    let best = null;
    for (let r = 0; r <= 90 && !best; r++) for (let dx = -r; dx <= r && !best; dx++) for (let dz = -r; dz <= r; dz++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
      const x = (sp[0] + dx) | 0, z = (sp[2] + dz) | 0, [y, b] = top(x, z);
      if (b === T.WATER || y + 1 >= snow - 1 || y < SEA + 2) continue;
      let flat = 0; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const t = top(x + i, z + j); if (t[0] === y && t[1] !== T.WATER) flat++; }
      if (flat >= 70) { best = [x, y + 1, z]; break; }
    }
    if (!best) { const [y] = top(sp[0] | 0, sp[2] | 0); best = [sp[0] | 0, y + 1, sp[2] | 0]; }
    // clear plants / tall grass in a 9x9 pad so the mobs are not hidden
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (let y = best[1]; y < best[1] + 3; y++) { const b = getB(best[0] + i, y, best[2] + j); if (b && (PLANT[b] || LEAFY[b])) setB(best[0] + i, y, best[2] + j, 0); }
    P.x = best[0] + 0.5; P.z = best[2] + 0.5; P.y = best[1] + 0.02; P.vy = 0; P.yaw = 0.7; P.pitch = -0.25;
    window.__pad = best;
    return {best};
  });
}
export const hud = page => page.evaluate(() => { try { paused = false; menuOpen = false; if (held) held.visible = false; } catch (_) {} ['hotbar','statBar','xpBar','hearts','hungerPips','acts','crosshair','loadTip','scr-loading','scr-title','touchUI','joy','tbtns'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = 'none'; }); });
// spawn one of each kind, pinned in a row in front of the camera, side-on
export const stage = (page, kinds) => page.evaluate(async kinds => {
  for (const a of mobs.slice()) { if (a && a.g && a.kind !== 'player') try { removeMob(a); } catch (_) {} }
  window.__stage = [];
  for (const k of kinds) { window.__eggSpot = [P.x + 3, P.y, P.z + 3, Math.floor(P.x + 3), Math.floor(P.z + 3)]; let m = null; try { m = spawnMob(k); } finally { window.__eggSpot = null; } if (m) { m.__keep = 1; m.named = 'stage'; window.__stage.push(m); } }
  const t0 = performance.now(); while (performance.now() - t0 < 60000) { if (window.__stage.every(a => a.__hd || a.__hdTry === 2)) break; await new Promise(r => setTimeout(r, 250)); }
  return window.__stage.map(a => ({k: a.kind, hd: !!a.__hd, f: window.__c135.cat[a.kind] && window.__c135.cat[a.kind].f}));
}, kinds);
// place a staged mob at distance d in front of the camera; yawOff rotates the mob (0 = side-on)
export const pin = (page, idx, d, yawOff, side) => page.evaluate(([idx, d, yawOff, side]) => {
  if (window.__pinI) clearInterval(window.__pinI);
  const a = window.__stage[idx]; if (!a) return null;
  for (const o of window.__stage) if (o !== a) o.g.position.y = -500;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  const x = P.x + fx * d + rx * (side || 0), z = P.z + fz * d + rz * (side || 0);
  const st = skyTop(Math.floor(x), Math.floor(z)); const y = st + 1;
  const f = () => { for (const o of window.__stage) if (o !== a) { o.g.position.y = -500; } a.g.position.set(x, y, z); a.g.rotation.y = P.yaw + Math.PI / 2 + (yawOff || 0); a.ang = a.g.rotation.y; a.moving = false; a.vy = 0; a.timer = 9; a.flee = 0; a.kbx = a.kbz = 0; };
  f(); window.__pinI = setInterval(f, 10); return {x, y, z};
}, [idx, d, yawOff, side]);
// clean close-up: our own camera around the mob, rendered straight into the canvas and read back at once.
// returns {url, stats} where stats = mean colour / dark share of the pixels that change when the mob is hidden.
export const close = (page, idx, yawDeg, dist, lift, w, h) => page.evaluate(([idx, yawDeg, dist, lift, w, h]) => {
  { const d = renderer.getDrawingBufferSize(new THREE.Vector2()); w = d.x; h = d.y; }   // render at the canvas' own size: some game render paths assume it (fixes the shifted 'sky band' frames)
  const a = window.__stage[idx]; a.g.updateMatrixWorld(true);
  const bb = new THREE.Box3(); a.__hd.hd.traverse(o => { if (o.isMesh && o.visible) { const s = window.__c135.sbox ? null : null; } });
  const b = window.__c135.sbox(a.__hd.m); const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
  const R = Math.max(sz.x, sz.y, sz.z) * (dist || 1.6), an = (a.g.rotation.y || 0) + yawDeg * Math.PI / 180;
  const cam = new THREE.PerspectiveCamera(40, w / h, 0.05, 400);
  cam.position.set(c.x + Math.sin(an) * R, c.y + sz.y * (lift == null ? 0.35 : lift) + 0.1, c.z + Math.cos(an) * R); cam.lookAt(c);
  cam.layers.mask = camera.layers.mask;
  const cv = renderer.domElement, ow = cv.width, oh = cv.height, sv = renderer.getSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(w, h, {depthBuffer: true}); rt.texture.encoding = renderer.outputEncoding;
  rt.viewport.set(0, 0, w, h); rt.scissor.set(0, 0, w, h); rt.scissorTest = false;
  const read = () => { renderer.setRenderTarget(rt); renderer.setViewport(0, 0, w, h); renderer.setScissorTest(false); renderer.setClearColor(0x9ec8ef, 1); renderer.clear(true, true, true); renderer.render(scene, cam); const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); return px; };
  const p1 = read(); const vis = a.__hd.hd.visible; a.__hd.hd.visible = false; const p0 = read(); a.__hd.hd.visible = vis; rt.dispose();
  let n = 0, r = 0, g = 0, bl = 0, dark = 0;
  for (let i = 0; i < w * h; i++) { const j = i * 4; if (Math.abs(p1[j] - p0[j]) + Math.abs(p1[j + 1] - p0[j + 1]) + Math.abs(p1[j + 2] - p0[j + 2]) > 24) { n++; r += p1[j]; g += p1[j + 1]; bl += p1[j + 2]; if (p1[j] + p1[j + 1] + p1[j + 2] < 60) dark++; } }
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d'), id = x.createImageData(w, h);
  for (let yy = 0; yy < h; yy++) id.data.set(p1.subarray((h - 1 - yy) * w * 4, (h - yy) * w * 4), yy * w * 4);
  x.putImageData(id, 0, 0);
  return {url: c2.toDataURL('image/jpeg', 0.88), stats: {px: n, mean: n ? [r / n | 0, g / n | 0, bl / n | 0] : null, dark: n ? +(dark / n).toFixed(3) : null}};
}, [idx, yawDeg, dist, lift, w || 640, h || 480]);
export const saveUrl = async (url, path) => { const {writeFileSync} = await import('node:fs'); writeFileSync(path, Buffer.from(url.split(',')[1], 'base64')); };
