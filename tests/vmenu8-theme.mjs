// GLX-MENUTHEME8: upgraded main menu theme (launch song of GLX-MAINOST). Static checks only.
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'game.html'), 'utf8');
let k = 0; const ok = (c, l) => { assert.ok(c, l); console.log('ok ' + (++k) + ' ' + l); };
const mi = html.indexOf('<script id="glx-mainost">'), mod = html.slice(mi, html.indexOf('</script>', mi));
ok(fs.existsSync(path.join(root, 'music/menu_theme8c.ogg')) && fs.statSync(path.join(root, 'music/menu_theme8c.ogg')).size < 8e6, 'music/menu_theme8c.ogg is present and phone-light (< 8 MB)');
ok(fs.readFileSync(path.join(root, 'music/menu_theme8c.ogg')).subarray(0, 4).toString() === 'OggS', 'menu_theme8c is an Ogg file');
ok(mod.includes("M8_SRC = 'music/menu_theme8c.ogg'") && mod.includes('__noMenuTheme8') && /nomenutheme8/.test(mod) && mod.includes('glen_nomenutheme8'), 'flag: window.__noMenuTheme8, ?nomenutheme8, localStorage glen_nomenutheme8');
ok(mod.includes('P.a.src = item.src || (BASE + item.file)'), 'launch item carries its own src; other songs still stream from BASE');
ok(/M8 && U\.launch === 1 && U\.plays === 0 && item\.id === launchFirst/.test(mod), 'only the first (launch) play uses the new theme');
ok(/M\.item\.m8\) \{ const lp = zoneCur === 'menu'/.test(mod), 'loops only while on the title screen');
ok(fs.existsSync(path.join(root, 'music/menu_theme.ogg')) && fs.existsSync(path.join(root, 'music/main-warm/01_glencraft_theme.ogg')) && html.includes("SRC_OGG = 'music/menu_theme.ogg'"), 'old menu theme, song 1 and GLX-MENU1377 are kept');
ok(!/new AudioContext|decodeAudioData/.test(mod.replace(/\/\*[\s\S]*?\*\//g, '')), 'still a single streamed <audio>, nothing decoded');
ok(/Salamander Grand Piano/.test(fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf8')) && /VSCO 2 Community Edition/.test(fs.readFileSync(path.join(root, 'CREDITS.md'), 'utf8')), 'CREDITS.md credits the sample libraries');
console.log('PASS', k);
