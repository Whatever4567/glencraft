#!/usr/bin/env python3
"""GLX-TEX1497 (Grook, t1497): the last low-res block faces up to the 1024 Glencraft look.

Same method as make_tex1470.py / make_tex1472.py (Visualz): CC0 photo scans give the grain, graded INTO each block's
existing in-game palette (Lab mean/contrast from the live map), wrap-around filtering where a face tiles, 1024 px WebP.
Layouts (book rows, fence pickets, bar spacing, marker symbols, ore cluster places) follow the game's current maps,
so every block still reads as itself.  Plants and the cobweb keep their alpha cut-outs.

usage: python3 make_tex1497.py SRC_DIR REF_DIR OUT_DIR
  SRC_DIR: CC0 scans (SOURCES.md);  REF_DIR: the current in-game maps dumped as <key>.png (+ orebase-1472.webp, obsidian.png)."""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

SRC, REF, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
S = 1024
os.makedirs(OUT, exist_ok=True)
R0 = np.random.default_rng(1497)

# ---------- colour helpers (same as make_tex1472.py) ----------
def s2l(c): return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def l2s(c): return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - 0.055)
M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
WP = np.array([0.95047, 1.0, 1.08883])
def f_(t): return np.where(t > 0.008856, np.cbrt(t), 7.787 * t + 16 / 116)
def fi(t): return np.where(t > 0.206893, t ** 3, (t - 16 / 116) / 7.787)
def rgb2lab(a):
    xyz = s2l(a) @ M.T / WP
    fx, fy, fz = f_(xyz[..., 0]), f_(xyz[..., 1]), f_(xyz[..., 2])
    return np.stack([116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)], -1)
def lab2rgb(l):
    fy = (l[..., 0] + 16) / 116; fx = fy + l[..., 1] / 500; fz = fy - l[..., 2] / 200
    xyz = np.stack([fi(fx), fi(fy), fi(fz)], -1) * WP
    return np.clip(l2s(xyz @ np.linalg.inv(M).T), 0, 1)

def load(p, size=S):
    im = Image.open(p).convert('RGB')
    if size and im.size[0] != size: im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, dtype=np.float64) / 255.0
def ref(key, size=None):
    im = Image.open(os.path.join(REF, key + '.png')).convert('RGBA')
    if size: im = im.resize((size, size), Image.LANCZOS)
    return np.asarray(im, dtype=np.float64) / 255.0
def grade_to(img, mean_rgb, std_l=None, chroma=1.0):
    lab = rgb2lab(img); m1 = lab.reshape(-1, 3).mean(0); s1 = lab.reshape(-1, 3).std(0) + 1e-6
    m0 = rgb2lab(np.array(mean_rgb, dtype=np.float64)[None, None, :])[0, 0]
    out = lab - m1
    if std_l is not None: out[..., 0] *= std_l / s1[0]
    out[..., 1:] *= chroma
    return lab2rgb(out + m0)
def highpass(a, r):
    lum = a @ np.array([0.299, 0.587, 0.114]) if a.ndim == 3 else a
    hp = lum - ndi.gaussian_filter(lum, r, mode='wrap')
    return hp / (hp.std() + 1e-6)
def sharpen(a, r=1.2, amt=0.35):
    b = ndi.gaussian_filter(a, (r, r, 0), mode='wrap')
    return np.clip(a + (a - b) * amt, 0, 1)
