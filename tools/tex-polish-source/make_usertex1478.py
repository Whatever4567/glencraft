#!/usr/bin/env python3
"""GLX-USERTEX1478 (Visualz): Frankie Maxwell's photos -> assets/tex/*-1478.webp.

Same tiling / wrap-around sharpen method as make_tex1470.py and make_tex1472.py, but the
grading is light (a 40% Lab mix toward the current in-game palette) so the photo character
stays. Photos are already block-scale; they are resized to 1024 and made seamless with a
half-period roll blend.

usage: python3 make_usertex1478.py SRC_DIR REF_DIR OUT_DIR
  SRC_DIR holds the six user JPEGs (see SOURCES.md).
  REF_DIR holds the current in-game maps as <key>.png (colour statistics only).
  mossy_cobble has no in-game block; it is graded lightly on lightness toward cobblestone only.
"""
import sys, os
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

def load(p, size=None):
    im = Image.open(p).convert('RGB')
    a = np.asarray(im, dtype=np.float64) / 255.0
    if size and (a.shape[0] != size or a.shape[1] != size):
        a = np.asarray(im.resize((size, size), Image.LANCZOS), dtype=np.float64) / 255.0
    return a

def ref_stats(key):
    lab = rgb2lab(load(os.path.join(REF, key + '.png')))
    return lab.reshape(-1, 3).mean(0), lab.reshape(-1, 3).std(0)

def grade(img, key, lo=0.85, hi=1.35, chroma=1.0):
    m0, s0 = ref_stats(key)
    lab = rgb2lab(img); m1 = lab.reshape(-1, 3).mean(0); s1 = lab.reshape(-1, 3).std(0) + 1e-6
    tgt = np.clip(s1, s0 * lo, s0 * hi)
    out = (lab - m1) / s1 * tgt + m0
    out[..., 1:] = (out[..., 1:] - m0[1:]) * chroma + m0[1:]
    return lab2rgb(out)

def light_grade(img, key, mix=0.40, lo=0.85, hi=1.35, chroma=1.0):
    """Nudge toward the current palette; keep most of the photo's own colour."""
    return np.clip(img * (1.0 - mix) + grade(img, key, lo, hi, chroma) * mix, 0, 1)

def light_grade_L(img, key, mix=0.30):
    """Lightness only (keeps the photo's hue — used for mossy cobble, which has no block)."""
    m0, s0 = ref_stats(key)
    lab = rgb2lab(img); m1 = lab.reshape(-1, 3).mean(0); s1 = lab.reshape(-1, 3).std(0) + 1e-6
    tgt = np.clip(s1[0], s0[0] * 0.85, s0[0] * 1.35)
    out = lab.copy()
    out[..., 0] = (lab[..., 0] - m1[0]) / s1[0] * tgt + m0[0]
    graded = lab2rgb(out)
    return np.clip(img * (1.0 - mix) + graded * mix, 0, 1)

def sharpen(a, r=1.2, amt=0.35):
    b = ndi.gaussian_filter(a, (r, r, 0), mode='wrap')
    return np.clip(a + (a - b) * amt, 0, 1)

def make_seamless(p):
    """Resize the whole photo to 1024 and blend it with its half-period roll so it tiles."""
    a = load(p, S)
    t = np.sin(np.pi * (np.arange(S) + 0.5) / S) ** 2
    w = np.outer(t, t)[..., None]
    wr = np.roll(np.roll(w, S // 2, 0), S // 2, 1)
    b = np.roll(np.roll(a, S // 2, 0), S // 2, 1)
    return (a * w + b * wr) / (w + wr)

def save(a, name, q=84):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    p = os.path.join(OUT, name); im.save(p, 'WEBP', quality=q, method=6)
    print('wrote', p, os.path.getsize(p) // 1024, 'KB')
    return im

def mean_rgb(a):
    m = (a.reshape(-1, 3).mean(0) * 255).round().astype(int)
    return tuple(int(x) for x in m)

def main():
    jobs = [
        ('moss-photo.jpg', 'moss_block', 'moss_block-1478.webp', 'full', 0.40),
        ('cobble-photo.jpg', 'cobblestone', 'cobblestone-1478.webp', 'full', 0.40),
        ('house-brick-photo.jpg', 'house_brick', 'house_brick-1478.webp', 'full', 0.40),
        ('blackstone-bricks-photo.jpg', 'blackstone', 'blackstone-1478.webp', 'full', 0.40),
        ('gravel-photo-v2.jpg', 'gravel', 'gravel-1478.webp', 'full', 0.40),
        ('mossy-cobble-photo.jpg', 'cobblestone', 'mossy_cobble-1478.webp', 'L', 0.30),
        ('stone-bricks-photo.jpg', 'stone_bricks', 'stone_bricks-1478.webp', 'full', 0.40),
        ('dirt-photo.jpg', 'dirt', 'dirt-1478.webp', 'full', 0.40),
        ('heather-photo.jpg', 'heather', 'heather-1478.webp', 'full', 0.20),
        ('lava-photo.jpg', 'lava', 'lava-1478.webp', 'full', 0.40),
        ('magma-photo.jpg', 'magma', 'magma-1478.webp', 'full', 0.40),
        ('flowstone-photo.jpg', 'flowstone', 'flowstone-1478.webp', 'full', 0.25),
        ('hanging-moss-photo.jpg', 'hmoss', 'hmoss-1478.webp', 'full', 0.30),
        ('hellrock-photo.jpg', 'hellrock', 'hellrock-1478.webp', 'full', 0.40),
    ]
    for src, ref, out, kind, mix in jobs:
        a = make_seamless(os.path.join(SRC, src))
        raw_m = mean_rgb(a)
        if kind == 'L':
            a = light_grade_L(a, ref, mix)
        else:
            a = light_grade(a, ref, mix)
        a = sharpen(a)
        save(a, out)
        print('  mean rgb raw', raw_m, 'after', mean_rgb(a), 'ref', ref)

if __name__ == '__main__':
    main()
