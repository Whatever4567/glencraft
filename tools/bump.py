# bump.py GAME_HTML VERSION_JSON VER NOTE BLOCKID : set GAME_VERSION, version.json, block header version, add a patch note at the top
import sys, re, json, datetime
g, vj, ver, note, bid = sys.argv[1:6]
h = open(g).read()
h, n = re.subn(r"const GAME_VERSION = '[^']+';", "const GAME_VERSION = '%s';" % ver, h, count=1); assert n == 1
i = h.find('<script id="%s"' % bid); assert i > 0
j = h.find('(v', i); k = h.find(',', j); h = h[:j] + '(v' + ver + h[k:]
anchor = 'window.PATCH_NOTES = [\n'; a = h.find(anchor); assert a > 0
entry = json.dumps({"v": "v" + ver, "d": datetime.date.today().isoformat(), "notes": note}, ensure_ascii=False) + ',\n'
h = h[:a + len(anchor)] + entry + h[a + len(anchor):]
open(g, 'w').write(h); open(vj, 'w').write('{"v":"%s"}\n' % ver); print('bumped', ver)
