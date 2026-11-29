import sys, os, json, time, numpy as np, soundfile as sf
sys.path.insert(0, '/workspace/qa/music-remix/lib')
import remixlib as R, caves as C, mixes as M
sid = sys.argv[1]; spec = M.CAVES[sid]; t0 = time.time()
x = C.piece(spec)
y, rep = R.master(x, spec['target'], -1.0, fade_in=8.0, fade_out=20.0, width=1.25, sat=0.1, mb=0.4, bus=0.4)
wav = f'/workspace/qa/music-remix/work/{sid}.wav'; sf.write(wav, y, R.SR, subtype='PCM_24')
n = spec['num']; R.encode(wav, f'/workspace/qa/music-remix/out/{n:02d}_{sid}.ogg', f'/workspace/qa/music-remix/out/{n:02d}_{sid}.mp3')
rep.update(id=sid, num=n, title=spec['title'], sources=[spec['mood'], spec['vault'], spec['third']], secs=round(time.time() - t0))
json.dump(rep, open(f'/workspace/qa/music-remix/out/{n:02d}_{sid}.json', 'w'), indent=1)
print(sid, rep)
