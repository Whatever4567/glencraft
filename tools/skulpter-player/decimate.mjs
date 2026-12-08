// Skulpter player near-LOD: budgeted simplification of scottish-base.glb.
// Vertices are only removed (meshopt edge collapse onto existing verts), never moved or re-attributed,
// so every kept vertex keeps its exact UV, normal, tangent, joints, weights and morph deltas.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplifyPrimitive, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
const [,, inp, outp, scaleArg] = process.argv;
const S = parseFloat(scaleArg || '1');
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(inp);
// target tris per (mesh name, material name). Unlisted -> keep.
const T = {
 'HeadSkin_CC0_toned@visual_head_hair_eyes': 6300,
 'HairDeepDarkBrown_groomed@visual_head_hair_eyes': 3900,
 'EyesBlue_CC0@visual_head_hair_eyes': 700,
 'Scottish_Linen_eee6d6@GLOVE': 800,
 'HeadSkin_CC0_toned@GLOVE': 1700,
 'Scottish_KiltTartan_Pleated@visual_kilt': 2000,
 'Scottish_BrownLeather_4a2e1b@visual_kilt': 700,
 'Scottish_Silver_d9dde0@visual_kilt': 900,
 'Scottish_Hose_e6decb@BODY': 700,
 'HeadSkin_CC0_toned@BODY': 420,
 'Scottish_BrownLeather_4a2e1b@BODY': 500,
 'Scottish_SporranFur_d9cfbd@visual_sporran': 380,
 'Scottish_BrownLeather_4a2e1b@visual_sporran': 380,
 'Scottish_Silver_d9dde0@visual_sporran': 800,
 'Scottish_TasselDarkLeather@visual_sporran': 400,
 'Scottish_BrownLeather_4a2e1b@BODY#': 0,
 'Scottish_Linen_eee6d6@visual_torso': 2600,
 'Scottish_RecoveredGreenNavyRedGoldTartan@visual_torso': 900,
};
const keyOf = (mesh, prim) => {
  const mn = mesh.getName(), mat = prim.getMaterial()?.getName() || '';
  for (const k of Object.keys(T)) { const [m, n] = k.split('@'); if (m === mat && mn.startsWith(n)) return k; }
  return null;
};
let before = 0, after = 0; const rep = [];
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const n0 = prim.getIndices().getCount() / 3; before += n0;
  const k = keyOf(mesh, prim); let n1 = n0;
  if (k && T[k] * S < n0) {
    const target = Math.round(T[k] * S);
    // hair cards are separate islands: borders must be free to collapse; skin/cloth keep borders (seams) locked
    const isHair = /Hair|Silver|Tassel/.test(k) || k==='Scottish_BrownLeather_4a2e1b@BODY';
    if (isHair) { const { weldPrimitive } = await import('@gltf-transform/functions'); weldPrimitive(prim, {}); }
    let ratio = target / n0, lo = ratio * 0.3, hi = 1;
    for (let it = 0; it < 6; it++) {
      // deep clone (fresh accessors incl. morph targets) so trial runs can never write into the real primitive's data
      const p2 = prim.clone();
      for (const sem of p2.listSemantics()) p2.setAttribute(sem, p2.getAttribute(sem).clone());
      p2.setIndices(p2.getIndices().clone());
      for (const t of p2.listTargets()) p2.removeTarget(t);
      for (const t of prim.listTargets()) { const t2 = doc.createPrimitiveTarget(); for (const sem of t.listSemantics()) t2.setAttribute(sem, t.getAttribute(sem).clone()); p2.addTarget(t2); }
      simplifyPrimitive(p2, { simplifier: MeshoptSimplifier, ratio, error: isHair ? 0.05 : 0.02, lockBorder: !isHair });
      const c = p2.getIndices().getCount() / 3; p2.dispose();
      if (Math.abs(c - target) / target < 0.08) break;
      if (c > target) { hi = ratio; ratio = (ratio + lo) / 2; } else { lo = ratio; ratio = (ratio + hi) / 2; }
    }
    simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio, error: isHair ? 0.05 : 0.02, lockBorder: !isHair });
    n1 = prim.getIndices().getCount() / 3;
  }
  after += n1; rep.push(`${mesh.getName()} | ${prim.getMaterial()?.getName()} : ${n0} -> ${n1}`);
}
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepIndices: true, keepSolidTextures: true }));
// r128 GLTFLoader cannot read sparse accessors without a base bufferView -> force dense
for (const a of doc.getRoot().listAccessors()) if (a.getSparse && a.getSparse()) a.setSparse(false);
await io.write(outp, doc);
console.log(rep.join('\n')); console.log('TOTAL', before, '->', after);
