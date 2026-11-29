const fs=require("fs"),crypto=require("crypto");
const src=fs.readFileSync(process.argv[2]||"/workspace/glencraft/index.html","latin1");
const b=require("/workspace/qa/t1467/audit/blocks.json");
const h={};let dupB=0;
for(const x of b){const body=src.slice(x.start,x.start+x.bytes).replace(/^<[^>]*>/,"");const k=crypto.createHash("sha1").update(body).digest("hex");(h[k]=h[k]||[]).push(x);}
for(const k in h){const g=h[k];if(g.length>1){dupB+=(g.length-1)*g[0].bytes;console.log("DUP x"+g.length,g[0].tag,g[0].bytes,g.map(y=>y.i).join(","),g[0].head.slice(0,50));}}
console.log("exact-dup bytes",dupB);
let st=0;for(const x of b) if(x.tag=="style") st+=x.bytes; console.log("style bytes",st,"styles",b.filter(x=>x.tag=="style").length);
let tot=0,n=0;for(const m of src.matchAll(/data:[a-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=]{200,}/g)){tot+=m[0].length;n++;}
console.log("dataURI",n,tot);
let t2=0,n2=0;for(const m of src.matchAll(/["'`][A-Za-z0-9+\/=]{5000,}["'`]/g)){t2+=m[0].length;n2++;}console.log("bare b64 strings >=5k",n2,t2);
