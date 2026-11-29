// GLX-USERTEX1478 (v1.2.195) photo surfaces - headless browser checks (swiftshader).
// Run (box): flock /workspace/qa/headless.lock node tests/v1478-usertex-browser.mjs   env: PORT, PW, SETTLE
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 14782);
const PW = process.env.PW || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {default: pw} = await import(PW);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.wasm': 'application/wasm'};
const server = http.createServer((q, r) => { try { let p = decodeURIComponent((q.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } const d = fs.readFileSync(f); r.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); r.end(d); } catch (e) { r.writeHead(404); r.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const browser = await pw.chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage']});
const PHONE = {viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'};
const DESK = {viewport: {width: 1280, height: 720}, deviceScaleFactor: 1};
const KEYS = ['moss_block','cobblestone','house_brick','stone_bricks','blackstone','gravel','dirt','heather','lava','magma','flowstone','hmoss','hellrock'];
const KEEP = ['grass_top','grass_side','leaves','leaves_pine','glass','planks','log_side'];
const LOOSE = {heather: 90}; // new heather photo is still heather (purple flowers on green) but not the old magenta map
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

async function open(ctxOpt, init) {
  const ctx = await browser.newContext(ctxOpt); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' && !/Failed to load resource/.test(t)) || /shader error|WebGLProgram|ERROR: 0:/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
  if (init) await page.addInitScript(init);
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosw=1&t=${Date.now()}`, {waitUntil: 'domcontentloaded', timeout: 180000});
  await page.waitForFunction(() => { try { return texTotal > 0 && texDone >= texTotal; } catch (e) { return false; } }, null, {timeout: 180000});
  await page.waitForFunction(() => { try { return !!(window.__userTex && (__userTex.loaded || __userTex.off || window.__noUserTex)); } catch (e) { return false; } }, null, {timeout: 60000}).catch(() => {});
  await page.waitForTimeout(Number(process.env.SETTLE || 20000));
  return {ctx, page, errs};
}
const probe = page => page.evaluate(([KEYS, KEEP]) => {
  const cur = k => { const f = FACES; for (const id in f) { const v = f[id]; if (v !== k && !(Array.isArray(v) && v.includes(k))) continue; const mm = [].concat(BLOCK_MATS[id] || []); const i = Array.isArray(v) ? v.indexOf(k) : 0; const m = mm[i] || mm[0]; if (m && m.map && m.map.image) return {im: m.map.image, typ: m.type}; } const im = texCache[k] && texCache[k].image; return im ? {im, typ: null} : null; };
  const px = im => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 64, 64); return g.getImageData(0, 0, 64, 64).data; };
  const avg = d => { let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } const q = d.length / 4; return [r / q, gg / q, b / q].map(Math.round); };
  const o = {keys: {}, keep: {}};
  for (const k of KEYS) { const hit = cur(k); if (!hit) { o.keys[k] = null; continue; } const im = hit.im; o.keys[k] = {mark: im.__tp1478 || 0, b1459: im.__b1459 || 0, w: im.width, avg: avg(px(im)), typ: hit.typ}; }
  for (const k of KEEP) { const hit = cur(k); o.keep[k] = hit ? {mark: hit.im.__tp1478 || 0, avg: avg(px(hit.im))} : null; }
  o.leaves = (() => { const m = [].concat(BLOCK_MATS[T.LEAVES] || [])[0]; return m ? {transparent: !!m.transparent, alphaTest: m.alphaTest, opacity: m.opacity} : null; })();
  o.ut = window.__userTex ? {on: __userTex.on, off: __userTex.off || 0, err: __userTex.err, size: __userTex.size, low: __userTex.low, fights: __userTex.fights, painted: __userTex.painted, keys: __userTex.keys} : null;
  o.tp = window.__texPolish ? {on: __texPolish.on, err: __texPolish.err} : null;
  o.tp2 = window.__texPolish2 ? {on: __texPolish2.on, err: __texPolish2.err} : null;
  o.t1393 = window.__tex1393 ? {on: __tex1393.on, err: __tex1393.err} : null;
  o.brick = window.__brick1459 ? {on: __brick1459.on, nu: __brick1459.nu, tgt: __brick1459.tgt} : null;
  o.c265 = window.__c265 ? {w: __c265.w, l: __c265.l, err: __c265.err} : null;
  o.hasMossy = !!(typeof T !== 'undefined' && T.MOSSYCOBBLE);
  return o;
}, [KEYS, KEEP]);
const near = (a, b, t) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= t);

try {
  let {ctx, page, errs} = await open(PHONE, 'window.__noUserTex = 1');
  const ref = await probe(page);
  ok(errs.length === 0, 'phone off: no page/console errors ' + errs.join(' | '));
  ok(ref.ut && ref.ut.off === 1 && KEYS.every(k => ref.keys[k] && !ref.keys[k].mark), 'phone off: __noUserTex keeps every old map');
  ok(!ref.hasMossy, 'phone: game still has no T.MOSSYCOBBLE block');
  await ctx.close();

  ({ctx, page, errs} = await open(PHONE));
  let s = await probe(page);
  console.log('phone', JSON.stringify({ut: s.ut, brick: s.brick, c265: s.c265, keys: Object.fromEntries(KEYS.map(k => [k, s.keys[k] && {mark: s.keys[k].mark, w: s.keys[k].w, avg: s.keys[k].avg, typ: s.keys[k].typ}])), keep: Object.fromEntries(KEEP.map(k => [k, s.keep[k] && s.keep[k].avg]))}));
  ok(errs.length === 0, 'phone: no page/console errors ' + errs.join(' | '));
  ok(s.ut && s.ut.on === 1 && !s.ut.err && s.ut.size === 512 && s.ut.low === 1, 'phone: USERTEX1478 on, 512 px');
  for (const k of KEYS) ok(s.keys[k] && s.keys[k].mark === k && s.keys[k].w <= 512, 'phone: ' + k + ' photo-painted, ' + (s.keys[k] && s.keys[k].w) + ' px');
  for (const k of KEYS) {
    const tol = LOOSE[k] || 36;
    ok(near(s.keys[k].avg, ref.keys[k].avg, tol), 'colour family kept: ' + k + ' old ' + ref.keys[k].avg + ' new ' + s.keys[k].avg + ' (tol ' + tol + ')');
  }
  for (const k of KEEP) ok(s.keep[k] && !s.keep[k].mark && near(s.keep[k].avg, ref.keep[k].avg, 4), 'phone: ' + k + ' untouched (' + (s.keep[k] && s.keep[k].avg) + ' vs ' + (ref.keep[k] && ref.keep[k].avg) + ')');
  ok(s.keys.stone_bricks && s.keys.stone_bricks.b1459 === 1, 'phone: stone_bricks photo is marked so BRICK1459 will not retint it');
  ok(ref.brick && ref.brick.tgt, 'phone off: BRICK1459 still retints when the photo is off (' + (ref.brick && ref.brick.tgt) + ')');
  ok(!!s.brick, 'phone: BRICK1459 pack is still present');
  ok(s.leaves && ref.leaves && JSON.stringify(s.leaves) === JSON.stringify(ref.leaves), 'phone: leaves material unchanged ' + JSON.stringify(s.leaves));
  ok(s.c265 && !s.c265.err, 'phone: GLX-C265 lava/water flow pack is still present (no error; compile flags fire when lava is on screen)');
  ok(s.keys.lava && s.keys.lava.typ && /Basic/.test(s.keys.lava.typ), 'phone: lava still uses MeshBasicMaterial (' + (s.keys.lava && s.keys.lava.typ) + ')');
  ok(s.keys.magma && s.keys.magma.typ && /Basic/.test(s.keys.magma.typ), 'phone: magma still uses MeshBasicMaterial (unlit glow) (' + (s.keys.magma && s.keys.magma.typ) + ')');
  ok((s.ut.fights || 0) === 0 && Object.values(s.ut.painted || {}).every(v => v <= 8), 'phone: no tug-of-war ' + JSON.stringify(s.ut.painted));
  await page.evaluate(() => __userTex.set(0)); await page.waitForTimeout(3000);
  let s0 = await probe(page);
  ok(KEYS.every(k => s0.keys[k] && !s0.keys[k].mark), 'phone: __userTex.set(0) puts the old maps back');
  ok(KEYS.every(k => near(s0.keys[k].avg, ref.keys[k].avg, k === 'stone_bricks' ? 14 : 8)), 'phone: old maps back after set(0)' + KEYS.filter(k => !near(s0.keys[k].avg, ref.keys[k].avg, k === 'stone_bricks' ? 14 : 8)).map(k => ' ' + k + ' ' + (s0.keys[k] && s0.keys[k].avg) + ' vs ' + (ref.keys[k] && ref.keys[k].avg)).join(','));
  await page.evaluate(() => __userTex.set(1)); await page.waitForTimeout(2500);
  let s1 = await probe(page);
  ok(KEYS.every(k => s1.keys[k] && s1.keys[k].mark === k && near(s1.keys[k].avg, s.keys[k].avg, 6)), 'phone: __userTex.set(1) re-applies, same look');
  await page.evaluate(() => { try { localStorage.removeItem('glen_usertex'); } catch (e) {} });
  await ctx.close();

  ({ctx, page, errs} = await open(PHONE, "try{localStorage.setItem('glen_usertex','off')}catch(e){}"));
  s = await probe(page);
  ok(errs.length === 0 && s.ut && s.ut.off === 1 && KEYS.every(k => s.keys[k] && !s.keys[k].mark), 'phone: glen_usertex=off keeps every old map');
  await ctx.close();

  ({ctx, page, errs} = await open(PHONE, 'window.__noPhotoDirt = 1'));
  s = await probe(page);
  ok(errs.length === 0, 'phone dirt flag: no page/console errors ' + errs.join(' | '));
  ok(s.keys.dirt && !s.keys.dirt.mark, 'phone: __noPhotoDirt leaves dirt alone');
  ok(s.keep.grass_side && !s.keep.grass_side.mark && near(s.keep.grass_side.avg, ref.keep.grass_side.avg, 4), 'phone: grass_side unchanged when dirt photo is off');
  ok(KEYS.filter(k => k !== 'dirt').every(k => s.keys[k] && s.keys[k].mark === k), 'phone: other keys still painted when dirt is off');
  await ctx.close();

  ({ctx, page, errs} = await open(DESK));
  s = await probe(page);
  ok(errs.length === 0, 'desktop: no page/console errors ' + errs.join(' | '));
  ok(s.ut && s.ut.on === 1 && s.ut.size === 1024 && s.ut.low === 0, 'desktop: USERTEX1478 on, 1024 px');
  ok(KEYS.every(k => s.keys[k] && s.keys[k].mark === k), 'desktop: all 13 keys painted' + (KEYS.filter(k => !(s.keys[k] && s.keys[k].mark === k)).join(',') && ' missing: ' + KEYS.filter(k => !(s.keys[k] && s.keys[k].mark === k)).join(',')));
  ok(s.keep.grass_side && !s.keep.grass_side.mark, 'desktop: grass_side not painted');
  await ctx.close();
} catch (e) { bad++; console.log('FAIL exception', e && e.stack || e); }
await browser.close(); server.close();
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
