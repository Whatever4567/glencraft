// print stripped source around the first match of a regex, with line numbers of main index.html
const fs=require("fs");const raw=fs.readFileSync(process.env.F||"/workspace/glencraft/index.html","latin1");
const re=new RegExp(process.argv[2]);const m=re.exec(raw);if(!m){console.log("nomatch");process.exit()}
const len=+(process.argv[3]||3000);let t=raw.slice(m.index,m.index+len).replace(/data:[a-z0-9.+\/-]+;base64,[A-Za-z0-9+\/=]{200,}/g,"DATAURI");
console.log("line",raw.slice(0,m.index).split("\n").length,"offset",m.index);console.log(t);
