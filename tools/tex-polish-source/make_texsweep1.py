#!/usr/bin/env python3
"""GLX-TEXSWEEP1 (Visualz): texture sweep batch 1 -> assets/tex/<key>-sw1.webp (1024 px).

Terrain (sand, sandstone, peat, farmland_top) and glow grass come from CC0 Poly Haven scans
(see SOURCES.md), made seamless, graded in CIE Lab toward each block's current in-game colours
so the block still reads as itself, and pre-sharpened with wrap-around filtering.
The pool-room tiles (cave_iri, cave_pearl, cave_cream, cave_pool, cave_rose, cave_light) keep
the game's own layout and palette (GLX-CAVE1366: 4x4 or 8x8 squares, the same colours) and get
photographic glaze, bevels, grout and sheen at 1024 px. Grain comes from CC0 scans.

usage: python3 make_texsweep1.py SRC_DIR REF_DIR OUT_DIR
  SRC_DIR: the Poly Haven 2k diffuse JPEGs named <asset>_diff_2k.jpg
  REF_DIR: the current in-game maps as <key>.png (colour statistics only)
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
    p = os.path.join(OUT, key + '-sw1.webp'); im.save(p, 'WEBP', quality=q, method=6)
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
def terrain():
    out = {}
    # sand: fine beach sand, graded to the game's pale sand
    a = load(src('sand_02'), S); a = seam_blend(a)
    a = grade(a, 'sand', lo=1.0, hi=1.6, mix=0.85); out['sand'] = sharpen(a)
    # sandstone: horizontal sediment layers (the block's banding), graded to the game's sandstone
    a = load(src('cliff_side'), S, box=(0, 0, 1024, 1024)); a = seam_blend(a)
    a = grade(a, 'sandstone', lo=0.9, hi=1.25, mix=0.85, chroma=0.9); out['sandstone'] = sharpen(a)
    # peat: dark forest soil with root and leaf litter, graded to the game's peat
    a = load(src('mud_forest'), S); a = seam_blend(a)
    a = grade(a, 'peat', lo=0.9, hi=1.3, mix=0.8); out['peat'] = sharpen(a)
    # farmland: ploughed furrows (central strip of the scan, 7 furrows per block, rows run left-right)
    a = load(src('farm_furrows'), S, box=(560, 0, 1488, 2048)); a = seam_blend(a, axes=(1,))
    a = seam_blend(a, axes=(0,)) * 0.25 + a * 0.75
    a = grade(a, 'farmland_top', lo=1.1, hi=1.7, mix=0.8); out['farmland_top'] = sharpen(a, r=1.6, amt=0.7)
    return out

# ---------- glow grass: short dark turf, re-hued teal, with cyan sparkles ----------
def glowgrass():
    a = load(src('sparse_grass'), S); a = seam_blend(a)
    lab = rgb2lab(a); L = lab[..., 0]
    Ln = (L - L.mean()) / (L.std() + 1e-6)
    base = np.array([29, 90, 74]) / 255.0          # GLX-C298 base '#1d5a4a'
    bl = rgb2lab(base[None, None, :])[0, 0]
    o = np.zeros_like(lab)
    o[..., 0] = bl[0] + Ln * 9.0
    hue = np.deg2rad(rgb2lab(np.array([[[40, 140, 110]]]) / 255.0)[0, 0])
    # keep the turf's own colour variation, rotated into the teal family
    da = lab[..., 1] - lab[..., 1].mean(); db = lab[..., 2] - lab[..., 2].mean()
    o[..., 1] = bl[1] + da * 0.35 - 2.0
    o[..., 2] = bl[2] + db * 0.25
    a = lab2rgb(o)
    a = sharpen(a, amt=0.45)
    # sparkles: soft glowing specks, bright core, wrapped so the map tiles
    rng = np.random.default_rng(298)
    glow = np.zeros((S, S)); core = np.zeros((S, S))
    n = 190                                         # the original had ~70 specks per 64 px block, 2 px each
    ys, xs = rng.integers(0, S, n), rng.integers(0, S, n)
    for y, x in zip(ys, xs):
        b = rng.uniform(0.55, 1.0)
        glow[y, x] += b
        rr = int(rng.integers(3, 7))               # crisp bright core, a few px across
        for dy in range(-rr, rr + 1):
            for dx in range(-rr, rr + 1):
                if dx * dx + dy * dy <= rr * rr: core[(y + dy) % S, (x + dx) % S] = max(core[(y + dy) % S, (x + dx) % S], b)
    g1 = ndi.gaussian_filter(glow, 9.0, mode='wrap'); g1 /= np.percentile(g1[g1 > 0], 99.5) + 1e-6
    c1 = ndi.gaussian_filter(core, 1.2, mode='wrap')
    cy1 = np.array([111, 232, 255]) / 255.0; cy2 = np.array([200, 248, 255]) / 255.0
    a = 1 - (1 - a) * (1 - np.clip(g1 * 0.75, 0, 0.8)[..., None] * cy1)   # screen: soft halo
    k = np.clip(c1 * 1.15, 0, 1)[..., None]
    a = a * (1 - k) + (cy2 * 0.55 + cy1 * 0.45) * k                         # bright specks
    return {'glowgrass': np.clip(a, 0, 1)}

# ---------- pool-room tiles ----------
def hsl(h, s, l):
    r, g, b = colorsys.hls_to_rgb((h % 360) / 360.0, min(max(l, 0), 100) / 100.0, min(max(s, 0), 100) / 100.0)
    return np.array([r, g, b])

def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)]) / 255.0

def lum_noise(name, size, rng, scale=1.0):
    """a random seamless window of a scan's luminance, zero mean, unit std"""
    a = load(src(name)); H = a.shape[0]
    L = a.mean(-1)
    sz = int(size * scale)
    y, x = rng.integers(0, H - sz), rng.integers(0, H - sz)
    w = L[y:y + sz, x:x + sz]
    w = np.asarray(Image.fromarray((w * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS), dtype=np.float64) / 255
    w = w - ndi.gaussian_filter(w, size / 6)
    return w / (w.std() + 1e-6)

def tiles(n, grout_hex, colfn, seed, gw=None, gloss=1.0):
    rng = np.random.default_rng(seed)
    img = np.zeros((S, S, 3))
    # grout: concrete grain, tinted to the grout colour, darker toward the tile edges (AO)
    gn = ndi.gaussian_filter(lum_noise('concrete_floor_02', S, rng, 1.0), 1.1, mode='wrap')
    gc = hexc(grout_hex)
    img[:] = np.clip(gc * (0.84 + 0.035 * gn[..., None]), 0, 1)
    w = S // n
    gw = gw or (16 if n >= 8 else 20)
    yy, xx = np.mgrid[0:w, 0:w].astype(np.float64)
    inset = gw / 2
    stucco = load(src('white_stucco_02')).mean(-1)
    marble = load(src('sand_02')).mean(-1)   # fine speckle (no grid in it)
    mask_all = np.zeros((S, S))
    for i in range(n):
        for j in range(n):
            c0, c1, c2 = colfn(i, j, rng)
            s = w - gw
            u = np.clip((xx - inset) / s, 0, 1); v = np.clip((yy - inset) / s, 0, 1)
            # the original soft diagonal sheen: c0 -> c1 (0.55) -> c2
            t = (u + v) / 2
            k = np.where(t < 0.55, t / 0.55, (t - 0.55) / 0.45)[..., None]
            col = np.where(t[..., None] < 0.55, c0 * (1 - k) + c1 * k, c1 * (1 - k) + c2 * k)
            # glaze mottling from a random window of the stucco scan (low amplitude), plus fine grain speckle
            oy, ox = rng.integers(0, stucco.shape[0] - w * 2, 2)
            m = stucco[oy:oy + w * 2:2, ox:ox + w * 2:2]; m = (m - m.mean()) / (m.std() + 1e-6)
            m = ndi.gaussian_filter(m, 1.8)
            oy2, ox2 = rng.integers(0, marble.shape[0] - w, 2)
            sp = marble[oy2:oy2 + w, ox2:ox2 + w]; sp = (sp - ndi.gaussian_filter(sp, 3)); sp = sp / (sp.std() + 1e-6)
            col = col * (1 + 0.035 * m[..., None] + 0.012 * sp[..., None])
            # rounded square mask with a soft bevel: light from the top left
            dx = np.minimum(xx - inset, (inset + s) - xx); dy = np.minimum(yy - inset, (inset + s) - yy)
            d = np.minimum(dx, dy)
            mask = np.clip(d / 1.5 + 0.5, 0, 1)
            bev = np.clip(1 - d / 7.0, 0, 1) ** 1.6
            side = np.where((xx - inset) + (yy - inset) < s, 1.0, -1.0)   # top-left half lit, bottom-right shaded
            tl = (np.minimum(xx - inset, yy - inset) < np.minimum((inset + s) - xx, (inset + s) - yy))
            shade = np.where(tl, 0.10, -0.16) * bev
            col = np.clip(col * (1 + shade[..., None]), 0, 1)
            # glossy highlight bar like the original (top-left), softened, plus a faint broad reflection
            hb = ((u > 0.04) & (u < 0.52) & (v > 0.03) & (v < 0.03 + max(0.03, 0.08))).astype(float)
            hb = ndi.gaussian_filter(hb, 2.2) * 0.30 * gloss
            refl = np.exp(-(((u - 0.3) ** 2) / 0.05 + ((v - 0.25) ** 2) / 0.02)) * 0.06 * gloss
            col = 1 - (1 - col) * (1 - (hb + refl)[..., None])
            y0, x0 = j * w, i * w
            img[y0:y0 + w, x0:x0 + w] = img[y0:y0 + w, x0:x0 + w] * (1 - mask[..., None]) + col * mask[..., None]
            mask_all[y0:y0 + w, x0:x0 + w] = np.maximum(mask_all[y0:y0 + w, x0:x0 + w], mask)
    # grout AO next to tiles
    ao = ndi.gaussian_filter(mask_all, 2.5, mode='wrap')
    g = (1 - mask_all)[..., None]
    img = img * (1 - g * 0.18 * ao[..., None])
    return img, rng

def make_tiles():
    out = {}
    IRI = [[272, 70, 80], [158, 62, 74], [184, 66, 72], [330, 70, 88], [292, 55, 84], [168, 60, 82], [20, 70, 88]]
    def iri(i, j, r):
        k = IRI[(i + j * 2 + int(r.random() * 2)) % len(IRI)]
        return hsl(k[0] - 14, k[1], k[2] + 10), hsl(k[0], k[1], k[2]), hsl(k[0] + 24, k[1] - 8, k[2] + 6)
    a, _ = tiles(4, '#efe8f4', iri, 861); out['cave_iri'] = a
    def pearl(i, j, r):
        h = 300 + r.random() * 60; return hsl(h, 40, 97), hsl(h + 20, 30, 90), hsl(h - 40, 35, 94)
    a, _ = tiles(8, '#d9d2da', pearl, 862, gloss=1.1); out['cave_pearl'] = a
    def cream(i, j, r):
        l = 82 + r.random() * 6; return hsl(42, 55, l + 4), hsl(38, 48, l), hsl(34, 45, l - 3)
    a, _ = tiles(4, '#c9b48f', cream, 863); out['cave_cream'] = a
    def pool(i, j, r):
        l = 52 + r.random() * 10; return hsl(176, 55, l + 8), hsl(178, 58, l), hsl(184, 60, l - 4)
    a, rng = tiles(8, '#a9e8de', pool, 864, gloss=1.2)
    # soft water caustics over the pool tiles (the original drew light streaks), wrapped
    ca = np.zeros((S, S)); r = np.random.default_rng(8640)
    for _ in range(14):
        x, y = r.random() * S, r.random() * S
        for _s in range(5):
            nx, ny = x + (r.random() - 0.5) * 420, y + (r.random() - 0.5) * 420
            for tt in np.linspace(0, 1, 160):
                px, py = int(x + (nx - x) * tt) % S, int(y + (ny - y) * tt) % S
                ca[py, px] = 1
            x, y = nx, ny
    ca = ndi.gaussian_filter(ca, 3.5, mode='wrap'); ca = ca / (ca.max() + 1e-6)
    a = 1 - (1 - a) * (1 - (np.clip(ca * 1.3, 0, 1) * 0.42)[..., None] * np.array([0.9, 1.0, 0.98]))
    out['cave_pool'] = np.clip(a, 0, 1)
    def rose(i, j, r):
        l = 58 + r.random() * 8; return hsl(352, 62, l + 10), hsl(348, 58, l), hsl(340, 55, l - 6)
    a, _ = tiles(4, '#f2c6cc', rose, 867); out['cave_rose'] = a
    # round ceiling light: cream tiles + the same glowing disc (radial gradient) on top
    def light(i, j, r): return hsl(42, 50, 88), hsl(40, 45, 85), hsl(36, 40, 83)
    a, _ = tiles(4, '#cdbb98', light, 866)
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float64)
    d = np.hypot(xx - S / 2, yy - S / 2) / (S * 0.46)
    stops = [(6 / (S * 0.46) * (S / 128), np.array([1, 1, 1]), 1.0), (0.6, hexc('#fff4d8'), 1.0), (0.8, np.array([1, 236 / 255, 190 / 255]), 0.9), (1.0, np.array([1, 236 / 255, 190 / 255]), 0.0)]
    col = np.zeros((S, S, 3)); al = np.zeros((S, S))
    for (t0, c0, a0), (t1, c1, a1) in zip(stops[:-1], stops[1:]):
        m = (d >= t0) & (d < t1); k = ((d - t0) / (t1 - t0))[m][:, None]
        col[m] = c0 * (1 - k) + c1 * k; al[m] = a0 * (1 - k[:, 0]) + a1 * k[:, 0]
    m = d < stops[0][0]; col[m] = 1; al[m] = 1
    al = al * (d < 1)
    # a little frosted-glass grain in the disc so it is not a flat gradient
    fr = lum_noise('white_stucco_02', S, np.random.default_rng(8660), 0.5)
    col = np.clip(col * (1 - 0.015 * fr[..., None]), 0, 1)
    a = a * (1 - al[..., None]) + col * al[..., None]
    out['cave_light'] = np.clip(a, 0, 1)
    return {k: sharpen(v, r=1.0, amt=0.30) for k, v in out.items()}

def main():
    res = {}
    res.update(terrain()); res.update(glowgrass()); res.update(make_tiles())
    for k, a in res.items():
        save(a, k)
        print('   seam ratio %.2f' % seam_err(a))

if __name__ == '__main__':
    main()
