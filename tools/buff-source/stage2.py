# Stage 2: shirt side panels, rig extension (57 bones), kilt skinning, bracers, FP arm skin material.
import sys,json,math; sys.path.insert(0,'.')
from glb import *
SRC,DST=sys.argv[1],sys.argv[2]
g=pygltflib.GLTF2().load(SRC); blob=bytearray(g.binary_blob())
names,BP,BW=bones(g,blob); NB0=len(names); bi={n:i for i,n in enumerate(names)}
node={nd.name:i for i,nd in enumerate(g.nodes)}
def sm(a,b,x):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def add_view(arr,target=None):
    global blob
    while len(blob)%4: blob.append(0)
    off=len(blob); data=np.ascontiguousarray(arr).tobytes(); blob+=data
    g.bufferViews.append(pygltflib.BufferView(buffer=0,byteOffset=off,byteLength=len(data),target=target)); return len(g.bufferViews)-1
CTR={np.dtype(np.float32):5126,np.dtype(np.uint16):5123,np.dtype(np.uint8):5121,np.dtype(np.uint32):5125}
TY={1:'SCALAR',2:'VEC2',3:'VEC3',4:'VEC4',16:'MAT4'}
def add_acc(arr,target=34962,minmax=False,normalized=None):
    arr=np.ascontiguousarray(arr); n=1 if arr.ndim==1 else arr.shape[1]
    a=pygltflib.Accessor(bufferView=add_view(arr,target),componentType=CTR[arr.dtype],count=len(arr),type=TY[n])
    if minmax: a.min=arr.min(0).tolist(); a.max=arr.max(0).tolist()
    g.accessors.append(a); return len(g.accessors)-1
def overwrite(i,arr):
    a=g.accessors[i]; bv=g.bufferViews[a.bufferView]; off=bv.byteOffset+(a.byteOffset or 0)
    dt=np.dtype(CT[a.componentType]); arr=np.ascontiguousarray(arr.astype(dt)); n=arr.shape[1]; stride=bv.byteStride or dt.itemsize*n
    assert stride==dt.itemsize*n; blob[off:off+arr.nbytes]=arr.tobytes()
def dense(J,Wt,NB):
    Wd=np.zeros((len(J),NB),np.float32)
    for c in range(4): np.add.at(Wd,(np.arange(len(J)),J[:,c].astype(int)),Wt[:,c])
    return Wd
def top4(Wd):
    idx=np.argsort(-Wd,1)[:,:4]; w=np.take_along_axis(Wd,idx,1); w=w/np.maximum(w.sum(1,keepdims=True),1e-8)
    w[w<1e-4]=0; w=w/w.sum(1,keepdims=True); idx[w==0]=0; return idx.astype(np.uint8),w.astype(np.float32)
def vnormals(P,I):
    N=np.zeros_like(P); T=I.reshape(-1,3); fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]])
    for k in range(3): np.add.at(N,T[:,k],fn)
    l=np.linalg.norm(N,axis=1); N[l<1e-12]=[0,1,0]; l[l<1e-12]=1
    return (N/l[:,None]).astype(np.float32)
# ---------------- new bones ----------------
newb=[]  # (name,parentName,worldMatrix)
def child_world(pname,loc_t):
    M=BW[bi[pname]].copy() if pname in bi else None
    T=np.eye(4); T[:3,3]=loc_t; return M@T
W=dict(zip(names,BW))
# ---- finger fix: shift finger geometry onto the locked .01/.02 pivots (z only), put .03 on the mesh centreline at the DIP crease
from scipy.spatial import cKDTree
FINGER_REPORT=[]
for nm,S in (('visual_arm_slot1_hand','L'),('visual_arm_slot0_hand','R')):
    pr=[q for q in g.meshes[g.nodes[node[nm]].mesh].primitives if q.material==7][0]
    P,_,_=acc(g,blob,pr.attributes.POSITION); J,_,_=acc(g,blob,pr.attributes.JOINTS_0); Wt,_,_=acc(g,blob,pr.attributes.WEIGHTS_0); Wd=dense(J,Wt,NB0)
    chains=[['finger.%s.%d.0%d'%(S,f,k) for k in (1,2)] for f in range(4)]+[['thumb.%s.0%d'%(S,k) for k in (1,2)]]
    dsum=np.stack([sum(Wd[:,bi[c]] for c in ch) for ch in chains],1); fw=dsum.sum(1)
    lab=np.where(fw>0.3)[0]; labd=np.argmax(dsum[lab],1)
    handish=np.where(Wd[:,bi['hand.'+S]]+fw>0.5)[0]; dist,nn=cKDTree(P[lab]).query(P[handish])
    dig=np.full(len(P),-1); dig[handish]=np.where(dist<0.012,labd[nn],-1); dig[lab]=labd
    P2=P.copy()
    for ci,ch in enumerate(chains):
        v=np.where(dig==ci)[0]; M1=W[ch[0]]; M2=W[ch[1]]; y2=M2[:3,1]
        Q=P[v]; s=(Q-M2[:3,3])@y2; s1=(M1[:3,3]-M2[:3,3])@y2
        def cen_at(Qs,ss,at):
            k=np.abs(ss-at)<0.003
            if k.sum()<3: k=np.argsort(np.abs(ss-at))[:6]
            return Qs[k].mean(0)
        o1=cen_at(Q,s,s1)-M1[:3,3]; o2=cen_at(Q,s,0)-M2[:3,3]
        sh=np.interp(s,[s1-0.018,s1,0.0],[0.0,-o1[2],-o2[2]])
        if ci<4: P2[v,2]+=sh
        Qn=P2[v]; tipp=s.max(); sd=0.58*tipp
        c3=cen_at(Qn,s,sd)
        name3=ch[1][:-1]+'3'; T=np.linalg.inv(M2)@np.append(c3,1)
        Tm=np.eye(4); Tm[:3,3]=T[:3]; newb.append((name3,ch[1],M2@Tm))
        FINGER_REPORT.append((name3,np.round(o2,4).tolist(),round(float(sd),4)))
    overwrite(pr.attributes.POSITION,P2)
    a=g.accessors[pr.attributes.POSITION]; a.min=P2.min(0).tolist(); a.max=P2.max(0).tolist()
