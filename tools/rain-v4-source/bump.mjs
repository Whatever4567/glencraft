// Usage: node tools/rain-v4-source/bump.mjs 1.2.174
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ver = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(ver || '')) { console.error('usage: bump.mjs x.y.z'); process.exit(2); }
const notes = [
  'Heavy rain now looks like a real downpour: the sky and clouds go dark and overcast, far hills fade into a cool grey-blue mist, and the rain itself is a dense curtain of fine streaks, with a few heavier drops passing close by.',
  'Puddles gather in the low ground and clearly reflect the bright sky, with ripples and a dark wet rim. Splashes on stone, roofs and water are larger and easier to see.',
  'Ground and castle walls look wetter, with thin streams running down vertical stone. A little mist sits low in the glens. Phones and TVs keep the cheaper path. Off: window.__noRain1480, or localStorage glen_rain1480 = off.'
];
const food = /\b(food|hungry|eat|eaten|meal|dinner|lunch|breakfast|haggis|tatties|neeps|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe)\b/i;
if (notes.some(n => food.test(n))) { console.error('food words in notes'); process.exit(3); }

const vjson = path.join(root, 'version.json');
fs.writeFileSync(vjson, JSON.stringify({v: ver}) + '\n');

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const prev = html.match(/const GAME_VERSION = '([^']+)';/);
if (!prev) { console.error('no GAME_VERSION'); process.exit(4); }
html = html.replace(/const GAME_VERSION = '[^']+';/, "const GAME_VERSION = '" + ver + "';");
const entry = '{"v":"v' + ver + '","d":"2026-11-29","notes":' + JSON.stringify(notes) + '},';
const mark = 'window.PATCH_NOTES = [\n';
if (!html.includes(mark)) { console.error('no PATCH_NOTES'); process.exit(5); }
if (!html.includes('"v":"v' + ver + '"')) html = html.replace(mark, mark + entry + '\n');
// credits heading already says v1.2.174; rewrite to the chosen ver
html; // credits file
fs.writeFileSync(path.join(root, 'index.html'), html);
let cred = fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf8');
cred = cred.replace(/## v1\.2\.\d+ rain realism \(GLX-RAIN1480\)/, '## v' + ver + ' rain realism (GLX-RAIN1480)');
fs.writeFileSync(path.join(root, 'CREDITS.md'), cred);
console.log('bumped', prev[1], '->', ver);
