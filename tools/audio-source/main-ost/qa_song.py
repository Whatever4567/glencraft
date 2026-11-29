import sys, json, subprocess, numpy as np, soundfile as sf
sys.path.insert(0,'.')
import pyloudnorm as pyln
def qa(path, png=None):
    x, sr = sf.read(path, dtype='float32'); d = len(x)/sr
    m = pyln.Meter(sr)
    I = m.integrated_loudness(x.astype(np.float64))
    # short-term (3 s windows) every 15 s
    st = []
    for t in range(0, int(d)-3, 15):
        seg = x[t*sr:(t+3)*sr].astype(np.float64)
        st.append(round(m.integrated_loudness(seg), 1) if np.abs(seg).max() > 1e-4 else -99)
    mono = x.mean(1)
    n = 16384; segs = [np.abs(np.fft.rfft(mono[i:i+n]*np.hanning(n)))**2 for i in range(0, len(mono)-n, n*8)]
    P = np.mean(segs, 0); f = np.fft.rfftfreq(n, 1/sr)
    def b(lo, hi): return float(P[(f >= lo) & (f < hi)].sum())
    bands = [b(20,100), b(100,400), b(400,2000), b(2000,6000), b(6000,16000)]; tot = sum(bands)
    bands = [round(v/tot, 3) for v in bands]
    cent = float((P*f).sum()/P.sum())
    corr = float(np.corrcoef(x[:, 0], x[:, 1])[0, 1])
    # chroma novelty / repetition on 22k mono
    import librosa
    y = librosa.resample(mono, orig_sr=sr, target_sr=22050)
    C = librosa.feature.chroma_cqt(y=y, sr=22050, hop_length=4096)
    Cn = C/(np.linalg.norm(C, axis=0, keepdims=True)+1e-9)
    hop = 4096/22050; k = int(8/hop)
    seg = np.array([Cn[:, i:i+k].mean(1) for i in range(0, Cn.shape[1]-k, k)])
    segn = seg/(np.linalg.norm(seg, axis=1, keepdims=True)+1e-9)
    S = segn@segn.T
    # repetition: for each 8 s block, max similarity to any block >=16 s earlier
    rep = [float(S[i, :i-1].max()) for i in range(2, len(S))]
    uniq = sum(1 for r in rep if r < 0.97)/max(1, len(rep))
    names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B']
    prof = Cn.mean(1); key = names[int(np.argmax(prof))]
    # tail
    end_db = [round(float(20*np.log10(np.sqrt(np.mean(x[-int(s*sr):, :]**2))+1e-9)), 1) for s in (10, 5, 1)]
    from scipy.signal import resample_poly
    tp = 0
    for i in range(0, len(x), 10*sr):
        tp = max(tp, float(np.max(np.abs(resample_poly(x[max(0, i-2048):i+10*sr+2048], 4, 1, axis=0)))))
    r = dict(dur=round(d, 1), lufs=round(I, 2), tp=round(20*np.log10(tp), 2), st_lufs=st, bands=bands, centroid=round(cent), corr=round(corr, 2),
             tonic_pc=key, uniq_blocks=round(uniq, 2), end_rms_db=end_db, start_rms_db=round(20*np.log10(np.sqrt(np.mean(x[:sr]**2))+1e-9), 1))
    if png:
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-lavfi', 'showspectrumpic=s=1600x500:legend=0:scale=log:stop=12000', png])
    return r
if __name__ == '__main__':
    r = qa(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
    print(json.dumps(r, default=float))
