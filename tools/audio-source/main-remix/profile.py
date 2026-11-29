"""per-source profile: 0.5 s frame energies (full/perc/harm/drums), centroid, chroma, section boundaries."""
import sys, os, json, numpy as np, librosa
sys.path.insert(0, 'lib'); import remixlib as R
H = 22050  # 0.5 s
def rmsdb(x, nb):
    return (20*np.log10(np.sqrt(np.mean(x[:nb*H].reshape(nb, H, -1)**2, axis=(1, 2)))+1e-6))
def prof(name):
    fp = f'profiles/{name}.json'
    if os.path.exists(fp): return json.load(open(fp))
    full = R.load_stem(name, 'full'); n = len(full); nb = n // H
    E = {'full': rmsdb(full, nb)}
    for s in ('harm', 'perc'):
        E[s] = rmsdb(R.load_stem(name, s), nb)
    for s in ('drums', 'bass', 'vocals'):
        E[s] = rmsdb(R.load_stem(name, s), nb) if R.have_stems(name) else np.full(nb, -90.0)
    y = librosa.resample(full.mean(1), orig_sr=44100, target_sr=22050)
    ch = librosa.feature.chroma_cqt(y=y, sr=22050, hop_length=11025)[:, :nb]
    cent = librosa.feature.spectral_centroid(y=y, sr=22050, hop_length=11025)[0][:nb]
    m = min(nb, ch.shape[1], len(cent))
    F = np.vstack([np.array([E[s][:m] for s in ('full', 'perc', 'harm', 'drums')]) / 20.0, ch[:, :m], np.log1p(cent[:m])[None] / 3])
    k = max(3, int(n / 44100 / 14))
    b = sorted(set([0.0] + [x * 0.5 for x in librosa.segment.agglomerative(F, k).tolist()] + [m * 0.5]))
    # chroma of harmonic layer, overall
    chm = librosa.feature.chroma_cqt(y=librosa.resample(R.load_stem(name, 'harm').mean(1), orig_sr=44100, target_sr=22050), sr=22050).mean(1)
    P = dict(name=name, dur=round(n/44100, 2), frames={s: [round(float(v), 1) for v in E[s][:m]] for s in E},
             cent=[round(float(v)) for v in cent[:m]], bounds=[round(x, 1) for x in b], chroma=[round(float(v), 4) for v in chm])
    json.dump(P, open(fp, 'w')); return P
if __name__ == '__main__':
    from multiprocessing import Pool
    names = sys.argv[1:] or [f[:-4] for f in sorted(os.listdir('src')) if f.endswith('.wav') and not f.startswith(('t113', 'nature'))]
    names = [n for n in names if os.path.exists(f'hpss/{n}/perc.wav')]
    with Pool(3) as p: p.map(prof, names)
    print('PROFDONE', len(names))
