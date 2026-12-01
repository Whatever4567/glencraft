// t221 browser: open GlenTheftAuto, open the GTA pause, screenshot settings,
// toggle a setting, resume, quit to menu.
// Run: flock /workspace/qa/headless.lock node tests/v221-gta-pause-browser.mjs
// env: PORT, PW, CHROME, SHOTDIR
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 15221);
const SHOT = process.env.SHOTDIR || '/workspace/qa/gta-pause';
const PW = process.env.PW || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
fs.mkdirSync(SHOT, {recursive: true});

const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gz': 'application/gzip', '.wasm': 'application/wasm'};
const server = http.createServer((q, r) => {
  try {
    let p = decodeURIComponent((q.url || '/').split('?')[0]);
    if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const d = fs.readFileSync(f);
    r.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    r.end(d);
  } catch (e) { r.writeHead(404); r.end(); }
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const {default: pw} = await import(PW);
const browser = await pw.chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/google-chrome',
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage']
});

let bad = 0, n = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, deviceScaleFactor: 1});
const page = await ctx.newPage();
page.setDefaultTimeout(240000);
const errs = [];
page.on('pageerror', e => errs.push('pageerror: ' + String(e.message || e).slice(0, 220)));
page.on('console', m => {
  const t = m.text();
  if ((m.type() === 'error' && !/Failed to load resource/.test(t)) || /shader error|WebGLProgram|ERROR: 0:/i.test(t))
    errs.push('console: ' + t.slice(0, 220));
});

await page.goto(`http://127.0.0.1:${PORT}/index.html?gta=1&nosw=1&t=${Date.now()}`, {waitUntil: 'domcontentloaded', timeout: 180000});
await page.waitForFunction(() => !!(window.__gta1524 && (window.THREE || typeof THREE !== 'undefined')), null, {timeout: 180000});
await page.evaluate(() => {
  try {
    const G = window.__gta1524;
    if (G && !G.ready && !G._loading && !G.active && typeof G.start === 'function') G.start();
  } catch (e) {}
});
await page.waitForFunction(() => !!(window.__gta1524 && window.__gta1524.ready && window.__gta1524.active), null, {timeout: 180000});
await page.waitForTimeout(800);

const ready = await page.evaluate(() => {
  const G = window.__gta1524;
  return { ready: !!G.ready, active: !!G.active, err: G.err || null, hasDrive: typeof G.drive === 'function', hasJp: typeof G.jetpackFly === 'function' };
});
ok(ready.ready && ready.active && !ready.err, 'city loaded (' + (ready.err || 'ok') + ')');
ok(ready.hasDrive && ready.hasJp, 'drive and jetpackFly still exported');

const opened = await page.evaluate(() => {
  if (typeof setPause === 'function') setPause(true);
  const ov = document.getElementById('gtaPause');
  const glen = document.getElementById('pause');
  const gs = glen ? getComputedStyle(glen) : null;
  return {
    on: !!(ov && ov.classList.contains('on')),
    testid: ov && ov.getAttribute('data-testid'),
    hasSettings: !!document.querySelector('[data-testid="gta-pause-settings"]'),
    hasResume: !!document.querySelector('[data-testid="gta-pause-resume"]'),
    hasMap: !!document.querySelector('[data-testid="gta-pause-map"]'),
    hasFov: !!document.querySelector('[data-testid="gta-settings-fov"]'),
    glenHidden: !glen || gs.display === 'none' || glen.classList.contains('hidden') || gs.visibility === 'hidden',
    paused: !!(window.__gta1524 && window.__gta1524.paused),
    mapH: (document.getElementById('gtaMapWrap') || {}).clientHeight || 0
  };
});
ok(opened.on && opened.testid === 'gta-pause-menu' && opened.paused, 'GTA pause opened');
ok(opened.hasSettings && opened.hasResume && opened.hasMap, 'pause still has map, resume, and settings');
ok(opened.glenHidden, 'Glencraft #pause is not shown');
ok(opened.mapH >= 160, 'city map keeps a usable height (' + opened.mapH + 'px)');

await page.screenshot({path: path.join(SHOT, 'pause-01.png'), fullPage: true});
// Also a scrolled shot of the settings block
await page.evaluate(() => {
  const el = document.getElementById('gtaSet');
  if (el) el.scrollIntoView({block: 'center'});
});
await page.waitForTimeout(200);
await page.screenshot({path: path.join(SHOT, 'pause-02-settings.png'), fullPage: true});