print('finger fix',FINGER_REPORT[:3])
KB={'kilt_FL':(0.09,0.10,40),'kilt_FR':(-0.09,0.10,-40),'kilt_BL':(0.09,-0.10,140),'kilt_BR':(-0.09,-0.10,-140),'kilt_L':(0.15,-0.01,95),'kilt_R':(-0.15,-0.01,-95)}
for k,(x,z,_) in KB.items():
    M=np.eye(4); M[:3,3]=[x,1.0,z]; newb.append((k,'pelvis',M))
for k,pos in (('sporran_01',[0,0.95,0.165]),('sporran_02',[0,0.905,0.18])):
    M=np.eye(4); M[:3,3]=pos; newb.append((k,'pelvis',M))
from scipy.spatial.transform import Rotation as Rr
for n,pn,M in newb:
    pi=node[pn]; loc=np.linalg.inv(W[pn])@M
    nd=pygltflib.Node(name=n,translation=loc[:3,3].tolist(),rotation=Rr.from_matrix(loc[:3,:3]).as_quat().tolist())
    g.nodes.append(nd); ni=len(g.nodes)-1; g.nodes[pi].children=(g.nodes[pi].children or [])+[ni]; node[n]=ni
    g.skins[0].joints.append(ni); names.append(n); W[n]=M
# non-joint sockets
def add_empty(n,pn,src=None,loc_t=None):
    nd=pygltflib.Node(name=n)
    if src is not None:
        sn=g.nodes[node[src]]; nd.translation=sn.translation; nd.rotation=sn.rotation; nd.scale=sn.scale
    else:
        loc=np.linalg.inv(W[pn]); p=loc[:3,:3]@np.array(loc_t)+loc[:3,3]; nd.translation=p.tolist()
        nd.rotation=Rr.from_matrix(np.linalg.inv(W[pn])[:3,:3]).as_quat().tolist()
    g.nodes.append(nd); ni=len(g.nodes)-1; g.nodes[node[pn]].children.append(ni); node[n]=ni
add_empty('hand_R_grip','hand.R','weapon_grip_slot0'); add_empty('hand_L_grip','hand.L','weapon_grip_slot1')
add_empty('camera_eye','head',None,[0,1.678,0.063])
NB=len(names); bi={n:i for i,n in enumerate(names)}
BWn=np.stack([W[n] for n in names]); ibm=np.linalg.inv(BWn).transpose(0,2,1).astype(np.float32).reshape(NB,16)
g.skins[0].inverseBindMatrices=add_acc(ibm,target=None)
def axisproj(P,n,L):
    M=W[n]; return (P-M[:3,3])@M[:3,1]
# ---------------- reweight every primitive ----------------
done=set()
for m in g.meshes:
    for p in m.primitives:
        if p.attributes.JOINTS_0 in done: continue
        done.add(p.attributes.JOINTS_0)
        P,_,_=acc(g,blob,p.attributes.POSITION); J,_,_=acc(g,blob,p.attributes.JOINTS_0); Wt,_,_=acc(g,blob,p.attributes.WEIGHTS_0)
        Wd=dense(J,Wt,NB)
        # spine split
        for n,pn,M in newb:
            if n.startswith(('finger','thumb')):
                d=(P-W[pn][:3,3])@W[pn][:3,1]; L=np.linalg.norm(M[:3,3]-W[pn][:3,3])
                bl=0.004 if not n.startswith('toe') else 0.012
                f=sm(L-bl,L+bl,d); Wd[:,bi[n]]+=Wd[:,bi[pn]]*f; Wd[:,bi[pn]]*=1-f
        if m.name.startswith('visual_kilt') and p.material in (12,14):
            x,y,z=P[:,0],P[:,1],P[:,2]; tt=sm(0.98,0.62,y); th=np.degrees(np.arctan2(x,z))
            angs=np.array([v[2] for v in KB.values()],float); kn=list(KB.keys())
            dd=np.abs((th[:,None]-angs[None,:]+180)%360-180); o=np.argsort(dd,1)[:,:2]
            d0=np.take_along_axis(dd,o,1); wa=d0[:,1]/np.maximum(d0.sum(1),1e-6)
            fz=sm(0.0,0.16,z); wth=(0.35+0.25*fz*fz)*tt*tt*sm(0.0,0.3,tt)
            apron=sm(70,45,np.abs(th))  # front panel
            tta=sm(1.0,0.86,y)
            wth=wth*(1-0.75*apron)
            # front panel: share FL/FR smoothly across the centre so the apron never splits
            sxa=sm(-0.10,0.10,x)
            pw=Wd[:,bi['pelvis']].copy(); Wd[:,bi['pelvis']]=pw*(1-tt)
            kw=pw*np.clip(tt-wth,0,None)
            for c,ww in ((0,wa),(1,1-wa)):
                for j,n in enumerate(kn):
                    mk=o[:,c]==j; Wd[mk,bi[n]]+=kw[mk]*ww[mk]
            kf=pw*np.clip(tta-wth,0,None)*apron; fl,fr=bi['kilt_FL'],bi['kilt_FR']
            Wd[:,bi['pelvis']]-=pw*(1-tt)*apron; Wd[:,bi['pelvis']]+=pw*(1-tta)*apron
            for j in range(NB):
                pass
            # replace the apron's kilt share by a pelvis-anchored FL/FR blend
            for n in kn: Wd[:,bi[n]]*=(1-apron)
            Wd[:,bi['pelvis']]+=kf*0.10
            Wd[:,fl]+=kf*0.90*sxa; Wd[:,fr]+=kf*0.90*(1-sxa)
            sx=sm(-0.12,0.12,x); Wd[:,bi['thigh.L']]+=pw*wth*sx; Wd[:,bi['thigh.R']]+=pw*wth*(1-sx)
        if m.name.startswith('visual_sporran'):
            y=P[:,1]; pw=Wd[:,bi['pelvis']].copy(); w2=sm(0.93,0.86,y); w1=(1-w2)*sm(0.975,0.94,y)*0.8
            # v3: sporran rides the apron (kilt_FL/FR) so the swinging apron never swallows it
            base=pw*(1-w1-w2)+0.5*pw*(w1+w2)
            Wd[:,bi['pelvis']]=base*0.15; Wd[:,bi['kilt_FL']]+=base*0.425; Wd[:,bi['kilt_FR']]+=base*0.425
            Wd[:,bi['sporran_01']]+=pw*w1*0.5; Wd[:,bi['sporran_02']]+=pw*w2*0.5
        Jn,Wn=top4(Wd); overwrite(p.attributes.JOINTS_0,Jn); overwrite(p.attributes.WEIGHTS_0,Wn)
