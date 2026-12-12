# Inlines tools/glx-ambbeds.js into game.html as <script id="glx-ambbeds"> (idempotent) and adds three one-line duck guards to older weather
# layers (GLX-C201 snow hush, GLX-C243 desert storm wind, GLX-UKS wind). Nothing old is deleted: each guard multiplies by window.__ambDuckK(kind),
# which is 1 unless GLX-AMBBED is on AND the GLX-WAMB weather ambience is running (window.__weatherAmb.oldQuiet). Off switches: ?noambbeds,
# localStorage.noAmbBeds='1', window.__noAmbBeds (or window.__noAmbDuck for the ducking only).
import pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'game.html').read_text(encoding='utf-8'); js = (root / 'tools/glx-ambbeds.js').read_text(encoding='utf-8')
assert '</script>' not in js
block = '<script id="glx-ambbeds">\n' + js.rstrip('\n') + '\n</script>\n'
i = html.find('<script id="glx-ambbeds">')
if i >= 0:
    j = html.index('</script>\n', i) + len('</script>\n'); html = html[:i] + block + html[j:]
else:
    k = html.rindex('</html>'); html = html[:k] + block + html[k:]
D = "(window.__ambDuckK ? window.__ambDuckK('%s') : 1)"
PATCH = [
  ("h.gain.setTargetAtTime((window.__vac && __vac()) ? 0 : tgt, AC.currentTime, 0.6);",
   "h.gain.setTargetAtTime((window.__vac && __vac()) ? 0 : tgt * " + D % 'hush' + ", AC.currentTime, 0.6);"),
  ("wind.g.gain.value = 0.22 * stormK * (0.7",
   "wind.g.gain.value = 0.22 * stormK * " + D % 'sand' + " * (0.7"),
  ("wind.gain.setTargetAtTime(night ? 0.5 : 0.22 + Math.min(0.4, Math.max(0, (P.y - SEA) / 200)), t, 2);",
   "wind.gain.setTargetAtTime((night ? 0.5 : 0.22 + Math.min(0.4, Math.max(0, (P.y - SEA) / 200))) * " + D % 'uks' + ", t, 2);"),
]
for old, new in PATCH:
    if new in html: continue
    assert html.count(old) == 1, (old, html.count(old))
    html = html.replace(old, new)
(root / 'game.html').write_text(html, encoding='utf-8'); print('inlined', len(js), 'bytes')
