import sys, os, json, time, numpy as np, soundfile as sf
sys.path.insert(0, '/workspace/qa/music-remix/lib')
import remixlib as R, arrange as A, mixes as M
sid = sys.argv[1]; spec = dict(M.MIXES[sid]); spec['id'] = sid
t0 = time.time()
raw = f'/workspace/qa/music-remix/work/{sid}.canvas.npy'
if '--master-only' in sys.argv and os.path.exists(raw):
    x = np.load(raw); old = json.load(open(f'/workspace/qa/music-remix/out/{spec["num"]:02d}_{sid}.json')); blocks, meta = old['blocks'], old['meta']
else:
    x, blocks, meta = A.build(spec); np.save(raw, x)
y, rep = R.master(x, spec.get('target', -13.0), -1.0, fade_in=3.0, fade_out=9.0, width=spec.get('width', 1.12), sat=spec.get('sat', .3), mb=spec.get('mb', 1.0), tilt_db=spec.get('tilt', 0), bus=spec.get('bus', 1.0))
wav = f'/workspace/qa/music-remix/work/{sid}.wav'
sf.write(wav, y, R.SR, subtype='PCM_24')
n = spec['num']; os.makedirs('/workspace/qa/music-remix/out', exist_ok=True)
R.encode(wav, f'/workspace/qa/music-remix/out/{n:02d}_{sid}.ogg', f'/workspace/qa/music-remix/out/{n:02d}_{sid}.mp3')
rep.update(id=sid, num=n, title=spec['title'], blocks=blocks, meta={k: (v if not isinstance(v, dict) else {a: float(b) for a, b in v.items()}) for k, v in meta.items()}, secs=round(time.time() - t0))
json.dump(rep, open(f'/workspace/qa/music-remix/out/{n:02d}_{sid}.json', 'w'), indent=1, default=float)
print(sid, rep['dur'], rep['lufs'], rep['tp'], 'took', rep['secs'])
