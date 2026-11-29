"""DJ-remix toolkit for Glencraft: real-audio stems -> arranged extended mixes. numpy/scipy/ffmpeg(rubberband)."""
import os, math, hashlib, subprocess, json, numpy as np, soundfile as sf
from scipy.signal import sosfilt, sosfilt_zi, butter, fftconvolve, resample_poly
from scipy.ndimage import uniform_filter1d, minimum_filter1d
SR = 44100
ROOT = '/workspace/qa/music-remix'
STEMS = ROOT + '/stems/htdemucs'
CACHE = ROOT + '/cache'; os.makedirs(CACHE, exist_ok=True)
_src = {}

def load_stem(name, stem):
    k = (name, stem)
    if k not in _src:
        if stem == 'full':
            p = f'{ROOT}/src/{name}.wav'
        elif stem in ('harm', 'perc'):
            p = f'{ROOT}/hpss/{name}/{stem}.wav'
        else:
            p = f'{STEMS}/{name}/{stem}.wav'
        x, sr = sf.read(p, dtype='float32', always_2d=True)
        assert sr == SR, (p, sr)
        _src[k] = x
    return _src[k]

def have_stems(name):
    return os.path.exists(f'{STEMS}/{name}/drums.wav')

def _rb(x, ratio, semis, kind):
    """time-stretch (ratio>1 = faster) and/or pitch-shift via ffmpeg rubberband. kind: 'perc' or 'tonal'"""
    if abs(ratio - 1) < 1e-4 and abs(semis) < 1e-4: return x
    tin = f'/tmp/rb_{os.getpid()}_in.wav'; tout = f'/tmp/rb_{os.getpid()}_out.wav'
    sf.write(tin, x, SR, subtype='FLOAT')
    opt = f'tempo={ratio:.5f}:pitch={2 ** (semis / 12):.6f}'
    if kind == 'perc': opt += ':transients=crisp:detector=percussive:phase=independent:window=short:pitchq=consistency'
    else: opt += ':transients=smooth:detector=soft:phase=laminar:window=long:pitchq=quality'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', tin, '-af', 'rubberband=' + opt, '-ar', str(SR), '-c:a', 'pcm_f32le', tout], check=True)
    y, _ = sf.read(tout, dtype='float32', always_2d=True)
    return y

def seg(name, stem, a, b, ratio=1.0, semis=0.0):
    """stem segment [a,b) of source seconds, stretched by ratio (output length (b-a)/ratio)."""
    key = hashlib.md5(f'{name}|{stem}|{a:.3f}|{b:.3f}|{ratio:.5f}|{semis:.3f}'.encode()).hexdigest()
    fp = f'{CACHE}/{key}.npy'
    if os.path.exists(fp): return np.load(fp)
    x = load_stem(name, stem)
    a_i = max(0, int(a * SR)); b_i = min(len(x), int(b * SR))
    y = x[a_i:b_i]
    kind = 'perc' if stem == 'drums' else 'tonal'
    y = _rb(y, ratio, semis, kind)
    want = int(round((b - a) / ratio * SR))
    if len(y) > want: y = y[:want]
    elif len(y) < want: y = np.pad(y, ((0, want - len(y)), (0, 0)))
    y = y.astype(np.float32); np.save(fp, y); return y

# ---------------- canvas -----------------
class Canvas:
    def __init__(self, seconds):
        self.n = int(seconds * SR); self.x = np.zeros((self.n, 2), np.float32)
    def add(self, y, at, gain=1.0, fi=0.0, fo=0.0, curve='eq'):
        i = int(at * SR)
        if i < 0: y = y[-i:]; i = 0
        m = min(len(y), self.n - i)
        if m <= 0: return
        y = y[:m] * gain
        if fi > 0:
            f = min(int(fi * SR), m); t = np.linspace(0, 1, f, endpoint=False)
            y[:f] *= (np.sin(t * math.pi / 2) if curve == 'eq' else t)[:, None]
        if fo > 0:
            f = min(int(fo * SR), m); t = np.linspace(0, 1, f, endpoint=False)
            y[m - f:] *= (np.cos(t * math.pi / 2) if curve == 'eq' else 1 - t)[:, None]
        self.x[i:i + m] += y
    def trim(self, seconds):
        self.x = self.x[:int(seconds * SR)]

