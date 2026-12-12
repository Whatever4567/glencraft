import numpy as np,io,sys; sys.path.insert(0,'.')
from PIL import Image,ImageFilter
from glb import *
from scipy.ndimage import gaussian_filter, zoom
rng=np.random.default_rng(7)
g=pygltflib.GLTF2().load('src-tv.glb'); b=g.binary_blob(); im=g.images[6]; bv=g.bufferViews[im.bufferView]
H=Image.open(io.BytesIO(b[bv.byteOffset:bv.byteOffset+bv.byteLength])).convert('RGB'); S=H.size[0]
U0,U1,V0,V1=0.565,0.765,0.115,0.995
crop=H.crop((int(U0*S),int(V0*S),int(U1*S),int(V1*S)))
N=int(sys.argv[1]); OUT=sys.argv[2]; import os; os.makedirs(OUT,exist_ok=True)
base=np.asarray(crop.resize((N,N),Image.LANCZOS)).astype(np.float32)/255
bl=gaussian_filter(base,(N/256,N/256*0.25,0)); base=0.55*base+0.45*bl
# isotropic-on-surface noise: generate on (N rows x N*ratio cols) then stretch in u
ratio=(U1-U0)/(V1-V0); cols=max(64,int(N*ratio))
def noise(sig,amp):
    n=gaussian_filter(rng.standard_normal((N,cols)),sig); n/=n.std()+1e-9
    return zoom(n,(1,N/cols),order=1)[:N,:N]*amp
pore=noise(1.2*N/4096,1)-0.6*noise(4*N/4096,1)
mott=noise(40*N/4096,1)
col=base*(1+0.02*mott[...,None])-0.02*np.clip(pore,0,None)[...,None]
col[...,0]*=1+0.02*noise(80*N/4096,1)  # subtle redness variation
Image.fromarray((np.clip(col,0,1)*255).astype(np.uint8)).save(OUT+'/arm_basecolor.jpg',quality=93)
h=-0.6*np.clip(pore,0,None)+0.25*noise(2.5*N/4096,1)+0.6*noise(18*N/4096,1)*0.3
gy,gx=np.gradient(h); st=0.9*(N/4096)
nx,ny=-gx*st*ratio**-0.0,-gy*st; nz=np.ones_like(h); L=np.sqrt(nx*nx+ny*ny+nz*nz)
nm=np.stack([nx/L,ny/L,nz/L],-1)*0.5+0.5
Image.fromarray((nm*255).astype(np.uint8)).save(OUT+'/arm_normal.png',optimize=False,compress_level=6)
rough=np.clip(0.52+0.06*pore+0.04*mott,0.3,0.8)
ao=np.clip(1-0.15*np.clip(pore,0,None),0.6,1)
Image.fromarray((np.stack([ao,rough,np.zeros_like(ao)],-1)*255).astype(np.uint8)).save(OUT+'/arm_orm.jpg',quality=93)
# bracer leather 2K (u wraps 2x around, v along forearm)
M=max(512,N//2)
def n2(sig,shape=(M,M)):
    n=gaussian_filter(rng.standard_normal(shape),sig,mode='wrap'); return n/(n.std()+1e-9)
grain=n2(1.5)-0.5*n2(5); wear=n2(60); v=np.linspace(0,1,M)[:,None]*np.ones((1,M))
bands=np.zeros((M,M)); stitch=np.zeros((M,M))
for c in (0.18,0.5,0.82):
    bd=np.exp(-((v-c)/0.035)**8); bands=np.maximum(bands,bd)
    for e in (c-0.028,c+0.028):
        row=np.exp(-((v-e)/0.004)**2); dash=(np.sin(np.linspace(0,2*np.pi*90,M))>0.2)[None,:]
        stitch=np.maximum(stitch,row*dash)
edge=np.exp(-(v/0.03)**2)+np.exp(-((1-v)/0.03)**2)
basec=np.array([0.27,0.165,0.095])
colb=basec[None,None]*(1+0.10*grain[...,None]+0.12*wear[...,None])
colb*= (1-0.30*bands[...,None]); colb=colb*(1-0.25*edge[...,None])+0.0
colb=colb*(1-stitch[...,None])+stitch[...,None]*np.array([0.55,0.47,0.36])
Image.fromarray((np.clip(colb,0,1)*255).astype(np.uint8)).save(OUT+'/bracer_basecolor.jpg',quality=92)
hb=0.4*grain+3.0*bands-1.5*edge+1.2*stitch
gy,gx=np.gradient(gaussian_filter(hb,1)); nx,ny=-gx*1.5,-gy*1.5; nz=np.ones_like(hb); L=np.sqrt(nx*nx+ny*ny+nz*nz)
Image.fromarray(((np.stack([nx/L,ny/L,nz/L],-1)*0.5+0.5)*255).astype(np.uint8)).save(OUT+'/bracer_normal.png')
rb=np.clip(0.62+0.08*grain-0.12*wear*0.5-0.1*bands,0.35,0.9); aob=np.clip(1-0.35*edge-0.2*stitch,0.5,1)
Image.fromarray((np.stack([aob,rb,np.zeros_like(rb)],-1)*255).astype(np.uint8)).save(OUT+'/bracer_orm.jpg',quality=92)
print('done')
