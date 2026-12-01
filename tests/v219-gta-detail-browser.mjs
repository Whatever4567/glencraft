// t219 browser: GlenTheftAuto Clydebank detail pass + screenshots.
// Run: flock /workspace/qa/headless.lock node tests/v219-gta-detail-browser.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 15219);
const SHOT = process.env.SHOTDIR || '/workspace/qa/gta-map';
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
async function shot(page, file) {
  const dest = path.join(SHOT, file);
  for (let i = 0; i < 3; i++) {
    try {
      await page.screenshot({path: dest, timeout: 30000});
      return true;
    } catch (e) {
      console.log('screenshot retry', file, i, String(e.message || e).slice(0, 120));
      await page.waitForTimeout(400);
    }
  }
  return fs.existsSync(dest);
}

const ctx = await browser.newContext({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1});
const page = await ctx.newPage();
page.setDefaultTimeout(240000);
const errs = [];
page.on('pageerror', e => errs.push('pageerror: ' + String(e.message || e).slice(0, 240)));
page.on('console', m => {
  const t = m.text();
  if ((m.type() === 'error' && !/Failed to load resource/.test(t)) || /shader error|WebGLProgram|ERROR: 0:/i.test(t))
    errs.push('console: ' + t.slice(0, 240));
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
await page.waitForFunction(() => {
  try { return !!(window.__gta1524 && window.__gta1524.active && scene && scene.fog && scene.fog.far >= 2000); } catch (e) { return false; }
}, null, {timeout: 20000}).catch(() => {});

const ready = await page.evaluate(() => {
  const G = window.__gta1524, P = G.player && G.player();
  const fog = (typeof scene !== 'undefined' && scene && scene.fog) ? { near: scene.fog.near, far: scene.fog.far, late: !!(typeof renderer !== 'undefined' && renderer && renderer.render && renderer.render.__gtaFogLate) } : null;
  const places = (G.places || []).slice(0, 40).map(p => p[0]);
  return {
    err: G.err || null, ready: !!G.ready, detail: typeof G.detailOn === 'function' ? G.detailOn() : null,
    stats: G.dressStats ? G.dressStats() : null, fog, p: P ? {x: P.x, y: P.y, z: P.z} : null, car: {...G.car},
    places, camFar: (typeof camera !== 'undefined' && camera) ? camera.far : null
  };
});
console.log('ready', JSON.stringify(ready));
ok(ready.ready && !ready.err, 'city loaded');
ok(ready.detail === true, 'detail pass is on');
ok(ready.stats && ready.stats.nBuild > 10, 'buildings meshed (' + (ready.stats && ready.stats.nBuild) + ')');
ok(ready.stats && ready.stats.nKerb > 20, 'kerbs present (' + (ready.stats && ready.stats.nKerb) + ')');
ok(ready.stats && ready.stats.nShop > 5, 'shop fronts present (' + (ready.stats && ready.stats.nShop) + ')');
ok(ready.fog && ready.fog.near >= 600 && ready.fog.far >= 2000, 'fog is lighter/longer ' + JSON.stringify(ready.fog));
ok(ready.stats && ready.stats.titan && ready.stats.titan.y >= 3, 'Titan Crane sits on land (y=' + (ready.stats && ready.stats.titan && ready.stats.titan.y) + ')');

// Street-level chase cam at Clyde Shopping Centre spawn
await page.evaluate(() => {
  const G = window.__gta1524, c = G.car;
  G.inCar = 0;
  const back = 11, up = 3.6;
  const cx = c.x - Math.sin(c.yaw) * back, cy = c.y + up, cz = c.z - Math.cos(c.yaw) * back;
  const lx = c.x + Math.sin(c.yaw) * 10, ly = c.y + 1.6, lz = c.z + Math.cos(c.yaw) * 10;
  if (G.setCam) G.setCam(cx, cy, cz, lx, ly, lz);
});
await page.waitForTimeout(350);
await shot(page, 'v2-01-street-spawn.png');

// Drive forward a bit for a second street view
const drove = await page.evaluate(() => {
  const G = window.__gta1524, P = G.player();
  const y0 = G.car.y;
  G.inCar = 1; G.lockCam = null; G.padUI.accel = 1;
  for (let i = 0; i < 80; i++) G.drive(0.016, 0, 0);
  G.padUI.accel = 0;
  const c = G.car;
  const back = 11, up = 3.6;
  const cx = c.x - Math.sin(c.yaw) * back, cy = c.y + up, cz = c.z - Math.cos(c.yaw) * back;
  const lx = c.x + Math.sin(c.yaw) * 12, ly = c.y + 1.4, lz = c.z + Math.cos(c.yaw) * 12;
  if (G.setCam) G.setCam(cx, cy, cz, lx, ly, lz);
  return { moved: Math.hypot(c.x - 3430, c.z - 3394), y0, y: c.y, fell: (c.y + 4) < y0 };
});
console.log('drove', JSON.stringify(drove));
ok(drove.moved > 4, 'still drives after detail pass (' + drove.moved.toFixed(1) + ' m)');
ok(!drove.fell, 'car did not fall through the ground');
await page.waitForTimeout(300);
await shot(page, 'v2-02-street-drive.png');

// Medium close-up of a sandstone facade and shop front
await page.evaluate(() => {
  const G = window.__gta1524, c = G.car;
  const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
  if (G.setCam) G.setCam(c.x + rx * 9, c.y + 2.0, c.z + rz * 9, c.x + rx * 0.5, c.y + 2.3, c.z + rz * 0.5);
});
await page.waitForTimeout(300);
await shot(page, 'v2-03-street-facades.png');

// A named high street if the bake has one, for a less warehouse-like view
const street = await page.evaluate(() => {
  const G = window.__gta1524;
  const names = ['Kilbowie Road', 'Glasgow Road', 'Dumbarton Road', 'Whitecrook', 'Dalmuir', 'Clydebank Town Hall', 'Singer'];
  let found = null;
  for (const n of names) {
    const p = G.findPlace && G.findPlace(n);
    if (p) { found = G.gotoPlace(p[0], { yaw: Math.PI / 2 }); break; }
  }
  if (!found && G.places && G.places.length) {
    const p = G.places.find(q => /road|street|high/i.test(q[0])) || G.places[Math.min(4, G.places.length - 1)];
    found = G.gotoPlace(p[0], { yaw: Math.PI / 2 });
  }
  return found;
});
console.log('street', JSON.stringify(street));
await page.waitForTimeout(700);
await page.evaluate(() => {
  const G = window.__gta1524, c = G.car;
  const back = 11, up = 3.0;
  if (G.setCam) G.setCam(c.x - Math.sin(c.yaw) * back, c.y + up, c.z - Math.cos(c.yaw) * back, c.x + Math.sin(c.yaw) * 16, c.y + 1.5, c.z + Math.cos(c.yaw) * 16);
});
await page.waitForTimeout(300);
await shot(page, 'v2-06-high-street.png');

// Jetpack aerial, shallow downward angle so facades and streets stay in frame
const flew = await page.evaluate(() => {
  const G = window.__gta1524, P = G.player();
  G.inCar = 0; G.lockCam = null; G.giveJetpack(); G.jetpack.on = 1;
  G.padUI.up = 1;
  const y0 = P.y;
  for (let i = 0; i < 180; i++) G.jetpackFly(0.016, 0, 0);
  const y1 = P.y;
  G.padUI.up = 0;
  if (G.setCam) G.setCam(P.x - 40, P.y + 55, P.z - 70, P.x + 20, P.y - 8, P.z + 30);
  return { y0, y1, rose: y1 - y0, p: {x: P.x, y: P.y, z: P.z} };
});
console.log('flew', JSON.stringify(flew));
ok(flew.rose > 10, 'jetpack climbs for aerial shot (' + flew.rose.toFixed(1) + ' m)');
await page.waitForTimeout(400);
await shot(page, 'v2-04-jetpack-aerial.png');

// Higher overlook toward the horizon (not straight down)
await page.evaluate(() => {
  const G = window.__gta1524, P = G.player();
  if (G.setCam) G.setCam(P.x - 80, P.y + 120, P.z - 110, P.x + 40, P.y + 10, P.z + 80);
});
await page.waitForTimeout(350);
await shot(page, 'v2-05-jetpack-overlook.png');

// Titan Crane if we have a land snap
const titan = await page.evaluate(() => {
  const G = window.__gta1524, t = G.dressStats && G.dressStats().titan;
  if (!t || !G.setCam) return t;
  G.setCam(t.x - 55, t.y + 38, t.z + 70, t.x + 8, t.y + 30, t.z);
  return t;
});
console.log('titan', JSON.stringify(titan));
await page.waitForTimeout(350);
await shot(page, 'v2-07-titan-crane.png');

const fatal = errs.filter(e => !/Maximum call stack/.test(e));
ok(fatal.length === 0, 'no unexpected page errors ' + fatal.join(' | '));

await browser.close();
server.close();
console.log(bad ? ('FAIL ' + bad + '/' + n) : ('ok ' + n + '/' + n + ' v219-gta-detail-browser'));
process.exit(bad ? 1 : 0);
