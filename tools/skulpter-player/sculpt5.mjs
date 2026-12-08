// Skulpter sculpt pass on the near LOD. Position-only displacement fields (seam-safe: identical positions move identically),
// local red-green subdivision with interpolated UV/normal/tangent/joints/weights/morph deltas.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
const [,, inp, outp] = process.argv;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS); const doc = await io.read(inp);
const AMP = parseFloat(process.env.AMP || '1'); const CLOTH = parseFloat(process.env.CLOTH || '2');
// ---- bones (bind-space positions from inverse bind matrices)
const skin = doc.getRoot().listSkins()[0]; const ibm = skin.getInverseBindMatrices().getArray();
const inv = m => { // 4x4 column-major inverse (affine)
  const a=m; const r=[a[0],a[1],a[2],a[4],a[5],a[6],a[8],a[9],a[10]]; // columns
  const [a0,a1,a2,b0,b1,b2,c0,c1,c2]=r; const det=a0*(b1*c2-b2*c1)-b0*(a1*c2-a2*c1)+c0*(a1*b2-a2*b1);
  const i=[(b1*c2-b2*c1)/det,(a2*c1-a1*c2)/det,(a1*b2-a2*b1)/det,(b2*c0-b0*c2)/det,(a0*c2-a2*c0)/det,(a2*b0-a0*b2)/det,(b0*c1-b1*c0)/det,(a1*c0-a0*c1)/det,(a0*b1-a1*b0)/det];
  const t=[a[12],a[13],a[14]]; return [-(i[0]*t[0]+i[3]*t[1]+i[6]*t[2]),-(i[1]*t[0]+i[4]*t[1]+i[7]*t[2]),-(i[2]*t[0]+i[5]*t[1]+i[8]*t[2])]; };
