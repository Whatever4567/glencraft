// GLX-PFOLEY (v1.2.285, Muzic): player foley. Static checks, the sound bank decoded in real Chrome, then (unless STATIC_ONLY=1)
// a real game world: walking / sprinting / jumping play the new foley and skip the old REAL_MAT step / jump / land, the off
// switches bring the old sounds back, and the cost per tick / per step is measured.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import {fileURLToPath} from 'node:url'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8'), mod = fs.readFileSync(path.join(root, 'tools/glx-playerfoley.js'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
ok(/^1\.2\.\d+$/.test(ver) && +ver.split('.')[2] >= 285 && html.includes("const GAME_VERSION = '" + ver + "';") && mod.includes("const VER = '" + ver + "';"), 'version.json, GAME_VERSION and the module agree (' + ver + ')');
ok(html.includes('<script id="glx-playerfoley">\n' + mod.trimEnd() + '\n</script>'), 'tools/glx-playerfoley.js is inlined verbatim in the game page');
const ns = html.indexOf('window.PATCH_NOTES = ['), n0 = html.indexOf('{"v": "v' + ver + '"', ns), note = html.slice(n0, html.indexOf('"},', n0) + 3);
ok(ns > 0 && n0 > 0 && html.indexOf('{"v"', ns) === n0, 'PATCH_NOTES has v' + ver + ' at the top');
ok(!/haggis|food|sausage|pie\b|bread|meat|stew|soup|cake|tea\b|whisky|drink|\beat\b|\broll|bun\b|scone|jam\b/i.test(note) && /noPlayerFoley/.test(note) && /footstep/i.test(note), 'patch note: no food words, mentions footsteps and the off switch');
ok(/__noPlayerFoley/.test(mod) && /noPlayerFoley\(=1/.test(mod) && /getItem\('noPlayerFoley'\) === '1'/.test(mod), 'off switches: window.__noPlayerFoley, ?noPlayerFoley=1, localStorage noPlayerFoley=1');
ok(html.includes("case 'step': realMat(t, m, out, 0.45, 0.32); break;") && html.includes("case 'jump': realMat(t, m, out, 0.4, 0.22)") && html.includes("sfx('step', sprinting ? .9 : .7,"), 'the old step / jump / land sounds are still in the game (not deleted)');
ok(/H\.on\('footstep'/.test(mod) && /H\.on\('land'/.test(mod) && /nowS\(\) - lastHookStep < 1\.0/.test(mod), 'hooks into __glxAniHooks footstep + land, falls back to the game step timer when no hook footsteps come');
ok(!/https?:\/\/|fetch\(|XMLHttpRequest/.test(mod.replace(/\/\*[\s\S]*?\*\//, '')), 'no network: the sound bank is embedded (works offline)');
const credits = fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf8');
ok(/GLX-PFOLEY/.test(credits) && /Fantozzi/.test(credits) && /Kenney/.test(credits) && /Corsica_S/.test(credits) && /rubberduck/.test(credits) && /CC0/.test(credits), 'CREDITS.md lists every CC0 source');
ok(fs.statSync(path.join(root, 'sfx/foley/foley_bank.ogg')).size < 200000, 'sound bank under 200 KB');

const PORT = Number(process.env.PORT || 14285);
const MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg'};
const server = http.createServer((req, res) => { try { let p = decodeURIComponent((req.url || '/').split('?')[0]); if (p === '/') p = '/index.html'; const file = path.normalize(path.join(root, p)); if (!file.startsWith(root)) { res.writeHead(403); res.end(); return; }
  const st = fs.statSync(file); res.writeHead(200, {'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store'}); fs.createReadStream(file).pipe(res); } catch (e) { res.writeHead(404); res.end(); } });
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
const {default: pw} = await import('/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js');
const browser = await pw.chromium.launch({executablePath: '/usr/bin/google-chrome', headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']});
const sleep = ms => new Promise(r => setTimeout(r, ms)); const errors = [];
try {
  // the bank decodes in Chrome and every surface has 6 takes
  { const page = await browser.newPage(); await page.setContent('<html></html>'); await page.evaluate(() => { window.__noPlayerFoley = 1; }); await page.addScriptTag({content: mod});
    const r = await page.evaluate(async () => { const U = window.__playerFoley, c = new OfflineAudioContext(1, 48000, 48000), b = await c.decodeAudioData(U.bankBytes()); const E = U.Engine(c, c.destination, {}); const f = {}; for (const k in E.families) f[k] = E.families[k].length; let end = 0; for (const k in U.map) end = Math.max(end, U.map[k][0] + U.map[k][1]); return {dur: b.duration, end, f, off: U.off}; });
    ok(r.off === 1 && r.dur >= r.end - 0.01, 'sound bank decodes in Chrome: ' + r.dur.toFixed(2) + ' s, segments end at ' + r.end.toFixed(2) + ' s; off switch leaves only the engine');
    ok(['grass', 'stone', 'wood', 'sand', 'snow', 'water'].every(s => r.f[s] >= 6) && r.f.cloth >= 4 && r.f.jingle >= 3 && r.f.bout >= 3 && r.f.bin >= 2 && r.f.eff >= 2 && r.f.heel >= 3 && r.f.landb >= 2, 'takes per family ' + JSON.stringify(r.f));
    await page.close(); }
  if (process.env.STATIC_ONLY) { console.log('PASS', k, 'static checks'); process.exit(0); }
  async function world(q) { const ctx = await browser.newContext({viewport: {width: 915, height: 412}, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36'});
    const page = await ctx.newPage(); page.setDefaultTimeout(240000); page.on('pageerror', e => errors.push(String(e && (e.stack || e.message) || e).slice(0, 300)));
    await page.addInitScript(() => { window.__forceSeed = 1; });
    await page.goto(`http://127.0.0.1:${PORT}/game.html?glen=1&nosw=1${q || ''}`, {waitUntil: 'domcontentloaded'});
    await page.waitForFunction(() => { try { return typeof texDone !== 'undefined' && texTotal > 0 && texDone >= texTotal && typeof screen !== 'undefined'; } catch (e) { return false; } });
    if (await page.locator('#playBtn').isVisible({timeout: 8000}).catch(() => false)) await page.click('#playBtn');
    await page.waitForSelector('[data-testid="world-create-tile"], #createGo'); const tile = page.locator('[data-testid="world-create-tile"]'); if (await tile.count() && await tile.first().isVisible().catch(() => false)) await tile.first().click();
    await page.waitForSelector('#createGo'); await page.click('#createGo');
    await page.waitForFunction(() => { try { return started && typeof chunkObjs !== 'undefined' && chunkObjs.size > 0 && !(window.__glenLoad && __glenLoad.held); } catch (e) { return false; } }); await sleep(2500);
    await page.waitForFunction(() => P.onGround, null, {timeout: 180000}); await sleep(1500);   // the spawn settles first (slow under software GL)
    await page.evaluate(() => { try { initAudio(); if (AC && AC.state !== 'running') AC.resume(); } catch (_) {}
      // count the old REAL_MAT step sounds (size 0.45 = step, 0.4 = jump, 1 = land) without changing them
      window.__oldN = {step: 0, jump: 0, land: 0}; const r0 = realMat; realMat = function (t, m, out, size) { if (size === 0.45) __oldN.step++; else if (size === 0.4) __oldN.jump++; else if (size === 1) __oldN.land++; return r0.apply(this, arguments); }; });
    return page; }
  // walk (turning every second so a wall never blocks us), optionally sprinting, then a few jumps
  async function walk(page, secs, sprint) { await page.evaluate(s => { keys.KeyW = true; if (s) sprintShift = true; window.__turn = setInterval(() => { P.yaw += 1.1; }, 1000); }, sprint); await sleep(secs * 1000);
    await page.evaluate(() => { keys.KeyW = false; sprintShift = false; clearInterval(window.__turn); }); }
  async function jumps(page, n) { for (let i = 0; i < n; i++) { await page.evaluate(() => { jumpReq = true; }); await sleep(1300); } }
  { const page = await world('&noPlayerFoley=1'); await walk(page, 12); await jumps(page, 2);
    const r = await page.evaluate(() => ({off: __playerFoley.off, wrapped: !!(playSound && playSound.__pfoley), old: __oldN}));
    ok(r.off === 1 && !r.wrapped && r.old.step >= 2 && r.old.jump >= 1, '?noPlayerFoley=1: module off, playSound untouched, the old sounds play (' + JSON.stringify(r.old) + ')');
    await page.context().close(); }
  const page = await world('');
  await page.waitForFunction(() => __playerFoley.status().ready === 1, null, {timeout: 60000});
  const st = () => page.evaluate(() => __playerFoley.status());
  { const s = await st(); ok(s.hooked === 1 && s.wrapped === 1 && s.err === null, 'module live: hooked to __glxAniHooks, playSound wrapped, bank decoded in ' + s.decodeMs + ' ms, max voices ' + s.maxVoices + (s.low ? ' (low-end)' : '')); }
  await page.evaluate(() => { __oldN.step = __oldN.jump = __oldN.land = 0; });
  await walk(page, 14, false);
  { const s = await st(), o = await page.evaluate(() => __oldN);
    ok(s.n.step >= 3 && o.step === 0 && s.n.swallowed >= 1, 'walking 14 s: ' + s.n.step + ' new footsteps (' + s.n.hookStep + ' from the gait hook, ' + s.n.fallbackStep + ' from the step timer), last ' + JSON.stringify(s.last) + ', old REAL_MAT steps ' + o.step + ', old calls skipped ' + s.n.swallowed); }
  await walk(page, 6, true); await jumps(page, 3);
  { const s = await st(), o = await page.evaluate(() => __oldN);
    ok(s.n.jump >= 2 && s.n.land >= 1 && o.jump === 0 && o.land === 0, 'sprint + jumps: ' + s.n.jump + ' jumps, ' + s.n.land + ' landings, old jump / land ' + o.jump + '/' + o.land + ', exertion ' + s.exert);
    ok(s.peakVoices <= s.maxVoices, 'voices never above the cap: peak ' + s.peakVoices + ' / ' + s.maxVoices + ', stolen ' + s.n.stolen); }
  { await page.evaluate(() => __playerFoley.test.exert(0.8)); await sleep(5000); const s = await st(); await page.evaluate(() => __playerFoley.test.exert(null));
    ok(s.n.breath >= 4, 'hard breathing at exertion 0.8: ' + s.n.breath + ' breaths in 5 s'); }
  // cost: the 100 ms tick and one full step (surface + heel + cloth + jingle)
  { const c = await page.evaluate(() => { const U = __playerFoley; let t0 = performance.now(); for (let i = 0; i < 300; i++) U.tick(); const tick = (performance.now() - t0) / 300; t0 = performance.now(); for (let i = 0; i < 40; i++) U.test.step('stone', 5.8); const step = (performance.now() - t0) / 40; return {tick: +tick.toFixed(4), step: +step.toFixed(4)}; });
    ok(c.tick < 0.2 && c.step < 1, 'cost on this machine: ' + c.tick + ' ms per 100 ms tick, ' + c.step + ' ms per footstep (event-driven, no per-frame work)'); }
  // the runtime switch gives the old sounds straight back
  await page.evaluate(() => { window.__noPlayerFoley = 1; __oldN.step = 0; }); await walk(page, 12, false);
  { const o = await page.evaluate(() => __oldN), s = await st(); ok(o.step >= 2 && s.why === 'off', 'window.__noPlayerFoley = 1 at runtime: the old steps are back (' + o.step + ')'); }
  ok(errors.length === 0, 'no page errors ' + JSON.stringify(errors.slice(0, 2)));
  console.log('PASS', k, 'checks');
} catch (e) { console.error('FAIL', e && e.message || e, errors.slice(0, 3)); process.exitCode = 1; }
await browser.close(); server.close();
