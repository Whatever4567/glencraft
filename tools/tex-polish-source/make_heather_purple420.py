#!/usr/bin/env python3
"""GLX-HEATHER420: purple heather ground.

Frankie asked for the original heather's purple (gallery #91, the embedded 'heather' map from 59a23f2)
on the current photo heather (gallery #96, assets/tex/heather-1478.webp, GLX-USERTEX1478).

Input : assets/tex/heather-1478.webp          (photo detail, kept as is in the repo)
Ref   : the original #91 heather              (only its colour statistics are used)
Output: assets/tex/heather-purple-420.webp    (1024 px, seamless like the input)

Method (per pixel, so the seamless edges of the input stay seamless):
 1. Bloom mask: soft mask of pixels whose hue sits in the heather-bloom band and that are not green foliage.
 2. Blooms: hue moved to #91's bloom hue, saturation raised to #91's bloom saturation, bloom lightness
    matched to #91's blooms while keeping each pixel's own light/dark detail (high-frequency luminance kept).
 3. Foliage/stems: gently pulled toward #91's darker olive foliage so the purple reads like #91.
 4. Light wrap-around unsharp mask to keep fine photo grain.

Usage: python3 make_heather_purple420.py [repo_root] [ref91.png]
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter

ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..')
SRC = os.path.join(ROOT, 'assets', 'tex', 'heather-1478.webp')
OUT = os.path.join(ROOT, 'assets', 'tex', 'heather-purple-420.webp')
REF = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'tools', 'tex-polish-source', 'user-photos', 'heather-original-91.png')

def hsv_of(rgb):
    hsv = np.asarray(Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).convert('HSV')).astype(np.float32)
    return hsv[..., 0] * 360.0 / 255.0, hsv[..., 1] / 255.0, hsv[..., 2] / 255.0

def rgb_from_hsv(h, s, v):
    arr = np.stack([(h % 360) * 255.0 / 360.0, s * 255.0, v * 255.0], -1).clip(0, 255).astype(np.uint8)
    return np.asarray(Image.fromarray(arr, 'HSV').convert('RGB')).astype(np.float32) / 255.0

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

def luma(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114

src = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32) / 255.0
ref = np.asarray(Image.open(REF).convert('RGB')).astype(np.float32) / 255.0

# ---- reference statistics from #91 ----
rh, rs, rv = hsv_of(ref)
rb = (rh > 270) & (rh < 345) & (rs > 0.22) & (rv > 0.18)
rg = (rh > 40) & (rh < 170)
ref_bloom_hue = float(np.median(rh[rb]))
ref_bloom_sat = float(np.median(rs[rb]))
ref_bloom_l = float(np.median(luma(ref)[rb]))
ref_bloom_rgb = np.median(ref[rb], 0)
ref_fol_rgb = np.median(ref[rg], 0)
print('ref bloom hue %.1f sat %.3f luma %.3f rgb %s fol rgb %s' % (ref_bloom_hue, ref_bloom_sat, ref_bloom_l, ref_bloom_rgb.round(3), ref_fol_rgb.round(3)))

h, s, v = hsv_of(src)
L = luma(src)

# ---- bloom mask ----
# hue band centred on the photo's own blooms (~306), fading out toward green/yellow foliage
dh = np.abs(((h - 312.0 + 180.0) % 360.0) - 180.0)
m_hue = 1.0 - smoothstep(38.0, 62.0, dh)
m_sat = smoothstep(0.06, 0.16, s)
m = m_hue * m_sat
m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255.0

# ---- blooms ----
sel = m > 0.5
src_bloom_l = float(np.median(L[sel])) if sel.any() else 0.3
# keep detail: scale lightness so the median bloom matches #91, keep local variation
ratio = np.clip(ref_bloom_l / max(src_bloom_l, 1e-3), 0.6, 1.4)
Ld = L / max(src_bloom_l, 1e-3)            # 1.0 at median bloom
v_target = np.clip(v * (ratio ** 0.85), 0, 1)
h_b = h + (((ref_bloom_hue - h + 180.0) % 360.0) - 180.0) * 0.85
s_b = np.clip(s + (ref_bloom_sat - s) * 0.80 + 0.04, 0, 1)
bloom = rgb_from_hsv(h_b, s_b, v_target)
# chroma nudge toward the reference bloom colour ratios (keeps luminance)
bl = luma(bloom)[..., None]
target_ratio = (ref_bloom_rgb / max(luma(ref_bloom_rgb[None, None])[0, 0], 1e-3))[None, None]
bloom = np.clip(bloom * 0.7 + bl * target_ratio * 0.3, 0, 1)

# ---- foliage ----
fol_ratio = (ref_fol_rgb / max(luma(ref_fol_rgb[None, None])[0, 0], 1e-3))[None, None]
fol = np.clip(src * 0.55 + L[..., None] * fol_ratio * 0.45, 0, 1)
fol = fol * 0.92  # #91 foliage is darker, which makes the purple pop

out = src * (1 - m[..., None]) * 0.0 + fol * (1 - m[..., None]) + bloom * m[..., None]
out = np.clip(out, 0, 1)

img = Image.fromarray((out * 255 + 0.5).astype(np.uint8))
# wrap-around unsharp so the grain survives mips and edges stay seamless
pad = 16
a = np.asarray(img)
tiled = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode='wrap')
sharp = np.asarray(Image.fromarray(tiled).filter(ImageFilter.UnsharpMask(radius=1.2, percent=45, threshold=2)))
img = Image.fromarray(sharp[pad:-pad, pad:-pad])
img.save(OUT, 'WEBP', quality=90, method=6)
print('wrote', OUT, img.size)

o = np.asarray(img).astype(np.float32) / 255.0
oh, os_, ov = hsv_of(o)
ob = (oh > 270) & (oh < 345) & (os_ > 0.22)
print('out bloom frac %.3f hue %.1f sat %.3f rgb %s' % (ob.mean(), np.median(oh[ob]), os_[ob].mean(), o[ob].mean(0).round(3)))
# seam check
e = np.abs(o[:, 0] - o[:, -1]).mean(), np.abs(o[0] - o[-1]).mean()
i = np.abs(o[:, 1] - o[:, 0]).mean(), np.abs(o[1] - o[0]).mean()
print('edge diff L/R %.4f T/B %.4f; neighbour diff %.4f %.4f' % (e + i))
