import sys, os, numpy as np, librosa, soundfile as sf
from multiprocessing import Pool
SR = 44100
def run(name):
    out = f'hpss/{name}'
    if os.path.exists(out + '/harm.wav'): return name
    x, sr = sf.read(f'src/{name}.wav', dtype='float32', always_2d=True)
    n = len(x); mid = x.mean(1)
    S = librosa.stft(mid, n_fft=2048, hop_length=512)
    H, P = librosa.decompose.hpss(np.abs(S), kernel_size=(31, 17), margin=2.0, power=2.0)
    eps = 1e-9; mh = H**2 / (H**2 + P**2 + eps); mp = 1 - mh
    os.makedirs(out, exist_ok=True)
    for nm, m in (('harm', mh), ('perc', mp)):
        ch = []
        for c in (0, 1):
            Sc = librosa.stft(x[:, c], n_fft=2048, hop_length=512)
            ch.append(librosa.istft(Sc * m, hop_length=512, length=n))
        sf.write(f'{out}/{nm}.wav', np.stack(ch, 1).astype(np.float32), SR, subtype='FLOAT')
    return name
if __name__ == '__main__':
    names = [f[:-4] for f in sorted(os.listdir('src')) if f.endswith('.wav') and not f.startswith(('t113', 'nature'))]
    with Pool(3) as p:
        for r in p.imap_unordered(run, names): print(r, flush=True)
    print('HPSSDONE')
