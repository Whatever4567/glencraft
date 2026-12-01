// t219 / GLX-BOOT219 (v1.2.219): zero-block Glencraft spawn, 2-4 ms slices, cave-lattice worker, quiet grant toasts.
// Static checks. Run: node tests/v219-boot.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'latin1');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let k = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };

ok(ver === '1.2.219' && html.includes("const GAME_VERSION = '1.2.219';"),
  'version.json and GAME_VERSION are 1.2.219');

const tag = '<script id="glx-boot219">';
const bi = html.indexOf(tag);
ok(bi > 0 && html.indexOf(tag, bi + 1) < 0, 'GLX-BOOT219 block is present once');
const be = html.indexOf('</script>', bi);
ok(be > bi, 'the block is closed');
const src = html.slice(html.indexOf('\n', bi) + 1, be);
ok(src.includes('__noBoot219') && src.includes('noboot219'), 'off switch window.__noBoot219 and ?noboot219');
ok(src.includes('__boot219') && src.includes('takeLat') && src.includes('PLAY_MS = 3'),
  'state object, lattice worker hook and 3 ms play slice');
ok(src.includes('new Worker') && src.includes('postMessage') && src.includes('cav.buffer') && src.includes('[cav.buffer, tun.buffer]'),
  'cave lattice uses a Worker with transferable buffers');
ok(src.includes('spawnReady') && src.includes('W >= 1600') && src.includes('releaseLoad'),
  'waits for the 2x world and releases the v1312 load hold');
ok(src.includes('resetBoot') && src.includes('__boot219leave'),
  'leaving a world resets the early-enter flag so a later enter can hide the loader');
ok(src.includes('lockSoftHold') && src.includes('softKept') && src.includes('world.fill(skip0)'),
  'pins _softHold until generate is done and skips a redundant world.fill(0)');
ok(src.includes('rleEncode(defer)') && src.includes('autosaveAsync') && html.includes('world.length > 10000000'),
  'defers unsliced rleEncode(world) and skips huge cleanTrees');
ok(src.includes('U16.fill(skip0)') && src.includes('toTitle') && html.includes('scanAll') && html.includes('W >= 1600'),
  'skips huge zero-fill, restores the title on leave, and limits scanAll to nearby chunks');
ok(src.includes('installPager') && src.includes('GLX-PAGE219') && src.includes('lazyStopCols'),
  'paged world and lazy column generate are present');
ok(src.includes('grantTools') && src.includes('761') && src.includes('renderHotbar'),
  'starter tools are granted without waiting for started');
ok(src.includes('GRANT') && src.includes('You start with a Purple crystal pickaxe'),
  'grant / arrival toasts are listed to silence');
ok(!/\bdelete\b/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\.delete\s*\(/g, '')), 'no deletes in the block');
ok(html.includes('window.__boot219 && window.__boot219.spawnR') && html.includes('__latSkip219'),
  'spawn ring radius and lattice skip hooks are in generate / fillSpawnDisc');
ok(html.includes('WIN.__SLB') && src.includes('sliceMs') && src.includes('PLAY_MS'),
  'overrides the 300-400 ms loader slice budget during play');

const notesStart = html.indexOf('window.PATCH_NOTES = [');
ok(notesStart > 0, 'PATCH_NOTES present');
const n0 = html.indexOf('{"v":"v1.2.219"', notesStart);
ok(n0 > 0 && n0 < html.indexOf('{"v":"v1.2.218"', notesStart), 'v1.2.219 notes sit above v1.2.218');
const n1 = html.indexOf('},', n0) + 2;
ok(!/haggis|food|sausage|pie\b|bread|meat|stew/i.test(html.slice(n0, n1)), '1.2.219 notes have no food words');
ok(/few seconds|worker|pop-up/i.test(html.slice(n0, n1)) && /__noBoot219/.test(html.slice(n0, n1)),
  'notes mention fast enter, the worker, pop-ups and the off flag');

console.log('ok ' + k + '/' + k + ' v219-boot static');
