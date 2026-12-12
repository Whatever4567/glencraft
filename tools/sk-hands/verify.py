
import sys, json, numpy as np
sys.path.insert(0,'tools/sk-hands')
from skrig import Rig, fist_pose
from metrics import deform_metrics
from glb import load, acc
base=Rig(); out={}
for fn in sys.argv[1:]:
    r=Rig(fn); res={}
    res['joints']=len(r.jn); res['first40_names_same']=r.jn[:40]==base.jn
    res['first40_ibm_maxdiff']=float(np.abs(r.ibm[:40]-base.ibm).max())
    res['extra_joints']=r.jn[40:]
    res['interleaved_views']=sum(1 for v in r.j['bufferViews'] if 'byteStride' in v)
    # all prims: counts equal; non-hand prims identical data
    diffs=[]; cnt_ok=True
    for mi,(m0,m1) in enumerate(zip(base.j['meshes'],r.j['meshes'])):
        for pi,(p0,p1) in enumerate(zip(m0['primitives'],m1['primitives'])):
            for k in p0['attributes']:
                a0=acc(base.j,base.b,p0['attributes'][k]); a1=acc(r.j,r.b,p1['attributes'][k])
                if a0.shape!=a1.shape: cnt_ok=False
                elif not np.array_equal(a0,a1): diffs.append(f"{m0.get('name')}/p{pi}/{k}")
            if not np.array_equal(acc(base.j,base.b,p0['indices']),acc(r.j,r.b,p1['indices'])): diffs.append(f"{m0.get('name')}/p{pi}/indices")
    res['vertex_counts_unchanged']=cnt_ok; res['changed_attrs']=diffs
    for side in 'RL':
        h=r.hand(side); W=h['W']; nz=(W>1e-6).sum(1)
        res['infl_hist_'+side]=np.bincount(nz,minlength=5).tolist(); res['wsum_'+side]=[float(W.sum(1).min()),float(W.sum(1).max())]
    nm={n.get('name'):i for i,n in enumerate(r.nodes)}
    for a,b_ in [('hand_R_grip','weapon_grip_slot0'),('hand_L_grip','weapon_grip_slot1')]:
        res[a]= a in nm and r.nodes[nm[a]].get('translation')==r.nodes[nm[b_]].get('translation') and r.nodes[nm[a]].get('rotation')==r.nodes[nm[b_]].get('rotation') and r.par[nm[a]]==r.par[nm[b_]]
    res['sockets_unchanged']=all(r.nodes[nm[s]]==base.nodes[[i for i,n in enumerate(base.nodes) if n.get('name')==s][0]] for s in ['weapon_grip_slot0','weapon_grip_slot1','palm_center_slot0','palm_center_slot1'])
    # deformation
    tips=len(r.jn)>40
    for side in 'RL':
        h=r.hand(side); hb=base.hand(side)
        reg=hb['P'][:,1]<0.985
        thumbb=[r.jn.index('thumb.%s.01'%side),r.jn.index('thumb.%s.02'%side)]
        nothumb=~np.isin(hb['J'][np.arange(len(hb['P'])),hb['W'].argmax(1)],thumbb)
        for lab,pose in [('fist1.4',fist_pose(side,1.4,0.0,tips=tips)),('tp_rule_full',None)]:
            if pose is None:
                # TP pilot rule: curl=max(0,a-0.35) split 0.58/.42, a=1.75 -> 1.4 total
                c=1.75-0.35; pose={}
                for d in range(4): pose['finger.%s.%d.01'%(side,d)]=((1,0,0),c*0.58); pose['finger.%s.%d.02'%(side,d)]=((1,0,0),c*0.42)
            S=r.skinmats(pose); _,m,_=deform_metrics(h['P'],h['J'],h['W'],h['F'],S,reg&nothumb)
            S0=base.skinmats({k:v for k,v in pose.items() if not k.endswith('.03')}); P0=hb['P']
            _,m0,_=deform_metrics(P0,hb['J'],hb['W'],hb['F'],S0,reg&nothumb)
            res[f'{side} {lab}']={'after':m,'before(live glb)':m0}
    out[fn.split('/')[-1]]=res
print(json.dumps(out,indent=1,default=str))
