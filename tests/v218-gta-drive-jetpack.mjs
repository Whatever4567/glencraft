// t218 / GLX-GTA1524 (v1.2.218): RT/LT car driving and early-beta jetpack.
// Static checks. Run: node tests/v218-gta-drive-jetpack.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const tool = fs.readFileSync(path.join(root, 'tools/glx-gta1524.js'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let k = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };

ok((ver === '1.2.218' || ver === '1.2.219') && (html.includes("const GAME_VERSION = '1.2.218';") || html.includes("const GAME_VERSION = '1.2.219';")),
  'version.json and GAME_VERSION are 1.2.218 or 1.2.219');
ok(html.includes('<script id="glx-gta1524">') && tool.includes('function drive(dt, mx, mz)'),
  'GTA module is inlined and drive() takes mx/mz');
ok(html.trim().includes(tool.trim()) || html.includes(tool.split('\n')[20]),
  'index.html inlined script matches tools/glx-gta1524.js');
ok(tool.includes('padTrigger(gp, 1)') && tool.includes('padTrigger(gp, 0)'),
  'drive reads RT (button 7) and LT (button 6)');
ok(!/ly \+=|th \+= -ly|th \+= -\(?ly/.test(tool.split('function drive')[1].split('function jetpack')[0]),
  'drive no longer uses left-stick Y as throttle');
ok(tool.includes('function jetpackFly') && tool.includes('function toggleJetpack') && tool.includes('function giveJetpack'),
  'jetpack give / toggle / fly helpers exist');
ok(tool.includes('window.__noGtaJetpack') && tool.includes("qs.get('nojetpack')"),
  'jetpack off switch window.__noGtaJetpack and ?nojetpack');
ok(tool.includes('gtaAccel') && tool.includes('gtaBrake') && tool.includes('gtaJpUp') && tool.includes('gtaJpDown'),
  'on-screen Accel, Brake, Up and Down buttons');
ok(tool.includes("e.code === 'KeyJ'") && tool.includes('G.toggleJetpack'),
  'J toggles the jetpack and the helper is exported');
ok(tool.includes('G.drive = drive') && tool.includes('G.jetpackFly = jetpackFly') && tool.includes('G.padTrigger = padTrigger'),
  'drive, jetpackFly and padTrigger are exported on window.__gta1524');

const notesStart = html.indexOf('window.PATCH_NOTES = [');
ok(notesStart > 0, 'PATCH_NOTES present');
const n0 = html.indexOf('{"v":"v1.2.218"', notesStart);
ok(n0 > 0, 'PATCH_NOTES includes v1.2.218');
const n1 = html.indexOf('},', n0) + 2;
ok(!/haggis|food|sausage|pie\b|bread|meat|stew/i.test(html.slice(n0, n1)), '1.2.218 notes have no food words');
ok(/RT/.test(html.slice(n0, n1)) && /jetpack/i.test(html.slice(n0, n1)) && /__noGtaJetpack/.test(html.slice(n0, n1)),
  'notes mention RT driving, the jetpack, and the off flag');

console.log('ok ' + k + '/' + k + ' v218-gta-drive-jetpack static');
