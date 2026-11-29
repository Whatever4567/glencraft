// t1469: GLX-LAGHUB1469 - lag-fix index (window.__lagHub), debug overlay (?lagdebug / 5 taps on the version label),
// Smooth 30 (even 30 fps beat on phones/TVs with no preset) and Lite display (pixel ratio cap 1.25, no textures touched).
// Off: window.__noLagHub1469 / ?nolaghub1469 (all), __noSmooth30_1469 / ?nosmooth30, __noLiteDisp1469 / ?nolitedisp.
// Usage: node tests/v1469-laghub.mjs                 static + node simulation
//        node tests/v1469-laghub.mjs --browser [PORT] [OUTDIR]   adds a phone-mode headless run (needs Chrome + playwright-core)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'latin1');
let n = 0, fail = 0;
function ok(cond, msg) { n++; if (!cond) { fail++; console.error('FAIL', msg); } else console.log('ok', msg); }

/* ---------- static ---------- */
const TAG = '<script id="glx-lagHub1469">';
const bi = html.indexOf(TAG);
ok(bi > 0 && html.indexOf(TAG, bi + 1) < 0, 'GLX-LAGHUB1469 block is present once');
const be = html.indexOf('</script>', bi);
const next = html.indexOf('<script', bi + 10);
ok(be > bi && (next < 0 || be < next), 'the block is closed before any later script');
ok(html.lastIndexOf('<script') === bi || html.indexOf('<script', be) < 0, 'the block is the last script on the page (placed late)');
const src = html.slice(html.indexOf('\n', bi) + 1, be);
const rest = html.slice(0, bi) + html.slice(be);
for (const s of ['__noLagHub1469', 'nolaghub1469', '__noSmooth30_1469', 'nosmooth30', '__noLiteDisp1469', 'nolitedisp', 'lagdebug', 'verTag'])
  ok(src.includes(s), 'block handles ' + s);
ok(!/anisotropy|minFilter|magFilter|generateMipmaps|texImage|texSubImage|\.image\s*=|needsUpdate|\.map\s*=/.test(src), 'no texture, filter, anisotropy or image change anywhere in the block');
ok(!/__fpa|__vm\b|GRASS|grass\w*\s*\(|MAINOST|menuAmb|uiSfx|menuBird|spawnMob|MOB_CAP\s*=/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/'[^'\n]*'/g, "''")), 'code does not touch the FP rig, guns, grass, menu audio, soundtrack or mobs');
ok(!/\bdelete\b/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no deletes');
/* every registry flag and state object is real */
const reg = [...src.matchAll(/\['([A-Z0-9-]+)', '(\w+)', (\[[^\]]*\]|'[^']*'), '([^']*)', '((?:[^'\\]|\\.)*)'/g)].map(m => ({id: m[1], flags: [...m[3].matchAll(/'([^']*)'/g)].map(x => x[1]).filter(Boolean), st: m[4]}));
ok(reg.length >= 45, 'registry lists ' + reg.length + ' lag fixes (>= 45)');
const NEW = new Set(['__noSmooth30_1469', '__noLiteDisp1469']);
const badF = reg.flatMap(r => r.flags).filter(f => !NEW.has(f) && !rest.includes(f));
ok(badF.length === 0, 'every listed off switch exists in the game code' + (badF.length ? ': missing ' + badF.join(',') : ''));
const badS = reg.filter(r => r.st && !new RegExp('(window|WIN|G|W)\\.' + r.st + '\\s*=|var ' + r.st + '\\b').test(rest)).map(r => r.st);
ok(badS.length === 0, 'every state object is created by the game' + (badS.length ? ': missing ' + badS.join(',') : ''));
const doc = fs.existsSync(path.join(root, 'docs/LAG-MAP.md')) ? fs.readFileSync(path.join(root, 'docs/LAG-MAP.md'), 'utf8') : '';
ok(doc.length > 0, 'docs/LAG-MAP.md exists');
const notInDoc = reg.filter(r => !doc.includes(r.id)).map(r => r.id);
ok(notInDoc.length === 0, 'LAG-MAP.md covers every registry id' + (notInDoc.length ? ': missing ' + notInDoc.join(',') : ''));
ok(html.includes("if (PERF && (window.__noFps1414 || window.__noUncap1414) && now - last < 1000 / 30 - 4)"), 'game loop frame() is unchanged');
ok(html.includes('var perfGuard = {ema: 60, lowT: 0, step: 0};'), 'old phone guard is unchanged');

