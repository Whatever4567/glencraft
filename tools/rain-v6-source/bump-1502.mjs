// Usage: node tools/rain-v6-source/bump-1502.mjs 1.2.310   (close-streak softening: version.json, game.html GAME_VERSION + PATCH_NOTES, CREDITS.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ver = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(ver || '')) { console.error('usage: bump-1502.mjs x.y.z'); process.exit(2); }
const notes = 'Rain: the closest raindrops no longer flash past as short bright white ticks. Near drops now fade in gently, stay hair-thin and are soft cool storm-grey streaks, ' +
  'and drops seen end-on when you look down fade away, while the rain further out stays dense and the misty grey distance is unchanged. ' +
  'Off: window.__noRainCloseSoft1502, or localStorage glen_rainclosesoft1502 = off. ' +
  'Storm sky: the dark-blue blob that hung near the top of the screen in storms was the Storm Bogle cloud creature drawn in flat navy; it now takes the grey of the storm sky around it. Off: window.__noRainSkyBlobFix1502, or localStorage glen_rainskyblob1502 = off.';
fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({v: ver}) + '\n');
const gp = path.join(root, 'game.html');
let html = fs.readFileSync(gp, 'utf8');
const prev = html.match(/const GAME_VERSION = '([^']+)';/);
if (!prev) { console.error('no GAME_VERSION'); process.exit(4); }
html = html.replace(/const GAME_VERSION = '[^']+';/, "const GAME_VERSION = '" + ver + "';");
const mark = 'window.PATCH_NOTES = [\n';
if (!html.includes(mark)) { console.error('no PATCH_NOTES'); process.exit(5); }
const d = new Date().toISOString().slice(0, 10);
const entry = '{"v": "v' + ver + '", "d": "' + d + '", "notes": ' + JSON.stringify(notes) + '},';
if (!html.includes('"v": "v' + ver + '"')) html = html.replace(mark, mark + entry + '\n');
fs.writeFileSync(gp, html);
const cp = path.join(root, 'CREDITS.md');
let cred = fs.readFileSync(cp, 'utf8');
const head = '## v' + ver + ' soft close rain streaks (GLX-RAIN1502)';
if (!cred.includes(head)) cred += '\n' + head + '\n\nClose-streak softening is code only; no third-party files.\n';
fs.writeFileSync(cp, cred);
console.log('bumped', prev[1], '->', ver);
