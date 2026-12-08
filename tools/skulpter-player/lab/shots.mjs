import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
import fs from 'fs';
const {chromium}=pkg; const OUT=process.env.OUT||'/workspace/gc-skulpter-shots/player'; fs.mkdirSync(OUT,{recursive:true});
const ONLY=process.env.ONLY;const models0={origJ:'/repo/assets/models/scottish-base-v2/scottish-base-with-jetpack.glb',orig:'/repo/assets/models/scottish-base-v2/scottish-base.glb',near:'/out/player-base-near.glb',sculpt:'/out/player-sculpt-near.glb',sculpt2:'/out/player-sculpt2-near.glb'};const models=ONLY?Object.fromEntries(Object.entries(models0).filter(([k])=>ONLY.split(',').includes(k))):models0;
const views={front:[0,0.95,5.2,28],side:[90,0.95,5.2,28],q34:[35,0.95,5.2,28],face:[20,1.62,1.1,22],faceside:[85,1.62,1.1,22],hands:[0,0.95,2.6,26],handR:[-60,0.85,1.3,24,0],handL:[60,0.85,1.3,24,0],boots:[30,0.2,1.8,28],kilt:[25,0.7,2.2,28],kiltback:[160,0.68,1.5,28],hem:[200,0.62,0.9,24],waist:[150,1.1,0.8,26],ear:[90,1.67,0.3,24,0,0.08,-0.02],nose:[55,1.645,0.32,24,0.02,0,0.08],handback:[110,0.93,0.42,26,0,0.30,0.05],bootside:[80,0.07,0.65,24],sleeve:[-70,1.3,0.8,26],lips:[25,1.612,0.22,24,0,0,0.08],eyes:[15,1.68,0.26,24,0,0,0.06],handfront:[0,0.93,0.34,26,0,0.30,0.05],handrear:[180,0.93,0.34,26,0,0.30,0.05],pin:[-30,0.72,0.45,26,0,-0.12,0.1]};
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage({viewport:{width:600,height:800}}); p.on('pageerror',e=>console.log('ERR',String(e))); p.on('console',m=>{if(m.type()==='error')console.log('CERR',m.text())});
await p.goto('http://127.0.0.1:'+process.env.PORT+'/lab/view.html');
for(const [k,u] of Object.entries(models)){ const tri=await p.evaluate(u=>loadM(u),u); console.log(k,'tris',tri, (await p.evaluate(()=>boneNames())).slice(0,8).join(','));
  await p.evaluate(()=>morph('blink',1)); { const d=await p.evaluate(a=>shot(...a),[0,1.65,0.7,22]); fs.writeFileSync(`${OUT}/${k}-blink.png`,Buffer.from(d.split(',')[1],'base64')); } await p.evaluate(()=>morph('blink',0));
  for(const pose of [0,1]){ await p.evaluate(o=>pose(o),!!pose);
    for(const [v,a] of Object.entries(views)){ if(pose&&!['front','q34','side','handR','face','sleeve','kiltback'].includes(v))continue;
      const d=await p.evaluate(a=>shot(...a),a); fs.writeFileSync(`${OUT}/${k}-${pose?'posed-':''}${v}.png`,Buffer.from(d.split(',')[1],'base64'));}}}
await b.close(); console.log('done');
