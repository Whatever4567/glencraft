# Re-encode images to JPEG with quality tiers; optionally downscale. Usage: reenc.py in out [scale_pack] 
import sys,io; sys.path.insert(0,'.')
from glb import *
from PIL import Image
src,dst=sys.argv[1],sys.argv[2]
g=pygltflib.GLTF2().load(src); blob=bytearray(g.binary_blob())
def tinfos(m):
    pb=m.pbrMetallicRoughness
    return [(n,ti) for n,ti in (('col',pb.baseColorTexture),('mr',pb.metallicRoughnessTexture),('n',m.normalTexture),('ao',m.occlusionTexture)) if ti is not None]
use={}
for m in g.materials:
    for n,ti in tinfos(m): use.setdefault(g.textures[ti.index].source,set()).add((m.name,n))
tot0=tot1=0
for i,im in enumerate(g.images):
    bv=g.bufferViews[im.bufferView]; data=bytes(blob[bv.byteOffset:bv.byteOffset+bv.byteLength]); I=Image.open(io.BytesIO(data)); tot0+=len(data)
    roles=use.get(i,set()); kinds={k for _,k in roles}
    if I.mode in ('RGBA','LA') or 'transparency' in I.info:
        tot1+=len(data); print(i,'alpha -> kept PNG'); continue
    q=85 if kinds=={'col'} else 88
    J=I.convert('RGB'); b=io.BytesIO(); J.save(b,'JPEG',quality=q,optimize=True)
    nd=b.getvalue()
    if len(nd)<len(data) or im.mimeType=='image/png':
        if len(nd)<len(data):
            while len(blob)%4: blob.append(0)
            off=len(blob); blob.extend(nd)
            g.bufferViews.append(pygltflib.BufferView(buffer=0,byteOffset=off,byteLength=len(nd))); im.bufferView=len(g.bufferViews)-1
            im.mimeType='image/jpeg'; tot1+=len(nd); print(i,I.size,I.mode,len(data)//1000,'->',len(nd)//1000,sorted(roles)[:2]); continue
    tot1+=len(data)
print('images MB',tot0/1e6,'->',tot1/1e6)
g.buffers[0].byteLength=len(blob); g.set_binary_blob(bytes(blob)); g.save(dst)