/* ---------- node simulation ---------- */
const PHONE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36';
const DESK_UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36';
function boot(o) {
  const store = Object.assign({}, o.store || {});
  let pr = o.pr || 1.5, resized = 0;
  const raf = [];
  const sb = {
    console: {info() {}, table() {}, log() {}}, performance: {now: () => sb.__t},
    __t: 0, touchMode: !!o.touch, requestAnimationFrame: cb => { raf.push(cb); return raf.length; },
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1,
    navigator: {userAgent: o.ua || PHONE_UA}, location: {search: o.search || ''},
    localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }},
    document: {body: null, addEventListener() {}, getElementById: () => null, createElement: () => ({style: {}, appendChild() {}, addEventListener() {}})},
    addEventListener() {},
    renderer: {getPixelRatio: () => pr, setPixelRatio: v => { pr = v; }, info: {render: {calls: 5, triangles: 99}}},
    resize: () => { resized++; },
    perfGuard: {ema: 60, lowT: 0, step: 0}, SET: {rdist: 3}, QUALITY: 'phone',
    __perf1286: {on: 1, hz: o.hz || 60, hzSamples: 1, prMax: o.prMax != null ? o.prMax : 1.5, prMin: 0.8},
    drawn: [], lightsDt: [],
  };
  sb.window = sb;
  Object.assign(sb, o.win || {});
  sb.frame = function (now) { sb.drawn.push(now); sb.requestAnimationFrame(sb.frame); };
  sb.updateLights = function (dt) { sb.lightsDt.push(dt); };
  vm.createContext(sb);
  vm.runInContext(src, sb);
  const H = sb.__lagHub;
  let T0 = 1000;
  const run = (hz, count, jit, dts) => {   /* vsync-driven: each vsync calls whatever rAF callbacks are queued */
    const vs = 1000 / hz; let t = T0; sb.drawn.length = 0; raf.length = 0;
    sb.requestAnimationFrame(sb.frame);
    for (let i = 0; i < (dts ? dts.length : count); i++) {
      t += dts ? dts[i] : vs + (jit ? (Math.sin(i * 12.9898) * jit) : 0); sb.__t = t;
      const q = raf.splice(0); for (const cb of q) cb(t);
    }
    T0 = t + 500;
    const iv = []; for (let i = 1; i < sb.drawn.length; i++) iv.push(sb.drawn[i] - sb.drawn[i - 1]);
    return iv;
  };
  return {sb, H, run, store, pr: () => pr, resized: () => resized};
}
const spread = iv => { const s = iv.slice(10).sort((a, b) => a - b); return [s[0], s[s.length - 1], s.length]; };
{
  const b = boot({touch: true});
  ok(b.H && b.H.on === 1 && b.H.count >= 45, 'hub boots, ' + (b.H && b.H.count) + ' fixes indexed');
  ok(b.H.smooth30.active === true && b.H.smooth30.why === 'phone/TV default', 'Smooth 30 on by default on a phone with no preset');
  ok(b.H.liteDisp.active === true && b.pr() === 1.25 && b.sb.__perf1286.prMax === 1.25, 'Lite display caps pixel ratio 1.5 -> 1.25 (and the governor max)');
  const iv = b.run(60, 600, 0.6); const [lo, hi, c] = spread(iv);
  ok(c >= 280 && c <= 292 && lo > 31 && hi < 35.5, `60 Hz: steady 30 fps, every interval ${lo.toFixed(1)}-${hi.toFixed(1)} ms (${c} frames)`);
  b.sb.__perf1286.hz = 120; const iv2 = b.run(120, 1200, 0.3); const [lo2, hi2, c2] = spread(iv2);
  ok(c2 >= 280 && lo2 > 31.5 && hi2 < 35, `120 Hz: every 4th vsync, ${lo2.toFixed(1)}-${hi2.toFixed(1)} ms`);
  b.sb.__perf1286.hz = 90; const iv3 = b.run(90, 900, 0.3); const [lo3, hi3] = spread(iv3);
  ok(lo3 > 31.5 && hi3 < 35, `90 Hz: every 3rd vsync, ${lo3.toFixed(1)}-${hi3.toFixed(1)} ms`);
  b.sb.__perf1286.hz = 50; const iv4 = b.run(50, 500, 0.3); const [lo4, hi4] = spread(iv4);
  ok(lo4 > 38 && hi4 < 42, `50 Hz: even 25 fps (every 2nd vsync), ${lo4.toFixed(1)}-${hi4.toFixed(1)} ms, no 20/40 alternation`);
  b.sb.__perf1286.hz = 60;
  /* a slow frame (missed vsync) must not cause a further skipped frame */
  const seq = []; for (let i = 0; i < 200; i++) seq.push(i % 37 === 5 ? 33.4 : i % 53 === 9 ? 50.1 : 16.7);
  const ivm = b.run(60, 0, 0, seq).slice(2); if (process.env.DBG) console.log(JSON.stringify(ivm.map(x => Math.round(x))));
  const stalls = seq.filter(x => x > 40).length;
  ok(ivm.every(x => x > 30 && x < 68) && ivm.filter(x => x > 52).length <= stalls, 'a missed vsync never causes an extra skipped frame (longest gap ' + Math.max(...ivm).toFixed(1) + ' ms = one 50 ms stall)');
  b.sb.perfGuard.lowT = 2.9; b.sb.updateLights(0.0334);
  ok(b.sb.perfGuard.lowT === 0 && b.sb.lightsDt.length === 1, 'old phone guard does not count the capped 30 fps as lag');
  b.sb.perfGuard.lowT = 1; b.sb.updateLights(0.06);
  ok(b.sb.perfGuard.lowT === 1, 'old phone guard still counts real lag (60 ms frames)');
  b.H.smooth30.set(false, true);
  const iv5 = b.run(60, 300, 0.3);
  ok(iv5.length > 290 && b.store.glen_smooth30 === 'off', 'overlay toggle: Smooth 30 off draws every vsync and is remembered');
  b.H.liteDisp.set(false, true);
  ok(b.pr() === 1.5 && b.sb.__perf1286.prMax === 1.5 && b.store.glen_litedisp === 'off', 'Lite display off restores pixel ratio 1.5 and the governor max');
  const l = b.H.list();
  ok(Array.isArray(l) && l.every(x => x.id && 'flag' in x && x.what && ['on', 'off', 'absent'].includes(x.state)), 'list() gives {id, flag, what, state} for every fix');
  const st = b.H.stats();
  ok(st && st.fixes === b.H.count && typeof st.fixesOn === 'number' && st.pr === 1.5, 'stats() reports fixes and pixel ratio');
}
{
  const b = boot({ua: DESK_UA, touch: false, pr: 2, prMax: 2});
  ok(b.H.smooth30.active === false && b.H.liteDisp.active === false && b.pr() === 2, 'desktop: Smooth 30 and Lite display stay off');
  const iv = b.run(60, 120, 0.3);
  ok(iv.length >= 115, 'desktop draws every vsync');
  ok(b.sb.frame.__lagHub1469 === undefined, 'desktop with the overlay closed: frame() is not even wrapped (zero cost)');
}
{
  const b = boot({touch: true, store: {glen_q: '4k'}});
  ok(!b.H.smooth30.active && !b.H.liteDisp.active, 'phone that picked a preset keeps its choice (both off)');
}
{
  const b = boot({touch: true, store: {glen_q: '4k', glen_smooth30: 'on'}});
  ok(b.H.smooth30.active, 'player can switch Smooth 30 on from the overlay even with a preset');
}
{
  const b = boot({touch: true, search: '?nosmooth30&nolitedisp'});
  ok(!b.H.smooth30.active && !b.H.liteDisp.active && b.pr() === 1.5, '?nosmooth30 and ?nolitedisp switch them off');
  const b2 = boot({touch: true, win: {__noSmooth30_1469: 1, __noLiteDisp1469: 1}});
  ok(!b2.H.smooth30.active && !b2.H.liteDisp.active, 'window flags switch them off');
}
{
  const b = boot({touch: true, win: {__noLagHub1469: 1}});
  ok(b.H.off === 1 && !b.H.list && b.pr() === 1.5 && b.sb.frame.__lagHub1469 === undefined, 'window.__noLagHub1469: nothing installed, nothing changed');
  const b2 = boot({touch: true, search: '?nolaghub1469'});
  ok(b2.H.off === 1 && b2.pr() === 1.5, '?nolaghub1469 turns it all off');
}