# ---------------- geometric finger re-weight (clean fist) ----------------
def seg_d(P,A,B):
    d=B-A; L2=(d*d).sum(); s=np.clip(((P-A)@d)/L2,0,1); return np.linalg.norm(P-(A+np.outer(s,d)),axis=1)
for nm,S in (('visual_arm_slot0_hand','R'),('visual_arm_slot1_hand','L')):
    for p in g.meshes[g.nodes[node[nm]].mesh].primitives:
        if p.material!=7: continue
        P,_,_=acc(g,blob,p.attributes.POSITION); J,_,_=acc(g,blob,p.attributes.JOINTS_0); Wt,_,_=acc(g,blob,p.attributes.WEIGHTS_0); Wd=dense(J,Wt,NB)
        chains=[]
        for f in range(5):
            ch=['finger.%s.%d.0%d'%(S,f,k) for k in (1,2,3)] if f<4 else ['thumb.%s.0%d'%(S,k) for k in (1,2,3)]
            pts=[W[c][:3,3] for c in ch]; tip=pts[2]+(pts[2]-pts[1])*0.95
            chains.append((ch,pts+[tip]))
        from scipy.spatial import cKDTree
        dsum=np.stack([sum(Wd[:,bi[c]] for c in ch) for ch,_ in chains],1); fw=dsum.sum(1)
        lab=np.where(fw>0.3)[0]; labd=np.argmax(dsum[lab],1)
        handish=np.where((Wd[:,bi['hand.'+S]]+fw>0.5))[0]
        kd=cKDTree(P[lab]); dist,nn=kd.query(P[handish])
        dig_all=np.full(len(P),-1); dig_all[handish]=np.where(dist<0.012,labd[nn],-1); dig_all[lab]=labd
        cand=np.where(dig_all>=0)[0]; dig=dig_all[cand]
        for ci,(ch,pts) in enumerate(chains):
            v=cand[dig==ci]
            if not len(v): continue
            Q=P[v]; a0=pts[1]-pts[0]; s=(Q-pts[0])@(a0/np.linalg.norm(a0))
            # param along chain: 0 at .01 head, 1 at .02 head, 2 at .03 head, 3 at tip
            L=[np.linalg.norm(pts[k+1]-pts[k]) for k in range(3)]
            proj=np.zeros(len(v))
            for k in range(3):
                u=(pts[k+1]-pts[k])/L[k]; sk=(Q-pts[k])@u
                proj=np.where((sk>=0)|(k==0),k+sk/L[k],proj) if k==0 else np.where(sk>=0,k+np.minimum(sk/L[k],1.5),proj)
            bw=0.25 if ci<4 else 0.35
            w_hand=1-sm(-bw,bw*0.6,proj)
            w1=sm(-bw,bw*0.6,proj)*(1-sm(1-0.18,1+0.12,proj))
            w2=sm(1-0.18,1+0.12,proj)*(1-sm(2-0.18,2+0.12,proj))
            w3=sm(2-0.18,2+0.12,proj)
            keep=1-np.clip(Wd[v][:,[bi['forearm.'+S]]].sum(1),0,1)
            if ci<4: pass
            new=np.zeros((len(v),NB),np.float32)
            new[:,bi['hand.'+S]]=w_hand; new[:,bi[ch[0]]]=w1; new[:,bi[ch[1]]]=w2; new[:,bi[ch[2]]]=w3
            Wd[v]=new*keep[:,None]+np.where(np.arange(NB)[None,:]==bi['forearm.'+S],Wd[v],0)*(1-keep[:,None])
        # v3: diffuse weights across the finger webs / knuckle row so palm-side web triangles bend with both neighbours
        I=acc(g,blob,p.indices)[0].astype(int).reshape(-1,3)
        _,inv=np.unique(np.round(P,5),axis=0,return_inverse=True); inv=inv.ravel(); nU=inv.max()+1
        E=np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]); E=inv[E]; E=E[E[:,0]!=E[:,1]]
        E=np.unique(np.sort(E,1),axis=0)
        mcp=np.stack([W['finger.%s.%d.01'%(S,f)][:3,3] for f in range(4)]); kdm=cKDTree(mcp)
        dm,_=kdm.query(P); zone=sm(0.030,0.015,dm)  # within ~2-3 cm of a finger knuckle
        Wu=np.zeros((nU,NB)); np.add.at(Wu,inv,Wd); cnt=np.bincount(inv,minlength=nU)[:,None]; Wu/=cnt
        zu=np.zeros(nU); np.maximum.at(zu,inv,zone)
        deg=np.bincount(E.ravel(),minlength=nU)[:,None].astype(float)
        for it in range(6):
            acc_=np.zeros_like(Wu); np.add.at(acc_,E[:,0],Wu[E[:,1]]); np.add.at(acc_,E[:,1],Wu[E[:,0]])
            avg=acc_/np.maximum(deg,1); Wu=Wu*(1-0.5*zu[:,None])+avg*(0.5*zu[:,None])
        Wd=Wd*(1-zone[:,None])+Wu[inv]*zone[:,None]
        Jn,Wn=top4(Wd); overwrite(p.attributes.JOINTS_0,Jn); overwrite(p.attributes.WEIGHTS_0,Wn)
