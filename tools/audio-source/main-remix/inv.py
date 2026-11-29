import os, sys, json, glob, numpy as np, librosa, pyloudnorm as pn, soundfile as sf, subprocess
from multiprocessing import Pool
R = '/workspace/gc-mainost'
FILES = sorted(glob.glob(R+'/music/*.mp3')) + sorted(glob.glob(R+'/music/album/*.mp3')) + sorted(glob.glob(R+'/assets/music/*.*')) + \
        ['/workspace/qa/audio-1250/ref/t1132-ref.mp4', '/workspace/qa/audio-1250/ref/t1134-cave-ref.mp4']
FILES = [f for f in FILES if 'hardcore_remix.ogg' not in f]
NAMES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
MAJ = np.array([6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88]); MIN = np.array([6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17])
def key_of(chroma):
    best = (-9, None)
    for i in range(12):
        for nm, prof in (('maj', MAJ), ('min', MIN)):
            c = np.corrcoef(chroma, np.roll(prof, i))[0, 1]
            if c > best[0]: best = (c, NAMES[i] + ' ' + nm)
    return best
def an(f):
    try:
        tmp = '/tmp/inv_%d.wav' % os.getpid()
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f, '-ac', '2', '-ar', '44100', tmp], check=True)
        x, sr = sf.read(tmp); m = pn.Meter(sr); L = m.integrated_loudness(x)
        y = librosa.to_mono(x.T); y = librosa.resample(y, orig_sr=sr, target_sr=22050); sr2 = 22050
        oenv = librosa.onset.onset_strength(y=y, sr=sr2)
        tempo, beats = librosa.beat.beat_track(onset_envelope=oenv, sr=sr2)
        tempo = float(np.atleast_1d(tempo)[0])
        yh = librosa.effects.harmonic(y)
        ch = librosa.feature.chroma_cqt(y=yh, sr=sr2).mean(1)
        kc, k = key_of(ch)
        mf = librosa.feature.mfcc(y=y, sr=sr2, n_mfcc=20); cent = float(librosa.feature.spectral_centroid(y=y, sr=sr2).mean())
        rms = librosa.feature.rms(y=y)[0]; rdb = 20*np.log10(rms+1e-6)
        # section boundaries from novelty on mfcc+chroma
        C = librosa.feature.chroma_cqt(y=y, sr=sr2, hop_length=2048); M = librosa.feature.mfcc(y=y, sr=sr2, n_mfcc=13, hop_length=2048)
        F = np.vstack([librosa.util.normalize(C, axis=1), librosa.util.normalize(M, axis=1)])
        bnd = librosa.segment.agglomerative(F, max(2, int(len(y)/sr2/20)))
        bt = [round(float(b*2048/sr2), 1) for b in bnd]
        r = dict(file=f.replace(R+'/', ''), dur=round(len(y)/sr2, 1), lufs=round(L, 1), bpm=round(tempo, 1), key=k, keyconf=round(float(kc), 2),
                 centroid=round(cent), dyn=round(float(np.percentile(rdb, 95)-np.percentile(rdb, 5)), 1), sections=bt,
                 perc=round(float(np.mean(librosa.feature.rms(y=librosa.effects.percussive(y))[0])/ (np.mean(rms)+1e-9)), 2),
                 chroma=[round(float(v), 4) for v in ch], mfcc=[round(float(v), 2) for v in mf.mean(1)])
        os.remove(tmp); return r
    except Exception as e:
        return dict(file=f, err=str(e)[:200])
if __name__ == '__main__':
    with Pool(6) as p: res = p.map(an, FILES, chunksize=1)
    json.dump(res, open('inventory.json', 'w'), indent=1)
    for r in res:
        if 'err' in r: print('ERR', r); continue
        print('%-44s %6.1fs %6.1f LUFS %6.1f BPM %-8s c%.2f cent%4d dyn%4.1f perc%.2f secs=%d' % (r['file'][:44], r['dur'], r['lufs'], r['bpm'], r['key'], r['keyconf'], r['centroid'], r['dyn'], r['perc'], len(r['sections'])))
