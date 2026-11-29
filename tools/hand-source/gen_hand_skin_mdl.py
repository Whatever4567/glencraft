# Procedural, tileable skin detail texture for the FP hand (GLX-MDLHAND). Written from scratch by Modelz; CC0.
# R = micro height (pores + diamond skin wrinkles), G = albedo mottle (0.5 = neutral), B = water droplet height (0 = dry).
import numpy as np
from PIL import Image
N=512; rng=np.random.default_rng(1480)
k=np.fft.fftfreq(N)[:,None]; l=np.fft.fftfreq(N)[None,:]; kk=np.sqrt(k*k+l*l)
def band(lo,hi,seed):
    r=np.random.default_rng(seed); f=np.fft.fft2(r.standard_normal((N,N)))
    m=np.exp(-((kk-(lo+hi)/2)/((hi-lo)/2+1e-9))**2); return np.real(np.fft.ifft2(f*m))
def norm(a): a=a-a.min(); return a/(a.max()+1e-9)
def blur(a,s):
    return np.real(np.fft.ifft2(np.fft.fft2(a)*np.exp(-(kk*N)**2*(2*np.pi**2)*(s/N)**2*N*N/N/N*1.0)))
yy,xx=np.mgrid[0:N,0:N]
# pores: ~3500 small pits, wrapped gaussians
por=np.zeros((N,N))
for _ in range(3500):
    cx,cy=rng.uniform(0,N,2); s=rng.uniform(0.7,1.6); d=rng.uniform(0.5,1.0)
    x0,y0=int(cx),int(cy)
    for dy in range(-4,5):
        for dx in range(-4,5):
            px,py=(x0+dx)%N,(y0+dy)%N
            por[py,px]-=d*np.exp(-((x0+dx-cx)**2+(y0+dy-cy)**2)/(2*s*s))
# skin micro-relief: polygonal plates (tileable Worley F2-F1 grooves), two scales, lightly stretched, edges warped by noise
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
w=-np.exp(-worley(22,3,1.25)/0.06)-0.5*np.exp(-worley(48,4,1.0)/0.07)
fine=band(0.08,0.25,7)
H=0.55*norm(por)+0.33*norm(w)+0.12*norm(fine)
H=norm(H)
# albedo mottle: low-freq blotches + sparse faint freckles
mot=0.75*band(0.002,0.006,8)+0.25*band(0.006,0.02,9)
mot=(mot-mot.mean())/mot.std()*0.12
for _ in range(120):
    cx,cy=rng.uniform(0,N,2); s=rng.uniform(1.0,2.6); a=rng.uniform(0.05,0.15)
    dx=((xx-cx+N/2)%N)-N/2; dy=((yy-cy+N/2)%N)-N/2; mot-=a*np.exp(-(dx*dx+dy*dy)/(2*s*s))
G=np.clip(0.5+mot,0,1)
# droplets: domes of varied size, wrapped, non-overlapping-ish
D=np.zeros((N,N)); placed=[]
for _ in range(4000):
    if len(placed)>=170: break
    r=rng.choice([rng.uniform(3,6),rng.uniform(6,11),rng.uniform(11,18)],p=[0.55,0.35,0.10]); cx,cy=rng.uniform(0,N,2)
    ok=all(min(abs(cx-px),N-abs(cx-px))**2+min(abs(cy-py),N-abs(cy-py))**2>(r+pr+3)**2 for px,py,pr in placed)
    if not ok: continue
    placed.append((cx,cy,r)); ex=rng.uniform(0.85,1.25)
    dx=((xx-cx+N/2)%N)-N/2; dy=(((yy-cy+N/2)%N)-N/2)*ex
    q=1-(dx*dx+dy*dy)/(r*r); D=np.maximum(D,np.sqrt(np.clip(q,0,1)))
img=np.stack([H,G,D],-1)
Image.fromarray((img*255+0.5).astype(np.uint8),'RGB').save('assets/tex/hand-skin-detail-mdl.webp',quality=90,method=6)
Image.fromarray((img*255+0.5).astype(np.uint8),'RGB').save('tex-skin-detail-preview.png')
print('drops',len(placed))
