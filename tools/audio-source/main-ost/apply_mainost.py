#!/usr/bin/env python3
"""Apply GLX-MAINOST (v1.2.161) to a Glencraft checkout. Idempotent. Usage: apply_mainost.py <repo> <songs_dir>
Copies the rendered Opus files to music/main/, patches index.html (flagged, nothing deleted), bumps the version."""
import sys, os, re, json, shutil, glob
repo, songs = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
from songs import SONGS
VER = '1.2.161'
html_p = os.path.join(repo, 'index.html')
h = open(html_p, encoding='utf-8').read()
if 'glx-mainost' in h:
    print('already applied'); sys.exit(0)

# 1. files
dst = os.path.join(repo, 'music', 'main'); os.makedirs(dst, exist_ok=True)
main, caves = [], {}
for f in sorted(glob.glob(os.path.join(songs, '*.ogg'))):
    b = os.path.basename(f); m = re.match(r'(\d+)_(.+)\.ogg$', b); n, sid = int(m.group(1)), m.group(2)
    q = json.load(open(f[:-4] + '.qa.json'))
    if sid.startswith('cave_'):
        shutil.copy(f, os.path.join(dst, sid + '.ogg')); caves[sid] = q
    else:
        shutil.copy(f, os.path.join(dst, b)); main.append((n, sid, b, q))
main.sort()
assert len(main) == 11, len(main)
main_list = json.dumps([{'id': sid, 'file': b, 'title': SONGS[sid]['title'], 'dur': round(q['dur'])} for n, sid, b, q in main], separators=(',', ':'))
cave_map = {'cave1': 'cave_deep.ogg', 'blue': 'cave_blue.ogg', 'purple': 'cave_purple.ogg', 'agartha': 'cave_agartha.ogg', 'hell': 'cave_hell.ogg'}
for v in cave_map.values(): assert os.path.exists(os.path.join(dst, v)), v
mod = open(os.path.join(here, 'glx-mainost.js'), encoding='utf-8').read()
mod = re.sub(r'/\*MAIN_LIST\*/.*?/\*END\*/', lambda m: '/*MAIN_LIST*/' + main_list + '/*END*/', mod, flags=re.S)
mod = re.sub(r'/\*CAVE_LIST\*/.*?/\*END\*/', lambda m: '/*CAVE_LIST*/' + json.dumps(cave_map) + '/*END*/', mod, flags=re.S)

def sub1(old, new):
    global h
    assert h.count(old) == 1, (old, h.count(old))
    h = h.replace(old, new)

# 2. director: new mode 'main' (old modes stay)
sub1("const OST_MODES = ['calm', 'classic', 'hardcore', 'album'];", "const OST_MODES = ['calm', 'classic', 'hardcore', 'album', 'main'];  // GLX-MAINOST: 'main'")
sub1("      if (v === 'classic' || v === 'hardcore' || v === 'album') return v;",
     "      if (v === 'main' && !window.__mainOstOff) return 'main';  // GLX-MAINOST\n      if (v === 'classic' || v === 'hardcore' || v === 'album') return v;")
sub1("      if (mode === 'classic' || mode === 'hardcore') {\n        try { if (typeof music",
     "      if (mode === 'classic' || mode === 'hardcore' || mode === 'main') {\n        try { if (typeof music")
# 3. settings button
sub1('<div class="seg" id="ostSeg"><button data-ost="calm"',
     '<div class="seg" id="ostSeg"><button data-ost="main" data-testid="settings-ost-main">Glencraft</button><button data-ost="calm"')
# 4. early flag script (own script element, right after <head>)
early = '''<script id="glx-mainost-early">
/* GLX-MAINOST early flag (v1.2.161). Decides, before any other script, whether the Glencraft main soundtrack owns the launch.
   If it does, GLX-MENU1377 is switched off with its own documented switch (window.__noMenu1377), because song 1 of the main
   soundtrack IS the extended menu theme and keeps playing into the world. Menu code itself is not edited.
   Off: window.__noMainOst = 1 (or ?nomainost). Keep the old menu theme but still use the main soundtrack in-world: window.__noMainOstLaunch = 1. */
(function () { try {
  var off = !!(window.__noMainOst || /[?&]nomainost\\b/.test(location.search));
  window.__mainOstOff = off;
  if (off) return;
  var st = null; try { var s = JSON.parse(localStorage.getItem('glen_set') || 'null'); st = s && s.soundtrack; } catch (_) {}
  var mig = null; try { mig = localStorage.getItem('glen_mainost_mig'); } catch (_) {}
  var will = st === 'main' || (!mig && (!st || st === 'calm'));
  window.__mainOstWill = will;
  if (will && !window.__noMainOstLaunch && !/[?&]nomainostlaunch\\b/.test(location.search)) window.__noMenu1377 = 1;
} catch (e) {} })();
</script>
'''
sub1('<head>\n', '<head>\n' + early)
# 5. the module, after the menu-ambience block and before the birds block
sub1('<script id="glx-bird1377">', '<script id="glx-mainost">\n' + mod.strip() + '\n</script>\n<script id="glx-bird1377">')
# 6. version + notes
sub1("const GAME_VERSION = '1.2.160';", "const GAME_VERSION = '%s';" % VER)
notes = ["A new main soundtrack: eleven original Glencraft songs, each over ten minutes, that play one after another in a shuffled order with a three to four minute silence in between, like Minecraft. Pick it in Settings > Soundtrack > Glencraft (it is the new default).",
         "Song 1 is the extended, re-arranged version of the title-screen theme. The music starts when the game launches and carries on into the world without restarting.",
         "It fades out and waits when you go into caves, Agartha, the Nether or the sand island, which have their own music, and comes back where it left off.",
         "New cave music: five long beatless, ethereal pieces (Glasswater, Violet Hollow, Deep Lantern, Agartha Light and Ember Hollow for the Nether) that play in the cave layers.",
         "Streamed one song at a time, so it is light on phones and TVs. The other soundtracks (Calm, Classic, Happy Hardcore, Album) are unchanged."]
entry = '{"v":"v%s","d":"2026-11-29","notes":%s},\n' % (VER, json.dumps(notes))
sub1("window.PATCH_NOTES = [\n", "window.PATCH_NOTES = [\n" + entry)
open(html_p, 'w', encoding='utf-8').write(h)
open(os.path.join(repo, 'version.json'), 'w').write('{"v":"%s"}' % VER)
print('applied', VER, len(main), 'songs', len(caves), 'cave pieces')
