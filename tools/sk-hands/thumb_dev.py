
import sys, numpy as np, json
sys.path.insert(0,'/tmp/skulpter/work')
from skrig import Rig, lbs
from build import build
import thumb as TH
from metrics import tri_n
from render import render, sheet
rig=Rig(); h=rig.hand('R'); F=h['F']
P0=np.fromfile('/tmp/skulpter/gc-skhands/assets/models/fp-hands-1390/skin-R-pos.bin',np.float32).reshape(-1,3).astype(np.float64)
P,J,W,rep,_=build(rig,P0,h['J'],h['W'],'R',F=F)
M1,M2=TH.frames_R()
print('X1',M1[:3,0].round(3),'Y1',M1[:3,1].round(3),'Z1',M1[:3,2].round(3)); print('X2',M2[:3,0].round(3),'Y2',M2[:3,1].round(3),'Z2',M2[:3,2].round(3))
J2,W2,wt=TH.reweight(rig,'R',P,J,W,h['J'],h['W'],M1,M2)
rig2=Rig(); TH.apply_to_rig(rig2,'R',M1,M2)
np.savez('/tmp/skulpter/work/v2.npz',P=P,J=J2,W=W2)
def pose(a1,a2,ty=0,tz=0):
    # emulate the game: rotateOnAxis(X,a) then rotateY(ty), rotateZ(tz) on thumb.01 ; thumb.02: rotateX(a2)
    S=None
    return None
def skin(rigx,Jx,Wx,a1,a2,ty=0,tz=0):
    locs=[m.copy() for m in rigx.loc]
    def rot(M,ax,ang):
        c,s=np.cos(ang),np.sin(ang); K=np.zeros((3,3)); u=np.array(ax,float); K=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]]); R=np.eye(3)+s*K+(1-c)*K@K
        M=M.copy(); M[:3,:3]=M[:3,:3]@R; return M
    i1=rigx.jidx[rigx.jn.index('thumb.R.01')]; i2=rigx.jidx[rigx.jn.index('thumb.R.02')]
    m=locs[i1]; m=rot(m,(1,0,0),a1); m=rot(m,(0,1,0),ty); m=rot(m,(0,0,1),tz); locs[i1]=m
    locs[i2]=rot(locs[i2],(1,0,0),a2)
    S=np.array([rigx.world(i,locs)@rigx.ibm[k] for k,i in enumerate(rigx.jidx)])
    return lbs(P,Jx,Wx,S),S
def metrics(Q,S,Jx,Wx,mask):
    Rv=np.zeros((len(P),3,3))
    for k in range(Jx.shape[1]): Rv+=Wx[:,k,None,None]*S[Jx[:,k],:3,:3]
    n0,a0=tri_n(P,F); n1,a1=tri_n(Q,F); Rt=Rv[F[:,0]]+Rv[F[:,1]]+Rv[F[:,2]]
    ne=np.einsum('nij,nj->ni',Rt,n0); ne/=np.linalg.norm(ne,axis=1)[:,None]+1e-15
    mm=mask[F].all(1); return dict(folded=int((((n1*ne).sum(1)<0)&mm).sum()),collapsed=int(((a1<0.25*a0)&mm).sum()),stretched=int(((a1>2.5*a0)&mm).sum()),tris=int(mm.sum()))
mask=(wt>0.02)|(np.linalg.norm(P-M2[:3,3],axis=1)<0.05)
mask=np.isin(np.arange(len(P)),np.where((wt>0.02)|(np.linalg.norm(P-np.array([-0.26,0.95,0.03]),axis=1)<0.045))[0])
res={}
# BEFORE: live thumb, same game emulation but with the old derived flex = old X (approx: rotate about local X of old bone)
ims=[]
c=np.array([-0.27,0.93,0.03])
POSES={'rest':(0,0,0,0),'0.5/0.4':(0.5,0.4,0,0),'1.0/0.9':(1.0,0.9,0,0),'1.4/1.2':(1.4,1.2,0,0),'empty':(0.12,0.14,0.22,0.06),'pick':(1.2,1.12,0.9,0.6),'fist':(1.08,0.95,0.70,0.48),'block':(0.5,0.36,0.28,0.14)}
Fh=F[(P[:,1]<1.0)[F].all(1)]
for lab,(rx,Jx,Wx) in [('LIVE-thumb',(Rig(),h['J'],h['W'])),('NEW-thumb',(rig2,J2,W2))]:
    for nm,(a1,a2,ty,tz) in POSES.items():
        Q,S=skin(rx,Jx,Wx,a1,a2,ty,tz); m=metrics(Q,S,Jx,Wx,mask); res[lab+' '+nm]=m
        if nm in ('rest','1.0/0.9','1.4/1.2','pick') and lab=='NEW-thumb':
            for vd in [(-1,0,0.3),(-0.3,0.2,1),(0,-0.6,0.8)]:
                ims.append(render([(Q,Fh,(205,175,155))],vd,(0,1,0),c,4200,size=(500,500),title=f'{lab} {nm}'))
for k,v in res.items(): print(k,v)
sheet(ims,6).save('/tmp/skulpter/work/th_a.png')
