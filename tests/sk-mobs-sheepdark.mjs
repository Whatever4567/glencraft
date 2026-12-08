// Sheep darkness check (phone lab). Same close-up camera, same frame, measures mean fleece brightness (mid-body band of the sheep's pixels)
// for: this build flag off (game geometry), flag on (sculpt), and the LIVE site's sheep. Then, test-only (nothing is saved or shipped),
// re-renders with single factors removed to find what makes the fleece dark: vertex colours, the colour map, material colour.
// Run under: flock /workspace/qa/headless.lock node tests/sk-mobs-sheepdark.mjs
import {launch, open, boot, stage, hud, log} from './sk-mobs-lib.mjs';
import {mkdirSync, writeFileSync} from 'node:fs';
const LOCAL = process.env.URL || 'http://127.0.0.1:15621/game.html?glen=1', LIVE = process.env.LIVE || 'https://whatever4567.github.io/glencraft/game.html?glen=1';
const OUT = process.env.OUT || '/workspace/gc-skulpter-shots/mobs/after/sheepdark'; mkdirSync(OUT, {recursive: true});
const R = {}; const save = () => writeFileSync(OUT + '/sheepdark.json', JSON.stringify(R, null, 1));
const shot = (page, yawDeg, tag) => page.evaluate(([yawDeg, tag]) => {
  const a = window.__stage[0], dbs = renderer.getDrawingBufferSize(new THREE.Vector2()), w = dbs.x, h = dbs.y; a.g.updateMatrixWorld(true); a.moving = false; a.timer = 9;
  const b = window.__c135.sbox(a.__hd.m), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
  const Rr = Math.max(sz.x, sz.y, sz.z) * 1.15, an = (a.g.rotation.y || 0) + yawDeg * Math.PI / 180, cam = new THREE.PerspectiveCamera(40, w / h, 0.05, 400);
  cam.position.set(c.x + Math.sin(an) * Rr, c.y + sz.y * 0.28 + 0.1, c.z + Math.cos(an) * Rr); cam.lookAt(c); cam.layers.mask = camera.layers.mask;
  const rt = new THREE.WebGLRenderTarget(w, h, {depthBuffer: true}); rt.texture.encoding = renderer.outputEncoding; rt.viewport.set(0, 0, w, h); rt.scissorTest = false;
  const read = () => { renderer.setRenderTarget(rt); renderer.setViewport(0, 0, w, h); renderer.setScissorTest(false); renderer.setClearColor(0x9ec8ef, 1); renderer.clear(true, true, true); renderer.render(scene, cam); const px = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(rt, 0, 0, w, h, px); renderer.setRenderTarget(null); return px; };
  const p1 = read(), vis = a.__hd.hd.visible; a.__hd.hd.visible = false; const p0 = read(); a.__hd.hd.visible = vis; rt.dispose();
  const m = new Uint8Array(w * h); let x0 = w, x1 = 0, y0 = h, y1 = 0, n = 0;
  for (let i = 0; i < w * h; i++) { const j = i * 4; if (Math.abs(p1[j] - p0[j]) + Math.abs(p1[j + 1] - p0[j + 1]) + Math.abs(p1[j + 2] - p0[j + 2]) > 24) { m[i] = 1; n++; const x = i % w, y = h - 1 - (i / w | 0); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
  // fleece band: middle 50% of the width (no head, no tail), 15%..55% from the top (no legs)
  let fn = 0, fr = 0, fg = 0, fb = 0, all = 0;
  for (let i = 0; i < w * h; i++) { if (!m[i]) continue; const j = i * 4, x = i % w, y = h - 1 - (i / w | 0); all += p1[j] + p1[j + 1] + p1[j + 2];
    if (x > x0 + 0.25 * (x1 - x0) && x < x0 + 0.75 * (x1 - x0) && y > y0 + 0.15 * (y1 - y0) && y < y0 + 0.55 * (y1 - y0)) { fn++; fr += p1[j]; fg += p1[j + 1]; fb += p1[j + 2]; } }
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d'), id = x.createImageData(w, h);
  for (let yy = 0; yy < h; yy++) id.data.set(p1.subarray((h - 1 - yy) * w * 4, (h - yy) * w * 4), yy * w * 4); x.putImageData(id, 0, 0);
  return {tag, url: c2.toDataURL('image/jpeg', 0.9), px: n, fleecePx: fn, fleeceRGB: fn ? [fr / fn | 0, fg / fn | 0, fb / fn | 0] : null, fleeceLum: fn ? +((0.299 * fr + 0.587 * fg + 0.114 * fb) / fn).toFixed(1) : null, allMean: n ? +(all / n / 3).toFixed(1) : null};
}, [yawDeg, tag]);
const saveUrl = (u, f) => writeFileSync(f, Buffer.from(u.split(',')[1], 'base64'));
const diag = page => page.evaluate(() => { const a = window.__stage[0], r = {mats: [], lights: [], renderer: {}};
  try { r.renderer = {outputEncoding: renderer.outputEncoding, toneMapping: renderer.toneMapping, toneMappingExposure: renderer.toneMappingExposure, physLights: renderer.physicallyCorrectLights}; } catch (_) {}
  scene.traverse(o => { if (o.isLight) r.lights.push({t: o.type, i: +o.intensity.toFixed(3), c: o.color.getHexString(), ...(o.groundColor ? {g: o.groundColor.getHexString()} : {})}); });
  a.__hd.m.traverse(o => { if (!o.isSkinnedMesh) return; const g = o.geometry, ca = g.attributes.color;
    let vc = null; if (ca) { const it = ca.itemSize, A = ca.isInterleavedBufferAttribute ? null : ca.array; let s = [0, 0, 0], n = ca.count; for (let i = 0; i < n; i++) { s[0] += ca.getX(i); s[1] += ca.getY(i); s[2] += ca.getZ(i); } vc = {mean: s.map(v => +(v / n).toFixed(3)), type: (A && A.constructor.name) || 'interleaved', normalized: !!ca.normalized, itemSize: it}; }
    for (const m of [].concat(o.material)) { const t = m.map, im = t && t.image; let tm = null;
      try { if (im && im.width) { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data; let s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; } tm = s.map(v => +(v / 4096).toFixed(1)); } } catch (e) { tm = 'unreadable ' + e.message; }
      r.mats.push({geo: g.userData.skm ? 'sculpt' : 'game', mesh: o.name, type: m.type, name: m.name, color: m.color && m.color.getHexString(), emissive: m.emissive && m.emissive.getHexString(), emissiveIntensity: m.emissiveIntensity, roughness: m.roughness, metalness: m.metalness, vertexColors: m.vertexColors,
        map: t ? {src: (im && (im.currentSrc || im.src || '')).slice(-80), w: im && im.width, h: im && im.height, encoding: t.encoding, meanRGB: tm} : null, normalMap: !!m.normalMap, aoMap: !!m.aoMap, aoMapIntensity: m.aoMapIntensity, envMap: !!m.envMap, lightMap: !!m.lightMap,
        onBeforeCompile: !!m.onBeforeCompile && String(m.onBeforeCompile).slice(0, 160), ud: Object.keys(m.userData || {}), vertexColorMean: vc}); } });
  return r; });
// test-only counterfactuals: temporarily change one factor on the sheep material, render, put it back
const cf = (page, kind) => page.evaluate(kind => { const a = window.__stage[0], undo = [];
  a.__hd.m.traverse(o => { if (!o.isSkinnedMesh) return; for (const m of [].concat(o.material)) {
    if (kind === 'noVertexColors') { undo.push(() => { m.vertexColors = true; m.needsUpdate = true; }); m.vertexColors = false; m.needsUpdate = true; }
    if (kind === 'noMap') { const t = m.map; undo.push(() => { m.map = t; m.needsUpdate = true; }); m.map = null; m.needsUpdate = true; }
    if (kind === 'whiteColor') { const c = m.color.clone(); undo.push(() => m.color.copy(c)); m.color.set(0xffffff); } } });
  window.__cfUndo = () => { for (const u of undo) u(); }; return undo.length; }, kind);
const browser = await launch();
try {
  for (const [site, url] of [['local', LOCAL], ['live', LIVE]]) {
    const {page, errs} = await open(browser, url); R[site] = {url, errs};
    R[site].boot = await boot(page); R[site].ver = await page.evaluate(() => GAME_VERSION); log(site, 'boot', R[site].ver);
    R[site].stage = await stage(page, ['sheep']); await page.evaluate(() => { const a = window.__stage[0]; a.__skKeep = 1; a.sheared = false; a.g.position.set(P.x - Math.sin(P.yaw) * 3, a.g.position.y, P.z - Math.cos(P.yaw) * 3); });
    await hud(page); await page.waitForTimeout(1500);
    const states = site === 'local' ? [['off', 1], ['on', 0]] : [['live', null]];
    if (site === 'local') await page.evaluate(async () => { window.__noSkMobs = 0; const t0 = performance.now(); while (performance.now() - t0 < 30000 && !window.__skMobs.built.sheep2) { window.__skMobs.tick(); await new Promise(r => setTimeout(r, 300)); } });
    R[site].shots = [];
    for (const [st, v] of states) {
      if (v !== null) { await page.evaluate(async v => { window.__noSkMobs = v; window.__skMobs.tick(); await new Promise(r => setTimeout(r, 200)); window.__skMobs.tick(); }, v); await page.waitForTimeout(500); }
      R[site]['diag_' + st] = await diag(page);
      for (const yaw of [90, 40]) { const s = await shot(page, yaw, `${site}-${st}-${yaw}`); saveUrl(s.url, `${OUT}/sheep-${st}-${yaw}.jpg`); delete s.url; R[site].shots.push(s); log(JSON.stringify(s)); }
      for (const k of ['noVertexColors', 'noMap', 'whiteColor']) { await cf(page, k); await page.waitForTimeout(300); const s = await shot(page, 90, `${site}-${st}-90-${k}`); saveUrl(s.url, `${OUT}/sheep-${st}-90-${k}.jpg`); delete s.url; R[site].shots.push(s); log(JSON.stringify(s)); await page.evaluate(() => window.__cfUndo()); }
    }
    log(site, 'diag', JSON.stringify(R[site]['diag_' + states[0][0]]).slice(0, 1500)); save(); await page.close();
  }
} catch (e) { R.fatal = String(e && e.stack || e); log('FATAL', R.fatal); }
save(); await browser.close();
