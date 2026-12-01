// t221 / GLX-GTA1524 (v1.2.221): GTA pause keeps its own look and gains Glencraft settings.
// Static checks. Run: node tests/v221-gta-pause-static.mjs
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

ok(ver === '1.2.221' && html.includes("const GAME_VERSION = '1.2.221';"),
  'version.json and GAME_VERSION are 1.2.221');

const start = html.indexOf('<script id="glx-gta1524">');
const end = html.indexOf('</script>', start);
const inline = start >= 0 && end > start ? html.slice(start + '<script id="glx-gta1524">'.length, end).trim() : '';
ok(start >= 0 && inline === tool.trim(), 'index.html inlined script matches tools/glx-gta1524.js');

ok(tool.includes("id = 'gtaPause'") && tool.includes("data-testid', 'gta-pause-menu'"),
  'GTA pause overlay is still #gtaPause');
ok(tool.includes('gtaPauseLogo') && tool.includes('gta-pause-map') && tool.includes('gta-map-zoom-in'),
  'GTA pause keeps logo, city map and zoom');
ok(tool.includes('#gtaMapWrap{position:relative;flex:0 0 auto'),
  'pause map does not flex-shrink away when settings are below it');
ok(tool.includes('gta-pause-resume') && tool.includes('gta-pause-switch-glencraft') && tool.includes('gta-pause-quit'),
  'GTA pause keeps Resume, Switch to Glencraft, Quit to menu');
ok(tool.includes("body.gta1524 #pause,body.gta1524 #pause.ovl{display:none !important"),
  'Glencraft #pause stays hidden while GTA is active');
ok(tool.includes('gta-pause-settings') && tool.includes('gta-settings-tab-controls') &&
   tool.includes('gta-settings-tab-audio') && tool.includes('gta-settings-tab-video'),
  'settings live inside #gtaPause with Controls / Audio / Graphics tabs');
ok(tool.includes('gta-settings-look-sensitivity') && tool.includes('gta-settings-controller-sensitivity') &&
   tool.includes('gta-settings-tlook-') && tool.includes('gta-settings-bob-on'),
  'controls: look, controller, touch look, head bob');
ok(tool.includes('gta-settings-sfx-volume') && tool.includes('gta-settings-music-volume'),
  'audio: sfx and music volume');
ok(tool.includes('gta-settings-fov') && tool.includes('gta-settings-quality-phone') &&
   tool.includes('gta-settings-quality-4k'),
  'graphics: FOV and Phone / 4K');
ok(tool.includes('function bindGtaSettings') && tool.includes('function gtaSyncSettings') &&
   tool.includes("SET[k] = Number(input.value)") && tool.includes('applySet') &&
   tool.includes('saveSet') && tool.includes('chooseQuality'),
  'settings write the shared SET object and reuse applySet / saveSet / chooseQuality');
ok(tool.includes('function hookPadPause') && tool.includes('function gtaPadPause') &&
   tool.includes('gtaPauseItems') && tool.includes('hookPadPause();'),
  'gamepad navigation is hooked to the GTA pause, not the hidden Glencraft menu');
ok(!tool.includes('class="panel"') || !/id = 'gtaPause'[\s\S]*class="panel"/.test(tool),
  'GTA pause markup does not use the Glencraft .panel kit');
ok(!/#gtaPause[\s\S]{0,200}pill\.png/.test(tool) && !tool.includes('logo-glencraft-blocky-gold.webp') ||
   !/function injectGtaPause[\s\S]*logo-glencraft-blocky-gold/.test(tool),
  'GTA pause does not pull in the Glencraft gold logo or pill UI');
ok(!tool.includes('resetWorldBtn') && !tool.includes('teleportBuildsBtn') &&
   !tool.includes('settings-ost-') && !tool.includes('gta-settings-rdist'),
  'skipped Glencraft-only options are not on the GTA pause (reset, teleport, soundtrack, rdist)');
ok(tool.includes('function drive(dt, mx, mz)') && tool.includes('function jetpackFly') &&
   tool.includes('padTrigger(gp, 1)') && tool.includes('applyGtaFog'),
  'RT/LT drive, jetpack and Clydebank detail pass are untouched');

const notesStart = html.indexOf('window.PATCH_NOTES = [');
ok(notesStart > 0, 'PATCH_NOTES present');
const n0 = html.indexOf('{"v":"v1.2.221"', notesStart);
ok(n0 > 0, 'PATCH_NOTES includes v1.2.221');
const n1 = html.indexOf('},', n0) + 2;
ok(!/haggis|food|sausage|pie\b|bread|meat|stew/i.test(html.slice(n0, n1)), '1.2.221 notes have no food words');
ok(/pause/i.test(html.slice(n0, n1)) && /settings/i.test(html.slice(n0, n1)) && /__noGTA1524/.test(html.slice(n0, n1)),
  'notes mention the GTA pause settings and the off flag');

console.log('ok ' + k + '/' + k + ' v221-gta-pause-static');
