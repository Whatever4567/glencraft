// Find function declarations shadowed by a later declaration of the same name in the SAME scope (earlier body unreachable).
const fs=require("fs"),acorn=require("acorn");
const src=fs.readFileSync(process.argv[2]||"/workspace/glencraft/index.html","latin1");
const b=require(process.argv[3]||"/workspace/qa/t1467/audit/blocks.json");
const res=[];
function scan(body, scopeNode, blk, base, code){ // body: array of statements
  const seen=new Map();
  for(const s of body){ if(s.type==='FunctionDeclaration'&&s.id){ (seen.get(s.id.name)||seen.set(s.id.name,[]).get(s.id.name)).push(s);} }
  for(const [name,arr] of seen) if(arr.length>1) for(const s of arr.slice(0,-1)) res.push({blk,name,start:base+s.start,end:base+s.end,bytes:s.end-s.start,winner:base+arr[arr.length-1].start,head:code.slice(s.start,s.start+70).replace(/\s+/g,' ')});
}
function walk(n, blk, base, code){ if(!n||typeof n.type!=='string') return;
  if(n.type==='Program') scan(n.body,n,blk,base,code);
  if((n.type==='FunctionDeclaration'||n.type==='FunctionExpression'||n.type==='ArrowFunctionExpression')&&n.body&&n.body.type==='BlockStatement') scan(n.body.body,n,blk,base,code);
  for(const k in n){ const v=n[k]; if(k==='loc') continue; if(Array.isArray(v)) v.forEach(x=>x&&typeof x.type==='string'&&walk(x,blk,base,code)); else if(v&&typeof v.type==='string') walk(v,blk,base,code); } }
for(const x of b){ if(x.tag!=='script'||x.src) continue; const raw=src.slice(x.start,x.start+x.bytes); const open=raw.indexOf('>')+1; const code=raw.slice(open, raw.toLowerCase().lastIndexOf('</script'));
  let ast; try{ ast=acorn.parse(code,{ecmaVersion:'latest'}); }catch(e){ continue; } walk(ast,x.i,x.start+open,code); }
res.sort((a,c)=>c.bytes-a.bytes);
fs.writeFileSync("/workspace/qa/t1467/audit/dupfn.json",JSON.stringify(res,null,1));
console.log("shadowed fn decls",res.length,"bytes",res.reduce((a,c)=>a+c.bytes,0));
for(const r of res.slice(0,40)) console.log(r.bytes,r.blk,r.name,'|',r.head);
