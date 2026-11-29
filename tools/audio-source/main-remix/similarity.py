import sys, json, glob, os, numpy as np, librosa
SR=22050; W=15*SR; H=7*SR; OUT='/workspace/qa/music-remix/out'
def win_feats(y):
    ch=librosa.feature.chroma_cens(y=y,sr=SR,hop_length=1024); mf=librosa.feature.mfcc(y=y,sr=SR,n_mfcc=13)[1:]
    fr=W//1024; hf=H//1024; C=[];M=[]
    for i in range(0,max(1,ch.shape[1]-fr),hf):
        c=ch[:,i:i+fr].mean(1); C.append(c/ (np.linalg.norm(c)+1e-9)); m=mf[:,i:i+fr].mean(1); M.append(m)
    return np.array(C),np.array(M)
import functools
@functools.lru_cache(None)
def src_feats(n):
    y,_=librosa.load(f'/workspace/qa/music-remix/src/{n}.wav',sr=SR,mono=True); return win_feats(y)
allsrc=[os.path.basename(p)[:-4] for p in glob.glob('/workspace/qa/music-remix/src/*.wav')]
def sim_chroma(C, S):  # transposition-invariant max over 12 rolls, (nC,nS)
    best=np.full((len(C),len(S)),-1.0)
    for k in range(12): best=np.maximum(best, C@np.roll(S,k,axis=1).T)
    return best
res={}
for p in sorted(glob.glob(OUT+'/[01][0-9]_*.mp3')):
    nm=os.path.basename(p)[:-4]; j=json.load(open(p[:-4]+'.json'))
    used=set(b['src'] for b in j.get('blocks',[]) if isinstance(b,dict) and b.get('src')) or set(j.get('sources',[]))
    y,_=librosa.load(p,sr=SR,mono=True); C,M=win_feats(y)
    sims={}
    for s in allsrc:
        sc,sm=src_feats(s); sims[s]=sim_chroma(C,sc).max(1)
    A=np.array([sims[s] for s in allsrc]); best=A.max(0); ids=A.argmax(0)
    usedidx=[allsrc.index(s) for s in used if s in allsrc]
    bestused=A[usedidx].max(0)
    attrib=np.mean([allsrc[i] in used for i in ids])
    res[nm]=dict(mean_best_used=float(bestused.mean()),frac_ge_0_9=float((bestused>=.9).mean()),attrib=float(attrib),n_used=len(used),mean_best_all=float(best.mean()))
    print('%-24s used-src chroma sim mean %.3f  win>=0.90: %3.0f%%  best-match-in-used (of all 59): %3.0f%%  nsrc %d'%(nm,bestused.mean(),100*(bestused>=.9).mean(),100*attrib,len(used)))
json.dump(res,open(OUT+'/similarity.json','w'),indent=1)
