// t218 browser: load GlenTheftAuto, check RT/LT drive + jetpack, write screenshots.
// Run: flock /workspace/qa/headless.lock node tests/v218-gta-drive-browser.mjs
// env: PORT, PW, CHROME, SHOTDIR
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 15218);
const SHOT = process.env.SHOTDIR || '/workspace/qa/gta-218';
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

const ctx = await browser.newContext({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1});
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
// Start the city if auto-boot did not.
await page.evaluate(() => {
  try {
    const G = window.__gta1524;
    if (G && !G.ready && !G._loading && !G.active && typeof G.start === 'function') G.start();
  } catch (e) {}
});
await page.waitForFunction(() => !!(window.__gta1524 && window.__gta1524.ready && window.__gta1524.active), null, {timeout: 180000});
await page.waitForTimeout(800);

const ready = await page.evaluate(() => {
  const G = window.__gta1524, P = (G.player && G.player()) || window.P;
  return { ready: !!G.ready, active: !!G.active, err: G.err || null, hasDrive: typeof G.drive === 'function', hasJp: typeof G.jetpackFly === 'function', jp: {...G.jetpack}, car: {...G.car}, p: P ? {x: P.x, y: P.y, z: P.z} : null };
});
console.log('ready', JSON.stringify(ready));
ok(ready.ready && ready.active && !ready.err, 'city loaded (' + (ready.err || 'ok') + ')');
ok(ready.hasDrive && ready.hasJp, 'drive and jetpackFly are exported');
ok(ready.jp && ready.jp.has === 1 && ready.jp.on === 1, 'jetpack is given and on at start');

await page.screenshot({path: path.join(SHOT, '01-spawn-street.png')});

const drove = await page.evaluate(() => {
  const G = window.__gta1524;
  G.inCar = 1;
  const x0 = G.car.x, z0 = G.car.z, yaw0 = G.car.yaw, s0 = G.car.speed;
  G.padUI.accel = 1; G.padUI.brake = 0;
  for (let i = 0; i < 90; i++) G.drive(0.016, 0, 0);
  const afterRT = {x: G.car.x, z: G.car.z, speed: G.car.speed, yaw: G.car.yaw};
  const moved = Math.hypot(afterRT.x - x0, afterRT.z - z0);
  // Left stick Y must not be required: we passed mx=0,mz unused; RT/padUI.accel only.
  // Now brake with LT
  G.padUI.accel = 0; G.padUI.brake = 1;
  const spd = G.car.speed;
  for (let i = 0; i < 40; i++) G.drive(0.016, 0, 0);
  const afterLT = {speed: G.car.speed};
  // Steer with left stick (mx)
  G.padUI.brake = 0; G.padUI.accel = 1;
  G.car.speed = 10;
  const yawA = G.car.yaw;
  for (let i = 0; i < 40; i++) G.drive(0.016, 0.8, 0);
  const yawB = G.car.yaw;
  G.padUI.accel = 0; G.padUI.brake = 0;
  return {x0, z0, s0, moved, afterRT, afterLT, spd, yawDelta: yawB - yawA, yaw0};
});
console.log('drove', JSON.stringify(drove));
ok(drove.moved > 2, 'RT / Accel moves the car (' + drove.moved.toFixed(2) + ' m)');
ok(drove.afterRT.speed > 5, 'RT builds forward speed (' + drove.afterRT.speed.toFixed(2) + ')');
ok(drove.afterLT.speed < drove.spd - 1, 'LT brakes (speed ' + drove.spd.toFixed(2) + ' -> ' + drove.afterLT.speed.toFixed(2) + ')');
ok(Math.abs(drove.yawDelta) > 0.15, 'left stick / mx steers (yaw delta ' + drove.yawDelta.toFixed(3) + ')');

// Get a visible chase-cam shot after driving
await page.evaluate(() => {
  const G = window.__gta1524;
  G.inCar = 1;
  if (typeof camera !== 'undefined' && G.car) {
    const c = G.car, back = 7.5, up = 3.2;
    camera.position.set(c.x - Math.sin(c.yaw) * back, c.y + up, c.z - Math.cos(c.yaw) * back);
    camera.lookAt(c.x + Math.sin(c.yaw) * 6, c.y + 1.2, c.z + Math.cos(c.yaw) * 6);
    camera.updateMatrixWorld(true);
  }
});
await page.waitForTimeout(200);
await page.screenshot({path: path.join(SHOT, '02-after-rt-drive.png')});

const flew = await page.evaluate(() => {
  const G = window.__gta1524, P = (G.player && G.player()) || window.P;
  G.inCar = 0;
  G.lockCam = null;
  G.giveJetpack();
  G.jetpack.on = 1;
  const y0 = P.y, x0 = P.x, z0 = P.z;
  G.padUI.up = 1; G.padUI.down = 0;
  for (let i = 0; i < 90; i++) G.jetpackFly(0.016, 0, 0);
  const y1 = P.y;
  G.padUI.up = 0; G.padUI.down = 1;
  for (let i = 0; i < 40; i++) G.jetpackFly(0.016, 0, 0);
  const y2 = P.y;
  G.padUI.down = 0; G.padUI.up = 1;
  for (let i = 0; i < 120; i++) G.jetpackFly(0.016, 0.2, 0.4);
  const y3 = P.y;
  // aerial cam
  if (typeof camera !== 'undefined') {
    camera.position.set(P.x - 18, P.y + 10, P.z - 18);
    camera.lookAt(P.x, P.y - 4, P.z);
    camera.updateMatrixWorld(true);
  }
  return {y0, y1, y2, y3, x0, z0, x: P.x, z: P.z, rose: y1 - y0, dropped: y1 - y2};
});
console.log('flew', JSON.stringify(flew));
ok(flew.rose > 6, 'A/RT / Up jetpack climbs (' + flew.rose.toFixed(2) + ' m)');
ok(flew.dropped > 1, 'LT / Down jetpack descends (' + flew.dropped.toFixed(2) + ' m)');
ok(flew.y3 > flew.y0 + 8, 'jetpack stays airborne for an aerial view');

await page.waitForTimeout(250);
await page.screenshot({path: path.join(SHOT, '03-jetpack-aerial.png')});

// one more street-level after landing-ish
await page.evaluate(() => {
  const G = window.__gta1524, P = (G.player && G.player()) || window.P;
  G.padUI.up = 0; G.padUI.down = 0;
  if (typeof camera !== 'undefined') {
    camera.position.set(P.x + 6, P.y + 3.2, P.z + 10);
    camera.lookAt(P.x, P.y + 1, P.z);
    camera.updateMatrixWorld(true);
  }
});
await page.waitForTimeout(200);
await page.screenshot({path: path.join(SHOT, '04-jetpack-street.png')});

ok(errs.length === 0, 'no page/console errors ' + errs.join(' | '));

await browser.close();
server.close();
console.log(bad ? ('FAIL ' + bad + '/' + n) : ('ok ' + n + '/' + n + ' v218-gta-drive-browser'));
process.exit(bad ? 1 : 0);
