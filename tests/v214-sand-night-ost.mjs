// t214 / GLX-SANDNIGHTOST (v1.2.214): original Afterheat bed for sand-at-night and Choose a game.
// Static checks. STATIC_ONLY=1 is implied; this file does not need a browser.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, fs.existsSync(path.join(root, 'game.html')) ? 'game.html' : 'index.html')   /* since 1.2.227 the game lives in game.html; index.html is the lobby */, 'utf8');
const tool = fs.readFileSync(path.join(root, 'tools/glx-sandnightost.js'), 'utf8');
const ver = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v;
let k = 0;
const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };

ok(/^1\.2\.\d+$/.test(ver) && +ver.split('.')[2] >= 214, 'version.json is 1.2.214 or later (got ' + ver + ')');
ok(html.includes("const GAME_VERSION = '" + ver + "';"), 'GAME_VERSION matches version.json (' + ver + ')');
ok(html.includes('window.__noSandNightOst') && html.includes('nosandnightost'),
  'off switch window.__noSandNightOst and ?nosandnightost are in index.html');
ok(html.includes('window.__noPickOst') && html.includes('nopickost'),
  'off switch window.__noPickOst and ?nopickost are in index.html');
ok((tool.includes('__noSandNightOst') || tool.includes('window.__noSandNightOst'))
  && (tool.includes('__noPickOst') || tool.includes('window.__noPickOst')),
  'tools/glx-sandnightost.js carries both off switches');
ok(html.includes('music/sand/afterheat.ogg') && tool.includes('music/sand/afterheat.ogg'),
  'theme path music/sand/afterheat.ogg is referenced');

const oggPath = path.join(root, 'music/sand/afterheat.ogg');
ok(fs.existsSync(oggPath), 'music/sand/afterheat.ogg exists');
const ogg = fs.readFileSync(oggPath);
ok(ogg.slice(0, 4).toString('ascii') === 'OggS', 'ogg starts with OggS');
ok(ogg.length > 80_000, 'ogg is a real stream, not a stub (' + ogg.length + ' bytes)');

ok(html.includes('scr-pick') && html.includes('GLX-GTA1524'), 'Choose a game screen is still in the game');
ok(html.includes("id = 'scr-pick'") || html.includes('id="scr-pick"') || html.includes("pick.id = 'scr-pick'"),
  'scr-pick hook target is present');
ok(html.includes('window.__noGTA1524') && html.includes('window.__gta1524'), 'GTA off flag and helpers are still present');
ok(html.includes('window.__noMainOst') && html.includes('music/main-warm/') && html.includes('music/main/'),
  'main soundtrack flags and both music folders are still present');
ok(fs.existsSync(path.join(root, 'music/main-warm/01_glencraft_theme.ogg')), 'music/main-warm is not deleted');
ok(fs.existsSync(path.join(root, 'music/main/01_glencraft_theme.ogg')), 'music/main is not deleted');
ok(fs.existsSync(path.join(root, 'music/gta/firth_in_grey.ogg')), 'GTA loading theme is not deleted');
ok(fs.existsSync(path.join(root, 'assets/music/desert2.ogg')), 'existing daytime desert tune is not deleted');

ok(html.includes('<script id="glx-sandnightost">') && html.includes('GLX-SANDNIGHTOST'),
  'GLX-SANDNIGHTOST script is inlined in index.html');
ok(html.includes('holdsDesert') && html.includes('__sandNightOst.holdsDesert'),
  'night hook can hush the existing daytime desert tune');
ok(html.includes('if (window.__sandNightOst && __sandNightOst.holdsDesert) U.want = 0'),
  'GLX-C258 yields to Afterheat at night rather than being deleted');

ok(html.includes('sandNightOstAudio') || html.includes("id = 'sandNightOstAudio'"),
  'single audio element id sandNightOstAudio');
ok(tool.includes("createElement('audio')") && tool.includes('a.loop = true'),
  'streams one looping audio element');
ok(tool.includes('scr-pick') && tool.includes("return 'sand'") && (tool.includes("return 'pick'") || (fs.existsSync(path.join(root, 'game.html')) && !fs.readFileSync(path.join(root, 'index.html'), 'utf8').includes('glx-sandnightost'))),
  'sand-night start condition; Choose a game is its own start condition (since 1.2.227 it is the lobby page, which loads no game audio)');
ok(tool.includes('showScreen') && (tool.includes("name === 'gta'") || tool.includes('inGtaWorld')),
  'theme stops when leaving the pick screen for GlenTheftAuto');
ok(tool.includes("DIM.cur === 'egypt'") || tool.includes("D === 'egypt'"),
  'sand island / Egypt dimension is a night hook');
ok(tool.includes('isNight') && tool.includes('daylight'),
  'night hook uses the game day/night clock');
ok((tool.includes('FADE_OUT') || tool.includes('startFade(0')) && tool.includes('startFade(1'),
  'theme fades in and out rather than cutting');

ok(!html.includes('qa/sand-night/raw.ogg') && !html.includes('ref.mp4')
  && !tool.includes('raw.ogg') && !tool.includes('ref.mp4'),
  'player-supplied rip audio is not referenced');
ok(!/khinsider|Fireboy|Watergirl|Orange Roulette|Rockstar|Soviet Connection/i.test(tool)
  && !/khinsider|Fireboy|Watergirl|Orange Roulette/i.test(html.slice(html.indexOf('GLX-SANDNIGHTOST'), html.indexOf('GLX-SANDNIGHTOST') + 12000)),
  'module does not name ripped game soundtracks');

const notesStart = html.indexOf('window.PATCH_NOTES = [');
ok(notesStart > 0, 'PATCH_NOTES present');
const n0 = html.indexOf('{"v":"v1.2.214"', notesStart);
ok(n0 > 0 && (ver !== '1.2.214' || n0 - notesStart < 500), 'PATCH_NOTES has v1.2.214 (and opens with it when that is the live version)');
const n1 = html.indexOf('},', n0) + 2;
ok(!/haggis|food|sausage|pie\b|bread|meat|stew/i.test(html.slice(n0, n1)), '1.2.214 notes have no food words');
ok(/night/i.test(html.slice(n0, n1)) && /__noSandNightOst/.test(html.slice(n0, n1)) && /__noPickOst/.test(html.slice(n0, n1)),
  'notes mention night music and both off flags');
ok(/Choose a game|choose-a-game|game-select|pick screen/i.test(html.slice(n0, n1)),
  'notes mention the Choose a game screen');

ok(html.includes('<script id="glx-gtaloadost">') && html.includes('music/gta/firth_in_grey.ogg'),
  'GlenTheftAuto loading theme hook is still in the game');
ok(html.includes('<script id="glx-mainost">'), 'main soundtrack hook is still in the game');

console.log('ok ' + k + '/' + k + ' v214-sand-night-ost static');
