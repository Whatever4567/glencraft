import sys,subprocess,io;sys.path.insert(0,'.')
from glb import *
from PIL import Image
g=pygltflib.GLTF2().load('tv-final.glb'); blob=bytearray(g.binary_blob())
def app(data):
    while len(blob)%4: blob.append(0)
    off=len(blob); blob.extend(data); g.bufferViews.append(pygltflib.BufferView(buffer=0,byteOffset=off,byteLength=len(data))); return len(g.bufferViews)-1
R0=float(sys.argv[1]); tot=0
for m in g.meshes:
    for p in m.primitives:
        I,_,_=acc(g,blob,p.indices); P,_,_=acc(g,blob,p.attributes.POSITION); n=len(I)//3
        face=m.name.startswith('visual_head') and p.material==7
        tg=min(n,max(4,int(n*(R0*1.6 if face else R0))))
        I.astype(np.uint32).tofile('/tmp/si.bin'); P.astype(np.float32).tofile('/tmp/sp.bin')
        r=subprocess.run(['node','simp.mjs','/tmp/si.bin','/tmp/sp.bin',str(tg),'0.3','a','/tmp/so.bin'],capture_output=True,text=True); assert r.returncode==0,r.stderr[-300:]
        Rr=np.fromfile('/tmp/so.bin',np.uint32); Rr=Rr.astype(np.uint16) if len(P)<65535 else Rr
        if len(Rr)==0: Rr=I[:3].astype(Rr.dtype)
        bv=app(Rr.tobytes()); g.bufferViews[-1].target=34963
        g.accessors.append(pygltflib.Accessor(bufferView=bv,componentType=5123 if Rr.dtype==np.uint16 else 5125,count=len(Rr),type='SCALAR')); p.indices=len(g.accessors)-1; tot+=len(Rr)//3
for im in g.images:
    bv=g.bufferViews[im.bufferView]; I=Image.open(io.BytesIO(bytes(blob[bv.byteOffset:bv.byteOffset+bv.byteLength])))
    if max(I.size)>256:
        s=256/max(I.size); I=I.resize((max(8,int(I.size[0]*s)),max(8,int(I.size[1]*s))),Image.LANCZOS); b=io.BytesIO()
        if I.mode=='RGBA': I.save(b,'PNG',optimize=True); im.mimeType='image/png'
        else: I.convert('RGB').save(b,'JPEG',quality=85); im.mimeType='image/jpeg'
        im.bufferView=app(b.getvalue())
def remap_acc(i,used):
    a=g.accessors[i]; arr,_,_=acc(g,blob,i); arr=np.ascontiguousarray(arr[used])
    bv=app(arr.tobytes()); g.bufferViews[-1].target=34962
    na=pygltflib.Accessor(bufferView=bv,componentType=a.componentType,count=len(arr),type=a.type,normalized=a.normalized)
    if a.min is not None: na.min=arr.min(0).tolist(); na.max=arr.max(0).tolist()
    g.accessors.append(na); return len(g.accessors)-1
for m in g.meshes:
    for p in m.primitives:
        I,_,_=acc(g,blob,p.indices); I=I.ravel(); used,inv=np.unique(I,return_inverse=True)
        for att in ('POSITION','NORMAL','TANGENT','TEXCOORD_0','TEXCOORD_1','COLOR_0','JOINTS_0','WEIGHTS_0'):
            ix=getattr(p.attributes,att,None)
            if ix is not None: setattr(p.attributes,att,remap_acc(ix,used))
        for t in (p.targets or []):
            for k in list(t.keys()): t[k]=remap_acc(t[k],used)
        R=inv.astype(np.uint16 if len(used)<65535 else np.uint32); bv=app(R.tobytes()); g.bufferViews[-1].target=34963
        g.accessors.append(pygltflib.Accessor(bufferView=bv,componentType=5123 if R.dtype==np.uint16 else 5125,count=len(R),type='SCALAR')); p.indices=len(g.accessors)-1
# compact: rebuild a fresh blob with only referenced bufferViews
refs={g.skins[0].inverseBindMatrices}
for m in g.meshes:
    for p in m.primitives:
        refs.add(p.indices); refs|={v for k,v in vars(p.attributes).items() if isinstance(v,int)}
        for t in (p.targets or []): refs|=set(t.values())
used=set(i.bufferView for i in g.images)
for r in refs:
    a=g.accessors[r]
    if a.bufferView is not None: used.add(a.bufferView)
    if a.sparse: used|={a.sparse.indices.bufferView,a.sparse.values.bufferView}
nb=bytearray()
for k,bv in enumerate(g.bufferViews):
    if k not in used: bv.byteLength=0; bv.byteOffset=0; continue
    while len(nb)%4: nb.append(0)
    d=blob[bv.byteOffset:bv.byteOffset+bv.byteLength]; bv.byteOffset=len(nb); nb.extend(d)
g.bufferViews=[bv if bv.byteLength else pygltflib.BufferView(buffer=0,byteOffset=0,byteLength=4) for bv in g.bufferViews]; nb.extend(b'\0'*4)
g.buffers[0].byteLength=len(nb); g.set_binary_blob(bytes(nb)); g.save(sys.argv[2]); print('far tris',tot)
