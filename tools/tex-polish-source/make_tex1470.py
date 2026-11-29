#!/usr/bin/env python3
"""GLX-TEX1470 (Visualz): build the polished block maps in assets/tex/*-1470.webp.

Every map is graded INTO the block's existing in-game palette (mean colour and contrast measured from the
live texture), so each block still reads as itself. Sources are CC0 photo scans from Poly Haven (2k diffuse),
downloaded to SRC (not committed; URLs in SOURCES.md). All filtering is wrap-around, so the maps tile.

usage: python3 make_tex1470.py SRC_DIR REF_DIR OUT_DIR
  REF_DIR holds the current in-game maps dumped as <key>.png (used only for colour statistics)."""
import sys, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SRC, REF, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
S = 1024
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1470)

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

# ---------- brick builder (same layout as the game's own painter: 8 courses, 3 per course, half bond) ----------
def bricks(P, detail, mortar_detail, key, weather=0.0, seed=0):
    R = np.random.default_rng(seed)
    rows, per = 8, 3
    bh, bw, gap = S / rows, S / per, S * P['gap']
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float64)
    # mortar
    mort = hexc(P['mortar'])[None, None, :] * (1 + 0.07 * mortar_detail[..., None])
    out = np.array(mort)
    edge_noise = ndi.gaussian_filter(R.standard_normal((S, S)), 6, mode='wrap'); edge_noise /= edge_noise.std()
    fine_noise = ndi.gaussian_filter(R.standard_normal((S, S)), 1.2, mode='wrap'); fine_noise /= fine_noise.std()
    face_tone = ndi.gaussian_filter(R.standard_normal((S, S)), 40, mode='wrap'); face_tone /= face_tone.std()
    ao = np.zeros((S, S))
    for r in range(rows):
        off = (r % 2) * bw * 0.5 + ((R.random() - 0.5) * bw * 0.12 if P.get('jit') else 0)
        y0 = r * bh + gap / 2; y1 = (r + 1) * bh - gap / 2
        for i in range(per + 1):
            x0 = off + i * bw + gap / 2; x1 = off + (i + 1) * bw - gap / 2
            col = hexc(P['cols'][R.integers(len(P['cols']))]) * (1 + (R.random() - 0.5) * 0.06)
            # wrapped local coordinates for this brick
            lx = (xx - x0) % S; ly = yy - y0
            w, h = x1 - x0, y1 - y0
            inside = (lx < w) & (ly >= 0) & (ly < h)
            if not inside.any(): continue
            d = np.minimum.reduce([lx, w - lx, ly, h - ly])          # distance to the brick edge (px)
            dn = d - P['chip'] * np.maximum(edge_noise - 1.1, 0) * 2.5 + 0.8 * fine_noise   # mostly straight arris, occasional chips
            m = inside & (dn > 0)
            ox, oy = R.integers(S), R.integers(S)
            det = wrap_offset(detail, ox, oy)
            tone = 1 + 0.07 * wrap_offset(face_tone, R.integers(S), R.integers(S))
            shade = 1 - P['edge'] * np.exp(-np.maximum(dn, 0) / (S * 0.011))          # worn, darker arrises
            hl = 1 + P['hl'] * np.exp(-np.maximum(ly, 0) / (S * 0.006)) * (ly < h * 0.3)   # catch-light on the top edge
            sh = 1 - 0.10 * np.exp(-np.maximum(h - ly, 0) / (S * 0.006))                  # soft shadow on the bottom edge
            v = col[None, None, :] * (tone * shade * hl * sh * (1 + P['det'] * det))[..., None]
            out[m] = v[m]
            ao[m] = 1
    # mortar ambient occlusion next to the brick faces
    occ = ndi.gaussian_filter(ao, S * 0.006, mode='wrap')
    out = np.where(ao[..., None] > 0, out, out * (1 - 0.35 * occ[..., None]))
    if weather:   # faint rain streaks: vertical, low frequency, darkening only (Scottish weathering)
        st = ndi.gaussian_filter(R.standard_normal((S, S)), (60, 4), mode='wrap'); st = np.clip(st / st.std(), 0, None)
        out = out * (1 - weather * st[..., None])
    return np.clip(out, 0, 1)