/* ---------- headless phone run ---------- */
if (process.argv.includes('--browser')) {
  const ai = process.argv.indexOf('--browser');
  const PORT = Number(process.argv[ai + 1]) || 14750;
  const OUT = process.argv[ai + 2] || '/tmp';
  const {createServer} = await import('node:http');
  const pw = (await import('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js')).default;
  const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.bin': 'application/octet-stream', '.css': 'text/css', '.svg': 'image/svg+xml'};
  const server = createServer((req, res) => { try { let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(root, p); if (!f.startsWith(root)) { res.writeHead(403); return res.end(); } const d = fs.readFileSync(f); res.writeHead(200, {'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); res.end(d); } catch (e) { res.writeHead(404); res.end(); } });
  await new Promise(r => server.listen(PORT, '127.0.0.1', r));
  const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage']});
  const phone = {viewport: {width: 844, height: 390}, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: PHONE_UA};
  const errs = [];
  const watch = (pg, tag) => { pg.on('pageerror', e => errs.push(tag + ': ' + String(e && e.message || e).slice(0, 200))); };
  const base = `http://127.0.0.1:${PORT}/index.html?nosw=1`;
  const bench = (pg, on) => pg.evaluate(async on => {
    __lagHub.smooth30.set(on); await new Promise(r => setTimeout(r, 1200)); __lagHub.capture(true); await new Promise(r => setTimeout(r, 8000)); const c = __lagHub.capture(false) || [];
    const t = [], j = []; for (let i = 0; i < c.length; i += 2) { t.push(c[i]); j.push(c[i + 1]); } const iv = []; for (let i = 1; i < t.length; i++) iv.push(t[i] - t[i - 1]);
    const q = (a, p) => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return +b[Math.min(b.length - 1, Math.floor(b.length * p))].toFixed(1); };
    const secs = t.length > 1 ? (t[t.length - 1] - t[0]) / 1000 : 1;
    return {s30: on, fps: +(t.length / secs).toFixed(1), ft50: q(iv, 0.5), ft95: q(iv, 0.95), spread: +(q(iv, 0.95) - q(iv, 0.5)).toFixed(1), js95: q(j, 0.95), cpuMsPerS: +(j.reduce((s, x) => s + x, 0) / secs).toFixed(1)};
  }, on);
  const title = pg => pg.waitForFunction(() => typeof screen !== 'undefined' && screen === 'title', null, {timeout: 240000});
  try {
    /* A: phone title screen with ?lagdebug */
    const ctx = await browser.newContext(phone);
    const pg = await ctx.newPage(); watch(pg, 'A');
    await pg.goto(base + '&lagdebug', {waitUntil: 'domcontentloaded', timeout: 240000});
    await title(pg); await pg.waitForTimeout(2500);
    const a = await pg.evaluate(() => ({on: __lagHub.on, n: __lagHub.count, s30: __lagHub.smooth30.active, ld: __lagHub.liteDisp.state(), vis: !!document.getElementById('lagHub1469'), txt: (document.getElementById('lagHub1469') || {}).textContent || '', st: __lagHub.stats(), absent: __lagHub.list().filter(x => x.state === 'absent').map(x => x.id)}));
    console.log('A', JSON.stringify(a).slice(0, 900));
    ok(a.on === 1 && a.n >= 45, 'browser: hub on, ' + a.n + ' fixes');
    ok(a.vis && /fps/.test(a.txt) && /fixes on \d+\/\d+/.test(a.txt), 'browser: ?lagdebug shows the overlay with fps and fixes');
    ok(a.s30 === true, 'browser: Smooth 30 on for a phone with no preset');
    ok(a.ld.active && a.ld.pr <= 1.25, 'browser: Lite display pixel ratio ' + a.ld.pr + ' (cap 1.25; DPR 2 phone)');
    await pg.screenshot({path: path.join(OUT, 'laghub-overlay-title.png')});
    await pg.evaluate(() => __lagHub.hide());
    const tOn = await bench(pg, true), tOff = await bench(pg, false); await pg.evaluate(() => __lagHub.smooth30.set(true));
    console.log('PACE title', JSON.stringify(tOn), JSON.stringify(tOff));
    ok(tOn.spread <= tOff.spread + 2 || tOn.spread <= 4, `browser: title screen pacing with Smooth 30 is even (p95-p50 ${tOn.spread} ms on vs ${tOff.spread} ms off; ${tOn.fps} vs ${tOff.fps} fps)`);
    /* 5 taps on the version label toggle it */
    await pg.evaluate(() => __lagHub.hide());
    const r = await pg.evaluate(() => { const v = document.getElementById('verTag'); const b = v.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    for (let i = 0; i < 5; i++) { await pg.touchscreen.tap(r[0], r[1]); await pg.waitForTimeout(120); }
    ok(await pg.evaluate(() => !!document.getElementById('lagHub1469')), 'browser: 5 taps on the version label open the overlay');
    await ctx.close();
    /* B: old save made with the hub off, then loaded with the hub on */
    const ctx2 = await browser.newContext(phone);
    const pb = await ctx2.newPage(); watch(pb, 'B');
    await pb.goto(base + '&nolaghub1469', {waitUntil: 'domcontentloaded', timeout: 240000});
    await title(pb);
    ok(await pb.evaluate(() => __lagHub.off === 1 && !document.getElementById('lagHub1469')), 'browser: ?nolaghub1469 leaves nothing installed');
    await pb.evaluate(() => { try { document.getElementById('worldName').value = 'LagHubOld'; } catch (_) {} newMode = 'survival'; createWorld(); });
    await pb.waitForFunction(() => started && screen !== 'loading', null, {timeout: 900000, polling: 1000});
    await pb.waitForTimeout(4000);
    const saved = await pb.evaluate(async () => { P.x += 0.5; const p = [+P.x.toFixed(2), +P.z.toFixed(2)]; const okS = saveWorld(true); await new Promise(r => setTimeout(r, 3000)); return {okS, p, id: current.id}; });
    ok(saved.okS, 'browser: an old-build (hub off) world was saved');
    await pb.goto(base, {waitUntil: 'domcontentloaded', timeout: 240000});
    await title(pb);
    await pb.evaluate(async () => { await worldsReady; const w = worldList().find(x => x.name === 'LagHubOld'); playWorld(w); });
    await pb.waitForFunction(() => started && screen !== 'loading', null, {timeout: 900000, polling: 1000});
    await pb.waitForTimeout(5000);
    const b = await pb.evaluate(() => ({id: current.id, p: [+P.x.toFixed(2), +P.z.toFixed(2)], s30: __lagHub.smooth30.active, drawn: __lagHub.smooth30.drawn, skipped: __lagHub.smooth30.skipped}));
    console.log('B', JSON.stringify(b), JSON.stringify(saved));
    ok(b.id === saved.id && Math.abs(b.p[0] - saved.p[0]) < 1.5 && Math.abs(b.p[1] - saved.p[1]) < 1.5, 'browser: the old save loads with the hub on, player where they were');
    ok(b.s30 && b.drawn > 20, 'browser: game loop keeps drawing in-world with Smooth 30 (' + b.drawn + ' drawn, ' + b.skipped + ' skipped)');
    /* touch look with Smooth 30 on: every move event still turns the camera by the full amount (input is not dropped) */
    try {
      const cdp = await ctx2.newCDPSession(pb);
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: 700, y: 150, id: 1}]});
      await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
      await pb.waitForTimeout(500);
      const z = await pb.evaluate(() => { const e = document.getElementById('lookZone'); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 20 ? {x: r.left + r.width * 0.5, y: r.top + r.height * 0.5, k: 0.0034 * SET.sens} : null; });
      if (z) {
        const swipe = async on => { await pb.evaluate(on => __lagHub.smooth30.set(on), on); await pb.waitForTimeout(400); const y0 = await pb.evaluate(() => P.yaw);
          await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: z.x, y: z.y, id: 2}]});
          for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: z.x + i * 6, y: z.y, id: 2}]}); await pb.waitForTimeout(7); }
          await pb.waitForTimeout(250);
          await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
          await pb.waitForTimeout(300); return await pb.evaluate(() => P.yaw) - y0; };
        const want = -72 * z.k, dOn = await swipe(true), dOff = await swipe(false), dOn2 = await swipe(true);
        console.log('LOOK yaw on', dOn.toFixed(4), 'off', dOff.toFixed(4), 'on2', dOn2.toFixed(4), 'want', want.toFixed(4));
        /* the first move only sets the start point, so a 12-move swipe turns by ~10 moves; what matters is on == off */
        ok(Math.abs(dOff) > Math.abs(want) * 0.6 && Math.abs(dOn - dOff) <= Math.abs(dOff) * 0.02 && Math.abs(dOn2 - dOff) <= Math.abs(dOff) * 0.02, 'browser: touch look turns the same with Smooth 30 on and off (' + dOn.toFixed(3) + ' / ' + dOn2.toFixed(3) + ' vs off ' + dOff.toFixed(3) + ' rad): no input dropped');
      } else console.log('LOOK zone not visible; touch look check skipped');
    } catch (e) { console.log('LOOK check error', String(e).slice(0, 160)); }
    const gOn = await bench(pb, true), gOff = await bench(pb, false); await pb.evaluate(() => __lagHub.smooth30.set(true));
    console.log('PACE game', JSON.stringify(gOn), JSON.stringify(gOff));
    /* same view, Lite display on vs off (drawing settings only) */
    const clip = {x: 211, y: 60, width: 422, height: 195};
    await pb.evaluate(() => { P.vx = 0; P.vz = 0; });
    const prOn = await pb.evaluate(() => renderer.getPixelRatio());
    await pb.screenshot({path: path.join(OUT, 'look-litedisp-on.png'), clip});
    await pb.evaluate(() => __lagHub.liteDisp.set(false)); await pb.waitForTimeout(1500);
    const prOff = await pb.evaluate(() => renderer.getPixelRatio());
    await pb.screenshot({path: path.join(OUT, 'look-litedisp-off.png'), clip});
    await pb.evaluate(() => __lagHub.liteDisp.set(true)); await pb.waitForTimeout(800);
    console.log('LOOK pr on', prOn, 'off', prOff);
    ok(prOn <= 1.25 && prOff > prOn, 'browser: Lite display toggles pixel ratio ' + prOff + ' -> ' + prOn + ' in-world');
    await pb.evaluate(() => __lagHub.show()); await pb.waitForTimeout(1600);
    await pb.screenshot({path: path.join(OUT, 'laghub-overlay-game.png')});
    await ctx2.close();
    ok(errs.length === 0, 'browser: no page errors' + (errs.length ? ' ' + JSON.stringify(errs.slice(0, 5)) : ''));
  } catch (e) { ok(false, 'browser run: ' + String(e && e.message || e).slice(0, 300)); }
  await browser.close(); server.close();
}
console.log(`${n - fail}/${n} passed`);
process.exit(fail ? 1 : 0);
