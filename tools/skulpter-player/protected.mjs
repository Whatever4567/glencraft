// Protected meshes must keep the EXACT original vertex count + order (old in-game patches index them).
import { NodeIO } from '@gltf-transform/core';
const io=new NodeIO(); const A=await io.read(process.argv[2]), B=await io.read(process.argv[3]);
const RX=/^(GLOVE |BODY |visual_torso_outfit|gear_white_pack)/; const out=[]; let ok=true;
for(const ma of A.getRoot().listMeshes()){ if(!RX.test(ma.getName()))continue; const mb=B.getRoot().listMeshes().find(m=>m.getName()===ma.getName());
  ma.listPrimitives().forEach((pa,pi)=>{const pb=mb.listPrimitives()[pi]; const na=pa.getAttribute('POSITION').getCount(), nb=pb.getAttribute('POSITION').getCount();
    const ia=pa.getIndices().getArray(), ib=pb.getIndices().getArray(); const idxSame=ia.length===ib.length&&ia.every((v,k)=>v===ib[k]);
    const fixed=pa.listSemantics().filter(s=>!['POSITION','NORMAL','TANGENT'].includes(s)); let attrSame=true;
    for(const s of fixed){const x=pa.getAttribute(s).getArray(),y=pb.getAttribute(s)?.getArray(); if(!y||x.length!==y.length||x.some((v,k)=>v!==y[k]))attrSame=false;}
    let tgSame=pa.listTargets().length===pb.listTargets().length; pa.listTargets().forEach((t,ti)=>t.listSemantics().forEach(s=>{const x=t.getAttribute(s).getArray(),y=pb.listTargets()[ti].getAttribute(s).getArray();if(x.length!==y.length||x.some((v,k)=>Math.abs(v-y[k])>1e-7))tgSame=false;}));
    const P=pa.getAttribute('POSITION').getArray(),Q=pb.getAttribute('POSITION').getArray(); let mx=0,moved=0; for(let k=0;k<P.length;k+=3){const d=Math.hypot(P[k]-Q[k],P[k+1]-Q[k+1],P[k+2]-Q[k+2]);if(d>1e-7)moved++;mx=Math.max(mx,d);}
    const good=na===nb&&idxSame&&attrSame&&tgSame; ok=ok&&good;
    out.push(`${good?'OK  ':'FAIL'} ${ma.getName()} | ${pa.getMaterial().getName()}: verts ${na}->${nb}, indices ${idxSame?'identical':'DIFF'}, ${fixed.join('/')} ${attrSame?'identical':'DIFF'}, morphs ${tgSame?'identical':'DIFF'}, sculpt moved ${moved} verts (max ${(mx*1000).toFixed(1)} mm)`);});}
console.log('PROTECTED MESHES (exact original vertex count + order): '+(ok?'ALL OK':'FAIL')); console.log(out.join('\n'));
