import sys;sys.path.insert(0,'.')
from glb import *
g=pygltflib.GLTF2().load(sys.argv[1]); blob=g.binary_blob()
refs=[]
def R(i):
    if i is not None and i not in refs: refs.append(i)
for s in g.skins: R(s.inverseBindMatrices)
for m in g.meshes:
    for p in m.primitives:
        R(p.indices); [R(v) for k,v in vars(p.attributes).items() if isinstance(v,int)]
        for t in (p.targets or []): [R(v) for v in t.values()]
for an in g.animations or []:
    for s in an.samplers: R(s.input); R(s.output)
amap={o:n for n,o in enumerate(refs)}
bvs=[]; 
def BV(i):
    if i is not None and i not in bvs: bvs.append(i)
for r in refs:
    a=g.accessors[r]; BV(a.bufferView)
    if a.sparse: BV(a.sparse.indices.bufferView); BV(a.sparse.values.bufferView)
for im in g.images: BV(im.bufferView)
bmap={o:n for n,o in enumerate(bvs)}; nb=bytearray(); newbv=[]
for o in bvs:
    bv=g.bufferViews[o]
    while len(nb)%4: nb.append(0)
    d=blob[bv.byteOffset:bv.byteOffset+bv.byteLength]
    newbv.append(pygltflib.BufferView(buffer=0,byteOffset=len(nb),byteLength=bv.byteLength,byteStride=bv.byteStride,target=bv.target)); nb.extend(d)
newacc=[]
for r in refs:
    a=g.accessors[r]
    if a.bufferView is not None: a.bufferView=bmap[a.bufferView]
    else: a.byteOffset=None
    if a.sparse: a.sparse.indices.bufferView=bmap[a.sparse.indices.bufferView]; a.sparse.values.bufferView=bmap[a.sparse.values.bufferView]
    newacc.append(a)
for s in g.skins: s.inverseBindMatrices=amap[s.inverseBindMatrices]
for m in g.meshes:
    for p in m.primitives:
        p.indices=amap[p.indices]
        for k,v in list(vars(p.attributes).items()):
            if isinstance(v,int): setattr(p.attributes,k,amap[v])
        for t in (p.targets or []):
            for k in list(t.keys()): t[k]=amap[t[k]]
for im in g.images: im.bufferView=bmap[im.bufferView]
g.accessors=newacc; g.bufferViews=newbv
while len(nb)%4: nb.append(0)
g.buffers[0].byteLength=len(nb); g.set_binary_blob(bytes(nb)); g.save(sys.argv[2]); print(sys.argv[2],len(nb))
