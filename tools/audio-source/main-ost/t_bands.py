import sys; sys.path.insert(0,'.')
import numpy as np, mainost as M, time
from songs import SONGS
spec=SONGS[sys.argv[1]]; spec.update(eval(sys.argv[3]) if len(sys.argv)>3 else {}); comp=M.compose(spec)
for i in [int(x) for x in sys.argv[2].split(',')]:
    r=M.render_section(dict(spec=spec,sec=comp[i],idx=i)); x=r[1]; mono=x.mean(1)
    n=16384; P=np.mean([np.abs(np.fft.rfft(mono[j:j+n]*np.hanning(n)))**2 for j in range(0,len(mono)-n,n*4)],0); f=np.fft.rfftfreq(n,1/M.SR)
    b=lambda lo,hi: float(P[(f>=lo)&(f<hi)].sum()); bands=[b(20,100),b(100,400),b(400,2000),b(2000,6000),b(6000,16000)]; t=sum(bands)
    print(i,comp[i]['name'],[round(v/t,3) for v in bands],'centroid',round(float((P*f).sum()/P.sum())),'LUFS',round(M.lufs(x),1))
