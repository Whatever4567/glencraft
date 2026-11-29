// t1467 node property tests: pure logic pulled straight out of index.html (read-only), checked with fast-check.
// Run: node tests/properties/props-node.mjs   (GLX_ROOT=<dir with index.html> to test a preview build)
import fs from 'node:fs';
import path from 'node:path';
import {fc, acorn, html, version, load, fnSource, check, summary, root} from './lib/extract.mjs';
const RUNS = Number(process.env.RUNS || 300);
const h = html();

// ---- INV-SAVE-RLE: save block data survives encode -> decode exactly (byte and extended u16 blocks)
const {rleEncode, rleDecode} = load(['rleEncode', 'rleDecode']);
check('INV-SAVE-RLE', 'save format (b7 u16 blocks)', 'world blocks round-trip through rleEncode/rleDecode', () => {
  const runs = fc.array(fc.record({v: fc.oneof(fc.integer({min: 0, max: 255}), fc.integer({min: 0, max: 65535})), n: fc.integer({min: 1, max: 700})}), {minLength: 1, maxLength: 40});
  fc.assert(fc.property(runs, rs => {
    const a = new Uint16Array(rs.reduce((s, r) => s + r.n, 0)); let o = 0; for (const r of rs) { a.fill(r.v, o, o + r.n); o += r.n; }
    const b = new Uint16Array(a.length); rleDecode(rleEncode(a), b);
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true;
  }), {numRuns: RUNS});
});
check('INV-SAVE-RLE-OLD', 'save format (byte saves)', 'byte-only worlds keep the exact old (non-u16) encoding', () => {
  fc.assert(fc.property(fc.uint8Array({minLength: 1, maxLength: 3000}), u => { const s = rleEncode(Uint16Array.from(u)); return !s.startsWith('u16:'); }), {numRuns: RUNS});
});
check('INV-SAVE-RLE-GUARD', 'save format', 'corrupt/truncated saves are rejected, never overrun the world buffer', () => {
  fc.assert(fc.property(fc.uint8Array({minLength: 1, maxLength: 64}), fc.integer({min: 1, max: 50}), (bytes, len) => {
    const b64 = Buffer.from(bytes).toString('base64'), t = new Uint16Array(len);
    try { rleDecode(b64, t); } catch (e) { return /Invalid block RLE/.test(e.message); } return true;
  }), {numRuns: RUNS});
});

// ---- INV-INV: inventory counts never go negative and are conserved by addItem/useUp
{
  const prelude = 'const inv = {}; const cnt = id => inv[id] || 0; const LOGGY = {}, prog = {}, T = {PLANKS: 5, COBBLE: 4, FURNACE: 61}, IT = {STICK: 100, WPICK: 101}, TOOL = {}; const toolMat = () => "wood"; const MODE = {hotbar: null, infinite: false, name: "survival"}; ';
  const mk = () => new Function(prelude + fnSource('addItem', 1) + fnSource('useUp') + 'return {inv, addItem, useUp, cnt, MODE};')();
  check('INV-INV-NONNEG', '#23 inventory fixes', 'random add/use sequences never leave a negative count', () => {
    fc.assert(fc.property(fc.array(fc.tuple(fc.boolean(), fc.integer({min: 1, max: 6}), fc.integer({min: 1, max: 70})), {maxLength: 80}), ops => {
      const g = mk(); for (const [add, id, n] of ops) add ? g.addItem(id, n) : g.useUp(id, n); return Object.values(g.inv).every(v => v >= 0 && Number.isInteger(v));
    }), {numRuns: RUNS});
  });
  check('INV-INV-CONSERVE', '#23 inventory fixes', 'when you never use more than you hold, count = added - used', () => {
    fc.assert(fc.property(fc.array(fc.tuple(fc.boolean(), fc.integer({min: 1, max: 4}), fc.integer({min: 1, max: 70})), {maxLength: 80}), ops => {
      const g = mk(), led = {}; for (const [add, id, n] of ops) { if (add) { g.addItem(id, n); led[id] = (led[id] || 0) + n; } else if (g.cnt(id) >= n) { g.useUp(id, n); led[id] -= n; } }
      return Object.keys(led).every(id => g.cnt(+id) === led[id]);
    }), {numRuns: RUNS});
  });
  check('INV-INV-ADDNEG', 'invariant probe', 'addItem with a negative amount can not push a count below zero', () => {
    fc.assert(fc.property(fc.integer({min: 0, max: 5}), fc.integer({min: 1, max: 10}), (have, take) => { const g = mk(); if (have) g.addItem(1, have); g.addItem(1, -take); return g.cnt(1) >= 0; }), {numRuns: 100});
  });
}

