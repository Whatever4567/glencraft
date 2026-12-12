# Builds the GLX-PFOLEY sample bank: one mono 32 kHz OGG sprite + a JSON map of segments.
# Sources: CC0 recordings (see CREDITS) + procedural layers rendered here with numpy (seeded).
import numpy as np, soundfile as sf, json, subprocess, glob, os
from scipy.signal import resample_poly, butter, sosfilt, lfilter
SR = 32000
X = '/tmp/foley/src/x'
OUT = str(__import__('pathlib').Path(__file__).resolve().parent.parent.parent / 'sfx' / 'foley')
rng = np.random.default_rng(1285)

def load(p):
    x, sr = sf.read(p, always_2d=True); m = x.mean(1)
    if sr != SR:
        from math import gcd
        g = gcd(SR, sr); m = resample_poly(m, SR // g, sr // g)
    return m.astype(np.float64)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'hp', fs=SR, output='sos'), x)
def lp(x, f, o=2): return sosfilt(butter(o, f, 'lp', fs=SR, output='sos'), x)
def bp(x, f1, f2, o=2): return sosfilt(butter(o, [f1, f2], 'bp', fs=SR, output='sos'), x)
def shelf_hi(x, f, db):  # simple high shelf via split
    k = 10 ** (db / 20); h = hp(x, f); return x + (k - 1) * h
def trim(x, maxlen, pre=0.004, thr=0.06):
    pk = np.abs(x).max(); i = np.argmax(np.abs(x) > thr * pk); i = max(0, i - int(pre * SR))
    y = x[i:i + int(maxlen * SR)].copy(); n = len(y)
    f = int(n * 0.35); y[n - f:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, f))
    y[:16] *= np.linspace(0, 1, 16)
    return y
def loud(x, win=0.05):  # loudest 50 ms RMS
    w = int(win * SR); c = np.convolve(x * x, np.ones(w) / w, 'same'); return np.sqrt(c.max() + 1e-12)
def norm(x, db=-16.0, ceil=-1.0):
    y = x * (10 ** (db / 20) / loud(x)); c = 10 ** (ceil / 20); pk = np.abs(y).max()
    if pk > c: y = c * np.tanh(y / c)  # gentle soft limit only when needed
    return y
def reson(x, f, bw):
    r = np.exp(-np.pi * bw / SR); th = 2 * np.pi * f / SR
    return lfilter([1 - r], [1, -2 * r * np.cos(th), r * r], x)
def env_ar(n, a, d):
    t = np.arange(n) / SR; e = np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d); return e

SEG = {}; parts = []; pos = 0
GAP = int(0.03 * SR)
def add(name, x, db=-16.0):
    global pos
    y = norm(hp(x, 35), db)
    parts.append(y); parts.append(np.zeros(GAP))
    SEG[name] = [round(pos / SR, 5), round(len(y) / SR, 5)]
    pos += len(y) + GAP

# ---------- footsteps from CC0 recordings ----------
fz = X + '/Fantozzi-footsteps/Fantozzi-footsteps/flac/Fantozzi-'
for i, n in enumerate(['StoneL1', 'StoneR1', 'StoneL2', 'StoneR2', 'StoneL3', 'StoneR3']):
    x = trim(load(fz + n + '.flac'), 0.28)
    x = shelf_hi(x, 5500, -4.5); x = lp(x, 10000, 2)   # tame the hiss/brightness of the shoe click
    add('stone%d' % i, x)
for i, n in enumerate(['SandL1', 'SandR1', 'SandL2', 'SandR2', 'SandL3', 'SandR3']):
    x = trim(load(fz + n + '.flac'), 0.32, thr=0.04)
    x = shelf_hi(x, 7000, -3)
    add('sand%d' % i, x)
kn = X + '/kenney/OGG/footstep0'
for i, n in enumerate(['0', '1', '2', '3', '7', '8']):
    x = trim(load(kn + n + '.ogg'), 0.26)
    add('wood%d' % i, x)
