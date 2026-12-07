// 60s phone walk, seed 7, js time of renderer.render. Usage: perfwalk.mjs DIR OUT.json PORT [initJs]
import {serve,open,gen,flat} from './boot.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
const DIR=process.argv[2];
const OUT=process.argv[3];
const PORT=+(process.argv[4]||14930);
const INIT=process.argv[5]||'';
const WALK_MS=+(process.env.WALK_MS||60000);
mkdirSync(dirname(OUT),{recursive:true});
const srv=await serve(DIR,PORT);
const url='http://127.0.0.1:'+PORT+'/game.html?glen=1&nosw=1&fresh='+Date.now();
const {b,p,errs,cerr}=await open(url);
if(INIT) await p.evaluate(INIT);
const generateMs=await gen(p);
await p.evaluate(()=>{setInterval(()=>{try{paused=false;menuOpen=false;sleeping=false;}catch(_){}},50);});
for(let i=0;i<40;i++){
  const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){}
    return !!(typeof worldModel!=='undefined'&&worldModel);});
  if(ok)break; await p.waitForTimeout(1500);
}
const fl=await flat(p);
await p.evaluate(()=>{
  window.__pwJs=[];
  const rd=renderer.render.bind(renderer);
  renderer.render=function(){
    const t0=performance.now();
    const r=rd.apply(this,arguments);
    window.__pwJs.push(performance.now()-t0);
    return r;
  };
});
await p.evaluate(()=>{camMode=1;P.pitch=-0.1;keys.KeyW=true;});
await p.waitForTimeout(WALK_MS);
const rec=await p.evaluate(()=>{
  keys.KeyW=false;
  const a=window.__pwJs||[];
  const s=a.slice().sort((x,y)=>x-y);
  const pct=p=>s.length?s[Math.min(s.length-1,Math.floor(p/100*s.length))]:0;
  let jsMean=0; for(const v of a) jsMean+=v; jsMean=a.length?jsMean/a.length:0;
  const info=(typeof renderer!=='undefined'&&renderer.info&&renderer.info.render)||{};
  return {
    frames:a.length,
    js50:+pct(50).toFixed(2),
    js95:+pct(95).toFixed(2),
    jsMean:+jsMean.toFixed(2),
    jsMax:s.length?+s[s.length-1].toFixed(2):0,
    pos:(typeof P!=='undefined'&&P)?[Math.round(P.x),Math.round(P.y),Math.round(P.z)]:null,
    ver:typeof GAME_VERSION!=='undefined'?GAME_VERSION:null,
    W:typeof W!=='undefined'?W:null,
    tri:info.triangles||null,
    calls:info.calls||null
  };
});
rec.generateMs=generateMs;
rec.flat=fl;
rec.port=PORT;
rec.walkMs=WALK_MS;
rec.pageerrors=errs.slice();
rec.consoleErrors=cerr.slice(0,12);
writeFileSync(OUT,JSON.stringify(rec,null,1));
console.log('PERFWALK',JSON.stringify(rec));
await b.close();
try{srv.kill('SIGTERM');}catch(_){}
if(!rec.frames) process.exit(2);
