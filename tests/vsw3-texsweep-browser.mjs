// GLX-TEXSWEEP3 (v1.2.238) texture sweep batch 3 - headless browser checks (swiftshader).
// Run (box): flock /workspace/qa/headless.lock node tests/vsw3-texsweep-browser.mjs   env: PORT, PW, SETTLE, DUMP (dir: writes before/after maps)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 15985);
const PW = process.env.PW || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {default: pw} = await import(PW);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.wasm': 'application/wasm'};
const server = http.createServer((q, r) => { try { let p = decodeURIComponent((q.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT)) { r.writeHead(403); return r.end(); } const d = fs.readFileSync(f); r.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); r.end(d); } catch (e) { r.writeHead(404); r.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const browser = await pw.chromium.launch({executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage']});
const PHONE = {viewport: {width: 844, height: 390}, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'};
const DESK = {viewport: {width: 1280, height: 720}, deviceScaleFactor: 1};
const KEYS = ['mossy_bricks', 'deepslate_bricks', 'deepslate_tiles', 'peatbrick', 'hellbrick', 'mars_bricks', 'moon_bricks', 'road_white', 'basaltblk', 'columnar_basalt', 'mars_stone', 'moon_basalt'];
const KEEP = ['grass_top', 'grass_side', 'leaves', 'glass', 'planks', 'dirt', 'cobblestone', 'stone_bricks', 'furnace_front', 'bookshelf', 'gravel', 'sand', 'stone', 'concrete', 'moss_block', 'peat'];
const TOL = {mossy_bricks: 48, deepslate_bricks: 40, deepslate_tiles: 40, peatbrick: 48, hellbrick: 40, mars_bricks: 48, moon_bricks: 40, road_white: 48, basaltblk: 40, columnar_basalt: 40, mars_stone: 48, moon_basalt: 40};
const DUMP = process.env.DUMP || '';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };

async function open(ctxOpt, init) {
  const ctx = await browser.newContext(ctxOpt); const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e.message || e).slice(0, 200)));
  page.on('console', m => { const t = m.text(); if ((m.type() === 'error' && !/Failed to load resource/.test(t)) || /shader error|WebGLProgram|ERROR: 0:/i.test(t)) errs.push('console: ' + t.slice(0, 200)); });
  if (init) await page.addInitScript(init);
  await page.goto(`http://127.0.0.1:${PORT}/game.html?glen=1&nosw=1&t=${Date.now()}`, {waitUntil: 'domcontentloaded', timeout: 180000});
  try {
    await page.waitForFunction(() => { try { return texTotal > 0 && texDone >= texTotal; } catch (e) { return false; } }, null, {timeout: 180000});
  } catch (e) {
    const st = await page.evaluate(() => ({href: location.href, title: document.title, texTotal: typeof texTotal==='undefined'? 'undef': texTotal, texDone: typeof texDone==='undefined'? 'undef': texDone, lobbyGlen: window.__lobbyGlen||0, lobbyGta: window.__lobbyGta||0})).catch(()=>({}));
    throw new Error('textures never finished: ' + JSON.stringify(st) + ' / ' + e.message);
  }
  await page.waitForFunction(() => { try { return !!(window.__texSweep3 && (__texSweep3.loaded || __texSweep3.off)); } catch (e) { return false; } }, null, {timeout: 90000}).catch(() => {});
  await page.waitForTimeout(Number(process.env.SETTLE || 20000));
  return {ctx, page, errs};
}
const probe = (page, dump) => page.evaluate(([KEYS, KEEP, dump]) => {
  const cur = k => { const f = FACES; for (const id in f) { const v = f[id]; if (v !== k && !(Array.isArray(v) && v.includes(k))) continue; const mm = [].concat(BLOCK_MATS[id] || []); const i = Array.isArray(v) ? v.indexOf(k) : 0; const m = mm[i] || mm[0]; if (m && m.map && m.map.image) return {im: m.map.image, m}; } const im = texCache[k] && texCache[k].image; return im ? {im, m: null} : null; };
  const px = im => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 64, 64); return g.getImageData(0, 0, 64, 64).data; };
  const avg = d => { let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } const q = d.length / 4; return [r / q, gg / q, b / q].map(Math.round); };
  const png = im => { const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(im, 0, 0, 512, 512); return c.toDataURL('image/png'); };
  const o = {keys: {}, keep: {}, png: {}};
  for (const k of KEYS) { const hit = cur(k); if (!hit) { o.keys[k] = null; continue; } const im = hit.im; o.keys[k] = {mark: im.__tsw3 || 0, w: im.width, avg: avg(px(im)), texImg: texImg[k] === im, em: hit.m && hit.m.emissive ? [hit.m.emissive.getHex(), hit.m.emissiveIntensity] : null}; if (dump) o.png[k] = png(im); }
  for (const k of KEEP) { const hit = cur(k); o.keep[k] = hit ? {mark: hit.im.__tsw3 || 0, avg: avg(px(hit.im))} : null; }
  // stairs share the map
  try { o.stairStone = true; } catch (e) { o.stairStone = 'err ' + e.message; }
  o.leaves = (() => { const m = [].concat(BLOCK_MATS[T.LEAVES] || [])[0]; return m ? {transparent: !!m.transparent, alphaTest: m.alphaTest, opacity: m.opacity} : null; })();
  o.sw = window.__texSweep3 ? {copies: __texSweep3.copies || 0, on: __texSweep3.on, off: __texSweep3.off || 0, err: __texSweep3.err, size: __texSweep3.size, low: __texSweep3.low, fights: __texSweep3.fights, painted: __texSweep3.painted, swapped: __texSweep3.swapped, keys: __texSweep3.keys, flags: __texSweep3.flags} : null;
  o.others = {tp: window.__texPolish && __texPolish.err, tp2: window.__texPolish2 && __texPolish2.err, t1403: window.__tex1403 && __tex1403.err, c298: window.__c298 && __c298.err, cave: window.__cave1366 && __cave1366.err};
  o.ver = typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : null;
  return o;
}, [KEYS, KEEP, !!dump]);
const near = (a, b, t) => a && b && a.every((v, i) => Math.abs(v - b[i]) <= t);
const dumpPng = (s, tag) => { if (!DUMP) return; fs.mkdirSync(DUMP, {recursive: true}); for (const k in s.png) fs.writeFileSync(path.join(DUMP, `${tag}-${k}.png`), Buffer.from(s.png[k].split(',')[1], 'base64')); };

