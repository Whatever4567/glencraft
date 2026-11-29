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
ok(vnum[0] > 1 || vnum[1] > 2 || (vnum[1] === 2 && vnum[2] >= 158), 'version is 1.2.158 or later');
const bi = html.indexOf('<script id="glx-uiSfx1439">');
ok(bi > 0 && html.indexOf('<script id="glx-uiSfx1439">', bi + 1) < 0, 'GLX-UISFX1439 script block is present once');
const be = html.indexOf('</script>', bi);
const next = html.indexOf('<script', bi + 10);
ok(be > bi && be < next, 'the new script element is closed before the next script starts');
const src = html.slice(html.indexOf('\n', bi) + 1, be);
ok(src.includes('window.__noUiSfx1439') && src.includes('nouisfx1439'), 'off switch: window.__noUiSfx1439 = 1 (or ?nouisfx1439)');
ok(!src.includes('new AudioContext') && !src.includes('new webkitAudioContext') && src.includes("typeof AC !== 'undefined'"), 'reuses the game AudioContext, does not create a new one');
ok(!/\.mp3|\.ogg|\.wav/.test(src), 'no audio files');
ok(['focus', 'open', 'confirm', 'back', 'tick', 'error'].every(k => src.includes("kind === '" + k + "'") || src.includes("'" + k + "'")), 'sound set: focus, open, confirm, back, tick, error');
ok(src.includes("addEventListener('pointerover'") && src.includes("addEventListener('focusin'") && src.includes("addEventListener('click'"), 'one delegated listener for pointerover, focusin and click');
ok(src.includes('#touch') && src.includes('#stickZone') && src.includes('#lookZone') && src.includes("m.id === 'hud'"), 'touch joystick / look zone / in-game HUD are excluded');
ok(src.includes("kind === 'click'") && src.includes("kind === 'pop' && vol != null && vol <= 0.15"), 'builds on existing sfx(click) and quiet menu-move pops');
ok(html.includes("function playSound(kind, vol, pan, mat)") && html.includes("case 'pop':") && html.includes("function sfx(kind, vol, mat)"), 'old playSound, pop and sfx are still in the file');
ok(html.includes('GLX-MENU1377') && html.includes('GLX-MENUAMB1438') && html.includes('GLX-MENUBIRD1397'), 'menu theme and earlier audio fixes are kept');
ok(html.includes('<script id="glx-menuBird1397">') && !html.slice(html.indexOf('<script id="glx-menuBird1397">'), html.indexOf('<script id="glx-tex1403">')).includes('</script>'), 'unclosed 1397/tex1403 tag is left untouched');
/* the menu-sound entry stays v1.2.158 when later versions are stacked on top */
const notes = html.match(new RegExp('"v":"v' + '1.2.158'.replace(/\./g, '\\.') + '","d":"[^"]+","notes":(\\[[^\\]]+\\])'));
ok(notes && /sound/i.test(notes[1]) && /menu/i.test(notes[1]), 'patch notes mention the menu sounds');
ok(notes && !/\b(food|hungry|eat|eaten|meal|dinner|lunch|breakfast|haggis|tatties|neeps|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe)\b/i.test(notes[1]), 'no food words in the notes');

function el(spec) {
  const node = {
    nodeType: 1, id: spec.id || '', className: spec.className || '', type: spec.type || '',
    disabled: !!spec.disabled, textContent: spec.text || '',
    parent: spec.parent || null, matchesSel: spec.matches || '',
    getAttribute(k) {
      if (k === 'data-testid') return spec.test || '';
      if (k === 'aria-label') return spec.aria || '';
      if (k === 'aria-disabled') return spec.disabled ? 'true' : '';
      return '';
    },
    matches(sel) {
      return sel.split(',').map(s => s.trim()).some(p => {
        if (p === this.tag) return true;
        if (p === 'input[type=range]') return this.tag === 'input' && this.type === 'range';
        if (p === 'input[type=checkbox]') return this.tag === 'input' && this.type === 'checkbox';
        if (p === 'input[type=radio]') return this.tag === 'input' && this.type === 'radio';
        if (p.startsWith('.') && !p.includes(' ')) return (' ' + (this.className || '') + ' ').includes(' ' + p.slice(1) + ' ');
        if (p.startsWith('#') && !p.includes(' ')) return this.id === p.slice(1);
        if (p.endsWith(' button') && this.tag === 'button' && this.parent) return !!this.parent.closest(p.slice(0, -7).trim());
        return false;
      });
    },
    closest(sel) {
      const parts = sel.split(',').map(s => s.trim());
      let n = this;
      while (n) {
        for (const p of parts) {
          if (p.startsWith('#') && n.id === p.slice(1)) return n;
          if (p.startsWith('.') && (' ' + (n.className || '') + ' ').includes(' ' + p.slice(1) + ' ')) return n;
          if (p === 'button' && n.tag === 'button') return n;
          if (p === 'input[type=range]' && n.tag === 'input' && n.type === 'range') return n;
        }
        n = n.parent;
      }
      return null;
    },
    tag: spec.tag || 'button'
  };
  return node;
}

