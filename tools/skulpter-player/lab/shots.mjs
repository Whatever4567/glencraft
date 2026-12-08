import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
import fs from 'fs';
const {chromium}=pkg; const OUT=process.env.OUT||'/workspace/gc-skulpter-shots/player'; fs.mkdirSync(OUT,{recursive:true});
const models={orig:'/repo/assets/models/scottish-base-v2/scottish-base.glb',near:'/out/player-base-near.glb'};
const views={front:[0,0.95,5.2,28],side:[90,0.95,5.2,28],q34:[35,0.95,5.2,28],face:[20,1.62,1.1,22],faceside:[85,1.62,1.1,22],hands:[0,0.95,2.6,26],handR:[-60,0.85,1.3,24,0],handL:[60,0.85,1.3,24,0],boots:[30,0.2,1.8,28],kilt:[25,0.7,2.2,28]};
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage({viewport:{width:600,height:800}}); p.on('pageerror',e=>console.log('ERR',String(e))); p.on('console',m=>{if(m.type()==='error')console.log('CERR',m.text())});
await p.goto('http://127.0.0.1:'+process.env.PORT+'/lab/view.html');
for(const [k,u] of Object.entries(models)){ const tri=await p.evaluate(u=>loadM(u),u); console.log(k,'tris',tri, (await p.evaluate(()=>boneNames())).slice(0,8).join(','));
  await p.evaluate(()=>morph('blink',1)); { const d=await p.evaluate(a=>shot(...a),[0,1.65,0.7,22]); fs.writeFileSync(`${OUT}/${k}-blink.png`,Buffer.from(d.split(',')[1],'base64')); } await p.evaluate(()=>morph('blink',0));
  for(const pose of [0,1]){ await p.evaluate(o=>pose(o),!!pose);
    for(const [v,a] of Object.entries(views)){ if(pose&&!['front','q34','side','handR','face'].includes(v))continue;
      const d=await p.evaluate(a=>shot(...a),a); fs.writeFileSync(`${OUT}/${k}-${pose?'posed-':''}${v}.png`,Buffer.from(d.split(',')[1],'base64'));}}}
await b.close(); console.log('done');
