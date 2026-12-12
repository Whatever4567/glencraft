
import sys, numpy as np
sys.path.insert(0,'/tmp/skulpter/work')
src=open('/tmp/skulpter/work/verify3.py').read().split("res={}")[0]
sys.argv=['x',sys.argv[1]]; exec(src)
from render import render, sheet
ims=[]
for side in 'RL':
    sx=1 if side=='R' else -1
    hn=new.hand(side); ho=old.hand(side); F=hn['F']; Fh=F[(hn['P'][:,1]<1.0)[F].all(1)]
    c=np.array([-0.28*sx,0.93,0.03])
    for nm in ['rest','empty','fist','pick']:
        if nm=='rest': p,d,t=[0]*4,[0]*4,(0,0,0,0)
        else: p,d,t=POS[nm]
        for lab,r,h in [('LIVE',old,ho),('NEW',new,hn)]:
            S=smats(r,side,list(zip(p,d)),t); Q=lbs(h['P'],h['J'],h['W'],S)
            for vd in [(-1*sx,0,0.3),(-0.3*sx,0.2,1)]:
                ims.append(render([(Q,Fh,(205,175,155))],vd,(0,1,0),c,3800,size=(300,300),title=f'{lab} {side} {nm}'))
sheet(ims,8).save(sys.argv[1]+'/sheet_thumb_poses.png')
