// Usage: node tools/rain-v6-source/bump.mjs 1.2.238   (version.json, game.html GAME_VERSION + PATCH_NOTES, CREDITS.md heading)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ver = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(ver || '')) { console.error('usage: bump.mjs x.y.z'); process.exit(2); }
const notes = 'Weather looks far more real. Gusts swing the rain angle, and grey rain curtains sweep across the hills on the wind. ' +
  'Rain rings ripple across puddles and faint splash rings dot open wet ground. Heavy storms bring a moving deck of dark, layered cloud undersides. ' +
  'Lightning now flickers in several strokes, lights up the clouds around the bolt and flashes the ground and trees; storms also have distant sheet lightning. ' +
  'Soft mist banks settle in the valleys and drift with the wind. Drops fall from leaf and roof edges while it rains and for a while after. ' +
  'After the rain the ground dries slowly over a few minutes, and sometimes a rainbow appears opposite the sun when it comes back out. ' +
  'Phones and TVs use fewer, cheaper effects. Off: window.__noRain1500, or localStorage glen_rain1500 = off.';
const food = /\b(food|hungry|eat|eaten|meal|dinner|lunch|breakfast|haggis|tatties|neeps|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe|sweet|sugar|honey|cream|butter|juice|drink)\b/i;
if (food.test(notes)) { console.error('food words in notes'); process.exit(3); }
fs.writeFileSync(path.join(root, 'version.json'), JSON.stringify({v: ver}, null, 2) + '\n');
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
const head = '## v' + ver + ' weather realism v6 (GLX-RAIN1500)';
cred = cred.replace(/## v[\d.+]+ weather realism v6 \(GLX-RAIN1500\)/, head);
if (!cred.includes(head)) cred += '\n' + head + '\n\nAll textures (cloud noise, rain streaks) and shapes are generated in code; no third-party files. Technique references (ideas only, no code or assets copied) are listed in tools/rain-v6-source/SOURCES.md.\n';
fs.writeFileSync(cp, cred);
console.log('bumped', prev[1], '->', ver);
