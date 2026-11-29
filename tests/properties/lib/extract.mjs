// Pull named top-level-ish functions out of index.html so they can be property-tested in node.
// Read-only: never edits the game. Uses acorn (from /workspace/qa/t1467/node_modules or local node_modules).
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
export const root = process.env.GLX_ROOT || path.resolve(here, '../../..');
const req = createRequire(import.meta.url);
function need(m) { for (const p of [m, '/workspace/qa/t1467/node_modules/' + m]) { try { return req(p); } catch (_) {} } throw new Error('npm i ' + m); }
export const fc = need('fast-check');
export const acorn = need("acorn");
let _html = null;
export function html() { return _html || (_html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')); }
export function version() { return JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8')).v; }
/** Return the source text of `function name(...) {...}` (nth match). */
export function fnSource(name, nth = 0) {
  const h = html(); let at = -1, from = 0;
  for (let i = 0; i <= nth; i++) { at = h.indexOf('function ' + name + '(', from); if (at < 0) throw new Error('no function ' + name); from = at + 1; }
  // walk forward with acorn's tokenizer to find the matching close brace
  let depth = 0, started = false;
  for (const t of acorn.tokenizer(h.slice(at, at + 400000), {ecmaVersion: 'latest'})) {
    if (t.type.label === '{' || t.type.label === '${') { depth++; started = true; }
    else if (t.type.label === '}') { depth--; if (started && depth === 0) return h.slice(at, at + t.end); }
  }
  throw new Error('unbalanced ' + name);
}
/** Evaluate function sources in a fresh scope and return them by name. */
export function load(names, prelude = '') {
  const src = prelude + '\n' + names.map(n => fnSource(n)).join('\n') + '\nreturn {' + names.join(',') + '};';
  return new Function('btoa', 'atob', src)((s) => Buffer.from(s, 'latin1').toString('base64'), (b) => Buffer.from(b, 'base64').toString('latin1'));
}
let pass = 0, fail = 0; export const results = [];
export function check(id, pr, name, fn) {
  const t0 = Date.now();
  try { fn(); pass++; results.push({id, pr, name, ok: true, ms: Date.now() - t0}); console.log('ok', id, name); }
  catch (e) { fail++; const msg = String(e && e.message || e).slice(0, 900); results.push({id, pr, name, ok: false, ms: Date.now() - t0, err: msg}); console.log('FAIL', id, name, '\n  ', msg.replace(/\n/g, '\n   ')); }
}
export function summary(tag) { console.log(`${tag}: PASS ${pass} FAIL ${fail}`); return {pass, fail, results}; }