# ---------------- filters / fx -----------------
def _sos(kind, f, order=2):
    f = float(np.clip(f, 20, SR * 0.45))
    return butter(order, f, kind, fs=SR, output='sos')

def lp(x, f, order=2): return sosfilt(_sos('lp', f, order), x, axis=0).astype(np.float32)
def hp(x, f, order=2): return sosfilt(_sos('hp', f, order), x, axis=0).astype(np.float32)
def bp(x, f0, f1): return sosfilt(butter(2, [f0, f1], 'bp', fs=SR, output='sos'), x, axis=0).astype(np.float32)

def sweep(x, kind, f0, f1, blocks=96, mode='exp'):
    """time-varying low/high-pass sweep from f0 to f1 across x (block-wise, state carried)."""
    n = len(x); out = np.zeros_like(x); edges = np.linspace(0, n, blocks + 1).astype(int)
    zi = None
    for k in range(blocks):
        t = (k + 0.5) / blocks
        f = f0 * (f1 / f0) ** t if mode == 'exp' else f0 + (f1 - f0) * t
        sos = _sos(kind, f, 2)
        if zi is None or zi.shape[0] != sos.shape[0]:
            zi = np.stack([sosfilt_zi(sos) for _ in range(2)], 2) * 0
            zi = np.zeros((sos.shape[0], 2, 2))
        blk = x[edges[k]:edges[k + 1]]
        if len(blk) == 0: continue
        y, zi = sosfilt(sos, blk, axis=0, zi=zi)
        out[edges[k]:edges[k + 1]] = y
    return out.astype(np.float32)

def echo(x, delay_s, fb=0.45, mix=0.5, tail_s=None, damp=3500, pingpong=True):
    """feedback delay (damped); returns x extended by tail so echoes ring out."""
    d = int(delay_s * SR); tail = int((tail_s if tail_s is not None else delay_s * 6) * SR)
    y = np.zeros((len(x) + tail, 2), np.float32); y[:len(x)] = x
    wet = np.zeros_like(y); src = y.copy(); g = 1.0; cur = src
    for r in range(1, 9):
        g *= fb
        if g < 0.02: break
        sh = np.zeros_like(y); off = d * r
        if off >= len(y): break
        sh[off:] = lp(src, damp)[:len(y) - off] * g
        if pingpong and r % 2: sh = sh[:, ::-1]
        wet += sh
    return (y * (1 - 0.0) + wet * mix).astype(np.float32)

_IRS = {}
def reverb_ir(sec, seed=1, dark=4500):
    k = (sec, seed, dark)
    if k not in _IRS:
        r = np.random.RandomState(seed); n = int(sec * SR); t = np.arange(n) / SR
        ir = r.randn(n, 2) * np.exp(-t / (sec / 5.5))[:, None]
        ir[:int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))[:, None]
        ir = sosfilt(_sos('lp', dark, 2), ir, axis=0)
        ir /= np.sqrt(np.sum(ir ** 2)) + 1e-9
        _IRS[k] = ir.astype(np.float32)
    return _IRS[k]

def reverb(x, sec=3.0, mix=0.25, seed=1, dark=4500, tail=True):
    ir = reverb_ir(sec, seed, dark)
    wet = np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1).astype(np.float32)
    n = len(wet) if tail else len(x)
    out = np.zeros((n, 2), np.float32); out[:len(x)] += x * (1 - mix * 0.5)
    out[:min(n, len(wet))] += wet[:n] * mix
    return out

def noise_riser(dur, f0=300, f1=9000, level=0.35, seed=3):
    r = np.random.RandomState(seed); n = int(dur * SR)
    x = r.randn(n, 2).astype(np.float32)
    x = sweep(x, 'hp', f0, f1 * 0.6, blocks=120)
    x = sweep(x, 'lp', f1 * 0.4, f1, blocks=120)
    env = np.linspace(0, 1, n) ** 2.2
    return (x * env[:, None] * level / (np.std(x) + 1e-9) * 0.25).astype(np.float32)

