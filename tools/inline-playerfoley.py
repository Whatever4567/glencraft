# Inlines tools/glx-playerfoley.js into game.html as <script id="glx-playerfoley"> (idempotent: replaces the block if it is already there).
# Rebuild the module first if the sound bank or the source changed:
#   python3 tools/playerfoley-source/build_bank.py   (needs the CC0 source files listed in tools/playerfoley-source/SOURCES.md)
#   python3 tools/playerfoley-source/make.py <version> tools/glx-playerfoley.js
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'game.html').read_text(encoding='utf-8'); js = (root / 'tools/glx-playerfoley.js').read_text(encoding='utf-8')
assert '</script>' not in js
block = '<script id="glx-playerfoley">\n' + js.rstrip('\n') + '\n</script>\n'
i = html.find('<script id="glx-playerfoley">')
if i >= 0:
    j = html.index('</script>\n', i) + len('</script>\n'); html = html[:i] + block + html[j:]
else:
    k = html.rindex('</html>'); html = html[:k] + block + html[k:]
(root / 'game.html').write_text(html, encoding='utf-8'); print('inlined', len(js), 'bytes')
