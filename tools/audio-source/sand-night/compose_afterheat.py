#!/usr/bin/env python3
"""Original Glencraft piece: 'Afterheat'.

Eerie, desolate, slightly tense ambient bed for Sand Island at night and
the Choose-a-game screen. Original writing and synthesis only — not a
transcription, remix, or reconstruction of any third-party soundtrack
or of any player-supplied clip.

Pure numpy/scipy synthesis (no third-party samples, no soundfonts).
"""
from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.signal import butter, lfilter, sosfilt

SR = 48000
FADE = 6.0
BODY = 180.0
DUR = BODY + FADE  # generate extra overlap for a seamless loop
TARGET_LUFS = -18.0
TARGET_TP = -1.2
SEED = 20261130
WORK = Path("/tmp/afterheat")
OUT_DIR = Path("/tmp/afterheat/out")


def hz(midi: float) -> float:
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def env_adsr(n: int, sr: int, a: float, d: float, s: float, r: float, peak: float = 1.0) -> np.ndarray:
    ea, ed, er = int(a * sr), int(d * sr), int(r * sr)
    es = max(0, n - ea - ed - er)
    parts = []
    if ea:
        parts.append(np.linspace(0.0, peak, ea, endpoint=False))
    if ed:
        parts.append(np.linspace(peak, peak * s, ed, endpoint=False))
    if es:
        parts.append(np.full(es, peak * s, dtype=np.float64))
    if er:
        parts.append(np.linspace(peak * s, 0.0, er, endpoint=False))
    e = np.concatenate(parts) if parts else np.zeros(0)
    if len(e) < n:
        e = np.pad(e, (0, n - len(e)))
    return e[:n]


def one_pole_lp(x: np.ndarray, cutoff: float, sr: int = SR) -> np.ndarray:
    if np.ndim(cutoff) == 0:
        c = float(cutoff)
        a = np.exp(-2.0 * np.pi * c / sr)
        b = 1.0 - a
        y = np.empty_like(x, dtype=np.float64)
        acc = 0.0
        # lfilter is faster for constant cutoff
        return lfilter([b], [1.0, -a], x)
    # time-varying cutoff (vector): still need a loop, but process in blocks
    y = np.empty_like(x, dtype=np.float64)
    acc = 0.0
    # downsample cutoff modulation to reduce cost? just loop, 9e6 is ok-ish
    c = np.clip(cutoff, 20.0, sr * 0.45)
    a = np.exp(-2.0 * np.pi * c / sr)
    b = 1.0 - a
    for i in range(len(x)):
        acc = b[i] * x[i] + a[i] * acc
        y[i] = acc
    return y


def one_pole_hp(x: np.ndarray, cutoff: float, sr: int = SR) -> np.ndarray:
    return x - one_pole_lp(x, cutoff, sr)


def soft_sat(x: np.ndarray, drive: float = 1.0) -> np.ndarray:
    return np.tanh(x * drive)


def stereo_pan(mono: np.ndarray, pan: float) -> np.ndarray:
    # pan -1 left, +1 right, equal-power
    a = (pan + 1.0) * 0.5 * math.pi * 0.5
    l = math.cos(a)
    r = math.sin(a)
    return np.stack([mono * l, mono * r], axis=1)


def place(out: np.ndarray, sig: np.ndarray, t0: float, sr: int = SR) -> None:
    i0 = int(round(t0 * sr))
    if i0 >= len(out):
        return
    if sig.ndim == 1:
        sig = np.stack([sig, sig], axis=1)
    i1 = min(len(out), i0 + len(sig))
    sl = i1 - i0
    out[i0:i1] += sig[:sl]


def osc_saw(freq: np.ndarray | float, t: np.ndarray) -> np.ndarray:
    ph = np.mod(np.cumsum(np.broadcast_to(freq, t.shape)) / SR, 1.0)
    return 2.0 * ph - 1.0


def osc_sine(freq: np.ndarray | float, t: np.ndarray, phase0: float = 0.0) -> np.ndarray:
    if np.ndim(freq) == 0:
        return np.sin(2.0 * np.pi * float(freq) * t + phase0)
    ph = np.cumsum(2.0 * np.pi * freq / SR) + phase0
    return np.sin(ph)


