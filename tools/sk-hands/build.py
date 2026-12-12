
import sys, numpy as np, json
sys.path.insert(0,'tools/sk-hands')
from skrig import Rig
def ss(x): x=np.clip(x,0,1); return x*x*(3-2*x)
CFG=dict(z_t=-0.002, ramp0=-0.004, ramp1=0.012, wM=0.010, wP=0.009, wW=0.013, wD=0.0045, sigma=0.0075, sfix=-1.0, pull=0.5, pullw=0.007)
def build(rig, P0, J0, W0, side='R', tips=None, cfg=CFG, F=None):
    """P0,J0,W0: original (ARM1390) positions / joints / weights for this side. tips: dict finger->(pos,Y) for .03 joints or None"""
    jn=rig.jn; S='.'+side
    P=P0.copy(); N=len(P)
    key=np.round(P0*1e6).astype(np.int64); _,grp,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
    dom=J0[np.arange(N),W0.argmax(1)]
    fr={}
    for d in range(4):
        n1='finger%s.%d.01'%(S,d); n2='finger%s.%d.02'%(S,d)
        p1,R1=rig.frame(n1); p2,R2=rig.frame(n2); fr[d]=(p1,R1,p2,R2,np.linalg.norm(p2-p1),jn.index(n1),jn.index(n2))
    def chain(d,V):
        p1,R1,p2,R2,L1,_,_=fr[d]
        y1=(V-p1)@R1[:,1]; seg2=y1>L1
        l1=(V-p1)@R1; l2=(V-p2)@R2
        s=np.where(seg2,L1+l2[:,1],y1); x=np.where(seg2,l2[:,0],l1[:,0]); z=np.where(seg2,l2[:,2],l1[:,2])
        return s,x,z
    def Zax(d,s):
        p1,R1,p2,R2,L1,_,_=fr[d]; t=ss((s-(L1-0.004))/0.008)[:,None]
        Z=(1-t)*R1[:,2]+t*R2[:,2]; return Z/np.linalg.norm(Z,axis=1)[:,None]
    disp=np.zeros((N,3)); report={}
    curves={}
    for d in range(4):
        _,_,_,_,L1,i1,i2=fr[d]
        sel=np.isin(dom,[i1,i2]); s,x,z=chain(d,P0[sel])
        bins=np.arange(s.min(),s.max()+0.0025,0.0025); cs=[];cz=[];cw=[]
        for a in bins:
            m=(s>=a)&(s<a+0.0025)
            if m.sum()>=3: cs.append(s[m].mean()); cz.append(z[m].mean()); cw.append(m.sum())
        cf=np.polyfit(cs,cz,3,w=np.sqrt(cw)); curves[d]=(cf,s.min(),s.max())
        report['finger%d'%d]=dict(L1=round(L1*1000,1),s_range_mm=[round(s.min()*1000,1),round(s.max()*1000,1)],
            z_at_MCP=round(float(np.polyval(cf,max(0,s.min())))*1000,1),z_at_PIP=round(float(np.polyval(cf,L1))*1000,1),z_tip=round(float(np.polyval(cf,s.max()))*1000,1))
    def dz(d,s):
        cf,a,b=curves[d]; sc=np.clip(s,a,b); return (cfg['z_t']-np.polyval(cf,sc))*ss((s-cfg['ramp0'])/(cfg['ramp1']-cfg['ramp0']))
    hand_i=jn.index('hand'+S); fore_i=jn.index('forearm'+S)
    fingb={fr[d][5]:d for d in range(4)}; fingb.update({fr[d][6]:d for d in range(4)})
    isF=np.array([dd in fingb for dd in dom]); isH=dom==hand_i
    part=np.zeros((N,4)); SX=np.zeros((N,4))
    for d in range(4):
        s_,x_,z_=chain(d,P0); SX[:,d]=s_
        part[:,d]=np.exp(-(x_/cfg['sigma'])**2)
    part=part/(part.sum(1,keepdims=True)+1e-12)
    for v in np.where(isF)[0]: part[v]=0; part[v,fingb[dom[v]]]=1
    # --- curve straightening for finger verts ---
    def frames_at(d,s):
        p1,R1,p2,R2,L1,_,_=fr[d]; t=ss((s-(L1-0.004))/0.008)[:,None]
        X=(1-t)*R1[:,0]+t*R2[:,0]; Y=(1-t)*R1[:,1]+t*R2[:,1]; Z=(1-t)*R1[:,2]+t*R2[:,2]
        base=np.where((s<=L1)[:,None], p1+s[:,None]*R1[:,1], p2+(s-L1)[:,None]*R2[:,1])
        return base,X,Y,Z
    for d in range(4):
        _,_,_,_,L1,i1,i2=fr[d]
        sel=np.where(isF&(part[:,d]>0.5))[0]
        if not len(sel): continue
        s_,x_,z_=chain(d,P0[sel])
        # lateral centreline fit
        cfz,a,b=curves[d]
        bins=np.arange(s_.min(),s_.max()+0.0025,0.0025); cs=[];cx=[];cw=[]
        for q in bins:
            m=(s_>=q)&(s_<q+0.0025)
            if m.sum()>=3: cs.append(s_[m].mean()); cx.append(x_[m].mean()); cw.append(m.sum())
        cfx=np.polyfit(cs,cx,2,w=np.sqrt(cw))
        sg=np.arange(min(a,0.0),b+0.0005,0.00025)
        base,X,Y,Z=frames_at(d,sg)
        Cm=base+np.polyval(cfx,np.clip(sg,a,b))[:,None]*X+np.polyval(cfz,np.clip(sg,a,b))[:,None]*Z
        Tm=np.gradient(Cm,axis=0); Tm/=np.linalg.norm(Tm,axis=1)[:,None]
        Nm=Z-(Z*Tm).sum(1)[:,None]*Tm; Nm/=np.linalg.norm(Nm,axis=1)[:,None]; Bm=np.cross(Tm,Nm)
        seglen=np.r_[0,np.linalg.norm(np.diff(Cm,axis=0),axis=1)]; arc=np.cumsum(seglen)
        s0=cfg['ramp1']; k0=np.searchsorted(sg,s0); sp=s0+(arc-arc[k0])   # target chain coordinate (length preserving)
        sp=np.where(sg<s0,sg,sp)
        bt,Xt,Yt,Zt=frames_at(d,sp)
        Ct=bt+np.polyval(cfx,np.clip(sg,a,b))[:,None]*Xt+cfg['z_t']*Zt
        Tt=Yt/np.linalg.norm(Yt,axis=1)[:,None]; Nt=Zt-(Zt*Tt).sum(1)[:,None]*Tt; Nt/=np.linalg.norm(Nt,axis=1)[:,None]; Bt=np.cross(Tt,Nt)
        V=P0[sel]
        dist=((V[:,None,:]-Cm[None,:,:])**2).sum(2); k=dist.argmin(1)
        o=V-Cm[k]; ta=(o*Tm[k]).sum(1); na=(o*Nm[k]).sum(1); ba=(o*Bm[k]).sum(1)
        Vn=Ct[k]+ta[:,None]*Tt[k]+na[:,None]*Nt[k]+ba[:,None]*Bt[k]
        w=ss((sg[k]-cfg['ramp0'])/(cfg['ramp1']-cfg['ramp0']))[:,None]
        disp[sel]=w*(Vn-V)
        report['finger%d'%d]['tip_len_mm']=round(float(b*1000),1)
    # weld: average disp per position group
    acc=np.zeros((inv.max()+1,3)); np.add.at(acc,inv,disp); cnt=np.bincount(inv); gd=acc/cnt[:,None]
    if cfg.get('harmonic',1) and F is not None:
        import scipy.sparse as sp, scipy.sparse.linalg as spl
        G=inv.max()+1; E=np.r_[F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]; E=inv[E]; E=E[E[:,0]!=E[:,1]]
        A=sp.coo_matrix((np.ones(len(E)*2),(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(G,G)).tocsr(); A.data[:]=1
        Lp=sp.diags(np.asarray(A.sum(1)).ravel())-A
        sown=np.full(N,-1.0)
        for v in np.where(isF)[0]: sown[v]=SX[v,fingb[dom[v]]]
        gmaxs=np.full(G,-1.0); np.maximum.at(gmaxs,inv,np.where(isF|isH,SX.max(1),-1.0))
        gfixF=np.zeros(G,bool); np.logical_or.at(gfixF,inv,isF&(sown>=cfg['sfix']))
        ginvolved=np.zeros(G,bool); np.logical_or.at(ginvolved,inv,isF|isH)
        fixed=gfixF|(~ginvolved)|(gmaxs<cfg['ramp0']-0.008)
        target=np.where(gfixF[:,None],gd,0.0)
        fr_=np.where(~fixed)[0]; fx=np.where(fixed)[0]
        Lff=Lp[fr_][:,fr_].tocsc(); Lfx=Lp[fr_][:,fx]
        sol=np.zeros((G,3)); sol[fx]=target[fx]
        for k in range(3): sol[fr_,k]=spl.spsolve(Lff,-Lfx@target[fx,k])
        report['harmonic_free']=int(len(fr_)); gd=sol
    disp=gd[inv]
    P=P0+disp
    # axial edge-loop pull toward each PIP (and DIP when tips): more loops on the knuckle crease, same vertex count
    if cfg.get('pull',0)>0:
        for d in range(4):
            _,_,_,_,L1,i1,i2=fr[d]
            sel=np.where(isF&(part[:,d]>0.5))[0]
            if not len(sel): continue
            sv=chain(d,P[sel])[0]
            cents=[L1]+([L1+float((tips[d][0]-fr[d][2])@fr[d][3][:,1])] if tips else [])
            delta=np.zeros(len(sel))
            for c in cents:
                u=(sv-c)/cfg['pullw']; delta+=-cfg['pull']*(sv-c)*np.exp(-u*u)
            _,X,Y,Z=frames_at(d,sv)
            P[sel]+=delta[:,None]*Y
        report['pull']=cfg['pull']
    # ---- weights (computed on NEW positions) ----
    J=J0.copy(); W=W0.copy(); nb=4 if J0.shape[1]>=4 else J0.shape[1]
    J=np.zeros((N,4),int); W=np.zeros((N,4)); J[:,:J0.shape[1]]=J0; W[:,:W0.shape[1]]=W0
    newset=[]
    tipi={}
    if tips:
        for d in range(4): tipi[d]=jn.index('finger%s.%d.03'%(S,d))
    for v in range(N):
        if not (isF[v] or isH[v]): continue
        wt={}
        tot_f=0
        for d in range(4):
            if part[v,d]<1e-3: continue
            p1,R1,p2,R2,L1,i1,i2=fr[d]; s=SX[v,d]  # recompute s on new pos
            s=chain(d,P[v:v+1])[0][0]
            a=ss((s+cfg['wM'])/(2*cfg['wM'])); b=ss((s-(L1-cfg['wP']))/(2*cfg['wP']))
            f=part[v,d]*a; tot_f+=f
            if f<=0: continue
            w01=f*(1-b); w02=f*b
            if tips and d in tips:
                tp,tY=tips[d]; sD=L1+float((tp-p2)@R2[:,1]); c=ss((s-(sD-cfg['wD']))/(2*cfg['wD']))
                wt[tipi[d]]=wt.get(tipi[d],0)+w02*c; w02=w02*(1-c)
            wt[i1]=wt.get(i1,0)+w01; wt[i2]=wt.get(i2,0)+w02
        if isH[v]:
            if tot_f<1e-4: continue
            wt[hand_i]=wt.get(hand_i,0)+max(0,1-tot_f)
        items=sorted([(k,w) for k,w in wt.items() if w>1e-4],key=lambda t:-t[1])[:4]
        tt=sum(w for _,w in items); J[v]=0; W[v]=0
        for q,(k,w) in enumerate(items): J[v,q]=k; W[v,q]=w/tt
        newset.append(v)
    # wrist smoothing: verts whose bones are only forearm/hand
    ph,Rh=rig.frame('hand'+S); nW=0
    for v in range(N):
        bones=set(J[v][W[v]>1e-4].tolist())
        if not bones or not bones<= {hand_i,fore_i}: continue
        yh=(P[v]-ph)@Rh[:,1]
        if abs(yh)>cfg['wW']: continue
        wh=ss((yh+cfg['wW'])/(2*cfg['wW'])); J[v]=0; W[v]=0; J[v,0]=hand_i; W[v,0]=wh; J[v,1]=fore_i; W[v,1]=1-wh
        if W[v,1]<1e-4: W[v,1]=0
        nW+=1
    # weld weights too (identical positions -> identical weights): copy from group representative
    rep=grp[inv]
    J=J[rep]; W=W[rep]
    report['reweighted']=len(newset); report['wrist_reweighted']=nW
    report['disp_max_mm']=round(float(np.linalg.norm(disp,axis=1).max())*1000,1)
    return P,J,W,report,disp
