import {launch, open, boot, stage, pin, hud, log} from './sk-mobs-lib.mjs';
import {mkdirSync, writeFileSync} from 'node:fs';
const URL0 = process.env.URL || 'http://127.0.0.1:15620/game.html?glen=1';
const OUT = process.env.OUT || '/var/tmp/sk/mobs-work/probe';
mkdirSync(OUT, {recursive: true});
const browser = await launch();
try {
  const {page, errs} = await open(browser, URL0);
  log('boot', JSON.stringify(await boot(page)));
  log('stage', JSON.stringify(await stage(page, ['sheep', 'pig', 'haggis'])));
  const dump = await page.evaluate(() => {
    const U = window.__c135, out = [];
    for (const a of window.__stage) { const H = a.__hd; if (!H) { out.push({k: a.kind, none: 1}); continue; }
      const meshes = [];
      H.m.traverse(o => { if (!o.isMesh) return; const g = o.geometry, A = g.attributes; const bb = new THREE.Box3().setFromBufferAttribute(A.position);
        const bones = o.skeleton ? o.skeleton.bones.map((b, i) => { const inv = o.skeleton.boneInverses[i].clone().invert(); const p = new THREE.Vector3().setFromMatrixPosition(inv); return b.name + '@' + p.toArray().map(v => +v.toFixed(3)).join(','); }) : [];
        // dominant bone per vertex
        const cnt = {}; if (A.skinIndex) for (let i = 0; i < A.position.count; i++) { let bi = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = A.skinWeight.getComponent ? A.skinWeight.getComponent(i, k) : A.skinWeight.array[i * 4 + k]; if (w > bw) { bw = w; bi = A.skinIndex.array[i * 4 + k]; } } const nm = o.skeleton.bones[bi].name; const c = cnt[nm] = cnt[nm] || {n: 0, b: new THREE.Box3()}; c.n++; c.b.expandByPoint(new THREE.Vector3().fromBufferAttribute(A.position, i)); }
        const per = {}; for (const k in cnt) per[k] = {n: cnt[k].n, min: cnt[k].b.min.toArray().map(v => +v.toFixed(3)), max: cnt[k].b.max.toArray().map(v => +v.toFixed(3))};
        meshes.push({name: o.name, skinned: !!o.isSkinnedMesh, verts: A.position.count, idx: g.index ? g.index.count : 0, attrs: Object.keys(A).map(k => k + ':' + A[k].itemSize + (A[k].normalized ? 'n' : '') + (A[k].isInterleavedBufferAttribute ? 'i' : '') + ':' + A[k].array.constructor.name), groups: g.groups.length,
          mats: [].concat(o.material).map(m => ({t: m.type, n: m.name, vc: m.vertexColors, map: m.map ? (m.map.image ? m.map.image.width : 'noimg') : null, col: m.color && m.color.getHexString(), skin: m.skinning})),
          bb: [bb.min.toArray().map(v => +v.toFixed(3)), bb.max.toArray().map(v => +v.toFixed(3))], bindMatrix: o.bindMatrix && o.bindMatrix.elements.map(v => +v.toFixed(3)), mScale: o.getWorldScale(new THREE.Vector3()).toArray().map(v => +v.toFixed(4)), bones, per, morph: Object.keys(g.morphAttributes || {})});
      });
      out.push({k: a.kind, f: U.cat[a.kind].f, s: H.m.scale.toArray(), meshes, mRot: H.m.rotation.toArray().slice(0, 3), hdRot: H.hd.rotation.y});
    }
    return out;
  });
  writeFileSync(OUT + '/dump.json', JSON.stringify(dump, null, 1));
  await hud(page);
  for (let i = 0; i < 3; i++) for (const [nm, yo] of [['side', 0], ['q34', 0.7], ['front', Math.PI / 2]]) {
    await page.evaluate(() => { P.pitch = -0.28; dayClock = CYCLE * 0.3; });
    await pin(page, i, 2.4, yo); await page.waitForTimeout(1800);
    await page.screenshot({path: `${OUT}/${['sheep', 'pig', 'haggis'][i]}-${nm}.jpg`, type: 'jpeg', quality: 85});
  }
  log('errs', JSON.stringify(errs.slice(0, 5)));
} catch (e) { log('FATAL', String(e && e.stack || e)); }
await browser.close();
