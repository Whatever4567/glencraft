import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const src = fs.readFileSync(path.join(root, 'tools/rain-v5-source/rain1490.js'), 'utf8').replace(/\s+$/, '');
const htmlPath = path.join(root, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
const startMark = '<script id="glx-rain1490">';
const endMark = '</script>\n</body>';
const block = startMark + '\n' + src + '\n</script>';
const a = html.indexOf(startMark);
if (a >= 0) {
  const b = html.indexOf('</script>', a);
  if (b < 0) { console.error('unclosed rain1490 script'); process.exit(2); }
  const after = html.indexOf('>', b) ; // end of </script>
  html = html.slice(0, a) + block + html.slice(b + '</script>'.length);
} else {
  const body = html.lastIndexOf('</body>');
  if (body < 0) { console.error('no </body>'); process.exit(3); }
  html = html.slice(0, body) + block + '\n' + html.slice(body);
}
if (html.indexOf('GLX-RAIN1490') < 0 || html.indexOf(startMark) < 0 || html.lastIndexOf('</body>') < html.indexOf(startMark)) {
  console.error('inject failed');
  process.exit(4);
}
fs.writeFileSync(htmlPath, html);
const na = html.indexOf(startMark);
console.log('injected RAIN1490 at', na, 'len', src.length, 'before </body>', html.lastIndexOf('</body>') > na);
