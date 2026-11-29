// List top-level <script>/<style> blocks in index.html with offsets, ids, sizes, and an HTML-tokenizer-faithful view of script ends.
import {readFileSync, writeFileSync} from 'node:fs';
const src = readFileSync(process.argv[2] || '/workspace/glencraft/index.html', 'latin1');
const out = [];
// HTML tokenizer: a <script> ends at the first "</script" (case-insensitive) after it (ignoring escaped-comment states, rare).
const re = /<(script|style)\b([^>]*)>/gi;
let m, pos = 0;
while ((re.lastIndex = pos), (m = re.exec(src))) {
  const tag = m[1].toLowerCase(), attrs = m[2], start = m.index, bodyStart = re.lastIndex;
  const endIdx = src.toLowerCase().indexOf('</' + tag, bodyStart);
  const end = endIdx < 0 ? src.length : src.indexOf('>', endIdx) + 1;
  const body = src.slice(bodyStart, endIdx < 0 ? src.length : endIdx);
  const id = (attrs.match(/id\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '';
  const type = (attrs.match(/type\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '';
  const srcAttr = (attrs.match(/src\s*=\s*["']?([^"'\s>]+)/i) || [])[1] || '';
  // nested <script openings inside body => swallowed blocks
  const nested = [...body.matchAll(/<script\b[^>]*id\s*=\s*["']?([^"'\s>]+)/gi)].map(x => x[1]);
  const line = src.slice(0, start).split('\n').length;
  out.push({i: out.length, tag, id, type, src: srcAttr, start, line, bytes: end - start, nested, head: body.slice(0, 90).replace(/\s+/g, ' ')});
  pos = end;
}
writeFileSync(process.argv[3] || '/workspace/qa/t1467/audit/blocks.json', JSON.stringify(out, null, 1));
const tot = src.length; let sc = 0; for (const b of out) if (b.tag === 'script') sc += b.bytes;
console.log('total', tot, 'blocks', out.length, 'scripts', out.filter(b => b.tag === 'script').length, 'scriptBytes', sc);
for (const b of out.filter(b => b.nested.length)) console.log('SWALLOW', b.i, b.id, b.bytes, b.nested.join(','));
