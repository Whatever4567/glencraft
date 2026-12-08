# Skulpter hair v4 (sculpt4): lifted, clumped, layered locks + messy top; clears the OUTPUT head skin.
# Skulpter hair v3: layered, clumped strand cards grown from the scalp along the ORIGINAL groom's flow
# (strand direction taken from the original hair cards' UV-v gradient), filling the original hair volume.
# Output npz: positions, normals, tangents, uvs, flex(_HAIRFLEX 0 root->1 tip), helm (helm_hair morph delta), indices.
import sys, numpy as np
sys.path.insert(0, '/workspace/gc-skplayer/tools'); from glb import load, acc
from scipy.spatial import cKDTree
SRC = '/workspace/gc-skplayer/repo/assets/models/scottish-base-v2/scottish-base-with-jetpack.glb'
mode = sys.argv[1]; out = sys.argv[2]; STAGE = sys.argv[3] if len(sys.argv) > 3 else None
cfg = {'phone': dict(guides=300, kids=5, cap=520, crown=260, seg=5, loose=0.07, budget=15000),
       'tv':    dict(guides=520, kids=8, cap=900, crown=420, seg=9, loose=0.10, budget=60000)}[mode]
rng = np.random.default_rng(7)
j, b = load(SRC); m = [m for m in j['meshes'] if m['name'] == 'visual_head_hair_eyes'][0]
sk = m['primitives'][0]; hp = m['primitives'][2]
SP = acc(j, b, sk['attributes']['POSITION']); SN = acc(j, b, sk['attributes']['NORMAL'])
HP = acc(j, b, hp['attributes']['POSITION']); HUV = acc(j, b, hp['attributes']['TEXCOORD_0']); HI = acc(j, b, hp['indices']).reshape(-1, 3)
names = m['extras']['targetNames']; HELM = acc(j, b, hp['targets'][names.index('helm_hair')]['POSITION'])
SN = SN / np.linalg.norm(SN, axis=1, keepdims=True)
skd = cKDTree(SP)
if STAGE:
    j2, b2_ = load(STAGE); m2 = [m for m in j2['meshes'] if m['name'] == 'visual_head_hair_eyes'][0]
    sp2 = [p for p in m2['primitives'] if j2['materials'][p['material']]['name'].startswith('HeadSkin')][0]
    OP = acc(j2, b2_, sp2['attributes']['POSITION']); OI = acc(j2, b2_, sp2['indices']).reshape(-1, 3)
    a_, b_, c_ = OP[OI[:, 0]], OP[OI[:, 1]], OP[OI[:, 2]]; fn = np.cross(b_ - a_, c_ - a_); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    bc = np.array([[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6],[.8,.1,.1],[.1,.8,.1],[.1,.1,.8]])
    OS = np.concatenate([a_*w[0]+b_*w[1]+c_*w[2] for w in bc]); ON = np.tile(fn, (len(bc), 1)); okd = cKDTree(OS)
    def clear(p, mn):
        idx = okd.query(p, k=6)[1]; h = np.einsum('ij,ij->i', p - OS[idx], ON[idx]); k = np.argmin(h)
        return p + ON[idx[k]] * (mn - h[k]) if h[k] < mn else p
else:
    def clear(p, mn): return p
# --- height field: how far the original hair sits above each scalp vertex
d, qi = skd.query(HP); hgt = np.einsum('ij,ij->i', HP - SP[qi], SN[qi])
H = np.zeros(len(SP)); np.maximum.at(H, qi, hgt)
# spread to neighbours (1 cm) so the field is continuous
nb = skd.query_ball_point(SP, 0.010)
H2 = np.array([H[n].max() for n in nb]); H = H2
covered = (H > 0.003) | ((np.linalg.norm(SP - np.array([0.0, 1.80, -0.035]), axis=1) < 0.05) & (SP[:, 1] > 1.74))
# --- flow field from original cards: direction of the strand texture (dP/dv) per triangle
P0, P1, P2 = HP[HI[:, 0]], HP[HI[:, 1]], HP[HI[:, 2]]; U0, U1, U2 = HUV[HI[:, 0]], HUV[HI[:, 1]], HUV[HI[:, 2]]
e1, e2 = P1 - P0, P2 - P0; d1, d2 = U1 - U0, U2 - U0
det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; ok = np.abs(det) > 1e-9
dPdv = (-(d2[:, 0])[:, None] * e1 + (d1[:, 0])[:, None] * e2) / np.where(ok, det, 1)[:, None]
dPdv[~ok] = 0; nrm = np.linalg.norm(dPdv, axis=1); good = nrm > 1e-6; dPdv[good] /= nrm[good, None]
cen = (P0 + P1 + P2) / 3; CROWN = np.array([0.0, 1.80, -0.035])
ref = (cen - CROWN); ref[:, 1] -= 0.6 * np.linalg.norm(ref, axis=1); ref /= np.linalg.norm(ref, axis=1, keepdims=True) + 1e-9
sgn = np.sign(np.einsum('ij,ij->i', dPdv, ref)); dPdv *= sgn[:, None]
fkd = cKDTree(cen[good]); FD = dPdv[good]
def flow(p):
    idx = fkd.query(p, k=12)[1]; v = FD[idx].sum(0); n = np.linalg.norm(v)
    return v / n if n > 1e-6 else np.array([0, -1.0, 0])
