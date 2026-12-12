
import numpy as np
from PIL import Image, ImageDraw
def render(meshes, view_dir, up, center, scale, size=(520,520), title=None):
    # meshes: list of (V,F,color)
    d=np.array(view_dir,float); d/=np.linalg.norm(d); u=np.array(up,float); u-=d*(u@d); u/=np.linalg.norm(u); r=np.cross(d,u)
    Wd,Ht=size; zb=np.full((Ht,Wd),np.inf); img=np.full((Ht,Wd,3),235,np.uint8)
    L=-d*0.6+u*0.5+r*0.3; L/=np.linalg.norm(L)
    for V,F,col in meshes:
        X=(V-center); sx=X@r*scale+Wd/2; sy=-(X@u)*scale+Ht/2; sz=X@d
        T=F
        a=V[T[:,1]]-V[T[:,0]]; bb=V[T[:,2]]-V[T[:,0]]; n=np.cross(a,bb); nl=np.linalg.norm(n,axis=1)+1e-12; n/=nl[:,None]
        sh=np.abs(n@L)*0.75+0.25
        for t in range(len(T)):
            i0,i1,i2=T[t]; xs=np.array([sx[i0],sx[i1],sx[i2]]); ys=np.array([sy[i0],sy[i1],sy[i2]]); zs=np.array([sz[i0],sz[i1],sz[i2]])
            x0,x1=int(max(0,np.floor(xs.min()))),int(min(Wd-1,np.ceil(xs.max()))); y0,y1=int(max(0,np.floor(ys.min()))),int(min(Ht-1,np.ceil(ys.max())))
            if x1<x0 or y1<y0: continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1)+0.5,np.arange(y0,y1+1)+0.5)
            den=(ys[1]-ys[2])*(xs[0]-xs[2])+(xs[2]-xs[1])*(ys[0]-ys[2])
            if abs(den)<1e-12: continue
            w0=((ys[1]-ys[2])*(gx-xs[2])+(xs[2]-xs[1])*(gy-ys[2]))/den; w1=((ys[2]-ys[0])*(gx-xs[2])+(xs[0]-xs[2])*(gy-ys[2]))/den; w2=1-w0-w1
            m=(w0>=-1e-6)&(w1>=-1e-6)&(w2>=-1e-6)
            if not m.any(): continue
            z=w0*zs[0]+w1*zs[1]+w2*zs[2]
            sub=zb[y0:y1+1,x0:x1+1]; upd=m&(z<sub)
            sub[upd]=z[upd]; img[y0:y1+1,x0:x1+1][upd]=(np.array(col)*sh[t]).astype(np.uint8)
    im=Image.fromarray(img)
    if title: ImageDraw.Draw(im).text((6,6),title,fill=(0,0,0))
    return im
def sheet(ims,cols):
    w,h=ims[0].size; rows=(len(ims)+cols-1)//cols; S=Image.new('RGB',(w*cols,h*rows),(255,255,255))
    for k,im in enumerate(ims): S.paste(im,((k%cols)*w,(k//cols)*h))
    return S