def main():
    # stone_bricks: castle ashlar. Layout and palette = GLX-C121 BRK.stone; surface grain from a CC0 rock scan.
    rock = load(os.path.join(SRC, 'rock_surface_diff_2k.jpg'), S)
    grav = load(os.path.join(SRC, 'gravel_floor_02_diff_2k.jpg'), S)
    STONE = {'mortar': '#5c5a56', 'cols': ['#8e8d89', '#83827e', '#9a9894', '#7a7975', '#908a84'], 'gap': .022, 'det': 0.15, 'edge': 0.24, 'hl': 0.07, 'chip': 4.5}
    a = bricks(STONE, 0.6 * highpass(rock, 24) + 0.45 * highpass(rock, 8) + 0.22 * highpass(rock, 2.5), 0.5 * highpass(rock, 1.5) + 0.5 * highpass(rock, 10), 'stone_bricks', weather=0.025, seed=28)
    save(sharpen(a), 'stone_bricks-1470.webp')

    # house_brick: fired clay. Palette = BRK.house; grain from a CC0 clay plaster scan.
    clay = load(os.path.join(SRC, 'clay_plaster_diff_2k.jpg'), S)
    HOUSE = {'mortar': '#c4bba8', 'cols': ['#9c3c28', '#a8462e', '#8a3222', '#b0503a', '#943a2a', '#7e2e20', '#a24a36'], 'gap': .022, 'det': 0.13, 'edge': 0.2, 'hl': 0.06, 'chip': 4.0, 'jit': 1}
    a = bricks(HOUSE, highpass(clay, 5) * 0.7 + highpass(rock, 2) * 0.3, 0.5 * highpass(clay, 1.5) + 0.5 * highpass(clay, 10), 'house_brick', weather=0.03, seed=78)
    save(sharpen(a), 'house_brick-1470.webp')

    # gravel: CC0 gravel scan, graded to the game's grey gravel.
    # gravel: CC0 river shingle scan (grey shale, like a Highland burn bed), graded to the game's grey gravel.
    g2 = load(os.path.join(SRC, 'river_small_rocks_diff_2k.jpg'), S)
    save(sharpen(grade(g2, 'gravel', 1.0, 1.7, chroma=0.85)), 'gravel-1470.webp')
    # snow (packed snow + snow layer): CC0 powder snow scan, graded to the game's cool white.
    # (ambientCG Snow010A, CC0: colour x its own ambient-occlusion map for the wind-crust relief)
    sc = load(os.path.join(SRC, 'snow010a/Snow010A_2K-JPG_Color.jpg'), S)
    so = load(os.path.join(SRC, 'snow010a/Snow010A_2K-JPG_AmbientOcclusion.jpg'), S)[..., :1]
    save(sharpen(grade(sc * (0.55 + 0.45 * so), 'packsnow', 1.0, 1.5), 0.8, 0.3), 'snow-1470.webp')
    # harl (harled / roughcast wall): CC0 coarse stucco scan, graded to the game's warm harl.
    stuc = crop_seamless(os.path.join(SRC, 'white_stucco_02_diff_2k.jpg'), 0.5, 256, 768)
    save(sharpen(grade(stuc, 'harl', 1.3, 3.2)), 'harl-1470.webp')
    # slate_roof: CC0 slate roof scan, graded to the game's dark blue-grey slate.
    sl = load(os.path.join(SRC, 'grey_roof_tiles_02_diff_2k.jpg'), S)
    save(sharpen(grade(sl, 'slate_roof', 1.1, 1.6)), 'slate_roof-1470.webp')

if __name__ == '__main__':
    main()
