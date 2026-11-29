"""Cave / Nether pieces rebuilt from the game's own cave audio: paulstretch drones + granular clouds + the originals emerging, long dark reverb."""
import os, sys, math, json, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import remixlib as R
SR = R.SR

def paulstretch(x, stretch, win=1.6, seed=0):
    """x: (n,2). Returns stretched (n*stretch, 2) with random phases (smooth, beatless drone)."""
    rng = np.random.RandomState(seed)
    N = int(2 ** round(math.log2(win * SR))); half = N // 2
    wn = np.hanning(N).astype(np.float32)
    hop_in = half / stretch
    n_out = int(len(x) * stretch)
    out = np.zeros((n_out + N, 2), np.float32)
    nfr = int(n_out / half) + 1
    for c in (0, 1):
        pos = 0.0; o = 0
        xc = np.pad(x[:, c], (0, N))
        for f in range(nfr):
            i = int(pos)
            seg = xc[i:i + N]
            if len(seg) < N: seg = np.pad(seg, (0, N - len(seg)))
            sp = np.abs(np.fft.rfft(seg * wn))
            ph = rng.uniform(0, 2 * np.pi, len(sp))
            fr = np.fft.irfft(sp * np.exp(1j * ph)).astype(np.float32) * wn
            out[o:o + N, c] += fr
            o += half; pos = min(pos + hop_in, len(x) - 1)
            if o >= n_out: break
    out = out[:n_out]
    return out / (np.std(out) + 1e-9) * (np.std(x) + 1e-9) * 0.9

def grains(src_x, dur, density=3.0, glen=(0.15, 0.6), semis=(-12, -5, 0, 7), rev_p=0.3, gain=0.5, seed=0, lpf=7000):
    """granular cloud: random windowed grains of src_x (n,2) with pitch (by resampling) & optional reverse."""
    rng = np.random.RandomState(seed); n = int(dur * SR); out = np.zeros((n + 2 * SR, 2), np.float32)
    t = 0.0
    while t < dur:
        L = rng.uniform(*glen); s = rng.choice(semis); r = 2 ** (s / 12.0)
        i = rng.randint(0, max(1, len(src_x) - int(L * SR * r) - 2))
        g = src_x[i:i + int(L * SR * r)]
        idx = np.arange(0, len(g) - 1, r); g = np.stack([np.interp(idx, np.arange(len(g)), g[:, c]) for c in (0, 1)], 1)
        if rng.rand() < rev_p: g = g[::-1]
        w = np.hanning(len(g))[:, None]; g = (g * w).astype(np.float32)
        pan = rng.uniform(-0.7, 0.7); g = g * np.array([1 - max(0, pan), 1 + min(0, pan)], np.float32)
        a = int(t * SR); out[a:a + len(g)] += g * rng.uniform(0.4, 1.0)
        t += rng.exponential(1.0 / density)
    out = out[:n]
    return R.lp(out, lpf) * gain

def piece(spec, log=print):
    dur = spec['dur']; cv = R.Canvas(dur + 20)
    for k, L in enumerate(spec['layers']):
        kind = L['kind']; src = L['src']; st = L.get('stem', 'harm')
        a, b = L.get('a', 0), L.get('b', None)
        total = R.load_stem(src, st).shape[0] / SR
        b = min(b or total, total)
        ex = R.seg(src, st, a, b, L.get('ratio', 1.0), L.get('semis', 0.0))
        at, ld = L['at'], L['len']
        if kind == 'stretch':
            f = ld / (len(ex) / SR)
            y = paulstretch(ex, f, L.get('win', 1.6), seed=L.get('seed', k))
            y = R.lp(y, L.get('lp', 5000))
            if L.get('hp'): y = R.hp(y, L['hp'])
            if L.get('rev'): y = R.reverb(y, L.get('revsec', 6.5), L['rev'], seed=k, dark=L.get('dark', 3500))[:len(y)]
        elif kind == 'grain':
            y = grains(ex, ld, L.get('density', 2.5), L.get('glen', (0.2, 0.7)), tuple(L.get('semis_set', (-12, -5, 0, 7, 12))), L.get('rev_p', .3), 1.0, seed=k, lpf=L.get('lp', 6500))
            if L.get('rev'): y = R.reverb(y, L.get('revsec', 7.0), L['rev'], seed=k, dark=3800)[:len(y)]
        elif kind == 'orig':     # the original, slowed a little, washed in reverb (so it stays recognisable)
            y = ex[:int(ld * SR)]
            if L.get('hp'): y = R.hp(y, L['hp'])
            y = R.lp(y, L.get('lp', 5500))
            y = R.reverb(y, L.get('revsec', 6.0), L.get('rev', 0.45), seed=k, dark=3500)
            y = y[:int(ld * SR) + 10 * SR] if len(y) > ld * SR else y
        else: raise ValueError(kind)
        y = R.ride(y, L.get('level', -26), 0.8, 6.0, 3)
        cv.add(y, at, L.get('gain', 1.0), L.get('fi', 12), L.get('fo', 12))
        log('  layer %-8s %-18s %-5s %6.1f-%6.1f -> at %5.1f len %5.1f' % (kind, src, st, a, b, at, ld))
    cv.trim(dur)
    return cv.x
