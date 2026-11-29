// Computed-style equivalence: every DOM element + one probe element per .ic-* icon class, main vs preview, phone mode.
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {join, extname} from 'node:path';
import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
const {chromium} = pkg;
const dirs = process.argv.slice(2, 4), PORT0 = +(process.env.PORT || 14700);
const browser = await chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage']});
const snap = async (dir, port) => {
  const srv = createServer((q, r) => { try { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const d = readFileSync(join(dir, p)); r.writeHead(200, {'Content-Type': extname(p) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream'}); r.end(d); } catch (e) { r.writeHead(404); r.end(); } }).listen(port, '127.0.0.1');
  const ctx = await browser.newContext({viewport: {width: 844, height: 390}, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'});
  const page = await ctx.newPage(); await page.goto(`http://127.0.0.1:${port}/index.html?nosw=1`, {waitUntil: 'load', timeout: 300000});
  await page.waitForFunction(() => typeof GAME_VERSION !== 'undefined', null, {timeout: 300000}); await page.waitForTimeout(8000);
  const r = await page.evaluate(() => {
    const keys = new Set(); for (const s of document.styleSheets) { try { for (const rule of s.cssRules) { const m = (rule.selectorText || '').match(/\.ic-[a-z0-9_]+/g); if (m) m.forEach(x => keys.add(x.slice(1))); } } catch (_) {} }
    const host = document.createElement('div'); host.className = 'rec'; document.body.appendChild(host); [...keys].sort().forEach(k => { const a = document.createElement('i'); a.className = 'ic ' + k; a.dataset.probe = k; document.body.appendChild(a); const b = a.cloneNode(); host.appendChild(b); });
    const out = []; const els = document.querySelectorAll('*'); let i = 0;
    for (const el of els) { if (el.tagName === 'STYLE' || el.tagName === 'SCRIPT') continue; const cs = getComputedStyle(el); const pr = []; for (let j = 0; j < cs.length; j++) { const p = cs[j]; pr.push(p + ':' + cs.getPropertyValue(p)); } pr.sort(); const s = pr.filter(x => !/^(transform|opacity|translate|offset-|--scroll)/.test(x)).join(';').replace(/127\.0\.0\.1:\d+/g, 'HOST');
      const path = (() => { const a = []; for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (e.id) { a.unshift('#' + e.id); break; } let k = 1; for (let q = e.previousElementSibling; q; q = q.previousElementSibling) if (q.tagName === e.tagName) k++; a.unshift(e.tagName + ':' + k); } return a.join('>'); })();
      out.push((el.dataset.probe ? 'probe:' + el.dataset.probe + (el.parentElement === host ? ':rec' : '') : path) + '|' + s); }
    return {n: out.length, sheets: document.styleSheets.length, out}; });
  await ctx.close(); srv.close(); return r;
};
const A = await snap(dirs[0], PORT0), B = await snap(dirs[1], PORT0 + 1);
const mapA = new Map(A.out.map(x => [x.split('|')[0], x])), mapB = new Map(B.out.map(x => [x.split('|')[0], x]));
let diff = 0, onlyA = [], onlyB = []; const ex = [];
for (const [k, v] of mapA) { if (!mapB.has(k)) { onlyA.push(k); continue; } const w = mapB.get(k); if (v !== w) { diff++; if (ex.length < 6) { const a = v.split('|')[1].split(';'), b = new Set(w.split('|')[1].split(';')); const sa = new Set(a); ex.push(k + ' A:' + a.filter(x => !b.has(x)).slice(0, 3).join(' ; ') + ' B:' + [...b].filter(x => !sa.has(x)).slice(0, 3).join(' ; ')); } } }
for (const k of mapB.keys()) if (!mapA.has(k)) onlyB.push(k);
const allEx = []; for (const [k, v] of mapA) { const w = mapB.get(k); if (w && v !== w) allEx.push(k); }
console.log('CSSDIFF', JSON.stringify({allDiffKeys: allEx.slice(0, 40), elementsA: A.n, elementsB: B.n, sheetsA: A.sheets, sheetsB: B.sheets, differing: diff, onlyA: onlyA.slice(0, 10), onlyB: onlyB.slice(0, 10), examples: ex}));
await browser.close();
