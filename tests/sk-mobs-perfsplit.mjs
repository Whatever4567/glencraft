// GLX-SKMOBS perf split (phone lab): which animal costs fps? Same scene as sk-mobs-verify perf; configs off / all / one kind only, shuffled rounds.
// Run under: flock /workspace/qa/headless.lock node tests/sk-mobs-perfsplit.mjs
import {launch, open, boot, stage, hud, log} from './sk-mobs-lib.mjs';
import {writeFileSync} from 'node:fs';
const URL0 = process.env.URL || 'http://127.0.0.1:15621/game.html?glen=1', OUTF = process.env.OUTF || '/workspace/qa/skmobs/perfsplit.json';
const R = {}; const browser = await launch();
try {
  const {page, errs} = await open(browser, URL0); R.errs = errs; R.boot = await boot(page);
  R.stage = await stage(page, ['sheep', 'pig', 'haggis']);
  await page.evaluate(() => { for (const a of window.__stage) a.__skKeep = 1; const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw); window.__stage.forEach((a, k) => { const x = P.x + fx * 4 + rx * (k - 1) * 2, z = P.z + fz * 4 + rz * (k - 1) * 2; a.g.position.set(x, skyTop(Math.floor(x), Math.floor(z)) + 1, z); a.timer = 9; a.moving = false; }); });
  await hud(page);
  R.warm = await page.evaluate(async () => { window.__noSkMobs = 0; const t0 = performance.now(); while (performance.now() - t0 < 60000 && Object.keys(window.__skMobs.built).filter(k => window.__skMobs.built[k]).length < 3) { window.__skMobs.tick(); await new Promise(r => setTimeout(r, 300)); } return window.__skMobs.stat(); });
  log('warm', JSON.stringify(R.warm.ms));
  R.perfSetup = await page.evaluate(async () => { const kinds = ['sheep', 'pig', 'haggis', 'sheep', 'pig', 'haggis', 'sheep', 'pig', 'haggis'], ex = [];
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    kinds.forEach((k, i) => { const x = P.x + fx * (5 + (i / 3 | 0) * 2.5) + rx * ((i % 3) - 1) * 2.2, z = P.z + fz * (5 + (i / 3 | 0) * 2.5) + rz * ((i % 3) - 1) * 2.2; window.__eggSpot = [x, P.y, z, Math.floor(x), Math.floor(z)]; let m = null; try { m = spawnMob(k); } finally { window.__eggSpot = null; } if (m) { m.__keep = 1; m.__skKeep = 1; ex.push(m); } });
    const t0 = performance.now(); while (performance.now() - t0 < 40000 && !ex.every(a => a.__hd || a.__hdTry === 2)) await new Promise(r => setTimeout(r, 250));
    window.__perfMobs = ex; P.pitch = -0.2;
    if (!window.__jsWrap) { window.__jsWrap = 1; window.__jsT = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(t => { const s = performance.now(); try { cb(t); } finally { window.__jsT += performance.now() - s; } }); }
    return {spawned: ex.length, hd: ex.filter(a => a.__hd).length, mobs: mobs.length}; });
  log('perfSetup', JSON.stringify(R.perfSetup));

  const meas = (cfg) => page.evaluate(async cfg => { window.__noSkMobs = cfg === 'off' ? 1 : 0; window.__skMobsOnly = /2|3/.test(cfg) ? cfg : 0; window.__skMobs.tick(); await new Promise(r => setTimeout(r, 1500));
    const ft = [], js = []; let last = performance.now(), n = 0; const t0 = last;
    await new Promise(res => { const f = now => { const j = window.__jsT; window.__jsT = 0; if (n > 0) { ft.push(now - last); js.push(j); } last = now; n++; if (now - t0 < 7000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const p = (a, q) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(1); };
    return {cfg, near: window.__skMobs.near, fps: +(ft.length / ((last - t0) / 1000)).toFixed(2), frameP95: p(ft, 0.95), js95: p(js, 0.95), jsMed: p(js, 0.5), calls: renderer.info.render.calls, tris: renderer.info.render.triangles}; }, cfg);

  const cfgs = ['off', 'all', 'sheep2', 'pig3', 'haggis2']; R.perf = [];
  for (let r = 0; r < 3; r++) { const order = r === 1 ? cfgs.slice().reverse() : r === 2 ? ['pig3', 'off', 'haggis2', 'all', 'sheep2'] : cfgs; for (const c of order) { const m = await meas(c); R.perf.push(m); log('perf', JSON.stringify(m)); } }
  R.summary = {}; for (const c of cfgs) { const a = R.perf.filter(x => x.cfg === c); R.summary[c] = {fps: +(a.reduce((s, x) => s + x.fps, 0) / a.length).toFixed(2), js95: +(a.reduce((s, x) => s + x.js95, 0) / a.length).toFixed(1)}; }
  log('summary', JSON.stringify(R.summary)); log('errs', JSON.stringify(errs.slice(0, 5)));
} catch (e) { R.fatal = String(e && e.stack || e); log('FATAL', R.fatal); }
writeFileSync(OUTF, JSON.stringify(R, null, 1)); await browser.close();
