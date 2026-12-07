import {serve,open,gen,flat} from './boot.mjs';
const URL=process.argv[2].startsWith('http')?process.argv[2]:null; const s=URL?{kill(){}}:await serve(process.argv[2],17482); const {b,p}=await open(URL||'http://127.0.0.1:17482/game.html?glen=1&nosw=1');
await gen(p);
for(let i=0;i<20;i++){ const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){} return !!(typeof worldModel!=='undefined'&&worldModel);}); if(ok)break; await p.waitForTimeout(1500); }
await flat(p); await p.evaluate(()=>{ for(let i=0;i<3&&camMode!==1;i++){try{toggleCamera();}catch(_){}} }); await p.waitForTimeout(3000);
const r=await p.evaluate(()=>new Promise(res=>{const U=__pilot1235;let n=0;const o=U.syncAll;U.syncAll=function(){n++;return o.apply(this,arguments);};
 const A=window.__aniState; const t0=A&&A.t; const f0=renderer.info.render.frame; const ab=A?JSON.stringify(A).slice(0,0):'';
 setTimeout(()=>{U.syncAll=o;const F=window.__obrFix1251||{};res({ver:GAME_VERSION,frames:renderer.info.render.frame-f0,sync:n,far:worldModel.userData.pilot.farActive,nearVis:worldModel.userData.pilot.near.root.visible,
  fix:{on:F.on,layers:F.layers,retakes:F.retakes,err:F.err,names:(F.chain||[]).map(f=>f&&(f.__aniGunGrip?'gungrip':String(f).slice(0,40).replace(/\s+/g,' ')))},
  ani:A?{speed:A.speed,fp:A.fp,keys:Object.keys(A).length}:null, gg:window.__aniGunGrip&&{err:__aniGunGrip.err,tpN:__aniGunGrip.tpN}, rainErr:window.__rain1500&&__rain1500.err, errs:(window.__errs||[]).length})},2500);}));
console.log(JSON.stringify(r));
await b.close(); s.kill();