const J = {}; skin.listJoints().forEach((n, k) => J[n.getName()] = inv(Array.from(ibm.slice(16*k, 16*k+16))));
console.log('hand.L', J['hand.L'].map(v=>v.toFixed(3)), 'finger.L.1.01', J['finger.L.1.01'].map(v=>v.toFixed(3)), 'head', J['head'].map(v=>v.toFixed(3)), 'foot.L', J['foot.L'].map(v=>v.toFixed(3)));
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.hypot(a[0],a[1],a[2]);
const sm=(e0,e1,x)=>{const t=Math.min(1,Math.max(0,(x-e0)/(e1-e0)));return t*t*(3-2*t);};
const findPrim=(meshPrefix, mat)=>{const out=[];for(const m of doc.getRoot().listMeshes())if(m.getName().startsWith(meshPrefix))for(const p of m.listPrimitives())if(p.getMaterial()?.getName()===mat)out.push(p);return out;};
// ---- subdivision (red-green inside one primitive)
function subdivide(prim, selTri) {
  const mname = prim.listParents().find(p=>p.propertyType==='Mesh')?.getName()||'';
  if (/^(GLOVE |BODY |visual_torso_outfit|gear_white_pack)/.test(mname)) return 0; // protected: exact original vertex count/order
  const idx = Array.from(prim.getIndices().getArray()); const P = prim.getAttribute('POSITION').getArray();
  const nT = idx.length/3; const split = new Map(); const ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
  const cen=t=>{const c=[0,0,0];for(let q=0;q<3;q++){const v=idx[3*t+q];c[0]+=P[3*v]/3;c[1]+=P[3*v+1]/3;c[2]+=P[3*v+2]/3;}return c;};
  let nsel=0; for(let t=0;t<nT;t++) if(selTri(cen(t))){nsel++;for(let q=0;q<3;q++)split.set(ek(idx[3*t+q],idx[3*t+(q+1)%3]),-1);}
  if(!nsel) return 0;
  const sems=prim.listSemantics(); const attrs=sems.map(s=>prim.getAttribute(s)); const tg=prim.listTargets().map(t=>t.listSemantics().map(s=>t.getAttribute(s)));
  const n0=P.length/3; const newPairs=[]; let nv=n0; for(const k of split.keys()){split.set(k,nv++);newPairs.push(k.split('_').map(Number));}
  const grow=(acc,fn)=>{const e=acc.getElementSize(),src=acc.getArray(),dst=new src.constructor((nv)*e);dst.set(src);
    newPairs.forEach(([a,b],i)=>{const o=(n0+i)*e;fn(dst,o,src,a*e,b*e,e);});const c=acc.clone();c.setArray(dst);return c;};
  const lerp=(d,o,s,a,b,e)=>{for(let q=0;q<e;q++)d[o+q]=(s[a+q]+s[b+q])/2;};
  const lerpN=(d,o,s,a,b,e)=>{lerp(d,o,s,a,b,e);const l=Math.hypot(d[o],d[o+1],d[o+2])||1;d[o]/=l;d[o+1]/=l;d[o+2]/=l;};
  const J0=prim.getAttribute('JOINTS_0').getArray(), W0=prim.getAttribute('WEIGHTS_0').getArray();
  const mixJW=newPairs.map(([a,b])=>{const m=new Map();for(const v of [a,b])for(let q=0;q<4;q++){const j=J0[4*v+q],w=W0[4*v+q]/2;if(w>0)m.set(j,(m.get(j)||0)+w);}
    const top=[...m.entries()].sort((x,y)=>y[1]-x[1]).slice(0,4);const s=top.reduce((z,x)=>z+x[1],0)||1;while(top.length<4)top.push([0,0]);return top.map(([j,w])=>[j,w/s]);});
  sems.forEach((s,i)=>{const a=attrs[i];let c;
    if(s==='JOINTS_0'){c=grow(a,(d,o,src,aa,bb,e)=>{});const d=c.getArray();mixJW.forEach((jw,k)=>{for(let q=0;q<4;q++)d[(n0+k)*4+q]=jw[q][0];});}
    else if(s==='WEIGHTS_0'){c=grow(a,(d,o,src,aa,bb,e)=>{});const d=c.getArray();mixJW.forEach((jw,k)=>{for(let q=0;q<4;q++)d[(n0+k)*4+q]=jw[q][1];});}
    else if(s==='NORMAL')c=grow(a,lerpN);
    else if(s==='TANGENT')c=grow(a,(d,o,src,aa,bb,e)=>{lerpN(d,o,src,aa,bb,3);d[o+3]=src[aa+3];});
    else c=grow(a,lerp);
    prim.setAttribute(s,c);});
  prim.listTargets().forEach((t,ti)=>t.listSemantics().forEach((s,si)=>t.setAttribute(s,grow(tg[ti][si],lerp))));
  const out=[]; for(let t=0;t<nT;t++){const v=[idx[3*t],idx[3*t+1],idx[3*t+2]];const m=[0,1,2].map(q=>split.get(ek(v[q],v[(q+1)%3])));const k=m.filter(x=>x!==undefined).length;
    if(k===0){out.push(...v);continue;}
    if(k===3){out.push(v[0],m[0],m[2], m[0],v[1],m[1], m[2],m[1],v[2], m[0],m[1],m[2]);continue;}
    // rotate so first split edge is q
    for(let r=0;r<3;r++){const a=v[r],b=v[(r+1)%3],c=v[(r+2)%3],mab=m[r],mbc=m[(r+1)%3],mca=m[(r+2)%3];
      if(k===1&&mab!==undefined){out.push(a,mab,c, mab,b,c);break;}
      if(k===2&&mab!==undefined&&mbc!==undefined){out.push(a,mab,c, mab,mbc,c, mab,b,mbc);break;}}}
  const ia=prim.getIndices().clone(); ia.setArray(nv>65535?Uint32Array.from(out):Uint16Array.from(out)); prim.setIndices(ia);
  return out.length/3-nT;
}
// ---- displacement along position-welded smooth normal, then normal-delta blend
function displace(prims, field, opt={}) {
  // field(p, n) -> scalar offset (m) along n, or [dx,dy,dz]
  const all=[]; for(const p of prims){ const P=p.getAttribute('POSITION').getArray(), I=p.getIndices().getArray(); all.push({p,P,I}); }
  const key=(P,i)=>Math.round(P[3*i]*1e5)+','+Math.round(P[3*i+1]*1e5)+','+Math.round(P[3*i+2]*1e5);
  const smoothN=()=>{const M=new Map();for(const {P,I} of all)for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],c=I[t+2];
      const u=sub([P[3*b],P[3*b+1],P[3*b+2]],[P[3*a],P[3*a+1],P[3*a+2]]),v=sub([P[3*c],P[3*c+1],P[3*c+2]],[P[3*a],P[3*a+1],P[3*a+2]]);const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
      for(const x of [a,b,c]){const k=key(P,x);const m=M.get(k)||[0,0,0];m[0]+=n[0];m[1]+=n[1];m[2]+=n[2];M.set(k,m);}}
    for(const [k,m] of M){const l=len(m)||1;M.set(k,[m[0]/l,m[1]/l,m[2]/l]);}return M;};
  const N0=smoothN(); const moved=new Map(); let cnt=0, maxd=0;
  const bnd=new Set(); if(opt.maskBorder){const E=new Map();for(const {P,I} of all)for(let t=0;t<I.length;t+=3)for(let q=0;q<3;q++){const a=key(P,I[t+q]),b=key(P,I[t+(q+1)%3]);if(a===b)continue;const k=a<b?a+'#'+b:b+'#'+a;E.set(k,(E.get(k)||0)+1);}
    for(const [k,c] of E)if(c===1){const [a,b]=k.split('#');bnd.add(a);bnd.add(b);}}
  const bpts=[]; if(opt.maskBorder){for(const k of bnd){const v=k.split(',').map(Number);bpts.push([v[0]/1e5,v[1]/1e5,v[2]/1e5]);}}
  const bfall=k=>{if(!bpts.length)return 1;const v=k.split(',').map(x=>Number(x)/1e5);let m=1e9;for(const b of bpts){const dd=(v[0]-b[0])**2+(v[1]-b[1])**2+(v[2]-b[2])**2;if(dd<m)m=dd;}return sm(0.004,(opt.borderR||0.02),Math.sqrt(m));};
  const ring=new Set(); if(opt.maskBorder){for(const {P,I} of all)for(let t=0;t<I.length;t+=3){const ks=[0,1,2].map(q=>key(P,I[t+q]));if(ks.some(k=>bnd.has(k)))ks.forEach(k=>{if(!bnd.has(k))ring.add(k);});}}
  for(const {P} of all) for(let i=0;i<P.length/3;i++){const k=key(P,i);let d=moved.get(k);
    if(d===undefined){const p=[P[3*i],P[3*i+1],P[3*i+2]];const n=N0.get(k);let f=field(p,n);if(typeof f==='number')f=[n[0]*f,n[1]*f,n[2]*f];const mk=opt.maskBorder?bfall(k):1;f=f.map(x=>x*AMP*mk);d=f;moved.set(k,d);}
  }
  // apply (after all keys computed so seams match)
  const ks=[]; for(const o of all){o.K=[];for(let i=0;i<o.P.length/3;i++)o.K.push(key(o.P,i));}
  for(const o of all)for(let i=0;i<o.P.length/3;i++){const d=moved.get(o.K[i]);if(!d)continue;const m=len(d);if(m>0){cnt++;maxd=Math.max(maxd,m);}o.P[3*i]+=d[0];o.P[3*i+1]+=d[1];o.P[3*i+2]+=d[2];}
  const N1=smoothN();
  for(const o of all){const N=o.p.getAttribute('NORMAL').getArray();const T=o.p.getAttribute('TANGENT')?.getArray();
    for(let i=0;i<o.P.length/3;i++){const k=key(o.P,i);const a=N0.get(o.K[i]),b=N1.get(k);if(!a||!b)continue;const dn=sub(b,a);if(len(dn)<1e-6)continue;
      let n=[N[3*i]+dn[0],N[3*i+1]+dn[1],N[3*i+2]+dn[2]];const l=len(n)||1;n=n.map(x=>x/l);N[3*i]=n[0];N[3*i+1]=n[1];N[3*i+2]=n[2];
      if(T){const t=[T[4*i],T[4*i+1],T[4*i+2]];const dd=dot(t,n);let t2=[t[0]-n[0]*dd,t[1]-n[1]*dd,t[2]-n[2]*dd];const l2=len(t2)||1;T[4*i]=t2[0]/l2;T[4*i+1]=t2[1]/l2;T[4*i+2]=t2[2]/l2;}}
    o.p.getAttribute('POSITION').setArray(o.P);}
  for(const o of all){const a=o.p.getAttribute('POSITION');const P=a.getArray();const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<P.length;i+=3)for(let q=0;q<3;q++){mn[q]=Math.min(mn[q],P[i+q]);mx[q]=Math.max(mx[q],P[i+q]);}a.setMin?.(mn);}
  return {cnt, maxd};
}
// crease profile: sharp inward valleys, soft ridges. u in [0,1) periodic
const crease = u => { const s = Math.abs(Math.sin(Math.PI*u)); return -((1 - s) ** 3) + 0.25 * (s ** 4); };
const g = (p, c, r) => Math.exp(-(len(sub(p, c)) ** 2) / (r * r));
const report = [];
// ===== TORSO DEPTH (sculpt3): chest, stomach, slight belly, lower-back/waist volume.
// Monotonic z-mapping per (x,y): inside the body slab [ZB,ZF] depth is scaled, outside it is translated,
// so every layer (skin, shirt, sash, buttons, belt, harness, jetpack) keeps its order -> nothing can poke through.
const ZC=-0.02, ZF=0.08, ZB=-0.12;
const T = parseFloat(process.env.TORSO || '1.3');
const wx = x => sm(0.215, 0.11, Math.abs(x));
const Fy = y => T*(0.021*Math.exp(-(((y-1.31)/0.08)**2)) + 0.032*Math.exp(-(((y-1.10)/0.07)**2)) + 0.012*Math.exp(-(((y-1.20)/0.07)**2)) + 0.016*Math.exp(-(((y-1.035)/0.055)**2)));
const By = y => T*(0.016*Math.exp(-(((y-1.10)/0.085)**2)) + 0.009*Math.exp(-(((y-1.36)/0.08)**2)));
function dz(p){ const w=wx(p[0]); if(w<=0) return 0; const F=Fy(p[1])*w, B=By(p[1])*w; const z=p[2];
  if(z>=ZC) return z<=ZF ? F*(z-ZC)/(ZF-ZC) : F;
  return z>=ZB ? -B*(ZC-z)/(ZC-ZB) : -B; }

const SPORRAN=/^visual_sporran/;
for (const mesh of doc.getRoot().listMeshes()) {
  const prims=mesh.listPrimitives();
  if (SPORRAN.test(mesh.getName())) {
    // hangs from the belt: rigid shift by the belt-front displacement (belt is below the bulge -> ~0)
    const s = dz([0, 1.0, 0.12]); report.push(`${mesh.getName()}: rigid dz ${(s*1000).toFixed(1)} mm`);
    if (s>1e-5) report.push('  '+JSON.stringify(displace(prims, ()=>[0,0,s])));
    continue;
  }
  const r = displace(prims, p=>[0,0,dz(p)]);
  if (r.cnt) report.push(`${mesh.getName()}: ${JSON.stringify(r)}`);
}
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepIndices: true, keepSolidTextures: true }));
for (const a of doc.getRoot().listAccessors()) if (a.getSparse && a.getSparse()) a.setSparse(false);
let tris=0; for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives())tris+=p.getIndices().getCount()/3;
await io.write(outp, doc); console.log(report.join('\n')); console.log('TOTAL TRIS', tris);
