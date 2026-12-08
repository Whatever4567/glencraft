// GLX-BLOCKFX portrait phone check (390x844). Run: flock /workspace/qa/headless.lock node tests/vblockfx-portrait.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); const PORT = 15997;
const {default: pw} = await import('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js');
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml'};
const server = http.createServer((q, r) => { try { let p = decodeURIComponent((q.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const d = fs.readFileSync(path.join(ROOT, p)); r.writeHead(200, {'Content-Type': MIME[path.extname(p)] || 'application/octet-stream'}); r.end(d); } catch (e) { r.writeHead(404); r.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage']});
const ctx = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'});
const page = await ctx.newPage(); page.setDefaultTimeout(400000);
const errs = []; page.on('pageerror', e => errs.push('pageerror: ' + String(e.message || e).slice(0, 200)));
page.on('console', m => { const t = m.text(); if (m.type() === 'error' && !/Failed to load resource/.test(t)) errs.push('console: ' + t.slice(0, 200)); });
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };
try {
  await page.goto(`http://127.0.0.1:${PORT}/game.html?glen=1&nosw=1`, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => { try { return texTotal > 0 && texDone >= texTotal; } catch (e) { return false; } }, null, {timeout: 300000});
  await page.waitForTimeout(9000);
  const a = await page.evaluate(() => { const f = window.__glxBlockFX; const o = {r: 0, g: 0, b: 0}; const out = {ver: GAME_VERSION, on: f && f.on, err: f && f.err, size: f && f.crackSize, cracks: f && f.crackCount && f.crackCount(), hooked: f && f.hooked, t: {}};
    for (const [k, id] of [['stone', 3], ['mud', 79], ['sand', 6]]) { f.tint(id, o); out.t[k] = [o.r, o.g, o.b].map(v => +v.toFixed(3)); } return out; });
  console.log('portrait', JSON.stringify(a));
  ok(a.on === 1 && !a.err && a.size === 128 && a.cracks === 10, 'portrait: BlockFX on, 128 px, 10 crack stages, err ' + a.err);
  await page.evaluate(() => { window.__forceSeed = 12345; current = {id: 'bfp' + Date.now(), name: 'bfp', mode: 'survival', created: Date.now(), seed: 12345}; enterWorld(null); });
  await page.waitForFunction(() => { try { return started; } catch (e) { return false; } }, null, {timeout: 420000});
  await page.waitForTimeout(4000);
  const m = await page.evaluate(() => { MODE.noDamage = true; P.pitch = -0.55; const r = raycast(5); if (!r) return {err: 'no block'}; const [x, y, z] = r.hit; setB(x, y, z, T.DIRT); try { rebuild(); } catch (e) {} window.__raOverride = {hit: r.hit, prev: r.prev, t: r.t};
    const seen = new Set(); attackMouse = true; mine.key = null; mine.t = 0;
    for (let i = 0; i < 900; i++) { updateInteraction(0.01); const u = crackMat.map && crackMat.map.userData && crackMat.map.userData.glxCrack; if (crackMesh.visible && u !== undefined) seen.add(u); if (!mine.key) break; }
    attackMouse = false; return {seen: [...seen].sort((a, b) => a - b)}; });
  ok(!m.err && m.seen.length === 10, 'portrait: mining shows all 10 new crack stages (' + (m.seen || []).join(',') + ') ' + (m.err || ''));
  ok(errs.length === 0, 'portrait: no page/console errors ' + errs.join(' | '));
} catch (e) { bad++; console.log('FAIL exception', e && e.stack || e); }
await browser.close(); server.close();
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`); process.exit(bad ? 1 : 0);
