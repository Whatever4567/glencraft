// Replace the hair primitive (material HairDeepDarkBrown_groomed in visual_head_hair_eyes) with generated strand cards.
// Same material slot, head-bone weights copied from the original hair, all 6 morph targets kept (helm_hair resampled), adds _HAIRFLEX.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { prune } from '@gltf-transform/functions';
import fs from 'fs';
const [,, inp, dir, outp] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); const doc = await io.read(inp); const buf = doc.getRoot().listBuffers()[0];
const rd = (k, T) => new T(fs.readFileSync(`${dir}/${k}.bin`).buffer.slice(0));
const pos = rd('pos', Float32Array), nrm = rd('nrm', Float32Array), tan = rd('tan', Float32Array), uv = rd('uv', Float32Array), flex = rd('flex', Float32Array), helm = rd('helm', Float32Array), idx = rd('idx', Uint32Array);
const n = pos.length / 3;
const mesh = doc.getRoot().listMeshes().find(m => m.getName().startsWith('visual_head_hair_eyes'));
const prim = mesh.listPrimitives().find(p => p.getMaterial()?.getName() === 'HairDeepDarkBrown_groomed');
const J0 = prim.getAttribute('JOINTS_0').getArray(), W0 = prim.getAttribute('WEIGHTS_0').getArray();
const J = new J0.constructor(n * 4), W = new W0.constructor(n * 4); for (let i = 0; i < n; i++) for (let q = 0; q < 4; q++) { J[4*i+q] = J0[q]; W[4*i+q] = W0[q]; }
const A = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
prim.setAttribute('POSITION', A('VEC3', pos)); prim.setAttribute('NORMAL', A('VEC3', nrm)); prim.setAttribute('TANGENT', A('VEC4', tan));
prim.setAttribute('TEXCOORD_0', A('VEC2', uv)); prim.setAttribute('JOINTS_0', A('VEC4', J)); prim.setAttribute('WEIGHTS_0', A('VEC4', W));
prim.setAttribute('_HAIRFLEX', A('SCALAR', flex));
prim.setIndices(A('SCALAR', n > 65535 ? idx : Uint16Array.from(idx)));
const names = mesh.getExtras().targetNames;
prim.listTargets().forEach((t, ti) => { const z = new Float32Array(n * 3);
  t.setAttribute('POSITION', A('VEC3', names[ti] === 'helm_hair' ? helm : z)); if (t.getAttribute('NORMAL')) t.setAttribute('NORMAL', A('VEC3', new Float32Array(n * 3))); });
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepIndices: true, keepSolidTextures: true }));
for (const a of doc.getRoot().listAccessors()) if (a.getSparse && a.getSparse()) a.setSparse(false);
let tris = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3;
await io.write(outp, doc); console.log('hair verts', n, 'hair tris', idx.length / 3, 'TOTAL TRIS', tris);
