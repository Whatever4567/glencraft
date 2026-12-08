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
// ===== 1. FACE: nose, ears, lips, eyelids (sculpt2: denser + stronger)
const head = findPrim('visual_head_hair_eyes', 'HeadSkin_CC0_toned');
const EYE={L:[0.0282,1.678,0.063],R:[-0.0284,1.678,0.063]};
const FS = parseFloat(process.env.FACE || '1');
const inNose=c=>Math.abs(c[0])<0.021 && c[1]>1.627 && c[1]<1.652 && c[2]>0.082;
const inEar=c=>Math.abs(c[0])>0.071 && c[1]>1.645 && c[1]<1.705 && c[2]<0.0 && c[2]>-0.045;
const inLips=c=>Math.abs(c[0])<0.022 && c[1]>1.603 && c[1]<1.616 && c[2]>0.075;
const inLid=c=>[EYE.L,EYE.R].some(e=>Math.abs(c[0]-e[0])<0.019 && c[1]>e[1]-0.004 && c[1]<e[1]+0.017 && c[2]>0.055);
report.push('head subdiv +'+(process.env.TV==='1'?0:subdivide(head[0], c=>inNose(c)||inEar(c)||inLips(c))));
report.push('face disp '+JSON.stringify(displace(head, (p,n)=>{
  let d=0; const ax=Math.abs(p[0]);
  // nose: crisper tip + defined bridge ridge, deep alar groove, fuller wings, nostril shadow under the tip
  d += 0.0022*g(p,[0,1.644,0.101],0.008);
  d += 0.0012*g(p,[0,1.668,0.095],0.010)*sm(0.006,0,ax);
  for(const sx of [-1,1]){ const ala=[sx*0.016,1.636,0.088]; const r=len(sub(p,ala));
    d += -0.0022*Math.exp(-((r-0.0080)**2)/(0.0020**2))*sm(1.624,1.632,p[1])*sm(0.008,0.012,Math.abs(p[0]))*(p[0]*sx>0?1:0);
    d += 0.0016*g(p,[sx*0.0165,1.6355,0.091],0.005);
    d += -0.0009*g(p,[sx*0.0065,1.630,0.088],0.0030); }       // nostril openings
  // lips: vermilion border ridge, philtrum columns, mouth-corner crease
  const lipLineU = Math.exp(-((p[1]-1.6125)**2)/(0.0012**2))*sm(0.024,0.012,ax);   // upper lip edge
  d += 0.0010*lipLineU;
  for(const sx of [-1,1]) d += 0.0007*g(p,[sx*0.0045,1.620,0.088],0.003);         // philtrum columns
  d += -0.0006*g(p,[0,1.620,0.088],0.0025);                                         // philtrum groove
  d += -0.0012*Math.exp(-((p[1]-1.6075)**2)/(0.0009**2))*sm(0.022,0.010,ax)*(p[2]>0.07?1:0); // mouth line shadow
  for(const sx of [-1,1]) d += -0.0012*g(p,[sx*0.0235,1.607,0.076],0.004);         // corners
  // eyelids: upper lid crease + lid fold thickness
  for(const k of ['L','R']){ const e=EYE[k]; const dx=(p[0]-e[0])/0.017;
    const arc = e[1]+0.0105 - 0.004*dx*dx;   // crease arc above the eye
    const w = sm(1.05,0.75,Math.abs(dx))*(p[2]>0.055?1:0);
    d += -0.0012*Math.exp(-((p[1]-arc)**2)/(0.0016**2))*w;
    d += 0.0006*Math.exp(-((p[1]-(arc-0.0045))**2)/(0.0018**2))*w; }
  // ears: strong helix rim, antihelix ridge, deep concha
  if(ax>0.064 && p[1]>1.62 && p[1]<1.73 && p[2]<0.03 && p[2]>-0.065){
    const ec=[Math.sign(p[0])*0.078,1.672,-0.022]; const r=Math.hypot(p[1]-ec[1],(p[2]-ec[2])*1.25);
    const side=sm(0.068,0.078,ax);
    d += 0.0032*sm(0.017,0.026,r)*sm(0.040,0.030,r)*side;
    d += 0.0016*Math.exp(-((r-0.013)**2)/(0.0025**2))*side;
    d += -0.0035*sm(0.012,0.004,r)*side;
  }
  return d*FS;})));
