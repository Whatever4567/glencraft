# Buff sculpt + rig extension on the EXISTING Glencraft player GLB (same topology, in-place).
import sys,json,math,io; sys.path.insert(0,'.')
from glb import *
from PIL import Image
SRC=sys.argv[1]; DST=sys.argv[2]; ABD=math.radians(float(sys.argv[3]) if len(sys.argv)>3 else 8); SH=0.0
g=pygltflib.GLTF2().load(SRC); blob=bytearray(g.binary_blob())
names,BP,BW=bones(g,blob); NB=len(names); bi={n:i for i,n in enumerate(names)}
def sm(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def bell(x,c,s): return np.exp(-((x-c)/s)**2)
def grp(Wd,keys): return sum(Wd[:,bi[k]] for k in keys if k in bi)
ZC=-0.025
import os
DX0=float(os.environ.get('DX0','0.075')); DAMP=float(os.environ.get('DAMP','0.078'))
def seg_frame(p,A,B):
    d=B-A; L=np.linalg.norm(d); u=d/L; t=((p-A)@u)/L; foot=A+np.outer(t*L,u); r=p-foot; return t,r,u
def field(p,Wd,mode=None):
    x,y,z=p[:,0],p[:,1],p[:,2]; D=np.zeros_like(p); ax_=np.abs(x)
    if mode=='head':
        # neck only: radial thickening below the jaw, zero above y 1.555 (face untouched)
        f=(1-sm(1.49,1.555,y))*sm(1.40,1.44,y)
        r=np.stack([x,np.zeros_like(y),z+0.015],1)
        return r*(0.22*f)[:,None]
    wT=grp(Wd,['pelvis','spine.001','spine.002'])+0.85*grp(Wd,['clavicle.L','clavicle.R'])
    # ---- torso: big chest/lats, narrow waist (V-taper)
    s=1-0.04*bell(y,1.08,0.05)+0.46*sm(1.12,1.32,y)
    s=1+(s-1)*(1-sm(1.42,1.475,y))
    dx=np.sign(x)*np.minimum(ax_*(s-1),0.062)*(1-sm(0.15,0.21,ax_))
    front=z>ZC
    sf=1+0.14*sm(1.14,1.26,y)+0.26*sm(1.26,1.36,y)*(1-sm(1.475,1.53,y)) - 0.14*sm(1.475,1.53,y)*0 - 0.06*bell(y,1.09,0.05)
    sb=1+0.24*sm(1.14,1.30,y)*(1-sm(1.45,1.51,y))
    sz=np.where(front,sf,sb); dz=(z-ZC)*(sz-1)
    # pecs: wide slabs, high and toward the shoulder, with a lower shelf
    pec=bell(ax_,0.075,0.07)*bell(y,1.395,0.05)*front
    shelf=bell(ax_,0.07,0.06)*bell(y,1.315,0.02)*front
    dz+=0.024*pec-0.006*shelf; dx+=np.sign(x)*0.010*pec
    # lats flare at the back
    lat=bell(ax_,0.10,0.05)*bell(y,1.28,0.08)*(z<ZC+0.03)
    dx+=np.sign(x)*0.018*lat
    # traps: slope from neck to shoulder
    trap=bell(ax_,0.10,0.05)*bell(y,1.475,0.035)*sm(0.045,0.075,ax_)
    dy=0.024*trap; dz+=-0.006*trap*(z<0.02)
    # v3: high trap slope into the neck
    trap3=sm(0.05,0.08,ax_)*(1-sm(0.15,0.20,ax_))*bell(y,1.47,0.045)
    dy=dy+0.022*trap3
    D+=wT[:,None]*np.stack([dx,dy,dz],1)
    # collar follows the thicker neck
    nf=(1-sm(1.49,1.555,y))*sm(1.40,1.44,y)*(1-sm(0.07,0.11,ax_))
    D+=np.stack([x,np.zeros_like(y),z+0.015],1)*(0.22*nf)[:,None]*wT[:,None]
    # v3: big capped delts, pushed out and up past the (locked) shoulder joints
    for S,sg in (('L',1),('R',-1)):
        c=BP[bi['upper_arm.'+S]]+np.array([sg*DX0,-0.02,0.0]); d=p-c
        ry=np.where(d[:,1]<0,0.075,0.10)
        wDl=np.exp(-((d[:,0]/0.085)**2+(d[:,1]/ry)**2+(d[:,2]/0.095)**2))*sm(0.07,0.13,sg*x)
        D[:,0]+=sg*DAMP*wDl; D[:,1]+=0.020*wDl*sm(-0.05,0.03,d[:,1]); D[:,2]+=0.008*wDl*np.tanh(d[:,2]/0.03)
    for S in 'LR':
        sg=1 if S=='L' else -1
        out=np.array([sg,0,0.])
        w=Wd[:,bi['upper_arm.'+S]]+0.45*Wd[:,bi['clavicle.'+S]]*sm(0.12,0.18,ax_)
        t,r,u=seg_frame(p,BP[bi['upper_arm.'+S]],BP[bi['forearm.'+S]])
        rn=r/np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-6)
        o=rn@out; fz=rn[:,2]
        g1=0.48*bell(t,0.50,0.34)+0.80*bell(t,0.10,0.17)*np.clip(o+0.45,0,1.4)+0.22*bell(t,0.55,0.25)*np.clip(fz,0,1)+0.12*bell(t,0.5,0.3)*np.clip(-fz,0,1)
        g1*=np.where(o<-0.35,0.42,1.0)
        g1*=sm(-0.2,0.05,t)*(1-sm(0.95,1.1,t))
        D+=w[:,None]*r*g1[:,None]
        w=Wd[:,bi['forearm.'+S]]
        t,r,u=seg_frame(p,BP[bi['forearm.'+S]],BP[bi['hand.'+S]])
        rn=r/np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-6)
        g2=(0.36*bell(t,0.24,0.40)+0.10*np.clip(rn@out,0,1)*bell(t,0.25,0.25))*(1-0.80*sm(0.75,1.0,t))
        D+=w[:,None]*r*g2[:,None]
        w=Wd[:,bi['thigh.'+S]]
        t,r,u=seg_frame(p,BP[bi['thigh.'+S]],BP[bi['shin.'+S]])
        D+=w[:,None]*r*(0.15*bell(t,0.45,0.35))[:,None]
        w=Wd[:,bi['shin.'+S]]
        t,r,u=seg_frame(p,BP[bi['shin.'+S]],BP[bi['foot.'+S]])
        rn=r/np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-6)
        back=np.clip(-rn[:,2],0,1); side=np.abs(rn[:,0])
        g3=(0.14+0.48*back+0.12*side)*bell(t,0.30,0.21)
        D+=w[:,None]*r*g3[:,None]
    return D
