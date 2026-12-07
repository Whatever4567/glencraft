// livecheck.mjs URL_OR_DIR OUTDIR : player sync/LOD/pose check + front-view screenshot (phone mode)
import {serve,open,gen,flat} from './boot.mjs';
import fs from 'fs';
const A=process.argv[2], OUT=process.argv[3]; fs.mkdirSync(OUT,{recursive:true});
const URL=A.startsWith('http')?A:null; const s=URL?{kill(){}}:await serve(A,17483);
const {b,p}=await open(URL||'http://127.0.0.1:17483/game.html?glen=1&nosw=1');
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,160)));
await gen(p);
for(let i=0;i<20;i++){ const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){} return !!(typeof worldModel!=='undefined'&&worldModel);}); if(ok)break; await p.waitForTimeout(1500); }
await flat(p);
await p.evaluate(()=>{ for(let i=0;i<3&&camMode!==2;i++){try{toggleCamera();}catch(_){}} P.pitch=-0.05; }); await p.waitForTimeout(4000);
const pose=()=>p.evaluate(()=>{const pl=worldModel.userData.pilot;const q=[];for(const n in pl.near.bones){q.push(pl.near.bones[n].quaternion.toArray().map(v=>+v.toFixed(3)).join(','));if(q.length>40)break;}return q.join('|');});
const r=await p.evaluate(()=>new Promise(res=>{const U=__pilot1235;let n=0;const o=U.syncAll;U.syncAll=function(){n++;return o.apply(this,arguments);};const f0=renderer.info.render.frame;
 setTimeout(()=>{U.syncAll=o;const pl=worldModel.userData.pilot;res({ver:GAME_VERSION,camMode,frames:renderer.info.render.frame-f0,syncAll:n,farActive:pl.farActive,nearVis:pl.near.root.visible,dist:+camera.position.distanceTo(worldModel.position).toFixed(2),obr:String(scene.onBeforeRender).slice(0,50)});},2500);}));
const p1=await pose(); await p.keyboard.down('w'); await p.waitForTimeout(1200); const p2=await pose(); await p.screenshot({path:`${OUT}/run-front.png`}); await p.keyboard.up('w'); await p.waitForTimeout(2500);
await p.screenshot({path:`${OUT}/idle-front.png`});
r.posedChanges=p1!==p2; r.pageerrors=errs;
console.log('LIVECHECK '+JSON.stringify(r));
await b.close(); s.kill();
