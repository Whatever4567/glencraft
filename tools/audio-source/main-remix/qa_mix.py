import sys, json, numpy as np, soundfile as sf, pyloudnorm as pn, librosa, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
sid = sys.argv[1]; wav = f'work/{sid}.wav'
x, sr = sf.read(wav, dtype='float32'); m = pn.Meter(sr)
st = [round(m.integrated_loudness(x[i*sr:(i+3)*sr].astype(np.float64)), 1) for i in range(0, len(x)//sr-3, 10)]
y = librosa.resample(x.mean(1), orig_sr=sr, target_sr=22050)
S = librosa.amplitude_to_db(np.abs(librosa.stft(y, n_fft=2048, hop_length=2048)), ref=np.max)
fig, ax = plt.subplots(2, 1, figsize=(14, 6)); ax[0].imshow(S[:512], origin='lower', aspect='auto', cmap='magma'); ax[1].plot(np.arange(len(st))*10, st); ax[1].grid(); plt.tight_layout(); plt.savefig(f'work/{sid}.png', dpi=60)
mono = x.mean(1); sil = [i for i in range(0, len(mono)-sr, sr) if np.sqrt(np.mean(mono[i:i+sr]**2)) < 10**(-50/20)]
print(sid, 'dur %.0f' % (len(x)/sr), 'LUFS', round(m.integrated_loudness(x.astype(np.float64)), 2), 'stLUFS range', min(st[1:-1]), max(st), 'p10/p90', np.percentile(st[1:-1], [10, 90]), 'silent secs', len(sil))
print('st:', st)