def reverse_cymbal(dur, level=0.3, seed=5):
    r = np.random.RandomState(seed); n = int(dur * SR)
    x = hp(r.randn(n, 2).astype(np.float32), 5500)
    x *= np.exp(-np.linspace(0, 1, n) * 3.5)[:, None]
    x = x[::-1].copy()
    return (x * level / (np.std(x) + 1e-9) * 0.2).astype(np.float32)

def impact(dur=3.0, level=0.8):
    n = int(dur * SR); t = np.arange(n) / SR
    s = np.sin(2 * math.pi * (46 + 90 * np.exp(-t * 7)) * t) * np.exp(-t * 2.2)
    nz = lp(np.random.RandomState(9).randn(n, 2).astype(np.float32), 1800) * np.exp(-t * 3)[:, None] * 0.4
    return (np.stack([s, s], 1) * level + nz * level * 0.3).astype(np.float32)

def kick(level=1.0, f0=130, f1=46, dur=0.28):
    n = int(dur * SR); t = np.arange(n) / SR
    ph = 2 * math.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t * 28)) / SR
    s = np.sin(ph) * np.exp(-t * 11) + 0.25 * np.sin(2 * ph) * np.exp(-t * 30)
    s *= np.minimum(1, t / 0.002)
    return np.stack([s, s], 1).astype(np.float32) * level

def sidechain(x, times, depth_db=-6.0, rel=0.22, att=0.004):
    n = len(x); env = np.ones(n, np.float32); d = 10 ** (depth_db / 20.0)
    for t in times:
        i = int(t * SR)
        if i >= n: break
        m = min(int((att + rel * 4) * SR), n - i)
        tt = np.arange(m) / SR
        curve = np.where(tt < att, 1 - (1 - d) * tt / att, d + (1 - d) * (1 - np.exp(-(tt - att) / rel)))
        env[i:i + m] = np.minimum(env[i:i + m], curve.astype(np.float32))
    return (x * env[:, None]).astype(np.float32)

def stereo_width(x, w=1.2, split=180):
    mid = 0.5 * (x[:, 0] + x[:, 1]); side = 0.5 * (x[:, 0] - x[:, 1])
    side = hp(side[:, None], split)[:, 0] * w
    return np.stack([mid + side, mid - side], 1).astype(np.float32)

# ---------------- master -----------------
def lufs(x):
    import pyloudnorm as pyln
    return pyln.Meter(SR).integrated_loudness(x.astype(np.float64))

def true_peak_db(x):
    tp = 0.0
    for i in range(0, len(x), 10 * SR):
        up = resample_poly(x[max(0, i - 2048):i + 10 * SR + 2048], 4, 1, axis=0); tp = max(tp, float(np.max(np.abs(up))))
    return 20 * math.log10(tp + 1e-12)

def limit(x, ceil_db=-1.2, look_ms=5.0):
    c = 10 ** (ceil_db / 20.0); look = int(look_ms / 1000 * SR)
    pk = np.max(np.abs(x), axis=1); g = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    g = minimum_filter1d(g, 2 * look + 1, mode='nearest'); g = uniform_filter1d(g, 2 * look + 1, mode='nearest')
    return (x * g[:, None]).astype(np.float32)

def _comp(x, thr_db, ratio, att, rel):
    from scipy.signal import lfilter
    lvl = np.max(np.abs(x), axis=1)
    env = np.maximum(lfilter([1 - math.exp(-1 / (rel * SR))], [1, -math.exp(-1 / (rel * SR))], lvl), 1e-7)
    over = 20 * np.log10(env) - thr_db
    red = np.where(over > 0, over * (1 - 1 / ratio), 0.0)
    a = math.exp(-1 / (att * SR)); red = lfilter([1 - a], [1, -a], red)
    return (x * (10 ** (-red / 20.0))[:, None]).astype(np.float32)

def lr_split(x, fs_):
    """Linkwitz-Riley 4th-order split into (low, high)."""
    lo = sosfilt(butter(2, fs_, 'lp', fs=SR, output='sos'), sosfilt(butter(2, fs_, 'lp', fs=SR, output='sos'), x, axis=0), axis=0)
    hi = sosfilt(butter(2, fs_, 'hp', fs=SR, output='sos'), sosfilt(butter(2, fs_, 'hp', fs=SR, output='sos'), x, axis=0), axis=0)
    return lo.astype(np.float32), hi.astype(np.float32)

