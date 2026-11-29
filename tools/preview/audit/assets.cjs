const fs=require("fs");
const src=fs.readFileSync(process.argv[2]||"/workspace/glencraft/index.html","latin1");
const b=require("/workspace/qa/t1467/audit/blocks.json");
const blk=p=>{for(const x of b) if(p>=x.start&&p<x.start+x.bytes) return x.i; return -1;};
const out=[];
for(const m of src.matchAll(/data:([a-z0-9.+\/-]+);base64,[A-Za-z0-9+\/=]{200,}/g)){
  const ctx=src.slice(Math.max(0,m.index-160),m.index).replace(/\s+/g,' ');
  out.push({at:m.index,bytes:m[0].length,mime:m[1],blk:blk(m.index),ctx:ctx.slice(-110)});
}
for(const m of src.matchAll(/["'`]([A-Za-z0-9+\/=]{5000,})["'`]/g)){
  out.push({at:m.index,bytes:m[0].length,mime:'bare',blk:blk(m.index),ctx:src.slice(Math.max(0,m.index-160),m.index).replace(/\s+/g,' ').slice(-110)});
}
out.sort((a,b)=>b.bytes-a.bytes);
fs.writeFileSync("/workspace/qa/t1467/audit/assets.json",JSON.stringify(out,null,1));
const byMime={};for(const o of out){byMime[o.mime]=(byMime[o.mime]||0)+o.bytes;}
console.log(byMime);
for(const o of out.slice(0,70)) console.log(o.bytes,o.mime,o.blk,o.at,'|',o.ctx.slice(-90));
