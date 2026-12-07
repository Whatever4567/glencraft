// t251 / GLX-WAMB round 2 (v1.2.251): no loud plinking drips in rain, soft unpitched drips, thunderstorms with their own voice, composed thunder.
// Static + Node generator checks, then (unless STATIC_ONLY=1) a real-browser run in a world with real game rain: which oscillators play.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import vm from 'node:vm';
import {fileURLToPath} from 'node:url'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8'), mod = fs.readFileSync(path.join(root, 'tools/glx-weatheramb.js'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
ok(/^1\.2\.\d+$/.test(ver) && +ver.split('.')[2] >= 251 && html.includes("const GAME_VERSION = '" + ver + "';"), 'version.json and GAME_VERSION agree (' + ver + ')');
ok(html.includes('<script id="glx-weatheramb">\n' + mod.trimEnd() + '\n</script>'), 'tools/glx-weatheramb.js is inlined verbatim in the game page');
const ns = html.indexOf('window.PATCH_NOTES = ['), n0 = html.indexOf('{"v": "v1.2.251"', ns), n1 = html.indexOf('"},', n0) + 3, note = html.slice(n0, n1);
ok(ns > 0 && n0 > 0 && html.indexOf('{"v"', ns) <= n0, 'PATCH_NOTES has v1.2.251 at the top');
ok(!/haggis|food|sausage|pie\b|bread|meat|stew|soup|cake|tea\b|whisky|drink|\beat\b|\broll|bun\b|scone|jam\b/i.test(note) && /__noWeatherAmb/.test(note) && /noweatheramb/.test(note) && /thunder/i.test(note) && /drip/i.test(note), '1.2.251 notes: no food words, mention drips, thunder and the off switches');
// ---- drips: unpitched, quiet, sparse ----
const dripSrc = mod.slice(mod.indexOf('    function drip(t, v)'), mod.indexOf('    // field crickets'));
ok(dripSrc.length > 200 && !/createOscillator/.test(dripSrc) && /createBufferSource/.test(dripSrc) && /'lowpass'/.test(dripSrc), 'the drip is a noise tap through a low-pass sweep: no oscillator, no tone');
const lvDrip = +/drip: ([0-9.]+),/.exec(mod)[1]; ok(lvDrip <= 0.07, 'drip level is ' + lvDrip + ' (round 1 was 0.13 with a much peakier sine: about 14 dB down at the peak, see qa/weather-amb/round2)');
ok(/E\.nextDrip \+= 0\.45 \+/.test(mod) && /\? 0 : 0\.5 \* Math\.pow\(clamp\(S\.wet/.test(mod) && /sm\(0\.45, 0\.95, sh\)/.test(mod), 'drips: at least 0.45 s apart, random, only after rain (fading with wet) or under shelter in rain');
ok(/patter: \(\) => genDrops\(32000, 3\.7, \{[^}]*plink: 0,[^}]*soft: 1/.test(mod) && /wash: \(\) => genDrops\(32000, 4\.3, \{[^}]*plink: 0, thud: 0,[^}]*soft: 1/.test(mod), 'rain textures have no pitched bubble plinks and no resonant thuds');
// ---- the old pitched rain drip of GLX-C241 ----
ok(html.includes("function drip(v) { try { const t = AC.currentTime + 0.01, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; const f = 900 + Math.random() * 900;"), 'the old GLX-C241 drip is still in the game (not deleted)');
ok(html.includes("if (!(window.__weatherAmb && window.__weatherAmb.oldQuiet)) drip(cov > 0.3 ? 1 : 0.5);") && mod.includes('U.oldQuiet = on ? 1 : 0') && mod.includes('U.oldQuiet = 0;'), 'the old drip is held back only while the module runs (oldQuiet), and given back by the off switches / disable()');
// ---- storm voice and composed thunder ----
ok(/S\.storm = stormK/.test(mod) && /'storm'/.test(mod) && /function stormUp\(\)/.test(mod) && /function stormDown\(\)/.test(mod), 'type storm gets its own eased storm factor and a lazily built storm voice');
ok(/gSheet/.test(mod) && /E\.nextS = t \+ 2 \+ R\(\) \* 3\.8/.test(mod) && /st\.sPan\.pan/.test(mod) && /S\.windPan/.test(mod) && /L\.rainPan/.test(mod), 'storm rain sheets surge every 2-6 s and are panned with windDir');
ok(/gRoar/.test(mod) && /howl2/.test(mod) && /gRum/.test(mod) && /gMut/.test(mod), 'storm wind roar + second howl, a constant far rumble bed and distant mutters');
const th = mod.slice(mod.indexOf('    E.thunder = (dist, when, o)'), mod.indexOf('    return E;\n  }\n  U.Engine'));
ok(/6\.5 \+ R\(\) \* 8\.5/.test(th) && /7\.5 \+ R\(\) \* 7/.test(th) && /onsetD = near \? 0\.1 \+ R\(\) \* 0\.2 : 0/.test(th) && /if \(near\) \{ \/\/ tearing crackle/.test(th) && !/rainB/.test(th) && /thB/.test(th), 'thunder: near = 100-300 ms crackle then boom then 6.5-15 s rumble; far has no crack; own bus (rain never ducks)');
ok(/swells\(rd, nsw/.test(th) && /setValueCurveAtTime/.test(th) && /R\(\)/.test(th) && !/Math\.random/.test(mod.slice(mod.indexOf('function Engine'), mod.indexOf('U.Engine = Engine'))), 'every strike draws its own seeded random swells, rates and offsets (no Math.random in the engine)');
ok(!/createDynamicsCompressor/.test(mod) && !/\.ogg|\.mp3|\.wav|data:audio|https?:\/\//.test(mod), 'no compressor and no audio files: all synthesised');
// ---- generators in Node: no pitched plinks in the new rain textures ----
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } }
function tonal(ch, sr) { const n = 1024, lo = Math.round(500 / sr * n), hi = Math.round(6000 / sr * n), pk = []; for (let i = 0; i + n < ch.length; i += 512) { const re = new Float64Array(n), im = new Float64Array(n); for (let j = 0; j < n; j++) re[j] = ch[i + j] * (0.5 - 0.5 * Math.cos(2 * Math.PI * j / n)); fft(re, im);
    const P = []; for (let b = lo; b < hi; b++) P.push(re[b] * re[b] + im[b] * im[b] + 1e-18); const s = P.slice().sort((a, b) => a - b); pk.push(10 * Math.log10(s[s.length - 1] / s[s.length >> 1])); } pk.sort((a, b) => a - b); return pk[Math.floor(pk.length * 0.99)]; }
{ const sb = {window: {}, location: {search: '?noweatheramb'}, performance, Math, Float32Array, Date, setTimeout, clearTimeout}; sb.window.localStorage = null; vm.createContext(sb); vm.runInContext(mod, sb);
  const U = sb.window.__weatherAmb; ok(U.off === 1 && U.ORDER.join() === 'pink,wash,patter,roof,grit,roll,crack', 'texture order: ' + U.ORDER.join(' '));
  for (const [a, b] of [['patter', 'patterR1'], ['wash', 'washR1']]) { const n = U.GEN[a](), o = U.GEN[b](); const tn = tonal(n.ch[0], n.sr), to = tonal(o.ch[0], o.sr); ok(tn < to - 3 && tn < 22, a + ': tonal peakiness p99 ' + tn.toFixed(1) + ' dB (round 1 texture ' + to.toFixed(1) + ' dB) - no plinks or bloops poking out'); }
  for (const key of ['roll', 'crack']) { const d = U.GEN[key](); let pk = 0, fin = true; for (const v of d.ch[0]) { if (!isFinite(v)) fin = false; pk = Math.max(pk, Math.abs(v)); } ok(fin && pk > 0.05 && pk <= 1, key + ' texture finite, peak ' + pk.toFixed(2)); } }
if (process.env.STATIC_ONLY) { console.log('PASS', k, 'static checks'); process.exit(0); }

const PORT = Number(process.env.PORT || 14251);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg'};
const server = http.createServer((req, res) => { try { let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const file = path.normalize(path.join(root, p)); if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  const st = fs.statSync(file); res.writeHead(200, {'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store'}); fs.createReadStream(file).pipe(res); } catch (e) { res.writeHead(404); res.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const {default: pw} = await import('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js');
const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']});
const sleep = ms => new Promise(r => setTimeout(r, ms)); const errors = [];
const dripLine = html.slice(0, html.indexOf("function drip(v) { try { const t = AC.currentTime + 0.01, o = AC.createOscillator()")).split('\n').length;   // line of the old c241 drip in game.html
async function world(q) { const ctx = await browser.newContext({viewport: {width: 915, height: 412}, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'});
  const page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', e => errors.push(String(e && (e.stack || e.message) || e).slice(0, 300)));
  await page.addInitScript(() => { window.__forceSeed = 1; window.__osc = []; const AC0 = window.AudioContext || window.webkitAudioContext, o0 = AC0.prototype.createOscillator; AC0.prototype.createOscillator = function () { try { window.__osc.push(new Error().stack.split('\n').slice(2, 5).join('|')); } catch (_) {} return o0.apply(this, arguments); }; });
  await page.goto(`http://127.0.0.1:${PORT}/game.html?glen=1&nosw=1${q || ''}`, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => { try { return typeof texDone !== 'undefined' && texTotal > 0 && texDone >= texTotal && typeof screen !== 'undefined'; } catch (e) { return false; } });
  if (await page.locator('#playBtn').isVisible({timeout: 8000}).catch(() => false)) await page.click('#playBtn');
  await page.waitForSelector('[data-testid="world-create-tile"], #createGo'); const tile = page.locator('[data-testid="world-create-tile"]'); if (await tile.count() && await tile.first().isVisible().catch(() => false)) await tile.first().click();
  await page.waitForSelector('#createGo'); await page.click('#createGo');
  await page.waitForFunction(() => { try { return started && typeof chunkObjs !== 'undefined' && chunkObjs.size > 0 && !(window.__glenLoad && __glenLoad.held); } catch (e) { return false; } }); await sleep(2500);
  // low ground, below the snow line, so the game's own weather is rain
  await page.evaluate(() => { let best = null; const cx = Math.floor(P.x), cz = Math.floor(P.z); for (let r = 0; r < 900 && !best; r += 12) for (let a = 0; a < 16 && !best; a++) { const x = Math.floor(cx + Math.cos(a) * r), z = Math.floor(cz + Math.sin(a) * r); if (x < 4 || z < 4 || x >= W - 4 || z >= D - 4) continue; try { const t = colTop(x, z); if (t > 40 && t < 62) best = [x, t, z]; } catch (_) {} } if (best) { P.x = best[0] + .5; P.y = best[1] + 2.5; P.z = best[2] + .5; if (typeof VEL !== 'undefined') VEL.y = 0; } });
  await sleep(3000); return page; }
const oldDrips = page => page.evaluate(n => window.__osc.filter(s => s.includes(':' + n + ':')).length, dripLine);
try {
  { const page = await world('&noweatheramb'); await page.evaluate(() => { setWeather('heavy'); weather.pending = null; }); await sleep(45000); const n = await oldDrips(page);
    ok(n >= 1, '?noweatheramb: the old GLX-C241 drip still plays in rain (' + n + ' in 45 s): the guard only applies while the module runs'); await page.context().close(); }
  const page = await world('');
  await page.waitForFunction(() => __weatherAmb.status().gen.length >= __weatherAmb.ORDER.length, null, {timeout: 180000});
  const st = () => page.evaluate(() => __weatherAmb.status());
  await page.evaluate(() => { window.__osc.length = 0; setWeather('heavy'); weather.pending = null; }); await sleep(45000);
  { const n = await oldDrips(page), s = await st(), all = await page.evaluate(() => window.__osc.slice()); ok(s.oldQuiet === 1 && n === 0, 'real game rain, 45 s: the old pitched drip never fired (' + n + '), oldQuiet ' + s.oldQuiet + ', all oscillators created: ' + all.length + ' (' + JSON.stringify(all.map(x => x.split('|')[0]).slice(0, 3)) + ')'); }
  ok((await st()).err === null, 'no module error in rain');
  // drips after rain: soft taps, no oscillators from this module
  await page.evaluate(() => { __weatherAmb.force({type: 'clear', night: false, wet: 0.9, nature: 0}); window.__osc.length = 0; }); const d0 = (await st()).n.drips;
  await page.waitForFunction(n => __weatherAmb.status().n.drips >= n + 3, d0, {timeout: 60000}); const osc2 = await page.evaluate(() => window.__osc.filter(s => /glx-weatheramb|:12\d\d\d\d:/.test(s) && /drip/.test(s)).length);
  ok(osc2 === 0, 'after-rain drips are noise taps: no oscillator drip (' + osc2 + ')');
  // the storm voice
  await page.evaluate(() => { __weatherAmb.force({type: 'storm', intensity: 1, wind: 0.7, wet: 0}); }); await page.waitForFunction(() => { const s = __weatherAmb.status(); return s.storm > 0.8 && s.stormLayers === 1; }, null, {timeout: 240000}); { const s = await st();
    ok(s.storm > 0.8 && s.stormLayers === 1 && s.S.type === 'rain', 'forced storm: storm factor ' + s.storm + ', storm voice built, rain beds on ' + JSON.stringify(s.lv)); }
  await page.evaluate(() => { window.__before = __weatherAmb.E.rainB.gain.value; __weatherAmb.thunder(30); __weatherAmb.thunder(300, 0.5); }); await sleep(1500); { const s = await st(), rb = await page.evaluate(() => [window.__before, __weatherAmb.E.rainB.gain.value]);
    ok(s.n.thunder >= 2 && s.lastTh && s.lastTh.near === false && s.lastTh.dur >= 7.5 && s.lastTh.dur <= 14.6 && rb[0] === 1 && rb[1] === 1, 'near + far strike played (far: ' + JSON.stringify(s.lastTh) + '), the rain bus stays at ' + rb[1]); }
  await page.evaluate(() => { __weatherAmb.thunder(25); }); await sleep(500); { const s = await st(); ok(s.lastTh.near === true && s.lastTh.dur >= 6.5 && s.lastTh.dur <= 15 && s.lastTh.onset >= 0.1 && s.lastTh.onset <= 0.3 && s.lastTh.swells >= 3, 'near strike: ' + JSON.stringify(s.lastTh)); }
  // the weatherState path: type storm
  await page.evaluate(() => { __weatherAmb.force(null); window.__weatherState = {type: 'storm', intensity: 0.9, wind: 0.6, windDir: 1.1, sheltered: false, snow: false}; }); await page.waitForFunction(() => __weatherAmb.status().src === 'weatherState' && __weatherAmb.status().storm > 0.6, null, {timeout: 240000}); { const s = await st(); ok(s.src === 'weatherState' && s.storm > 0.6 && s.stormLayers === 1, '__weatherState type storm drives the storm voice (storm ' + s.storm + ')'); }
  await page.evaluate(() => { window.__weatherState = {type: 'rain', intensity: 0.7, wind: 0.4, windDir: 0, sheltered: false, snow: false}; }); await page.waitForFunction(() => __weatherAmb.status().storm < 0.2, null, {timeout: 300000}); { const s = await st(); ok(s.storm < 0.2, 'back to plain rain: the storm voice eases away (storm ' + s.storm + ')'); }
  await page.evaluate(() => { delete window.__weatherState; });
  await page.evaluate(() => { __weatherAmb.disable(); }); { const s = await page.evaluate(() => ({q: __weatherAmb.oldQuiet, rb: __wx1222.RB_LEVEL})); ok(s.q === 0 && s.rb > 0.3, 'disable() gives the old drip and rain bus back ' + JSON.stringify(s)); }
  ok(errors.length === 0, 'no page errors ' + JSON.stringify(errors.slice(0, 2)));
  console.log('PASS', k, 'checks');
} catch (e) { console.error('FAIL', e && e.message || e, errors.slice(0, 3)); process.exitCode = 1; }
await browser.close(); server.close();