// Toggle music volume and FOV (FOV is on Graphics tab)
const toggled = await page.evaluate(() => {
  const before = { music: SET.music, fov: SET.fov, sfx: SET.sfx };
  const tab = document.querySelector('[data-testid="gta-settings-tab-audio"]');
  if (tab) tab.click();
  const mus = document.querySelector('[data-testid="gta-settings-music-volume"]');
  if (mus) {
    mus.value = '0.15';
    mus.dispatchEvent(new Event('input', {bubbles: true}));
  }
  const gtab = document.querySelector('[data-testid="gta-settings-tab-video"]');
  if (gtab) gtab.click();
  const fov = document.querySelector('[data-testid="gta-settings-fov"]');
  if (fov) {
    fov.value = '88';
    fov.dispatchEvent(new Event('input', {bubbles: true}));
  }
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem('glen_set') || '{}'); } catch (_) {}
  return {
    before,
    after: { music: SET.music, fov: SET.fov, sfx: SET.sfx },
    label: (document.getElementById('gtaMusV') || {}).textContent || '',
    fovLabel: (document.getElementById('gtaFovV') || {}).textContent || '',
    stored,
    camFov: (typeof camera !== 'undefined' && camera) ? camera.fov : null,
    videoOn: !!document.querySelector('.gtaSetPane[data-tab="video"].on')
  };
});
ok(Math.abs(toggled.after.music - 0.15) < 0.001, 'music volume applied to SET (' + toggled.after.music + ')');
ok(toggled.stored && Math.abs(toggled.stored.music - 0.15) < 0.001, 'music volume saved to glen_set');
ok(toggled.after.fov === 88, 'FOV applied to SET (' + toggled.after.fov + ')');
ok(toggled.camFov === 88, 'FOV applied to the camera (' + toggled.camFov + ')');
ok(toggled.videoOn, 'Graphics tab opens');

await page.screenshot({path: path.join(SHOT, 'pause-03-fov.png'), fullPage: true});

// Gamepad-style nav: hook should walk GTA items (resume gets focus at open)
const pad = await page.evaluate(() => {
  const hook = typeof padPause === 'function' && padPause.__gta1524;
  if (typeof padPause === 'function') padPause(1, 0, 0);
  const focused = [...document.querySelectorAll('#gtaPause .focus')].map(e => e.id || e.getAttribute('data-testid') || e.textContent.slice(0, 40));
  return { hook: !!hook, focused, nItems: document.querySelectorAll('#gtaPause button, #gtaPause input').length };
});
ok(pad.hook, 'padPause is hooked for GTA');
ok(pad.focused.length >= 1, 'D-pad move focuses a GTA pause control (' + pad.focused.join(',') + ')');

// Resume
const resumed = await page.evaluate(() => {
  document.querySelector('[data-testid="gta-pause-resume"]').click();
  const ov = document.getElementById('gtaPause');
  return { on: !!(ov && ov.classList.contains('on')), paused: !!(window.__gta1524 && window.__gta1524.paused), active: !!(window.__gta1524 && window.__gta1524.active) };
});
ok(!resumed.on && !resumed.paused && resumed.active, 'Resume closes the pause and leaves the city running');
await page.waitForTimeout(300);
await page.screenshot({path: path.join(SHOT, 'pause-04-resumed.png')});

// Re-open and quit to menu
await page.evaluate(() => { if (typeof setPause === 'function') setPause(true); });
await page.waitForTimeout(200);
const quit = await page.evaluate(() => {
  document.querySelector('[data-testid="gta-pause-quit"]').click();
  const ov = document.getElementById('gtaPause');
  const scr = document.getElementById('scr-gta');
  const G = window.__gta1524;
  return {
    pauseOn: !!(ov && ov.classList.contains('on')),
    active: !!G.active,
    choice: G.choice,
    menuOn: !!(scr && (scr.classList.contains('on') || (typeof getComputedStyle === 'function' && getComputedStyle(scr).display !== 'none')))
  };
});
ok(!quit.pauseOn && !quit.active && quit.choice === 'gta', 'Quit to menu leaves the city and keeps the GTA choice');
ok(quit.menuOn, 'GTA play menu is showing after quit');
await page.waitForTimeout(200);
await page.screenshot({path: path.join(SHOT, 'pause-05-quit-menu.png')});

const serious = errs.filter(e => !/NotAllowedError|play\(\)|user gesture|AudioContext/i.test(e));
ok(serious.length === 0, 'no serious page errors (' + serious.slice(0, 3).join(' | ') + ')');

await browser.close();
server.close();
console.log(bad ? ('FAIL ' + bad + '/' + n) : ('ok ' + n + '/' + n + ' v221-gta-pause-browser'));
process.exit(bad ? 1 : 0);