def dense(J,Wt):
    Wd=np.zeros((len(J),NB),np.float32)
    for c in range(4): np.add.at(Wd,(np.arange(len(J)),J[:,c].astype(int)),Wt[:,c])
    return Wd
def write(i,arr):
    a=g.accessors[i]; bv=g.bufferViews[a.bufferView]; off=bv.byteOffset+(a.byteOffset or 0)
    dt=np.dtype(CT[a.componentType]); n=arr.shape[1]; stride=bv.byteStride or dt.itemsize*n
    arr=arr.astype(dt)
    if stride==dt.itemsize*n: blob[off:off+arr.nbytes]=arr.tobytes()
    else:
        for k in range(len(arr)): blob[off+k*stride:off+k*stride+dt.itemsize*n]=arr[k].tobytes()
    if a.type=='VEC3' and a.componentType==5126 and a.max is not None: a.min=arr.min(0).tolist(); a.max=arr.max(0).tolist()
SKIP={'visual_head_hair_eyes'}
done=set(); stats={}
def rotm(axis,ang):
    axis=axis/np.linalg.norm(axis); K=np.array([[0,-axis[2],axis[1]],[axis[2],0,-axis[0]],[-axis[1],axis[0],0]])
    return np.eye(3)+math.sin(ang)*K+(1-math.cos(ang))*K@K
# abduction: subtree of upper_arm.X rotated about shoulder joint
def subtree(n):
    out=[n]; node=[i for i,nd in enumerate(g.nodes) if nd.name==n][0]
    for c in g.nodes[node].children or []: out+=subtree(g.nodes[c].name)
    return out
M=np.tile(np.eye(4),(NB,1,1))
for S,sg in (('L',1),('R',-1)):
    R=rotm(np.array([0,0,1.]),sg*ABD); pv=BP[bi['upper_arm.'+S]]
    T=np.eye(4); T[:3,:3]=R; T[:3,3]=pv-R@pv+np.array([sg*SH,0.004,0])
    for n in subtree('upper_arm.'+S):
        if n in bi: M[bi[n]]=T
