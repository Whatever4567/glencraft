import sys, time, json, argparse
import numpy as np
sys.path.insert(0, '.')
import mainost as M
from songs import SONGS
ap = argparse.ArgumentParser(); ap.add_argument('song'); ap.add_argument('--sections'); ap.add_argument('--parts'); ap.add_argument('--workers', type=int, default=4)
ap.add_argument('--out', default='/workspace/qa/music-main/work'); ap.add_argument('--stems', action='store_true'); ap.add_argument('--master', action='store_true')
a = ap.parse_args()
spec = SONGS[a.song]
import os; os.makedirs(a.out, exist_ok=True)
t0 = time.time()
secs = [int(x) for x in a.sections.split(',')] if a.sections else None
parts = set(a.parts.split(',')) if a.parts else None
raw, comp, st = M.render_song(spec, a.workers, secs, parts, a.stems, progress=lambda i, n: print('  section', i, 'done', round(time.time() - t0), 's', flush=True))
print('render s', round(time.time() - t0), 'dur', len(raw) / M.SR, flush=True)
np.save(f'{a.out}/{a.song}.raw.npy', raw)
if a.stems:
    import pickle; pickle.dump(st, open(f'{a.out}/{a.song}.stems.pkl', 'wb'))
if a.master:
    x, info = M.master_song(raw, spec, comp, target=spec.get('lufs', -15.0))
    M.write_wav(f'{a.out}/{a.song}.wav', x); print(info)
    json.dump(dict(info, sections=[(c['name'], c['start'] * 60 / spec['bpm'] * 1, c['bars']) for c in comp]), open(f'{a.out}/{a.song}.json', 'w'))
