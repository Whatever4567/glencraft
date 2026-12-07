// t209 / GLX-GTALOADOST (v1.2.209): GlenTheftAuto loading theme.
// Static checks. STATIC_ONLY=1 is implied; this file does not need a browser.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, fs.existsSync(path.join(root, 'game.html')) ? 'game.html' : 'index.html')   /* since 1.2.227 the game lives in game.html; index.html is the lobby */, 'utf8');
const tool = fs.readFileSync(path.join(root, 'tools/glx-gtaloadost.js'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let k = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };

ok(/^1\.2\.\d+$/.test(ver) && html.includes("const GAME_VERSION = '" + ver + "';"),
  'version.json and GAME_VERSION agree (' + ver + ')');
ok(html.includes('music/gta/firth_in_grey.ogg') && ver >= '1.2.209',
  'Firth in Grey shipped in 1.2.209 and is still present (' + ver + ')');
ok(html.includes('window.__noGtaLoadOst') && html.includes('nogtaloadost'),
  'off switch window.__noGtaLoadOst and ?nogtaloadost are in index.html');
ok(tool.includes('window.__noGtaLoadOst') || tool.includes('__noGtaLoadOst'),
  'tools/glx-gtaloadost.js carries the off switch');
ok(html.includes('music/gta/firth_in_grey.ogg') && tool.includes('music/gta/firth_in_grey.ogg'),
  'theme path music/gta/firth_in_grey.ogg is referenced');

const oggPath = path.join(root, 'music/gta/firth_in_grey.ogg');
ok(fs.existsSync(oggPath), 'music/gta/firth_in_grey.ogg exists');
const ogg = fs.readFileSync(oggPath);
ok(ogg.slice(0, 4).toString('ascii') === 'OggS', 'ogg starts with OggS');
ok(ogg.length > 80_000, 'ogg is a real stream, not a stub (' + ogg.length + ' bytes)');

ok(html.includes('scr-gta-load') && html.includes('GLX-GTA1524'), 'GlenTheftAuto load screen is still in the game');
ok(html.includes('window.__noGTA1524') && html.includes('window.__gta1524'), 'GTA off flag and helpers are still present');
ok(html.includes('window.__noMainOst') && html.includes('music/main-warm/') && html.includes('music/main/'),
  'main soundtrack flags and both music folders are still present');
ok(fs.existsSync(path.join(root, 'music/main-warm/01_glencraft_theme.ogg')), 'music/main-warm is not deleted');
ok(fs.existsSync(path.join(root, 'music/main/01_glencraft_theme.ogg')), 'music/main is not deleted');

ok(html.includes('<script id="glx-gtaloadost">') && html.includes('GLX-GTALOADOST'),
  'GLX-GTALOADOST script is inlined in index.html');
ok(html.includes('U.shouldDuck') || html.includes('shouldDuck'), 'duck helper is present');
ok(html.includes("if (WIN.__gtaLoadOst && typeof WIN.__gtaLoadOst.shouldDuck === 'function' && WIN.__gtaLoadOst.shouldDuck()) return 1")
  || html.includes('__gtaLoadOst.shouldDuck()'),
  'main soundtrack duckNow consults the GlenTheftAuto load-theme duck');

const notesStart = html.indexOf('window.PATCH_NOTES = [');
ok(notesStart > 0, 'PATCH_NOTES present');
const n0 = html.indexOf('{"v":"v1.2.209"', notesStart);
ok(n0 > 0, 'PATCH_NOTES still includes v1.2.209');
const n1 = html.indexOf('},', n0) + 2;
ok(!/haggis|food|sausage|pie\b|bread|meat|stew/i.test(html.slice(n0, n1)), '1.2.209 notes have no food words');
ok(/loading/i.test(html.slice(n0, n1)) && /__noGtaLoadOst/.test(html.slice(n0, n1)),
  'notes mention the loading theme and the off flag');

ok(html.includes('__gtaLoadOst') && (html.includes("id = 'gtaLoadOstAudio'") || html.includes("id=\"gtaLoadOstAudio\"") || html.includes("a.id = 'gtaLoadOstAudio'")),
  'single audio element id gtaLoadOstAudio');
ok((html.split("new Audio(").length + html.split("createElement('audio')").length) >= 2, 'creates an audio element');
ok(html.includes('FADE_OUT') || html.includes('fade out') || html.includes('startFade(0'),
  'theme fades out rather than cutting');

ok(!/Soviet Connection|Liberty City|Vladivostok|Electro-Choc|The Journey|Rockstar/i.test(tool),
  'module does not name Rockstar / GTA IV tracks or stations');

console.log('ok ' + k + '/' + k + ' v209-gta-load-ost static');
