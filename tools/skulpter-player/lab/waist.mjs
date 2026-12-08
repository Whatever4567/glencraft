import pkg from '/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules/playwright-core/index.js';
import fs from 'fs'; const {chromium}=pkg; const OUT='/workspace/gc-skulpter-shots/player';
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-sandbox','--disable-dev-shm-usage']});
const p=await b.newPage({viewport:{width:600,height:800}}); await p.goto('http://127.0.0.1:8817/lab/view.html');
for(const [k,u] of [['origJ','/repo/assets/models/scottish-base-v2/scottish-base-with-jetpack.glb'],['sculpt2','/out/player-sculpt2-near.glb']]){ await p.evaluate(u=>loadM(u),u);
 for(const [v,a] of Object.entries({waistL:[115,1.06,0.55,28,0,0.12,-0.05],waistR:[-115,1.06,0.55,28,0,-0.12,-0.05],waistF:[0,1.06,0.6,28,0,0,0.05]})){const d=await p.evaluate(a=>shot(...a),a);fs.writeFileSync(`${OUT}/${k}-${v}.png`,Buffer.from(d.split(',')[1],'base64'));}}
await b.close();
