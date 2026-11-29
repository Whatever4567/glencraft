#!/usr/bin/env python3
"""GLX-TEX1472 (Visualz): texture polish phase 2 -> assets/tex/*-1472.webp.

Same method as make_tex1470.py: CC0 photo scans (Poly Haven 2k diffuse, ambientCG 2K colour) are graded INTO each block's
existing in-game palette (Lab mean and contrast measured from the live map), so every block still reads as itself.
All filtering is wrap-around, so every map tiles. Sources and URLs: SOURCES.md.

usage: python3 make_tex1472.py SRC_DIR REF_DIR OUT_DIR
  REF_DIR holds the current in-game maps dumped as <key>.png (colour statistics only; __texImg_stone.png is the ore base)."""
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
    if size and a.shape[0] != size:
        k = a.shape[0] // size
        if k >= 2 and a.shape[0] % size == 0:   # exact box downscale keeps the tile seamless
            a = a.reshape(size, k, size, k, 3).mean((1, 3))
        else:
            a = np.asarray(Image.open(p).convert('RGB').resize((size, size), Image.LANCZOS), dtype=np.float64) / 255.0
    return a

def ref_stats(key):
    lab = rgb2lab(load(os.path.join(REF, key + '.png')))
    return lab.reshape(-1, 3).mean(0), lab.reshape(-1, 3).std(0)

def grade(img, key, lo=0.9, hi=1.5, chroma=1.0):
    """Lab mean/contrast transfer onto the block's current palette. Contrast may rise (photo detail) within limits."""
    m0, s0 = ref_stats(key)
    lab = rgb2lab(img); m1 = lab.reshape(-1, 3).mean(0); s1 = lab.reshape(-1, 3).std(0) + 1e-6
    tgt = np.clip(s1, s0 * lo, s0 * hi)
    out = (lab - m1) / s1 * tgt + m0
    out[..., 1:] = (out[..., 1:] - m0[1:]) * chroma + m0[1:]
    return lab2rgb(out)

def sharpen(a, r=1.2, amt=0.35):
    """wrap-around unsharp mask: keeps fine grain alive down the mip chain"""
    b = ndi.gaussian_filter(a, (r, r, 0), mode='wrap')
    return np.clip(a + (a - b) * amt, 0, 1)

def highpass(a, r):
    lum = a @ np.array([0.299, 0.587, 0.114])
    hp = lum - ndi.gaussian_filter(lum, r, mode='wrap')
    return hp / (hp.std() + 1e-6)

