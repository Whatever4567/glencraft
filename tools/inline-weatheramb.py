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
# round 2: the old GLX-C241 rain bed fires a pitched sine 'drip' every 0.6-2.8 s while it rains, straight into the master (not the old rain bus), so it is
# still heard when the new weather ambience runs. It is not deleted: it only skips the drip while window.__weatherAmb.oldQuiet is set (the module is
# running); with window.__noWeatherAmb, ?noweatheramb or localStorage.noWeatherAmb='1' the module never sets it and the old drip plays as before.
OLD = "if (rain && (dripT -= dt) <= 0) { dripT = 0.6 + Math.random() * 2.2; drip(cov > 0.3 ? 1 : 0.5); }"
NEW = "if (rain && (dripT -= dt) <= 0) { dripT = 0.6 + Math.random() * 2.2; if (!(window.__weatherAmb && window.__weatherAmb.oldQuiet)) drip(cov > 0.3 ? 1 : 0.5); }"
if NEW not in html:
    assert html.count(OLD) == 1, html.count(OLD)
    html = html.replace(OLD, NEW)
(root / 'game.html').write_text(html, encoding='utf-8'); print('inlined', len(js), 'bytes')
