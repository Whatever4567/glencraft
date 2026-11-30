#!/usr/bin/env python3
"""GLX-TEXSWEEP2 (Visualz): texture sweep batch 2 -> assets/tex/<key>-sw2.webp (1024 px).

Overworld terrain, cave stone and common building surfaces from CC0 Poly Haven scans
(see SOURCES.md): made seamless, graded in CIE Lab toward each block's current in-game
colours so the block still reads as itself, and pre-sharpened with wrap-around filtering.

usage: python3 make_texsweep2.py SRC_DIR REF_DIR OUT_DIR
  SRC_DIR: Poly Haven 2k diffuse JPEGs named <asset>_diff_2k.jpg
  REF_DIR: current in-game maps as <key>.png (colour statistics; stone and deepslate also
           donate large-scale structure so the wavy beds and mottling stay theirs)
"""
import sys, os, colorsys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC, REF, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
S = 1024
os.makedirs(OUT, exist_ok=True)

# ---------- colour helpers (sRGB <-> CIE Lab, D65) ----------
def s2l(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def l2s(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
WP = np.array([0.95047, 1.0, 1.08883])
def f(t): return np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16 / 116)
def fi(t): return np.where(t > 0.206893, t ** 3, (t - 16 / 116) / 7.787)
def rgb2lab(a):
    xyz = s2l(a) @ M.T / WP
    fx, fy, fz = f(xyz[..., 0]), f(xyz[..., 1]), f(xyz[..., 2])
    return np.stack([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)], -1)
def lab2rgb(l):
    fy = (l[..., 0] + 16) / 116; fx = fy + l[..., 1] / 500; fz = fy - l[..., 2] / 200
    xyz = np.stack([fi(fx), fi(fy), fi(fz)], -1) * WP
    return np.clip(l2s(xyz @ np.linalg.inv(M).T), 0, 1)

def load(p, size=None, box=None):
    im = Image.open(p).convert('RGB')
    if box: im = im.crop(box)
    if size: im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, dtype=np.float64) / 255.0

def ref_stats(key):
    lab = rgb2lab(load(os.path.join(REF, key + '.png')))
    return lab.reshape(-1, 3).mean(0), lab.reshape(-1, 3).std(0)

def grade(img, key, lo=0.85, hi=1.35, chroma=1.0, mix=1.0, Loff=0.0):
    m0, s0 = ref_stats(key)
    m0 = m0.copy(); m0[0] += Loff
    lab = rgb2lab(img); m1 = lab.reshape(-1, 3).mean(0); s1 = lab.reshape(-1, 3).std(0) + 1e-6
    tgt = np.clip(s1, s0 * lo, s0 * hi)
    out = (lab - m1) / s1 * tgt + m0
    out[..., 1:] = (out[..., 1:] - m0[1:]) * chroma + m0[1:]
    g = lab2rgb(out)
    return np.clip(img * (1 - mix) + g * mix, 0, 1)

def sharpen(a, r=1.2, amt=0.40):
    b = ndi.gaussian_filter(a, (r, r, 0), mode='wrap')
    return np.clip(a + (a - b) * amt, 0, 1)

