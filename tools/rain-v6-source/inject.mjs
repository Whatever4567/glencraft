// Usage: node tools/rain-v6-source/inject.mjs   (injects rain1500.js into game.html before </body>, or replaces it)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(path.join(root, 'tools/rain-v6-source/rain1500.js'), 'utf8').replace(/\s+$/, '');
const htmlPath = path.join(root, process.env.TARGET || 'game.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const startMark = '<script id="glx-rain1500">';
const block = startMark + '\n' + src + '\n</script>';
const a = html.indexOf(startMark);
if (a >= 0) {
  const b = html.indexOf('</script>', a);
  if (b < 0) { console.error('unclosed rain1500 script'); process.exit(2); }
  html = html.slice(0, a) + block + html.slice(b + '</script>'.length);
} else {
  let body = html.lastIndexOf('</body>');
  if (body < 0) body = html.lastIndexOf('</html>');
  if (body < 0) { console.error('no </body> or </html>'); process.exit(3); }
  html = html.slice(0, body) + block + '\n' + html.slice(body);
}
if (html.indexOf('GLX-RAIN1500') < 0 || Math.max(html.lastIndexOf('</body>'), html.lastIndexOf('</html>')) < html.indexOf(startMark)) { console.error('inject failed'); process.exit(4); }
if (html.indexOf('<script id="glx-rain1490">') > html.indexOf(startMark)) { console.error('rain1500 must come after rain1490'); process.exit(5); }
fs.writeFileSync(htmlPath, html);
console.log('injected RAIN1500 at', html.indexOf(startMark), 'len', src.length);
