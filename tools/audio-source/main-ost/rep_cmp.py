import sys, numpy as np, librosa
def rep(path):
    y, sr = librosa.load(path, sr=22050, mono=True)
    C = librosa.feature.chroma_cqt(y=y, sr=sr, hop_length=4096); Cn = C/(np.linalg.norm(C, axis=0, keepdims=True)+1e-9)
    k = int(8/(4096/22050)); seg = np.array([Cn[:, i:i+k].mean(1) for i in range(0, Cn.shape[1]-k, k)])
    segn = seg/(np.linalg.norm(seg, axis=1, keepdims=True)+1e-9); S = segn@segn.T
    r = np.array([S[i, :i-1].max() for i in range(2, len(S))])
    return len(S)*8, float(np.median(r)), float(np.mean(r < 0.97)), float(np.mean(r < 0.93))
for p in sys.argv[1:]:
    print(p.split('/')[-1], 'dur %d med %.3f <.97 %.2f <.93 %.2f' % rep(p))