def osc_tri(freq: np.ndarray | float, t: np.ndarray) -> np.ndarray:
    ph = np.mod(np.cumsum(np.broadcast_to(np.asarray(freq, dtype=np.float64), t.shape)) / SR, 1.0)
    return 2.0 * np.abs(2.0 * ph - 1.0) - 1.0


def noise(n: int, rng: np.random.Generator) -> np.ndarray:
    return rng.standard_normal(n).astype(np.float64)


# ----- musical layers (original pitches) -----
# Center: C# minor / phrygian color (C# D E F# G# A B, with D-natural tension).
# Motif (original): G#3 - A3 - E3 - F#3, a tight uneasy neighbour figure, not a hook clone.
# No percussion, no dance pulse. Slow low swell every ~3.1 s is a drone breath, not a beat.

CS1, CS2, CS3 = hz(25), hz(37), hz(49)
E2, E3 = hz(40), hz(52)
FS1, FS2, FS3 = hz(30), hz(42), hz(54)
GS2, GS3, GS4, GS5 = hz(44), hz(56), hz(68), hz(80)
A2, A3, A4, A5 = hz(45), hz(57), hz(69), hz(81)
B1, B2, B3, B4, B5 = hz(35), hz(47), hz(59), hz(71), hz(83)
D3, D4, D5, D6 = hz(50), hz(62), hz(74), hz(86)
E4, E5, FS4, FS5 = hz(64), hz(76), hz(66), hz(78)
CS4, CS5, CS6 = hz(61), hz(73), hz(85)
G3, G4 = hz(55), hz(67)  # tension (natural G against C#)


