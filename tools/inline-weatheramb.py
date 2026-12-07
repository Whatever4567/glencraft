# Inlines tools/glx-weatheramb.js into game.html as <script id="glx-weatheramb"> (idempotent: replaces the block if it is already there).
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'game.html').read_text(encoding='utf-8'); js = (root / 'tools/glx-weatheramb.js').read_text(encoding='utf-8')
assert '</script>' not in js
block = '<script id="glx-weatheramb">\n' + js.rstrip('\n') + '\n</script>\n'
i = html.find('<script id="glx-weatheramb">')
if i >= 0:
    j = html.index('</script>\n', i) + len('</script>\n'); html = html[:i] + block + html[j:]
else:
    k = html.rindex('</html>'); html = html[:k] + block + html[k:]
(root / 'game.html').write_text(html, encoding='utf-8'); print('inlined', len(js), 'bytes')