def crop_seamless(p, frac=0.5, x0=0, y0=0):
    """take a 1/frac-scale window of a big scan (bigger grains per block) and make it tile by blending it with its
    half-period roll (weights vanish where each copy has its seam)."""
    full = np.asarray(Image.open(p).convert('RGB'), dtype=np.float64) / 255.0
    n = int(full.shape[0] * frac)
    a = full[y0:y0 + n, x0:x0 + n]
    if n != S: a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0
    t = np.sin(np.pi * (np.arange(S) + 0.5) / S) ** 2
    w = np.outer(t, t)[..., None]
    wr = np.roll(np.roll(w, S // 2, 0), S // 2, 1)
    b = np.roll(np.roll(a, S // 2, 0), S // 2, 1)
    return (a * w + b * wr) / (w + wr)

def wrap_offset(a, dx, dy): return np.roll(np.roll(a, dy, 0), dx, 1)

def save(a, name, q=84):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    p = os.path.join(OUT, name); im.save(p, 'WEBP', quality=q, method=6)
    print('wrote', p, os.path.getsize(p) // 1024, 'KB')

def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0


def courses(rows, per, cols, mortar, gap, detail, seed, edge=0.16, hl=0.05, det=0.16, chip=3.0):
    """ashlar courses on the game's own layout (rows x per, half bond), every face carved from the photo grain."""
    R = np.random.default_rng(seed)
    bh, bw, g = S / rows, S / per, S * gap
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float64)
    out = np.ones((S, S, 3)) * mortar[None, None, :]
    out = out * (1 + 0.06 * detail[..., None])
    en = ndi.gaussian_filter(R.standard_normal((S, S)), 5, mode='wrap'); en /= en.std()
    ao = np.zeros((S, S))
    for r in range(rows):
        off = (r % 2) * bw * 0.5
        y0 = r * bh + g / 2; h = bh - g
        ly = yy - y0
        rowm = (ly >= 0) & (ly < h)
        for i in range(per + 1):
            x0 = off + i * bw + g / 2; w = bw - g
            lx = (xx - x0) % S
            m = rowm & (lx < w)
            if not m.any(): continue
            d = np.minimum.reduce([lx, w - lx, ly, h - ly]) - chip * np.maximum(en - 1.2, 0)
            m &= d > 0
            col = cols[R.integers(len(cols))] * (1 + (R.random() - 0.5) * 0.08)
            det_ = np.roll(np.roll(detail, R.integers(S), 0), R.integers(S), 1)
            shade = (1 - edge * np.exp(-np.maximum(d, 0) / (S * 0.006))) * (1 + hl * np.exp(-np.maximum(ly, 0) / (S * 0.004)))
            v = col[None, None, :] * (shade * (1 + det * det_))[..., None]
            out[m] = v[m]; ao[m] = 1
    occ = ndi.gaussian_filter(ao, S * 0.004, mode='wrap')
    out = np.where(ao[..., None] > 0, out, out * (1 - 0.3 * occ[..., None]))
    return np.clip(out, 0, 1)

def ref_rgb(key):
    return load(os.path.join(REF, key + '.png'))

def slab_edge(a, width=0.008, depth=0.5):
    """a paving slab: one slab per block, a narrow dark joint and a slightly worn arris all round the edge."""
    t = (np.arange(S) + 0.5) / S
    d = np.minimum(t, 1 - t)
    dd = np.minimum(d[:, None], d[None, :])
    j = np.exp(-dd / width) * depth
    return np.clip(a * (1 - j)[..., None], 0, 1)

def main():
    # ore base (coal, iron, copper, diamond): the plain stone under the ore is a CC0 rock scan graded to the game's ore stone.
    # The ore pieces themselves are NOT in this map; the game's own GLX-C107 painter draws them on top at run time, unchanged.
    rk = crop_seamless(os.path.join(SRC, 'rock_surface_diff_2k.jpg'), 0.5, 512, 512)
    save(sharpen(grade(rk, '__texImg_stone', 1.0, 1.5)), 'orebase-1472.webp')

    # red_sandstone: the same 16 courses x 8 half-bond blocks the game draws, faces carved from a CC0 sandstone scan.
    ss = load(os.path.join(SRC, 'sandstone_cracks_diff_2k.jpg'), S)
    det = 0.6 * highpass(ss, 10) + 0.5 * highpass(ss, 3) + 0.25 * highpass(ss, 1.2)
    ref = ref_rgb('red_sandstone'); m0 = ref.reshape(-1, 3).mean(0)
    cols = [m0 * k for k in (0.86, 0.94, 1.0, 1.06, 1.12, 0.9, 1.02)]
    a = courses(16, 8, cols, m0 * 1.22, 0.008, det, 150)
    save(sharpen(grade(a, 'red_sandstone', 1.0, 1.35)), 'red_sandstone-1472.webp')

    # white_stone: pale dressed stone, CC0 rock scan graded to the game's cream white stone.
    w5 = crop_seamless(os.path.join(SRC, 'rock_05_diff_2k.jpg'), 0.5, 256, 256)
    save(sharpen(grade(w5, 'white_stone', 0.9, 1.4, chroma=0.8)), 'white_stone-1472.webp')

    # tile_roof: CC0 flat clay roof tiles (horizontal courses like the game's), graded to the game's orange-red.
    rt = load(os.path.join(SRC, 'roof_tiles_diff_2k.jpg'), S)
    save(sharpen(grade(rt, 'tile_roof', 1.0, 1.4)), 'tile_roof-1472.webp')

    # asphalt (tarmac): CC0 fine aggregate scan graded to the game's dark tarmac.
    asp = load(os.path.join(SRC, 'concrete_floor_01_diff_2k.jpg'), S)
    save(sharpen(grade(asp, 'asphalt', 1.0, 1.6, chroma=0.5), 1.0, 0.3), 'asphalt-1472.webp')

    # pavement (paving slab): one weathered CC0 concrete slab per block with a narrow joint, graded to the game's grey.
    pv = crop_seamless(os.path.join(SRC, 'concrete_floor_02_diff_2k.jpg'), 0.5, 512, 0)
    pv = grade(pv, 'pavement', 1.0, 1.4, chroma=0.7)
    save(sharpen(slab_edge(pv)), 'pavement-1472.webp')

    # moss_block: CC0 moss scan (ambientCG Moss002, colour x its own ambient occlusion), graded to the game's moss green.
    mc = load(os.path.join(SRC, 'moss002/Moss002_2K-JPG_Color.jpg'), S)
    mo = load(os.path.join(SRC, 'moss002/Moss002_2K-JPG_AmbientOcclusion.jpg'), S)[..., :1]
    save(sharpen(grade(mc * (0.6 + 0.4 * mo), 'moss_block', 1.0, 1.3, chroma=1.1)), 'moss_block-1472.webp', q=74)

if __name__ == '__main__':
    main()