def seam_blend(a, axes=(0, 1)):
    """Blend with the half-period roll on the given axes so it tiles (no-op cost on tileable scans)."""
    n = a.shape[0]
    t = np.sin(np.pi * (np.arange(n) + 0.5) / n) ** 2
    wy = t[:, None] if 0 in axes else np.ones((n, 1))
    wx = t[None, :] if 1 in axes else np.ones((1, n))
    w = (wy * wx)[..., None]
    b = a
    for ax in axes: b = np.roll(b, n // 2, ax)
    wr = w
    for ax in axes: wr = np.roll(wr, n // 2, ax)
    return (a * w + b * wr) / (w + wr)

def save(a, key, q=84):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    p = os.path.join(OUT, key + '-sw2.webp'); im.save(p, 'WEBP', quality=q, method=6)
    m = tuple(int(x) for x in (a.reshape(-1, 3).mean(0) * 255).round())
    print('wrote', p, os.path.getsize(p) // 1024, 'KB  mean', m)
    return im

def seam_err(a):
    """mean abs jump across the wrap edges vs inside (sanity: should be ~1)."""
    e = np.abs(a[0] - a[-1]).mean() + np.abs(a[:, 0] - a[:, -1]).mean()
    i = np.abs(a[S // 2] - a[S // 2 - 1]).mean() + np.abs(a[:, S // 2] - a[:, S // 2 - 1]).mean()
    return e / max(i, 1e-6)

def src(name): return os.path.join(SRC, name + '_diff_2k.jpg')

# ---------- terrain ----------
def ph(name, size=S, box=None):
    return load(src(name), size=size, box=box)

def ref_rgb(key, size=S):
    return load(os.path.join(REF, key + '.png'), size=size)

def structure(photo, ref_key, amt=0.40, lo=0.55, hi=1.25, blur=0):
    """Multiply a photo by remapped reference luminance so large-scale features stay."""
    r = ref_rgb(ref_key)
    if blur:
        r = ndi.gaussian_filter(r, (blur, blur, 0), mode='wrap')
    L = rgb2lab(r)[..., 0]
    L = (L - L.mean()) / (L.std() + 1e-6)
    m = np.clip(1.0 + L * amt, lo, hi)
    return np.clip(photo * m[..., None], 0, 1)

def finish(a, key, sharp=0.55, sr=1.3):
    a = seam_blend(a)
    a = sharpen(a, r=sr, amt=sharp)
    a = grade(a, key, lo=0.90, hi=1.40, mix=0.85)
    print(key, 'seam', round(float(seam_err(a)), 2))
    save(a, key)
    return a

# ---------- batch 2 ----------
def fill_regions(layout_key, photo, grout_dark=0.72, ao=0.55):
    """Keep the current cobble (or blotch) layout; fill the lighter cells with a photo, darken grout."""
    r = ref_rgb(layout_key)
    L = rgb2lab(r)[..., 0]
    Ln = (L - np.percentile(L, 5)) / (np.percentile(L, 95) - np.percentile(L, 5) + 1e-6)
    Ln = np.clip(Ln, 0, 1)
    # soft stone vs grout
    stone = np.clip((Ln - 0.28) / 0.25, 0, 1)[..., None]
    # edge AO from a wrap-around gradient
    gy, gx = np.gradient(Ln)
    edge = np.sqrt(gx * gx + gy * gy)
    edge = edge / (np.percentile(edge, 98) + 1e-6)
    edge = np.clip(edge, 0, 1)
    ao_m = 1.0 - ao * edge * (0.4 + 0.6 * stone[..., 0])
    # slight bevel highlight along the light side of each edge
    hi = np.clip(-gx - gy, 0, 1)
    hi = hi / (np.percentile(hi, 98) + 1e-6)
    hi = np.clip(hi, 0, 1)
    fill = photo
    grout = photo * grout_dark
    out = fill * stone + grout * (1 - stone)
    out = np.clip(out * ao_m[..., None] + 0.08 * hi[..., None], 0, 1)
    return out

def make():
    # stone: grey rock, keep soft mottling from the current 1024 map (blur away ink outlines)
    a = 0.7 * ph('ground_grey') + 0.3 * ph('rock_08')
    a = structure(a, 'stone', amt=0.28, lo=0.72, hi=1.22, blur=6)
    finish(a, 'stone', sharp=0.50)

    # deepslate: keep the wavy horizontal beds from the current 1024 map
    a = ph('dark_rock_02')
    a = structure(a, 'deepslate', amt=0.55, lo=0.45, hi=1.30, blur=1)
    finish(a, 'deepslate', sharp=0.70, sr=1.0)

    # mud: wet clumpy mud, keep the large puddle hollows from the current map
    a = ph('brown_mud_03', box=(200, 200, 200 + 1600, 200 + 1600))
    a = structure(a, 'mud', amt=0.35, lo=0.65, hi=1.25, blur=2)
    finish(a, 'mud', sharp=0.50)

    # podzol top: pine-needle / rust-brown forest floor (keep the orange, drop leftover green)
    a = 0.55 * ph('brown_mud_dry') + 0.45 * ph('forrest_ground_03')
    a = grade(a, 'podzol_top', lo=0.90, hi=1.45, chroma=1.05, mix=0.92)
    a = seam_blend(a)
    a = sharpen(a, r=1.3, amt=0.55)
    print('podzol_top', 'seam', round(float(seam_err(a)), 2))
    save(a, 'podzol_top')

    # podzol side: more soil, flecks of needles
    a = 0.75 * ph('brown_mud_dry') + 0.25 * ph('forest_leaves_03', box=(400, 400, 400 + 1400, 400 + 1400))
    finish(a, 'podzol_side', sharp=0.50)

    # moss block (id 401, not USERTEX moss_block): push grey rock toward this block's green
    a = ph('mossy_rock', box=(0, 200, 1800, 200 + 1800))
    a = grade(a, 'mossblk', lo=0.85, hi=1.45, chroma=1.25, mix=0.95)
    lab = rgb2lab(a)
    # pull leftover grey toward green (Lab a more negative, b a little more)
    m0, _ = ref_stats('mossblk')
    grey = (np.abs(lab[..., 1] - 0) + np.abs(lab[..., 2] - 0)) < 18
    lab[..., 1] = np.where(grey, lab[..., 1] * 0.4 + m0[1] * 0.6, lab[..., 1])
    lab[..., 2] = np.where(grey, lab[..., 2] * 0.4 + m0[2] * 0.6, lab[..., 2])
    a = np.clip(lab2rgb(lab), 0, 1)
    a = seam_blend(a)
    a = sharpen(a, r=1.3, amt=0.55)
    print('mossblk', 'seam', round(float(seam_err(a)), 2))
    save(a, 'mossblk')

    # dark stone cobble: KEEP the current large rounded cobbles, fill them with photo rock
    a = fill_regions('ds_cobble', ph('dark_rock_02', box=(100, 100, 100 + 1800, 100 + 1800)), grout_dark=0.62, ao=0.7)
    a = grade(a, 'ds_cobble', lo=0.95, hi=1.40, mix=0.88)
    a = seam_blend(a)
    a = sharpen(a, r=1.2, amt=0.65)
    print('ds_cobble', 'seam', round(float(seam_err(a)), 2))
    save(a, 'ds_cobble')

    # dark stone: almost black, quieter than cobble or bedrock
    a = ph('dark_rock_02', box=(800, 200, 800 + 1200, 200 + 1200))
    a = grade(a, 'darkstone', lo=0.70, hi=1.10, chroma=0.85, mix=0.92)
    a = seam_blend(a)
    a = sharpen(a, r=1.4, amt=0.35)
    print('darkstone', 'seam', round(float(seam_err(a)), 2))
    save(a, 'darkstone')

    # bedrock: noisier, slightly warmer mottled rock
    a = 0.55 * ph('rock_08') + 0.45 * ph('ground_grey', box=(500, 500, 500 + 1400, 500 + 1400))
    a = grade(a, 'hbedrock', lo=0.95, hi=1.35, mix=0.92)
    a = seam_blend(a)
    a = sharpen(a, r=1.3, amt=0.55)
    print('hbedrock', 'seam', round(float(seam_err(a)), 2))
    save(a, 'hbedrock')

    # soul sand: dry dark brown earth, pocked
    a = ph('brown_mud_dry', box=(300, 100, 300 + 1600, 100 + 1600))
    finish(a, 'soulsand', sharp=0.50)

    # concrete: fine aggregate slab (the current map is a mid-light grey)
    a = ph('concrete_floor_02', box=(0, 0, 1800, 1800))
    a = grade(a, 'concrete', lo=0.90, hi=1.35, mix=0.90)
    a = seam_blend(a)
    a = sharpen(a, r=1.3, amt=0.45)
    print('concrete', 'seam', round(float(seam_err(a)), 2))
    save(a, 'concrete')

    # kerbstone: finer, calmer grey (ground_grey) so it stays distinct from stained concrete
    a = ph('ground_grey', box=(200, 200, 200 + 1600, 200 + 1600))
    a = ndi.gaussian_filter(a, (0.8, 0.8, 0), mode='wrap')
    a = grade(a, 'kerb', lo=0.70, hi=1.10, chroma=0.85, mix=0.95, Loff=2.0)
    a = seam_blend(a)
    a = sharpen(a, r=1.6, amt=0.22)
    print('kerb', 'seam', round(float(seam_err(a)), 2))
    save(a, 'kerb')

if __name__ == '__main__':
    make()