// ---- INV-VER: version.json == GAME_VERSION == top patch-notes entry (PR #33, #169)
check('INV-VER', '#33 #169 version metadata', 'version.json = GAME_VERSION = top patch notes entry', () => {
  const v = version(); const g = (h.match(/const GAME_VERSION = '([^']+)';/) || [])[1];
  const top = (h.match(/window\.PATCH_NOTES = \[\n\{"v":"v([^"]+)"/) || [])[1];
  if (!(v === g && g === top)) throw new Error(`version.json=${v} GAME_VERSION=${g} patchTop=${top}`);
  const all = [...h.matchAll(/const GAME_VERSION = '([^']+)'/g)].map(m => m[1]); if (new Set(all).size !== 1) throw new Error('GAME_VERSION defined with different values: ' + all.join(','));
});
check('INV-NOTES-ORDER', 'patch notes rule', 'patch notes are newest first with no duplicate versions', () => {
  const vs = [...h.matchAll(/^\{"v":"v(\d+)\.(\d+)\.(\d+)[^"]*","d"/gm)].map(m => [+m[1], +m[2], +m[3]]);
  if (vs.length < 10) throw new Error('found only ' + vs.length + ' notes');
  const key = a => a[0] * 1e6 + a[1] * 1e3 + a[2]; const dup = [], inv = [];
  const seen = new Set(); vs.forEach((a, i) => { const k = key(a); if (seen.has(k)) dup.push(a.join('.')); seen.add(k); if (i && key(vs[i - 1]) < k) inv.push(vs[i - 1].join('.') + ' before ' + a.join('.')); });
  if (dup.length || inv.length) throw new Error('dups: ' + [...new Set(dup)].slice(0, 12).join(', ') + ' | out of order: ' + inv.slice(0, 12).join(', '));
});
check('INV-NOTES-NOFOOD', 'standing rule', 'top patch-notes entry has no food words', () => {
  const top = (h.match(/window\.PATCH_NOTES = \[\n(\{[^\n]*\})/) || [])[1] || '';
  const m = top.match(/\b(food|hungry|eat|eaten|meal|dinner|lunch|breakfast|haggis|tatties|neeps|bread|cake|pie|apple|cheese|meat|soup|cookie|snack|tasty|delicious|recipe)\b/i);
  if (m) throw new Error('food word: ' + m[0]);
});

// ---- INV-ASSETS: every local asset the page references exists (PR #22, #122 removed unreferenced assets)
check('INV-ASSETS', '#22 #122 asset clean-up', 'every assets/music/sky/bg/world path referenced by index.html exists in the repo', () => {
  const refs = new Set([...h.matchAll(/["'`(]((?:assets|music|sky|bg|world)\/[A-Za-z0-9_\-./%]+\.[a-z0-9]{2,5})["'`)?]/g)].map(m => decodeURIComponent(m[1])));
  const miss = [...refs].filter(p => !fs.existsSync(path.join(root, p)) && !fs.existsSync(path.join('/workspace/glencraft', p)));
  if (miss.length) throw new Error(miss.length + '/' + refs.size + ' missing: ' + miss.slice(0, 15).join(', '));
});

// ---- INV-SCRIPTS: every inline script parses (class of bug behind PR #145/#163: an unclosed tag swallowed the next block)
check('INV-SCRIPTS', '#145 #146 #163 unclosed script tag', 'every inline <script> block parses on its own', () => {
  const bad = []; const re = /<script\b([^>]*)>/gi; let m, pos = 0;
  while ((re.lastIndex = pos), (m = re.exec(h))) {
    const end = h.toLowerCase().indexOf('</script', re.lastIndex); const body = h.slice(re.lastIndex, end); pos = end + 9;
    if (/\bsrc=/.test(m[1]) || /type=["']?(?!text\/javascript|module)/i.test(m[1])) continue;
    try { acorn.parse(body, {ecmaVersion: 'latest'}); } catch (e) { const id = (m[1].match(/id=["']?([^"'\s>]+)/) || [])[1] || '(no id)'; bad.push(id + ' @' + h.slice(0, m.index).split('\n').length + ': ' + e.message + (/<script/i.test(body) ? ' [swallows ' + [...body.matchAll(/<script[^>]*id=["']?([^"'\s>]+)/gi)].map(x => x[1]).join(',') + ']' : '')); }
  }
  if (bad.length) throw new Error(bad.join('\n'));
});

// ---- INV-FLAGS: every off switch named in a comment (window.__noXxx) is actually read by code (rule: every change behind a flag)
check('INV-FLAGS', 'release rule (kill switches)', 'every documented window.__noXxx off switch is read by live code', () => {
  const re = /<script\b([^>]*)>/gi; let m, pos = 0; const inCom = new Set(), inCode = new Set();
  while ((re.lastIndex = pos), (m = re.exec(h))) { const end = h.toLowerCase().indexOf('</script', re.lastIndex); const body = h.slice(re.lastIndex, end); pos = end + 9;
    if (/\bsrc=/.test(m[1])) continue; const coms = [];
    try { for (const t of acorn.tokenizer(body, {ecmaVersion: 'latest', onComment: (b, text) => coms.push(text)})) { if ((t.type.label === 'name' || t.type.label === 'string') && /^__no[A-Z0-9]/i.test(t.value)) inCode.add(t.value); if (t.type.label === 'string' || t.type.label === 'template') for (const x of String(t.value).matchAll(/__no[A-Za-z0-9]+/g)) inCode.add(x[0]); } } catch (_) { continue; }
    for (const c of coms) for (const x of c.matchAll(/window\.(__no[A-Za-z0-9]+)/g)) inCom.add(x[1]); }
  // flags built from strings like '__no' + name are also read: accept if the suffix appears in code as a string
  const dead = [...inCom].filter(f => !inCode.has(f) && !h.includes("'" + f.slice(4) + "'") && !h.includes('"' + f.slice(4) + '"'));
  if (dead.length) throw new Error(dead.length + '/' + inCom.size + ' documented off switches never read: ' + dead.slice(0, 20).join(', '));
});
summary('node');
