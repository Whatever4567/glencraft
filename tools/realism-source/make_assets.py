# GLX-REAL1460 asset builder. Inputs (CC0, Poly Haven), download next to this script:
#   https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/fir_tree_01/fir_tree_01_twig_diff_1k.jpg
#   https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/fir_tree_01/fir_tree_01_twig_alpha_1k.jpg
#   https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/grass_medium_01/grass_medium_01_diff_1k.jpg
#   https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/grass_medium_01/grass_medium_01_alpha_1k.jpg
# After building, the stray bits in pine_sprigs.webp are cleared (see the cleanup block at the end).
from PIL import Image, ImageFilter, ImageDraw
import random, math, os
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','assets','realism'); os.makedirs(OUT, exist_ok=True)
def rgba(n):
    d=Image.open(n+'_diff_1k.jpg').convert('RGB'); a=Image.open(n+'_alpha_1k.jpg').convert('L').resize(d.size)
    d.putalpha(a); return d
def bleed(im, it=6):
    # spread opaque colour into transparent area so mip/filtering never shows white fringes
    im=im.copy(); base=im.copy()
    for _ in range(it):
        bl=base.filter(ImageFilter.MaxFilter(3))
        base=Image.alpha_composite(bl, base)
    out=base.copy(); out.putalpha(im.getchannel('A')); return out
def grade(im, mul, add=(0,0,0), sat=1.0):
    px=im.load(); w,h=im.size
    for y in range(h):
        for x in range(w):
            r,g,b,a=px[x,y]
            l=0.3*r+0.59*g+0.11*b
            r=l+(r-l)*sat; g=l+(g-l)*sat; b=l+(b-l)*sat
            px[x,y]=(max(0,min(255,int(r*mul[0]+add[0]))),max(0,min(255,int(g*mul[1]+add[1]))),max(0,min(255,int(b*mul[2]+add[2]))),a)
    return im
# ---------- 1) pine needle sprigs (Poly Haven fir_tree_01 twig atlas, CC0) ----------
tw=rgba('fir_tree_01_twig')  # 1024
# two big sprigs: (320,410)-(660,790) and (650,470)-(980,850) in 1k coords
A=tw.crop((316,404,664,796)).rotate(0); B=tw.crop((648,462,984,854))
atlas=Image.new('RGBA',(512,256),(0,0,0,0))
for i,c in enumerate([A,B]):
    c=c.resize((256,256), Image.LANCZOS); atlas.alpha_composite(c,(i*256,0))
# needles point up in the source; flip so the sprig hangs (tip down) when the card's v=0 is the attach edge
atlas=grade(atlas,(0.62,0.80,0.66),(4,8,4),sat=0.85)  # darker, cooler highland pine green
a=atlas.getchannel('A').point(lambda v: 255 if v>110 else 0)  # hard cut-out mask (alpha test, no blending)
atlas.putalpha(a); atlas=bleed(atlas)
atlas.save(OUT+'/pine_sprigs.webp','WEBP',quality=82,method=6)
# ---------- 2) heather clump: CC0 grass clump base (Poly Haven grass_medium_01) + painted flower spikes ----------
gm=rgba('grass_medium_01')
clump=gm.crop((210,760,500,900))  # bottom grass clump
clump=clump.resize((256,124),Image.LANCZOS)
clump=grade(clump,(0.55,0.62,0.48),(10,6,6),sat=0.7)   # wiry dark heather foliage
hea=Image.new('RGBA',(256,256),(0,0,0,0)); hea.alpha_composite(clump,(0,132))
dr=ImageDraw.Draw(hea); random.seed(1460)
pal=[(122,62,128),(148,78,150),(168,96,168),(104,52,112),(186,120,182),(132,70,140)]
for s in range(46):
    x0=random.uniform(14,242); top=random.uniform(30,150); bend=random.uniform(-14,14)
    pts=[]; n=14
    for k in range(n+1):
        t=k/n; y=250-(250-top)*t; x=x0+bend*t*t; pts.append((x,y))
    dr.line(pts,fill=(58,52,34,255),width=2)
    # flowers on the top 55% of the spike: little bells
    for k in range(int(n*0.45),n+1):
        x,y=pts[k]; t=k/n
        for j in range(3):
            fx=x+random.uniform(-5,5)*(1.1-t*0.4); fy=y+random.uniform(-3,3); r=random.uniform(2.0,3.6)*(1.15-0.35*t)
            c=random.choice(pal); hl=tuple(min(255,int(v*1.25)) for v in c)
            dr.ellipse((fx-r,fy-r,fx+r,fy+r),fill=c+(255,))
            dr.ellipse((fx-r*0.45,fy-r*0.75,fx+r*0.35,fy-r*0.05),fill=hl+(255,))
a=hea.getchannel('A').point(lambda v: 255 if v>100 else 0); hea.putalpha(a); hea=bleed(hea)
hea.save(OUT+'/heather_clump.webp','WEBP',quality=84,method=6)
for f in os.listdir(OUT): print(f, os.path.getsize(OUT+'/'+f))

# cleanup: remove stray twig fragments from the sprig atlas
p=OUT+'/pine_sprigs.webp'; im=Image.open(p).convert('RGBA'); a=im.getchannel('A'); d=ImageDraw.Draw(a)
for r in [(430,170,512,256),(238,30,272,80),(236,160,262,200),(160,0,200,12)]: d.rectangle(r,fill=0)
im.putalpha(a); im.save(p,'WEBP',quality=82,method=6)
