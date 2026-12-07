import {serve,open,gen,flat} from './boot.mjs';
const s=await serve(process.argv[2],17481); const {b,p}=await open('http://127.0.0.1:17481/game.html?glen=1&nosw=1');
await gen(p);
for(let i=0;i<20;i++){ const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){} return !!(typeof worldModel!=='undefined'&&worldModel);}); if(ok)break; await p.waitForTimeout(1500); }
await flat(p); await p.evaluate(()=>{ for(let i=0;i<3&&camMode!==1;i++){try{toggleCamera();}catch(_){}} }); await p.waitForTimeout(4000);
console.log(JSON.stringify(await p.evaluate(()=>{const m=worldModel; const out={far:m.userData.pilot.farActive, dist:+camera.position.distanceTo(m.position).toFixed(2), nearVis:m.userData.pilot.near.root.visible, has:!!m.userData.mdlCloth, pilot:!!m.userData.pilot, inst:__pilot1235.instances.has(m), U:window.__mdlCloth&&{models:__mdlCloth.models,steps:__mdlCloth.steps,err:__mdlCloth.err}, kilts:[]};
 m.traverse(o=>{if(o.isMesh&&/Kilt|kilt/.test(o.name+(o.material&&o.material.name)))out.kilts.push([o.name,o.material.name,o.visible,o.parent&&o.parent.name, !!o.onBeforeRender&&String(o.onBeforeRender).slice(0,60)]);});
 const pm=[...__pilot1235.instances].map(x=>[x===m, !!x.userData.mdlCloth]); out.pm=pm; return out;})));
await b.close(); s.kill();
