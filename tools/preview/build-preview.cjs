#!/usr/bin/env node
/* t1467 preview build (does NOT change index.html; writes a separate shipped copy).
 * node tools/preview/build-preview.cjs [in=index.html] [out=dist-preview/index.html]
 * Exclusions, each provably dead (see tools/preview/DEAD-CODE-AUDIT.md):
 *  1. Exact-duplicate <style> blocks: only the LAST copy of each identical block is kept. CSS cascade: an identical
 *     rule later in the document always beats the same rule earlier (same selector, specificity, origin), so the
 *     earlier copies can never win; @font-face/@keyframes duplicates resolve to the last one too. JS only reads
 *     document.styleSheets to collect .ic- selector names into a Set (duplicate-insensitive).
 *  2. Superseded base64 textures listed in dead-tex.json: the original literal in TEX is replaced by "" because the
 *     runtime probe (tools/preview/texprobe) showed it is overwritten unconditionally before anything reads it.
 *     The key stays, so for..in / Object.keys order is unchanged.
 *  3. Function declarations listed in dead-fn.json that are shadowed by a later same-name declaration in the same
 *     scope (JS hoisting binds the name to the LAST one, so the earlier body can never run) become `function f(){}`.
 * Off switch: set PREVIEW_KEEP=all (or PREVIEW_KEEP=css,tex,fn) to emit the file unchanged for A/B checks. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.resolve(__dirname, '../..');
const IN = path.resolve(process.argv[2] || path.join(root, 'index.html'));
const OUT = path.resolve(process.argv[3] || path.join(root, 'dist-preview/index.html'));
const keep = new Set((process.env.PREVIEW_KEEP || '').split(',').filter(Boolean));
let s = fs.readFileSync(IN, 'latin1');
const before = s.length, report = {in: IN, before, steps: {}};
// HTML-tokenizer view of top-level <style>/<script> elements
function blocks(src) { const out = [], re = /<(script|style)\b[^>]*>/gi; let m, pos = 0; const low = src.toLowerCase();
  while ((re.lastIndex = pos), (m = re.exec(src))) { const tag = m[1].toLowerCase(), e = low.indexOf('</' + tag, re.lastIndex); const end = e < 0 ? src.length : src.indexOf('>', e) + 1; out.push({tag, start: m.index, end}); pos = end; } return out; }
if (!keep.has('all') && !keep.has('css')) {
  const bl = blocks(s).filter(b => b.tag === 'style'), last = new Map();
  for (const b of bl) last.set(crypto.createHash('sha1').update(s.slice(b.start, b.end)).digest('hex'), b);
  const drop = bl.filter(b => last.get(crypto.createHash('sha1').update(s.slice(b.start, b.end)).digest('hex')) !== b);
  let cut = 0; for (const b of drop.sort((a, c) => c.start - a.start)) { cut += b.end - b.start; s = s.slice(0, b.start) + s.slice(b.end); }
  report.steps.cssDup = {blocksDropped: drop.length, bytes: cut};
}
if (!keep.has('all') && !keep.has('tex')) {
  const man = path.join(__dirname, 'dead-tex.json');
  const dead = fs.existsSync(man) ? JSON.parse(fs.readFileSync(man, 'utf8')).dead : [];
  let cut = 0, n = 0; const miss = [];
  for (const d of dead) { // d = {site, k}; site 0 = `const TEX = {`, site 1.. = nth `Object.assign(TEX, {`
    const anchor = d.site === 0 ? 'const TEX = {"' : null; let from;
    if (anchor) from = s.indexOf(anchor); else { from = -1; for (let i = 0; i < d.site; i++) from = s.indexOf('Object.assign(TEX, {"', from + 1); }
    if (from < 0) { miss.push(d.site + ':' + d.k); continue; }
    const close = s.indexOf('"}', from); const key = '"' + d.k + '": "data:'; const at = s.indexOf(key, from);
    if (at < 0 || at > close) { miss.push(d.site + ':' + d.k); continue; }
    const v0 = at + d.k.length + 4, v1 = s.indexOf('"', v0 + 1); cut += v1 - v0 - 1; n++;
    s = s.slice(0, v0 + 1) + s.slice(v1);
  }
  report.steps.deadTex = {entries: n, bytes: cut, missing: miss};
}
if (!keep.has('all') && !keep.has('fn')) {
  const man = path.join(__dirname, 'dead-fn.json');
  const dead = fs.existsSync(man) ? JSON.parse(fs.readFileSync(man, 'utf8')).dead : [];
  let cut = 0, n = 0; const miss = [];
  for (const d of dead) { let at = -1, hit = -1;
    while ((at = s.indexOf('function ' + d.name + '(', at + 1)) >= 0) { if (crypto.createHash('sha1').update(s.substr(at, d.len), 'latin1').digest('hex') === d.sha1) { hit = at; break; } }
    // the later (winning) declaration must still follow, or the old body would come back to life
    if (hit < 0 || s.indexOf('function ' + d.name + '(', hit + d.len) < 0) { miss.push(d.name); continue; }
    const stub = 'function ' + d.name + '(){}'; s = s.slice(0, hit) + stub + s.slice(hit + d.len); cut += d.len - stub.length; n++;
  }
  report.steps.deadFn = {entries: n, bytes: cut, missing: miss};
}
fs.mkdirSync(path.dirname(OUT), {recursive: true}); fs.writeFileSync(OUT, s, 'latin1');
report.after = s.length; report.saved = before - s.length; report.pct = +(100 * (before - s.length) / before).toFixed(2);
console.log(JSON.stringify(report, null, 1));
