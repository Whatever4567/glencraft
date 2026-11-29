const fs=require("fs"),acorn=require("acorn");const src=fs.readFileSync("/workspace/glencraft/index.html","latin1");
const b=require("/workspace/qa/t1467/audit/blocks.json");const own={};
for(const x of b){ if(x.tag!=='script'||x.bytes<100000) continue; const raw=src.slice(x.start,x.start+x.bytes); const open=raw.indexOf('>')+1; const code=raw.slice(open, raw.toLowerCase().lastIndexOf('</script'));
 let ast; try{ast=acorn.parse(code,{ecmaVersion:'latest'})}catch(e){continue}
 const stack=[];
 (function walk(n){ if(!n||typeof n.type!=='string')return; stack.push(n);
   if(n.type==='Literal'&&typeof n.value==='string'&&n.value.length>=2000){ // find owner label
     let lab='?'; for(let i=stack.length-2;i>=0;i--){const p=stack[i];
       if(p.type==='VariableDeclarator'&&p.id.name){lab='var '+p.id.name;break}
       if(p.type==='AssignmentExpression'){lab='assign '+code.slice(p.left.start,p.left.end).slice(0,40);break}
       if(p.type==='CallExpression'){lab='call '+code.slice(p.callee.start,p.callee.end).slice(0,30)+'('+(p.arguments[0]?code.slice(p.arguments[0].start,Math.min(p.arguments[0].end,p.arguments[0].start+20)):'')+')';break}
       if(p.type==='FunctionDeclaration'){lab='fn '+p.id.name;break}}
     const k=x.i+' '+lab;(own[k]=own[k]||{n:0,b:0,keys:[]});own[k].n++;own[k].b+=n.value.length; const par=stack[stack.length-2]; if(par.type==='Property'&&own[k].keys.length<8) own[k].keys.push(par.key.name||par.key.value); }
   for(const k in n){const v=n[k];if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v.type==='string')walk(v);} stack.pop(); })(ast);
}
for(const [k,v] of Object.entries(own).sort((a,b)=>b[1].b-a[1].b).slice(0,40)) console.log(v.b,v.n,k,v.keys.join(','));
