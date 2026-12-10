# Wire Visualz texture sets into a finished GLB (in place of existing images). Usage: wire_tex.py in out armSize kilt,hose,leather,boot,buckle,arm,bracer
import sys,io; sys.path.insert(0,'.')
from glb import *
from PIL import Image
V='/workspace/visualz-kilt-tex/'
src,dst,AS=sys.argv[1],sys.argv[2],int(sys.argv[3]); TC=int(sys.argv[5]) if len(sys.argv)>5 else 1024; want=set(sys.argv[4].split(',')) if len(sys.argv)>4 else set()
g=pygltflib.GLTF2().load(src); blob=bytearray(g.binary_blob())
def add_img(path,size,kind):
    im=Image.open(path); im=im.convert('RGB')
    if im.size[0]>size: im=im.resize((size,size),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,'JPEG',quality=92 if kind=='color' else 90,subsampling=0)
    data=b.getvalue()
    while len(blob)%4: blob.append(0)
    off=len(blob); blob.extend(data); g.bufferViews.append(pygltflib.BufferView(buffer=0,byteOffset=off,byteLength=len(data)))
    g.images.append(pygltflib.Image(bufferView=len(g.bufferViews)-1,mimeType='image/jpeg'))
    samp=0 if g.samplers else None
    g.textures.append(pygltflib.Texture(source=len(g.images)-1,sampler=samp)); return len(g.textures)-1
SETS={  # key: (material names, file stem, size, metal factor)
 'kilt':(['Scottish_KiltTartan_Pleated'],'png/kilt_1024',1024,1.0),
 'hose':(['Scottish_Hose_e6decb'],'png/hose_1024',1024,1.0),
 'leather':(['Scottish_BrownLeather_4a2e1b'],'png/leather_dark_1024',1024,1.0),
 'boot':(['Scottish_BrogueLeather_4a2e1b'],'png/boot_1024',1024,1.0),
 'buckle':(['Scottish_Silver_d9dde0'],'png/buckle_2048',2048,0.7),
 'arm':(['FP_ArmSkin'],'fp-arms/FP_ArmSkin_2048',AS,1.0),
 'bracer':(['FP_BracerLeather'],'fp-arms/FP_BracerLeather_1024',1024,1.0),
}
used=set()
for k in want:
    names,stem,size,mf=SETS[k]
    if k not in ('arm',): size=min(size,TC)
    ext=lambda kind: (V+stem+'_'+kind+('.jpg' if kind=='color' and k in('arm','bracer') else '.png'))
    tc=add_img(ext('color'),size,'color'); tn=add_img(ext('normal'),size,'n'); to=add_img(ext('orm'),size,'o')
    for mi,m in enumerate(g.materials):
        if m.name not in names: continue
        pb=m.pbrMetallicRoughness
        pb.baseColorTexture=pygltflib.TextureInfo(index=tc); pb.baseColorFactor=[1,1,1,1]
        pb.metallicRoughnessTexture=pygltflib.TextureInfo(index=to); pb.metallicFactor=mf; pb.roughnessFactor=1.0
        m.normalTexture=pygltflib.NormalMaterialTexture(index=tn,scale=0.6 if k=='arm' else (0.8 if k=='buckle' else 1.0))
        m.occlusionTexture=pygltflib.OcclusionTextureInfo(index=to,texCoord=1)
        used.add(mi)
# aoMap needs uv2: TEXCOORD_1 shares the TEXCOORD_0 accessor (no extra data)
for m in g.meshes:
    for p in m.primitives:
        if p.material in used and p.attributes.TEXCOORD_0 is not None: p.attributes.TEXCOORD_1=p.attributes.TEXCOORD_0
# prune textures/images no material references any more (compact.py then drops their bytes)
def tinfos(m):
    pb=m.pbrMetallicRoughness; out=[]
    for ti in (pb.baseColorTexture,pb.metallicRoughnessTexture,m.normalTexture,m.occlusionTexture,m.emissiveTexture):
        if ti is not None: out.append(ti)
    return out
ref=sorted({ti.index for m in g.materials for ti in tinfos(m)})
tmap={o:i for i,o in enumerate(ref)}; imgs=sorted({g.textures[o].source for o in ref}); imap={o:i for i,o in enumerate(imgs)}
newT=[g.textures[o] for o in ref]
for tx in newT: tx.source=imap[tx.source]
g.images=[g.images[o] for o in imgs]; g.textures=newT
for m in g.materials:
    for ti in tinfos(m): ti.index=tmap[ti.index]
g.buffers[0].byteLength=len(blob); g.set_binary_blob(bytes(blob)); g.save(dst); print('wired',sorted(want))
