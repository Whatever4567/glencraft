import sys, numpy as np, soundfile as sf, librosa, pyloudnorm as pl
sys.path.insert(0,'lib'); import remixlib as R
def bands(x):
    m=x.mean(1) if x.ndim>1 else x; S=np.abs(librosa.stft(m,n_fft=4096))**2; f=librosa.fft_frequencies(sr=44100,n_fft=4096)
    ed=[40,80,160,320,640,1280,2560,5120,10240,20000]; v=[10*np.log10(S[(f>=a)&(f<b)].sum(0).mean()+1e-12) for a,b in zip(ed[:-1],ed[1:])]
    v=np.array(v); return v-v.max()
for p in sys.argv[1:]:
    x,sr=sf.read(p); m=pl.Meter(sr); 
    st=[m.integrated_loudness(x[i:i+3*sr]) for i in range(0,len(x)-3*sr,15*sr)]
    mono=x.mean(1); on=librosa.onset.onset_strength(y=mono[:sr*120],sr=sr); 
    print(p.split('/')[-1], 'dur %.0f'%(len(x)/sr), 'LUFS arc', np.round(st[::3],1).tolist())
    print('  bands(dB rel)', np.round(bands(x),0).tolist(), ' onset-strength mean %.2f'%on.mean())
