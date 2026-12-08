// Skulpter player near-LOD: budgeted simplification of scottish-base.glb.
// Vertices are only removed (meshopt edge collapse onto existing verts), never moved or re-attributed,
// so every kept vertex keeps its exact UV, normal, tangent, joints, weights and morph deltas.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { weld, simplifyPrimitive, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
const [,, inp, outp, scaleArg] = process.argv;
const S = parseFloat(scaleArg || '1');
const HARD = process.env.HARD ? parseFloat(process.env.HARD) : 0; // ratio for flat-shaded hard-surface prims (0 = keep)
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(inp);
// target tris per (mesh name, material name). Unlisted -> keep.
const T = {
 'HeadSkin_CC0_toned@visual_head_hair_eyes': 7000,
 'HairDeepDarkBrown_groomed@visual_head_hair_eyes': 2900,
 'EyesBlue_CC0@visual_head_hair_eyes': 700,
 'Scottish_Linen_eee6d6@GLOVE': 800,
 'HeadSkin_CC0_toned@GLOVE': 2000,
 'Scottish_KiltTartan_Pleated@visual_kilt': 2000,
 'Scottish_BrownLeather_4a2e1b@visual_kilt': 700,
 'Scottish_Silver_d9dde0@visual_kilt': 900,
 'Scottish_Hose_e6decb@BODY': 400,
 'HeadSkin_CC0_toned@BODY': 220,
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

// Flat-shaded hard-surface prims (one normal per face, unwelded): weld by position, simplify, re-split with flat normals.
// Kept vertices copy UV/joints/weights/morph deltas from an original vertex at that position; only NORMAL is recomputed (flat, as before).
function hardReduce(prim, ratio, errOverride) {
  const pos = prim.getAttribute('POSITION').getArray(); const idx = prim.getIndices().getArray();
  const n = pos.length / 3, rep = new Int32Array(n), map = new Map(), comp = []; const cIdx = new Int32Array(n);
  for (let i = 0; i < n; i++) { const k = Math.round(pos[3*i]*1e5)+','+Math.round(pos[3*i+1]*1e5)+','+Math.round(pos[3*i+2]*1e5);
    let c = map.get(k); if (c === undefined) { c = comp.length; comp.push(i); map.set(k, c); } cIdx[i] = c; }
  const cp = new Float32Array(comp.length*3); comp.forEach((v,c)=>{cp[3*c]=pos[3*v];cp[3*c+1]=pos[3*v+1];cp[3*c+2]=pos[3*v+2];});
  const wi = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) wi[i] = cIdx[idx[i]];
  const target = Math.max(3, Math.floor(idx.length * ratio / 3) * 3);
  const [out] = MeshoptSimplifier.simplify(wi, cp, 3, target, (errOverride ?? parseFloat(process.env.HERR||'0.03')), []);
  // for each corner pick an original vertex: prefer one used by an original face of this welded vertex (any is fine; attrs equal except normal)
  const corners = []; for (let t = 0; t < out.length; t += 3) { const a=out[t],b=out[t+1],c=out[t+2]; if (a===b||b===c||a===c) continue; corners.push(a,b,c); }
  const m = corners.length;
  const remap = (acc, isNormal) => { const e = acc.getElementSize(), src = acc.getArray(), dst = new src.constructor(m*e);
    for (let k = 0; k < m; k++) { const v = comp[corners[k]]; for (let q = 0; q < e; q++) dst[k*e+q] = src[v*e+q]; } return dst; };
  for (const sem of prim.listSemantics()) { const a = prim.getAttribute(sem).clone(); a.setArray(remap(a)); prim.setAttribute(sem, a); }
  for (const t of prim.listTargets()) for (const sem of t.listSemantics()) { const a = t.getAttribute(sem).clone(); a.setArray(remap(a)); t.setAttribute(sem, a); }
  // flat normals
  const P = prim.getAttribute('POSITION').getArray(), N = prim.getAttribute('NORMAL').getArray();
  for (let k = 0; k < m; k += 3) { const ax=P[3*k],ay=P[3*k+1],az=P[3*k+2]; const ux=P[3*k+3]-ax,uy=P[3*k+4]-ay,uz=P[3*k+5]-az,vx=P[3*k+6]-ax,vy=P[3*k+7]-ay,vz=P[3*k+8]-az;
    let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx; const l=Math.hypot(nx,ny,nz)||1; nx/=l;ny/=l;nz/=l;
    // keep original facing: flip if it disagrees with the copied normal
    // winding is preserved by meshopt, so the geometric normal is the true outward normal (no flip)
    for (let q = 0; q < 3; q++) { N[3*(k+q)]=nx; N[3*(k+q)+1]=ny; N[3*(k+q)+2]=nz; } }
  const ii = prim.getIndices().clone(); ii.setArray(m > 65535 ? Uint32Array.from({length:m},(_, i)=>i) : Uint16Array.from({length:m},(_, i)=>i)); prim.setIndices(ii);
}

let before = 0, after = 0; const rep = [];
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const n0 = prim.getIndices().getCount() / 3; before += n0;
  const k = keyOf(mesh, prim); let n1 = n0;
  const matN = prim.getMaterial()?.getName() || '';
  const isHardPrim = HARD && (/Silver|Tassel/.test(matN) || (matN==='Scottish_BrownLeather_4a2e1b' && mesh.getName().startsWith('BODY')));
  if (isHardPrim) { const kiltSilver = mesh.getName().startsWith('visual_kilt'); hardReduce(prim, kiltSilver ? 0.62 : HARD, kiltSilver ? 0.006 : undefined); n1 = prim.getIndices().getCount()/3; after += n1; rep.push(`${mesh.getName()} | ${matN} : ${n0} -> ${n1} (hard)`); continue; }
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
