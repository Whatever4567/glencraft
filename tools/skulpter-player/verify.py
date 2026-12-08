import sys; sys.path.insert(0,'/workspace/gc-skplayer/tools'); from glb import *
import os; A,ab=load(os.environ.get('ORIG','/workspace/gc-skplayer/repo/assets/models/scottish-base-v2/scottish-base.glb')); B,bb=load(sys.argv[1] if len(sys.argv)>1 else '/workspace/gc-skplayer/out/player-base-near.glb')
out=[]
def rig(j,b):
  sk=j['skins'][0]; names=[j['nodes'][i]['name'] for i in sk['joints']]
  par={j['nodes'][c]['name']:n.get('name') for n in j['nodes'] for c in n.get('children',[])}
  D={'translation':[0,0,0],'rotation':[0,0,0,1],'scale':[1,1,1]}
  rest=np.array([sum((list(j['nodes'][i].get(k,D[k])) for k in D),[]) for i in sk['joints']])
  return names,par,rest,acc(j,b,sk['inverseBindMatrices']),[n.get('name') for n in j['nodes']],[m['name'] for m in j['materials']],[(m['name'],[j['materials'][p['material']]['name'] for p in m['primitives']],m.get('extras')) for m in j['meshes']]
ra,rb=rig(A,ab),rig(B,bb)
for l,x,y in zip(['joint names+order (40)','parent hierarchy','rest pose TRS (tol 1e-5)','inverse bind matrices (tol 1e-5)','node names','material slots','mesh->primitive->material + morph target names'],ra,rb):
  same = (np.abs(np.array(x)-np.array(y)).max()<1e-5) if isinstance(x,np.ndarray) else x==y
  out.append(f"{l}: {'IDENTICAL' if same else 'DIFF'}")
tri=lambda j,b: sum(len(acc(j,b,p['indices']))//3 for m in j['meshes'] for p in m['primitives'])
out.append(f"tris: original {tri(A,ab)} -> new {tri(B,bb)}")
print('\n'.join(out)); open(sys.argv[2] if len(sys.argv)>2 else '/workspace/gc-skplayer/out/rig-diff.txt','w').write('\n'.join(out)+'\n')
