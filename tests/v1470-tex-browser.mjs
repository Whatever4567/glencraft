// GLX-TEX1470 / TEXF1470 / SCRIPTFIX1470 (v1.2.171) - headless browser checks (swiftshader).
// Run (box): flock /workspace/qa/headless.lock node tests/v1470-tex-browser.mjs   env: PORT, PW (playwright-core path)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 14770);
const PW = process.env.PW || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {default: pw} = await import(PW);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.wasm': 'application/wasm'};
const server = http.createServer((q, r) => { try { let p = decodeURIComponent((q.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } const d = fs.readFileSync(f); r.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); r.end(d); } catch (e) { r.writeHead(404); r.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const browser = await pw.chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage']});
const PHONE = {viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'};
const DESK = {viewport: {width: 1280, height: 720}, deviceScaleFactor: 1};
const KEYS = ['house_brick', 'gravel', 'packsnow', 'snow_layer', 'harl', 'slate_roof'];
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

async function open(ctxOpt, init) {
  const ctx = await browser.newContext(ctxOpt); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' && !/Failed to load resource/.test(t)) || /shader error|WebGLProgram|ERROR: 0:/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
  if (init) await page.addInitScript(init);
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosw=1&t=${Date.now()}`, {waitUntil: 'domcontentloaded', timeout: 180000});
  await page.waitForFunction(() => { try { return texTotal > 0 && texDone >= texTotal; } catch (e) { return false; } }, null, {timeout: 180000});
  await page.waitForFunction(() => (window.__tex1403 && __tex1403.applied) || 0, null, {timeout: 120000}).catch(() => {});
  await page.waitForTimeout(Number(process.env.SETTLE || 20000));
  return {ctx, page, errs};
}
const probe = page => page.evaluate(KEYS => {
  const cur = k => { const f = FACES; for (const id in f) { const v = f[id]; if (v !== k && !(Array.isArray(v) && v.includes(k))) continue; const mm = [].concat(BLOCK_MATS[id] || []); const i = Array.isArray(v) ? v.indexOf(k) : 0; const m = mm[i] || mm[0]; if (m && m.map && m.map.image) return m.map.image; } return texCache[k] && texCache[k].image; };
  const avg = im => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 32, 32); const d = g.getImageData(0, 0, 32, 32).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } const q = d.length / 4; return [r / q, gg / q, b / q].map(Math.round); };
  const o = {keys: {}};
  for (const k of KEYS) { const im = cur(k); o.keys[k] = im ? {mark: im.__tp1470 || 0, w: im.width, avg: avg(im)} : null; }
  o.tex1403 = window.__tex1403 ? {applied: __tex1403.applied, keys: __tex1403.keys, err: __tex1403.err} : null;
  o.menuBird1397 = window.__menuBird1397 ? {on: __menuBird1397.on, err: __menuBird1397.err} : null;
  o.tp = window.__texPolish ? {on: __texPolish.on, off: __texPolish.off || 0, err: __texPolish.err, size: __texPolish.size, low: __texPolish.low, fights: __texPolish.fights} : null;
  o.tf = window.__texFilter ? {on: __texFilter.on, err: __texFilter.err, taAniso: __texFilter.taAniso, bias: __texFilter.bias, low: __texFilter.low} : null;
  o.brick = window.__brick1459 ? {on: __brick1459.on, nu: __brick1459.nu, tgt: __brick1459.tgt, err: __brick1459.err} : null;
  o.ta = window.__TA ? __TA.info() : null;
  return o;
}, KEYS);
const near = (a, b, t) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= t);

try {
  // A) phone, defaults
  let {ctx, page, errs} = await open(PHONE);
  let s = await probe(page);
  console.log('phone', JSON.stringify({tp: s.tp, tf: s.tf, brick: s.brick, ta: s.ta}));
  ok(errs.length === 0, 'phone: no page/console errors ' + errs.join(' | '));
  ok(s.menuBird1397 && s.menuBird1397.on === 1 && !s.menuBird1397.err, 'phone: glx-menuBird1397 runs (script now closed)');
  ok(s.tex1403 && s.tex1403.applied === 1 && s.tex1403.keys.length === 8 && !s.tex1403.err, 'phone: TEX1403 maps applied to all 8 blocks');
  ok(s.tp && s.tp.on === 1 && !s.tp.err && s.tp.size === 512 && s.tp.low === 1, 'phone: TEX1470 on, 512 px');
  for (const k of KEYS) ok(s.keys[k] && s.keys[k].mark === k && s.keys[k].w <= 512, 'phone: ' + k + ' polished, ' + (s.keys[k] && s.keys[k].w) + ' px');
  ok(s.tf && s.tf.on === 1 && s.tf.taAniso === 4 && s.tf.bias === 0 && !s.tf.err, 'phone: aniso capped at 4, no mip bias');
  ok(await page.evaluate(() => { const bm = [].concat(BLOCK_MATS[T.STONEBRICK])[0]; return !!(bm && bm.map && bm.map.image && !bm.map.image.__tp1470 && !(texImg.stone_bricks && texImg.stone_bricks.__tp1470)); }), 'phone: castle stone_bricks not touched by TEX1470');
  ok(s.brick && s.brick.on === 1 && near(s.brick.nu, s.brick.tgt, 12), 'phone: BRICK1459 still retints the brick (' + (s.brick && s.brick.nu) + ' vs target ' + (s.brick && s.brick.tgt) + ')');
  // runtime off/on
  const before = s.keys;
  await page.evaluate(() => __texPolish.set(0)); await page.waitForTimeout(2500);
  let s0 = await probe(page);
  ok(KEYS.every(k => s0.keys[k] && !s0.keys[k].mark), 'phone: __texPolish.set(0) puts the old maps back');
  await page.evaluate(() => __texPolish.set(1)); await page.waitForTimeout(2500);
  let s1 = await probe(page);
  ok(KEYS.every(k => s1.keys[k] && s1.keys[k].mark === k), 'phone: __texPolish.set(1) re-applies');
  ok(KEYS.every(k => near(s1.keys[k].avg, before[k].avg, 10)), 'phone: same look after off/on');
  await ctx.close();

  // B) phone, localStorage off switch
  ({ctx, page, errs} = await open(PHONE, "try{localStorage.setItem('glen_texpolish','off');localStorage.setItem('glen_texfilter','off')}catch(e){}"));
  s = await probe(page);
  ok(errs.length === 0, 'phone off: no errors ' + errs.join(' | '));
  ok(s.tp && s.tp.off === 1 && KEYS.every(k => s.keys[k] && !s.keys[k].mark), 'phone off: glen_texpolish=off keeps every old map');
  ok(s.tf && s.tf.on === 0, 'phone off: glen_texfilter=off skips the filter change');
  for (const k of KEYS) ok(near(s.keys[k].avg, before[k].avg, 14), 'colour family kept: ' + k + ' old ' + s.keys[k].avg + ' new ' + before[k].avg);
  await ctx.close();

  // C) desktop: 1024 px maps + mip bias on the texture array; force-compile the array shader
  ({ctx, page, errs} = await open(DESK));
  s = await probe(page);
  const comp = await page.evaluate(() => { try { if (!window.__TA) return 'no TA'; const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), __TA.mat)); renderer.compile(sc, camera); const fs = __TA.mat.fragmentShader; return /uTexBias1470\)/.test(fs) ? 'ok' : 'nobias'; } catch (e) { return 'err ' + e; } });
  await page.waitForTimeout(1500);
  ok(errs.length === 0, 'desktop: no page/console/shader errors ' + errs.join(' | '));
  ok(s.tp && s.tp.on === 1 && s.tp.size === 1024 && s.tp.low === 0, 'desktop: TEX1470 on, 1024 px');
  ok(KEYS.every(k => s.keys[k] && s.keys[k].mark === k), 'desktop: all 6 keys polished');
  ok(comp === 'ok' && s.tf.bias === -0.35, 'desktop: texture-array mip bias -0.35 compiles (' + comp + ')');
  await ctx.close();
} catch (e) { bad++; console.log('FAIL exception', e && e.stack || e); }
await browser.close(); server.close();
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