for mi,m in enumerate(g.meshes):
    for p in m.primitives:
        key=p.attributes.POSITION
        if key in done: continue
        done.add(key)
        P,_,_=acc(g,blob,key); J,_,_=acc(g,blob,p.attributes.JOINTS_0); Wt,_,_=acc(g,blob,p.attributes.WEIGHTS_0)
        Wd=dense(J,Wt)
        N=acc(g,blob,p.attributes.NORMAL)[0] if p.attributes.NORMAL is not None else None
        Tg=acc(g,blob,p.attributes.TANGENT)[0] if p.attributes.TANGENT is not None else None
        if m.name in SKIP and p.material==7:
            Dp=field(P,Wd,'head'); e=1e-4; Jm=np.zeros((len(P),3,3))
            for k in range(3):
                dp=np.zeros(3); dp[k]=e; Jm[:,:,k]=(field(P+dp,Wd,'head')-field(P-dp,Wd,'head'))/(2*e)
            Jm+=np.eye(3); Ji=np.linalg.inv(Jm).transpose(0,2,1)
            if N is not None: N2=np.einsum('nij,nj->ni',Ji,N); N=N2/np.linalg.norm(N2,axis=1,keepdims=True)
            P=P+Dp
        if m.name not in SKIP:
            if m.name=='gear_white_pack' and p.material!=3:
                q=P.copy(); q[:,2]=np.maximum(q[:,2],-0.125); Dp=field(q,Wd); P2=P+Dp; Jm=None
            else:
                Dp=field(P,Wd); P2=P+Dp
                e=1e-4; Jm=np.zeros((len(P),3,3))
                for k in range(3):
                    dp=np.zeros(3); dp[k]=e; Jm[:,:,k]=(field(P+dp,Wd)-field(P-dp,Wd))/(2*e)
                Jm+=np.eye(3)
            if N is not None and Jm is not None:
                Ji=np.linalg.inv(Jm).transpose(0,2,1); N2=np.einsum('nij,nj->ni',Ji,N); N=N2/np.linalg.norm(N2,axis=1,keepdims=True)
            if Tg is not None and Jm is not None:
                t3=np.einsum('nij,nj->ni',Jm,Tg[:,:3]); t3-=N*np.sum(t3*N,1,keepdims=True); t3/=np.maximum(np.linalg.norm(t3,axis=1,keepdims=True),1e-8); Tg=np.concatenate([t3,Tg[:,3:]],1)
            P=P2
        # abduction LBS
        Mb=np.einsum('nb,bij->nij',Wd,M)
        if not np.allclose(Mb,np.eye(4)):
            P=np.einsum('nij,nj->ni',Mb[:,:3,:3],P)+Mb[:,:3,3]
            if N is not None: N=np.einsum('nij,nj->ni',Mb[:,:3,:3],N); N/=np.linalg.norm(N,axis=1,keepdims=True)
            if Tg is not None: t3=np.einsum('nij,nj->ni',Mb[:,:3,:3],Tg[:,:3]); Tg=np.concatenate([t3/np.linalg.norm(t3,axis=1,keepdims=True),Tg[:,3:]],1)
            for t in (p.targets or []):
                tp=t['POSITION'] if isinstance(t,dict) else t.POSITION
                Dt,_,_=acc(g,blob,tp); write(tp,np.einsum('nij,nj->ni',Mb[:,:3,:3],Dt))
        write(key,P)
        if N is not None: write(p.attributes.NORMAL,N)
        if Tg is not None: write(p.attributes.TANGENT,Tg)
        stats[m.name]=stats.get(m.name,0)+len(P)
# bones: new world = M @ W
BW2=np.einsum('bij,bjk->bik',M,BW)
open('stage1.json','w').write(json.dumps({'BW2':BW2.tolist(),'names':names}))
# update upper_arm local rotations
from scipy.spatial.transform import Rotation as Rr
nodeidx={nd.name:i for i,nd in enumerate(g.nodes)}
parent={c:i for i,nd in enumerate(g.nodes) for c in (nd.children or [])}
for S in ('LR' if (ABD or SH) else ''):
    n='upper_arm.'+S; ni=nodeidx[n]; pw=BW2[bi[g.nodes[parent[ni]].name]]
    loc=np.linalg.inv(pw)@BW2[bi[n]]
    g.nodes[ni].rotation=Rr.from_matrix(loc[:3,:3]).as_quat().tolist(); g.nodes[ni].translation=loc[:3,3].tolist()
ibm=np.linalg.inv(BW2).transpose(0,2,1).astype(np.float32)
if ABD or SH: write(g.skins[0].inverseBindMatrices,ibm.reshape(NB,16))
g.set_binary_blob(bytes(blob)); g.save(DST); print('ok',stats)
