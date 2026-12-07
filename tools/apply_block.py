import sys
html, block, ver = sys.argv[1], sys.argv[2], sys.argv[3]
h = open(html).read(); b = open(block).read().replace('__VER__', ver)
bid = b[b.find('id="')+4:b.find('"', b.find('id="')+4)]
assert ('<script id="%s"' % bid) not in h, 'already applied'
i = h.rfind('</html>'); assert i > 0
h = h[:i] + b + ('' if b.endswith('\n') else '\n') + h[i:]
open(html, 'w').write(h); print('applied', bid)
