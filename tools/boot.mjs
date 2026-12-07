// Shared Playwright boot for Modelz tools: phone mode 844x390, touch, Android UA.
import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
import {spawn} from 'node:child_process';
const {chromium}=pkg;
export async function serve(dir, port){ const s=spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1'],{cwd:dir,stdio:'ignore'}); await new Promise(r=>setTimeout(r,800)); return s; }
export async function open(url,{tv=false}={}){
  const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-dev-shm-usage']});
  const ctx=await b.newContext(tv?{viewport:{width:1280,height:720},deviceScaleFactor:1}:{viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36'});
  const p=await ctx.newPage(); const errs=[],cerr=[]; p.on('pageerror',e=>errs.push(String(e.message).slice(0,200))); p.on('console',m=>{if(m.type()==='error')cerr.push(m.text().slice(0,200));});
  p.setDefaultTimeout(400000);
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:180000});
  await p.waitForFunction(()=>typeof screen!=='undefined'&&screen==='title',null,{timeout:180000});
  return {b,ctx,p,errs,cerr};
}
export async function gen(p){
  return p.evaluate(async()=>{ current={id:'mdl-'+Date.now(),name:'Mdl',mode:'creative',created:Date.now(),l94:true,g12:true,g15:true,g21:true,g24:true,g25:true,g35:true,g36:true,g42:true,g89:true,newCastles:true};
 try{if(window.__v1308)__v1308.want=false;}catch(_){} try{if(window.__islandLayout)__islandLayout(864);}catch(e){} try{g9Island=true;}catch(_){}
 try{NEW_W=864;setWorldSize(864);}catch(e){return 'size '+e} gSeed=7; genVer=(typeof GEN9!=='undefined'?GEN9:9); cityGen=false;
 try{showScreen('loading');}catch(_){} const t0=performance.now();
 try{ if(window.__glenLoad&&__glenLoad.generate){try{await __glenLoad.boot('hash');}catch(_){} await __glenLoad.generate();} else generate(); }catch(e){return 'gen '+String(e.stack||e).slice(0,300)}
 try{started=true;paused=false;dead=false;menuOpen=false;showScreen('none');document.body.classList.remove('inmenu');resize();weather.type='clear';dayClock=60;}catch(_){} return Math.round(performance.now()-t0);});
}
export async function flat(p){
  const fl=await p.evaluate(()=>{const top=(x,z)=>{for(let y=H-3;y>1;y--){const b=world[(x*H+y)*D+z];if(b&&b!==T.TALLGRASS&&!(LEAFY&&LEAFY[b])&&!(typeof PLANT!=='undefined'&&PLANT[b]))return [y,b];}return [0,0];};
   let best=null;let s=12345;const R=()=>{s=(s*16807)%2147483647;return s/2147483647;};for(let i=0;i<4000;i++){const x=30+(R()*(W-60)|0),z=30+(R()*(D-60)|0);const[y0,b0]=top(x,z);if(b0===T.WATER||y0<=SEA+1)continue;let ok=0;for(let k=-6;k<=6;k++)for(let j=-6;j<=6;j++){const[y]=top(x+k,z+j);if(y===y0)ok++;}if(!best||ok>best[3])best=[x,y0,z,ok];}return best;});
  await p.evaluate(`P.x=${fl[0]}+0.5;P.z=${fl[2]}+0.5;P.y=${fl[1]}+1.05;P.vy=0;P.yaw=0.6;P.pitch=-0.05;try{flying=false;MODE.fly=false;}catch(_){};`);
  return fl;
}
