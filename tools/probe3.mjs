import {serve,open,gen,flat} from './boot.mjs';
import fs from 'node:fs';
const port=+process.env.PORT||17313; const s=await serve(process.argv[2],port);
const {b,p,errs,cerr}=await open(`http://127.0.0.1:${port}/game.html?glen=1&nosw=1`);
await gen(p); await flat(p);
await p.evaluate(()=>{camMode=1;}); await p.waitForTimeout(6000);
const r=await p.evaluate(()=>{const P=window.__pilot1235; const m=[...P.instances][0]; const pl=m.userData.pilot; const out={q:QUALITY};
 let torso,head,tex={}; m.traverse(o=>{if(!o.isMesh)return; if(o.name==='visual_torso_outfit001')torso=o; if(o.name==='visual_head_hair_eyes_1')head=o;});
 const bb=g=>{g.computeBoundingBox();const b=g.boundingBox;return [b.min.toArray().map(v=>+v.toFixed(3)),b.max.toArray().map(v=>+v.toFixed(3))];};
 out.torsoBB=bb(torso.geometry); out.headBB=bb(head.geometry); out.torsoIdx=torso.geometry.index&&torso.geometry.index.count; out.headIdx=head.geometry.index&&head.geometry.index.count;
 // bones bind positions
 const sk=head.skeleton; out.bones={}; for(let i=0;i<sk.bones.length;i++){const n=sk.bones[i].name; if(/neck|head|spine002|clavicle|pelvis|thigh|shin/.test(n)){const inv=sk.boneInverses[i].clone().invert(); const v=new THREE.Vector3().setFromMatrixPosition(inv); out.bones[n]=v.toArray().map(x=>+x.toFixed(3));}}
 out.bindMatrixIdentity=head.bindMatrix.equals(new THREE.Matrix4()); out.torsoBindId=torso.bindMatrix.equals(new THREE.Matrix4());
 // boundary edges on welded positions
 const g=torso.geometry, pos=g.attributes.position, idx=g.index.array; const key=i=>Math.round(pos.getX(i)*1e4)+','+Math.round(pos.getY(i)*1e4)+','+Math.round(pos.getZ(i)*1e4);
 const wid=new Map(), w=new Int32Array(pos.count); for(let i=0;i<pos.count;i++){const k=key(i); if(!wid.has(k))wid.set(k,wid.size); w[i]=wid.get(k);}
 const E=new Map(); for(let t=0;t<idx.length;t+=3)for(let e=0;e<3;e++){const a=w[idx[t+e]],c=w[idx[t+(e+1)%3]];const k=a<c?a+'_'+c:c+'_'+a;E.set(k,(E.get(k)||0)+1);}
 const bw=new Set(); for(const [k,n] of E) if(n===1){const [a,c]=k.split('_');bw.add(+a);bw.add(+c);}
 // per welded vertex representative pos
 const rep=new Map(); for(let i=0;i<pos.count;i++) if(bw.has(w[i])&&!rep.has(w[i])) rep.set(w[i],[pos.getX(i),pos.getY(i),pos.getZ(i)]);
 const pts=[...rep.values()]; out.boundaryWelded=pts.length; out.boundaryRaw=[...Array(pos.count).keys()].filter(i=>bw.has(w[i])).length;
 // histogram by y
 const hist={}; for(const q of pts){const k=(Math.floor(q[1]*20)/20).toFixed(2); hist[k]=(hist[k]||0)+1;} out.hist=hist;
 out.neckPts=pts.filter(q=>q[1]>1.3).map(q=>q.map(v=>+v.toFixed(3)));
 // head skin texture
 const hm=head.material; out.headMat=hm.name; out.headMap=hm.map&&{w:hm.map.image.width,uuid:hm.map.uuid,enc:hm.map.encoding,flipY:hm.map.flipY,mip:hm.map.generateMipmaps};
 const maps=new Map(); m.traverse(o=>{if(o.isMesh&&o.material&&o.material.map&&/Skin/.test(o.material.name))maps.set(o.material.name+':'+o.name,o.material.map.uuid)}); out.skinMaps=Object.fromEntries(maps);
 out.normalMap=hm.normalMap&&hm.normalMap.image&&hm.normalMap.image.width; out.rough=hm.roughness; out.color=hm.color.getHexString();
 return out;});
fs.writeFileSync('/workspace/modelz-work/logs/probe3.json',JSON.stringify(r,null,1)); console.log('errs',errs,cerr.slice(0,5));
await b.close(); s.kill();
