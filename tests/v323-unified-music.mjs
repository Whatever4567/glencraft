// GLX-UNIFIEDMUSIC (v1.2.323): the Soundtrack row (Glencraft / Calm / Classic / Happy Hardcore) is hidden and the main Glencraft soundtrack always plays.
// Off switches window.__noUnifiedMusic, ?nounifiedmusic, localStorage glen_nounifiedmusic restore the old row and modes. Old code and audio stay.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import {fileURLToPath} from 'node:url'; import {createRequire} from 'node:module'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
ok(html.includes('id="ostSeg"') && html.includes('data-ost="hardcore"') && html.includes("const OST_MODES = ['calm', 'classic', 'hardcore', 'album', 'main']"), 'old Soundtrack row and mode code are kept (nothing deleted)');
ok(html.includes('window.__noUnifiedMusic') && /\[\?&\]nounifiedmusic/.test(html) && html.includes("'glen_nounifiedmusic'"), 'off switches: window.__noUnifiedMusic, ?nounifiedmusic, localStorage glen_nounifiedmusic');
ok(html.includes('id="musVol"'), 'music volume slider is kept');
for (const f of fs.readdirSync(path.join(root, 'music/main-warm')).filter(f => f.endsWith('.ogg'))) ok(fs.statSync(path.join(root, 'music/main-warm', f)).size > 1e6, 'audio kept: music/main-warm/' + f);
const PW = process.env.PW_CORE || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const CH = process.env.CHROME || '/usr/bin/google-chrome';
if (!fs.existsSync(PW) || !fs.existsSync(CH)) { console.log('SKIP browser checks (no Playwright/Chrome)'); console.log('PASS', k); process.exit(0); }
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.json': 'application/json', '.webmanifest': 'application/manifest+json'};
const srv = http.createServer((q, r) => { let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isFile() === false) { r.writeHead(404); r.end(); return; } r.writeHead(200, {'content-type': types[path.extname(p)] || 'application/octet-stream'}); fs.createReadStream(p).pipe(r); });
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const port = srv.address().port;
const {chromium} = createRequire(import.meta.url)(PW);
const b = await chromium.launch({executablePath: CH, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
async function run(q, ls, init, waitSong = true) {
  const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = [], cerrs = [], music = new Set();
  await p.addInitScript(() => { try { localStorage.setItem('glen_set', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('glen_set') || '{}'), {soundtrack: 'hardcore'}))); localStorage.setItem('glen_mainost_mig', '1'); } catch (_) {} });
  if (ls) await p.addInitScript(kv => { try { localStorage.setItem(kv[0], kv[1]); } catch (_) {} }, ls);
  if (init) await p.addInitScript(init);
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') cerrs.push(m.text()); });
  p.on('request', r => { const u = r.url(); if (/\/music\/.*\.(ogg|mp3)(\?|$)/.test(u)) music.add(u.replace(/^https?:\/\/[^/]+\//, '').split('?')[0]); });
  await p.goto('http://127.0.0.1:' + port + '/game.html' + q, {waitUntil: 'load', timeout: 180000});
  await p.mouse.click(400, 300).catch(() => {}); if (waitSong) await p.waitForFunction(() => window.__mainOst && window.__mainOst.song, null, {timeout: +(process.env.WAITMS || 120000), polling: 500}).catch(() => {}); await p.waitForTimeout(5000);
  const st = await p.evaluate(() => { const au = [...document.querySelectorAll('audio')].map(a => ({src: (a.currentSrc || a.src || '').replace(/^https?:\/\/[^/]+\//, ''), paused: a.paused, t: +(a.currentTime||0).toFixed(1)})); const seg = document.getElementById('ostSeg'); const row = seg && (seg.closest('.set') || seg.parentNode); const cs = row && getComputedStyle(row);
    const U = window.__mainOst || {}; const a = U.players && U.players.M && U.players.M.a;
    return {audio: au, rowVisible: !!(row && !row.hidden && cs.display !== 'none' && cs.visibility !== 'hidden'), buttons: seg ? [...seg.querySelectorAll('button')].map(x => x.dataset.ost) : null,
      ost: window.__v1248 && __v1248.soundtrack && __v1248.soundtrack(), unified: window.__unifiedMusic && __unifiedMusic.on, song: U.song, src: a && a.src.split('/').pop(), songs: U.songs,
      saved: (() => { try { return JSON.parse(localStorage.getItem('glen_set') || '{}').soundtrack; } catch (_) { return null; } })(), vol: !!document.getElementById('musVol'), version: typeof GAME_VERSION !== 'undefined' ? GAME_VERSION : null}; });
  await ctx.close(); return {errs, cerrs, music: [...music], st};
}
try {
  if (process.env.ONLY && process.env.ONLY !== 'default') {} else {
  const d = await run('');
  console.log(JSON.stringify(d));
  ok(d.st.unified === 1 && d.st.rowVisible === false, 'default: Soundtrack row is hidden ' + JSON.stringify(d.st.buttons));
  ok(d.st.ost === 'main', 'default: a saved Happy Hardcore choice is overridden, soundtrack is main');
  ok(d.st.song === 'glencraft_theme' && /01_glencraft_theme_v4\.ogg/.test(d.st.src || ''), 'default: launch song is the Glencraft Theme v4 ' + d.st.src);
  ok(!d.music.some(u => /hardcore_remix/.test(u)), 'default: no Happy Hardcore audio loaded');
  ok(d.st.vol, 'default: music volume slider still present');
  ok(!d.st.audio.some(a => !a.paused && /highland_mist\.mp3|menu_theme\.ogg|hardcore/.test(a.src)), 'default: old music players (highland_mist.mp3, menu_theme) are not playing ' + JSON.stringify(d.st.audio));
  ok(d.errs.length === 0 && d.cerrs.length === 0, 'default: zero console/page errors ' + JSON.stringify([...d.errs, ...d.cerrs].slice(0, 3)));
  for (const [name, q, ls, init] of [['?nounifiedmusic', '?nounifiedmusic', null, null], ['localStorage glen_nounifiedmusic', '', ['glen_nounifiedmusic', '1'], null], ['window.__noUnifiedMusic', '', null, () => { window.__noUnifiedMusic = 1; }]]) {
    if (process.env.ONLY && process.env.ONLY !== name) continue;
    const o = await run(q, ls, init, false);
    console.log(name, JSON.stringify(o));
    ok(o.st.unified === 0 && o.st.rowVisible === true && o.st.buttons && o.st.buttons.includes('calm') && o.st.buttons.includes('classic') && o.st.buttons.includes('hardcore'), name + ': Soundtrack row is back with its choices ' + JSON.stringify(o.st.buttons));
    ok(o.st.ost === 'hardcore', name + ': the saved Happy Hardcore choice is honoured again (' + o.st.ost + ')');
    ok(o.errs.length === 0 && o.cerrs.length === 0, name + ': zero console/page errors ' + JSON.stringify([...o.errs, ...o.cerrs].slice(0, 3)));
  }
  }
} finally { await b.close(); srv.close(); }
console.log('PASS', k);
