// t239 / GLX-WAMB (v1.2.239): weather ambience made in code. Static checks + the generators run in Node;
// then (unless STATIC_ONLY=1) a real-browser run in a world: rain, shelter, thunder, lightning event, snow, sand, mist, night insects, gates, off switch.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import vm from 'node:vm';
import {fileURLToPath} from 'node:url'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, fs.existsSync(path.join(root, 'game.html')) ? 'game.html' : 'index.html'), 'utf8');
const mod = fs.readFileSync(path.join(root, 'tools/glx-weatheramb.js'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };

ok(/^1\.2\.\d+$/.test(ver) && +ver.split('.')[2] >= 239 && html.includes("const GAME_VERSION = '" + ver + "';"), 'version.json and GAME_VERSION agree (' + ver + ')');
ok(html.includes('<script id="glx-weatheramb">\n' + mod.trimEnd() + '\n</script>'), 'tools/glx-weatheramb.js is inlined verbatim in the game page');
ok(mod.includes('WIN.__noWeatherAmb') && /noweatheramb/.test(mod) && mod.includes("getItem('noWeatherAmb') === '1'"), 'off switches: window.__noWeatherAmb, ?noweatheramb, localStorage.noWeatherAmb = 1');
ok(['U.force =', 'U.thunder =', 'U.status =', 'U.disable ='].every(s => mod.includes(s)), 'test helpers on window.__weatherAmb: force, thunder, status, disable');
ok(mod.includes('WIN.__weatherState') && mod.includes("'glencraft-lightning'") && mod.includes('WIN.__rainWet') && mod.includes('ws.windDir') && mod.includes('d / 340'), 'driven by GLX-RAIN1500: __weatherState (with windDir), the lightning event (distance / 340 s), __rainWet');
ok(/storm/.test(mod) && /sandstorm|sand\|dust/.test(mod) && /mist/.test(mod) && mod.includes('d < 80'), 'knows the RAIN1500 types (storm, sandstorm, mist) and the near / far split at 80 blocks');
ok(mod.includes("g('weather')") && mod.includes("g('rainCover')") && mod.includes('__snowWx') && mod.includes('__c243') && mod.includes("g('caveK')"), 'falls back to the game weather vars when RAIN1500 is absent');
ok(!/createDynamicsCompressor/.test(mod) && !/thB\.connect\(rainB|rainB\.gain\.setTarget|tgt\(rainB/.test(mod), 'no compressor and nothing turns the rain bus down for thunder (rain never ducks)');
ok(!/\.ogg|\.mp3|\.wav|data:audio|https?:\/\//.test(mod), 'no audio files or URLs: everything is synthesised');
ok(mod.includes("scrOn('scr-pick')") && mod.includes('__gta1524') && mod.includes("visibilityState === 'hidden'") && mod.includes("'sfx0'") && mod.includes("'paused'"), 'silent on menus, the pick screen, GlenTheftAuto, hidden tab, paused and SFX 0');
ok(mod.includes('W.RB_LEVEL = 0') && mod.includes('W.RB_LEVEL = rbOrig') && mod.includes('ro.disconnect()') && mod.includes('ro.connect(master)'), 'old rain bus is held at 0 (and given back) rather than deleted');
// the old sound code is all still there
ok(['GLX-WX1222', 'GLX-C216', 'GLX-C201', 'GLX-C243', 'GLX-UKS', 'GLX-BIRD1377', 'GLX-MENUAMB1438', 'rainGain = AC.createGain()', "case 'thunder':", 'Thunder crack 2B by Jud McCranie'].every(s => html.includes(s)), 'older rain, thunder, snow, desert, birds and menu-hush code is untouched');
ok(fs.existsSync(path.join(root, 'music/sand/afterheat.ogg')) && fs.existsSync(path.join(root, 'music/main/01_glencraft_theme.ogg')) && fs.existsSync(path.join(root, 'music/gta/firth_in_grey.ogg')), 'existing music files are not deleted');
const ns = html.indexOf('window.PATCH_NOTES = ['), n0 = html.indexOf('{"v":"v1.2.239"', ns), n1 = html.indexOf('},', n0) + 2, note = html.slice(n0, n1);
ok(ns > 0 && n0 > 0 && html.indexOf('{"v"', ns) <= n0, 'PATCH_NOTES has v1.2.239 at or near the top');
ok(!/haggis|food|sausage|pie\b|bread|meat|stew|soup|cake|tea\b|whisky|drink|\beat\b/i.test(note) && /__noWeatherAmb/.test(note) && /thunder/i.test(note) && /roof/i.test(note), '1.2.239 notes: no food words, mention thunder, the roof and the off switch');
// run the generators in Node: finite, small
{ const sb = {window: {}, location: {search: '?noweatheramb'}, performance, Math, Float32Array, Date, setTimeout, clearTimeout}; sb.window.localStorage = null; vm.createContext(sb); vm.runInContext(mod, sb);
  const U = sb.window.__weatherAmb; ok(U && U.off === 1 && typeof U.Engine === 'function' && !U.status, '?noweatheramb: module is off (no runtime), engine still available for previews');
  let tot = 0, big = 0; for (const key of U.ORDER) { const d = U.GEN[key](); let fin = true, pk = 0; for (const c of d.ch) for (let i = 0; i < c.length; i += 7) { if (!isFinite(c[i])) fin = false; pk = Math.max(pk, Math.abs(c[i])); } const b = d.ch.length * d.ch[0].length * 4; tot += b; big = Math.max(big, b);
    ok(fin && pk > 0.01 && pk <= 1, 'texture ' + key + ': finite, peak ' + pk.toFixed(2) + ', ' + (b / 1024 | 0) + ' KB at ' + d.sr + ' Hz'); }
  ok(tot < 7 * 1048576 && big < 1.3 * 1048576, 'all textures together ' + (tot / 1048576).toFixed(2) + ' MB (< 7 MB), biggest ' + (big / 1048576).toFixed(2) + ' MB'); }
if (process.env.STATIC_ONLY) { console.log('PASS', k, 'static checks'); process.exit(0); }

const PORT = Number(process.env.PORT || 14239);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg'};
const server = http.createServer((req, res) => { try { let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const file = path.normalize(path.join(root, p)); if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  const st = fs.statSync(file); res.writeHead(200, {'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store'}); fs.createReadStream(file).pipe(res); } catch (e) { res.writeHead(404); res.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const {default: pw} = await import('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js');
const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']});
const sleep = ms => new Promise(r => setTimeout(r, ms)); const errors = [];
async function world(q) { const ctx = await browser.newContext({viewport: {width: 915, height: 412}, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'});
  const page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', e => errors.push(String(e && (e.stack || e.message) || e).slice(0, 300)));
  await page.addInitScript(() => { window.__forceSeed = 1; });
  await page.goto(`http://127.0.0.1:${PORT}/game.html?glen=1&nosw=1${q || ''}`, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => { try { return typeof texDone !== 'undefined' && texTotal > 0 && texDone >= texTotal && typeof screen !== 'undefined'; } catch (e) { return false; } });
  if (await page.locator('#playBtn').isVisible({timeout: 8000}).catch(() => false)) await page.click('#playBtn');
  await page.waitForSelector('[data-testid="world-create-tile"], #createGo'); const tile = page.locator('[data-testid="world-create-tile"]'); if (await tile.count() && await tile.first().isVisible().catch(() => false)) await tile.first().click();
  await page.waitForSelector('#createGo'); await page.click('#createGo');
  await page.waitForFunction(() => { try { return started && typeof chunkObjs !== 'undefined' && chunkObjs.size > 0 && !(window.__glenLoad && __glenLoad.held); } catch (e) { return false; } }); await sleep(2500); return page; }
try {
  { const page = await world('&noweatheramb'); const r = await page.evaluate(() => ({off: __weatherAmb.off, st: !!__weatherAmb.status, rb: window.__wx1222 && __wx1222.RB_LEVEL}));
    ok(r.off === 1 && !r.st && r.rb > 0.3, '?noweatheramb: module off and the old rain bus keeps its level ' + JSON.stringify(r)); await page.context().close(); }
  const page = await world('');
  await page.waitForFunction(() => __weatherAmb.status().gen.length >= __weatherAmb.ORDER.length, null, {timeout: 180000});
  await page.evaluate(() => { const an = AC.createAnalyser(); an.fftSize = 2048; __weatherAmb.E.out.connect(an); window.__an = an; });
  const lvl = async () => { let m = -200; for (let i = 0; i < 6; i++) { m = Math.max(m, await page.evaluate(() => { const a = new Float32Array(2048); __an.getFloatTimeDomainData(a); let s = 0; for (const v of a) s += v * v; return 20 * Math.log10(Math.sqrt(s / a.length) + 1e-9); })); await sleep(200); } return +m.toFixed(1); };
  const st = () => page.evaluate(() => __weatherAmb.status());
  ok(await page.evaluate(() => __wx1222.RB_LEVEL === 0), 'in a world the old rain bus is held at 0');
  const tick = await page.evaluate(() => { const t0 = performance.now(); for (let i = 0; i < 100; i++) __weatherAmb.tick(); return (performance.now() - t0) / 100; });
  ok(tick < 1, 'one ambience tick costs ' + tick.toFixed(3) + ' ms');
  await page.evaluate(() => __weatherAmb.force({type: 'rain', intensity: 0.8})); await sleep(6000); const rain = await lvl(), s1 = await st();
  ok(rain > -60 && s1.S.type === 'rain' && s1.lv.pat > 0 && s1.awake === 1, 'rain plays (' + rain + ' dB) ' + JSON.stringify(s1.lv));
  await page.evaluate(() => __weatherAmb.thunder(30)); await sleep(300); const th = await lvl(); ok(th >= rain - 1, 'thunder adds on top, rain does not duck (' + rain + ' -> ' + th + ' dB)');
  await page.evaluate(() => { window.dispatchEvent(new CustomEvent('glencraft-lightning', {detail: {distance: 200, intensity: 0.8}})); playSound('thunder', 0.5); }); await sleep(300);
  const ev = await page.evaluate(() => ({ev: __weatherAmb.lastEv, sw: __weatherAmb.swallowed}));
  ok(ev.ev && Math.abs(ev.ev.delay - 200 / 340) < 0.01 && ev.sw >= 1, 'lightning event: thunder 200 / 340 s later, the game thunder call for it skipped ' + JSON.stringify(ev));
  await page.evaluate(() => { __weatherAmb.force(null); window.__weatherState = {type: 'rain', intensity: 0.7, wind: 0.4, windDir: 1, sheltered: true, snow: false}; }); await sleep(3000); const s2 = await st();
  ok(s2.src === 'weatherState' && s2.S.shel === 1 && s2.lv.roof > 0 && s2.lv.pat < s1.lv.pat, 'sheltered (from __weatherState): roof drumming, open drops softened ' + JSON.stringify(s2.lv));
  for (const [ty, key] of [['snow', 'howl'], ['sandstorm', 'grit']]) { await page.evaluate(t => { window.__weatherState = {type: t, intensity: 0.9, wind: 0.85, windDir: 2, sheltered: false, snow: t === 'snow'}; }, ty); await sleep(3500); const s = await st();
    ok(s.lv[key] > 0.005 && (await lvl()) > -65, ty + ': ' + key + ' layer plays ' + JSON.stringify(s.lv)); }
  await page.evaluate(() => { window.__weatherState = {type: 'mist', intensity: 0.6, wind: 0.1, windDir: 0, sheltered: false, snow: false}; }); await sleep(3000); { const sm = await st(), ws = await page.evaluate(() => JSON.stringify(window.__weatherState)); ok(sm.S.type === 'mist', 'mist is its own soft bed ' + JSON.stringify(sm.S) + ' src ' + sm.src + ' ws ' + ws + ' why ' + sm.why); }
  await page.evaluate(() => { delete window.__weatherState; __weatherAmb.force({type: 'clear', intensity: 0, wind: 0.1, night: true, wet: 0}); });
  await page.waitForFunction(() => __weatherAmb.status().n.chirps > 3, null, {timeout: 60000}); ok(true, 'clear night: crickets chirp (' + (await st()).n.chirps + ')');
  await page.evaluate(() => __weatherAmb.force({type: 'clear', night: false, wet: 0.9})); await page.waitForFunction(() => __weatherAmb.status().n.drips > 4, null, {timeout: 40000}); ok(true, 'drips after the rain while it is wet');
  await page.evaluate(() => { __weatherAmb.force({type: 'rain', intensity: 0.8, wet: 0}); paused = true; }); await sleep(2500); { const lv = await lvl(), sp = await st(); ok(lv < -100, 'paused: silent (' + lv + ' dB, why ' + sp.why + ', awake ' + sp.awake + ')'); } await page.evaluate(() => { paused = false; });
  await page.evaluate(() => { SET.sfx = 0; }); await sleep(2500); ok((await st()).why === 'sfx0' && (await lvl()) < -100, 'SFX volume 0: silent and asleep'); await page.evaluate(() => { SET.sfx = 0.8; });
  await page.evaluate(() => { started = false; }); await sleep(2500); ok((await st()).why === 'menu' && (await lvl()) < -100, 'menu (no world running): silent');
  await page.evaluate(() => { started = true; __weatherAmb.disable(); }); await sleep(800); ok(await page.evaluate(() => __wx1222.RB_LEVEL > 0.3 && window.__noWeatherAmb === 1), 'disable() hands the rain back to the old bus');
  ok(errors.length === 0, 'no page errors ' + JSON.stringify(errors.slice(0, 3)));
  console.log('PASS', k);
} finally { await browser.close(); server.close(); }
