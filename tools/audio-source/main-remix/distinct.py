import sys, json, glob, os, numpy as np, librosa, soundfile as sf
sys.path.insert(0,'/workspace/qa/music-remix/lib'); import mixes as M
OUT='/workspace/qa/music-remix/out'; SR=22050
files=sorted(glob.glob(OUT+'/[01][0-9]_*.mp3')); main=[f for f in files if int(os.path.basename(f)[:2])<=11]
def feats(p):
    y,_=librosa.load(p,sr=SR,mono=True); n=len(y)
    mf=librosa.feature.mfcc(y=y,sr=SR,n_mfcc=20); ch=librosa.feature.chroma_cqt(y=y,sr=SR,hop_length=2048)
    cen=librosa.feature.spectral_centroid(y=y,sr=SR).mean(); oe=librosa.onset.onset_strength(y=y,sr=SR)
    tp=librosa.feature.tempo(onset_envelope=oe,sr=SR)[0]
    return dict(mfcc=mf.mean(1)[1:], mstd=mf.std(1)[1:], chroma=ch.mean(1), cen=cen, tempo=tp, oe=oe.mean(), name=os.path.basename(p)[:-4], mfs=mf, chs=ch)
F=[feats(p) for p in main]
def cos(a,b): return float(a@b/(np.linalg.norm(a)*np.linalg.norm(b)+1e-9))
def chroma_dist(a,b):  # key-invariant & fixed
    fixed=1-cos(a,b); inv=min(1-cos(a,np.roll(b,k)) for k in range(12)); return fixed,inv
def cat(f): return np.concatenate([f['mfcc']/20, f['mstd']/20])
n=len(F); D=np.zeros((n,n)); C=np.zeros((n,n)); Dt=np.zeros((n,n)); J=np.zeros((n,n))
srcs=[]
for f in F:
    nm=f['name'][3:]; j=json.load(open(OUT+'/'+f['name']+'.json')); s=set(b.get('src') for b in j.get('blocks',[]) if isinstance(b,dict) and b.get('src')); srcs.append(s)
for i in range(n):
    for k in range(n):
        D[i,k]=1-cos(F[i]['mfcc']-0, F[k]['mfcc']) if False else np.linalg.norm((F[i]['mfcc']-F[k]['mfcc'])/(np.abs(F[i]['mfcc'])+np.abs(F[k]['mfcc'])+1))
        C[i,k]=chroma_dist(F[i]['chroma'],F[k]['chroma'])[0]; Dt[i,k]=abs(F[i]['tempo']-F[k]['tempo'])
        J[i,k]=len(srcs[i]&srcs[k])/max(1,len(srcs[i]|srcs[k]))
names=[f['name'][3:] for f in F]
np.set_printoptions(linewidth=250,precision=2,suppress=True)
print('names',names)
for f in F: print('%-22s tempo %5.1f  centroid %5.0f  onset %.2f'%(f['name'],f['tempo'],f['cen'],f['oe']))
print('MFCC timbre distance (normalised L2)\n',D); print('chroma-profile distance (fixed key)\n',C); print('tempo diff BPM\n',Dt); print('source-set Jaccard\n',J)
iu=np.triu_indices(n,1)
print('pairs: mean timbre %.2f min %.2f | mean chroma %.3f min %.3f | tempo-diff<3: %d | max jaccard %.2f'%(D[iu].mean(),D[iu].min(),C[iu].mean(),C[iu].min(),(Dt[iu]<3).sum(),J[iu].max()))
# close pairs
for i,k in zip(*iu):
    if D[i,k]<np.percentile(D[iu],10) and C[i,k]<np.percentile(C[iu],25): print('CLOSE',names[i],names[k],'timbre %.2f chroma %.3f'%(D[i,k],C[i,k]))
json.dump(dict(names=names,timbre=D.tolist(),chroma=C.tolist(),tempo=Dt.tolist(),jaccard=J.tolist()),open(OUT+'/distinct.json','w'))
