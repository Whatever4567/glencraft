// v1.2.251: GLX-ANISTATE hookObr must not re-capture a wrapper that chains to tick (static check)
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'game.html'), 'utf8');
let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };
const a = h.indexOf('<script id="glx-ani-state">'); t(a > 0, 'ani-state block present');
const blk = h.slice(a, h.indexOf('</script>', a));
t(/let prevObr = null, hookedRd = 0, tOff = 0, tickInstalled = 0;/.test(blk), 'tickInstalled declared');
const f = blk.slice(blk.indexOf('function hookObr()'), blk.indexOf('function hookRender()'));
t(/if \(tickInstalled && !window\.__noObrFix1251\) return;/.test(f), 'guard present behind __noObrFix1251');
t(f.indexOf('if (tickInstalled') < f.indexOf('prevObr = cur'), 'guard before prevObr capture');
t(/tickInstalled = 1;/.test(f), 'flag set after install');
t(/if \(cur && cur !== tick\) prevObr = cur;/.test(f), 'old line kept');
// simulate: chain A -> install tick -> rain wraps tick -> hookObr again; syncAll must still run, no recursion
// hookObr references closure vars; rebuild with them in scope
const src = 'let prevObr=null,tickInstalled=0,steps=0;function step(){steps++;}function ERR(){}' +
  'function tick(){if(prevObr){try{prevObr.apply(this,arguments);}catch(e){throw e;}}try{step();}catch(e){}}' + f +
  'return {hookObr, steps:()=>steps};';
for (const off of [0, 1]) {
  const scene = {}; let sync = 0; scene.onBeforeRender = function () { sync++; };
  const w = { __noObrFix1251: off };
  const api = new Function('window', 'scene', 'typeof_', src.replace(/typeof scene === 'undefined' \|\| /, ''))(w, scene);
  api.hookObr(); const ob = scene.onBeforeRender; scene.onBeforeRender = function () { ob.apply(this, arguments); };
  api.hookObr(); let threw = false; try { scene.onBeforeRender(); } catch (e) { threw = true; }
  if (!off) t(sync === 1 && !threw && api.steps() === 1, 'fix on: original chain runs once, no recursion');
  else t(sync === 0 && threw, 'fix off reproduces the old bug (chain lost, recursion)');
}
console.log(`v1507-obrfix ${ok}/${ok + bad}`); process.exit(bad ? 1 : 0);
