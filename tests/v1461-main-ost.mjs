// t1461: Glencraft Main Soundtrack (GLX-MAINOST, 1.2.161). Static checks, then a real-browser run: title screen -> world.
// Needs music/main/*.ogg (run tools/audio-source/main-ost/apply_mainost.py first). STATIC_ONLY=1 skips the browser part.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, fs.existsSync(path.join(root, 'game.html')) ? 'game.html' : 'index.html')   /* since 1.2.227 the game lives in game.html; index.html is the lobby */, 'utf8');
let k = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
ok(html.includes("const GAME_VERSION = '" + ver + "';") && /^1\.2\.(16[1-9]|1[7-9]\d|2[0-9]\d)$/.test(ver), 'version.json and GAME_VERSION agree (' + ver + ')');
const mi = html.indexOf('<script id="glx-mainost">'), me = html.indexOf('</script>', mi), nx = html.indexOf('<script', mi + 10);
ok(mi > 0 && html.indexOf('<script id="glx-mainost">', mi + 1) < 0 && me > mi && me < nx, 'GLX-MAINOST is one properly closed script element');
const mod = html.slice(mi, me);
ok(mod.includes('window.__noMainOst') && mod.includes('__mainOstOff') && /nomainost/.test(html.slice(0, 4000))   /* 1.2.238 grew the lobby gate at the top */, 'kill switch: window.__noMainOst = 1 or ?nomainost (read in the first script)');
ok(html.includes('id="glx-mainost-early"') && html.indexOf('id="glx-mainost-early"') < html.indexOf('id="glx-menu1377"'), 'early flag script runs before the menu module');
ok(!/new AudioContext|decodeAudioData|createBufferSource/.test(mod.replace(/\/\*[\s\S]*?\*\//g, '')), 'streams with <audio> only: nothing is decoded into memory');
ok(!/createMediaElementSource|rainGain|__c132|__c216|__c243|menuHush/.test(mod.replace(/\/\*[\s\S]*?\*\//g, '').replace(/WIN\.__uks[^;]*;/g, '')), 'own <audio> path: no routing through GLX-MENUAMB1438 objects (__c132/__uks/__c216/__c243) or rainGain, no menuHush hook');
ok(/GAP_MIN = 180, GAP_MAX = 240/.test(mod), 'silence between songs is 180-240 s (3-4 minutes)');
const list = JSON.parse(mod.match(/\/\*MAIN_LIST\*\/(\[.*?\])\/\*END\*\//s)[1]);
ok(list.length === 11 && list.every(s => s.dur > 600), '11 songs, every one over 10 minutes: ' + list.map(s => Math.floor(s.dur / 60) + ':' + String(s.dur % 60).padStart(2, '0')).join(' '));
ok(list[0].id === 'glencraft_theme' && fs.existsSync(path.join(root, 'music/menu_theme.ogg')), 'song 1 is the extended launch theme; the original menu_theme files are still there');
for (const s of list) ok(fs.existsSync(path.join(root, 'music/main', s.file)), 'file present: music/main/' + s.file);
for (const f of ['cave_blue', 'cave_purple', 'cave_deep', 'cave_agartha', 'cave_hell']) ok(fs.existsSync(path.join(root, 'music/main', f + '.ogg')), 'cave piece present: ' + f);
ok(mod.includes('window.__noMainOstWarm') && /nomainostwarm/.test(mod) && mod.includes("music/main-warm/"), 'v1.2.203 warm remaster kill switch: window.__noMainOstWarm = 1 or ?nomainostwarm');
for (const s of list) ok(fs.existsSync(path.join(root, 'music/main-warm', s.file)), 'warm file present: music/main-warm/' + s.file);
for (const f of ['cave_blue', 'cave_purple', 'cave_deep', 'cave_agartha', 'cave_hell']) ok(fs.existsSync(path.join(root, 'music/main-warm', f + '.ogg')), 'warm cave piece present: ' + f);
ok(html.includes("OST_MODES = ['calm', 'classic', 'hardcore', 'album', 'main']") && html.includes('GLX-V126X-ALBUM') && html.includes('const CLASSIC_TRACKS'), 'old modes (Calm, Classic, Hardcore, Album) are all still in the file');
ok(html.includes('GLX-MENU1377') && html.includes("SRC_OGG = 'music/menu_theme.ogg'") && html.includes('GLX-MENUAMB1438'), 'menu theme and menu ambience code are untouched');
ok(html.includes('data-ost="main" data-testid="settings-ost-main">Glencraft<'), 'Settings > Soundtrack has a Glencraft button');
if (process.env.STATIC_ONLY) { console.log('PASS', k, 'static checks'); process.exit(0); }

const PORT = Number(process.env.PORT || 14611);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary'};
const server = http.createServer((req, res) => {
  try { let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html';
    const file = path.normalize(path.join(root, p)); if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
    const st = fs.statSync(file); const hdr = {'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes'};
    const rg = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (rg) { const a = rg[1] ? +rg[1] : 0, b = rg[2] ? +rg[2] : st.size - 1; res.writeHead(206, {...hdr, 'Content-Range': `bytes ${a}-${b}/${st.size}`, 'Content-Length': b - a + 1}); fs.createReadStream(file, {start: a, end: b}).pipe(res); return; }
    res.writeHead(200, {...hdr, 'Content-Length': st.size}); fs.createReadStream(file).pipe(res);
  } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end(String(e.message || e)); }
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const PLAYWRIGHT = '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {default: pw} = await import(PLAYWRIGHT);
const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']});
const errors = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const st = pg => pg.evaluate(() => __mainOst.status());
try {
  // ---- kill switch: the old behaviour is back, menu theme untouched ----
  { const pg = await browser.newPage({viewport: {width: 640, height: 400}}); pg.setDefaultTimeout(240000);
    await pg.goto(`http://127.0.0.1:${PORT}/index.html?nosw=1&nomainost`, {waitUntil: 'domcontentloaded'});
    await pg.waitForFunction(() => typeof screen !== 'undefined' && screen === 'title');
    await sleep(1500);
    const f = await pg.evaluate(() => ({off: __mainOst.off, noMenu: window.__noMenu1377 || 0, ost: __v1248.soundtrack(), btn: !!document.querySelector('#ostSeg [data-ost="main"]'), els: document.querySelectorAll('audio').length, menu: __menu1377.on}));
    ok(f.off === 1 && f.noMenu === 0 && f.ost === 'calm' && !f.btn, '?nomainost: module off, menu theme not disabled, Calm stays the mode, button hidden ' + JSON.stringify(f));
    await pg.close(); }

  // ---- launch: title screen plays song 1 ----
  const ctx = await browser.newContext({viewport: {width: 915, height: 412}, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'});
  const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  page.on('pageerror', e => { const s = String(e && (e.stack || e.message) || e).slice(0, 400); errors.push(s); console.log('PAGEERROR', s); });
  await page.addInitScript(() => { window.__forceSeed = 1; });
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosw=1`, {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => { try { return typeof texDone !== 'undefined' && texTotal > 0 && texDone >= texTotal && typeof screen !== 'undefined'; } catch (e) { return false; } });
  let r = await page.evaluate(() => ({on: __mainOst.on, noMenu: window.__noMenu1377, ost: __v1248.soundtrack(), mig: localStorage.getItem('glen_mainost_mig'), saved: JSON.parse(localStorage.getItem('glen_set') || '{}').soundtrack, btnOn: document.querySelector('#ostSeg [data-ost="main"]').classList.contains('on')}));
  ok(r.on === 1 && r.noMenu === 1 && r.ost === 'main' && r.mig === '1' && r.saved === 'main' && r.btnOn, 'fresh player: Glencraft is the default, the launch is handed over, button is highlighted ' + JSON.stringify(r));
  await page.waitForFunction(() => __mainOst.status().paused === false && __mainOst.status().t > 1.5, null, {timeout: 60000});
  let s1 = await st(page);
  ok(s1.song === 'glencraft_theme' && s1.zone === 'menu', 'song 1 (the launch theme) plays on the title screen: ' + JSON.stringify(s1));
  ok(await page.evaluate(() => !!(window.__menu1377 && __menu1377.off)), 'old menu theme module stayed off (no double music)');
  { const m = await page.evaluate(async () => { const A = window.__menuAmb1438, M = __mainOst.players.M; window.__elMark = M.a; const h0 = A ? A.hushes : -1, t0 = M.a.currentTime; await new Promise(r => setTimeout(r, 4600)); const st = __mainOst.status();
      return {amb: !!A && !!A.on, hushes: A ? A.hushes - h0 : 0, vol: st.vol, paused: st.paused, adv: M.a.currentTime - t0, started: typeof started !== 'undefined' && started}; });
    ok(!m.amb || (m.hushes >= 1 && m.started === false), 'menu ambience hush ran on the title screen (' + m.hushes + ' hushes)');
    ok(m.paused === false && m.vol > 0.3 && m.adv > 3.5, 'song 1 is NOT hushed by GLX-MENUAMB1438 on the title screen (vol ' + m.vol + ', advanced ' + m.adv.toFixed(1) + ' s in 4.6 s)'); }
  const els = await page.evaluate(() => [...document.querySelectorAll('audio')].length + __mainOst.players.M.a.readyState * 0);
  // ---- into the world: same song, same element, no restart ----
  await page.evaluate(() => { SET.music = 0.7; });
  await sleep(3000);
  const tBefore = (await st(page)).t;
  if (await page.locator('#playBtn').isVisible({timeout: 8000}).catch(() => false)) await page.click('#playBtn');
  await page.waitForSelector('[data-testid="world-create-tile"], #createGo');
  const tile = page.locator('[data-testid="world-create-tile"]');
  if (await tile.count() && await tile.first().isVisible().catch(() => false)) await tile.first().click();
  await page.waitForSelector('#createGo'); await page.click('#createGo');
  await page.waitForFunction(() => { try { return started && typeof chunkObjs !== 'undefined' && chunkObjs.size > 0 && !(window.__glenLoad && __glenLoad.held); } catch (e) { return false; } });
  await sleep(2500);
  let s2 = await st(page);
  ok(s2.song === 'glencraft_theme' && s2.t > tBefore && s2.paused === false && s2.zone === 'world', 'entering the world does not restart the music (t ' + tBefore + ' -> ' + s2.t + ', zone ' + s2.zone + ')');
  ok(await page.evaluate(() => __mainOst.players.M.a === window.__elMark && !__mainOst.players.M.a.paused), 'song 1 is the very same <audio> element after the world loaded (no restart, no stop)');
  const noOthers = await page.evaluate(() => ({mus: typeof mus === 'undefined' ? null : !!mus, album: !!(window.__v126x && __v126x.on)}));
  ok(noOthers.mus !== true, 'the calm bed is not running on top of it ' + JSON.stringify(noOthers));

  // ---- zones: caves, Nether, sand island hush it; it resumes where it left off ----
  const pos0 = (await st(page)).t;
  await page.evaluate(() => { __mainOst.forceZone = 'cave'; });
  await page.waitForFunction(() => __mainOst.status().paused === true, null, {timeout: 30000});
  let c = await st(page);
  ok(c.zone === 'cave' && c.paused === true && c.vol < 0.01, 'cave: the main soundtrack fades out and pauses (vol ' + c.vol + ')');
  await page.waitForFunction(() => __mainOst.status().cave && __mainOst.status().caveVol > 0.2, null, {timeout: 40000});
  c = await st(page);
  ok(/^cave_/.test(c.cave), 'cave music (own pieces) starts after a short silence: ' + c.cave);
  await page.waitForFunction(() => __mainOst.players.C.a.currentTime > 0.3, null, {timeout: 30000});
  const caveEl = await page.evaluate(() => { const a = __mainOst.players.C.a; return {paused: a.paused, t: a.currentTime, src: a.currentSrc.split('/').pop()}; });
  ok(caveEl.paused === false && caveEl.t > 0.3 && /\.ogg$/.test(caveEl.src), 'cave piece is really playing: ' + JSON.stringify(caveEl));
  await page.evaluate(() => { __mainOst.forceZone = 'nether'; });
  await page.waitForFunction(() => __mainOst.status().cave === 'cave_hell', null, {timeout: 70000});
  ok(true, 'Nether switches to its own piece (cave_hell) after a cross-fade');
  await page.evaluate(() => { __mainOst.forceZone = 'sand'; });
  await page.waitForFunction(() => !__mainOst.status().cave && __mainOst.players.C.vol <= 0.002, null, {timeout: 30000});
  let sd = await st(page);
  ok(sd.zone === 'sand' && sd.paused === true && !sd.cave, 'sand island: both main and cave pieces are silent so the desert tune owns it ' + JSON.stringify({zone: sd.zone, cave: sd.cave, paused: sd.paused}));
  await page.evaluate(() => { __mainOst.forceZone = null; });
  await page.waitForFunction(() => __mainOst.status().paused === false && __mainOst.status().vol > 0.3, null, {timeout: 40000});
  const back = await st(page);
  ok(back.song === 'glencraft_theme' && back.t >= pos0 && back.zone === 'world' && !back.cave, 'back in the open world it resumes the same song where it left off (t ' + pos0 + ' -> ' + back.t + ')');
  // ---- schedule: shuffle, no immediate repeats, silent gap ----
  const sched = await page.evaluate(async () => {
    const O = __mainOst, M = O.players.M; O.gapOverride = 1.5; const seq = [O.status().song]; const gaps = [];
    for (let i = 0; i < 24; i++) {
      M.a.dispatchEvent(new Event('ended'));
      gaps.push(O.status().state + '/' + O.status().song + '/' + O.status().gapLeft);
      const t0 = performance.now(); while (!O.status().song && performance.now() - t0 < 20000) await new Promise(r => setTimeout(r, 100));
      seq.push(O.status().song);
    }
    O.gapOverride = null; return {seq, gaps: gaps.slice(0, 3), plays: O.plays};
  });
  const seq = sched.seq;
  ok(seq.every(x => x) && seq.every((x, i) => i === 0 || x !== seq[i - 1]), 'shuffle: 25 songs in a row, never the same one twice in a row');
  ok(new Set(seq.slice(0, 11)).size === 11, 'the first eleven plays use all 11 songs (shuffle bag): ' + seq.slice(0, 11).join(','));
  ok(sched.gaps.every(g => g.startsWith('gap/null/')), 'after a song ends there is silence (gap) before the next: ' + sched.gaps.join(' '));
  // ---- ducking, slider, other modes ----
  const dk = await page.evaluate(async () => {
    window.__v1251 = window.__v1251 || {}; const real = __v1251.songOn; __v1251.songOn = 1; await new Promise(r => setTimeout(r, 4500)); const a = __mainOst.status().vol; __v1251.songOn = real;
    await new Promise(r => setTimeout(r, 5000)); const b = __mainOst.status().vol; SET.music = 0; await new Promise(r => setTimeout(r, 4500)); const c = __mainOst.players.M.a.paused; SET.music = 0.7; return {a, b, c};
  });
  ok(dk.a < 0.05 && dk.b > 0.9 && dk.c === true, 'pop star song ducks it, slider at 0 pauses it ' + JSON.stringify(dk));
  const sw = await page.evaluate(async () => { __v1248.setSoundtrack('classic'); await new Promise(r => setTimeout(r, 800)); const a = {src: !!__mainOst.players.M.a.getAttribute('src'), ost: __v1248.soundtrack()}; __v1248.setSoundtrack('main'); return a; });
  ok(sw.ost === 'classic' && sw.src === false, 'picking another soundtrack releases the main stream');
  const cost = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 200; i++) __mainOst.tick(); return (performance.now() - t) / 200; });
  ok(cost < 0.3, 'the 5-per-second tick is cheap (' + cost.toFixed(3) + ' ms)');
  const mine = errors.filter(e => !/Unexpected token '<'/.test(e));
  ok(mine.length === 0, 'no new page errors (' + errors.length + ' seen)');
} finally { await browser.close(); server.close(); }
console.log('PASS', k, 'checks');
