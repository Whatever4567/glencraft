# Procedural, tileable 512 px skin detail texture for the face and neck (GLX-MDLNECK). Written from scratch by Modelz; CC0.
# R = micro height (pores + fine polygonal skin relief), G = albedo mottle (0.5 = neutral), B = low-frequency redness (0 = none).
# Data texture: sample it linear, not sRGB. Run from the repo root: python3 tools/face-source/gen_skin_detail_mdl.py
import numpy as np
from PIL import Image
N=512; rng=np.random.default_rng(1505)
k=np.fft.fftfreq(N)[:,None]; l=np.fft.fftfreq(N)[None,:]; kk=np.sqrt(k*k+l*l)
def band(lo,hi,seed):
    r=np.random.default_rng(seed); f=np.fft.fft2(r.standard_normal((N,N)))
    m=np.exp(-((kk-(lo+hi)/2)/((hi-lo)/2+1e-9))**2); return np.real(np.fft.ifft2(f*m))
def norm(a): a=a-a.min(); return a/(a.max()+1e-9)
yy,xx=np.mgrid[0:N,0:N]
# pores: ~5000 small, shallow pits (face pores are finer and denser than the back of the hand)
por=np.zeros((N,N))
for _ in range(5000):
    cx,cy=rng.uniform(0,N,2); s=rng.uniform(0.6,1.2); d=rng.uniform(0.4,1.0)
    x0,y0=int(cx),int(cy)
    for dy in range(-3,4):
        for dx in range(-3,4):
            px,py=(x0+dx)%N,(y0+dy)%N
            por[py,px]-=d*np.exp(-((x0+dx-cx)**2+(y0+dy-cy)**2)/(2*s*s))
def worley(cells,seed,stretch=1.0):
    r=np.random.default_rng(seed); pts=r.uniform(0,1,(cells,cells,2))
    wx=band(0.004,0.02,seed+50)*2.0; wy=band(0.004,0.02,seed+60)*2.0
    gx=(xx/N*cells+wx*0.15)%cells; gy=(yy/N*cells+wy*0.15)%cells
    cx=np.floor(gx).astype(int); cy=np.floor(gy).astype(int)
    f1=np.full((N,N),9.0); f2=np.full((N,N),9.0)
    for dy in (-1,0,1):
        for dx in (-1,0,1):
            nx=(cx+dx)%cells; ny=(cy+dy)%cells; P=pts[ny,nx]
            px=cx+dx+P[...,0]; py=cy+dy+P[...,1]
            d=np.sqrt(((gx-px)*stretch)**2+(gy-py)**2)
            f2=np.where(d<f1,f1,np.minimum(f2,d)); f1=np.minimum(f1,d)
    return f2-f1
w=-np.exp(-worley(40,21,1.15)/0.06)
fine=band(0.10,0.30,23)
H=norm(0.62*norm(por)+0.23*norm(w)+0.15*norm(fine))
mot=0.7*band(0.002,0.006,24)+0.3*band(0.006,0.02,25)
mot=(mot-mot.mean())/mot.std()*0.10
for _ in range(60):   # a few faint freckles
    cx,cy=rng.uniform(0,N,2); s=rng.uniform(0.9,2.0); a=rng.uniform(0.04,0.10)
    dx=((xx-cx+N/2)%N)-N/2; dy=((yy-cy+N/2)%N)-N/2; mot-=a*np.exp(-(dx*dx+dy*dy)/(2*s*s))
G=np.clip(0.5+mot,0,1)
red=band(0.003,0.010,26); B=np.clip((red-red.mean())/red.std()*0.25+0.35,0,1)
img=np.stack([H,G,B],-1)
Image.fromarray((img*255+0.5).astype(np.uint8),'RGB').save('assets/tex/skin-detail-mdl.webp',quality=90,method=6)
print('ok', img.shape)