def multiband(x, lo_thr=-22, mid_thr=-24, hi_thr=-28, amount=1.0):
    low, rest = lr_split(x, 160); mid, high = lr_split(rest, 3200)
    low = _comp(low, lo_thr, 2.0 * amount + 1 - amount, 0.02, 0.25)
    mid = _comp(mid, mid_thr, 1.7 * amount + 1 - amount, 0.015, 0.2)
    high = _comp(high, hi_thr, 1.6 * amount + 1 - amount, 0.005, 0.12)
    return (low + mid + high).astype(np.float32)

def saturate(x, drive=1.4, mix=0.35):
    y = np.tanh(x * drive) / np.tanh(drive)
    return (x * (1 - mix) + y * mix).astype(np.float32)

def ride(x, tgt_db, alpha=0.75, win=4.0, smooth=5, lim=12.0):
    """slow gain riding toward tgt_db (keeps (1-alpha) of the natural dynamics)."""
    w = int(win * SR); n = len(x); nc = max(1, n // w)
    lv = np.array([20 * np.log10(np.sqrt(np.mean(x[i * w:(i + 1) * w] ** 2)) + 1e-7) for i in range(nc)])
    lv = np.maximum(lv, tgt_db - 40)
    k = smooth; sm = np.convolve(np.pad(lv, (k, k), mode='edge'), np.ones(2 * k + 1) / (2 * k + 1), mode='valid')
    g = np.clip(alpha * (tgt_db - sm), -lim, lim)
    centers = (np.arange(nc) + 0.5) * w
    gi = np.interp(np.arange(n), centers, g)
    return (x * (10 ** (gi / 20.0))[:, None]).astype(np.float32)

def master(x, target_lufs=-13.0, tp=-1.0, fade_in=2.5, fade_out=10.0, width=1.12, sat=0.3, mb=1.0, tilt_db=0.0, comp_thr=-26, bus=1.0):
    x = hp(x, 28)
    x = multiband(x, amount=mb)
    if sat > 0: x = saturate(x, 1.5, sat)
    x = stereo_width(x, width)
    if bus > 0:
        # normalise first so the bus compressor works at a consistent level
        x = x * 10 ** ((-16.0 - lufs(x)) / 20.0)
        x = _comp(x, -22.0 + (1 - bus) * 6, 1.8 + 0.8 * bus, 0.004, 0.12)
        x = _comp(x, -12.0, 3.0, 0.001, 0.05)
    if tilt_db:
        hi = hp(x, 3500, 1) ; x = (x + hi * (10 ** (tilt_db / 20) - 1)).astype(np.float32)
    n = len(x); fi = int(fade_in * SR); fo = int(fade_out * SR)
    x[:fi] *= (0.5 - 0.5 * np.cos(np.linspace(0, math.pi, fi)))[:, None]
    x[-fo:] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, fo)))[:, None]
    for _ in range(4):
        x = x * 10 ** ((target_lufs - lufs(x)) / 20.0)
        x = limit(x, tp - 0.25, 5.0)
        if abs(lufs(x) - target_lufs) < 0.15: break
    for _ in range(5):
        t = true_peak_db(x)
        if t <= tp: break
        x = limit(x * 10 ** ((tp - t - 0.05) / 20.0), tp - 0.25, 5.0)
    t = true_peak_db(x)
    if t > tp: x = x * 10 ** ((tp - t - 0.03) / 20.0)
    return x.astype(np.float32), dict(lufs=round(lufs(x), 2), tp=round(true_peak_db(x), 2), dur=round(len(x) / SR, 1))

def encode(wav, out_ogg, out_mp3=None, kbps=96):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-c:a', 'libopus', '-b:a', f'{kbps}k', '-vbr', 'on', '-application', 'audio', '-ar', '48000', out_ogg], check=True)
    if out_mp3: subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '192k', out_mp3], check=True)
