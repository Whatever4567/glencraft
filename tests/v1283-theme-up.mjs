// GLX-THEMEUP: song 1 plays a mix-upgraded master of the same recording. Static checks only.
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
const mi = html.indexOf('<script id="glx-mainost">'), mod = html.slice(mi, html.indexOf('</script>', mi));
const up = path.join(root, 'music/main-warm/01_glencraft_theme_up.ogg');
ok(fs.existsSync(up) && fs.statSync(up).size < 14e6, 'upgraded song 1 is present (< 14 MB)');
ok(fs.readFileSync(up).subarray(0, 4).toString() === 'OggS', 'upgraded song 1 is an Ogg file');
ok(fs.existsSync(path.join(root, 'music/main-warm/01_glencraft_theme.ogg')), 'original song 1 is kept');
ok(mod.includes("TU_FILE = '01_glencraft_theme_up.ogg'") && mod.includes('__noThemeUp') && /nothemeup/.test(mod) && mod.includes('glen_nothemeup'), 'flag: window.__noThemeUp, ?nothemeup, localStorage glen_nothemeup');
ok(mod.includes("P.a.src = BASE + ((TU && item.file === '01_glencraft_theme.ogg') ? TU_FILE : item.file)"), 'only song 1 swaps; other songs unchanged');
ok(mod.includes('"file":"01_glencraft_theme.ogg"'), 'song list still names the original file (shuffle and durations unchanged)');
ok(html.includes("const GAME_VERSION = '1.2.283'") && /"v": "v1\.2\.283"/.test(html), 'version 1.2.283 with patch note');
console.log('PASS', k);
