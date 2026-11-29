// Make an instrumented copy of index.html that records reads/overwrites of every TEX base64 literal.
const fs=require("fs");
const [,,IN,OUT]=process.argv;
let s=fs.readFileSync(IN,"latin1");
const probe=fs.readFileSync(__dirname+"/texprobe.js","latin1");
let n=0;
// site 0: const TEX = {"...
const a=s.indexOf('const TEX = {"'); if(a<0) throw "no TEX";
const aEnd=s.indexOf('"};',a)+2; // position of '}'... include
s=s.slice(0,a)+'const TEX = __texW(0, '+s.slice(a+12,aEnd)+')'+s.slice(aEnd); n++;
// Object.assign(TEX, {"
let site=1, i=0;
while((i=s.indexOf('Object.assign(TEX, {"',i))>=0){ s=s.slice(0,i)+'__texA('+site+', TEX, {"'+s.slice(i+21); site++; n++; i+=10; }
// TEX30 / T29 literal objects? report only
s=s.replace('<head>','<head><script>'+probe+'</script>');
fs.writeFileSync(OUT,s,"latin1"); console.log("sites",n);