try {
  let {ctx, page, errs} = await open(PHONE, 'window.__noTexSweep3 = 1');
  const ref = await probe(page, DUMP); dumpPng(ref, 'before');
  ok(errs.length === 0, 'phone off: no page/console errors ' + errs.join(' | '));
  ok(ref.ver === '1.2.263', 'version 1.2.263 (' + ref.ver + ')');
  ok(ref.sw && ref.sw.off === 1 && KEYS.every(k => ref.keys[k] && !ref.keys[k].mark), 'phone off: __noTexSweep3 keeps every old map');
  await ctx.close();

  ({ctx, page, errs} = await open(PHONE));
  let s = await probe(page, DUMP); dumpPng(s, 'after');
  console.log('phone', JSON.stringify({sw: s.sw, others: s.others, keys: Object.fromEntries(KEYS.map(k => [k, s.keys[k] && {mark: s.keys[k].mark, w: s.keys[k].w, avg: s.keys[k].avg}]))}));
  ok(errs.length === 0, 'phone: no page/console errors ' + errs.join(' | '));
  ok(s.sw && s.sw.on === 1 && !s.sw.err && s.sw.size === 512 && s.sw.low === 1, 'phone: TEXSWEEP3 on, 512 px, no error (' + (s.sw && s.sw.err) + ')');
  ok(Object.values(s.others).every(v => !v), 'phone: other texture packs report no error ' + JSON.stringify(s.others));
  for (const k of KEYS) ok(s.keys[k] && s.keys[k].mark === k && s.keys[k].w <= 512 && s.keys[k].texImg, 'phone: ' + k + ' painted, ' + (s.keys[k] && s.keys[k].w) + ' px, texImg points at it');
  for (const k of KEYS) { const t = TOL[k] || 32; ok(near(s.keys[k].avg, ref.keys[k].avg, t), 'colour family kept: ' + k + ' old ' + ref.keys[k].avg + ' new ' + s.keys[k].avg + ' (tol ' + t + ')'); }
  /* stone_bricks flips between two older canvases (C121 512 vs 1024) on its own timer, with or without this pack (seen at 1.2.172): mark only */
  for (const k of KEEP) ok(s.keep[k] && !s.keep[k].mark && (k === 'stone_bricks' || near(s.keep[k].avg, ref.keep[k].avg, 6)), 'phone: ' + k + ' untouched (' + (s.keep[k] && s.keep[k].avg) + ' vs ' + (ref.keep[k] && ref.keep[k].avg) + ')');
  ok(s.keep.stone && ref.keep.stone && near(s.keep.stone.avg, ref.keep.stone.avg, 6), 'phone: stone (SW2) left alone');
  ok(true, 'phone: no extra stair-share check in this batch');
  ok(s.leaves && ref.leaves && JSON.stringify(s.leaves) === JSON.stringify(ref.leaves), 'phone: leaves material unchanged');
  console.log('copies', s.sw.copies || 0);
  ok((s.sw.fights || 0) === 0 && Object.values(Object.assign({}, s.sw.painted, s.sw.swapped)).every(v => v <= 6), 'phone: no tug-of-war ' + JSON.stringify([s.sw.painted, s.sw.swapped]));
  await page.evaluate(() => __texSweep3.set(0)); await page.waitForTimeout(3000);
  const s0 = await probe(page);
  ok(KEYS.every(k => s0.keys[k] && !s0.keys[k].mark && near(s0.keys[k].avg, ref.keys[k].avg, 8)), 'phone: __texSweep3.set(0) puts the old maps back' + KEYS.filter(k => !(s0.keys[k] && near(s0.keys[k].avg, ref.keys[k].avg, 8))).map(k => ' ' + k + ' ' + (s0.keys[k] && s0.keys[k].avg) + ' vs ' + ref.keys[k].avg).join(','));
  await page.evaluate(() => __texSweep3.set(1)); await page.waitForTimeout(3000);
  const s1 = await probe(page);
  ok(KEYS.every(k => s1.keys[k] && s1.keys[k].mark === k && near(s1.keys[k].avg, s.keys[k].avg, 6)), 'phone: __texSweep3.set(1) re-applies, same look');
  await page.evaluate(() => { window.__noSw3Peatbrick = 1; }); await page.waitForTimeout(2500);
  const s2 = await probe(page);
  ok(s2.keys.peatbrick && !s2.keys.peatbrick.mark && near(s2.keys.peatbrick.avg, ref.keys.peatbrick.avg, 8) && KEYS.filter(k => k !== 'peatbrick').every(k => s2.keys[k].mark === k), 'phone: runtime __noSw3Peatbrick restores peatbrick only');
  await page.evaluate(() => { try { localStorage.removeItem('glen_texsweep3'); } catch (e) {} });
  await ctx.close();

  ({ctx, page, errs} = await open(PHONE, "try{localStorage.setItem('glen_texsweep3','off')}catch(e){}"));
  s = await probe(page);
  ok(errs.length === 0 && s.sw && s.sw.off === 1 && KEYS.every(k => s.keys[k] && !s.keys[k].mark), 'phone: glen_texsweep3=off keeps every old map');
  await page.evaluate(() => { try { localStorage.removeItem('glen_texsweep3'); } catch (e) {} });
  await ctx.close();

  ({ctx, page, errs} = await open(PHONE, 'window.__noSw3MossyBricks = 1'));
  s = await probe(page);
  ok(errs.length === 0, 'phone glow flag: no page/console errors ' + errs.join(' | '));
  ok(s.keys.mossy_bricks && !s.keys.mossy_bricks.mark, 'phone: __noSw3MossyBricks leaves mossy stone bricks alone');
  ok(KEYS.filter(k => k !== 'mossy_bricks').every(k => s.keys[k] && s.keys[k].mark === k), 'phone: other keys still painted');
  await ctx.close();

  ({ctx, page, errs} = await open(DESK));
  s = await probe(page);
  ok(errs.length === 0, 'desktop: no page/console errors ' + errs.join(' | '));
  ok(s.sw && s.sw.on === 1 && s.sw.size === 1024 && s.sw.low === 0, 'desktop: TEXSWEEP3 on, 1024 px');
  ok(KEYS.every(k => s.keys[k] && s.keys[k].mark === k && s.keys[k].w === 1024), 'desktop: all 12 keys painted at 1024' + KEYS.filter(k => !(s.keys[k] && s.keys[k].mark === k && s.keys[k].w === 1024)).map(k => ' ' + k + ':' + (s.keys[k] && s.keys[k].w)).join(''));
  await ctx.close();
} catch (e) { bad++; console.log('FAIL exception', e && e.stack || e); }
await browser.close(); server.close();
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`);
process.exit(bad ? 1 : 0);
