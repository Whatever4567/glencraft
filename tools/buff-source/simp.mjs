import {MeshoptSimplifier} from '/tmp/gt/node_modules/meshoptimizer/index.js'; import fs from 'fs';
await MeshoptSimplifier.ready; const [,,idxf,posf,target,err,lock,outf]=process.argv;
const rd=f=>{const b=fs.readFileSync(f);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);}; const ia=new Uint32Array(rd(idxf)); const pa=new Float32Array(rd(posf));
let [res,e]=MeshoptSimplifier.simplify(ia,pa,3,(+target)*3,+err,(lock==='1')?['LockBorder']:[]);
if(lock==='s' || (lock==='a' && res.length/3>1.3*(+target))){[res,e]=MeshoptSimplifier.simplifySloppy(ia,pa,3,null,(+target)*3,+err);}
fs.writeFileSync(outf,Buffer.from(res.buffer,res.byteOffset,res.byteLength)); console.log('tris',res.length/3,'err',e);
