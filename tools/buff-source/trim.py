import sys,subprocess;sys.path.insert(0,'.')
from glb import *
src,dst=sys.argv[1],sys.argv[2]; jobs=sys.argv[3:]
g=pygltflib.GLTF2().load(src); blob=bytearray(g.binary_blob())
for j in jobs:
    mn,pi,tgt,err,lock=j.split(':'); m=[x for x in g.meshes if x.name==mn][0]; p=m.primitives[int(pi)]
    I,_,_=acc(g,blob,p.indices); P,_,_=acc(g,blob,p.attributes.POSITION)
    I.astype(np.uint32).tofile('/tmp/si.bin'); P.astype(np.float32).tofile('/tmp/sp.bin')
    print(subprocess.run(['node','simp.mjs','/tmp/si.bin','/tmp/sp.bin',tgt,err,lock,'/tmp/so.bin'],capture_output=True,text=True).stdout.strip())
    R=np.fromfile('/tmp/so.bin',np.uint32); R=R.astype(np.uint16) if len(P)<65535 else R
    while len(blob)%4: blob.append(0)
    off=len(blob); blob+=R.tobytes(); g.bufferViews.append(pygltflib.BufferView(buffer=0,byteOffset=off,byteLength=R.nbytes,target=34963))
    g.accessors.append(pygltflib.Accessor(bufferView=len(g.bufferViews)-1,componentType=5123 if R.dtype==np.uint16 else 5125,count=len(R),type='SCALAR')); p.indices=len(g.accessors)-1
g.buffers[0].byteLength=len(blob); g.set_binary_blob(bytes(blob)); g.save(dst)
t=sum(g.accessors[p.indices].count//3 for m in g.meshes for p in m.primitives); print('total tris',t)
