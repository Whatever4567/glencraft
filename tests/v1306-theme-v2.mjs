// GLX-THEMEV2 (v1.2.312): song 1 plays the new master of the original recording at launch and in the shuffle.
// Static checks always run. Browser checks run when Playwright + Chrome are available (PW_CORE / CHROME env or the box defaults).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import {fileURLToPath} from 'node:url'; import {createRequire} from 'node:module'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
const mi = html.indexOf('<script id="glx-mainost">'), mod = html.slice(mi, html.indexOf('</script>', mi));
const v2 = path.join(root, 'music/main-warm/01_glencraft_theme_v2.ogg');
ok(fs.existsSync(v2) && fs.statSync(v2).size > 8e6 && fs.statSync(v2).size < 16e6 && fs.readFileSync(v2).subarray(0, 4).toString() === 'OggS', '01_glencraft_theme_v2.ogg is present, Ogg, 8-16 MB');
for (const f of ['music/main-warm/01_glencraft_theme.ogg', 'music/main-warm/01_glencraft_theme_up.ogg', 'music/menu_theme8c.ogg']) ok(fs.existsSync(path.join(root, f)), f + ' is kept');
ok(mod.includes("V2_FILE = '01_glencraft_theme_v2.ogg'") && mod.includes('WIN.__noThemeV2') && /\[\?&\]nothemev2/.test(mod) && mod.includes("'glen_nothemev2') === '1'"), 'off switch: window.__noThemeV2, ?nothemev2, localStorage glen_nothemev2');
ok(mod.includes("const M8 = !!(WIN.__menuTheme8On") && mod.includes("const TU = !!(WIN.__themeUpOn"), 'GLX-MENUTHEME8 and GLX-THEMEUP are opt-in (off by default), code kept');
/* v1.2.315: GLX-THEMEV3 plays on top of v2 by default; v2 is what plays with ?nothemev3.
   old: ok(mod.includes("(V2 ? V2_FILE : (TU ? TU_FILE : item.file))"), 'song 1 swaps to v2 by default; other songs unchanged'); */
/* v1.2.318: GLX-THEMEV4 plays on top of v3 and v2 by default. old: ok(mod.includes("(V2 ? (V3 ? V3_FILE : V2_FILE) : (TU ? TU_FILE : item.file))"), 'song 1 swaps to v2 (or v3 on top of it); other songs unchanged'); */
ok(mod.includes("(V2 ? (V3 ? (V4 ? V4_FILE : V3_FILE) : V2_FILE) : (TU ? TU_FILE : item.file))"), 'song 1 swaps to v2 (or v3/v4 on top of it); other songs unchanged');
ok((() => { try { new Function(mod.slice(mod.indexOf('>') + 1)); return true; } catch (_) { return false; } })(), 'GLX-MAINOST script parses');
/* v1.2.313 rain release: version moved on from 1.2.312, so check the version is 1.2.312 or later (same version in game.html + version.json) and the v1.2.312 patch note is kept.
   old: ok(html.includes("const GAME_VERSION = '1.2.312'") && /"v": "v1\.2\.312"/.test(html) && JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v === '1.2.312', 'version 1.2.312 with patch note'); */
{ const vj = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v; const vn = v => v.split('.').map(Number); const ge = (a, b) => { a = vn(a); b = vn(b); for (let i = 0; i < 3; i++) { if (a[i] !== b[i]) return a[i] > b[i]; } return true; }; ok(html.includes("const GAME_VERSION = '" + vj + "'") && /"v": "v1\.2\.312"/.test(html) && ge(vj, '1.2.312'), 'version 1.2.312 or later (matching game.html) with the v1.2.312 patch note kept'); }
const PW = process.env.PW_CORE || '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const CH = process.env.CHROME || '/usr/bin/google-chrome';
if (!fs.existsSync(PW) || !fs.existsSync(CH)) { console.log('SKIP browser checks (no Playwright/Chrome)'); console.log('PASS', k); process.exit(0); }
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.ogg': 'audio/ogg', '.png': 'image/png', '.css': 'text/css'};
const srv = http.createServer((q, r) => { let p = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { if (process.env.DEBUG) console.log('404', q.method, q.url); r.writeHead(404); r.end(); return; } r.writeHead(200, {'content-type': types[path.extname(p)] || 'application/octet-stream'}); fs.createReadStream(p).pipe(r); });
await new Promise(res => srv.listen(0, '127.0.0.1', res)); const port = srv.address().port;
const {chromium} = createRequire(import.meta.url)(PW);
const b = await chromium.launch({executablePath: CH, args: ['--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
async function run(q) {
  const p = await b.newPage(); const errs = [], music = new Set();
  p.on('pageerror', e => errs.push(String(e))); p.on('request', r => { const u = r.url(); if (/\.ogg(\?|$)/.test(u)) music.add(u.replace(/^https?:\/\/[^/]+\//, '').split('?')[0]); });
  await p.goto(`http://127.0.0.1:${port}/game.html${q}`, {waitUntil: 'load', timeout: 180000});
  await p.mouse.click(400, 300).catch(() => {}); await p.waitForFunction(() => window.__mainOst && window.__mainOst.song, null, {timeout: +(process.env.WAITMS || 150000), polling: 500}).catch(() => {}); await p.waitForTimeout(5000);
  const st = await p.evaluate(() => { const U = window.__mainOst || {}; return {v2: U.themeV2, m8: U.menu8, tu: U.themeUp, song: U.song, err: U.err}; });
  await p.close(); return {errs, music: [...music], st};
}
/* v1.2.315: the v2 default is checked with ?nothemev3 now (v3 is the default). old: const d = await run(''); */
const d = await run('?nothemev3');
ok(d.st.v2 === 1 && d.st.m8 === 0 && d.st.tu === 0 && d.st.song === 'glencraft_theme', '?nothemev3: v2 on, menu_theme8 and theme-up off, song 1 at launch ' + JSON.stringify(d.st) + ' ' + JSON.stringify(d.errs.slice(0, 3)));
ok(d.music.includes('music/main-warm/01_glencraft_theme_v2.ogg'), '?nothemev3 loads 01_glencraft_theme_v2.ogg');
ok(!d.music.some(u => /menu_theme8c\.ogg|01_glencraft_theme_up\.ogg|main-warm\/01_glencraft_theme\.ogg/.test(u)), '?nothemev3 loads neither menu_theme8c.ogg, 01_glencraft_theme_up.ogg nor the old song 1 file');
ok(d.errs.length === 0, '?nothemev3: zero page errors ' + JSON.stringify(d.errs.slice(0, 3)));
const o = await run('?nothemev2');
ok(o.st.v2 === 0 && o.music.includes('music/main-warm/01_glencraft_theme.ogg') && !o.music.some(u => /theme_v2|menu_theme8c|theme_up/.test(u)), '?nothemev2 plays the untouched 01_glencraft_theme.ogg');
ok(o.errs.length === 0, '?nothemev2: zero page errors ' + JSON.stringify(o.errs.slice(0, 3)));
await b.close(); srv.close();
console.log('PASS', k);