def seamless(a):
    n = a.shape[0]; t = np.sin(np.pi * (np.arange(n) + 0.5) / n) ** 2; w = np.outer(t, t)[..., None]
    wr = np.roll(np.roll(w, n // 2, 0), n // 2, 1); b = np.roll(np.roll(a, n // 2, 0), n // 2, 1)
    return (a * w + b * wr) / (w + wr)
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255.0
def save(a, name, q=80, alpha=None):
    rgb = (np.clip(a[..., :3], 0, 1) * 255 + 0.5).astype(np.uint8)
    if alpha is not None:
        al = (np.clip(alpha, 0, 1) * 255 + 0.5).astype(np.uint8)
        im = Image.fromarray(np.dstack([rgb, al]), 'RGBA')
        p = os.path.join(OUT, name); im.save(p, 'WEBP', quality=q, method=6, alpha_quality=90)
    else:
        im = Image.fromarray(rgb); p = os.path.join(OUT, name); im.save(p, 'WEBP', quality=q, method=6)
    print('wrote', p, os.path.getsize(p) // 1024, 'KB')
def mask_poly(pts, n=S, ss=2):
    im = Image.new('L', (n * ss, n * ss), 0); ImageDraw.Draw(im).polygon([(x * ss, y * ss) for x, y in pts], fill=255)
    return np.asarray(im.resize((n, n), Image.LANCZOS), dtype=np.float64) / 255.0
def mask_rect(x0, y0, x1, y1, n=S):
    yy, xx = np.mgrid[0:n, 0:n] + 0.5
    return (np.clip(xx - x0, 0, 1) * np.clip(x1 - xx, 0, 1) * np.clip(yy - y0, 0, 1) * np.clip(y1 - yy, 0, 1))
def lerp(a, b, m): return a * (1 - m[..., None]) + b * m[..., None]
def blur(m, r): return ndi.gaussian_filter(m, r)

WOOD = load(os.path.join(SRC, 'oak_veneer_01_diff_2k.jpg'))           # fine oak grain (vertical)
WOOD2 = load(os.path.join(SRC, 'medieval_wood_diff_2k.jpg'))          # weathered boards
LEATHER = load(os.path.join(SRC, 'brown_leather_diff_2k.jpg'))
LEATHER2 = load(os.path.join(SRC, 'fabric_leather_02_diff_2k.jpg'))
VELVET = load(os.path.join(SRC, 'velour_velvet_diff_2k.jpg'))
IRON = load(os.path.join(SRC, 'rusty_metal_02_diff_2k.jpg'))
RUST = load(os.path.join(SRC, 'rust_coarse_01_diff_2k.jpg'))
PLATE = load(os.path.join(SRC, 'painted_metal_shutter_diff_2k.jpg'))
ROCK = load(os.path.join(SRC, 'granite_wall_diff_2k.jpg'))

# =====================================================================================================================
def bookshelf():
    """frame + two shelves of books, the game's layout (2 rows), leather/cloth spines with gilt bands, carved from scans."""
    cur = ref('bookshelf', S)[..., :3]
    frame_c = cur[8:40, 300:700].reshape(-1, 3).mean(0)              # the dark oak frame colour from the live map
    wood = grade_to(seamless(np.rot90(WOOD)), frame_c * 1.05, 9)
    out = wood.copy()
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    fr = 0.045 * S                                                     # frame thickness
    rows = [(fr, S / 2 - fr * 0.5), (S / 2 + fr * 0.5, S - fr)]
    # cavity: dark back board
    cav = np.zeros((S, S))
    for y0, y1 in rows: cav = np.maximum(cav, mask_rect(fr, y0, S - fr, y1))
    back = grade_to(WOOD2, frame_c * 0.32, 4)
    out = lerp(out, back, cav)
    lum_l = highpass(LEATHER, 6) * 0.6 + highpass(LEATHER, 1.5) * 0.4
    lum_c = highpass(LEATHER2, 3)
    pal = [hexc(h) for h in ('#1f5a34', '#7a1c22', '#1d3f78', '#b48a2a', '#4e2a66', '#5c1416', '#2b6b5a', '#8a5a22', '#203050', '#6b2a4a')]
    rng = np.random.default_rng(7)
    books = np.zeros((S, S)); col = np.zeros((S, S, 3)); shade = np.ones((S, S))
    for (y0, y1) in rows:
        x = fr + 4
        H = y1 - y0
        while x < S - fr - 20:
            w = rng.uniform(0.034, 0.068) * S
            if x + w > S - fr - 4: w = S - fr - 4 - x
            if w < 18: break
            h = H * rng.uniform(0.74, 0.95)
            lean = 0.0 if rng.random() > 0.12 else rng.uniform(-0.06, 0.06)
            top = y1 - h
            pts = [(x, y1), (x + w, y1), (x + w + lean * h, top), (x + lean * h, top)]
            m = mask_poly(pts)
            c = pal[rng.integers(len(pal))] * rng.uniform(0.85, 1.12)
            u = np.clip((xx - x - lean * (y1 - yy)) / w, 0, 1)
            cyl = 0.62 + 0.5 * np.sin(np.pi * u) ** 0.7 - 0.1 * u              # rounded spine, light from the left
            grain = 1 + 0.10 * (lum_l if rng.random() < 0.6 else lum_c)
            bc = c[None, None, :] * (cyl * grain)[..., None]
            # gilt bands + a title label
            v = (yy - top) / h
            gold = hexc('#d8b048') * (0.75 + 0.45 * np.sin(np.pi * u))[..., None]
            for b0 in (0.07, 0.12, 0.86, 0.91):
                band = np.clip(1 - np.abs(v - b0) * h / 3.2, 0, 1) * (rng.random() < 0.85)
                bc = lerp(bc, gold, band * m)
            if rng.random() < 0.7:
                lab = mask_rect(x + w * 0.2 + lean * h * 0.6, top + h * 0.3, x + w * 0.8 + lean * h * 0.6, top + h * 0.48)
                lc = hexc('#e8dcb0') * 0.9 if rng.random() < 0.5 else c * 0.55
                bc = lerp(bc, lc[None, None, :] * (0.85 + 0.15 * cyl)[..., None], lab * 0.9)
            col = lerp(col, bc, m); books = np.maximum(books, m)
            x += w + rng.uniform(0.5, 3.5)
            if rng.random() < 0.06: x += rng.uniform(10, 30)
    out = lerp(out, col, books)
    # shadows: under each shelf board, at the back between books, ambient occlusion round the cavity edges
    ao = np.ones((S, S))
    for (y0, y1) in rows:
        ao *= 1 - 0.55 * np.clip(1 - (yy - y0) / 60, 0, 1) * mask_rect(fr, y0, S - fr, y1)
        ao *= 1 - 0.25 * np.exp(-(y1 - yy).clip(0) / 6) * mask_rect(fr, y0, S - fr, y1)
    ao *= 1 - 0.35 * cav * (1 - blur(books, 3)) 
    edge = blur(cav, 10); ao *= 1 - 0.3 * cav * (1 - edge)
    out *= ao[..., None]
    # frame bevel: light top edge on each board, dark lower edge
    board = 1 - cav
    gy = ndi.sobel(blur(board, 2.5), 0); gx = ndi.sobel(blur(board, 2.5), 1)
    out *= (1 + np.clip(-gy * 0.9 - gx * 0.5, -0.4, 0.35))[..., None]
    save(sharpen(out), 'bookshelf-1497.webp')

# =====================================================================================================================
def gold_line(m, lightdir=(-0.6, -0.8)):
    gy = ndi.sobel(blur(m, 1.6), 0); gx = ndi.sobel(blur(m, 1.6), 1)
    sh = np.clip(1 + (gx * lightdir[0] + gy * lightdir[1]) * 1.4, 0.45, 1.6)
    g = hexc('#caa040')[None, None, :] * sh[..., None]
    spec = np.clip(sh - 1.25, 0, 1)[..., None] * 1.4
    return np.clip(g + spec * hexc('#fff2c0'), 0, 1)

def ench_top():
    cur = ref('ench_top', S)[..., :3]
    red = cur[300:700, 300:700].reshape(-1, 3).mean(0)
    vel = grade_to(seamless(VELVET), red, 6)
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    # quilted velvet: soft diamond tufting
    q = np.cos((xx + yy) / S * np.pi * 8) * np.cos((xx - yy) / S * np.pi * 8)
    out = vel * (1 + 0.05 * q)[..., None]
    # dark obsidian rim (as in-game) then gold frame lines
    rim = 1 - mask_rect(26, 26, S - 26, S - 26)
    obs = ref('obsidian', S)[..., :3]
    out = lerp(out, obs, rim)
    gm = np.zeros((S, S))
    for a, wd in ((40, 16), (86, 6)):
        gm = np.maximum(gm, mask_rect(a, a, S - a, S - a) - mask_rect(a + wd, a + wd, S - a - wd, S - a - wd))
    # central rune ring
    r = np.hypot(xx - S / 2, yy - S / 2)
    ring = np.clip(1 - np.abs(r - 250) / 5, 0, 1) + np.clip(1 - np.abs(r - 214) / 3, 0, 1)
    gm = np.maximum(gm, np.clip(ring, 0, 1))
    img = Image.new('L', (S * 2, S * 2), 0); d = ImageDraw.Draw(img)
    for k in range(12):                                                  # rune ticks between the rings
        a = k / 12 * 2 * math.pi; cx, cy = S + math.cos(a) * 464, S + math.sin(a) * 464
        tx, ty = -math.sin(a), math.cos(a)
        d.line([(cx - tx * 22 + math.cos(a) * 18, cy - ty * 22 + math.sin(a) * 18), (cx + tx * 22 - math.cos(a) * 18, cy + ty * 22 - math.sin(a) * 18)], fill=255, width=7)
        d.line([(cx - math.cos(a) * 26, cy - math.sin(a) * 26), (cx + math.cos(a) * 26, cy + math.sin(a) * 26)], fill=255, width=7)
    for (cx, cy) in ((63, 63), (S - 63, 63), (63, S - 63), (S - 63, S - 63)):   # corner diamonds
        d.polygon([(cx * 2, cy * 2 - 46), (cx * 2 + 46, cy * 2), (cx * 2, cy * 2 + 46), (cx * 2 - 46, cy * 2)], fill=255)
    gm = np.maximum(gm, np.asarray(img.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0)
    # inset shadow under the gold, then the gilt itself
    out *= (1 - 0.45 * np.clip(ndi.shift(blur(gm, 3), (4, 4), mode='wrap'), 0, 1))[..., None]
    out = lerp(out, gold_line(gm), gm)
    # faint enchanting glow in the centre
    glow = np.exp(-(r / 230) ** 2) * 0.10
    out = np.clip(out + glow[..., None] * hexc('#b080ff'), 0, 1)
    save(sharpen(out), 'ench_top-1497.webp', q=76)

def ench_side():
    cur = ref('ench_side', S)[..., :3]
    red = cur[20:150, 300:700].reshape(-1, 3).mean(0)
    obs = ref('obsidian', S)[..., :3]
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    out = obs.copy()
    # draped velvet band with a scalloped hem
    hem = 205 + 26 * (0.5 - 0.5 * np.cos((xx % 128) / 128 * 2 * np.pi))
    band = np.clip(hem - yy, 0, 1)
    vel = grade_to(seamless(VELVET), red, 6)
    fold = 1 + 0.08 * np.sin(xx / 128 * 2 * np.pi + 1.2)
    out = lerp(out, vel * fold[..., None], band)
    out *= (1 - 0.5 * np.clip(1 - (yy - hem) / 24, 0, 1) * (yy > hem))[..., None]       # shadow cast by the hem
    gm = mask_rect(0, 24, S, 34) + mask_rect(0, 170, S, 178)
    img = Image.new('L', (S * 2, S * 2), 0); d = ImageDraw.Draw(img)
    for k in range(8):
        cx = (k + 0.5) * 256; cy = 2 * 100
        d.polygon([(cx, cy - 34), (cx + 30, cy), (cx, cy + 34), (cx - 30, cy)], fill=255)
        d.ellipse([cx - 12, 2 * (hem[0, int(cx / 2) % S]) - 14, cx + 12, 2 * (hem[0, int(cx / 2) % S]) + 10], fill=255)   # hem tassels
    gm = np.clip(gm + np.asarray(img.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0, 0, 1)
    out *= (1 - 0.4 * np.clip(ndi.shift(blur(gm, 3), (4, 3), mode='wrap'), 0, 1))[..., None]
    out = lerp(out, gold_line(gm), gm)
    # glowing violet runes drifting in the obsidian
    rng = np.random.default_rng(31)
    img = Image.new('L', (S * 2, S * 2), 0); d = ImageDraw.Draw(img)
    for k in range(16):
        cx, cy = rng.uniform(100, 1948), rng.uniform(580, 1940); s = rng.uniform(30, 52)
        for _ in range(3):
            a, b = rng.uniform(-1, 1, 2), rng.uniform(-1, 1, 2)
            d.line([(cx + a[0] * s, cy + a[1] * s * 1.4), (cx + b[0] * s, cy + b[1] * s * 1.4)], fill=255, width=7)
    rune = np.asarray(img.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0
    glow = np.clip(blur(rune, 6) * 2.2, 0, 1)
    out = np.clip(out + glow[..., None] * hexc('#6a30c0') * 0.6 + rune[..., None] * hexc('#c8a0ff') * 0.8, 0, 1)
    save(sharpen(out), 'ench_side-1497.webp')

# =====================================================================================================================
def ore(key, base, kind):
    """bold faceted nuggets at the places the live map has its ore clusters, sat into the polished ore stone."""
    cur = ref(key, 256)[..., :3]
    st = np.asarray(Image.open(os.path.join(REF, 'stone.png')).convert('RGB').resize((256, 256)), dtype=np.float64) / 255.0
    diff = np.abs(cur - ndi.median_filter(cur, (9, 9, 1))).sum(-1)
    sat = cur.max(-1) - cur.min(-1)
    m = (sat > 0.22) if kind == 'laz' else (cur.mean(-1) > 0.80)
    lab, n = ndi.label(ndi.binary_dilation(m, iterations=2))
    cl = [c for c in ndi.center_of_mass(m, lab, range(1, n + 1))]
    sz = ndi.sum(m, lab, range(1, n + 1))
    out = base.copy()
    rng = np.random.default_rng(50 if kind == 'silver' else 233)
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    nug = np.zeros((S, S)); col = np.zeros((S, S, 3)); hl = np.zeros((S, S))
    for (cy, cx), s in zip(cl, sz):
        if s < 3: continue
        cx, cy = cx * 4, cy * 4
        k = int(np.clip(s / 7, 2, 6))
        for j in range(k):
            R = rng.uniform(26, 46) * (1.15 if kind == 'silver' else 1.0)
            px, py = cx + rng.normal(0, 26), cy + rng.normal(0, 26)
            npt = rng.integers(5, 8); a0 = rng.uniform(0, 6.28)
            pts = [(px + math.cos(a0 + i / npt * 6.283) * R * rng.uniform(0.7, 1.15), py + math.sin(a0 + i / npt * 6.283) * R * rng.uniform(0.7, 1.15)) for i in range(npt)]
            for ox in (-S, 0, S):
                for oy in (-S, 0, S):
                    q = [(x + ox, y + oy) for x, y in pts]
                    if max(x for x, _ in q) < 0 or min(x for x, _ in q) > S or max(y for _, y in q) < 0 or min(y for _, y in q) > S: continue
                    mm = mask_poly(q)
                    if mm.max() == 0: continue
                    # facets: shade each triangle fan sector by its normal vs. light from the top-left
                    ang = np.arctan2(yy - (py + oy), xx - (px + ox))
                    sec = np.floor(((ang - a0) % 6.283) / 6.283 * npt)
                    fac = 0.72 + 0.38 * np.cos(sec / npt * 6.283 + a0 + 2.4 + rng.uniform(-.3, .3))
                    rr = np.hypot(xx - px - ox, yy - py - oy) / R
                    dome = np.clip(1.1 - rr * 0.45, 0.4, 1.2)
                    if kind == 'silver':
                        c = hexc('#c9ced4') * (fac * dome)[..., None]
                        c = c + np.clip(fac - 0.95, 0, 1)[..., None] * 2.2 * hexc('#ffffff')
                    else:
                        c = hexc('#1f3fa8') * (fac * dome)[..., None] * (1 + 0.15 * highpass(ROCK, 1.2)[..., None])
                        c = c + np.clip(fac - 1.0, 0, 1)[..., None] * 1.2 * hexc('#8fb0ff')
                    col = lerp(col, np.clip(c, 0, 1), mm); nug = np.maximum(nug, mm)
    if kind == 'laz':                                                     # pyrite flecks, as in real lapis lazuli
        fl = (rng.random((S, S)) > 0.9985).astype(float); fl = np.clip(blur(fl, 0.8) * 9, 0, 1) * nug
        col = lerp(col, hexc('#e8c860')[None, None, :] * np.ones((S, S, 3)), fl)
    sock = np.clip(blur(nug, 7) * 1.6, 0, 1)
    out *= (1 - 0.55 * np.clip(ndi.shift(sock, (5, 3), mode='wrap'), 0, 1) * (1 - nug))[..., None]
    rim = np.clip(blur(nug, 1.2) - nug, 0, 1) * 2
    out = lerp(out, col, nug)
    out *= (1 - 0.6 * rim)[..., None]
    save(sharpen(out), key + '-1497.webp', q=74)

# =====================================================================================================================
def cobweb():
    ss = 2; n = S * ss
    img = Image.new('L', (n, n), 0); d = ImageDraw.Draw(img)
    rng = np.random.default_rng(90)
    hx, hy = n * 0.47, n * 0.45
    spokes = 15
    angs = np.sort((np.arange(spokes) + rng.uniform(-0.25, 0.25, spokes)) / spokes * 2 * np.pi)
    ends = []
    for a in angs:   # each spoke runs to the edge of the face
        dx, dy = math.cos(a), math.sin(a)
        t = min([(v - p) / q for v, p, q in ((n * 0.98, hx, dx), (n * 0.02, hx, dx), (n * 0.98, hy, dy), (n * 0.02, hy, dy)) if abs(q) > 1e-6 and (v - p) / q > 0])
        ends.append((hx + dx * t, hy + dy * t)); d.line([(hx, hy), ends[-1]], fill=235, width=5)
    for (a, b) in zip(ends, ends[1:] + ends[:1]):   # frame threads tying the spoke ends
        if rng.random() < 0.6: d.line([a, b], fill=200, width=4)
    r = 26 * ss
    while r < n * 0.62:   # capture spiral, sagging between spokes
        pts = []
        for i, a in enumerate(list(angs) + [angs[0] + 2 * np.pi]):
            ex, ey = ends[i % spokes]; L = math.hypot(ex - hx, ey - hy)
            rr = min(r, L * 0.97)
            pts.append((hx + math.cos(a) * rr, hy + math.sin(a) * rr))
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            if rng.random() < 0.06: continue   # a few broken strands
            mx, my = (x0 + x1) / 2, (y0 + y1) / 2
            vx, vy = mx - hx, my - hy; vl = math.hypot(vx, vy) or 1
            sag = 0.08 * math.hypot(x1 - x0, y1 - y0)
            cx_, cy_ = mx - vx / vl * sag, my - vy / vl * sag + sag * 0.4
            seg = [((1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx_ + t * t * x1, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy_ + t * t * y1) for t in np.linspace(0, 1, 12)]
            d.line(seg, fill=int(rng.uniform(170, 230)), width=3)
        r *= 1.13 + rng.uniform(-0.02, 0.02); r += 9 * ss
    d.ellipse([hx - 18, hy - 18, hx + 18, hy + 18], fill=210)
    a = np.asarray(img.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0
    # dew glints and a faint silk sheen
    dew = (rng.random((S, S)) > 0.9993) * (a > 0.4)
    dew = np.clip(blur(dew.astype(float), 1.4) * 14, 0, 1)
    alpha = np.clip(a * 0.95 + dew * 0.8, 0, 1)
    rgb = np.ones((S, S, 3)) * hexc('#e6eaee')
    yy, xx = np.mgrid[0:S, 0:S]
    rgb *= (0.86 + 0.14 * np.sin((xx + yy) / 37.0))[..., None]
    rgb = lerp(rgb, np.ones((S, S, 3)), dew)
    save(rgb, 'cobweb-1497.webp', alpha=alpha)

# =====================================================================================================================
def leaf_tex(base, dark):
    g = highpass(seamless(LEATHER2), 1.5)
    return lambda m, shade: np.clip((base[None, None, :] * (0.85 + 0.1 * g)[..., None]) * shade[..., None], 0, 1)

def fern():
    ss = 2; n = S * ss
    col = Image.new('RGB', (n, n), (0, 0, 0)); al = Image.new('L', (n, n), 0)
    dc, da = ImageDraw.Draw(col), ImageDraw.Draw(al)
    rng = np.random.default_rng(238)
    fronds = []
    for k in range(9):
        a = math.radians(-90 + (k - 4) * 14 + rng.uniform(-5, 5))
        L = n * rng.uniform(0.62, 0.82) * (1 - abs(k - 4) * 0.06)
        fronds.append((a, L, rng.uniform(0.6, 1.25) * (1 if k % 2 else -1)))
    fronds.sort(key=lambda f: -abs(f[0] + math.pi / 2))     # back fronds first
    for (a0, L, curl) in fronds:
        bx, by = n * 0.5 + rng.uniform(-24, 24), n * 0.995
        pts = []; x, y, a = bx, by, a0
        steps = 60
        for i in range(steps + 1):
            pts.append((x, y, a)); t = i / steps
            a += (math.copysign(1, math.cos(a0)) * 0.0055 + curl * 0.0015) * (1 + t * 2.2)   # arch over and droop at the tip
            x += math.cos(a) * L / steps; y += math.sin(a) * L / steps
        old = rng.random() < 0.15
        base = np.array([88, 132, 48]) if not old else np.array([132, 116, 50])
        for i in range(2, steps - 1, 2):
            x, y, a = pts[i]; t = i / steps
            pl = (1 - t) ** 0.8 * n * 0.075 * (0.6 + 0.4 * math.sin(math.pi * min(1, t * 1.6)))
            for side in (-1, 1):
                pa = a + side * (1.25 - t * 0.3)
                tipx, tipy = x + math.cos(pa) * pl, y + math.sin(pa) * pl + pl * 0.15
                w = pl * 0.34
                nx, ny = -math.sin(pa) * w, math.cos(pa) * w
                # serrated pinna
                poly = [(x, y)]
                for s_ in range(1, 6):
                    f = s_ / 6
                    poly.append((x + (tipx - x) * f + nx * (1 - f) * (1.25 if s_ % 2 else 0.8), y + (tipy - y) * f + ny * (1 - f) * (1.25 if s_ % 2 else 0.8)))
                poly.append((tipx, tipy))
                for s_ in range(5, 0, -1):
                    f = s_ / 6
                    poly.append((x + (tipx - x) * f - nx * (1 - f) * (1.25 if s_ % 2 else 0.8), y + (tipy - y) * f - ny * (1 - f) * (1.25 if s_ % 2 else 0.8)))
                light = 0.75 + 0.35 * (side * -math.sin(a) * 0.5 + 0.5) + 0.25 * t
                c = tuple(int(min(255, v * light * rng.uniform(0.9, 1.08))) for v in (base + np.array([30, 40, 10]) * t))
                dc.polygon(poly, fill=c); da.polygon(poly, fill=255)
                dc.line([(x, y), (tipx, tipy)], fill=tuple(int(min(255, v * 1.25)) for v in c), width=2)   # midrib
        dc.line([(p[0], p[1]) for p in pts], fill=(70, 92, 36), width=7); da.line([(p[0], p[1]) for p in pts], fill=255, width=7)
    c = np.asarray(col.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0
    a = np.asarray(al.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0
    c = c / np.maximum(a[..., None], 1e-3)                       # un-premultiply the edge pixels
    c = np.clip(c * (1 + 0.08 * highpass(LEATHER2, 1.2))[..., None], 0, 1)
    save(c, 'fern-1497.webp', alpha=a)

def reeds():
    ss = 2; n = S * ss
    col = Image.new('RGB', (n, n), (0, 0, 0)); al = Image.new('L', (n, n), 0)
    dc, da = ImageDraw.Draw(col), ImageDraw.Draw(al)
    rng = np.random.default_rng(239)
    def blade(x0, h, lean, w, c):
        pts_l, pts_r = [], []
        for i in range(21):
            t = i / 20; x = x0 + lean * h * t * t; y = n - h * t; ww = w * (1 - t) ** 0.8 + 1
            pts_l.append((x - ww, y)); pts_r.append((x + ww * 0.6, y))
        for i, ((xl, yl), (xr, yr)) in enumerate(zip(pts_l[:-1], pts_r[:-1])):
            t = i / 20; sh = 0.8 + 0.4 * t
            q = [(xl, yl), pts_l[i + 1], pts_r[i + 1], (xr, yr)]
            cc = tuple(int(min(255, v * sh)) for v in c)
            dc.polygon(q, fill=cc); da.polygon(q, fill=255)
        dc.line([(x0 + lean * h * (i / 20) ** 2, n - h * i / 20) for i in range(21)], fill=tuple(int(min(255, v * 1.2)) for v in c), width=2)
    for k in range(34):
        x0 = rng.uniform(n * 0.08, n * 0.92); h = n * rng.uniform(0.55, 0.98)
        c = np.array([86, 124, 46]) * rng.uniform(0.75, 1.15) + (np.array([60, 40, 0]) if rng.random() < 0.25 else 0)
        blade(x0, h, rng.uniform(-0.25, 0.25), rng.uniform(7, 13), tuple(int(v) for v in np.clip(c, 0, 255)))
    heads = []
    for k in range(4):   # cattail stems + velvety heads
        x0 = n * (0.2 + 0.2 * k + rng.uniform(-0.05, 0.05)); h = n * rng.uniform(0.78, 0.95); lean = rng.uniform(-0.06, 0.06)
        top_x = x0 + lean * h
        dc.line([(x0, n), (top_x, n - h)], fill=(96, 120, 52), width=8); da.line([(x0, n), (top_x, n - h)], fill=255, width=8)
        hy0 = n - h + n * 0.05; hy1 = hy0 + n * rng.uniform(0.13, 0.17); hw = n * 0.022
        heads.append((top_x, hy0, hy1, hw))
        dc.line([(top_x, n - h - n * 0.04), (top_x, hy0)], fill=(150, 130, 80), width=4); da.line([(top_x, n - h - n * 0.04), (top_x, hy0)], fill=255, width=4)
        da.rounded_rectangle([top_x - hw, hy0, top_x + hw, hy1], radius=hw, fill=255)
    for k in range(18):
        x0 = rng.uniform(n * 0.05, n * 0.95); h = n * rng.uniform(0.3, 0.6)
        blade(x0, h, rng.uniform(-0.4, 0.4), rng.uniform(8, 14), (int(rng.uniform(80, 110)), int(rng.uniform(120, 150)), 50))
    c = np.asarray(col.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0
    a = np.asarray(al.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0
    c = c / np.maximum(a[..., None], 1e-3)
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    hp = highpass(LEATHER, 1.0)
    for (tx, y0, y1, hw) in heads:   # the brown heads: cylinder shading + velvet grain
        tx, y0, y1, hw = tx / ss, y0 / ss, y1 / ss, hw / ss
        m = mask_rect(tx - hw, y0, tx + hw, y1) * np.clip(1 - np.maximum(0, np.abs(yy - (y0 + y1) / 2) - (y1 - y0) / 2 + hw) / hw, 0, 1)
        u = np.clip((xx - tx) / hw, -1, 1)
        cyl = 0.55 + 0.6 * np.sqrt(np.clip(1 - u * u, 0, 1)) - 0.15 * u
        cc = hexc('#5a3218')[None, None, :] * (cyl * (1 + 0.18 * hp))[..., None]
        c = lerp(c, np.clip(cc, 0, 1), np.clip(m, 0, 1))
    c = np.clip(c * (1 + 0.06 * highpass(LEATHER2, 1.0))[..., None], 0, 1)
    save(c, 'reeds-1497.webp', alpha=a)

# =====================================================================================================================
def fence():
    cur = ref('fence', S)
    a0 = cur[..., 3]
    wood_c = cur[..., :3][a0 > 0.9].mean(0)
    wood_v = grade_to(seamless(WOOD), wood_c, 11)                      # vertical grain for the pickets
    wood_h = grade_to(seamless(np.rot90(WOOD)), wood_c * 0.97, 11)      # horizontal grain for the rails
    m = (a0 > 0.5).astype(float)
    # pickets vs rails: rails are the wide horizontal runs of the live map
    rowfill = m.mean(1)
    rails = (rowfill > 0.85)[:, None] * m
    rails = ndi.binary_opening(rails > 0.5, iterations=2).astype(float)
    out = lerp(wood_v, wood_h, rails)
    # bevelled edges on every board, darker where the rails cross over the pickets
    mb = blur(m, 2.0)
    gy = ndi.sobel(mb, 0); gx = ndi.sobel(mb, 1)
    out *= (1 + np.clip(gx * 0.7 + gy * 0.9, -0.45, 0.4))[..., None]
    rb = blur(rails, 2.0); out *= (1 + np.clip(ndi.sobel(rb, 0) * 0.8, -0.35, 0.35))[..., None]
    out *= (1 - 0.35 * np.clip(ndi.shift(blur(rails, 5), (6, 0)) - rails, 0, 1))[..., None]
    # nails where rails meet pickets
    pick = np.clip(m - rails, 0, 1)
    colfill = pick.mean(0) > 0.25
    xs = [int(x) for x in np.where(np.diff(np.r_[0, colfill.astype(int), 0]) != 0)[0]]
    cents_x = [(xs[i] + xs[i + 1]) / 2 for i in range(0, len(xs) - 1, 2)]
    ys = [int(y) for y in np.where(np.diff(np.r_[0, (rowfill > 0.85).astype(int), 0]) != 0)[0]]
    cents_y = [(ys[i] + ys[i + 1]) / 2 for i in range(0, len(ys) - 1, 2)]
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    for cx in cents_x:
        for cy in cents_y:
            for dy in (-14, 14):
                r = np.hypot(xx - cx, yy - cy - dy); nm = np.clip(6 - r, 0, 1)
                out = lerp(out, hexc('#3a3632')[None, None, :] * (0.8 + 0.6 * np.clip(1 - np.hypot(xx - cx + 2, yy - cy - dy + 2) / 5, 0, 1))[..., None], nm)
    save(sharpen(out), 'fence-1497.webp', alpha=np.clip(blur(m, 0.7), 0, 1))

def railing():
    cur = ref('railing', S)
    a0 = cur[..., 3]; m = (a0 > 0.5).astype(float)
    iron = grade_to(seamless(IRON), hexc('#2a2c30'), 7, chroma=0.35)
    rowfill = m.mean(1); colfill = m.mean(0)
    hor = (rowfill > 0.85)[:, None] * m
    ver = np.clip(m - hor, 0, 1)
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    # cylindrical shading across each vertical bar, a flat-bar profile for the rails
    dist = ndi.distance_transform_edt(ver > 0.5); wmax = max(1, ndi.maximum_filter(dist, size=(1, 60)).max())
    xs = np.where(np.diff(np.r_[0, (colfill > 0.3).astype(int), 0]) != 0)[0]
    cyl = np.ones((S, S))
    for i in range(0, len(xs) - 1, 2):
        x0, x1 = xs[i], xs[i + 1]; u = np.clip((xx - x0) / max(1, (x1 - x0)) * 2 - 1, -1, 1)
        band = (xx >= x0) & (xx < x1)
        cyl = np.where(band, 0.45 + 0.75 * np.sqrt(np.clip(1 - u * u, 0, 1)) - 0.2 * u + 0.5 * np.clip(1 - np.abs(u + 0.35) * 6, 0, 1), cyl)
    hb = blur(hor, 2.0)
    flat = 1 + np.clip(-ndi.sobel(hb, 0) * 0.9, -0.4, 0.5)
    sh = np.where(hor > 0.5, flat, cyl)
    out = iron * sh[..., None]
    rust = grade_to(seamless(RUST), hexc('#5a3020'), 8)
    rmask = np.clip(highpass(RUST, 12) * 0.5 - 0.6, 0, 1) * (1 - np.clip(sh - 0.9, 0, 1) * 2)
    out = lerp(out, rust * sh[..., None], np.clip(rmask, 0, 0.6))
    # collars where bars meet the rails
    out *= (1 - 0.35 * np.clip(blur(hor, 5) - hor, 0, 1) * ver)[..., None]
    save(sharpen(np.clip(out, 0, 1)), 'railing-1497.webp', alpha=np.clip(blur(m, 0.7), 0, 1))

# =====================================================================================================================
def marker(key, hexbase, symbol):
    """enamelled iron plate: the same frame + symbol as the live marker, with bevels, grain, rivets and wear."""
    base = hexc(hexbase)
    grain = highpass(seamless(PLATE), 1.4) * 0.5 + highpass(seamless(IRON), 6) * 0.5
    yy, xx = np.mgrid[0:S, 0:S] + 0.5
    out = np.ones((S, S, 3)) * base * 0.62                                   # outer rim, darker
    panel = mask_rect(110, 110, S - 110, S - 110)
    ring = mask_rect(150, 150, S - 150, S - 150) - mask_rect(200, 200, S - 200, S - 200)
    out = lerp(out, np.ones((S, S, 3)) * base, panel)
    img = Image.new('L', (S * 2, S * 2), 0); d = ImageDraw.Draw(img)
    c = S
    if symbol == 'plus':
        d.rectangle([c - 70, c - 330, c + 70, c + 330], fill=255); d.rectangle([c - 330, c - 70, c + 330, c + 70], fill=255)
    elif symbol == 'up':
        d.polygon([(c, c - 380), (c + 280, c - 60), (c + 100, c - 60), (c + 100, c + 380), (c - 100, c + 380), (c - 100, c - 60), (c - 280, c - 60)], fill=255)
    else:
        d.polygon([(c - 230, c - 340), (c + 330, c), (c - 230, c + 340)], fill=255)
    sym = np.asarray(img.resize((S, S), Image.LANCZOS), dtype=np.float64) / 255.0
    light = np.clip(base * 1.55 + 0.12, 0, 1)
    raised = np.clip(ring + sym, 0, 1)
    out *= (1 - 0.45 * np.clip(ndi.shift(blur(raised, 6), (8, 8)) - raised, 0, 1))[..., None]   # drop shadow
    out = lerp(out, np.ones((S, S, 3)) * light, raised)
    for mm, k in ((panel, 1.0), (raised, 1.3)):
        b = blur(mm, 3); out *= (1 + np.clip((-ndi.sobel(b, 0) - ndi.sobel(b, 1)) * 0.6 * k, -0.4, 0.4))[..., None]
    out *= (1 + 0.07 * grain)[..., None]
    for (cx, cy) in ((60, 60), (S - 60, 60), (60, S - 60), (S - 60, S - 60)):   # rivets
        r = np.hypot(xx - cx, yy - cy); rm = np.clip(20 - r, 0, 1)
        out = lerp(out, hexc('#b8b8b0')[None, None, :] * (0.55 + 0.7 * np.clip(1 - np.hypot(xx - cx + 6, yy - cy + 6) / 16, 0, 1))[..., None], rm)
    wear = np.clip(highpass(seamless(RUST), 3) - 2.2, 0, 1) * 0.6           # chipped enamel showing bare iron
    out = lerp(out, hexc('#5c5650')[None, None, :] * np.ones((S, S, 3)), wear)
    save(sharpen(np.clip(out, 0, 1)), key + '-1497.webp')

if __name__ == '__main__':
    only = set(sys.argv[4:])
    jobs = {'bookshelf': bookshelf, 'ench_top': ench_top, 'ench_side': ench_side,
            'silver_ore': lambda: ore('silver_ore', load(os.path.join(REF, 'orebase-1472.webp')), 'silver'),
            'lazurite_ore': lambda: ore('lazurite_ore', load(os.path.join(REF, 'orebase-1472.webp')), 'laz'),
            'cobweb': cobweb, 'fern': fern, 'reeds': reeds, 'fence': fence, 'railing': railing,
            'keep_red': lambda: marker('keep_red', '#c8202c', 'plus'), 'keep_orange': lambda: marker('keep_orange', '#e07418', 'up'),
            'keep_green': lambda: marker('keep_green', '#1f9a3a', 'play')}
    for k, fn in jobs.items():
        if not only or k in only: fn()
