// GLX-SKMOBS verify (phone lab: Android UA, isMobile, hasTouch, 844x390). Run under: flock /workspace/qa/headless.lock node tests/sk-mobs-verify.mjs
// 1) same-angle before/after shots (flag off/on) of sheep, pig, haggis close to the player (real game view + clean close-up render)
// 2) skinned bounds of every staged mob mesh, flag on and off, measured with the game's own denormalising skin reader (__c135.spos)
//    and with three r128 boneTransform (which reads quantised attributes raw), 3) LOD / sheared checks, 4) fps, frame p95, js95 on vs off (ABAB).
import {launch, open, boot, stage, pin, hud, close, saveUrl, log} from './sk-mobs-lib.mjs';
import {mkdirSync, writeFileSync} from 'node:fs';
const URL0 = process.env.URL || 'http://127.0.0.1:15621/game.html?glen=1';
const OUT = process.env.OUT || '/workspace/gc-skulpter-shots/mobs/after/raw'; mkdirSync(OUT, {recursive: true});
const R = {url: URL0, t0: new Date().toISOString()}; const save = () => writeFileSync(OUT + '/verify.json', JSON.stringify(R, null, 1));
const browser = await launch();
try {
  const {page, errs} = await open(browser, URL0); R.errs = errs;
  R.boot = await boot(page); log('boot', JSON.stringify(R.boot));
  R.ver = await page.evaluate(() => ({v: GAME_VERSION, skm: !!window.__skMobs, sc1548: !!window.__sculptMobs1548}));
  R.stage = await stage(page, ['sheep', 'pig', 'haggis']); log('stage', JSON.stringify(R.stage));
  await page.evaluate(() => { for (const a of window.__stage) a.__skKeep = 1; if (window.__stage[0]) { window.__stage[0].sheared = false; window.__stage[0].__wool = 'f2efe6'; } });
  await hud(page);
  // warm-up: the sculpt builds in small slices the first time each kind is near; wait until all three are on
  R.warm = await page.evaluate(async () => { window.__noSkMobs = 0; const t0 = performance.now(); const on = () => window.__stage.every(a => { let s = false; a.__hd && a.__hd.m.traverse(o => { if (o.isSkinnedMesh && o.geometry.userData.skm) s = true; }); return s; });
    const hold = () => { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw); window.__stage.forEach((a, k) => { const x = P.x + fx * 4 + rx * (k - 1) * 2, z = P.z + fz * 4 + rz * (k - 1) * 2; a.g.position.set(x, skyTop(Math.floor(x), Math.floor(z)) + 1, z); a.timer = 9; a.moving = false; }); };   // keep them near: phone LOD is 8 blocks now
    while (performance.now() - t0 < 60000 && !on()) { hold(); window.__skMobs.tick(); await new Promise(r => setTimeout(r, 300)); } return {ms: Math.round(performance.now() - t0), allOn: on(), stat: window.__skMobs.stat()}; });
  log('warm', JSON.stringify(R.warm));
  const flag = (v) => page.evaluate(async v => { window.__noSkMobs = v; window.__skMobs.tick(); await new Promise(r => setTimeout(r, 120)); window.__skMobs.tick(); return window.__skMobs.stat(); }, v);
  const bounds = () => page.evaluate(() => { const out = [];
    for (const a of window.__stage) { const H = a.__hd; if (!H) continue; H.hd.updateMatrixWorld(true);
      H.m.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const g = o.geometry, n = g.attributes.position.count, v = new THREE.Vector3(), b1 = new THREE.Box3(), b2 = new THREE.Box3();
        for (let i = 0; i < n; i++) { window.__c135.spos(o, i, v); b1.expandByPoint(v); o.boneTransform(i, v); v.applyMatrix4(o.matrixWorld); b2.expandByPoint(v); }
        const f = b => [b.min.toArray().map(x => +x.toFixed(2)), b.max.toArray().map(x => +x.toFixed(2))], mx = b => Math.max(...b.min.toArray().map(Math.abs), ...b.max.toArray().map(Math.abs));
        const sz = b1.getSize(new THREE.Vector3());
        out.push({k: a.kind, geo: g.userData.skm ? 'sculpt' : 'game', verts: n, pos: g.attributes.position.array.constructor.name + (g.attributes.position.normalized ? '(normalized)' : ''), morph: Object.keys(g.morphAttributes || {}).map(k => k + 'x' + g.morphAttributes[k].length).join(','),
          spos: f(b1), size: sz.toArray().map(x => +x.toFixed(2)), maxAbs_spos: +mx(b1).toFixed(2), boneTransform: f(b2), maxAbs_boneTransform: +mx(b2).toFixed(1)}); }); }
    return out; });
  R.mats = await page.evaluate(() => window.__stage.map(a => { const r = []; a.__hd && a.__hd.m.traverse(o => { if (o.isSkinnedMesh) for (const m of [].concat(o.material)) r.push({k: a.kind, t: m.type, vc: !!m.vertexColors, map: !!m.map, mt: !!m.morphTargets, attrs: Object.keys(o.geometry.attributes).join(',')}); }); return r; }));
  // ---- shots: each animal pinned in front of the player; flag off (before) then on (after), same angle ----
  const kinds = ['sheep', 'pig', 'haggis'];
  for (let i = 0; i < 3; i++) for (const [nm, yo, d] of [['side', 0, 2.3], ['q34', 0.75, 2.1]]) {
    await page.evaluate(() => { P.pitch = -0.3; dayClock = CYCLE * 0.3; });
    await pin(page, i, d, yo); await page.waitForTimeout(900);
    for (const [tag, v] of [['before', 1], ['after', 0]]) { await flag(v); await page.waitForTimeout(700);
      for (let tr = 0; tr < 4; tr++) { const buf = await page.screenshot({path: `${OUT}/${kinds[i]}-${nm}-${tag}.jpg`, type: 'jpeg', quality: 88}); if (buf.length > 30000) break; log('black frame, retake', kinds[i], nm, tag); await page.waitForTimeout(600); }
      let c = await close(page, i, nm === 'side' ? 90 : 40, 1.15, 0.28, 640, 480); const bpx = R.closeStats && R.closeStats[`${kinds[i]}-${nm}-before`]; for (let tr = 0; tr < 3 && tag === 'after' && bpx && c.stats.px < 0.75 * bpx.px; tr++) { log('mis-framed close-up, retake', kinds[i], nm, c.stats.px, bpx.px); await page.waitForTimeout(500); c = await close(page, i, nm === 'side' ? 90 : 40, 1.15, 0.28, 640, 480); } await saveUrl(c.url, `${OUT}/${kinds[i]}-${nm}-close-${tag}.jpg`); (R.closeStats = R.closeStats || {})[`${kinds[i]}-${nm}-${tag}`] = c.stats; }
    log('shot', kinds[i], nm); }
  await page.evaluate(() => { if (window.__pinI) clearInterval(window.__pinI); });
  // ---- bounds, all three animals visible near the player ----
  await page.evaluate(() => { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw); window.__stage.forEach((a, k) => { const x = P.x + fx * 4 + rx * (k - 1) * 2, z = P.z + fz * 4 + rz * (k - 1) * 2; a.g.position.set(x, skyTop(Math.floor(x), Math.floor(z)) + 1, z); a.timer = 9; a.moving = false; }); });
  await flag(0); await page.waitForTimeout(800); R.boundsOn = await bounds();
  await flag(1); await page.waitForTimeout(800); R.boundsOff = await bounds();
  await flag(0); await page.waitForTimeout(800); R.boundsOn2 = await bounds(); log('bounds', JSON.stringify(R.boundsOn.map(b => [b.k, b.geo, b.maxAbs_spos, b.maxAbs_boneTransform])), JSON.stringify(R.boundsOff.map(b => [b.k, b.geo, b.maxAbs_spos, b.maxAbs_boneTransform])));
  // ---- LOD + sheared ----
  R.lod = await page.evaluate(async () => { const a = window.__stage[1], p0 = a.g.position.clone(), r = {}; const geo = () => { let s = null; a.__hd.m.traverse(o => { if (o.isSkinnedMesh) s = o.geometry.userData.skm ? 'sculpt' : 'game'; }); return s; };
    r.near = geo(); a.g.position.set(P.x + 30, a.g.position.y, P.z); window.__skMobs.tick(); r.far30 = geo(); a.g.position.copy(p0); window.__skMobs.tick(); r.backNear = geo();
    const sh = window.__stage[0]; sh.sheared = true; window.__skMobs.tick(); let s1 = null; sh.__hd.m.traverse(o => { if (o.isSkinnedMesh) s1 = o.geometry.userData.skm ? 'sculpt' : 'game'; }); r.sheepSheared = s1; sh.sheared = false; window.__skMobs.tick();
    return r; }); log('lod', JSON.stringify(R.lod));
  save();
  // ---- perf: 9 more animals in view, ABAB rounds; fps, frame-interval p95 and js95 (time spent in rAF callbacks per frame) ----
  R.perfSetup = await page.evaluate(async () => { const kinds = ['sheep', 'pig', 'haggis', 'sheep', 'pig', 'haggis', 'sheep', 'pig', 'haggis'], ex = [];
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    kinds.forEach((k, i) => { const x = P.x + fx * (5 + (i / 3 | 0) * 2.5) + rx * ((i % 3) - 1) * 2.2, z = P.z + fz * (5 + (i / 3 | 0) * 2.5) + rz * ((i % 3) - 1) * 2.2; window.__eggSpot = [x, P.y, z, Math.floor(x), Math.floor(z)]; let m = null; try { m = spawnMob(k); } finally { window.__eggSpot = null; } if (m) { m.__keep = 1; m.__skKeep = 1; ex.push(m); } });
    const t0 = performance.now(); while (performance.now() - t0 < 40000 && !ex.every(a => a.__hd || a.__hdTry === 2)) await new Promise(r => setTimeout(r, 250));
    window.__perfMobs = ex; P.pitch = -0.2;
    if (!window.__jsWrap) { window.__jsWrap = 1; window.__jsT = 0; const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = cb => raf(t => { const s = performance.now(); try { cb(t); } finally { window.__jsT += performance.now() - s; } }); }
    return {spawned: ex.length, hd: ex.filter(a => a.__hd).length, mobs: mobs.length}; });
  log('perfSetup', JSON.stringify(R.perfSetup));
  const meas = (v) => page.evaluate(async v => { window.__noSkMobs = v; window.__skMobs.tick(); await new Promise(r => setTimeout(r, 1500));
    const ft = [], js = []; let last = performance.now(), n = 0; const t0 = last;
    await new Promise(res => { const f = now => { const j = window.__jsT; window.__jsT = 0; if (n > 0) { ft.push(now - last); js.push(j); } last = now; n++; if (now - t0 < 7000) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    const p = (a, q) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(s.length * q))].toFixed(1); };
    return {on: !v, near: window.__skMobs.near, fps: +(ft.length / ((last - t0) / 1000)).toFixed(2), frameP95: p(ft, 0.95), js95: p(js, 0.95), jsMed: p(js, 0.5), calls: renderer.info.render.calls, tris: renderer.info.render.triangles}; }, v);
  R.perf = []; for (let r = 0; r < 4; r++) for (const v of (r % 2 ? [0, 1] : [1, 0])) { const m = await meas(v); R.perf.push(m); log('perf', JSON.stringify(m)); }
  const avg = (on, k) => { const a = R.perf.filter(x => x.on === on).map(x => x[k]); return +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(2); };
  R.perfSummary = {off: {fps: avg(false, 'fps'), frameP95: avg(false, 'frameP95'), js95: avg(false, 'js95'), calls: avg(false, 'calls'), tris: avg(false, 'tris')}, on: {fps: avg(true, 'fps'), frameP95: avg(true, 'frameP95'), js95: avg(true, 'js95'), calls: avg(true, 'calls'), tris: avg(true, 'tris')}};
  R.perfSummary.js95_onMinusOff = +(R.perfSummary.on.js95 - R.perfSummary.off.js95).toFixed(2);
  log('perfSummary', JSON.stringify(R.perfSummary));
  R.stat = await page.evaluate(() => window.__skMobs.stat()); R.sc1548 = await page.evaluate(() => { const U = window.__sculptMobs1548; return U && {applied: U.applied, err: U.err, built: Object.keys(U.built).length}; });
  log('stat', JSON.stringify(R.stat), JSON.stringify(R.sc1548)); log('errs', JSON.stringify(errs.slice(0, 8)));
} catch (e) { R.fatal = String(e && e.stack || e); log('FATAL', R.fatal); }
save(); await browser.close();
