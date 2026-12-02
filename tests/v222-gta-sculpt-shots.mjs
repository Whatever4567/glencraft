// v222: GTA sculpt (real OSM footprints) screenshots + frame-time check.
// Run: flock /workspace/qa/headless.lock node tests/v222-gta-sculpt-shots.mjs [tag] [extraQuery]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 15222);
const SHOT = process.env.SHOTDIR || '/workspace/qa/gta-sculpt';
const TAG = process.argv[2] || 'after', EXTRA = process.argv[3] || '';
const PW = process.env.PW || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
fs.mkdirSync(SHOT, {recursive: true});
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gz': 'application/gzip', '.bin': 'application/octet-stream'};
const server = http.createServer((q, r) => {
  try {
    let p = decodeURIComponent((q.url || '/').split('?')[0]); if (p === '/') p = '/index.html';
    const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); }
    const d = fs.readFileSync(f); r.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); r.end(d);
  } catch (e) { r.writeHead(404); r.end(); }
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const {default: pw} = await import(PW);
const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage']});
const page = await (await browser.newContext({viewport: {width: 1280, height: 720}})).newPage();
page.setDefaultTimeout(240000);
const errs = [];
page.on('pageerror', e => errs.push(String(e.message || e).slice(0, 200)));
page.on('console', m => { const t = m.text(); if (/sculpt|shader error|WebGLProgram/i.test(t) || m.type() === 'error' && !/Failed to load/.test(t)) errs.push(t.slice(0, 200)); });
await page.goto(`http://127.0.0.1:${PORT}/index.html?gta=1&nosw=1${EXTRA}&t=${Date.now()}`, {waitUntil: 'domcontentloaded', timeout: 180000});
await page.waitForFunction(() => !!(window.__gta1524 && typeof THREE !== 'undefined'), null, {timeout: 180000});
await page.evaluate(() => { const G = window.__gta1524; if (G && !G.ready && !G._loading && !G.active && typeof G.start === 'function') G.start(); });
await page.waitForFunction(() => !!(window.__gta1524 && window.__gta1524.ready && window.__gta1524.active), null, {timeout: 180000});
await page.waitForTimeout(1500);
const frames = (ms) => page.evaluate((ms) => new Promise(res => { const t = []; let last = performance.now(); const t0 = last;
  function f(now) { t.push(now - last); last = now; if (now - t0 < ms) requestAnimationFrame(f); else { t.sort((a, b) => a - b); res({avg: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1), p95: +t[Math.floor(t.length * 0.95)].toFixed(1), n: t.length}); } }
  requestAnimationFrame(f); }), ms);
const out = {tag: TAG};
out.info = await page.evaluate(() => { const G = window.__gta1524; return {nBuild: G.nBuild, nReal: G.nBuildRealH, nBldReal: G.nBldReal, raster: G.nBldRaster, calls: renderer.info.render.calls, tris: renderer.info.render.triangles}; });
await page.screenshot({path: path.join(SHOT, TAG + '-spawn.png')});
out.spawn = await frames(4000);
// lat/lon -> world (same linear projection as the bake)
const spots = {
  'town-hall': [55.90176, -4.40387, 0.6],
  'dumbarton-rd': [55.90655, -4.42520, 2.2],
  'kilbowie-rd': [55.90680, -4.40610, 3.6]
};
for (const [name, [lat, lon, yaw]] of Object.entries(spots)) {
  const r = await page.evaluate(([lat, lon, yaw]) => {
    const G = window.__gta1524, P = G.player();
    const x = (lon + 4.4575) / (-4.21964126107074 + 4.4575) * 14848, z = (55.9355 - lat) / (55.9355 - 55.848) * 9728;
    P.x = x; P.z = z; P.y = G.heightAt(x, z) + 0.1;
    const cx = x - Math.sin(yaw) * 45, cz = z - Math.cos(yaw) * 45;
    G.setCam(cx, G.heightAt(cx, cz) + 26, cz, x, G.heightAt(x, z) + 6, z);
    return {x, z};
  }, [lat, lon, yaw]);
  await page.waitForTimeout(2500);
  const t0 = Date.now();
  await page.screenshot({path: path.join(SHOT, `${TAG}-${name}.png`)});
  out[name] = r;
}
// flyover: sweep the camera + player along the river for 6 s
await page.evaluate(() => { const G = window.__gta1524, P = G.player(); let t0 = performance.now();
  window.__fly = setInterval(() => { const k = (performance.now() - t0) / 6000; const x = 4200 + k * 2400, z = 3800 - k * 600; P.x = x; P.z = z; P.y = G.heightAt(x, z) + 60; G.setCam(x - 120, G.heightAt(x, z) + 140, z + 120, x, G.heightAt(x, z), z); }, 16); });
out.fly = await frames(6000);
await page.evaluate(() => clearInterval(window.__fly));
await page.screenshot({path: path.join(SHOT, TAG + '-flyover.png')});
out.errs = errs.slice(0, 8);
console.log(JSON.stringify(out));
fs.writeFileSync(path.join(SHOT, TAG + '-perf.json'), JSON.stringify(out, null, 1));
await browser.close(); server.close();
