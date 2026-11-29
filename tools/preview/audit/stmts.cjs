// Parse each inline script block with acorn; list top-level statements; find syntax-error blocks and duplicate statements.
const fs=require("fs"),crypto=require("crypto"),acorn=require("acorn");
const src=fs.readFileSync(process.argv[2]||"/workspace/glencraft/index.html","latin1");
const b=require(process.env.BLOCKS||"/workspace/qa/t1467/audit/blocks.json");
const stm=[],bad=[];let codeBytes=0,b64InCode=0;
for(const x of b){ if(x.tag!=="script"||x.src||(x.type&&!/javascript|module/.test(x.type))) continue;
  const raw=src.slice(x.start,x.start+x.bytes); const body=raw.replace(/^<script[^>]*>/i,"").replace(/<\/script\s*>$/i,"");
  let ast; try{ ast=acorn.parse(body,{ecmaVersion:"latest",sourceType:"script",allowReturnOutsideFunction:false}); }catch(e){ bad.push({i:x.i,id:x.id,bytes:x.bytes,err:e.message}); continue; }
  for(const s of ast.body){ const t=body.slice(s.start,s.end); stm.push({blk:x.i,start:s.start,len:t.length,h:crypto.createHash("sha1").update(t).digest("hex"),head:t.slice(0,80).replace(/\s+/g," ")}); }
}
console.log("syntax-error blocks:",JSON.stringify(bad));
const g={};for(const s of stm)(g[s.h]=g[s.h]||[]).push(s);
let dup=0;for(const k in g){const a=g[k];if(a.length>1&&a[0].len>200){dup+=(a.length-1)*a[0].len;console.log("DUPSTMT x"+a.length,a[0].len,a.map(s=>s.blk).join(","),a[0].head);}}
console.log("top-level stmts",stm.length,"dup bytes(>200)",dup);
fs.writeFileSync("/workspace/qa/t1467/audit/stmts.json",JSON.stringify({bad,stm}));