def layer_sub(t: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    n = len(t)
    # slow beating between C#1 and a 3-cent detune
    det = CS1 * (2.0 ** (3.0 / 1200.0))
    s = 0.55 * osc_sine(CS1, t) + 0.45 * osc_sine(det, t, 0.3)
    s += 0.22 * osc_sine(CS1 * 0.5, t, 1.1)  # almost-sub
    # slow amplitude tide (~19 s and ~7.4 s, not a groove)
    tide = 0.72 + 0.28 * np.sin(2.0 * np.pi * t / 19.0 + 0.4)
    tide *= 0.85 + 0.15 * np.sin(2.0 * np.pi * t / 7.4)
    s *= tide
    # occasional deeper dip (desolate)
    s *= 0.9 + 0.1 * np.sin(2.0 * np.pi * t / 41.0 + 1.7)
    s = one_pole_lp(s, 90.0)
    return stereo_pan(s * 0.38, 0.0)


def layer_pad(t: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    n = len(t)
    out = np.zeros((n, 2), dtype=np.float64)
    # four slowly drifting voice clusters
    voices = [
        (CS2, -0.35, 0.11, 0.0),
        (E2, 0.25, 0.09, 0.7),
        (GS2, -0.15, 0.08, 1.4),
        (B2, 0.40, 0.07, 2.1),
        (CS3, -0.55, 0.05, 0.5),
        (FS2, 0.10, 0.06, 3.0),
    ]
    # tension tone later in the form
    for midi_hz, pan, amp, ph in voices:
        det_l = midi_hz * (2.0 ** ((-7.0 + rng.normal(0, 0.4)) / 1200.0))
        det_r = midi_hz * (2.0 ** ((7.0 + rng.normal(0, 0.4)) / 1200.0))
        # morph sine->slightly-warm triangle
        sl = 0.72 * osc_sine(det_l, t, ph) + 0.28 * osc_tri(det_l, t)
        sr_ = 0.72 * osc_sine(det_r, t, ph + 0.6) + 0.28 * osc_tri(det_r, t)
        # slow filter breath, different per voice
        cut = 420.0 + 280.0 * (0.5 + 0.5 * np.sin(2.0 * np.pi * t / (11.0 + ph * 3) + ph))
        # apply as average-y lowpass (constant-ish via lfilter on chunks)
        sl = _lfo_lp(sl, cut, 2048)
        sr_ = _lfo_lp(sr_, cut * 1.04, 2048)
        env = 0.75 + 0.25 * np.sin(2.0 * np.pi * t / (23.0 + ph * 2) + ph)
        # enter over first 12s, recede in last 18s toward the same state
        gate = np.clip(t / 12.0, 0, 1) * np.clip((DUR - t) / 18.0, 0, 1)
        gate = gate * gate * (3 - 2 * gate)
        sl *= env * gate
        sr_ *= env * gate
        st = np.stack([sl, sr_], axis=1)
        out += stereo_scale(st, amp, pan)
    # a late, quieter dissonant pad (G natural against C# cluster) mid-piece only
    g = 0.045 * osc_sine(G3, t, 0.9)
    mid = np.sin(np.pi * np.clip((t - 48.0) / (DUR - 96.0), 0, 1)) ** 2
    g *= mid
    g = one_pole_lp(g, 900.0)
    out += stereo_pan(g, 0.2)
    return out


def stereo_scale(st: np.ndarray, amp: float, pan: float) -> np.ndarray:
    a = (pan + 1.0) * 0.5 * math.pi * 0.5
    l, r = math.cos(a), math.sin(a)
    # keep energy: st already stereo from detune; just bias
    w = st.copy()
    w[:, 0] *= amp * (0.7 + 0.3 * l * 2)
    w[:, 1] *= amp * (0.7 + 0.3 * r * 2)
    return w


def _lfo_lp(x: np.ndarray, cut: np.ndarray, block: int) -> np.ndarray:
    """Approximate time-varying LP by filtering short blocks at the block-mean cutoff."""
    y = np.empty_like(x)
    n = len(x)
    for i in range(0, n, block):
        j = min(n, i + block)
        c = float(np.mean(cut[i:j]))
        # overlap a little at block edges via lfilter restart is ok at 2048 (~42ms)
        y[i:j] = one_pole_lp(x[i:j], c)
    return y


def layer_pulse(t: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    # Low swelling drone 'breath' every 3.1s — soft, no transient click, not a kick.
    n = len(t)
    period = 3.1
    s = np.zeros(n, dtype=np.float64)
    # windowed sine bursts, 1.8s long, start at 8s, thin out at the end
    t0 = 8.0
    while t0 < DUR - 10.0:
        i0 = int(t0 * SR)
        length = 1.8 + 0.25 * math.sin(t0 * 0.17)
        nlen = int(length * SR)
        tt = np.arange(nlen) / SR
        # raised-cosine swell, peak at 40%
        peak_at = 0.4 * length
        env = np.where(
            tt < peak_at,
            0.5 - 0.5 * np.cos(np.pi * tt / peak_at),
            0.5 + 0.5 * np.cos(np.pi * (tt - peak_at) / (length - peak_at)),
        )
        env = np.clip(env, 0, 1)
        # tone: C#1 + a hint of F#1 fifth, very dark
        tone = 0.8 * np.sin(2.0 * np.pi * CS1 * tt) + 0.2 * np.sin(2.0 * np.pi * FS1 * tt + 0.4)
        tone = one_pole_lp(tone, 70.0)
        # amplitude slightly lower in the opening and close (loop-friendly)
        amp = 0.16 * (0.7 + 0.3 * math.sin(t0 / 17.0))
        if t0 < 16 or t0 > DUR - 22:
            amp *= 0.55
        chunk = tone * env * amp
        i1 = min(n, i0 + nlen)
        s[i0:i1] += chunk[: i1 - i0]
        t0 += period + 0.15 * math.sin(t0 * 0.31)
    return stereo_pan(s, 0.0)


def layer_wind(t: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    n = len(t)
    x = noise(n, rng)
    # band-pass-ish air: hp then lp
    x = one_pole_hp(x, 250.0)
    # slow wandering brightness
    cut = 1400.0 + 900.0 * np.sin(2.0 * np.pi * t / 29.0)
    cut = cut + 400.0 * np.sin(2.0 * np.pi * t / 13.3 + 1.2)
    x = _lfo_lp(x, cut, 4096)
    x = one_pole_lp(x, 2800.0)
    amp = 0.045 * (0.7 + 0.3 * np.sin(2.0 * np.pi * t / 17.0))
    gate = np.clip(t / 8.0, 0, 1) * np.clip((DUR - t) / 12.0, 0, 1)
    x *= amp * gate
    # slightly decorrelated stereo
    y = noise(n, rng)
    y = one_pole_hp(y, 250.0)
    y = _lfo_lp(y, cut * 1.05, 4096)
    y = one_pole_lp(y, 2800.0)
    y *= amp * gate * 0.85
    # mid/side mix
    mid = 0.65 * x + 0.35 * y
    side = 0.55 * (x - y)
    l = mid + side
    r = mid - side
    return np.stack([l, r], axis=1)


def make_bell(freq: float, dur: float, rng: np.random.Generator, bright: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    # inharmonic partials, original ratios (not a sampled church bell)
    ratios = [1.0, 2.003, 2.76, 4.07, 5.41]
    amps = [1.0, 0.22 * bright, 0.11 * bright, 0.07 * bright, 0.035 * bright]
    decays = [dur * 0.95, dur * 0.45, dur * 0.33, dur * 0.22, dur * 0.16]
    s = np.zeros(n, dtype=np.float64)
    for r, a, d in zip(ratios, amps, decays):
        det = 1.0 + rng.normal(0, 0.0012)
        s += a * np.sin(2.0 * np.pi * freq * r * det * t) * np.exp(-t / max(0.12, d / 3.0))
    # tiny strike noise
    tick = noise(n, rng) * np.exp(-t / 0.012) * 0.04 * bright
    tick = one_pole_lp(tick, 6000.0)
    s += tick
    s *= env_adsr(n, SR, 0.004, 0.08, 0.55, max(0.4, dur - 0.2), 1.0)
    s = one_pole_hp(s, 180.0)
    return s


def layer_chimes(t: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    n = len(t)
    out = np.zeros((n, 2), dtype=np.float64)
    # sparse high chimes; original pitch set
    pitches = [GS5, CS6, E5, B5, FS5, D6, A5, CS5]
    # times: irregular, avoid a grid, start after 14s, leave the last 10s quieter
    times = []
    t0 = 14.0 + float(rng.uniform(0, 2.5))
    while t0 < DUR - 9.0:
        times.append(t0)
        t0 += float(rng.uniform(4.8, 11.5))
    for i, tt in enumerate(times):
        f = pitches[i % len(pitches)]
        # slight register hop sometimes
        if rng.random() < 0.18:
            f *= 0.5
        dur = float(rng.uniform(3.5, 6.8))
        bell = make_bell(f, dur, rng, bright=float(rng.uniform(0.7, 1.15)))
        pan = float(rng.uniform(-0.7, 0.7))
        amp = float(rng.uniform(0.045, 0.085))
        if tt < 22 or tt > DUR - 20:
            amp *= 0.55
        place(out, stereo_pan(bell * amp, pan), tt)
    return out


def make_motif_phrase(rng: np.random.Generator) -> np.ndarray:
    # Original 4-note neighbour figure: G#3 - A3 - E3 - F#3, thin square-ish sine, long gaps.
    notes = [GS3, A3, E3, FS3]
    durs = [0.55, 0.7, 0.85, 1.25]
    gaps = [0.12, 0.18, 0.28]
    total = sum(durs) + sum(gaps) + 1.6
    n = int(total * SR)
    s = np.zeros(n, dtype=np.float64)
    tcur = 0.15
    for i, (f, d) in enumerate(zip(notes, durs)):
        nn = int(d * SR)
        tt = np.arange(nn) / SR
        # slightly hollow: sine + weak 3rd partial, tiny pitch sag
        sag = f * (1.0 - 0.008 * (tt / max(d, 0.01)))
        tone = 0.86 * osc_sine(sag, tt) + 0.10 * osc_sine(sag * 3.01, tt, 0.5)
        tone += 0.04 * osc_sine(sag * 2.0, tt, 0.2)
        e = env_adsr(nn, SR, 0.03, 0.12, 0.7, max(0.2, d * 0.45), 1.0)
        tone *= e
        tone = one_pole_lp(tone, 2200.0)
        i0 = int(tcur * SR)
        i1 = min(n, i0 + nn)
        s[i0:i1] += tone[: i1 - i0]
        if i < len(gaps):
            tcur += d + gaps[i]
        else:
            tcur += d
    return s


def layer_motif(t: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    n = len(t)
    out = np.zeros((n, 2), dtype=np.float64)
    # appear a few times, not a looped earworm; first after ~32s
    entries = [32.5, 58.0, 91.5, 124.0, 152.0]
    for i, tt in enumerate(entries):
        if tt > DUR - 16:
            continue
        phrase = make_motif_phrase(rng)
        amp = 0.09 if i % 2 == 0 else 0.075
        # mid-piece a little more present
        if 50 < tt < 140:
            amp *= 1.12
        pan = -0.18 if i % 2 == 0 else 0.22
        place(out, stereo_pan(phrase * amp, pan), tt)
    return out


def layer_swell(t: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    # two or three reversed-like dissonant swells (build then drop), original
    n = len(t)
    out = np.zeros((n, 2), dtype=np.float64)
    for tt, f1, f2, pan, amp in (
        (42.0, CS3, G3, -0.3, 0.06),
        (78.5, E3, A3, 0.35, 0.07),
        (118.0, GS3, D4, -0.1, 0.055),
    ):
        dur = 9.5
        nn = int(dur * SR)
        u = np.arange(nn) / SR
        env = (u / dur) ** 2 * np.sin(np.pi * u / dur)
        s = 0.6 * osc_sine(f1, u) + 0.4 * osc_sine(f2, u, 0.8)
        s += 0.15 * osc_sine(f1 * 1.498, u, 0.2)  # slight wolf fifth
        s *= env * amp
        s = one_pole_lp(s, 1600.0)
        place(out, stereo_pan(s, pan), tt)
    return out


# ----- reverb (Moorer-ish comb + allpass, stereo) -----
def comb_filter(x: np.ndarray, delay: int, g: float) -> np.ndarray:
    # y[n] = x[n] + g * y[n-d]
    b = np.array([1.0], dtype=np.float64)
    a = np.zeros(delay + 1, dtype=np.float64)
    a[0] = 1.0
    a[delay] = -g
    return lfilter(b, a, x)


def allpass_filter(x: np.ndarray, delay: int, g: float) -> np.ndarray:
    # y[n] = -g x[n] + x[n-d] + g y[n-d]
    b = np.zeros(delay + 1, dtype=np.float64)
    b[0] = -g
    b[delay] = 1.0
    a = np.zeros(delay + 1, dtype=np.float64)
    a[0] = 1.0
    a[delay] = -g
    return lfilter(b, a, x)


def reverb(st: np.ndarray, wet: float = 0.38) -> np.ndarray:
    out = np.zeros_like(st)
    # slightly different comb sets per channel
    comb_l = [(1557, 0.82), (1617, 0.80), (1491, 0.78), (1422, 0.76), (1277, 0.74), (1356, 0.73)]
    comb_r = [(1591, 0.82), (1653, 0.80), (1469, 0.78), (1448, 0.76), (1301, 0.74), (1379, 0.73)]
    ap = [(225, 0.7), (341, 0.6), (481, 0.5)]
    for ch, combs in ((0, comb_l), (1, comb_r)):
        x = st[:, ch]
        acc = np.zeros_like(x)
        for d, g in combs:
            acc += comb_filter(x, d, g)
        acc /= len(combs)
        for d, g in ap:
            acc = allpass_filter(acc, d, g)
        # darken the tail
        acc = one_pole_lp(acc, 3200.0)
        out[:, ch] = st[:, ch] * (1.0 - wet) + acc * wet
    return out


def loop_crossfade(st: np.ndarray, fade_s: float, body_s: float) -> np.ndarray:
    fade_n = int(fade_s * SR)
    body_n = int(body_s * SR)
    assert len(st) >= body_n + fade_n
    out = st[:body_n].copy()
    # equal-power crossfade: start of body with the overlap tail
    t = np.linspace(0.0, 1.0, fade_n, endpoint=False)
    # raised cosine / equal power
    w_in = np.sin(t * math.pi * 0.5)
    w_out = np.cos(t * math.pi * 0.5)
    tail = st[body_n : body_n + fade_n]
    if len(tail) < fade_n:
        tail = np.pad(tail, ((0, fade_n - len(tail)), (0, 0)))
    out[:fade_n] = out[:fade_n] * w_in[:, None] + tail[:fade_n] * w_out[:, None]
    return out


def measure_peak(st: np.ndarray) -> float:
    return float(np.max(np.abs(st)))


def write_flac(path: Path, st: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    # wav intermediate is ok if we delete it; prefer pipe to flac via ffmpeg
    wav = path.with_suffix(".tmp.wav")
    import soundfile as sf

    sf.write(str(wav), st, SR, subtype="FLOAT")
    subprocess.check_call(
        ["ffmpeg", "-y", "-v", "error", "-i", str(wav), "-c:a", "flac", str(path)],
    )
    wav.unlink(missing_ok=True)


def loudnorm(src: Path, dst: Path, i: float, tp: float) -> dict:
    # two-pass ffmpeg loudnorm
    def run_measure(p: Path) -> str:
        r = subprocess.run(
            [
                "ffmpeg",
                "-y",
                "-i",
                str(p),
                "-af",
                f"loudnorm=I={i}:TP={tp}:LRA=11:print_format=json",
                "-f",
                "null",
                "-",
            ],
            capture_output=True,
            text=True,
        )
        return r.stderr or r.stdout

    meas = run_measure(src)
    # parse JSON block
    js = meas[meas.rfind("{") : meas.rfind("}") + 1]
    meta = json.loads(js) if js.strip().startswith("{") else {}
    il = meta.get("input_i", str(i))
    lra = meta.get("input_lra", "8")
    it = meta.get("input_tp", str(tp))
    th = meta.get("input_thresh", "-30")
    offset = meta.get("target_offset", "0")
    af = (
        f"loudnorm=I={i}:TP={tp}:LRA=11:measured_I={il}:measured_LRA={lra}:"
        f"measured_TP={it}:measured_thresh={th}:offset={offset}:linear=true:print_format=json"
    )
    r = subprocess.run(
        ["ffmpeg", "-y", "-v", "info", "-i", str(src), "-af", af, str(dst)],
        capture_output=True,
        text=True,
    )
    meas2 = r.stderr or ""
    js2 = meas2[meas2.rfind("{") : meas2.rfind("}") + 1] if "{" in meas2 else ""
    meta2 = json.loads(js2) if js2.strip().startswith("{") else {"raw": meas2[-800:]}
    return {"pass1": meta, "pass2": meta2}


def encode_ogg(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(src),
            "-c:a",
            "libopus",
            "-b:a",
            "80k",
            "-application",
            "audio",
            "-metadata",
            "title=Afterheat",
            "-metadata",
            "artist=Glencraft",
            "-metadata",
            "album=Sand Island Night",
            "-metadata",
            "comment=Original Glencraft composition. Not a remix or transcription of any third-party soundtrack.",
            str(dst),
        ]
    )


def ebur128(path: Path) -> dict:
    r = subprocess.run(
        ["ffmpeg", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True,
        text=True,
    )
    txt = r.stderr or ""
    out = {"raw_tail": txt[-1600:]}
    import re
    summ = txt
    if "Summary:" in txt:
        summ = txt[txt.rfind("Summary:"):]
    m = re.search(r"I:\s+([-\d.]+)\s+LUFS", summ)
    if m:
        out["lufs"] = float(m.group(1))
    m = re.search(r"True peak:\s*\n\s*Peak:\s+([-\d.]+)\s+dB", summ, re.I)
    if not m:
        m = re.search(r"Peak:\s+([-\d.]+)\s+dB", summ)
    if m:
        out["tp"] = float(m.group(1))
    m = re.search(r"LRA:\s+([-\d.]+)\s+LU", summ)
    if m:
        out["lra"] = float(m.group(1))
    return out


def loop_delta_db(st: np.ndarray, fade_s: float = 0.05) -> float:
    n = int(fade_s * SR)
    a = st[:n]
    b = st[-n:]
    # rms of difference vs rms of edges
    diff = np.sqrt(np.mean((a - b) ** 2) + 1e-16)
    rms = np.sqrt(np.mean(a ** 2) + np.mean(b ** 2) + 1e-16) / math.sqrt(2)
    return 20.0 * math.log10(diff / (rms + 1e-16) + 1e-16)


def render() -> np.ndarray:
    rng = np.random.default_rng(SEED)
    n = int(DUR * SR)
    t = np.arange(n) / SR
    mix = np.zeros((n, 2), dtype=np.float64)
    print("layers: sub, pad, pulse, wind, chimes, motif, swell", flush=True)
    mix += layer_sub(t, rng)
    print("  sub", flush=True)
    mix += layer_pad(t, rng)
    print("  pad", flush=True)
    mix += layer_pulse(t, rng)
    print("  pulse", flush=True)
    mix += layer_wind(t, rng)
    print("  wind", flush=True)
    mix += layer_chimes(t, rng)
    print("  chimes", flush=True)
    mix += layer_motif(t, rng)
    print("  motif", flush=True)
    mix += layer_swell(t, rng)
    print("  swell; reverb...", flush=True)
    mix = reverb(mix, wet=0.42)
    # gentle highpass rumble + soft shelf down of harsh highs
    for ch in range(2):
        mix[:, ch] = one_pole_hp(mix[:, ch], 28.0)
        mix[:, ch] = one_pole_lp(mix[:, ch], 9800.0)
    mix = loop_crossfade(mix, FADE, BODY)
    # pre-gain so loudnorm has room
    peak = measure_peak(mix)
    if peak > 0.4:
        mix *= 0.4 / peak
    return mix.astype(np.float32)


def main() -> int:
    WORK.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print("rendering Afterheat...", flush=True)
    st = render()
    print("rendered", st.shape, "peak", measure_peak(st), flush=True)
    pre = WORK / "afterheat_pre.flac"
    mastered = WORK / "afterheat_master.flac"
    ogg = OUT_DIR / "afterheat.ogg"
    write_flac(pre, st)
    print("loudnorm...", flush=True)
    ln = loudnorm(pre, mastered, TARGET_LUFS, TARGET_TP)
    print("pass1", ln.get("pass1"), flush=True)
    print("pass2 keys", list((ln.get("pass2") or {}).keys())[:8], flush=True)
    encode_ogg(mastered, ogg)
    meas = ebur128(ogg)
    # also measure loop of decoded master
    import soundfile as sf

    audio, sr = sf.read(str(mastered), always_2d=True)
    qa = {
        "title": "Afterheat",
        "source": "original",
        "duration": round(len(audio) / sr, 3),
        "ogg_bytes": ogg.stat().st_size,
        "sample_peak": float(np.max(np.abs(audio))),
        "clipped": int(np.any(np.abs(audio) >= 0.999)),
        "loop_delta_db": loop_delta_db(audio, 0.05),
        "lufs": meas.get("lufs"),
        "tp": meas.get("tp"),
        "lra": meas.get("lra"),
        "target_lufs": TARGET_LUFS,
        "target_tp": TARGET_TP,
        "sr": sr,
        "seed": SEED,
    }
    qa_path = OUT_DIR / "afterheat.qa.json"
    qa_path.write_text(json.dumps(qa, indent=2))
    print(json.dumps(qa, indent=2), flush=True)
    if qa["lufs"] is not None and not (-20.5 <= qa["lufs"] <= -15.5):
        print("WARN LUFS out of window", qa["lufs"], flush=True)
    if qa["tp"] is not None and qa["tp"] > -1.0:
        print("WARN true peak too high", qa["tp"], flush=True)
        return 2
    if qa["duration"] < 120:
        print("WARN too short", flush=True)
        return 3
    print("OK", ogg, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
