// GLX-SKMOBS: bounds probe. For each staged HD sheep/pig/haggis, which geometry is on the mesh and its skinned bounds,
// measured two ways: three r128 boneTransform (reads attributes raw) and the game's own __c135.spos (denormalises).
import {launch, open, boot, stage, log} from './sk-mobs-lib.mjs';
const URL0 = process.env.URL || 'http://127.0.0.1:15621/game.html?glen=1';
const browser = await launch();
try {
  const {page, errs} = await open(browser, URL0);
  log('boot', JSON.stringify(await boot(page)));
  log('stage', JSON.stringify(await stage(page, ['sheep', 'pig', 'haggis'])));
  const meas = () => page.evaluate(() => { const out = [];
    for (const a of window.__stage) { const H = a.__hd; if (!H) continue; H.hd.updateMatrixWorld(true);
      H.m.traverse(o => { if (!o.isSkinnedMesh) return; o.skeleton.update(); const g = o.geometry, A = g.attributes, ud = o.userData;
        const role = g === ud.geo0_1548 ? 'geo0' : g === ud.geo1_1548 ? 'g1' : (ud.geo1_1548 && g === ud.geo1_1548.userData.off) ? 'off' : (g.userData.skm ? 'skm:' + g.userData.skm : 'other');
        const b1 = new THREE.Box3(), b2 = new THREE.Box3(), v = new THREE.Vector3(); const n = A.position.count;
        for (let i = 0; i < n; i++) { o.boneTransform(i, v); v.applyMatrix4(o.matrixWorld); b1.expandByPoint(v); window.__c135.spos(o, i, v); b2.expandByPoint(v); }
        const f = b => [b.min.toArray().map(x => +x.toFixed(2)), b.max.toArray().map(x => +x.toFixed(2))];
        out.push({k: a.kind, role, verts: n, pos: A.position.array.constructor.name + (A.position.normalized ? 'N' : '') + (A.position.isInterleavedBufferAttribute ? 'I' : ''), morph: Object.keys(g.morphAttributes || {}), rel: g.morphTargetsRelative, inf: (o.morphTargetInfluences || []).map(x => +x.toFixed(2)), mt: [].concat(o.material).map(m => m.morphTargets + '/' + m.vertexColors), raw: f(b1), spos: f(b2)}); }); }
    return out; });
  const setFlag = (v, ms) => page.evaluate(async ([v, ms]) => { window.__noSculptMobs1548 = v; window.__noSkMobs = v; await new Promise(r => setTimeout(r, ms)); }, [v, ms]);
  await setFlag(0, 2000); log('ON', JSON.stringify(await meas(), null, 0));
  await setFlag(1, 2000); log('OFF', JSON.stringify(await meas(), null, 0));
  await setFlag(0, 2000); log('ON2', JSON.stringify(await meas(), null, 0));
  log('sc', JSON.stringify(await page.evaluate(() => { const U = window.__sculptMobs1548 || {}; return {err: U.err, tris: U.tris, applied: U.applied, skm: window.__skMobs && window.__skMobs.stat && window.__skMobs.stat()}; })));
  log('errs', JSON.stringify(errs.slice(0, 5)));
} catch (e) { log('FATAL', String(e && e.stack || e)); }
await browser.close();
