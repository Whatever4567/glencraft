import {serve,open,gen,flat} from './boot.mjs';
const URL=process.argv[2].startsWith('http')?process.argv[2]:null; const s=URL?{kill(){}}:await serve(process.argv[2],17482); const {b,p}=await open(URL||'http://127.0.0.1:17482/game.html?glen=1&nosw=1');
await gen(p);
for(let i=0;i<20;i++){ const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){} return !!(typeof worldModel!=='undefined'&&worldModel);}); if(ok)break; await p.waitForTimeout(1500); }
await flat(p); await p.evaluate(()=>{ for(let i=0;i<3&&camMode!==1;i++){try{toggleCamera();}catch(_){}} }); await p.waitForTimeout(3000);
const r=await p.evaluate(()=>new Promise(res=>{const U=__pilot1235;let n=0;const o=U.syncAll;U.syncAll=function(){n++;return o.apply(this,arguments);};
 try{scene.onBeforeRender(renderer,scene,camera);}catch(e){} const manual=n; const rs=[];const orr=renderer.render;
 renderer.render=function(sc,cam){if(rs.length<2)rs.push([sc===scene,sc.type,sc.children.length,cam===camera,cam.type, sc.onBeforeRender===scene.onBeforeRender]);return orr.apply(this,arguments);};
 setTimeout(()=>{renderer.render=orr;U.syncAll=o;res({ver:window.GAME_VERSION||(typeof GAME_VERSION!=='undefined'&&GAME_VERSION),far:worldModel.userData.pilot.farActive,errN:(window.__aniState&&0),manual,n,rs,errs:(window.__aniErr||null)})},2500);}));
console.log(JSON.stringify(r));
await b.close(); s.kill();
