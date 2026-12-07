// node lab-cloth.mjs DIR OUT : kilt sway lab (idle stability, run, swim, gun, leg armour, chest armour, leg clip counts on vs off)
import {serve,open,gen,flat} from './boot.mjs';
import fs from 'node:fs';
const DIR=process.argv[2], OUT=process.argv[3]; fs.mkdirSync(OUT,{recursive:true});
const port=+process.env.PORT||17331; const s=DIR.startsWith('http')?null:await serve(DIR,port);
const base=DIR.startsWith('http')?DIR:`http://127.0.0.1:${port}/`;
const {b,p,errs,cerr}=await open(base+`game.html?glen=1&nosw=1&fresh=${Date.now()}`);
const R={}; const log=(k,v)=>{R[k]=v;console.log(k,JSON.stringify(v));fs.writeFileSync(OUT+'/results.json',JSON.stringify(R,null,1));};
log('ver',await p.evaluate(()=>GAME_VERSION)); log('gen',await gen(p)); log('flat',await flat(p));
await p.evaluate(()=>{ for(const k in keys)keys[k]=false; selId=0; try{setHeld(0);}catch(_){}
  window.__labSide=0; const r0=renderer.render.bind(renderer); const h=new THREE.Vector3(), f=new THREE.Vector3();
  renderer.render=function(sc,cam){ if(window.__labSide&&sc===scene&&typeof worldModel!=='undefined'&&worldModel){ try{ let pb=null; worldModel.traverse(o=>{if(!pb&&o.isBone&&o.name==='pelvis')pb=o;}); pb.getWorldPosition(h); h.y-=0.15;
     const yaw=P.yaw; const a=yaw+(window.__labSide===2?0:Math.PI/2); cam.position.set(h.x+Math.sin(a)*2.0*(window.__labSide===2?-1:1),h.y+0.25,h.z+Math.cos(a)*2.0*(window.__labSide===2?-1:1)); cam.lookAt(h); cam.updateMatrixWorld(true);}catch(e){window.__labErr=String(e);} }
    return r0(sc,cam); };
  // CPU clip count: kilt hem verts inside the leg capsules, with (on) and without (off) the current sway
  window.__clip=()=>{ const m=worldModel; let kilt=null, hose=[]; const bones={};
    m.traverse(o=>{ if(o.isBone)bones[o.name]=bones[o.name]||o; if(o.isMesh&&o.visible&&/KiltTartan/.test(o.material.name))kilt=kilt||o; if(o.isMesh&&/Hose/.test(o.material.name)&&o.parent&&/visual_leg/.test(o.parent.name))hose.push(o); });
    if(!kilt)return {kilt:0};
    const segs=[]; const bp=n=>{const v=new THREE.Vector3(); (bones[n]||bones[n.replace('.','')]).getWorldPosition(v); return v;};
    for(const sd of ['L','R']) { segs.push([bp('thigh'+sd),bp('shin'+sd)]); segs.push([bp('shin'+sd),bp('foot'+sd)]); }
    const tmp=new THREE.Vector3(), q=new THREE.Vector3(), ab=new THREE.Vector3();
    const dseg=(v)=>{let best=9; for(const [a,c] of segs){ ab.subVectors(c,a); const t=Math.max(0,Math.min(1,q.subVectors(v,a).dot(ab)/ab.lengthSq())); q.copy(a).addScaledVector(ab,t); best=Math.min(best,q.distanceTo(v)); } return best;};
    // leg surface radius from the hose
    const ds=[]; for(const o of hose){ for(let i=0;i<o.geometry.attributes.position.count;i+=7){ o.boneTransform(i,tmp); tmp.applyMatrix4(o.matrixWorld); ds.push(dseg(tmp)); } }
    ds.sort((x,y)=>x-y); const rLeg=ds.length?ds[Math.floor(ds.length*0.5)]:0.06;
    const A=kilt.geometry.attributes.mdlCloth, U=kilt.material.userData, u=(window.__mdlCloth&&kilt.material.name.includes('_mdlcloth'))?null:null;
    let unif=null; try{ unif=worldModel.userData.mdlCloth.u.uMdlC.value; }catch(_){}
    let on=0, off=0, n=0, minOn=9, minOff=9;
    const pos=kilt.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){ const w=A?A.getX(i):(1); if(A&&w<0.25)continue; n++;
      kilt.boneTransform(i,tmp); const lx=tmp.x, ly=tmp.y, lz=tmp.z;
      const v0=tmp.clone().applyMatrix4(kilt.matrixWorld); const d0=dseg(v0); if(d0<rLeg*0.8)off++; minOff=Math.min(minOff,d0);
      if(A&&unif){ const rx=A.getY(i), rz=A.getZ(i); const dl=Math.hypot(unif.x,unif.y); const tr=dl>1e-5?Math.max(0,Math.min(1,(rx*unif.x+rz*unif.y)/dl)):0;
        const dx=unif.x*(0.25+0.75*tr)+rx*(unif.z+dl*0.35), dz=unif.y*(0.25+0.75*tr)+rz*(unif.z+dl*0.35);
        tmp.set(lx+(dx+unif.w)*w, ly+(dl*0.30+unif.z*0.25)*w*w, lz+dz*w).applyMatrix4(kilt.matrixWorld); }
      const d1=dseg(tmp); if(d1<rLeg*0.8)on++; minOn=Math.min(minOn,d1); }
    return {n, rLeg:+rLeg.toFixed(4), insideOff:off, insideOn:on, minOff:+minOff.toFixed(4), minOn:+minOn.toFixed(4), u:unif?[unif.x,unif.y,unif.z,unif.w].map(x=>+x.toFixed(4)):null};
  };
});
const st=()=>p.evaluate(()=>{const U=window.__mdlCloth; return U&&{on:U.on,err:U.err,models:U.models,geos:U.geos,mats:U.mats,hooked:U.hooked,steps:U.steps,src:U.src,drag:U.drag,flare:U.flare,lat:U.lat,amp:U.amp,noHook:U.noHook||0};});
const sample=async(ms,clip)=>{const out={max:[0,0,0],nz:0,clip:[]}; const t0=Date.now(); while(Date.now()-t0<ms){ const s1=await st(); if(s1){out.max[0]=Math.max(out.max[0],s1.drag);out.max[1]=Math.max(out.max[1],Math.abs(s1.flare));out.max[2]=Math.max(out.max[2],Math.abs(s1.lat)); if(s1.drag||s1.flare||s1.lat)out.nz++;}
  if(clip) out.clip.push(await p.evaluate(()=>window.__clip())); await p.waitForTimeout(250);} return out;};
