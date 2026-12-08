// independent check with gltf-transform reader (handles sparse): every new vertex == some original vertex in the same primitive, on ALL attributes + morph deltas
import { NodeIO } from '@gltf-transform/core';
const io=new NodeIO(); const A=await io.read(process.argv[2]), B=await io.read(process.argv[3]);
const ma=A.getRoot().listMeshes(), mb=B.getRoot().listMeshes(); let tot=0,bad=0;const per=[];
const r=x=>Math.round(x*1e5);
function keys(p){const n=p.getAttribute('POSITION').getCount();const sem=p.listSemantics().sort();const out=[];
 for(let i=0;i<n;i++){const k=[];for(const s of sem){const a=p.getAttribute(s);const e=[];a.getElement(i,e);k.push(s+':'+e.map(r).join(','));}
  p.listTargets().forEach((t,ti)=>{for(const s of t.listSemantics().sort()){const e=[];t.getAttribute(s).getElement(i,e);k.push('t'+ti+s+':'+e.map(r).join(','));}});out.push(k.join('|'));}return out;}
ma.forEach((m,mi)=>m.listPrimitives().forEach((pa,pi)=>{const pb=mb[mi].listPrimitives()[pi];const sa=new Set(keys(pa));const kb=keys(pb);let b=0;for(const k of kb)if(!sa.has(k))b++;tot+=kb.length;bad+=b;if(b)per.push(`${mi}/${pi}:${b}`);}));
console.log(`vertex provenance (every attribute incl. tangents, normals, UV, joints, weights and all morph deltas exactly equal to an original vertex): ${tot-bad}/${tot} ${bad?'MISMATCH '+per.join(' '):'OK'}`);