cs = X + '/corsica_s-walking_in_snow/Corsica_S-Walking_in_Snow/Corsica_S-Walking_on_snow_covered_gravel_'
for i, n in enumerate(['01', '07', '08', '14', '18', '05']):
    x = trim(load(cs + n + '.flac'), 0.34, thr=0.08)
    x = shelf_hi(x, 6000, -2)
    add('snow%d' % i, x)
for i, n in enumerate(['09', '10', '14', '15', '06', '12']):
    x = load(X + '/water-splash-slime-sfx/splash_%s.ogg' % n)
    x = trim(lp(x, 7000), 0.38, thr=0.05)
    add('water%d' % i, x)

# ---------- grass: a real step body (lowpassed) + procedural blade crush, heel then toe ----------
def blades(n, t0, dur, count, seed):
    r = np.random.default_rng(seed); y = np.zeros(n)
    for k in range(count):
        u = r.random() ** 0.8; t = int((t0 + u * dur) * SR)
        L = int(SR * (0.004 + r.random() * 0.012)); g = np.random.default_rng(seed * 997 + k).standard_normal(L)
        f = 1100 * (4.0 ** r.random()); g = bp(g, f * 0.75, f * 1.35, 1)
        g *= np.exp(-np.arange(L) / (L / 3)) * (0.3 + 0.7 * r.random()) * np.sin(np.pi * min(1, u * 1.4)) ** 0.5
        if t + L < n: y[t:t + L] += g
    return y
for i in range(6):
    n = int(0.30 * SR)
    body = trim(load(fz + ['SandL1', 'SandR1', 'SandL2', 'SandR2', 'SandL3', 'SandR3'][i] + '.flac'), 0.30, thr=0.04)
    body = lp(body, 2600, 2); body = np.pad(body, (0, max(0, n - len(body))))[:n]
    heel = blades(n, 0.0, 0.07, 70, 100 + i); toe = blades(n, 0.08 + 0.03 * rng.random(), 0.07, 45, 200 + i)
    thump = lp(rng.standard_normal(n), 220) * env_ar(n, 0.002, 0.022) * 4
    x = norm(body, -19) + norm(lp(heel, 6500), -23) + 0.6 * norm(lp(toe, 6500), -24) + norm(thump, -23)
    f = int(n * 0.3); x[-f:] *= np.linspace(1, 0, f)
    add('grass%d' % i, x)

# ---------- heel weight (procedural): a soft low body thump under hard surfaces and runs ----------
for i in range(4):
    n = int(0.13 * SR); t = np.arange(n) / SR; f0 = 78 + 14 * rng.random()
    ph = 2 * np.pi * np.cumsum(f0 * (0.6 + 0.4 * np.exp(-t / 0.03))) / SR
    s = np.sin(ph) * env_ar(n, 0.0025, 0.028)
    nz = lp(rng.standard_normal(n), 380) * env_ar(n, 0.001, 0.012) * 3
    add('heel%d' % i, s + 0.7 * nz)
# ---------- landing body (procedural): heavier thud with a short slap ----------
for i in range(2):
    n = int(0.36 * SR); t = np.arange(n) / SR; f0 = 64 + 10 * i
    ph = 2 * np.pi * np.cumsum(f0 * (0.55 + 0.45 * np.exp(-t / 0.05))) / SR
    s = np.sin(ph) * env_ar(n, 0.003, 0.075)
    nz = lp(rng.standard_normal(n), 260) * env_ar(n, 0.001, 0.035) * 3
    slap = bp(rng.standard_normal(n), 500, 1600) * env_ar(n, 0.0007, 0.007) * 1.5
    add('landb%d' % i, s + 0.8 * nz + 0.35 * slap)

