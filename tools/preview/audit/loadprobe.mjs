// Phone-mode load probe: N cold loads of <dir>/index.html, title-screen timing + CDP script/task time + heap.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {join, extname} from 'node:path';
import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {chromium} = pkg;
const dir = process.argv[2], N = +(process.argv[3] || 3), PORT = +(process.env.PORT || 14690);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.webp': 'image/webp'};
const server = createServer((q, r) => { try { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const d = readFileSync(join(dir, p)); r.writeHead(200, {'Content-Type': MIME[extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(PORT, '127.0.0.1');
const browser = await chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage']});
const out = [];
for (let i = 0; i < N; i++) {
  const ctx = await browser.newContext({viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'});
  const page = await ctx.newPage(); const cdp = await ctx.newCDPSession(page); await cdp.send('Performance.enable');
  const errs = [], bad = []; page.on('pageerror', e => errs.push(String(e.message).slice(0, 120))); page.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().replace(/^https?:\/\/[^/]+\//, '')); });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosw=1`, {waitUntil: 'load', timeout: 300000});
  const tLoad = Date.now() - t0;
  await page.waitForFunction(() => { const e = document.getElementById('scr-title'); return e && getComputedStyle(e).display !== 'none' && typeof GAME_VERSION !== 'undefined'; }, null, {timeout: 300000, polling: 100});
  const tTitle = Date.now() - t0;
  await page.waitForTimeout(3000);
  const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return {resp: Math.round(n.responseEnd), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), ver: GAME_VERSION}; });
  const r = {i, tLoad, tTitle, ...nav, scriptS: +m.ScriptDuration.toFixed(2), taskS: +m.TaskDuration.toFixed(2), layoutS: +m.LayoutDuration.toFixed(2), recalcS: +m.RecalcStyleDuration.toFixed(2), heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), nodes: m.Nodes, errs: errs.length, http4xx: [...new Set(bad)].slice(0, 8)};
  console.log('LOAD', JSON.stringify(r)); out.push(r); await ctx.close();
}
const med = k => { const a = out.map(o => o[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
console.log('LOADMED', JSON.stringify(Object.fromEntries(['tLoad', 'tTitle', 'dcl', 'load', 'scriptS', 'taskS', 'layoutS', 'recalcS', 'heapMB'].map(k => [k, med(k)]))));
await browser.close(); server.close();