def scalp(p):
    i = skd.query(p)[1]; return SP[i], SN[i], H[i], i
def length_at(r):
    x, y, z = r
    if z > 0.025 and y > 1.70: return rng.uniform(0.045, 0.062)      # fringe sweeps over the forehead
    if abs(x) > 0.058 and y < 1.76: return rng.uniform(0.020, 0.030)  # short sides
    if z < -0.045: return rng.uniform(0.050, 0.068)                    # back
    return rng.uniform(0.050, 0.070)                                   # top / crown
BJ = [0.0]
def bad(p):
    if p[2] > 0.035 and abs(p[0]) < 0.06 and p[1] < 1.712 + BJ[0] - 0.006 * (abs(p[0]) / 0.06): return True   # fringe ends at the brow (likeness)
    if abs(p[0]) > 0.055 and -0.045 < p[2] < 0.04 and p[1] < 1.695: return True                       # ears stay clear
    return p[1] < 1.592
def resample(pts, seg):
    d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))])
    if d[-1] < 1e-6: return None
    t = np.linspace(0, d[-1], seg + 1); return np.stack([np.interp(t, d, pts[:, k]) for k in range(3)], 1)
def grow(root, L, seg, layer, follow=None, off=None, jit=0.25, sub=3, lift=0.0, flick=0.0, mess=0.0):
    # fine march (seg*sub steps); a strand that hits the brow/ear/neck limit simply ends there (no clamped curtains)
    q, n, h, _ = scalp(root); p = q + n * 0.0025; pts = [p]; steps = seg * sub; ds = L / steps
    dirv = flow(p) + rng.normal(0, mess, 3); dirv = dirv - n * np.dot(dirv, n); dirv /= np.linalg.norm(dirv) + 1e-9
    for s in range(1, steps + 1):
        t = s / steps
        if follow is not None:
            ft = follow[min(len(follow) - 1, int(round(t * (len(follow) - 1))))]
            p = ft + off * (1 - 0.88 * t ** 0.7)
        else:
            f = flow(p); dirv = 0.6 * dirv + 0.4 * f + rng.normal(0, jit * 0.1, 3)
            dirv /= np.linalg.norm(dirv); p = p + dirv * ds
        q, n, h, _ = scalp(p); ht = np.dot(p - q, n)
        cap = max(h * (0.45 + 0.85 * layer), 0.005) + 0.003 + 0.006 * t * layer
        ht2 = min(max(ht, 0.0032 + 0.002 * layer), cap); p = p + n * (ht2 - ht)
        p = p + n * (lift * np.sin(np.pi * min(t * 1.3, 1.0)) + flick * t ** 2.5)
        p = clear(p, 0.0035 + 0.0015 * layer)
        if bad(p): break
        pts.append(p)
    pts = np.array(pts)
    if len(pts) < 3 or np.linalg.norm(pts[-1] - pts[0]) < 0.008: return None
    return resample(pts, seg)
roots_all = np.where(covered & (SP[:, 1] > 1.655))[0]
# guides: spread roots (farthest-point-ish via random + min distance)
gidx = []; pool = rng.permutation(roots_all)
for i in pool:
    if all(np.linalg.norm(SP[i] - SP[g]) > 0.0065 for g in gidx[-900:]): gidx.append(i)
    if len(gidx) >= cfg['guides']: break
seg = cfg['seg']
cards = []  # (pts[seg+1,3], width0, layer, loose)
for gi in gidx:
    r = SP[gi]; L = length_at(r); layer = rng.uniform(0.15, 1.0)
    top = r[1] > 1.76 and r[2] > -0.02; BJ[0] = rng.uniform(-0.002, 0.010)
    lift = rng.uniform(0.003, 0.008) * layer * (1.4 if top else 1.0); flick = rng.uniform(0.0, 0.003) * (1.4 if top else 0.4)
    mess = 0.18 if top else 0.08
    st = rng.integers(1 << 30); rng_state = rng.bit_generator.state
    g = grow(r, L, seg, layer, sub=4, lift=lift, flick=flick, mess=mess)
    if g is None: continue
    rng.bit_generator.state = rng_state
    g_f = grow(r, L, seg * 4, layer, sub=1, lift=lift, flick=flick, mess=mess)  # fine guide for children
    if g_f is None: g_f = np.repeat(g, 4, axis=0)
    cards.append((g, rng.uniform(0.009, 0.014), layer, False))
    _, n, _, _ = scalp(r)
    for k in range(cfg['kids']):
        o = rng.normal(0, 0.0065, 3); o -= n * np.dot(o, n); o += n * rng.uniform(-0.002, 0.003)
        rr = r + o; lay = np.clip(layer + rng.normal(0, 0.25), 0.0, 1.0)
        c = grow(rr, L * rng.uniform(0.8, 1.05), seg, lay, follow=g_f, off=o)
        if c is None: continue
        cards.append((c, rng.uniform(0.006, 0.011), lay, False))
    if rng.random() < cfg['loose'] * 3 and r[2] > -0.03:   # a few loose flyaway strands that lift off the clump
        lo = grow(r + rng.normal(0, 0.004, 3), L * rng.uniform(0.7, 1.0), seg, 1.0, jit=0.9)
        if lo is None: continue
        lo[1:] += np.linspace(0, 1, seg)[:, None] * scalp(r)[1] * rng.uniform(0.001, 0.003)
        cards.append((lo, rng.uniform(0.0018, 0.003), 1.0, True))