for(let i=0;i<20;i++){ const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){} return !!(typeof worldModel!=='undefined'&&worldModel);}); if(ok)break; await p.waitForTimeout(1500); }
await p.evaluate(()=>{ for(let i=0;i<3&&camMode!==1;i++){try{toggleCamera();}catch(_){}} if(camMode!==1)camMode=1; P.pitch=-0.1;}); await p.waitForTimeout(4000);
log('cam',await p.evaluate(()=>({camMode,wm:!!worldModel,ani:!!window.__aniState})));
log('state0',await st());
log('idle',await sample(3000,false));
await p.evaluate(()=>{window.__labSide=1;}); await p.waitForTimeout(800); await p.screenshot({path:`${OUT}/idle-side.png`});
await p.evaluate(()=>{keys.KeyW=true;keys.ShiftLeft=true;}); await p.waitForTimeout(1500);
log('run',await sample(4000,true));
await p.screenshot({path:`${OUT}/run-side-on.png`});
await p.evaluate(()=>{window.__noMdlCloth=true;}); await p.waitForTimeout(700); await p.screenshot({path:`${OUT}/run-side-off.png`});
await p.evaluate(()=>{window.__noMdlCloth=false;}); await p.waitForTimeout(700);
await p.evaluate(()=>{window.__labSide=2;}); await p.waitForTimeout(600); await p.screenshot({path:`${OUT}/run-back-on.png`}); await p.evaluate(()=>{window.__labSide=1;});
await p.evaluate(()=>{keys.KeyW=false;keys.ShiftLeft=false;});
log('settle',await sample(3000,false)); log('afterSettle',await st());
// gun held
await p.evaluate(()=>{try{const g=GUN[213]?213:Object.keys(GUN).map(Number).find(k=>GUN[k]);window.__hbB=MODE.hotbar;MODE.hotbar=new Array(9).fill(g);inv[g]=Math.max(inv[g]||0,1);selId=g;setHeld(g);renderHotbar();}catch(e){window.__labErr='gun '+e;} keys.KeyW=true;});
await p.waitForTimeout(2500); log('gunRun',Object.assign(await st(),await p.evaluate(()=>({held:window.__aniState&&__aniState.heldKind,selId,gun:!!(typeof GUN!=='undefined'&&GUN[selId])})))); await p.evaluate(()=>{keys.KeyW=false;try{MODE.hotbar=window.__hbB;selId=0;setHeld(0);renderHotbar();}catch(_){}});
// swim
const wt=await p.evaluate(()=>{for(let r=2;r<300;r+=2)for(let a=0;a<64;a++){const x=Math.round(P.x+Math.cos(a/64*6.283)*r),z=Math.round(P.z+Math.sin(a/64*6.283)*r); if(x<2||z<2||x>W-3||z>D-3)continue; const y=SEA; if(world[(x*H+y)*D+z]===T.WATER&&world[(x*H+y-2)*D+z]===T.WATER){P.x=x+0.5;P.z=z+0.5;P.y=y+0.3;P.vy=0;return [x,y,z];}} return null;});
log('water',wt);
if(wt){ await p.waitForTimeout(2000); await p.evaluate(()=>{keys.KeyW=true;}); await p.waitForTimeout(1500); log('swim',await sample(3000,true)); await p.screenshot({path:`${OUT}/swim-side.png`}); await p.evaluate(()=>{keys.KeyW=false;}); }
await flat(p); await p.waitForTimeout(2000);
// leg armour hides the kilt; chest armour over the sash
const arm=await p.evaluate(async()=>{ const ks=['ILEGS'], cs=['ICHEST']; armour[2]=IT.ILEGS; try{__pilot1235.dressed(worldModel);}catch(e){window.__labErr='dressed '+e;}
  await new Promise(r=>setTimeout(r,1500)); let kv=null; worldModel.traverse(o=>{if(o.name==='visual_kilt_clothing'&&o.parent&&o.parent.type!=='Scene'&&kv===null)kv=o.visible;}); const p_=worldModel.userData.pilot; const kr=p_.near.regions.visual_kilt_clothing.o.visible;
  return {legKeys:ks,chestKeys:cs,legsId:armour[2],kiltRegionVisible:kr}; });
log('legArmour',arm); await p.evaluate(()=>{window.__labSide=1;}); await p.waitForTimeout(800); await p.screenshot({path:`${OUT}/legarmour-side.png`});
const ch=await p.evaluate(async()=>{ armour[2]=0; armour[1]=IT.ICHEST; try{__pilot1235.dressed(worldModel);}catch(e){window.__labErr='dressed '+e;} await new Promise(r=>setTimeout(r,1500)); const R_=worldModel.userData.pilot.near.regions; return {chestId:armour[1],chestVisible:R_.gear_chest_slot0.o.visible||R_.gear_chest_harness.o.visible,torsoVisible:R_.visual_torso_outfit.o.visible}; });
log('chestArmour',ch); await p.evaluate(()=>{window.__labSide=2;}); await p.waitForTimeout(800); await p.screenshot({path:`${OUT}/chestarmour-front.png`});
log('final',await st()); log('labErr',await p.evaluate(()=>window.__labErr||null)); log('errs',errs); log('cerr',cerr.slice(0,8));
await b.close(); s&&s.kill();
