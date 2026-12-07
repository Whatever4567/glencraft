// abwalk.mjs DIR FLAG OUT.json PORT : one 60 s phone walk, the patch flag flipped every 1 s (interleaved A/B in the same page and load);
// frames within 4 frames of a flip are dropped; js = renderer.render JS time (same measure as perfwalk).
import {serve,open,gen,flat} from './boot.mjs';
import {writeFileSync} from 'node:fs';
const [DIR,FLAG,OUT,PORT]=[process.argv[2],process.argv[3],process.argv[4],+process.argv[5]||17450];
const srv=await serve(DIR,PORT); const {b,p,errs}=await open(`http://127.0.0.1:${PORT}/game.html?glen=1&nosw=1&fresh=${Date.now()}`);
await gen(p); await p.evaluate(()=>{setInterval(()=>{try{paused=false;menuOpen=false;sleeping=false;}catch(_){}},50);});
for(let i=0;i<20;i++){ const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){} return !!(typeof worldModel!=='undefined'&&worldModel);}); if(ok)break; await p.waitForTimeout(1500); }
await flat(p);
await p.evaluate(([F,FLIP,SKIP])=>{ window.__ab={on:[],off:[],skip:0}; let state=false, since=0; window[F]=false;
  setInterval(()=>{state=!state; window[F]=state; since=0;},FLIP);
  const rd=renderer.render.bind(renderer); renderer.render=function(){const t0=performance.now(); const r=rd.apply(this,arguments); const dt=performance.now()-t0; if(++since>SKIP)(window[F]?__ab.off:__ab.on).push(dt); else __ab.skip++; return r;}; },[FLAG,+(process.env.AB_FLIP||1000),+(process.env.AB_SKIP||4)]);
await p.evaluate(()=>{camMode=1;P.pitch=-0.1;keys.KeyW=true;});
await p.waitForTimeout(+(process.env.AB_MS||60000));
const r=await p.evaluate(()=>{keys.KeyW=false; const st=a=>{const s=a.slice().sort((x,y)=>x-y); const q=k=>s.length?+s[Math.min(s.length-1,Math.floor(k*s.length))].toFixed(2):0; return {n:s.length,js50:q(.5),js95:q(.95),mean:+(s.reduce((x,y)=>x+y,0)/Math.max(1,s.length)).toFixed(2)};}; return {on:st(__ab.on),off:st(__ab.off),skip:__ab.skip,ver:GAME_VERSION};});
r.errs=errs; writeFileSync(OUT,JSON.stringify(r,null,1)); console.log('AB',JSON.stringify(r)); await b.close(); srv.kill();