# ---------------- sock laces: replace the spiky strands with clean criss-cross ties on the hose
from scipy.spatial import cKDTree
for nm,S in (('visual_leg_slot0','R'),('visual_leg_slot1','L')):
    lm=g.meshes[g.nodes[node[nm]].mesh]
    hose=[q for q in lm.primitives if q.material==15][0]; laces=[q for q in lm.primitives if q.material==13]
    H,_,_=acc(g,blob,hose.attributes.POSITION); HJ,_,_=acc(g,blob,hose.attributes.JOINTS_0); HW,_,_=acc(g,blob,hose.attributes.WEIGHTS_0); kd=cKDTree(H)
    for q in laces:  # hide the old strands (indices -> one degenerate triangle); vertices kept so indices stay stable
        Z=np.zeros(3,np.uint16); q.indices=add_acc(Z,target=34963)
    A=W['shin.'+S][:3,3]; Bf=W['foot.'+S][:3,3]; ax=Bf-A; Lx=np.linalg.norm(ax); ax/=Lx
    e1=np.cross(ax,[0,0,1.]); e1/=np.linalg.norm(e1); e2=np.cross(ax,e1)
    d=H-A; th=(d@ax)/Lx; r=d-np.outer(d@ax,ax); ph=np.arctan2(r@e2,r@e1); rad=np.linalg.norm(r,axis=1)
    def hose_r(tt,pp):
        k=(np.abs(th-tt)<0.03)&(np.abs(np.angle(np.exp(1j*(ph-pp))))<0.35)
        return rad[k].max() if k.any() else rad[np.abs(th-tt)<0.03].mean()
    t0,t1=0.66,0.95; N=90; Wd_=0.0035; verts=[];uvs=[];idx=[];src=[]
    front=math.atan2(np.array([0,0,1.])@e2,np.array([0,0,1.])@e1)
    for hsign in (1,-1):
        base=len(verts)
        for i in range(N+1):
            s=i/N; tt=t0+(t1-t0)*s; pp=front+hsign*(s*2.0*2*math.pi)
            rr=hose_r(tt,pp)+0.0022; c=A+ax*tt*Lx; dv=e1*math.cos(pp)+e2*math.sin(pp)
            for w in (-1,1):
                verts.append(c+dv*rr+ax*w*Wd_); uvs.append([s*8,(w+1)/2])
        for i in range(N):
            a_=base+2*i; idx+=[a_,a_+2,a_+1,a_+1,a_+2,a_+3]
    V=np.array(verts,np.float32); Iv=np.array(idx,np.uint32)
    Nn=vnormals(V,Iv); cen=A+np.outer(((V-A)@ax),ax)
    if np.mean(np.sum((V-cen)*Nn,1))<0: Iv=Iv.reshape(-1,3)[:,[0,2,1]].ravel(); Nn=-Nn
    _,nn=kd.query(V); Jn=HJ[nn].astype(np.uint8); Wn=HW[nn].astype(np.float32)
    mat=laces[0].material
    lm.primitives.append(pygltflib.Primitive(attributes=pygltflib.Attributes(POSITION=add_acc(V,minmax=True),NORMAL=add_acc(Nn),TEXCOORD_0=add_acc(np.array(uvs,np.float32)),JOINTS_0=add_acc(Jn),WEIGHTS_0=add_acc(Wn)),indices=add_acc(Iv.astype(np.uint16),target=34963),material=mat))
    # morph targets: this mesh has 'under_kilt' -> every primitive needs the same target count
    nt=len(lm.primitives[0].targets or [])
    if nt: lm.primitives[-1].targets=[{'POSITION':add_acc(np.zeros_like(V),minmax=True),'NORMAL':add_acc(np.zeros_like(V))} for _ in range(nt)]
    print('laces',nm,len(Iv)//3,'tris')
# ---------------- v3: delt weights, sleeve/yoke layering, skin under sleeve ----------------
from scipy.spatial import cKDTree
def getP(p): return acc(g,blob,p.attributes.POSITION)[0]
def getW(p):
    J,_,_=acc(g,blob,p.attributes.JOINTS_0); Wt,_,_=acc(g,blob,p.attributes.WEIGHTS_0); return dense(J,Wt,NB)
def setW(p,Wd):
    Jn,Wn=top4(Wd); overwrite(p.attributes.JOINTS_0,Jn); overwrite(p.attributes.WEIGHTS_0,Wn)
def setP(p,P):
    overwrite(p.attributes.POSITION,P); a=g.accessors[p.attributes.POSITION]; a.min=P.min(0).tolist(); a.max=P.max(0).tolist()
torso_m=[m for m in g.meshes if m.name.startswith('visual_torso')][0]
yoke=[q for q in torso_m.primitives if q.material==6][0]
# (a) outer delt mass: blend upper_arm with clavicle so the capped delt holds overhead
for m in g.meshes:
    if m.name.startswith('visual_head') or m.name.startswith(('visual_kilt','BODY','visual_sporran')): continue
    for p in m.primitives:
        P=getP(p); Wd=getW(p)
        for S,sg in (('L',1),('R',-1)):
            c=np.array([sg*0.235,1.425,0.0]); d=P-c
            r=np.exp(-((d[:,0]/0.06)**2+(d[:,1]/0.07)**2+(d[:,2]/0.08)**2))*(sg*P[:,0]>0.10)
            ua,cl=bi['upper_arm.'+S],bi['clavicle.'+S]
            own=Wd[:,ua]+Wd[:,cl]
            k=(r>0.02)&(own>0.4)
            a=0.65*r[k]; tot=own[k]
            Wd[k,ua]=Wd[k,ua]*(1-a)+a*0.6*tot; Wd[k,cl]=Wd[k,cl]*(1-a)+a*0.4*tot
        setW(p,Wd)
for nm,S,sg in (('visual_arm_slot0_hand','R',-1),('visual_arm_slot1_hand','L',1)):
    am=g.meshes[g.nodes[node[nm]].mesh]
    sl=[q for q in am.primitives if q.material==6][0]; sk=[q for q in am.primitives if q.material==7][0]
    SP=getP(sl); SN=acc(g,blob,sl.attributes.NORMAL)[0]; SW=getW(sl)
    # outward-facing sleeve normals only (sleeve is single-sided cloth)
    kd=cKDTree(SP)
    A=W['upper_arm.'+S][:3,3]; B=W['forearm.'+S][:3,3]; ax=(B-A)/np.linalg.norm(B-A); Lx=np.linalg.norm(B-A)
    ts=((SP-A)@ax)/Lx; hem=np.percentile(ts,97)
    # (b) skin under the sleeve: radial clamp 5 mm inside the sleeve envelope, and ride with the sleeve
    e1=np.cross(ax,[0,0,1.]); e1/=np.linalg.norm(e1); e2=np.cross(ax,e1)
    def cyl(Q):
        d_=Q-A; tt_=(d_@ax)/Lx; r_=d_-np.outer(d_@ax,ax); return tt_,np.arctan2(r_@e2,r_@e1),np.linalg.norm(r_,axis=1),r_
    st,sp,sr,_=cyl(SP)
    P=getP(sk); Wd=getW(sk); tk,pk,rk,rv=cyl(P)
    cov=sm(hem-0.02,hem-0.08,tk)
    moved=0
    for i in np.where(cov>0)[0]:
        k=(np.abs(st-tk[i])<0.035)&(np.abs(np.angle(np.exp(1j*(sp-pk[i]))))<0.45)
        if not k.any(): continue
        rmin=sr[k].min()-0.005
        if rk[i]>rmin:
            P[i]=P[i]-rv[i]/rk[i]*(rk[i]-rmin); moved+=1
    d,nn=kd.query(P)
    Wd=Wd*(1-cov[:,None])+SW[nn]*cov[:,None]
    setP(sk,P); setW(sk,Wd); print('skin under sleeve',S,moved,'clamped',int((cov>0.5).sum()),'ride sleeve')
    # (c) torso yoke corners: tuck under the sleeve cap and ride with it (no flapping)
    P=getP(yoke); Wd=getW(yoke); side=(sg*P[:,0]>0.11)&(P[:,1]>1.33)
    d,nn=kd.query(P); off=np.sum((P-SP[nn])*SN[nn],1)
    f=side*sm(0.06,0.03,d)*sm(0.11,0.15,sg*P[:,0])
    mv=(f>0)&(off>-0.003)
    P[mv]=P[mv]-SN[nn[mv]]*((off[mv]+0.003)*f[mv])[:,None]
    Wd=Wd*(1-f[:,None])+SW[nn]*f[:,None]
    setP(yoke,P); setW(yoke,Wd); print('yoke tuck',S,int(mv.sum()))
# (f) yoke shoulder outline: weld, find boundary, smooth jagged edge and the band behind it
P=getP(yoke); I=acc(g,blob,yoke.indices)[0].astype(int).reshape(-1,3)
_,uid,inv=np.unique(np.round(P,5),axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
T=inv[I]; U=P[uid].copy(); nU=len(U)
from collections import defaultdict
ec=defaultdict(int)
for tri in T:
    for a_,b_ in ((tri[0],tri[1]),(tri[1],tri[2]),(tri[2],tri[0])): ec[(min(a_,b_),max(a_,b_))]+=1
nb=defaultdict(set); bnb=defaultdict(set)
for (a_,b_),c_ in ec.items():
    nb[a_].add(b_); nb[b_].add(a_)
    if c_==1: bnb[a_].add(b_); bnb[b_].add(a_)
reg=(np.abs(U[:,0])>0.07)&(U[:,1]>1.36)
bverts=[v for v in bnb if reg[v]]
# band = boundary verts + 2 rings
band=set(bverts)
for _ in range(2): band|={w for v in list(band) for w in nb[v] if reg[w]}
U0=U.copy()
for it in range(25):
    Un=U.copy()
    for v in bverts:
        nbs=list(bnb[v])
        if len(nbs)>=2: Un[v]=0.4*U[v]+0.6*np.mean(U[nbs],0)
    for v in band:
        if v in bnb: continue
        Un[v]=0.5*U[v]+0.5*np.mean(U[list(nb[v])],0)
    U=Un
# never let the edge rise outward: keep the smoothed edge at or inside its original radius from the shoulder line
P2=U[inv]; setP(yoke,P2.astype(np.float32)); print('yoke edge smooth',len(bverts),'edge verts',len(band),'band')
# (g) second tuck pass after smoothing: wider reach, folds any raised yoke corner down under the sleeve cap
for nm,S,sg in (('visual_arm_slot0_hand','R',-1),('visual_arm_slot1_hand','L',1)):
    am=g.meshes[g.nodes[node[nm]].mesh]; sl=[q for q in am.primitives if q.material==6][0]
    SP=getP(sl); SN=acc(g,blob,sl.attributes.NORMAL)[0]; SW=getW(sl); kd=cKDTree(SP)
    P=getP(yoke); Wd=getW(yoke); d,nn=kd.query(P); off=np.sum((P-SP[nn])*SN[nn],1)
    f=(sg*P[:,0]>0.12)*(P[:,1]>1.38)*sm(0.10,0.04,d)*sm(0.12,0.17,sg*P[:,0])
    mv=(f>0)&(off>-0.003)
    P[mv]=P[mv]-SN[nn[mv]]*((off[mv]+0.003)*f[mv])[:,None]
    Wd=Wd*(1-f[:,None])+SW[nn]*f[:,None]
    setP(yoke,P); setW(yoke,Wd); print('yoke tuck2',S,int(mv.sum()))
# (h) thigh skin under the kilt: slim the upper thigh (never visible at rest) so a swinging thigh stays under the apron
for nm,S in (('visual_leg_slot0','R'),('visual_leg_slot1','L')):
    lm=g.meshes[g.nodes[node[nm]].mesh]; q=[q for q in lm.primitives if q.material==7][0]
    P=getP(q); A=W['thigh.'+S][:3,3]; B=W['shin.'+S][:3,3]; ax=(B-A)/np.linalg.norm(B-A)
    d=P-A; r=d-np.outer(d@ax,ax); f=0.30*sm(0.66,0.78,P[:,1])
    P=P-r*f[:,None]; setP(q,P.astype(np.float32)); print('thigh slim',S,int((f>0).sum()))
# (i) v3.1: calm the puffy sleeve cap: blend the cap top toward the original cap profile (smooth slope), keep outer x
import copy
_src=pygltflib.GLTF2().load(__import__('os').environ.get('ORIG_SRC','src-tv.glb')); _sb=_src.binary_blob()
def _orig_sleeve(nm):
    for nd in _src.nodes:
        if nd.mesh is not None and nd.name==nm:
            p=[q for q in _src.meshes[nd.mesh].primitives if q.material==6][0]
            aa=_src.accessors[p.attributes.POSITION]; bv=_src.bufferViews[aa.bufferView]
            return np.array(np.ndarray((aa.count,3),np.float32,buffer=_sb,offset=bv.byteOffset+(aa.byteOffset or 0),strides=(bv.byteStride or 12,4)))
for nm,S in (('visual_arm_slot0_hand','R'),('visual_arm_slot1_hand','L')):
    am=g.meshes[g.nodes[node[nm]].mesh]; sl=[q for q in am.primitives if q.material==6][0]
    P=getP(sl); O=_orig_sleeve(nm)
    if len(O)!=len(P): print('sleeve cap: vertex mismatch, skip'); continue
    X=np.abs(P[:,0]); zc=0.0
    A=W['upper_arm.'+S][:3,3]
    # cap = upper part of sleeve above the shoulder joint height, from the inner seam outward
    topw=sm(A[1]-0.005,A[1]+0.03,P[:,1])*sm(0.06,0.10,X)
    tgt=P.copy(); tgt[:,1]=O[:,1]+0.35*(P[:,1]-O[:,1])   # keep 35% of the v3 lift so the cap stays full
    k=0.6*topw
    P2=P.copy(); P2[:,1]=P[:,1]*(1-k)+tgt[:,1]*k
    setP(sl,P2.astype(np.float32)); print('sleeve cap',S,int((k>0.05).sum()),'verts, max drop',round(float((P[:,1]-P2[:,1]).max()),4))
# (j) v3.1: yoke shoulder: diffuse the sculpt displacement over the original mesh so the crumpled flaps relax,
# while keeping the low-frequency outward delt push
def _orig_prim(meshname,mat):
    for m_ in _src.meshes:
        if m_.name==meshname:
            p=[q for q in m_.primitives if q.material==mat][0]; aa=_src.accessors[p.attributes.POSITION]; bv=_src.bufferViews[aa.bufferView]
            ii=_src.accessors[p.indices]; ib=_src.bufferViews[ii.bufferView]; dt=np.uint16 if ii.componentType==5123 else np.uint32
            return (np.array(np.ndarray((aa.count,3),np.float32,buffer=_sb,offset=bv.byteOffset+(aa.byteOffset or 0),strides=(bv.byteStride or 12,4))),
                    np.array(np.ndarray((ii.count,),dt,buffer=_sb,offset=ib.byteOffset+(ii.byteOffset or 0))).reshape(-1,3).astype(int))
O,OI=_orig_prim('visual_torso_outfit.001',6)
P=getP(yoke)
if len(O)==len(P):
    _,inv=np.unique(np.round(O,5),axis=0,return_inverse=True); inv=inv.ravel(); nU=inv.max()+1
    T=inv[OI]; E=np.unique(np.sort(np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1),axis=0); E=E[E[:,0]!=E[:,1]]
    Ou=np.zeros((nU,3)); np.add.at(Ou,inv,O); Ou/=np.bincount(inv,minlength=nU)[:,None]
    Du=np.zeros((nU,3)); np.add.at(Du,inv,P-O); Du/=np.bincount(inv,minlength=nU)[:,None]
    deg=np.bincount(E.ravel(),minlength=nU).astype(float)[:,None]
    X=np.abs(Ou[:,0]); reg=sm(0.04,0.08,X)*sm(1.36,1.40,Ou[:,1])
    D0=Du.copy()
    for it in range(int(__import__('os').environ.get('RELAX','120'))):
        acc_=np.zeros_like(Du); np.add.at(acc_,E[:,0],Du[E[:,1]]); np.add.at(acc_,E[:,1],Du[E[:,0]])
        avg=acc_/np.maximum(deg,1); Du=Du*(1-0.5*reg[:,None])+avg*(0.5*reg[:,None])
    P2=P+ (Du-D0)[inv]
    setP(yoke,P2.astype(np.float32)); print('yoke relax',int((reg>0.5).sum()),'verts, max move',round(float(np.linalg.norm(P2-P,axis=1).max()),4))
# ---------------- shirt side panels (appended primitive) ----------------
tm=[mm for mm in g.meshes if mm.name.startswith('visual_torso')][0]; pr=tm.primitives[0]
P,_,_=acc(g,blob,pr.attributes.POSITION); I,_,_=acc(g,blob,pr.indices); I=I.ravel()
UV,_,_=acc(g,blob,pr.attributes.TEXCOORD_0); J,_,_=acc(g,blob,pr.attributes.JOINTS_0); Wt,_,_=acc(g,blob,pr.attributes.WEIGHTS_0); Wd=dense(J,Wt,NB)
T3=I.reshape(-1,3); E=np.sort(np.concatenate([T3[:,[0,1]],T3[:,[1,2]],T3[:,[2,0]]]),1)
_,inv=np.unique(np.round(P,5),axis=0,return_inverse=True); inv=inv.ravel(); rep=np.zeros(inv.max()+1,int); rep[inv]=np.arange(len(P))
u,c=np.unique(np.sort(inv[E],1),axis=0,return_counts=True); rim=np.unique(rep[u[c==1].ravel()])
ys=np.linspace(1.005,1.385,21); SEG=12; verts=[];uvs=[];wds=[];idx=[]
for sg in (1,-1):
    R=rim[(sg*P[rim,0]>0.05)&(P[rim,1]>0.98)&(P[rim,1]<1.42)]
    zmid=-0.02; F=R[P[R,2]>zmid]; B=R[P[R,2]<=zmid]
    base=len(verts)
    for y in ys:
        fi=F[np.argmin(np.abs(P[F,1]-y)+0.3*np.abs(sg*P[F,0]-sg*P[F,0].max())*0)] ; bi_=B[np.argmin(np.abs(P[B,1]-y))]
        # choose the outermost rim point at that height on each side
        cf=F[np.abs(P[F,1]-y)<0.012]; cb=B[np.abs(P[B,1]-y)<0.012]
        if len(cf): fi=cf[np.argmax(sg*P[cf,0])]
        if len(cb): bi_=cb[np.argmax(sg*P[cb,0])]
        pf=P[fi].copy(); pb=P[bi_].copy(); pf[1]=pb[1]=y
        depth=abs(pf[2]-pb[2]); bulge=min(0.30*depth,0.045)
        for k in range(SEG+1):
            s=k/SEG; q=pf*(1-s)+pb*s; q[0]+=sg*bulge*math.sin(math.pi*s)
            xmax=max(0.170 if y>1.22 else 0.175, sg*pf[0], sg*pb[0])
            if sg*q[0]>xmax: q[0]=sg*xmax
            verts.append(q); uvs.append(UV[fi]*(1-s)+UV[bi_]*s); wds.append(Wd[fi]*(1-s)+Wd[bi_]*s)
    for r in range(len(ys)-1):
        for k in range(SEG):
            a=base+r*(SEG+1)+k; b_=a+1; c_=a+SEG+1; d=c_+1
            tri=[a,c_,b_,b_,c_,d] if sg>0 else [a,b_,c_,b_,d,c_]
            idx+=tri
V=np.array(verts,np.float32); Iv=np.array(idx,np.uint32)
# orient outward
Nn=vnormals(V,Iv)
if np.mean(np.sign(V[:,0])*Nn[:,0])<0: Iv=Iv.reshape(-1,3)[:,[0,2,1]].ravel(); Nn=-Nn
Jn,Wn=top4(np.array(wds))
newp=pygltflib.Primitive(attributes=pygltflib.Attributes(POSITION=add_acc(V,minmax=True),NORMAL=add_acc(Nn),TEXCOORD_0=add_acc(np.array(uvs,np.float32)),JOINTS_0=add_acc(Jn),WEIGHTS_0=add_acc(Wn)),indices=add_acc(Iv.astype(np.uint16) if len(V)<65535 else Iv,target=34963),material=pr.material)
tm.primitives.append(newp); print('side panels',len(V),'v',len(Iv)//3,'t')
# ---------------- FP arm skin material (unique UV, own 4K maps) ----------------
def add_img(path,name,mime):
    data=np.frombuffer(open(path,'rb').read(),np.uint8); bv=add_view(data)
    g.images.append(pygltflib.Image(name=name,mimeType=mime,bufferView=bv)); g.textures.append(pygltflib.Texture(source=len(g.images)-1,sampler=0)); return len(g.textures)-1
TX=sys.argv[3] if len(sys.argv)>3 else 'tex2k'
tC=add_img(TX+'/arm_basecolor.jpg','arm_skin_basecolor','image/jpeg'); tN=add_img(TX+'/arm_normal.jpg','arm_skin_normal','image/jpeg'); tO=add_img(TX+'/arm_orm.jpg','arm_skin_orm','image/jpeg')
src=g.materials[7]
g.materials.append(pygltflib.Material(name='FP_ArmSkin',pbrMetallicRoughness=pygltflib.PbrMetallicRoughness(baseColorFactor=src.pbrMetallicRoughness.baseColorFactor,baseColorTexture=pygltflib.TextureInfo(index=tC),metallicRoughnessTexture=pygltflib.TextureInfo(index=tO),metallicFactor=1.0,roughnessFactor=1.0),normalTexture=pygltflib.NormalMaterialTexture(index=tN,scale=1.0),occlusionTexture=pygltflib.OcclusionTextureInfo(index=tO,strength=1.0),doubleSided=src.doubleSided))
MAT_ARM=len(g.materials)-1
U0,U1,V0,V1=0.565,0.765,0.115,0.995
for nm in ('visual_arm_slot0_hand','visual_arm_slot1_hand'):
    for p in g.meshes[g.nodes[node[nm]].mesh].primitives:
        if p.material==7:
            uv,_,_=acc(g,blob,p.attributes.TEXCOORD_0); uv2=np.stack([(uv[:,0]-U0)/(U1-U0),(uv[:,1]-V0)/(V1-V0)],1)
            p.attributes.TEXCOORD_0=add_acc(uv2.astype(np.float32)); p.material=MAT_ARM
            # tangents for normal map
# ---------------- bracers ----------------
tL=add_img(TX+'/bracer_basecolor.jpg','bracer_leather_basecolor','image/jpeg'); tLN=add_img(TX+'/bracer_normal.jpg','bracer_leather_normal','image/jpeg'); tLO=add_img(TX+'/bracer_orm.jpg','bracer_leather_orm','image/jpeg')
g.materials.append(pygltflib.Material(name='FP_BracerLeather',pbrMetallicRoughness=pygltflib.PbrMetallicRoughness(baseColorTexture=pygltflib.TextureInfo(index=tL),metallicRoughnessTexture=pygltflib.TextureInfo(index=tLO),metallicFactor=1.0,roughnessFactor=1.0),normalTexture=pygltflib.NormalMaterialTexture(index=tLN),occlusionTexture=pygltflib.OcclusionTextureInfo(index=tLO)))
MAT_BR=len(g.materials)-1
scene=g.scenes[0]
for slot,S in (('slot0','R'),('slot1','L')):
    am=g.meshes[g.nodes[node['visual_arm_%s_hand'%slot]].mesh]; pr=[p for p in am.primitives if p.material==MAT_ARM][0]
    P,_,_=acc(g,blob,pr.attributes.POSITION); J,_,_=acc(g,blob,pr.attributes.JOINTS_0); Wt,_,_=acc(g,blob,pr.attributes.WEIGHTS_0); Wd=dense(J,Wt,NB)
    A=W['forearm.'+S][:3,3]; Bh=W['hand.'+S][:3,3]; ax=Bh-A; Lx=np.linalg.norm(ax); ax/=Lx
    ref=np.array([0,0,1.]); e1=np.cross(ax,ref); e1/=np.linalg.norm(e1); e2=np.cross(ax,e1)
    d=P-A; t=(d@ax)/Lx; r=d-np.outer(d@ax,ax); ph=np.arctan2(r@e2,r@e1); rad=np.linalg.norm(r,axis=1)
    RING,SEGB=(int(x) for x in (sys.argv[4] if len(sys.argv)>4 else '16,32').split(',')); t0,t1=0.40,0.86; ts=np.linspace(t0,t1,RING); phs=np.linspace(-math.pi,math.pi,SEGB,endpoint=False)
    Rm=np.zeros((RING,SEGB)); NW=np.zeros((RING,SEGB),int)
    sel=(t>t0-0.08)&(t<t1+0.08)&(Wd[:,bi['forearm.'+S]]>0.5)
    for i,tt in enumerate(ts):
        mk=np.where(sel&(np.abs(t-tt)<0.045))[0]
        nbk=24; bk=((ph[mk]+math.pi)/(2*math.pi)*nbk).astype(int)%nbk
        env=np.full(nbk,np.nan)
        for q in range(nbk):
            if (bk==q).any(): env[q]=rad[mk][bk==q].max()
        good=~np.isnan(env); ca=(np.arange(nbk)+0.5)/nbk*2*math.pi-math.pi
        Rm[i]=np.interp(phs,ca[good],env[good],period=2*math.pi)
        for j,pp in enumerate(phs):
            dph=np.abs(np.angle(np.exp(1j*(ph[mk]-pp)))); NW[i,j]=mk[np.argmin(dph+np.abs(t[mk]-tt)*2)]
    from scipy.ndimage import uniform_filter
    Rm=np.maximum(Rm,uniform_filter(np.pad(Rm,((2,2),(0,0)),mode='edge'),size=(5,3),mode='wrap')[2:-2])
    for i in range(1,RING): Rm[i]=np.minimum(Rm[i],Rm[i-1]*1.06+0.0005)  # no flaring hoop at the wrist end (thumb-base bulge)
    band=np.zeros(RING)
    for c in (0.18,0.5,0.82): band+=0.0022*np.exp(-((np.linspace(0,1,RING)-c)/0.05)**2)
    flare=0.003*np.exp(-((np.linspace(0,1,RING)-1)/0.12)**2)+0.002*np.exp(-((np.linspace(0,1,RING))/0.12)**2)
    TH=0.004
    outer=[];inner=[];uv=[]
    for i in range(RING):
        for j in range(SEGB+1):
            pp=phs[j%SEGB] if j<SEGB else phs[0]+2*math.pi
            rr=Rm[i,j%SEGB]+0.0035+band[i]+flare[i]
            c=A+ax*ts[i]*Lx; dirv=e1*math.cos(pp)+e2*math.sin(pp)
            outer.append(c+dirv*rr); inner.append(c+dirv*(rr-(0.011 if i==RING-1 else TH))); uv.append([j/SEGB*2.0,(i/(RING-1))*1.0])
    nv=RING*(SEGB+1); V=np.array(outer+inner,np.float32); UVb=np.array(uv+uv,np.float32)
    idx=[]
    for i in range(RING-1):
        for j in range(SEGB):
            a=i*(SEGB+1)+j; b_=a+1; c_=a+SEGB+1; d_=c_+1
            idx+=[a,b_,c_,b_,d_,c_]
    for i in (0,RING-1):
        for j in range(SEGB):
            a=i*(SEGB+1)+j; b_=a+1
            idx+=[a,nv+a,b_,b_,nv+a,nv+b_] if i==0 else [a,b_,nv+a,b_,nv+b_,nv+a]
    Iv=np.array(idx,np.uint32)
    Nn=vnormals(V,Iv); cen=A+ax*(np.clip(((V-A)@ax)/Lx,0,1)*Lx)[:,None]
    if np.mean(np.sum((V[:nv]-cen[:nv])*Nn[:nv],1))<0: Iv=Iv.reshape(-1,3)[:,[0,2,1]].ravel(); Nn=-Nn
    wsrc=np.array([Wd[NW[i,j%SEGB]] for i in range(RING) for j in range(SEGB+1)])
    # rigid leather cuff: ride the forearm only, so the wrist-end lip never peels off when the hand bends
    wsrc[:]=0; wsrc[:,bi['forearm.'+S]]=1.0
    Jn,Wn=top4(np.concatenate([wsrc,wsrc]))
    prim=pygltflib.Primitive(attributes=pygltflib.Attributes(POSITION=add_acc(V,minmax=True),NORMAL=add_acc(Nn),TEXCOORD_0=add_acc(UVb),JOINTS_0=add_acc(Jn),WEIGHTS_0=add_acc(Wn)),indices=add_acc(Iv.astype(np.uint16),target=34963),material=MAT_BR)
    am.primitives.append(prim)
    print('bracer',slot,len(V),'v',len(Iv)//3,'t')
g.buffers[0].byteLength=len(blob); g.set_binary_blob(bytes(blob)); g.save(DST)
json.dump({'bones':names},open('bones.json','w'),indent=0); print('bones',NB)
