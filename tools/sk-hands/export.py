
import sys, json, struct, numpy as np, copy, os
sys.path.insert(0,'/tmp/skulpter/work')
from skrig import Rig, qmat
from build import build, CFG
import thumb as TH
from glb import load, acc
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
rig=Rig(); hR=rig.hand('R'); hL=rig.hand('L')
P0R=np.fromfile('/tmp/skulpter/gc-skhands/assets/models/fp-hands-1390/skin-R-pos.bin',np.float32).reshape(-1,3).astype(np.float64)
def wnormals(P,F):
    key=np.round(P*1e6).astype(np.int64); _,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel()
    n=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); acc_=np.zeros((inv.max()+1,3))
    for k in range(3): np.add.at(acc_,inv[F[:,k]],n)
    N=acc_[inv]; return N/(np.linalg.norm(N,axis=1)[:,None]+1e-15)
def tips_for(P,J,W):
    # DIP joints on the .02 chain at 56% of the distal length, lateral offset = mesh centreline
    dom0=hR['J'][np.arange(len(P)),hR['W'].argmax(1)]; T={}
    for f in range(4):
        p2,R2=rig.frame('finger.R.%d.02'%f)
        sel=np.isin(dom0,[rig.jn.index('finger.R.%d.01'%f),rig.jn.index('finger.R.%d.02'%f)])
        L=(P[sel]-p2)@R2; tip=L[:,1].max(); sD=0.56*tip
        m=np.abs(L[:,1]-sD)<0.003; xo=L[m,0].mean()
        T[f]=(p2+R2[:,1]*sD+R2[:,0]*xo, R2[:,1])
    return T
# first pass (no tips) to place DIP joints from the straightened mesh
P1,J1,W1,rep1,_=build(rig,P0R,hR['J'],hR['W'],'R',F=hR['F'])
TIPS={}
# tips joint indices appended after 39 in buff order
TIPNAMES=['finger.L.0.03','finger.L.1.03','finger.L.2.03','finger.L.3.03','thumb.L.03','finger.R.0.03','finger.R.1.03','finger.R.2.03','finger.R.3.03','thumb.R.03']
def lr_map(names):
    m={}
    for i,n in enumerate(names):
        if '.R' in n: m[i]=names.index(n.replace('.R','.L'))
    return m