# ---------- cloth / kilt (CC0 Kenney cloth, sliced at rustle peaks, darkened for heavy wool) ----------
cl = [load(X + '/kenney/OGG/cloth%d.ogg' % k) for k in (1, 2, 3)]
def slices(x, k, L):
    w = int(0.02 * SR); e = np.convolve(x * x, np.ones(w), 'same'); out = []
    e2 = e.copy()
    for _ in range(k):
        j = int(np.argmax(e2)); a = max(0, j - int(0.05 * SR)); out.append(x[a:a + int(L * SR)].copy()); e2[max(0, j - int(0.12 * SR)):j + int(0.12 * SR)] = 0
    return out
ci = 0
for x in cl:
    for s in slices(x, 2, 0.24):
        s = lp(hp(s, 180), 5200); n = len(s); s[:int(0.03 * SR)] *= np.linspace(0, 1, int(0.03 * SR)); f = int(n * 0.5); s[-f:] *= np.linspace(1, 0, f) ** 1.5
        add('cloth%d' % ci, s); ci += 1
# ---------- sporran / buckle jingle (CC0 Kenney coins + belt handle chinks) ----------
co = load(X + '/kenney/OGG/handleCoins2.ogg'); ji = 0
for s in slices(co, 3, 0.09):
    s = hp(s, 1500); n = len(s); s[:48] *= np.linspace(0, 1, 48); s[-int(n * 0.5):] *= np.linspace(1, 0, int(n * 0.5)) ** 2
    add('jingle%d' % ji, s); ji += 1
bh = load(X + '/kenney/OGG/beltHandle1.ogg')
s = trim(hp(bh, 1200), 0.12); add('jingle%d' % ji, s); ji += 1

# ---------- breath (procedural, unvoiced: turbulent noise through vocal-tract formants) ----------
def breath(dur, F, bws, hiss, a, d, seed, wob=0.0):
    r = np.random.default_rng(seed); n = int(dur * SR); w = r.standard_normal(n)
    turb = 1 + 0.18 * lp(r.standard_normal(n), 18) * 6        # slow turbulence wobble
    y = np.zeros(n)
    for f, bw, g in zip(F, bws, [1.0, 0.55, 0.3]):
        y += g * reson(w, f * (1 + wob * (r.random() - 0.5)), bw)
    y = y / (np.abs(y).max() + 1e-9) + hiss * hp(w, 2800, 2) / 6
    t = np.arange(n) / SR; e = np.minimum(1, t / a) ** 1.5 * np.clip((dur - t) / d, 0, 1) ** 1.2
    return y * turb * e
for i in range(4):  # exhale "hhuh", soft
    add('bout%d' % i, lp(hp(breath(0.40 + 0.08 * rng.random(), [640 + 60 * rng.random(), 1180 + 120 * rng.random(), 2550], [260, 320, 420], 0.06, 0.05, 0.28, 300 + i, 0.08), 180), 4200, 2))
for i in range(3):  # inhale: thinner, more hiss, slower attack
    add('bin%d' % i, lp(hp(breath(0.34 + 0.06 * rng.random(), [420, 1650 + 150 * rng.random(), 2900], [300, 380, 500], 0.15, 0.14, 0.12, 400 + i, 0.06), 180), 5500, 2))
for i in range(3):  # jump effort: short sharp exhale
    add('eff%d' % i, lp(hp(breath(0.20, [700 + 50 * i, 1250, 2600], [240, 300, 420], 0.08, 0.018, 0.17, 500 + i, 0.05), 180), 4000, 2))

y = np.concatenate(parts)
sf.write('/tmp/foley_bank.wav', y.astype(np.float32), SR, subtype='FLOAT')
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', '/tmp/foley_bank.wav', '-ac', '1', '-ar', str(SR), '-c:a', 'libvorbis', '-q:a', '3', OUT + '/foley_bank.ogg'], check=True)
json.dump(SEG, open(OUT + '/foley_bank.json', 'w'), separators=(',', ':'))
print('segments', len(SEG), 'secs', round(len(y) / SR, 2), 'ogg bytes', os.path.getsize(OUT + '/foley_bank.ogg'))
