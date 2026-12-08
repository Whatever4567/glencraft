// RES=WxH MODELS=key=url,... VIEWS=name=az,ty,dist,fov,el,tx,tz;... OUT=dir
import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
import fs from 'fs'; const {chromium}=pkg; const OUT=process.env.OUT||'/workspace/gc-skulpter-shots/player'; fs.mkdirSync(OUT,{recursive:true});
const [W,H]=(process.env.RES||'600x800').split('x').map(Number);
const models=Object.fromEntries(process.env.MODELS.split(',').map(s=>s.split('=')));
const views=Object.fromEntries(process.env.VIEWS.split(';').map(s=>{const [k,v]=s.split('=');return [k,v.split(',').map(Number)];}));
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage({viewport:{width:Math.min(W,1920),height:Math.min(H,1080)}}); p.setDefaultTimeout(600000); p.on('pageerror',e=>console.log('ERR',String(e)));
await p.goto('http://127.0.0.1:8817/lab/view.html');
await p.evaluate(([W,H])=>{const R=document.querySelector('canvas');window.__R=R;},[W,H]);
await p.evaluate(([W,H])=>{ // resize renderer via its canvas size
  const c=document.querySelector('canvas'); const gl=c.getContext('webgl2')||c.getContext('webgl'); }, [W,H]);
for(const [k,u] of Object.entries(models)){ await p.evaluate(u=>loadM(u),u); await p.evaluate(([W,H])=>setSize(W,H),[W,H]);
  const pose=process.env.POSE==='2'?2:process.env.POSE==='1'; await p.evaluate(o=>pose(o),pose);
  for(const [v,a] of Object.entries(views)){ const d=await p.evaluate(a=>shot(...a),a); fs.writeFileSync(`${OUT}/${k}-${v}.png`,Buffer.from(d.split(',')[1],'base64'));}}
await b.close(); console.log('done');
