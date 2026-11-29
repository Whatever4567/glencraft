#!/usr/bin/env python3
"""Writes PLAN.md (the composition plan + measured results) from songs.py and the QA json files. Usage: gen_plan.py <songs_dir> <out.md>"""
import sys, os, json, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from songs import SONGS
songs_dir, out = sys.argv[1], sys.argv[2]
NOTE = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
def key(sp): return NOTE[sp['root'] % 12] + ' ' + sp['mode']
def mmss(s): return '%d:%02d' % (int(s) // 60, int(s) % 60)
INSP = {
 'glencraft_theme': ('Song 1, the launch song. `music/menu_theme.ogg/.mp3` (GLX-MENU1377, 112 s, D mixolydian, ~72 BPM), itself a remix of the_glen_opens, glencraft_theme_extended, highland_mist, glen_dawn, heather_air and old_pine.',
                     'The Glen leitmotif (the opening of glencraft_theme_extended) stated in four colours (low whistle, whistle with fiddle, whistle with violin and horns, then lifted a tone) between two developments and a still, wordless-choir middle.'),
 'highland_mist': ('Classic track highland_mist.mp3 (D dorian) and its mist-and-whistle mood.', 'Slow mist, answering phrase of the Glen theme in oboe, low whistle and flute over a bagpipe drone.'),
 'glen_dawn': ('Classic track glen_dawn.mp3 (G mixolydian sunrise).', 'Sunrise build: fiddle and flute over bright harp and bodhran.'),
 'loch_night': ('Classic track loch_night.mp3 (E aeolian, night).', 'Still water: glass bells, low whistle and cello, almost no percussion.'),
 'heather_air': ('Classic track heather_air.mp3 (E dorian jig feel).', 'Walking reel feel, fiddle lead, bodhran, bright flute.'),
 'under_the_glen': ('Classic track under_the_glen.mp3 (the old cave track, B aeolian).', 'The hill hollow: low strings, bassoon, taiko heartbeat, choir.'),
 'old_pine': ('Classic track old_pine.mp3 (C lydian woodland).', 'Woodland: flute, clarinet and oboe over warm horns and triplet harp.'),
 'skye_embers': ('Classic track skye_embers.mp3 (G dorian).', 'Slow fiddle air with cello, glowing horns and harp.'),
 'stone_and_peat': ('Classic track stone_and_peat.mp3 (A aeolian).', 'Weight and march: bassoon, trombone, horn, cello, taiko.'),
 'cairn': ('Classic track cairn.mp3 (D ionian).', 'Marching ascent with whistle and fiddle, rising key lifts and a big finale.'),
 'ember_sea': ('Classic track ember_sea.mp3 (A lydian, the vast one).', 'Vast and slow: choir, strings, horns, timpani swells and deep drones.'),
 'cave_blue': ('GLX mood_blue.ogg (blue crystal layer) and t1134 reference.', 'Glass bells, breath choir, nothing rhythmic.'),
 'cave_purple': ('mood_purple.ogg (purple layer).', 'Phrygian hollow: violet choir, cello, low stone drone.'),
 'cave_deep': ('under_the_glen.mp3 and the cave1 bed.', 'The lantern-lit dark: bassoon and low whistle under slow bells.'),
 'cave_agartha': ('mood_agartha.ogg (Agartha).', 'A golden lydian light: the Glen theme remembered inside the earth by wordless voices.'),
 'cave_hell': ('The old hell bed (D phrygian pad) and ember_sea.', 'The Nether: low, hot, beatless; cello and low whistle over a furnace drone.'),
}
L = []
L.append('# Glencraft Main Soundtrack: composition plan and results\n')
L.append('11 songs of 10 to 13 minutes plus 5 beatless cave pieces. Every note is composed by `mainost.py` from a hand-tuned modal engine and played through free recorded instruments, then mastered.\n')
L.append('## Method\n- **Key and mode first**: each song has its own tonic, mode (ionian, dorian, phrygian, lydian, mixolydian, aeolian), tempo and a 10-13 minute form of 10-14 sections.\n- **Motifs**: the Glen leitmotif (head, answer, tail) is the spine; each song also grows one or two of its own motifs (`m2`, `m3`) from a 16-motif library, developed by transposition, inversion, augmentation, diminution, fragmentation, retrograde and octave shifts.\n- **Form**: sections are 12-24 bars; layers (drone, sub, air, pad, choir, harp arp, bells, lead, second lead, bass, bodhran, taiko, horns, timpani) follow an intensity curve so each song breathes (quiet open, two or three swells, a still middle, a lift, a long close).\n- **Instruments**: VSCO-2 Community Edition (CC0) orchestral samples plus FluidR3_GM (MIT) for whistle, flute, oboe, clarinet, bassoon, violin, cello, harp, bodhran, taiko and horns; a synthesised bagpipe drone, air and reverb. No piano, no boop voices.\n- **Space**: a synthesised impulse-response reverb (3.8-7.2 s), predelay and close/mid/far buses.\n- **Master**: gain arc, 30 Hz high-pass, slow glue compressor, mid/side widening, gentle tilt, 3.5 s fade-in, 10 s fade-out, loudness-normalised to -15 LUFS (caves -17), 4x oversampled true-peak limiter at -1.0 dBTP, Opus 96 kbps OGG.\n')
L.append('## Songs\n')
L.append('| # | Title | Key | BPM | Duration | LUFS | True peak | Size |\n|---|---|---|---|---|---|---|---|')
qas = {}
for f in sorted(glob.glob(os.path.join(songs_dir, '*.qa.json'))):
    q = json.load(open(f)); sid = os.path.basename(f)[3:-8]; qas[sid] = q
order = [k for k in SONGS if not k.startswith('cave_')] + [k for k in SONGS if k.startswith('cave_')]
for i, sid in enumerate(order, 1):
    sp = SONGS[sid]; q = qas.get(sid)
    if q: L.append('| %s | %s | %s | %d | %s | %.1f | %.2f dBTP | %.1f MB |' % (i if i <= 11 else 'cave', sp['title'], key(sp), sp['bpm'], mmss(q['dur']), q['lufs'], q['tp'], q['ogg_bytes'] / 1e6))
L.append('')
for sid in order:
    sp = SONGS[sid]; q = qas.get(sid)
    L.append('### %s (`%s`)\n' % (sp['title'], sid))
    ins = INSP.get(sid)
    if ins: L.append('- Inspiration / source: %s\n- Character: %s' % ins)
    L.append('- Key / tempo: %s, %d BPM; motifs: Glen leitmotif + %s' % (key(sp), sp['bpm'], ', '.join(sp['mot'].values())))
    forms = []
    for s in sp['sections']:
        lead = (s.get('mel') or {}).get('inst', '')
        perc = (s.get('perc') or {}).get('kind', '') if isinstance(s.get('perc'), dict) else ''
        forms.append('%s (%d bars%s%s)' % (s['name'], s['bars'], ', ' + lead if lead else '', ', ' + perc if perc else ''))
    L.append('- Form: ' + ' → '.join(forms))
    if q: L.append('- Result: %s, %.1f LUFS, %.2f dBTP, centroid %s Hz' % (mmss(q['dur']), q['lufs'], q['tp'], q.get('centroid', '?')))
    L.append('')
L.append('## Licences\n- VSCO-2 Community Edition samples: CC0 1.0.\n- FluidR3_GM sound font: MIT.\n- Everything else (composition, bagpipe drone, air, reverb impulse responses, mix and master) is original and synthesised here. No third-party recordings.\n')
open(out, 'w').write('\n'.join(L))
print('wrote', out)
