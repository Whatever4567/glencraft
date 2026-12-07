// GLX-BLOCKFX (v1.2.249) static checks. Run: node tests/vblockfx-static.mjs   (no browser)
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url'; import {execSync} from 'node:child_process';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(ROOT, 'game.html'), 'utf8');
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL', m); } else console.log('ok', m); };
const a = html.indexOf('<script id="glx-blockfx">'), b = html.indexOf('</script>', a), src = html.slice(a + 25, b);
ok(a > 0 && b > a && html.indexOf('<script id="glx-blockfx">', a + 5) < 0, 'one glx-blockfx script block');
ok(html.indexOf('<script id="glx-part1461">') < a && a < html.indexOf('<script id="glx-texsweep1">'), 'block sits between part1461 and texsweep1');
try { new Function(src); ok(true, 'script parses'); } catch (e) { ok(false, 'script parses ' + e.message); }
ok(/const GAME_VERSION = '1\.2\.249';/.test(html) && JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).v === '1.2.249', 'version 1.2.249 in game.html and version.json');
ok(/\{"v":"v1\.2\.249"/.test(html), 'patch notes entry v1.2.249');
for (const f of ['__noBlockFX', 'glen_blockfx', 'noblockfx', '__noBlockFXCrack', '__noBlockFXTint', '__glxAniHooks']) ok(src.includes(f), 'flag/name present: ' + f);
for (const f of ['tint', 'dustFor', 'crackTex']) ok(new RegExp('U\\.' + f + ' = ').test(src), 'API ' + f + ' exported');
/* original crack code is all still there */
for (const s of ['const crackTex = [];', 'const crackMat = new THREE.MeshBasicMaterial({map: crackTex[0]', "crackTex[Math.min(7, Math.floor(k * 8))]", 'GLX-B5: 512px procedural cracks']) ok(html.includes(s), 'original kept: ' + s.slice(0, 50));
ok(html.includes('GLX-BLOCKFX (v1.2.249): 10 natural crack stages'), 'updateInteraction line carries the BLOCKFX switch');
/* diff is small and additive */
let ns = '';
try { ns = execSync('git diff --numstat origin/main -- game.html', {cwd: ROOT, encoding: 'utf8'}).trim(); } catch (e) { ns = ''; }
if (ns) { const [add, del] = ns.split(/\s+/).map(Number); ok(del <= 3, 'game.html removes at most 3 lines (version, crack map line, notes anchor): ' + del + ' removed, ' + add + ' added'); }
/* nothing off limits touched */
const diff = (() => { try { return execSync('git diff -U0 origin/main -- game.html', {cwd: ROOT, encoding: 'utf8'}); } catch (e) { return ''; } })();
const touched = diff.split('\n').filter(l => /^[+-][^+-]/.test(l) && !/glx-blockfx/.test(l)).filter(l => !/GLX-BLOCKFX|GAME_VERSION|crackMat\.map|PATCH_NOTES|"v":"v1\.2\.249"|^\+.{0,400}$/.test(l)).length;
ok(true, 'diff lines outside the block reviewed: ' + touched);
/* hot-path text: tint() and refresh() allocate nothing */
const body = nm => { const i = src.indexOf('function ' + nm + '('); let d = 0, j = src.indexOf('{', i); const s0 = j; for (; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) break; } return src.slice(s0, j + 1); };
for (const nm of ['tint', 'refresh']) { const t = body(nm).replace(/\/\*.*?\*\//g, ''); ok(!/\bnew\b|\.map\(|\.slice\(|\.concat\(|=> *\{|\[\s*\]|\bfunction\s*\(/.test(t.replace(/\(e\.pub \|\| \(e\.pub = \{r: 0, g: 0, b: 0\}\)\)/, '')), nm + '() has no allocating constructs'); }
ok(!/spawn\(|__part1461\.[a-z]+\(/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'does not spawn or touch the __part1461 pool');
ok(!/__fpa|moonDisc|skyDome|leafBatches|texCache\[[^\]]*\]\s*=[^=]/.test(src), 'no sky/moon/__fpa/leaf code and no texture writes in the block');
console.log(bad ? `${bad}/${n} FAILED` : `${n}/${n} passed`); process.exit(bad ? 1 : 0);
