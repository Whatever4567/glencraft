// GLX-THEMEV4 (v1.2.318): song 1 plays the refined deeper-lead master (01_glencraft_theme_v4.ogg) by default; v3, v2 and the original stay and are reachable.
// Static checks always run. Browser checks run when Playwright + Chrome are available (PW_CORE / CHROME env or the box defaults).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import {fileURLToPath} from 'node:url'; import {createRequire} from 'node:module'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
const mi = html.indexOf('<script id="glx-mainost">'), mod = html.slice(mi, html.indexOf('<\/script>', mi));
const v4 = path.join(root, 'music/main-warm/01_glencraft_theme_v4.ogg');
ok(fs.existsSync(v4) && fs.statSync(v4).size > 8e6 && fs.statSync(v4).size < 16e6 && fs.readFileSync(v4).subarray(0, 4).toString() === 'OggS', '01_glencraft_theme_v4.ogg is present, Ogg, 8-16 MB');
for (const f of ['music/main-warm/01_glencraft_theme.ogg', 'music/main-warm/01_glencraft_theme_v2.ogg', 'music/main-warm/01_glencraft_theme_v3.ogg', 'music/main-warm/01_glencraft_theme_up.ogg', 'music/menu_theme8c.ogg']) ok(fs.existsSync(path.join(root, f)), f + ' is kept');
ok(mod.includes("V4_FILE = '01_glencraft_theme_v4.ogg'") && mod.includes('WIN.__noThemeV4') && /\[\?&\]nothemev4/.test(mod) && mod.includes("'glen_nothemev4') === '1'"), 'off switch: window.__noThemeV4, ?nothemev4, localStorage glen_nothemev4');
ok(mod.includes("V3_FILE = '01_glencraft_theme_v3.ogg'") && mod.includes('WIN.__noThemeV3') && mod.includes('WIN.__noThemeV2'), 'GLX-THEMEV3 and GLX-THEMEV2 code and off switches are kept');
ok(mod.includes('const V4 = V3 && !('), 'v4 only plays on top of v3 (the v3 off switch still gives v2, the v2 off switch the original)');
ok(mod.includes("(V2 ? (V3 ? (V4 ? V4_FILE : V3_FILE) : V2_FILE) : (TU ? TU_FILE : item.file))"), 'song 1: v4 by default, v3 when v4 is off, v2 when v3 is off, original when v2 is off; other songs unchanged');
ok((() => { try { new Function(mod.slice(mod.indexOf('>') + 1)); return true; } catch (_) { return false; } })(), 'GLX-MAINOST script parses');
{ const vj = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v; const vn = v => v.split('.').map(Number); const ge = (a, b) => { a = vn(a); b = vn(b); for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; } return true; }; ok(html.includes("const GAME_VERSION = '" + vj + "'") && /"v": "v1\.2\.318"/.test(html) && ge(vj, '1.2.318'), 'version 1.2.318 or later (matching game.html) with the v1.2.318 patch note kept'); }
ok(/## v1\.2\.318 Glencraft Theme refined deeper lead[\s\S]*Frankie Maxwell/.test(fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf8')), 'CREDITS.md has the v1.2.318 entry');
const PW = process.env.PW_CORE || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const CH = process.env.CHROME || '/usr/bin/google-chrome';
if (!fs.existsSync(PW) || !fs.existsSync(CH)) { console.log('SKIP browser checks (no Playwright/Chrome)'); console.log('PASS', k); process.exit(0); }
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.ogg': 'audio/ogg', '.png': 'image/png', '.css': 'text/css'};
const srv = http.createServer((q, r) => { let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); r.end(); return; } r.writeHead(200, {'content-type': types[path.extname(p)] || 'application/octet-stream'}); fs.createReadStream(p).pipe(r); });
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const port = srv.address().port;
const {chromium} = createRequire(import.meta.url)(PW);
const b = await chromium.launch({executablePath: CH, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
async function run(q, ls) {
  const ctx = await b.newContext(); const p = await ctx.newPage(); const errs = [], music = new Set();
  if (ls) await p.addInitScript(kv => { try { localStorage.setItem(kv[0], kv[1]); } catch (_) {} }, ls);
  p.on('pageerror', e => errs.push(String(e))); p.on('request', r => { const u = r.url(); if (/\.ogg(\?|$)/.test(u)) music.add(u.replace(/^https?:\/\/[^/]+\//, '').split('?')[0]); });
  await p.goto('http://127.0.0.1:' + port + '/game.html' + q, {waitUntil: 'load', timeout: 180000});
  await p.mouse.click(400, 300).catch(() => {}); await p.waitForFunction(() => window.__mainOst && window.__mainOst.song, null, {timeout: +(process.env.WAITMS || 150000), polling: 500}).catch(() => {}); await p.waitForTimeout(5000);
  const st = await p.evaluate(() => { const U = window.__mainOst || {}; const a = U.players && U.players.M && U.players.M.a; return {v2: U.themeV2, v3: U.themeV3, v4: U.themeV4, m8: U.menu8, tu: U.themeUp, song: U.song, src: a && a.src.split('/').pop(), paused: a && a.paused, t: a && +a.currentTime.toFixed(2), aerr: a && a.error && a.error.code}; });
  await ctx.close(); return {errs, music: [...music], st};
}
const T = 'music/main-warm/01_glencraft_theme';
const d = await run('');
ok(d.st.v4 === 1 && d.st.v3 === 1 && d.st.v2 === 1 && d.st.song === 'glencraft_theme', 'default: v4 on, song 1 at launch ' + JSON.stringify(d.st));
ok(d.music.includes(T + '_v4.ogg') && !d.music.some(u => /theme_v3|theme_v2|menu_theme8c|theme_up|main-warm\/01_glencraft_theme\.ogg/.test(u)), 'default loads only 01_glencraft_theme_v4.ogg');
ok(d.st.src === '01_glencraft_theme_v4.ogg' && !d.st.aerr && d.st.t > 0, 'default: the player is on 01_glencraft_theme_v4.ogg and advancing ' + JSON.stringify(d.st));
ok(d.errs.length === 0, 'default: zero page errors ' + JSON.stringify(d.errs.slice(0, 3)));
const o4 = await run('?nothemev4=1');
ok(o4.st.v4 === 0 && o4.st.v3 === 1 && o4.music.includes(T + '_v3.ogg') && !o4.music.some(u => /theme_v4/.test(u)), '?nothemev4=1 plays 01_glencraft_theme_v3.ogg');
ok(o4.errs.length === 0, '?nothemev4=1: zero page errors ' + JSON.stringify(o4.errs.slice(0, 3)));
const l4 = await run('', ['glen_nothemev4', '1']);
ok(l4.st.v4 === 0 && l4.music.includes(T + '_v3.ogg') && !l4.music.some(u => /theme_v4/.test(u)), "localStorage glen_nothemev4 = '1' plays 01_glencraft_theme_v3.ogg");
const o3 = await run('?nothemev3=1');
ok(o3.st.v4 === 0 && o3.st.v3 === 0 && o3.st.v2 === 1 && o3.music.includes(T + '_v2.ogg') && !o3.music.some(u => /theme_v3|theme_v4/.test(u)), '?nothemev3=1 still plays 01_glencraft_theme_v2.ogg');
ok(o3.errs.length === 0, '?nothemev3=1: zero page errors ' + JSON.stringify(o3.errs.slice(0, 3)));
const o2 = await run('?nothemev2=1');
ok(o2.st.v2 === 0 && o2.st.v3 === 0 && o2.st.v4 === 0 && o2.music.includes(T + '.ogg') && !o2.music.some(u => /theme_v2|theme_v3|theme_v4|menu_theme8c|theme_up/.test(u)), '?nothemev2=1 still plays the untouched 01_glencraft_theme.ogg');
ok(o2.errs.length === 0, '?nothemev2=1: zero page errors ' + JSON.stringify(o2.errs.slice(0, 3)));
await b.close(); srv.close();
console.log('PASS', k);
