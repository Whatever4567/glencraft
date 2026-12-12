#!/usr/bin/env python3
"""GLX-TEXSWEEP3 (Visualz): texture sweep batch 3 -> assets/tex/<key>-sw3.webp (1024 px).

Masonry and building surfaces from CC0 Poly Haven scans
(see SOURCES.md): made seamless, graded in CIE Lab toward each block's current in-game
colours so the block still reads as itself, and pre-sharpened with wrap-around filtering.

usage: python3 make_texsweep3.py SRC_DIR REF_DIR OUT_DIR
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
    p = os.path.join(OUT, key + '-sw3.webp'); im.save(p, 'WEBP', quality=q, method=6)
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

# ---------- batch 3 ----------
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

def keep_moss(photo, ref_key, strength=0.85):
    """Keep green moss patches from the current mossy-brick map on top of photo-filled bricks."""
    r = ref_rgb(ref_key)
    lab_r = rgb2lab(r)
    # moss: greener than the grey bricks (Lab a negative, some lightness)
    a = lab_r[..., 1]
    moss = np.clip((-a - 4.0) / 12.0, 0, 1)
    moss = ndi.gaussian_filter(moss, 1.2, mode='wrap')
    moss = np.clip(moss * 1.15, 0, 1)[..., None]
    # photo moss: tint the photo toward the current moss colour in those cells
    out = photo * (1 - moss * strength) + r * (moss * strength)
    return np.clip(out, 0, 1)

def brick_fill(key, photo, grout_dark=0.68, ao=0.65, mix=0.90, sharp=0.60):
    a = fill_regions(key, photo, grout_dark=grout_dark, ao=ao)
    a = grade(a, key, lo=0.90, hi=1.40, mix=mix)
    a = seam_blend(a)
    a = sharpen(a, r=1.2, amt=sharp)
    print(key, 'seam', round(float(seam_err(a)), 2))
    save(a, key)
    return a

def make():
    # mossy stone bricks: keep the current running-bond layout AND the green moss in the joints
    a = fill_regions('mossy_bricks', 0.65 * ph('castle_brick_01') + 0.35 * ph('castle_brick_07'), grout_dark=0.70, ao=0.65)
    a = keep_moss(a, 'mossy_bricks', strength=0.82)
    a = grade(a, 'mossy_bricks', lo=0.90, hi=1.35, chroma=1.05, mix=0.80)
    a = seam_blend(a)
    a = sharpen(a, r=1.2, amt=0.55)
    print('mossy_bricks', 'seam', round(float(seam_err(a)), 2))
    save(a, 'mossy_bricks')

    # deepslate bricks: dark running-bond, keep mortar lines
    # dark bricks have very low luminance range, so structure() keeps the mortar better than fill_regions
    a = structure(ph('dark_rock_02', box=(80, 80, 80 + 1800, 80 + 1800)), 'deepslate_bricks', amt=0.95, lo=0.35, hi=1.55, blur=0)
    a = grade(a, 'deepslate_bricks', lo=0.90, hi=1.40, mix=0.88)
    a = seam_blend(a); a = sharpen(a, r=1.15, amt=0.70)
    print('deepslate_bricks', 'seam', round(float(seam_err(a)), 2)); save(a, 'deepslate_bricks')

    # deepslate tiles: smaller squares, slightly greener-grey than the bricks
    brick_fill('deepslate_tiles', ph('dark_rock_02', box=(400, 200, 400 + 1600, 200 + 1600)), grout_dark=0.66, ao=0.60, sharp=0.55)

    # peat bricks: dark brown brick bond
    a = structure(0.7 * ph('brown_mud_dry') + 0.3 * ph('brown_mud_03'), 'peatbrick', amt=0.95, lo=0.35, hi=1.55, blur=0)
    a = grade(a, 'peatbrick', lo=0.90, hi=1.40, mix=0.88)
    a = seam_blend(a); a = sharpen(a, r=1.15, amt=0.65)
    print('peatbrick', 'seam', round(float(seam_err(a)), 2)); save(a, 'peatbrick')

    # hell brick: very dark red brick
    brick_fill('hellbrick', 0.6 * ph('castle_brick_02_red') + 0.4 * ph('burned_ground_01', box=(200, 200, 200 + 1600, 200 + 1600)), grout_dark=0.55, ao=0.75, sharp=0.58)

    # mars bricks: rust-orange running bond
    brick_fill('mars_bricks', 0.7 * ph('castle_brick_02_red') + 0.3 * ph('large_red_bricks'), grout_dark=0.70, ao=0.60, sharp=0.58)

    # moon bricks: pale grey running bond
    brick_fill('moon_bricks', 0.6 * ph('castle_brick_01') + 0.4 * ph('ground_grey'), grout_dark=0.72, ao=0.55, sharp=0.52)

    # kerbstone already in batch 2. Road marking: dirty cream/white speckled paint
    a = 0.7 * ph('white_stucco_02') + 0.3 * ph('concrete_floor_02', box=(200, 200, 200 + 1600, 200 + 1600))
    a = structure(a, 'road_white', amt=0.22, lo=0.80, hi=1.18, blur=1)
    a = grade(a, 'road_white', lo=0.85, hi=1.25, chroma=0.95, mix=0.90)
    a = seam_blend(a)
    a = sharpen(a, r=1.4, amt=0.40)
    print('road_white', 'seam', round(float(seam_err(a)), 2))
    save(a, 'road_white')

    # basalt: dark vertical/stacked joints from the current map
    a = structure(ph('dark_rock_02', box=(200, 0, 200 + 1700, 1700)), 'basaltblk', amt=0.80, lo=0.40, hi=1.45, blur=0)
    a = grade(a, 'basaltblk', lo=0.90, hi=1.40, mix=0.88)
    a = seam_blend(a); a = sharpen(a, r=1.15, amt=0.62)
    print('basaltblk', 'seam', round(float(seam_err(a)), 2)); save(a, 'basaltblk')

    # columnar basalt: KEEP the hex columns, fill with dark rock
    brick_fill('columnar_basalt', ph('dark_rock_02', box=(0, 400, 1800, 400 + 1800)), grout_dark=0.58, ao=0.80, sharp=0.62)

    # mars stone: rust-red sedimentary beds from the current map
    a = 0.6 * ph('red_laterite_soil_stones') + 0.4 * ph('cracked_red_ground')
    a = structure(a, 'mars_stone', amt=0.50, lo=0.50, hi=1.28, blur=1)
    a = grade(a, 'mars_stone', lo=0.90, hi=1.40, chroma=1.05, mix=0.90)
    a = seam_blend(a)
    a = sharpen(a, r=1.2, amt=0.55)
    print('mars_stone', 'seam', round(float(seam_err(a)), 2))
    save(a, 'mars_stone')

    # moon basalt: quiet mid-grey igneous, no brick lines
    a = 0.55 * ph('dark_rock_02', box=(600, 600, 600 + 1400, 600 + 1400)) + 0.45 * ph('rock_08')
    a = structure(a, 'moon_basalt', amt=0.22, lo=0.75, hi=1.18, blur=2)
    a = grade(a, 'moon_basalt', lo=0.85, hi=1.25, chroma=0.90, mix=0.92)
    a = seam_blend(a)
    a = sharpen(a, r=1.3, amt=0.45)
    print('moon_basalt', 'seam', round(float(seam_err(a)), 2))
    save(a, 'moon_basalt')

if __name__ == '__main__':
    make()
