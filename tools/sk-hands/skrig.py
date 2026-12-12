
# shared rig + skinning helpers (Skulpter hands)
import sys, numpy as np
sys.path.insert(0,'tools/sk-hands')
from glb import load, acc
BASE='assets/models/scottish-base-v2/scottish-base.glb'
def qmat(q):
    x,y,z,w=q
    return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def nodeT(n):
    M=np.eye(4)
    if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
    M[:3,:3]=qmat(n.get('rotation',[0,0,0,1]))*np.array(n.get('scale',[1,1,1])); M[:3,3]=n.get('translation',[0,0,0]); return M
class Rig:
    def __init__(s,path=BASE):
        s.j,s.b=load(path); s.nodes=s.j['nodes']; sk=s.j['skins'][0]
        s.jidx=sk['joints']; s.jn=[s.nodes[i]['name'] for i in s.jidx]
        s.ibm=acc(s.j,s.b,sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
        s.bw=np.linalg.inv(s.ibm)
        s.par={c:i for i,n in enumerate(s.nodes) for c in n.get('children',[])}
        s.loc=[nodeT(n) for n in s.nodes]
    def frame(s,name):
        M=s.bw[s.jn.index(name)]; R=M[:3,:3]/np.linalg.norm(M[:3,:3],axis=0); return M[:3,3].copy(),R
    def world(s,i,locs):
        M=locs[i]
        while i in s.par: i=s.par[i]; M=locs[i]@M
        return M
    def skinmats(s,pose):  # pose: {jointname: (axis_local(3), angle)}
        locs=[m.copy() for m in s.loc]
        for nm,(ax,ang) in pose.items():
            i=s.jidx[s.jn.index(nm)]; ax=np.array(ax,float); ax/=np.linalg.norm(ax)
            c,sn=np.cos(ang),np.sin(ang); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]])
            R=np.eye(3)+sn*K+(1-c)*K@K
            locs[i]=locs[i].copy(); locs[i][:3,:3]=locs[i][:3,:3]@R
        return np.array([s.world(i,locs)@s.ibm[k] for k,i in enumerate(s.jidx)])
    def hand(s,side):
        ni=[i for i,n in enumerate(s.nodes) if n.get('name')=='visual_arm_slot%d_hand'%(0 if side=='R' else 1)][0]
        pr=s.j['meshes'][s.nodes[ni]['mesh']]['primitives'][1]; a=pr['attributes']
        return dict(P=acc(s.j,s.b,a['POSITION']).astype(np.float64), J=acc(s.j,s.b,a['JOINTS_0']).astype(int), W=acc(s.j,s.b,a['WEIGHTS_0']).astype(np.float64),
                    F=acc(s.j,s.b,pr['indices']).reshape(-1,3).astype(int), prim=pr, node=ni)
def lbs(P,J,W,S):
    Ph=np.c_[P,np.ones(len(P))]
    out=np.zeros((len(P),3))
    for k in range(J.shape[1]):
        M=S[J[:,k]]; out+=W[:,k:k+1]*np.einsum('nij,nj->ni',M,Ph)[:,:3]
    return out
def fist_pose(side,curl=1.4,thumb=0.6,tips=False,split=None):
    p={}
    for d in range(4):
        for seg in ['01','02']+(['03'] if tips else []):
            a=curl if split is None else curl*split[seg]
            p['finger.%s.%d.%s'%(side,d,seg)]=((1,0,0),a)
    for seg in ['01','02']+(['03'] if tips else []):
        p['thumb.%s.%s'%(side,seg)]=((1,0,0),thumb)
    return p
