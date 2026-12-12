
import sys, json, numpy as np
sys.path.insert(0,'/tmp/skulpter/work')
from skrig import Rig, lbs
from metrics import deform_metrics
OUT=sys.argv[1]
old=Rig(); new=Rig(OUT+'/scottish-base-skhands.glb')
def R3(ax,a):
    u=np.array(ax,float); K=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]]); return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def smats(r,side,fing,thumb):
    # fing: list of (prox,dist)x4 about local X ; thumb: (a1,a2,tY,tZ) with L sign flip on tY,tZ (game poseState)
    locs=[m.copy() for m in r.loc]
    def rot(nm,seq):
        i=r.jidx[r.jn.index(nm)]; M=locs[i].copy()
        for ax,a in seq: M[:3,:3]=M[:3,:3]@R3(ax,a)
        locs[i]=M
    for d,(p,q) in enumerate(fing):
        rot('finger.%s.%d.01'%(side,d),[((1,0,0),p)]); rot('finger.%s.%d.02'%(side,d),[((1,0,0),q)])
    a1,a2,ty,tz=thumb; sg=-1 if side=='L' else 1
    rot('thumb.%s.01'%side,[((1,0,0),a1),((0,1,0),sg*ty),((0,0,1),sg*tz)]); rot('thumb.%s.02'%side,[((1,0,0),a2)])
    return np.array([r.world(i,locs)@r.ibm[k] for k,i in enumerate(r.jidx)])
POS={ # game FP tables (GLX-HANDSFP1285 POSES): p,d per finger, thumb t0,t1,tY,tZ
 'empty':([0.22,0.28,0.34,0.42],[0.16,0.20,0.26,0.32],(0.12,0.14,0.22,0.06)),
 'block':([0.78,0.88,0.90,0.76],[0.60,0.68,0.70,0.58],(0.50,0.36,0.28,0.14)),
 'fist':([1.32,1.42,1.42,1.28],[1.38,1.48,1.48,1.34],(1.08,0.95,0.70,0.48)),
 'pick':([1.52,1.62,1.62,1.48],[1.60,1.70,1.70,1.56],(1.20,1.12,0.90,0.60)),
 'full 1.4 + thumb curl only':([1.4]*4,[1.4]*4,(1.4,1.2,0,0)),
}
res={}
for side in 'RL':
    hn=new.hand(side); ho=old.hand(side); P=ho['P']; Pn=hn['P']
    th=[new.jn.index('thumb.%s.01'%side),new.jn.index('thumb.%s.02'%side)]
    domO=ho['J'][np.arange(len(P)),ho['W'].argmax(1)]
    # regions: fingers = verts whose old dominant is a finger bone (y<0.985 so wrist excluded); thumb = old-thumb dominant OR new thumb weight>0.02
    thw=(hn['W']*np.isin(hn['J'],th)).sum(1)
    thumb_reg=np.isin(domO,th)|(thw>0.02)
    fing_reg=np.array([n.startswith('finger') for n in [old.jn[k] for k in domO]])
    for nm,(p,d,t) in POS.items():
        fg=list(zip(p,d))
        for lab,r,h,PP in [('before',old,ho,P),('after',new,hn,Pn)]:
            S=smats(r,side,fg,t)
            _,mf,_=deform_metrics(PP,h['J'],h['W'],h['F'],S,fing_reg)
            _,mt,_=deform_metrics(PP,h['J'],h['W'],h['F'],S,thumb_reg)
            res[f'{side} {nm} {lab}']=dict(fingers=(mf['folded'],mf['collapsed'],mf['stretched']),thumb=(mt['folded'],mt['collapsed'],mt['stretched']),thumb_tris=mt['tris'])
    # curl direction: positive +X on thumb.01/.02 moves thumb tip toward palm centre?
    tipv=np.argmin(((Pn-np.array([-0.234 if side=='R' else 0.234,0.917,0.0057]))**2).sum(1))
    palm=np.array([-0.298 if side=='R' else 0.298,0.94,0.04])
    for a in (0,0.5,1.0,1.4):
        S=smats(new,side,[(0,0)]*4,(a,a*0.85,0,0)); Q=lbs(Pn,hn['J'],hn['W'],S)
        res[f'{side} thumb tip->palm dist a={a}']=round(float(np.linalg.norm(Q[tipv]-palm))*1000,1)
for k,v in res.items(): print(k,v)
json.dump(res,open(OUT+'/verify3.json','w'),indent=1,default=str)
