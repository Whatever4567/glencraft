// Usage: node tools/rain-v6-source/bump-1501-arch.mjs 1.2.262   (arch-only fix: version.json, game.html GAME_VERSION + PATCH_NOTES, CREDITS.md)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ver = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(ver || '')) { console.error('usage: bump-1501.mjs x.y.z'); process.exit(2); }
const notes = 'Storm fix: the dark see-through arch that hung over hills, trees and towers in storms is gone. The storm sky now only draws behind the land. ' +
  '' +
  'Off: window.__noRainFix1501, or localStorage glen_rainfix1501 = off.';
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
const head = '## v' + ver + ' storm arch fix (GLX-RAIN1501 dome)';
if (!cred.includes(head)) cred += '\n' + head + '\n\nStorm sky arch fix is code only; no third-party files.\n';
fs.writeFileSync(cp, cred);
console.log('bumped', prev[1], '->', ver);
