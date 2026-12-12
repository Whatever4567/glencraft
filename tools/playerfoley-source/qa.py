import soundfile as sf, numpy as np
from scipy.signal import correlate, butter, sosfilt
P='/tmp/foley-previews/'
res={}
for s in ['grass','stone','wood','sand','snow','water']:
    x,sr=sf.read(P+f'steps_{s}.wav'); m=x.mean(1)
    on=[0.2+i*0.43 for i in range(8)]
    W=[m[int(t*sr):int((t+0.3)*sr)] for t in on]
    cc=[]
    for a,b in zip(W,W[1:]):
        c=correlate(a,b,'full'); cc.append(np.abs(c).max()/np.sqrt((a*a).sum()*(b*b).sum()))
    pk=[20*np.log10(np.abs(w).max()) for w in W]
    phone=sosfilt(butter(4,[350,8000],'bp',fs=sr,output='sos'),m)
    keep=10*np.log10((phone**2).sum()/(m**2).sum())
    S=np.abs(np.fft.rfft(m)); f=np.fft.rfftfreq(len(m),1/sr); cen=(S*f).sum()/S.sum()
    res[s]=dict(xcorr_mean=round(float(np.mean(cc)),2), xcorr_max=round(float(np.max(cc)),2), peak_spread_db=round(float(np.ptp(pk)),1), phone_speaker_energy_db=round(float(keep),1), centroid=int(cen))
    print(s,res[s])
import json; json.dump(res,open(P+'qa_variation.json','w'),indent=1)
