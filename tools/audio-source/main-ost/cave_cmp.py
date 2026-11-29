import sys, numpy as np, librosa, json
def an(p):
    y, sr = librosa.load(p, sr=22050, mono=True)
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=512))**2
    f = librosa.fft_frequencies(sr=sr, n_fft=2048)
    cent = float((S*f[:,None]).sum()/S.sum())
    edges=[20,120,500,2000,6000,11000]; tot=S.sum(); bands=[round(10*np.log10(S[(f>=a)&(f<b)].sum()/tot+1e-12),1) for a,b in zip(edges[:-1],edges[1:])]
    on = librosa.onset.onset_strength(y=y, sr=sr, hop_length=512)
    ac = librosa.autocorrelate(on - on.mean()); ac/= ac[0]+1e-9
    lo, hi = int(0.3*sr/512), int(1.5*sr/512)
    beat = float(ac[lo:hi].max())
    rms = librosa.feature.rms(y=y, hop_length=512)[0]; dyn = float(np.percentile(20*np.log10(rms+1e-6),95)-np.percentile(20*np.log10(rms+1e-6),5))
    return dict(dur=round(len(y)/sr), cent=round(cent), bands=bands, beat_acf=round(beat,2), onset_mean=round(float(on.mean()),2), dyn_p95_p5=round(dyn,1))
for p in sys.argv[1:]: print(p.split('/')[-1], an(p))
