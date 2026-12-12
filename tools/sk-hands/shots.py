
import sys, numpy as np, os
sys.path.insert(0,'tools/sk-hands')
from skrig import Rig, fist_pose
from metrics import deform_metrics
from render import render, sheet
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True)
base=Rig(); new=Rig('deliver/scottish-base-skhands.glb'); tips=Rig('deliver/scottish-base-skhands-tips.glb')
P1390=np.fromfile('assets/models/fp-hands-1390/skin-R-pos.bin',np.float32).reshape(-1,3).astype(np.float64)
def mesh(r,side,live=False):
    h=r.hand(side); P=h['P'].copy()
    if live: P=P1390 if side=='R' else P1390*np.array([-1,1,1])
    return P,h['J'],h['W'],h['F']
def poses(side,t):
    wr=lambda a: {'hand.%s'%side:((1,0,0),a)}
    return [('open (rest)',{}),('fist 1.4 rad'+(' +.03' if t else ''),fist_pose(side,1.4,0.0,tips=t)),('grip 0.8',fist_pose(side,0.8,0.0,tips=t)),('wrist +60',wr(1.05)),('wrist -60',wr(-1.05))]
def shoot(side,fname):
    ims=[]
    ph,_=base.frame('hand.%s'%side); c=ph+np.array([0,-0.07,0])
    for lab,r,live,t in [('LIVE (1.2.303)',base,True,False),('SKULPTER',new,False,False),('SKULPTER +tips',tips,False,True)]:
        P,J,W,F=mesh(r,side,live)
        reg=P[:,1]<1.02; Fh=F[reg[F].all(1)]
        for nm,pose in poses(side,t):
            S=r.skinmats(pose); Q,m,bad=deform_metrics(P,J,W,F,S,P[:,1]<0.985)
            sx=1 if side=='L' else -1
            cc=ph+np.array([0,-0.045,0]) if 'wrist' in nm else c; sc=1900 if 'wrist' in nm else 2600
            for vd in [(sx*0.15,0.35,0.92),(1,0.1,0)]:
                ims.append(render([(Q,Fh,(205,175,155))],vd,(0,1,0),cc,sc,size=(300,300),title=f'{lab} {nm}'))
    sheet(ims,10).save(os.path.join(OUT,fname))
shoot('R','hands-R-before-after.png'); shoot('L','hands-L-before-after.png')
# FP close-up: camera above/behind the wrist looking down the hand (FP reads ~0.25-0.35 m from the eye)
ims=[]
for lab,r,live,t in [('LIVE FP close',base,True,False),('SKULPTER FP close',new,False,False)]:
    P,J,W,F=mesh(r,'R',live); reg=P[:,1]<1.06; Fh=F[reg[F].all(1)]
    ph,_=base.frame('hand.R')
    for nm,pose in [('open',{}),('relaxed 0.45',fist_pose('R',0.45,0.0)),('fist 1.4',fist_pose('R',1.4,0.0)),('pistol-like',{**fist_pose('R',1.2,0.0),'finger.R.0.01':((1,0,0),0.2),'finger.R.0.02':((1,0,0),0.3)})]:
        S=r.skinmats(pose); Q=__import__('skrig').lbs(P,J,W,S)
        ims.append(render([(Q,Fh,(205,175,155))],(0.25,-0.55,-0.8),(0,0,1),ph+np.array([0,-0.05,0.01]),4200,size=(380,380),title=f'{lab} {nm}'))
sheet(ims,4).save(os.path.join(OUT,'hands-FP-closeup.png'))
print('ok')