function run(opts = {}) {
  const played = [];
  const origCalls = [];
  const listeners = {};
  const osc = [];
  const AC = {
    state: opts.acState || 'running', currentTime: 1,
    destination: { id: 'dest' },
    createOscillator() {
      const o = { type: 'sine', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() { osc.push(o); }, stop() {}, disconnect() {} };
      return o;
    },
    createGain() { return { gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, disconnect() {}, __dry: 0 }; },
    createBufferSource() { return { buffer: null, connect() {}, start() {}, stop() {} }; },
    createBiquadFilter() { return { type: 'bandpass', frequency: { value: 0, setValueAtTime() {} }, Q: { value: 0 }, connect() {} }; }
  };
  function playSound(kind, vol, pan, mat) { origCalls.push({kind, vol, pan, mat}); }
  const ctx = {
    SET: { sfx: opts.sfx == null ? 0.8 : opts.sfx },
    AC: opts.noAC ? undefined : AC,
    master: opts.master === undefined ? { gain: { value: opts.masterGain == null ? 0.8 : opts.masterGain } } : opts.master,
    noiseBuf: null,
    playSound,
    menuOpen: !!opts.menuOpen, paused: !!opts.paused, started: opts.started !== false,
    performance: { now: () => ctx.now }, now: 10000,
    location: { search: opts.search || '' },
    document: { addEventListener(t, fn) { (listeners[t] || (listeners[t] = [])).push(fn); } },
    setTimeout(fn) { return 0; }
  };
  if (opts.flagOff) ctx.__noUiSfx1439 = 1;
  vm.createContext(ctx);
  ctx.window = ctx;
  vm.runInContext(src, ctx);
  const U = ctx.__uiSfx1439;
  let seen = U && U.n || 0;
  return { ctx, U, played, origCalls, listeners, fire(type, target, extra) {
    const ev = Object.assign({ type, target, pointerType: 'mouse' }, extra || {});
    (listeners[type] || []).forEach(fn => fn(ev));
    if (U && U.n > seen) { played.push(U.kind); seen = U.n; }
  } };
}

let r = run({ flagOff: true });
ok(r.U && r.U.on === 0 && !r.listeners.click, 'flag set: block does nothing (old behaviour)');
r = run({ acState: 'suspended' });
ok(r.U.on === 1, 'on by default');
const playBtn = el({ id: 'playBtn', test: 'title-play-button', text: 'PLAY GAME', parent: el({ id: 'menu', tag: 'div' }) });
r.fire('click', playBtn);
ok(r.played.length === 0, 'plays nothing while the audio context is not running');
r = run({ sfx: 0 });
r.fire('click', playBtn);
ok(r.played.length === 0, 'respects SFX volume of 0');
r = run({ masterGain: 0 });
r.fire('click', playBtn);
ok(r.played.length === 0, 'stays silent when the master bus is muted');
r = run();
r.fire('click', playBtn);
ok(r.played[0] === 'confirm', 'clicking a title button plays confirm');
r.ctx.now += 200;
const back = el({ id: 'worldsBack', test: 'worlds-back-button', text: 'Back', parent: playBtn.parent });
r.fire('click', back);
ok(r.played.includes('back'), 'Back plays the back sound');
r.ctx.now += 200;
const notesBtn = el({ id: 'notesBtn', test: 'title-patch-notes-button', text: 'Patch Notes', parent: playBtn.parent });
r.fire('click', notesBtn);
ok(r.played.includes('open'), 'Patch Notes plays the open/page sound');
r.ctx.now += 200;
const slider = el({ id: 'sfxVol', tag: 'input', type: 'range', test: 'settings-sfx-volume', parent: el({ id: 'pause', tag: 'div' }) });
r.fire('input', slider);
ok(r.played.includes('tick'), 'moving a settings slider plays a tick');
r.ctx.now += 200;
const dis = el({ id: 'startBtn', text: 'Loading', disabled: true, parent: el({ id: 'start', tag: 'div' }) });
r.fire('click', dis);
ok(r.played.includes('error'), 'a disabled button plays a soft error');
const jump = el({ id: 'bJump', test: 'touch-jump-button', text: 'JUMP', className: 'tbtn', parent: el({ id: 'touch', tag: 'div' }) });
const before = r.played.length;
r.ctx.now += 200;
r.fire('click', jump);
ok(r.played.length === before, 'touch joystick / movement buttons make no menu sound');
const hudBtn = el({ id: 'hotbar', tag: 'div', parent: el({ id: 'hud', tag: 'div' }) });
const hb = el({ tag: 'button', text: 'slot', parent: hudBtn });
r.ctx.now += 200; r.ctx.started = true; r.ctx.menuOpen = false; r.ctx.paused = false;
r.fire('click', hb);
ok(r.played.length === before, 'in-game HUD taps are silent while playing');
r = run();
r.fire('pointerover', playBtn);
r.fire('pointerover', playBtn);
ok(r.played.filter(k => k === 'focus').length === 1, 'focus ticks are rate-limited');
r = run();
ok(r.ctx.playSound.__ui1439, 'playSound is wrapped behind the flag');
const n0 = r.U.n;
r.ctx.now += 200;
r.ctx.playSound('click', 0.15, 0);
ok(r.U.n === n0 + 1 && r.U.kind === 'focus' && r.origCalls.length === 0, 'existing sfx(click) plays the new focus sound');
r.ctx.now += 200;
r.ctx.playSound('pop', 0.12, 0);
ok(r.U.kind === 'focus' && r.U.n === n0 + 2, 'quiet menu-move pops are routed to the new focus sound');
const n1 = r.U.n; r.origCalls.length = 0;
r.ctx.playSound('pop', 0.4, 0);
ok(r.origCalls.length === 1 && r.origCalls[0].kind === 'pop' && r.U.n === n1, 'louder inventory pops still use the old pop sound');
console.log('PASS ' + n + '/' + n);
