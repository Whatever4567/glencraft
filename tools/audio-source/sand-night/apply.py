#!/usr/bin/env python3
"""Apply GLX-SANDNIGHTOST to a Glencraft checkout. Idempotent enough to re-run
after bumping VER. Usage: apply.py [repo] [ogg]"""
import json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', '..'))
OGG = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else '/tmp/afterheat/out/afterheat.ogg')
VER = '1.2.214'
PREV = '1.2.213'

html_p = os.path.join(REPO, 'index.html')
mod_p = os.path.join(REPO, 'tools', 'glx-sandnightost.js')
h = open(html_p, encoding='utf-8').read()
mod = open(mod_p, encoding='utf-8').read()
assert 'GLX-SANDNIGHTOST' in mod
assert os.path.isfile(OGG) and os.path.getsize(OGG) > 80_000, OGG
with open(OGG, 'rb') as f:
    assert f.read(4) == b'OggS', 'not an ogg'

dst_dir = os.path.join(REPO, 'music', 'sand')
os.makedirs(dst_dir, exist_ok=True)
dst = os.path.join(dst_dir, 'afterheat.ogg')
shutil.copy2(OGG, dst)
print('copied', dst, os.path.getsize(dst))

def sub1(old, new, label=None):
    global h
    n = h.count(old)
    assert n == 1, (label or old[:80], n)
    h = h.replace(old, new, 1)

# 1. inline module after GLX-GTALOADOST (keep that script)
if '<script id="glx-sandnightost">' not in h:
    sub1(
        '</script>\n\n<script id="glx-ani-hurt">',
        '</script>\n\n<script id="glx-sandnightost">\n' + mod.strip() + '\n</script>\n\n<script id="glx-ani-hurt">',
        'insert after gtaloadost',
    )
else:
    # replace existing inline body
    m = re.search(r'<script id="glx-sandnightost">.*?</script>', h, re.S)
    assert m, 'broken existing script'
    h = h[:m.start()] + '<script id="glx-sandnightost">\n' + mod.strip() + '\n</script>' + h[m.end():]
    print('replaced existing glx-sandnightost')

# 2. C258 yields at night; old desert2 path and module stay
c258 = 'if (ufo()) U.want = 0; if (U.want) { load(); dec(); }'
c258n = 'if (ufo()) U.want = 0; if (window.__sandNightOst && __sandNightOst.holdsDesert) U.want = 0; if (U.want) { load(); dec(); }'
if c258 in h:
    sub1(c258, c258n, 'c258 hush')
else:
    assert 'if (window.__sandNightOst && __sandNightOst.holdsDesert) U.want = 0' in h, 'C258 hush missing'

# 3. version
if f"const GAME_VERSION = '{PREV}';" in h:
    sub1(f"const GAME_VERSION = '{PREV}';", f"const GAME_VERSION = '{VER}';", 'game version')
else:
    assert f"const GAME_VERSION = '{VER}';" in h, 'GAME_VERSION not bumped'

# 4. notes — prepend if missing
notes = (
    "An original night piece, Afterheat, now plays on the sand island at night, "
    "and on the Choose a game screen before you pick Glencraft or GlenTheftAuto. "
    "Daytime sand keeps its existing music. Afterheat fades out when you choose a game, "
    "so the Glencraft title music and the GlenTheftAuto loading theme can take over. "
    "Off: window.__noSandNightOst = 1 (night) or window.__noPickOst = 1 (Choose a game)."
)
entry = '{"v":"v%s","d":"2026-11-30","notes":%s},\n' % (VER, json.dumps(notes))
if '{"v":"v%s"' % VER not in h[h.index('window.PATCH_NOTES = ['):h.index('window.PATCH_NOTES = [') + 800]:
    sub1("window.PATCH_NOTES = [\n", "window.PATCH_NOTES = [\n" + entry, 'patch notes')
else:
    print('notes already present')

open(html_p, 'w', encoding='utf-8').write(h)
open(os.path.join(REPO, 'version.json'), 'w').write('{\n  "v": "%s"\n}\n' % VER)
print('applied', VER)
