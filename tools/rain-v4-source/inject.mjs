import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(path.join(root, 'tools/rain-v4-source/rain1480.js'), 'utf8');
const htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const mark = '/* ===================== GLX-C167';
const b = html.indexOf(mark);
if (b < 0) { console.error('no GLX-C167 marker'); process.exit(2); }
const a = html.indexOf('/* ===================== GLX-RAIN1480');
let next;
if (a >= 0 && a < b) next = html.slice(0, a) + src.replace(/\s+$/, '') + '\n' + html.slice(b);
else next = html.slice(0, b) + src.replace(/\s+$/, '') + '\n' + html.slice(b);
if (next.indexOf('GLX-RAIN1480') < 0 || next.indexOf(mark) < 0) { console.error('inject failed'); process.exit(3); }
fs.writeFileSync(htmlPath, next);
const na = next.indexOf('/* ===================== GLX-RAIN1480');
const nb = next.indexOf(mark);
const r1 = next.indexOf('/* ===================== GLX-RAIN1471');
console.log('injected RAIN1480 at', na, 'len', nb - na, 'after 1471', na > r1, 'before C167', nb > na);
