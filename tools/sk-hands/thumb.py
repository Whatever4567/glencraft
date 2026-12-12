
# Thumb re-bind (Skulpter, GLX-SKHANDS v2): joints onto the real mesh thumb + smooth weights. R side computed, L mirrored.
import numpy as np
def ss(x): x=np.clip(x,0,1); return x*x*(3-2*x)
REF=np.array([-0.31,0.94,0.012])   # palm / finger-knuckle row centre (R): the thumb curls toward it
PARAM=dict(p1=(-0.2615,0.9670,0.0350), p2=(-0.2445,0.9340,0.0165), tip=(-0.2340,0.9170,0.0057), ramp0=-0.016, ramp1=0.026,
           latA=0.012, latB=0.040, ipw=0.010, back=0.02)
def unit(v): return v/np.linalg.norm(v)
def frames_R(par=PARAM):
    p1=np.array(par['p1']); p2=np.array(par['p2']); tip=np.array(par['tip'])
    Y1=unit(p2-p1); Y2=unit(tip-p2)
    out=[]
    for p,Y,mid in [(p1,Y1,(p1+p2)/2),(p2,Y2,(p2+tip)/2)]:
        d=REF-mid; Z=unit(d-(d@Y)*Y); X=np.cross(Y,Z); X=unit(X); Z=np.cross(X,Y)
        M=np.eye(4); M[:3,0]=X; M[:3,1]=Y; M[:3,2]=Z; M[:3,3]=p; out.append(M)
    return out
def mirror_frame(M):
    S=np.diag([-1.0,1,1]); N=np.eye(4); N[:3,3]=S@M[:3,3]
    Y=S@M[:3,1]; Z=S@M[:3,2]; X=np.cross(Y,Z); N[:3,0]=X; N[:3,1]=Y; N[:3,2]=Z; return N
def quat(Rm):
    t=np.trace(Rm)
    if t>0: s=np.sqrt(t+1)*2; q=[(Rm[2,1]-Rm[1,2])/s,(Rm[0,2]-Rm[2,0])/s,(Rm[1,0]-Rm[0,1])/s,0.25*s]
    elif Rm[0,0]>Rm[1,1] and Rm[0,0]>Rm[2,2]: s=np.sqrt(1+Rm[0,0]-Rm[1,1]-Rm[2,2])*2; q=[0.25*s,(Rm[0,1]+Rm[1,0])/s,(Rm[0,2]+Rm[2,0])/s,(Rm[2,1]-Rm[1,2])/s]
    elif Rm[1,1]>Rm[2,2]: s=np.sqrt(1+Rm[1,1]-Rm[0,0]-Rm[2,2])*2; q=[(Rm[0,1]+Rm[1,0])/s,0.25*s,(Rm[1,2]+Rm[2,1])/s,(Rm[0,2]-Rm[2,0])/s]
    else: s=np.sqrt(1+Rm[2,2]-Rm[0,0]-Rm[1,1])*2; q=[(Rm[0,2]+Rm[2,0])/s,(Rm[1,2]+Rm[2,1])/s,0.25*s,(Rm[1,0]-Rm[0,1])/s]
    q=np.array(q); q/=np.linalg.norm(q); return q if q[3]>=0 else -q
def locals_for(rig,side,M1,M2):
    hand=rig.bw[rig.jn.index('hand.'+side)]
    L1=np.linalg.inv(hand)@M1; L2=np.linalg.inv(M1)@M2
    return L1,L2
def apply_to_rig(rig,side,M1,M2):
    """overwrite the thumb.<side>.01/.02 bind in a Rig object (loc, bw, ibm)"""
    L1,L2=locals_for(rig,side,M1,M2)
    for nm,L,M in [('thumb.%s.01'%side,L1,M1),('thumb.%s.02'%side,L2,M2)]:
        k=rig.jn.index(nm); rig.loc[rig.jidx[k]]=L; rig.bw[k]=M; rig.ibm[k]=np.linalg.inv(M)
def seg_dist(Q,A,B):
    d=B-A; t=np.clip(((Q-A)@d)/(d@d),0,1); return np.linalg.norm(Q-(A+t[:,None]*d),axis=1)
def reweight(rig,side,P,Jn,Wn,J0,W0,M1,M2,par=PARAM):
    """P: current positions; Jn,Wn: current (finger-fixed) skin; J0,W0: original skin (to find the thumb tube)."""
    jn=rig.jn; t1=jn.index('thumb.%s.01'%side); t2=jn.index('thumb.%s.02'%side); hd=jn.index('hand.'+side)
    N=len(P); tip=np.array(par['tip']); p1,p2=M1[:3,3],M2[:3,3]; Y1,Y2=M1[:3,1],M2[:3,1]
    oldth=np.array([(W0[v][np.isin(J0[v],[t1,t2])]).sum()>0.5 for v in range(N)])
    s1=(P-p1)@Y1; s2=(P-p2)@Y2
    a=ss((s1-par['ramp0'])/(par['ramp1']-par['ramp0']))
    A0=p1-Y1*par['back']
    lat=np.minimum(np.minimum(seg_dist(P,A0,p2),seg_dist(P,p2,tip)),99)
    m=1-ss((lat-par['latA'])/(par['latB']-par['latA']))
    m=np.where(oldth,1.0,m)
    wt=a*m
    b=ss((s2+par['ipw'])/(2*par['ipw']))
    J=np.zeros((N,4),int); W=np.zeros((N,4)); nrm=0
    for v in range(N):
        d={}
        for k in range(Jn.shape[1]):
            if Wn[v,k]>1e-6 and Jn[v,k] not in (t1,t2): d[Jn[v,k]]=d.get(Jn[v,k],0)+Wn[v,k]
        thumbshare=sum(Wn[v,k] for k in range(Jn.shape[1]) if Jn[v,k] in (t1,t2) and Wn[v,k]>1e-6)
        rest=sum(d.values())
        if rest<1e-6: d={hd:1.0}; rest=1.0
        out={k:w/rest*(1-wt[v]) for k,w in d.items()}
        if wt[v]>1e-4:
            out[t1]=wt[v]*(1-b[v]); out[t2]=wt[v]*b[v]
        it=sorted([(k,w) for k,w in out.items() if w>1e-4],key=lambda x:-x[1])[:4]
        tot=sum(w for _,w in it)
        for q,(k,w) in enumerate(it): J[v,q]=k; W[v,q]=w/tot
    return J,W,wt
