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
def seg_frame(p,A,B):
    d=B-A; L=np.linalg.norm(d); u=d/L; t=((p-A)@u)/L; foot=A+np.outer(t*L,u); r=p-foot; return t,r,u
def field(p,Wd,mode=None):
    x,y,z=p[:,0],p[:,1],p[:,2]; D=np.zeros_like(p)
    wT=grp(Wd,['pelvis','spine.001','spine.002'])+0.7*grp(Wd,['clavicle.L','clavicle.R'])
    # torso width: V-taper (waist kept, lats/chest broad)
    s=1+0.03*sm(0.98,1.10,y)+0.29*sm(1.12,1.32,y)
    s=1+(s-1)*(1-sm(1.40,1.465,y))
    dx=np.sign(x)*np.minimum(np.abs(x)*(s-1),0.05)*(1-sm(0.13,0.19,np.abs(x)))
    front=z>ZC
    sf=1+0.24*sm(1.18,1.33,y)*(1-sm(1.43,1.49,y)) - 0.05*bell(y,1.10,0.05)
    sb=1+0.13*sm(1.15,1.30,y)*(1-sm(1.44,1.50,y))
    sz=np.where(front,sf,sb)
    dz=(z-ZC)*(sz-1)
    pec=bell(np.abs(x),0.07,0.06)*bell(y,1.36,0.05)*front
    dz+=0.008*pec; dx+=np.sign(x)*0.006*pec
    trap=bell(np.abs(x),0.105,0.045)*bell(y,1.47,0.03)*sm(0.05,0.08,np.abs(x))
    dy=0.010*trap
    D+=wT[:,None]*np.stack([dx,dy,dz],1)
    wS=grp(Wd,['pelvis','spine.001','spine.002','clavicle.L','clavicle.R'])
    D[:,0]+=wS*np.sign(x)*SH*sm(0.05,0.16,np.abs(x))*bell(y,1.45,0.075)
    D[:,1]+=wS*0.004*sm(0.05,0.16,np.abs(x))*bell(y,1.45,0.075)
    for S in 'LR':
        sg=1 if S=='L' else -1
        out=np.array([sg,0,0.])
        # upper arm
        w=Wd[:,bi['upper_arm.'+S]]+0.35*Wd[:,bi['clavicle.'+S]]*sm(0.12,0.18,np.abs(x))
        t,r,u=seg_frame(p,BP[bi['upper_arm.'+S]],BP[bi['forearm.'+S]])
        rn=r/np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-6)
        o=rn@out; fz=rn[:,2]
        g1=0.30*bell(t,0.50,0.32)+0.46*bell(t,0.12,0.17)*np.clip(o+0.4,0,1.3)+0.12*bell(t,0.55,0.25)*np.clip(fz,0,1)
        g1*=np.where(o<-0.3,0.45,1.0)   # less growth toward the ribs
        g1*=sm(-0.15,0.05,t)*(1-sm(0.95,1.08,t))+0.0
        D+=(w*1)[:,None]*r*g1[:,None]
        # forearm
        w=Wd[:,bi['forearm.'+S]]
        t,r,u=seg_frame(p,BP[bi['forearm.'+S]],BP[bi['hand.'+S]])
        rn=r/np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-6)
        g2=(0.27*bell(t,0.25,0.38)+0.08*np.clip(rn@out,0,1)*bell(t,0.25,0.25))*(1-0.85*sm(0.75,1.0,t))
        D+=w[:,None]*r*g2[:,None]
        # thigh (under kilt)
        w=Wd[:,bi['thigh.'+S]]
        t,r,u=seg_frame(p,BP[bi['thigh.'+S]],BP[bi['shin.'+S]])
        D+=w[:,None]*r*(0.10*bell(t,0.45,0.35))[:,None]
        # calf
        w=Wd[:,bi['shin.'+S]]
        t,r,u=seg_frame(p,BP[bi['shin.'+S]],BP[bi['foot.'+S]])
        rn=r/np.maximum(np.linalg.norm(r,axis=1,keepdims=True),1e-6)
        back=np.clip(-rn[:,2],0,1); side=np.abs(rn[:,0])
        g3=(0.10+0.34*back+0.08*side)*bell(t,0.30,0.20)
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
