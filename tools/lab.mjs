// node lab.mjs DIR OUT [url-suffix]: face close-ups (on/off), FP hand, state dump
import {serve,open,gen,flat} from './boot.mjs';
import fs from 'node:fs';
const DIR=process.argv[2], OUT=process.argv[3]; fs.mkdirSync(OUT,{recursive:true});
const port=+process.env.PORT||17321; const s=DIR.startsWith('http')?null:await serve(DIR,port);
const base=DIR.startsWith('http')?DIR:`http://127.0.0.1:${port}/`;
const {b,p,errs,cerr}=await open(base+`game.html?glen=1&nosw=1&fresh=${Date.now()}`,{tv:!!process.env.TV});
const R={}; const log=(k,v)=>{R[k]=v;console.log(k,JSON.stringify(v));fs.writeFileSync(OUT+'/results.json',JSON.stringify(R,null,1));};
log('ver',await p.evaluate(()=>GAME_VERSION));
log('gen',await gen(p)); log('flat',await flat(p));
await p.evaluate(()=>{ for(const k in keys)keys[k]=false; selId=0; try{setHeld(0);}catch(_){}
  window.__labFace=0; const r0=renderer.render.bind(renderer); const v=new THREE.Vector3(), h=new THREE.Vector3();
  renderer.render=function(sc,cam){ if(window.__labFace&&sc===scene){ try{ let best=null; const m=worldModel; let hb=null; m.traverse(o=>{if(!hb&&o.isBone&&o.name==='head')hb=o;}); if(hb){ hb.getWorldPosition(h); best=h; window.__labHead=[h.x,h.y,h.z,cam.position.x,cam.position.y,cam.position.z]; }
     if(best){ best.y+=0.06; v.copy(cam.position).sub(best).normalize(); cam.position.copy(best).addScaledVector(v,window.__labFace); cam.lookAt(best); cam.updateMatrixWorld(true);} }catch(e){window.__labErr=String(e);} }
    return r0(sc,cam); }; });
const st=()=>p.evaluate(()=>{const U=window.__mdlNeck; return U&&Object.fromEntries(Object.entries(U).filter(([k,v])=>typeof v!=='function'&&typeof v!=='object'||k==='err'));});
// third person front
for(let i=0;i<20;i++){ const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){} return !!(typeof worldModel!=='undefined'&&worldModel);}); if(ok)break; await p.waitForTimeout(1500); }
await p.evaluate(()=>{ for(let i=0;i<3&&camMode!==2;i++){try{toggleCamera();}catch(_){}} if(camMode!==2)camMode=2; P.pitch=-0.05;}); await p.waitForTimeout(5000);
log('cam',await p.evaluate(()=>({camMode,wm:!!worldModel})));
log('stateOn',await st());
for(const d of [0.55,1.1]){ await p.evaluate(d=>{window.__labFace=d;},d); await p.waitForTimeout(1500); await p.screenshot({path:`${OUT}/face-on-${d}.png`}); }
await p.evaluate(()=>{window.__noMdlNeck=true;}); await p.waitForTimeout(1500);
for(const d of [0.55,1.1]){ await p.evaluate(d=>{window.__labFace=d;},d); await p.waitForTimeout(1500); await p.screenshot({path:`${OUT}/face-off-${d}.png`}); }
log('stateOff',await st());
await p.evaluate(()=>{window.__noMdlNeck=false;window.__labFace=0;camMode=0;}); await p.waitForTimeout(2500);
await p.screenshot({path:`${OUT}/fp.png`});
log('stateBack',await st());
log('labHead',await p.evaluate(()=>window.__labHead||null)); log('labErr',await p.evaluate(()=>window.__labErr||null));
log('errs',errs); log('cerr',cerr.slice(0,8));
await b.close(); s&&s.kill();