# base cap: short, flat, wide cards everywhere on the covered scalp so no skin shows between locks
cap = rng.choice(roots_all, size=min(len(roots_all), cfg['cap']), replace=False)
capc = []
for ci in cap:
    BJ[0] = 0.004
    c = grow(SP[ci], rng.uniform(0.03, 0.05), seg, 0.0)
    if c is not None: capc.append((c, rng.uniform(0.022, 0.030), 0.0, False))
crown_roots = roots_all[(SP[roots_all, 1] > 1.745) | ((SP[roots_all, 1] > 1.70) & (SP[roots_all, 2] < -0.02) & (np.abs(SP[roots_all, 0]) < 0.045))]
for ci in rng.choice(crown_roots, size=min(len(crown_roots), cfg['crown']), replace=True):
    c = grow(SP[ci] + rng.normal(0, 0.003, 3), rng.uniform(0.025, 0.045), seg, 0.1, mess=0.12)
    if c is not None: capc.append((c, rng.uniform(0.020, 0.028), 0.1, False))
cards = capc + cards
# --- build card geometry: quads per segment, tapered to a point (last segment = 1 tri)
V, N, T, UV, F, HE, I = [], [], [], [], [], [], []
hkd = cKDTree(HP)
def tri_budget(): return len(I) // 3
for pts, w0, layer, loose in cards:
    if tri_budget() + 2 * seg > cfg['budget']: break
    S = len(pts); tang = np.gradient(pts, axis=0); tang /= np.linalg.norm(tang, axis=1, keepdims=True) + 1e-9
    sn = np.array([scalp(p)[1] for p in pts]); bi = np.cross(sn, tang); bi /= np.linalg.norm(bi, axis=1, keepdims=True) + 1e-9
    twist = rng.normal(0, 0.25)
    uw = 0.10 + 0.08 * w0 / 0.016; u0 = rng.uniform(0.02, 0.98 - uw); v0 = rng.uniform(0, 0.5)
    vlen = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]) * 9.0
    base = len(V)
    for s in range(S):
        t = s / (S - 1); w = w0 * (1 - 0.94 * t ** 1.35) * (1.0 if s < S - 1 else 0.0)
        ang = twist * t; b2 = bi[s] * np.cos(ang) + np.cross(tang[s], bi[s]) * np.sin(ang)
        cn = np.cross(tang[s], b2); cn = cn if np.dot(cn, sn[s]) > 0 else -cn
        nn = cn * 0.4 + sn[s] * 0.6; nn /= np.linalg.norm(nn)
        helm = HELM[hkd.query(pts[s])[1]]
        for side in (-0.5, 0.5):
            if s == S - 1 and side > 0: break   # single tip vertex
            V.append(pts[s] + b2 * w * side * (1 if s < S - 1 else 0)); N.append(nn); T.append(np.append(b2, 1.0))
            UV.append([u0 + (side + 0.5) * uw if s < S - 1 else u0 + 0.5 * uw, 1.0 - v0 - vlen[s]]); F.append(t); HE.append(helm)
    for s in range(S - 2):
        a, c = base + 2 * s, base + 2 * s + 2
        I += [a, a + 1, c + 1, a, c + 1, c]
    a = base + 2 * (S - 2); I += [a, a + 1, base + 2 * (S - 1)]
V = np.array(V, np.float32); _I = np.array(I).reshape(-1, 3); _N = np.array(N)
_fn = np.cross(V[_I[:, 1]] - V[_I[:, 0]], V[_I[:, 2]] - V[_I[:, 0]]); _fl = np.einsum('ij,ij->i', _fn, _N[_I].mean(1)) < 0
_I[_fl] = _I[_fl][:, [0, 2, 1]]; I = _I.reshape(-1).tolist(); print('winding fixed on', int(_fl.sum()), 'tris')
print(mode, 'cards', len(cards), 'verts', len(V), 'tris', len(I) // 3, 'bbox', V.min(0).round(3), V.max(0).round(3), 'orig hair bbox', HP.min(0).round(3), HP.max(0).round(3))
np.savez(out, pos=V, nrm=np.array(N, np.float32), tan=np.array(T, np.float32), uv=np.array(UV, np.float32), flex=np.array(F, np.float32), helm=np.array(HE, np.float32), idx=np.array(I, np.uint32))
import os
os.makedirs(out + '.d', exist_ok=True)
for k, v in np.load(out).items(): v.tofile(f'{out}.d/{k}.bin'); open(f'{out}.d/{k}.shape', 'w').write(','.join(map(str, v.shape)))
