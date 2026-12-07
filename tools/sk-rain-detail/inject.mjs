// Usage: node tools/sk-rain-detail/inject.mjs  (puts skrain.js into game.html right after Dezign's glx-rain1500 script, or replaces it)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(path.join(root, 'tools/sk-rain-detail/skrain.js'), 'utf8').replace(/\s+$/, '');
if (src.includes('</script')) { console.error('source contains </script'); process.exit(6); }
const htmlPath = path.join(root, process.env.TARGET || 'game.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const mark = '<script id="glx-skrain">', block = mark + '\n' + src + '\n</script>';
const a = html.indexOf(mark);
if (a >= 0) {
  const b = html.indexOf('</script>', a);
  html = html.slice(0, a) + block + html.slice(b + '</script>'.length);
} else {
  const r = html.indexOf('<script id="glx-rain1500">');
  if (r < 0) { console.error('no glx-rain1500 script to follow'); process.exit(3); }
  const e = html.indexOf('</script>', r) + '</script>'.length;
  html = html.slice(0, e) + '\n' + block + html.slice(e);
}
fs.writeFileSync(htmlPath, html);
console.log('injected GLX-SKRAIN at', html.indexOf(mark), 'len', src.length);