def write_variant(tag, tips):
    j=copy.deepcopy(rig.j); binb=bytearray(rig.b)
    jn=list(rig.jn); sk=j['skins'][0]
    if tips:
        rig.jn=jn+TIPNAMES  # temporarily extend names for build lookup
        rig_tips={f:TIPS[f] for f in range(4)}
        P,J,W,rep,_=build(rig,P0R,hR['J'],hR['W'],'R',tips=rig_tips,F=hR['F'])
        rig.jn=jn
    else:
        P,J,W,rep,_=build(rig,P0R,hR['J'],hR['W'],'R',F=hR['F'])
    M1,M2=TH.frames_R()
    J,W,wtt=TH.reweight(rig,'R',P,J,W,hR['J'],hR['W'],M1,M2)
    names=jn+(TIPNAMES if tips else [])
    N=wnormals(P,hR['F'])
    mp=lr_map(names)
    JL=np.vectorize(lambda k: mp.get(k,k))(J)
    PL=P*np.array([-1,1,1]); NL=N*np.array([-1,1,1])
    newacc={}
    def add(arr,ctype,typ):
        a=np.ascontiguousarray(arr); 
        while len(binb)%4: binb.append(0)
        off=len(binb); binb.extend(a.tobytes())
        j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':a.nbytes,'target':34962})
        acc_={'bufferView':len(j['bufferViews'])-1,'componentType':ctype,'count':len(a),'type':typ}
        if typ=='VEC3' and ctype==5126: acc_['min']=a.min(0).tolist(); acc_['max']=a.max(0).tolist()
        j['accessors'].append(acc_); return len(j['accessors'])-1
    for side,(PP,NN,JJ) in {'R':(P,N,J),'L':(PL,NL,JL)}.items():
        h=hR if side=='R' else hL
        pr=j['meshes'][j['nodes'][h['node']]['mesh']]['primitives'][1]
        pr['attributes']['POSITION']=add(PP.astype(np.float32),5126,'VEC3')
        pr['attributes']['NORMAL']=add(NN.astype(np.float32),5126,'VEC3')
        pr['attributes']['JOINTS_0']=add(JJ.astype(np.uint8),5121,'VEC4')
        pr['attributes']['WEIGHTS_0']=add(W.astype(np.float32),5126,'VEC4')
        if side=='R': runtime=(PP,NN,JJ,W)
        else: runtime_L=(PP,NN,JJ,W)
    nodes=j['nodes']; byname={n.get('name'):i for i,n in enumerate(nodes)}
    # grip sockets: aliases at the exact transforms of weapon_grip_slot0/1
    for src,dst,parent in [('weapon_grip_slot0','hand_R_grip','hand.R'),('weapon_grip_slot1','hand_L_grip','hand.L')]:
        s=nodes[byname[src]]; n={'name':dst}
        for k in ['translation','rotation','scale','matrix']:
            if k in s: n[k]=copy.deepcopy(s[k])
        n['extras']={'alias_of':src,'skulpter':'GLX-SKHANDS'}
        nodes.append(n); nodes[byname[parent]].setdefault('children',[]).append(len(nodes)-1)
    # thumb re-bind: new local TRS for thumb.R/L.01/.02 and new inverse bind matrices
    ibm=list(rig.ibm); THJ={}
    for side,(A,B) in {'R':(M1,M2),'L':(TH.mirror_frame(M1),TH.mirror_frame(M2))}.items():
        hw=rig.bw[rig.jn.index('hand.'+side)]
        L1=np.linalg.inv(hw)@A; L2=np.linalg.inv(A)@B
        for nm,Lm,Mw in [('thumb.%s.01'%side,L1,A),('thumb.%s.02'%side,L2,B)]:
            k=rig.jn.index(nm); nd=nodes[rig.jidx[k]]
            for key in ('matrix','translation','rotation','scale'): nd.pop(key,None)
            q=TH.quat(Lm[:3,:3]); nd['translation']=[float(x) for x in Lm[:3,3]]; nd['rotation']=[float(x) for x in q]
            ibm[k]=np.linalg.inv(Mw); THJ[nm]={'p':[round(float(x),6) for x in Lm[:3,3]],'q':[round(float(x),6) for x in q]}
    ibmarr=np.array([m.T for m in ibm],np.float32).reshape(-1,16)
    while len(binb)%4: binb.append(0)
    off=len(binb); binb.extend(ibmarr.tobytes())
    j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':ibmarr.nbytes})
    j['accessors'].append({'bufferView':len(j['bufferViews'])-1,'componentType':5126,'count':len(ibmarr),'type':'MAT4'})
    sk['inverseBindMatrices']=len(j['accessors'])-1
    json.dump(THJ,open(os.path.join(OUT,'thumb-bind.json'),'w'),indent=1)
    if tips:
        brig=Rig('/tmp/skulpter/gc-skhands/assets/models/scottish-buff-v1/scottish-buff-with-jetpack.glb')
        ibm=list(rig.ibm)
        for nm in TIPNAMES:
            side=nm.split('.')[1]; par=nm[:-2]+'02'
            if nm.startswith('finger'):
                f=int(nm.split('.')[2]); pos,_=TIPS[f]
                if side=='L': pos=pos*np.array([-1,1,1])
            else:
                pos,_=brig.frame(nm)   # thumb tip: buff position, unweighted here
            pw=rig.bw[rig.jn.index(par)]
            M=pw.copy(); M[:3,3]=pos   # same orientation as parent .02
            loc=np.linalg.inv(pw)@M
            n={'name':nm,'translation':loc[:3,3].tolist()}
            nodes.append(n); nodes[rig.jidx[rig.jn.index(par)]].setdefault('children',[]).append(len(nodes)-1)
            sk['joints'].append(len(nodes)-1); ibm.append(np.linalg.inv(M))
        ibmarr=np.array([m.T for m in ibm],np.float32).reshape(-1,16)
        while len(binb)%4: binb.append(0)
        off=len(binb); binb.extend(ibmarr.tobytes())
        j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':ibmarr.nbytes})
        j['accessors'].append({'bufferView':len(j['bufferViews'])-1,'componentType':5126,'count':len(ibmarr),'type':'MAT4'})
        sk['inverseBindMatrices']=len(j['accessors'])-1
    # compact: keep only referenced bufferViews, no byteStride (non-interleaved)
    used=set()
    for a in j['accessors']:
        if 'bufferView' in a: used.add(a['bufferView'])
        sp=a.get('sparse')
        if sp: used.add(sp['indices']['bufferView']); used.add(sp['values']['bufferView'])
    for im in j.get('images',[]):
        if 'bufferView' in im: used.add(im['bufferView'])
    # find accessors referenced
    refd=set()
    for m in j['meshes']:
        for p in m['primitives']:
            refd|=set(p['attributes'].values())
            if 'indices' in p: refd.add(p['indices'])
            for t in p.get('targets',[]): refd|=set(t.values())
    for s_ in j.get('skins',[]): 
        if 'inverseBindMatrices' in s_: refd.add(s_['inverseBindMatrices'])
    for an in j.get('animations',[]):
        for smp in an['samplers']: refd.add(smp['input']); refd.add(smp['output'])
    amap={}; newA=[]
    for i,a in enumerate(j['accessors']):
        if i in refd: amap[i]=len(newA); newA.append(a)
    used=set([a['bufferView'] for a in newA if 'bufferView' in a]+[im['bufferView'] for im in j.get('images',[]) if 'bufferView' in im])
    for a in newA:
        sp=a.get('sparse')
        if sp: used|={sp['indices']['bufferView'],sp['values']['bufferView']}
    vmap={}; newV=[]; nb=bytearray()
    for i,v in enumerate(j['bufferViews']):
        if i not in used: continue
        if 'byteStride' in v: raise SystemExit('interleaved bufferView found: '+str(i))
        while len(nb)%4: nb.append(0)
        d=binb[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
        nv=dict(v); nv['byteOffset']=len(nb); nb.extend(d); vmap[i]=len(newV); newV.append(nv)
    for a in newA:
        if 'bufferView' in a: a['bufferView']=vmap[a['bufferView']]
        sp=a.get('sparse')
        if sp: sp['indices']['bufferView']=vmap[sp['indices']['bufferView']]; sp['values']['bufferView']=vmap[sp['values']['bufferView']]
    for im in j.get('images',[]):
        if 'bufferView' in im: im['bufferView']=vmap[im['bufferView']]
    for m in j['meshes']:
        for p in m['primitives']:
            p['attributes']={k:amap[v] for k,v in p['attributes'].items()}
            if 'indices' in p: p['indices']=amap[p['indices']]
            if 'targets' in p: p['targets']=[{k:amap[v] for k,v in t.items()} for t in p['targets']]
    for s_ in j.get('skins',[]):
        if 'inverseBindMatrices' in s_: s_['inverseBindMatrices']=amap[s_['inverseBindMatrices']]
    for an in j.get('animations',[]):
        for smp in an['samplers']: smp['input']=amap[smp['input']]; smp['output']=amap[smp['output']]
    j['accessors']=newA; j['bufferViews']=newV
    while len(nb)%4: nb.append(0)
    j['buffers']=[{'byteLength':len(nb)}]
    j['asset']['extras']={'skulpter':'GLX-SKHANDS %s: hand skin re-sculpted onto the locked finger pivots (same vertex count/order/UVs/materials), smooth knuckle/palm/wrist weights; non-interleaved'%tag}
    js=json.dumps(j,separators=(',',':')).encode();
    while len(js)%4: js+=b' '
    out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(nb))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(nb),0x004E4942)+bytes(nb)
    fn=os.path.join(OUT,'scottish-base-skhands%s.glb'%('-tips' if tips else ''))
    open(fn,'wb').write(out); print('wrote',fn,len(out),json.dumps(rep,default=float)[:300])
    return runtime,runtime_L,names
rt,rtL,names=write_variant('v1',False)
# runtime bins for the game patch (FP glove): per side positions f32x3, normals f32x3, joints u8x4, weights f32x4
for side,(PP,NN,JJ,WW) in {'R':rt,'L':rtL}.items():
    blob=PP.astype(np.float32).tobytes()+NN.astype(np.float32).tobytes()+JJ.astype(np.uint8).tobytes()+WW.astype(np.float32).tobytes()
    open(os.path.join(OUT,'skin-%s.bin'%side),'wb').write(blob); print('bin',side,len(blob))

