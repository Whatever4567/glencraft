import {serve,open,gen,flat} from './boot.mjs';
import fs from 'node:fs';
const port=+process.env.PORT||17312; const s=await serve(process.argv[2],port);
const {b,p,errs,cerr}=await open(`http://127.0.0.1:${port}/game.html?glen=1&nosw=1`);
await gen(p); await flat(p);
await p.evaluate(()=>{camMode=1;}); await p.waitForTimeout(6000);
const r=await p.evaluate(()=>{const P=window.__pilot1235; const out={inst:[]};
 const insts=P.instances; out.instType=Object.prototype.toString.call(insts); 
 const list=insts instanceof Map?[...insts.values()]:Array.isArray(insts)?insts:(insts&&insts.size!==undefined?[...insts]:Object.values(insts||{}));
 out.n=list.length;
 for(const m of list.slice(0,2)){ const pl=m.userData&&m.userData.pilot; const o={name:m.name,ud:Object.keys(m.userData||{}),pilot:pl&&Object.keys(pl)};
  if(pl&&pl.near){o.near=Object.keys(pl.near); o.regions=pl.near.regions&&Object.fromEntries(Object.entries(pl.near.regions).map(([k,v])=>[k,v&&v.o&&v.o.name]));
   const ms=[]; const root=pl.near.root||pl.near.scene||pl.near.o||m; 
   m.traverse(x=>{ if(x.isMesh){const g=x.geometry;const mats=[].concat(x.material).map(mm=>mm&&(mm.name+'|'+mm.type+'|map:'+(mm.map&&mm.map.image?(mm.map.image.width+'x'+mm.map.image.height+':'+(mm.map.image.constructor.name)):'-')+'|uuid:'+mm.uuid.slice(0,6)));
     ms.push({n:x.name,p:x.parent&&x.parent.name,skin:!!x.isSkinnedMesh,v:g.attributes.position.count,morph:x.morphTargetDictionary?Object.keys(x.morphTargetDictionary):null,mats,vis:x.visible,attrs:Object.keys(g.attributes)});}
   });
   o.meshes=ms;
   const bones=[]; m.traverse(x=>{if(x.isBone)bones.push(x.name)}); o.bones=bones;
  }
  out.inst.push(o);}
 return out;});
fs.writeFileSync('/workspace/modelz-work/logs/probe2.json',JSON.stringify(r,null,1)); console.log('errs',errs,cerr.slice(0,5));
await b.close(); s.kill();
