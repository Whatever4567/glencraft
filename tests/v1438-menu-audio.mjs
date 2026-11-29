import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
let n = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++n) + ' ' + l); };
ok(html.includes("const GAME_VERSION = '" + ver.v + "';"), 'GAME_VERSION matches version.json');
const vnum = ver.v.split('.').map(x => parseInt(x, 10));
ok(vnum[0] > 1 || vnum[1] > 2 || (vnum[1] === 2 && vnum[2] >= 157), 'version is 1.2.157 or later');
// the new block is its own, properly closed script element
const bi = html.indexOf('<script id="glx-menuAmb1438">');
ok(bi > 0 && html.indexOf('<script id="glx-menuAmb1438">', bi + 1) < 0, 'GLX-MENUAMB1438 script block is present once');
const be = html.indexOf('</script>', bi);
const next = html.indexOf('<script', bi + 10);
ok(be > bi && be < next, 'the new script element is closed before the next script starts');
const src = html.slice(html.indexOf('\n', bi) + 1, be);
ok(src.includes('window.__noMenuAmb1438') && src.includes('nomenuamb1438'), 'off switch: window.__noMenuAmb1438 = 1 (or ?nomenuamb1438)');
// each ambience owner gets a hush hook, flag-gated, old code kept
ok(html.includes('if (!started && window.__menuAmb1438 && __menuAmb1438.on) { U.menuHush(true); return; }'), 'nature bed (C132) stays quiet on the menu, behind the flag');
ok(html.includes('U.menuHush = on => { if (!on || !wired) return;') && html.includes('outBus.gain.setTargetAtTime(0, t, 0.25); wind.gain.setTargetAtTime(0, t, 0.25)'), 'outdoor ambience bus (UKS) is lowered on the menu');
ok(html.includes('U.menuHush = on => { try { if (A) tgt(A.out.gain, on ? 0 : 1, 0.3); } catch (_) {} };'), 'rain graph is silent on the menu and restored in a world');
ok(html.includes('U.menuHush = on => { try { if (on && wind && wind.g) wind.g.gain.value = 0; } catch (_) {} };'), 'sandstorm wind is zeroed on the menu');
ok(html.includes('GLX-MENU1377') && html.includes('music/menu_theme.ogg') && html.includes('id="glx-bird1377"') && html.includes('(function uks()'), 'menu theme, in-world birds and UKS ambience code are all still there');
ok(html.includes('GLX-MENUBIRD1397'), 'older menu birds code is kept, not deleted');
// behaviour: run the block against stubs
function run(started, flagOff) {
  const calls = [];
  const mk = name => ({ menuHush: on => calls.push(name + ':' + on) });
  const timers = [];
  const win = { __c132: mk('c132'), __uks: mk('uks'), __c216: mk('c216'), __c243: mk('c243') };
  if (flagOff) win.__noMenuAmb1438 = 1;
  const ctx = { started, AC: { currentTime: 1 }, rainGain: { gain: { setTargetAtTime: (...a) => calls.push('rain:' + a[0]) } },
    performance: { now: () => ctx.now }, now: 10000, location: { search: '' }, setInterval: f => timers.push(f) };
  vm.createContext(ctx);
  const wrapped = '(function(){ const window = this.win; ' + src + ' })';
  ctx.win = win;
  vm.runInContext(wrapped, ctx).call(ctx);
  return { calls, win, ctx, tick: timers[0] };
}
let r = run(false, false);
ok(r.win.__menuAmb1438 && r.win.__menuAmb1438.on === 1, 'on by default');
r.tick();
ok(['c132:true', 'uks:true', 'c216:true', 'c243:true', 'rain:0'].every(c => r.calls.includes(c)), 'on the menu every ambience owner is hushed');
const before = r.calls.length; r.tick();
ok(r.calls.length === before, 'no repeated work on every 250 ms tick while on the menu');
r.ctx.now += 2500; r.tick();
ok(r.calls.length > before, 'hushed again after about 2 s in case something started late');
r.calls.length = 0; r.ctx.started = true; r.tick();
ok(['c132:false', 'uks:false', 'c216:false', 'c243:false'].every(c => r.calls.includes(c)) && !r.calls.includes('rain:0'), 'starting a world releases the hush');
r.calls.length = 0; r.tick();
ok(r.calls.length === 0, 'nothing is touched while playing');
r.ctx.started = false; r.tick();
ok(r.calls.includes('uks:true'), 'going back to the menu hushes again');
r = run(false, true);
ok(r.win.__menuAmb1438.on === 0 && r.tick === undefined, 'flag set: block does nothing (old behaviour)');
console.log('PASS ' + n + '/' + n);
