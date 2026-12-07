// v1.2.251 GLX-OBRFIX1251: additive onBeforeRender chain keeper (static + simulated chain)
const fs = require('fs'), path = require('path');
const h = fs.readFileSync(path.join(__dirname, '..', 'game.html'), 'utf8');
let ok = 0, bad = 0; const t = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };
const a = h.indexOf('<script id="glx-obrfix1251">'), s = h.indexOf('<script id="glx-ani-state">'), b = h.indexOf('<script id="glx-obrfix1251b">');
t(a > 0 && s > a && h.slice(a, s).split('<script').length === 2, 'block A sits right before glx-ani-state');
t(b > h.indexOf('<script id="glx-ani-gungrip">') && h.lastIndexOf('</html>') > b, 'block B after gungrip, before </html>');
t(/if \(cur && cur !== tick\) prevObr = cur;/.test(h), 'GLX-ANISTATE hookObr untouched');
t(h.indexOf('tickInstalled') < 0, 'no edit inside GLX-ANISTATE');
const srcA = h.slice(h.indexOf('<script id="glx-obrfix1251">') + 28, h.indexOf('</script>', a));
const srcB = h.slice(b + 29, h.indexOf('</script>', b));
t(/__noObrFix1251/.test(srcA) && /noobrfix/.test(srcA), 'off switches');
function run(off) {
  const W = {__noObrFix1251: off}; global.location = {search: ''};
  const scene = {}; let sync = 0, steps = 0, rain = 0, gg = 0;
  scene.onBeforeRender = function () { sync++; };
  new Function('window', 'scene', 'setInterval', srcA.replace(/\(function \(W\)/, 'return (function (W)'))(W, scene, () => 0);
  // GLX-ANISTATE tick + per-frame hookObr
  let prevObr = null; function tick() { if (prevObr) { try { prevObr.apply(this, arguments); } catch (e) { } } steps++; }
  function hookObr() { const cur = scene.onBeforeRender; if (cur !== tick) { if (cur && cur !== tick) prevObr = cur; scene.onBeforeRender = tick; } }
  hookObr();
  const ob = scene.onBeforeRender; scene.onBeforeRender = function () { try { if (ob) ob.apply(this, arguments); } catch (_) {} rain++; };
  // gungrip-style trap
  let obrPrev = scene.onBeforeRender; const ours = function () { try { if (obrPrev && obrPrev !== ours) obrPrev.apply(this, arguments); } catch (_) {} gg++; };
  Object.defineProperty(scene, 'onBeforeRender', {configurable: true, get: () => ours, set: fn => { if (fn !== ours) obrPrev = fn; }});
  new Function('window', 'setInterval', srcB.replace(/\(function \(W\)/, 'return (function (W)'))(W, () => 0);
  let threw = false;
  for (let f = 0; f < 3; f++) { hookObr(); try { scene.onBeforeRender(); } catch (e) { threw = true; } }
  return {sync, steps, rain, gg, threw, U: W.__obrFix1251};
}
const on = run(0);
t(on.sync === 3 && on.steps === 3 && on.rain === 3 && on.gg === 3 && !on.threw, 'fix on: every layer once per frame ' + JSON.stringify([on.sync, on.steps, on.rain, on.gg]));
t(on.U.layers === 4 && on.U.retakes === 1, 'chain = original, tick, rain, gungrip; one retake');
const off = run(1);
t(off.sync === 0, 'fix off reproduces the old loss of the original chain');
console.log(`v1507-obrfix ${ok}/${ok + bad}`); process.exit(bad ? 1 : 0);
