import sys
html, block, ver = sys.argv[1], sys.argv[2], sys.argv[3]
h = open(html).read(); b = open(block).read().replace('__VER__', ver)
bid = b[b.find('id="')+4:b.find('"', b.find('id="')+4)]
i = h.find('<script id="%s"' % bid); assert i > 0; j = h.find('</script>', i) + len('</script>\n')
h = h[:i] + b + h[j:]; open(html, 'w').write(h); print('replaced', bid)
