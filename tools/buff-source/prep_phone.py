# Undo the v1.2.276 phone chest sculpt on prims that share vertex order with the TV file, so the same buff field applies once.
import sys;sys.path.insert(0,'.')
from glb import *
a=pygltflib.GLTF2().load('src-tv.glb');ab=a.binary_blob();b=pygltflib.GLTF2().load('src-phone.glb');bb=bytearray(b.binary_blob())
def wr(g,blob,i,arr):
    A=g.accessors[i];bv=g.bufferViews[A.bufferView];off=bv.byteOffset+(A.byteOffset or 0);dt=np.dtype(CT[A.componentType]);n=arr.shape[1]
    st=bv.byteStride or dt.itemsize*n; arr=arr.astype(dt)
    for k in range(len(arr)): bb[off+k*st:off+k*st+dt.itemsize*n]=arr[k].tobytes()
    if A.max is not None and n==3: A.min=arr.min(0).tolist();A.max=arr.max(0).tolist()
c=0
for ma,mb in zip(a.meshes,b.meshes):
  for pa,pb in zip(ma.primitives,mb.primitives):
    if a.accessors[pa.attributes.POSITION].count!=b.accessors[pb.attributes.POSITION].count: continue
    for att in ('POSITION','NORMAL','TANGENT'):
      ia=getattr(pa.attributes,att);ib=getattr(pb.attributes,att)
      if ia is not None and ib is not None: wr(b,bb,ib,acc(a,ab,ia)[0]); c+=1
b.set_binary_blob(bytes(bb)); b.save('phone-base.glb'); print('copied',c)
