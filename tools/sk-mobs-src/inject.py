# Inject/refresh GLX-SKMOBS in game.html from tools/sk-mobs-src/skmobs.js (idempotent). Also parks the PR #239 code (kept, opt-in only).
import re
p = 'game.html'; s = open(p).read(); src = open('tools/sk-mobs-src/skmobs.js').read()
blk = '<script id="glx-skMobs">\n' + src.rstrip() + '\n</script>\n'
if '<script id="glx-skMobs">' in s:
    a = s.index('<script id="glx-skMobs">'); b = s.index('</script>\n', a) + len('</script>\n'); s = s[:a] + blk + s[b:]
else:
    i = s.rindex('</html>'); s = s[:i] + blk + s[i:]
old = "  function apply(a, c, m) {\n    const f = c && c.f; if (!KINDS[f]) return;"
new = "  function apply(a, c, m) {\n    if (!WIN.__sc1548v1) return;   // v1.2.262: parked. GLX-SKMOBS (below) does the mob sculpt now; this older attempt runs only with window.__sc1548v1 = 1\n    const f = c && c.f; if (!KINDS[f]) return;"
if old in s: s = s.replace(old, new, 1)
assert 'if (!WIN.__sc1548v1) return;' in s
open(p, 'w').write(s); print('ok', len(s))