// ===== 2. HANDS: knuckles + finger joint creases (sculpt2: subdivided fingers, dorsal-only bumps)
for (const side of ['L','R']) {
  const hp = findPrim(side==='L'?'GLOVE | L':'GLOVE | R', 'HeadSkin_CC0_toned');
  const H=J['hand.'+side]; const kn=[0,1,2,3].map(f=>J[`finger.${side}.${f}.01`]), mid=[0,1,2,3].map(f=>J[`finger.${side}.${f}.02`]);
  const u0=sub(kn[1],H), ul=len(u0), U=u0.map(x=>x/ul); const lat=sub(kn[3],kn[0]);
  let dor=[U[1]*lat[2]-U[2]*lat[1],U[2]*lat[0]-U[0]*lat[2],U[0]*lat[1]-U[1]*lat[0]]; const dl=len(dor); dor=dor.map(x=>x/dl);
  if (dor[0]*Math.sign(H[0]) < 0) dor=dor.map(x=>-x);   // back of hand faces away from the thigh
  console.log('hand',side,'dorsal',dor.map(v=>v.toFixed(2)).join(','));
  report.push('hand '+side+' subdiv +'+subdivide(hp[0], c=>kn.some((k,f)=>len(sub(c,k))<0.014) || mid.some(m=>len(sub(c,m))<0.010)));
  report.push('hand '+side+' disp '+JSON.stringify(displace(hp,(p,n)=>{
    let d=0; const back=Math.max(0,dot(n,dor));
    for(let f=0;f<4;f++){ const a=kn[f], b=mid[f]; const ax=sub(b,a), L=len(ax), u=ax.map(x=>x/L);
      const o=sub(p,a); const along=dot(o,u); const rad=len(sub(o,u.map(x=>x*along)));
      d += 0.0030*back*Math.exp(-(len(o)**2)/(0.0075**2));                        // knuckle
      d += -0.0007*back*Math.exp(-((len(sub(p,[(a[0]+kn[Math.min(3,f+1)][0])/2,(a[1]+kn[Math.min(3,f+1)][1])/2,(a[2]+kn[Math.min(3,f+1)][2])/2]))**2)/(0.005**2)))*(f<3?1:0); // valley between knuckles
      if (rad < 0.013) for(const t of [L, L*0.5]) d += -0.0013*Math.exp(-((along-t)**2)/(0.0018**2)); // crease rings
      d += 0.0007*back*Math.exp(-((along-L)**2)/(0.003**2))*(rad<0.013?1:0);       // knuckle over PIP joint
    }
    // tendons fanning from wrist to knuckles on the back of the hand
    for(let f=0;f<4;f++){ const a=H, b=kn[f]; const ab=sub(b,a), L=len(ab), u=ab.map(x=>x/L); const o=sub(p,a); const t=dot(o,u)/L;
      if(t>0.25&&t<0.95){ const rad=len(sub(o,u.map(x=>x*t*L))); d += 0.0007*back*Math.exp(-(rad*rad)/(0.0025**2))*sm(0.25,0.45,t); } }
    return d; })));
}
// ===== 3. BOOTS: welt lip on the sole edge, defined heel, slightly squarer toe box
for (const side of ['L','R']) {
  const sole = findPrim(side==='L'?'BODY | L':'BODY | R','Scottish_BrogueSole_1c120b'), up = findPrim(side==='L'?'BODY | L':'BODY | R','Scottish_BrogueLeather_4a2e1b');
  const F=J['foot.'+side];
  const all=[...sole,...up];
  
  report.push('boot '+side+' disp '+JSON.stringify(displace(all,(p,n)=>{
    const h=[p[0]-F[0],0,p[2]-(F[2]+0.03)]; const hl=Math.hypot(h[0],h[2])||1; const hd=[h[0]/hl,0,h[2]/hl];
    let off=[0,0,0];
    // welt: sole band between y 0.012..0.03 pushed outward 2mm
    const welt = sm(0.006,0.014,p[1])*sm(0.034,0.022,p[1]);
    off=off.map((x,q)=>x+hd[q]*0.002*welt);
    // heel block: back of sole (z behind ankle) flattened down/back edge
    const heel = sm(F[2]-0.01,F[2]-0.04,p[2])*sm(0.04,0.0,p[1]); off[2]-= 0.0015*heel;
    // toe box: front 3cm slightly squared (flatten top, widen sides)
    const toe = sm(0.12,0.16,p[2])*sm(0.02,0.05,p[1]); off[1]-=0.0012*toe*sm(0.06,0.1,p[1]+0.04); off[0]+=Math.sign(p[0]-F[0])*0.0008*toe;
    return off; })));
}
// ===== 4. KILT: pleat relief at back/sides + crisp hem
{ const kilt = findPrim('visual_kilt_clothing','Scottish_KiltTartan_Pleated');
  report.push('kilt subdiv +'+subdivide(kilt[0], c=>c[1]<0.645 && !(c[2]>0.06 && Math.abs(c[0])<0.17)));
  const NP = 30; // pleats round the back half
  report.push('kilt disp '+JSON.stringify(displace(kilt,(p,n)=>{
    const ang=Math.atan2(p[0],-p[2]); // 0 at back centre
    const apron = sm(0.03,0.08,p[2])*sm(0.19,0.15,Math.abs(p[0])); // front apron stays flat
    const band = sm(1.0,0.86,p[1]); // pleats open towards the hem
    let d = CLOTH*0.0042*crease((ang/(2*Math.PI))*NP*2 + 0.5) * band * (1-apron);
    d += 0.0012*sm(0.605,0.585,p[1]);
    const r=Math.hypot(p[0],p[2])||1; return [p[0]/r*d,0,p[2]/r*d]; })));
}
// ===== 5. SHIRT: waist blousing creases, shoulder/armpit drag folds; sleeve folds
{ const shirt = findPrim('visual_torso_outfit','Scottish_Linen_eee6d6');
  report.push('shirt subdiv +'+subdivide(shirt[0], c=>(c[1]<1.09&&c[1]>1.012)));
  report.push('shirt disp '+JSON.stringify(displace(shirt,(p,n)=>{
    let d=0; const ang=Math.atan2(p[0],p[2]);
    // waist: vertical blousing creases above the belt, irregular spacing
    const w = sm(0.995,1.02,p[1])*sm(1.16,1.06,p[1]);
    d += CLOTH*0.0045*w*0.6*(1+crease(ang*3.2/Math.PI + 0.35*Math.sin(ang*5.0+1.3)));  // sculpt2: outward-only blousing so the belt can't poke through
    // armpit/shoulder drag folds: diagonal creases radiating from the armpit
    for(const sx of [-1,1]){ const ap=[sx*0.17,1.36,0.0]; const dx=(p[0]-ap[0])*sx, dy=p[1]-ap[1]; const r=Math.hypot(dx,dy);
      const a=Math.atan2(dy,-dx); const m=sm(0.11,0.04,r)*sm(0.0,0.02,r)*sm(0.08,0.12,Math.abs(p[0]));
      d += CLOTH*0.0035*m*crease(a*4/Math.PI + 0.2); }
    const r=Math.hypot(p[0],p[2]+0.01)||1; return [p[0]/r*d,0,(p[2]+0.01)/r*d]; }, {maskBorder:true,borderR:0.025})));
  for (const side of ['L','R']) {
    const sl = findPrim(side==='L'?'GLOVE | L':'GLOVE | R','Scottish_Linen_eee6d6');
    report.push('sleeve '+side+' subdiv +'+subdivide(sl[0], c=>c[1]<1.272));
    const U=J['upper_arm.'+side], F=J['forearm.'+side]; const ax=sub(F,U), L=len(ax), u=ax.map(x=>x/L);
    report.push('sleeve '+side+' disp '+JSON.stringify(displace(sl,(p,n)=>{
      const along=dot(sub(p,U),u)/L; const r=sub(sub(p,U),u.map(x=>x*along*L)); const th=Math.atan2(r[2],r[0]);
      // bunched folds toward the hem and in the armpit side, a little twist
      const m=sm(0.15,0.45,along);
      const d=CLOTH*0.0035*m*0.6*(1+crease(along*9 + 0.6*Math.sin(th*2+1))); /* outward-only so the arm can't poke through */ const rl=len(r)||1; return r.map(x=>x/rl*d); }, {maskBorder:true,borderR:0.035})));
  }
}
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepIndices: true, keepSolidTextures: true }));
for (const a of doc.getRoot().listAccessors()) if (a.getSparse && a.getSparse()) a.setSparse(false);
let tris=0; for(const m of doc.getRoot().listMeshes())for(const p of m.listPrimitives())tris+=p.getIndices().getCount()/3;
await io.write(outp, doc); console.log(report.join('\n')); console.log('TOTAL TRIS', tris);
