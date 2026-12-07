import {serve,open,gen,flat} from './boot.mjs';
const URL=process.argv[2].startsWith('http')?process.argv[2]:null; const s=URL?{kill(){}}:await serve(process.argv[2],17482); const {b,p}=await open(URL||'http://127.0.0.1:17482/game.html?glen=1&nosw=1');
await gen(p);
for(let i=0;i<20;i++){ const ok=await p.evaluate(()=>{try{if(!worldModel){toggleCamera();toggleCamera();}}catch(_){} return !!(typeof worldModel!=='undefined'&&worldModel);}); if(ok)break; await p.waitForTimeout(1500); }
await flat(p); await p.evaluate(()=>{ for(let i=0;i<3&&camMode!==1;i++){try{toggleCamera();}catch(_){}} }); await p.waitForTimeout(3000);
const r=await p.evaluate(()=>new Promise(res=>{const F=__obrFix1251,c=F.chain,orig=c.slice(),T=c.map(()=>0);let n=0;
 for(let k=0;k<c.length;k++){const f=orig[k];c[k]=function(){const t=performance.now();try{return f.apply(this,arguments);}finally{T[k]+=performance.now()-t;if(k===c.length-1)n++;}};}
 const U=__pilot1235,so=U.syncAll;let ts=0;U.syncAll=function(){const t=performance.now();try{return so.apply(this,arguments);}finally{ts+=performance.now()-t;}};
 const ro=renderer.render;let tr=0,rn=0;renderer.render=function(){const t=performance.now();try{return ro.apply(this,arguments);}finally{tr+=performance.now()-t;rn++;}};
 setTimeout(()=>{for(let k=0;k<c.length;k++)c[k]=orig[k];U.syncAll=so;renderer.render=ro;
  const self=T.map((t,k)=>+(((t-(k>0?T[k-1]:0))/Math.max(1,n))).toFixed(2));
  res({frames:n,incl:T.map(t=>+(t/Math.max(1,n)).toFixed(2)),self,syncAll:+(ts/Math.max(1,n)).toFixed(2),render:+(tr/Math.max(1,rn)).toFixed(2),rn});},4000);}));
console.log(JSON.stringify(r));
await b.close(); s.kill();
