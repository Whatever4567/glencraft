// t260 / GLX-AMBBED (v1.2.260): place ambience beds (leaves, sea waves, stream, cave) and the old-wind ducking under GLX-WAMB.
// Static + Node checks, then (unless STATIC_ONLY=1) a real-browser run on a phone-sized page.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import vm from 'node:vm';
import {fileURLToPath} from 'node:url'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8'), mod = fs.readFileSync(path.join(root, 'tools/glx-ambbeds.js'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
ok(/^1\.2\.\d+$/.test(ver) && +ver.split('.')[2] >= 260 && html.includes("const GAME_VERSION = '" + ver + "';"), 'version.json and GAME_VERSION agree (' + ver + ')');
ok(html.includes('<script id="glx-ambbeds">\n' + mod.trimEnd() + '\n</script>'), 'tools/glx-ambbeds.js is inlined verbatim');
const ns = html.indexOf('window.PATCH_NOTES = ['), n0 = html.indexOf('{"v": "v1.2.260"', ns), n1 = html.indexOf('"},', n0) + 3, note = html.slice(n0, n1);
ok(ns > 0 && n0 > 0, 'PATCH_NOTES has v1.2.260');
ok(!/haggis|food|sausage|pie\b|bread|meat|stew|soup|cake|tea\b|whisky|drink|\beat\b|\broll|bun\b|scone|jam\b/i.test(note) && /__noAmbBeds/.test(note) && /noambbeds/.test(note), '1.2.260 notes: no food words, name the off switches');
ok(/window\.__noAmbBeds/.test(mod) && /noambbeds\\b/.test(mod) && /getItem\('noAmbBeds'\) === '1'/.test(mod), 'off switches: window.__noAmbBeds, ?noambbeds, localStorage.noAmbBeds');
ok(!/createDynamicsCompressor|createConvolver|new AudioContext/.test(mod) && !/\.ogg|\.mp3|\.wav|data:audio|https?:\/\//.test(mod), 'no files, no new context, no convolver: all synthesised on the game context');
ok((mod.match(/mkNoise\(ctx, [0-9.]+/g) || []).length === 2 && /mkNoise\(ctx, 5\.3/.test(mod) && /mkNoise\(ctx, 3\.1/.test(mod) && /sr = 22050/.test(mod), 'two noise buffers, 5.3 s + 3.1 s stereo at 22.05 kHz (about 1.4 MB)');
// old code kept, guarded
const G = k2 => "(window.__ambDuckK ? window.__ambDuckK('" + k2 + "') : 1)";
ok(html.includes("h.gain.setTargetAtTime((window.__vac && __vac()) ? 0 : tgt * " + G('hush') + ", AC.currentTime, 0.6);"), 'GLX-C201 snow hush kept, ducked through __ambDuckK(hush)');
ok(html.includes("wind.g.gain.value = 0.22 * stormK * " + G('sand') + " * (0.7"), 'GLX-C243 storm wind kept, ducked through __ambDuckK(sand)');
ok(html.includes("wind.gain.setTargetAtTime((night ? 0.5 : 0.22 + Math.min(0.4, Math.max(0, (P.y - SEA) / 200))) * " + G('uks') + ", t, 2);"), 'GLX-UKS wind kept, ducked through __ambDuckK(uks)');
ok(/WIN\.__ambDuckK = k => \{ try \{ if \(U\.off \|\| WIN\.__noAmbBeds \|\| WIN\.__noAmbDuck \|\| !\(WIN\.__weatherAmb && WIN\.__weatherAmb\.oldQuiet\)\) return 1;/.test(mod) && mod.indexOf('WIN.__ambDuckK') > mod.indexOf('if (OFF) return;'), 'the duck is 1 unless the module is on and GLX-WAMB runs; with the off switch it is never defined');
// Node: the off switch path
for (const [q, lsv] of [['?noambbeds', null], ['', '1']]) { const sb = {window: {__weatherAmb: {oldQuiet: 1}}, location: {search: q}, performance, Math, Float32Array, Date, setTimeout, clearTimeout, setInterval, clearInterval};
  sb.window.localStorage = {getItem: () => lsv}; vm.createContext(sb); vm.runInContext(mod, sb); ok(sb.window.__ambBeds.off === 1 && !sb.window.__ambDuckK && !sb.window.__ambBeds.iv, 'off via ' + (q || 'localStorage') + ': no loop, no duck'); }
if (process.env.STATIC_ONLY) { console.log('PASS', k, 'static checks'); process.exit(0); }

const PORT = Number(process.env.PORT || 14260);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg'};
const server = http.createServer((req, res) => { try { let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const file = path.normalize(path.join(root, p)); if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  const st = fs.statSync(file); res.writeHead(200, {'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store'}); fs.createReadStream(file).pipe(res); } catch (e) { res.writeHead(404); res.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const {default: pw} = await import('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js');
const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']});
const sleep = ms => new Promise(r => setTimeout(r, ms)); const errors = [];
const BASE = process.env.BASE || `http://127.0.0.1:${PORT}/game.html`;
async function world(q) { const ctx = await browser.newContext({viewport: {width: 915, height: 412}, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'});
  const page = await ctx.newPage(); page.setDefaultTimeout(300000); page.on('pageerror', e => errors.push(String(e && (e.stack || e.message) || e).slice(0, 300)));
  await page.addInitScript(() => { window.__forceSeed = 1; });
  await page.goto(`${BASE}?glen=1&nosw=1${q || ''}`, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => { try { return typeof texDone !== 'undefined' && texTotal > 0 && texDone >= texTotal && typeof screen !== 'undefined'; } catch (e) { return false; } });
  if (await page.locator('#playBtn').isVisible({timeout: 8000}).catch(() => false)) await page.click('#playBtn');
  await page.waitForSelector('[data-testid="world-create-tile"], #createGo'); const tile = page.locator('[data-testid="world-create-tile"]'); if (await tile.count() && await tile.first().isVisible().catch(() => false)) await tile.first().click();
  await page.waitForSelector('#createGo'); await page.click('#createGo');
  await page.waitForFunction(() => { try { return started && typeof chunkObjs !== 'undefined' && chunkObjs.size > 0 && !(window.__glenLoad && __glenLoad.held); } catch (e) { return false; } }); await sleep(2500);
  return page; }
// teleport next to a block type (leaves / sea water) found near the player's column tops
const goNear = (page, kind) => page.evaluate(kind => { const want = kind === 'leaves' ? (b => b === T.LEAVES || b === T.PINELEAVES || b === T.BIRCHLEAVES) : (b => b === T.WATER); const cx = Math.floor(P.x), cz = Math.floor(P.z);
  for (let r = 0; r < 160; r += 3) for (let a = 0; a < 24; a++) { const x = Math.floor(cx + Math.cos(a / 24 * 6.283) * r), z = Math.floor(cz + Math.sin(a / 24 * 6.283) * r); if (x < 4 || z < 4 || x >= W - 4 || z >= D - 4) continue;
    let t; try { t = colTop(x, z); } catch (_) { continue; } let hit = false; for (let yy = t - 1; yy <= t + 10 && !hit; yy++) hit = want(getB(x, yy, z)); if (hit) { if (kind === 'sea' && t > SEA + 1) continue; const x2 = kind === 'leaves' ? x + 2 : x; let y = kind === 'leaves' ? colTop(x2, z) : t; while (getB(x2, y, z) && y < H - 2) y++; P.x = x2 + 0.5; P.y = y + 1.6; P.z = z + 0.5; if (typeof VEL !== 'undefined') VEL.y = 0; return [x2, y, z]; } }
  return null; }, kind);
try {
  const page = await world('');
  const st = () => page.evaluate(() => __ambBeds.status());
  await page.waitForFunction(() => __ambBeds.status().scans >= 3, null, {timeout: 240000});
  { const s = await st(); ok(s.on === 1 && s.err === null && s.scanMs < 4, 'module on, scanning (' + s.scans + ' scans, worst ' + s.scanMs + ' ms)'); }
  const at = await goNear(page, 'leaves'); await sleep(4000); await page.waitForFunction(() => { const s = __ambBeds.status(); return s.S && s.S.leaves > 0.15; }, null, {timeout: 240000}).catch(() => {});
  { const s = await st(); ok(!at || s.S.leaves > 0.15, 'next to trees at ' + JSON.stringify(at) + ': leaves ' + (s.S && s.S.leaves.toFixed(2)) + ' (why "' + s.why + '", awake ' + s.awake + ', lv ' + JSON.stringify(s.lv) + ')'); }
  const sea = await goNear(page, 'sea'); await sleep(4000); await page.waitForFunction(() => { const s = __ambBeds.status(); return s.S && s.S.sea > 0.15; }, null, {timeout: 240000}).catch(() => {});
  { const s = await st(); ok(!sea || s.S.sea > 0.15, 'on the shore at ' + JSON.stringify(sea) + ': sea ' + (s.S && s.S.sea.toFixed(2)) + ', lv ' + JSON.stringify(s.lv)); }
  await page.evaluate(() => __ambBeds.force({leaves: 1, sea: 1, stream: 1, cave: 0, out: 1, shel: 0, rain: 0})); await page.waitForFunction(() => { const s = __ambBeds.status(); return s.awake === 1 && s.lv && s.lv.leaves > 0.005 && s.lv.stream > 0.05; }, null, {timeout: 240000});
  { const s = await st(); ok(s.awake === 1 && s.lv.sea > 0.1 && s.err === null, 'all beds playing when forced ' + JSON.stringify(s.lv)); }
  await page.evaluate(() => __ambBeds.force({out: 0.35, shel: 1})); await page.waitForFunction(() => __ambBeds.status().lv.occ < 3000, null, {timeout: 240000}); ok(true, 'indoors: the beds are muffled (low-pass ' + (await st()).lv.occ + ' Hz)');
  await page.evaluate(() => { __ambBeds.force(null); setWeather('heavy'); weather.pending = null; }); await page.waitForFunction(() => window.__weatherAmb && __weatherAmb.oldQuiet === 1, null, {timeout: 240000});
  { const d = await page.evaluate(() => [__ambDuckK('uks'), __ambDuckK('sand'), __ambDuckK('hush'), __ambBeds.ducks]); ok(d[0] === 0.45 && d[1] === 0.35 && d[2] === 0.3, 'weather ambience running: old winds ducked ' + JSON.stringify(d)); }
  await page.evaluate(() => { window.__noAmbDuck = 1; }); ok(await page.evaluate(() => __ambDuckK('uks')) === 1, 'window.__noAmbDuck gives the old winds back'); await page.evaluate(() => { delete window.__noAmbDuck; });
  await page.evaluate(() => { window.__sfx0 = SET.sfx; SET.sfx = 0; }); await page.waitForFunction(() => __ambBeds.status().why === 'sfx0', null, {timeout: 120000}); ok(true, 'SFX volume 0: beds gated (why sfx0)');
  await page.evaluate(() => { SET.sfx = window.__sfx0; }); 
  await page.evaluate(() => __ambBeds.disable()); ok(await page.evaluate(() => __ambBeds.on === 0 && __ambDuckK('uks') === 1), 'disable(): beds off, old winds full');
  await page.context().close();
  const p2 = await world('&noambbeds'); await sleep(3000); { const s = await p2.evaluate(() => ({off: __ambBeds.off, duck: typeof window.__ambDuckK, iv: !!__ambBeds.iv})); ok(s.off === 1 && s.duck === 'undefined' && !s.iv, '?noambbeds: module off, no duck ' + JSON.stringify(s)); }
  await p2.context().close();
  ok(errors.length === 0, 'no page errors ' + JSON.stringify(errors.slice(0, 2)));
  console.log('PASS', k, 'checks');
} catch (e) { console.error('FAIL', e && e.message || e, errors.slice(0, 3)); process.exitCode = 1; }
await browser.close(); server.close();
