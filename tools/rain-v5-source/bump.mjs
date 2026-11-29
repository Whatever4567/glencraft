// Usage: node tools/rain-v5-source/bump.mjs 1.2.182
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ver = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(ver || '')) { console.error('usage: bump.mjs x.y.z'); process.exit(2); }
const notes = [
  'Heavy rain now turns the sky a dark grey overcast, with the sun fading and far hills disappearing into a cool grey-blue haze. The look eases in over about a quarter of a minute as the weather sets in, and eases back out when it clears.',
  'Wide puddles gather in grassy dips and clearly reflect the bright sky, with ripple rings and a dark wet rim that you can see on a phone screen.',
  'Phones and TVs keep the cheaper path. Off: window.__noRain1490, or localStorage glen_rain1490 = off.'
];
const food = /\b(food|hungry|eat|eaten|meal|dinner|lunch|breakfast|haggis|tatties|neeps|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe)\b/i;
if (notes.some(n => food.test(n))) { console.error('food words in notes'); process.exit(3); }

fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({v: ver}) + '\n');

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const prev = html.match(/const GAME_VERSION = '([^']+)';/);
if (!prev) { console.error('no GAME_VERSION'); process.exit(4); }
html = html.replace(/const GAME_VERSION = '[^']+';/, "const GAME_VERSION = '" + ver + "';");
const entry = '{"v":"v' + ver + '","d":"2026-11-29","notes":' + JSON.stringify(notes) + '},';
const mark = 'window.PATCH_NOTES = [\n';
if (!html.includes(mark)) { console.error('no PATCH_NOTES'); process.exit(5); }
if (!html.includes('"v":"v' + ver + '"')) html = html.replace(mark, mark + entry + '\n');
fs.writeFileSync(path.join(root, 'index.html'), html);

let cred = fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf8');
cred = cred.replace(/## v1\.2\.\d+\+ rain storm sky and puddles \(GLX-RAIN1490\)/, '## v' + ver + ' rain storm sky and puddles (GLX-RAIN1490)');
fs.writeFileSync(path.join(root, 'CREDITS.md'), cred);

const qr = path.join(root, 'tests/v1398-qr.mjs');
if (fs.existsSync(qr)) {
  let q = fs.readFileSync(qr, 'utf8');
  const needle = "html.includes(\"const GAME_VERSION = '1.2.180';\")";
  const add = needle + ' || html.includes("const GAME_VERSION = \'' + ver + '\';\") || html.includes("const GAME_VERSION = \'1.2.181\';\")';
  if (q.includes("const GAME_VERSION = '" + ver + "'")) {
    // already listed
  } else if (q.includes(needle)) {
    q = q.replace(needle, add);
    fs.writeFileSync(qr, q);
  } else {
    console.warn('v1398 GAME_VERSION list does not contain the 1.2.180 anchor; add', ver, 'by hand');
  }
}
console.log('bumped', prev[1], '->', ver);
