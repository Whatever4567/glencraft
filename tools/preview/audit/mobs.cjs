// Map disabled / egg-only mobs: every code site that names them, with line ranges + byte sizes (read-only).
const fs=require("fs"),acorn=require("acorn");
const src=fs.readFileSync("/workspace/glencraft/index.html","latin1");
const b=require("/workspace/qa/t1467/audit/blocks.json");
const lineAt=(()=>{const nl=[];for(let i=0;i<src.length;i++)if(src.charCodeAt(i)===10)nl.push(i);return p=>{let lo=0,hi=nl.length;while(lo<hi){const m=(lo+hi)>>1;if(nl[m]<p)lo=m+1;else hi=m;}return lo+1;};})();
const KEYS=process.argv.slice(2);
const tagAt=p=>{const back=src.slice(Math.max(0,p-400000),p);const m=[...back.matchAll(/GLX-[A-Z0-9]+[a-z]?\b|v1\.0\.\d+: [A-Z][A-Z ]+/g)].pop();return m?m[0]:'?';};
const out={};for(const k of KEYS)out[k]=[];
for(const x of b){ if(x.tag!=='script'||x.src) continue; const raw=src.slice(x.start,x.start+x.bytes); const open=raw.indexOf('>')+1; const code=raw.slice(open, raw.toLowerCase().lastIndexOf('</script')); const base=x.start+open;
  let ast; try{ast=acorn.parse(code,{ecmaVersion:'latest'})}catch(e){continue}
  const stack=[];
  (function walk(n){ if(!n||typeof n.type!=='string')return; stack.push(n);
    let key=null;
    if(n.type==='Literal'&&typeof n.value==='string'&&KEYS.includes(n.value)) key=n.value;
    if(n.type==='Identifier'&&KEYS.includes(n.name)) key=n.name;
    if(n.type==='Literal'&&(typeof n.value==='number'||/^\d\d?$/.test(String(n.value)))&&stack.length>2){ const arr=stack[stack.length-2]; if(arr.type==='ArrayExpression'&&arr.elements[0]===n){ const k='nm'+String(n.value).padStart(2,'0'); if(KEYS.includes(k)&&code.slice(arr.start,arr.start+200).match(/^\[\s*'?\d+'?\s*,\s*['"][^'"]+['"]\s*,\s*\{/)) { out[k].push({what:'NMD roster entry',line:lineAt(base+arr.start),line2:lineAt(base+arr.end),bytes:arr.end-arr.start,tag:tagAt(base+arr.start),txt:code.slice(arr.start,arr.start+90).replace(/\s+/g,' ')}); } } }
    if(key){ // climb to the most useful enclosing unit
      let unit=null,what='';
      for(let i=stack.length-2;i>=0;i--){const p=stack[i];
        if(p.type==='AssignmentExpression'&&code.slice(p.left.start,p.left.end).includes(key)){unit=p;what='assign '+code.slice(p.left.start,p.left.end);break;}
        if(p.type==='Property'&&((p.key.name||p.key.value)===key)){unit=p;what='property '+key;break;}
        if(p.type==='FunctionDeclaration'||p.type==='FunctionExpression'||p.type==='ArrowFunctionExpression'){unit=null;what='inside fn';break;}
        if(p.type==='ExpressionStatement'||p.type==='VariableDeclaration'){unit=p;what='statement';break;}
      }
      const u=unit||n; const fn=stack.slice().reverse().find(p=>p.type==='FunctionDeclaration'||(p.type==='VariableDeclarator'&&p.init&&/Function/.test(p.init.type)));
      out[key].push({what,line:lineAt(base+u.start),line2:lineAt(base+u.end),bytes:u.end-u.start,tag:tagAt(base+u.start),fn:fn?(fn.id&&fn.id.name):undefined,txt:code.slice(u.start,u.start+110).replace(/\s+/g,' ')});
    }
    for(const k in n){const v=n[k];if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v.type==='string')walk(v);} stack.pop(); })(ast);
}
fs.writeFileSync("/workspace/qa/t1467/audit/mobs.json",JSON.stringify(out,null,1));
for(const k of KEYS){console.log("==",k,out[k].length);for(const r of out[k].slice(0,12))console.log("  L"+r.line+(r.line2!==r.line?"-"+r.line2:""),r.bytes+"B",r.what,"|",r.tag,"|",r.txt.slice(0,90));}
