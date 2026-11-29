#!/usr/bin/env python3
"""Glencraft Main Soundtrack engine (1.2.161).

Long-form composer + renderer.  A *song spec* (songs.py) lists sections; the
composer turns each section into note events (chord progressions from modal
degrees, motif development of the Glen leitmotif and per-song motifs, counter
lines, arpeggios, bass, percussion, risers); the renderer plays them through
recorded instruments (VSCO-2 CE orchestral samples, CC0, and FluidR3 GM, MIT --
see LICENSES.md) layered with the album synths, section by section in parallel,
overlap-adds the sections (the reverb is linear so this is exact) and masters.

No third-party music: all notes are original; only instrument samples are used.
"""
from __future__ import annotations
import math, os, sys, json, hashlib
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
AUD = HERE.parent
sys.path.insert(0, str(AUD))
import engine1260 as E          # noqa: E402
import album_lib as A           # noqa: E402  (installs the sampled instruments when libraries exist)
import album_cinema as C        # noqa: E402
import sample_player as SP      # noqa: E402

SR = E.SR
MODES = {
    'ionian': [0, 2, 4, 5, 7, 9, 11], 'dorian': [0, 2, 3, 5, 7, 9, 10], 'phrygian': [0, 1, 3, 5, 7, 8, 10],
    'lydian': [0, 2, 4, 6, 7, 9, 11], 'mixolydian': [0, 2, 4, 5, 7, 9, 10], 'aeolian': [0, 2, 3, 5, 7, 8, 10],
}
# ---------------------------------------------------------------- theory --
def deg_midi(root, mode, d):
    steps = MODES[mode]
    o, i = divmod(int(d) - 1, 7)
    return root + steps[i] + 12 * o

def mtof(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)

def parse_prog(s):
    """'1 5 7:2 4' -> [(token, bars)] ; token like '1', '4a'(add9), '5s'(sus4), '2w'(sus2), '6p'(7th), '1x'(open 5th)."""
    out = []
    for tok in s.split():
        bars = 1.0
        if ':' in tok:
            tok, b = tok.split(':'); bars = float(b)
        out.append((tok, bars))
    return out

def chord_degs(tok):
    d = int(tok[0]); q = tok[1:] if len(tok) > 1 else ''
    if q == 's':  return [d, d + 3, d + 4]
    if q == 'w':  return [d, d + 1, d + 4]
    if q == 'x':  return [d, d + 4, d + 7]
    if q == 'a':  return [d, d + 2, d + 4, d + 8]
    if q == 'p':  return [d, d + 2, d + 4, d + 6]
    return [d, d + 2, d + 4]

def bar_chords(prog, bars):
    """-> list per bar of chord tokens (a bar may hold a list of (tok, beats))."""
    items = parse_prog(prog)
    seq = []
    for tok, b in items:
        nb = max(1, int(round(b))) if b >= 1 else 1
        if b < 1:
            seq.append(('half', tok, b))
        else:
            seq += [('bar', tok)] * nb
    out = []; i = 0
    while len(out) < bars:
        out.append(seq[i % len(seq)]); i += 1
    return out

# ----------------------------------------------------------- melody tools --
RHYTHMS4 = [[1, 1, 2], [1.5, .5, 1, 1], [2, 1, 1], [1, .5, .5, 2], [.75, .25, 1, 2], [1, 1, 1, 1], [2, 2], [1, 2, 1], [.5, .5, 1, 2]]
RHYTHMS8 = [[2, 1, 1, 1, 1, 2], [1.5, .5, 1, 1, 2, 2], [1, 1, 2, 1, 1, 2], [2, 2, 1, 1, 2], [1, 1, 1, 1, 2, 1, 1]]

def gen_motif(rng, beats=4, start=None, bright=0.0):
    rh = list(RHYTHMS8[rng.integers(len(RHYTHMS8))] if beats >= 8 else RHYTHMS4[rng.integers(len(RHYTHMS4))])
    s = sum(rh)
    if s != beats:  # pad / trim
        rh[-1] += beats - s
        if rh[-1] <= 0: rh = [beats]
    d = start if start else int(rng.choice([5, 5, 3, 1, 6]))
    degs = [d]
    leap_at = int(rng.integers(1, max(2, len(rh))))
    for i in range(1, len(rh)):
        if i == leap_at:
            st = int(rng.choice([-4, -3, 3, 4, 5]))
        else:
            st = int(rng.choice([-2, -1, -1, 1, 1, 2], p=[.12, .28, .1, .28, .1, .12]))
        degs.append(degs[-1] + st)
    degs[-1] = int(np.clip(degs[-1], 1, 10))
    degs = [int(np.clip(x, 1, 11)) for x in degs]
    return {'d': degs, 'r': rh}

LIB = {
    'lilt':   {'d': [3, 5, 6, 5, 3, 2, 1], 'r': [1, .5, .5, 1, .5, .5, 4]},
    'arch':   {'d': [1, 3, 5, 6, 5, 3], 'r': [1, 1, 1, 2, 1, 2]},
    'call':   {'d': [5, 5, 6, 8], 'r': [1.5, .5, 1, 3]},
    'sigh':   {'d': [8, 6, 5, 3, 5], 'r': [2, 1, 1, 1, 3]},
    'reel':   {'d': [5, 3, 5, 6, 8, 6, 5, 3], 'r': [.5, .5, .5, .5, 1, .5, .5, 2]},
    'dawn':   {'d': [1, 5, 6, 5], 'r': [2, 2, 2, 2]},
    'climb':  {'d': [1, 2, 3, 5, 3, 2, 1], 'r': [1, 1, 1, 2, 1, 1, 1]},
    'cry':    {'d': [6, 8, 9, 8, 6, 5], 'r': [1, 2, 1, 1, 1, 2]},
    'pivot':  {'d': [3, 2, 1, 2, 3, 5], 'r': [1, 1, 2, 1, 1, 2]},
    'fall':   {'d': [9, 8, 6, 5, 3, 1], 'r': [1, 1, 1, 1, 1, 3]},
    'hop':    {'d': [1, 1, 5, 5, 6, 6, 5], 'r': [.5, .5, .5, .5, .5, .5, 2]},
    'bow':    {'d': [5, 8, 6, 5, 3, 5], 'r': [1, 1, 1, 1, 1, 3]},
    'tide':   {'d': [1, 3, 2, 5, 3, 6, 5], 'r': [2, 1, 1, 2, 1, 1, 2]},
    'ember':  {'d': [6, 5, 3, 5, 6, 8], 'r': [2, 1, 1, 2, 1, 3]},
    'stone':  {'d': [1, 1, 5, 4, 3, 1], 'r': [2, 1, 1, 2, 1, 1]},
    'cairn':  {'d': [1, 5, 8, 6, 5, 8, 9], 'r': [1, 1, 1, 1, 1, 1, 2]},
}
THEME = {'glen', 'ans', 'head', 'tail'}
INST_CENTER = {'whistle': 76, 'lowwhistle': 69, 'fiddle': 72, 'flute': 76, 'oboe': 70, 'clarinet': 68, 'bassoon': 56, 'cello': 58, 'horn': 62, 'violin': 74, 'voice': 66}
GLEN = {'d': [5, 6, 8, 9, 8, 6, 5, 4, 5], 'r': [1, 1, 1, 1.5, .5, 1, 1, 1, 2]}
GLEN_ANS = {'d': [5, 6, 11, 9, 8, 6, 5, 4, 1], 'r': [1, 1, 1, 1, 1, 1, 1, 1, 2]}
GLEN_HEAD = {'d': [5, 6, 8, 9], 'r': [1, 1, 1, 3]}          # the recognisable first gesture
GLEN_TAIL = {'d': [8, 6, 5, 4, 5], 'r': [1, 1, 1, 1, 4]}

def mot_len(m): return float(sum(m['r']))

def op_apply(m, op, rng=None):
    d, r = list(m['d']), list(m['r'])
    if op == 'same': pass
    elif op in ('up1', 'up2', 'up3', 'down1', 'down2', 'down3'):
        k = int(op[-1]) * (1 if op.startswith('up') else -1); d = [x + k for x in d]
    elif op == 'inv':
        c = d[0]; d = [c - (x - c) for x in d]
    elif op == 'aug': r = [x * 2 for x in r]
    elif op == 'dim': r = [max(.25, x * .5) for x in r]
    elif op == 'frag':
        k = max(2, len(d) // 2 + (1 if len(d) % 2 else 0)); d, r = d[:k], r[:k]
    elif op == 'tailfrag':
        k = max(2, len(d) // 2); d, r = d[-k:], r[-k:]
    elif op == 'retro': d = d[::-1]; r = r[::-1]
    elif op == 'oct': d = [x + 7 for x in d]
    elif op == 'octdn': d = [x - 7 for x in d]
    elif op == 'orn': pass  # handled at note-level
    return {'d': d, 'r': r, 'n': m.get('n', '')}

def place(m, t0, limit, orn=False, rng=None):
    """-> [(beat, dur, deg)] truncated at `limit` (absolute beat)."""
    out = []; t = t0; tg = m.get('n', '')
    for dg, du in zip(m['d'], m['r']):
        if t >= limit - 1e-6: break
        du = min(du, limit - t)
        if orn and du >= 1.0 and rng is not None and rng.random() < 0.55:
            out.append((t, 0.12, dg + 1, tg)); out.append((t + 0.12, du - 0.12, dg, tg))   # a cut / grace
        else:
            out.append((t, du, dg, tg))
        t += du
    return out

def cadence_for(root_deg, last):
    """stepwise approach landing on `root_deg` (long)"""
    return {'d': [root_deg + 3, root_deg + 2, root_deg + 1, root_deg], 'r': [1, 1, 1, 4], 'n': 'cad'}

def snap(notes, chords_per_bar, mode_len=7, beats_per_bar=4):
    """move strong-beat long notes onto chord tones (or the 9th/6th colour)."""
    res = []
    for (t, du, dg, tg) in notes:
        bar = int(t // beats_per_bar)
        bar = min(bar, len(chords_per_bar) - 1)
        tones = chords_per_bar[bar]
        strong = abs(t - round(t)) < 1e-6 and (int(round(t)) % beats_per_bar in (0, 2)) and du >= 1.0
        if tg not in THEME and strong and ((dg - 1) % 7) not in {(x - 1) % 7 for x in tones}:
            best = min((dg + k for k in (-1, 1, -2, 2)), key=lambda c: (0 if ((c - 1) % 7) in {(x - 1) % 7 for x in tones} else 9, abs(c - dg)))
            dg = best
        res.append((t, du, dg, tg))
    return res

def harmonize(notes, interval):
    return [(t, du, dg + interval, tg) for (t, du, dg, tg) in notes]

# ---------------------------------------------------------------- composer --
def compose(spec):
    """Return list of section dicts with events in beats relative to section start."""
    bpb = spec.get('bpb', 4)
    rngm = np.random.default_rng(spec['seed'])
    motifs = {'glen': GLEN, 'ans': GLEN_ANS, 'head': GLEN_HEAD, 'tail': GLEN_TAIL}
    motifs.update({k: dict(v) for k, v in LIB.items()})
    for nm, (beats, start) in spec.get('gen', {}).items():
        motifs[nm] = gen_motif(rngm, beats, start)
    motifs.update(spec.get('motifs', {}))
    for k, v in spec.get('mot', {}).items(): motifs[k] = dict(LIB[v])
    for k in list(motifs): motifs[k] = dict(motifs[k], n=k)
    out = []; t_beats = 0.0
    last_ops = []
    for si, sec in enumerate(spec['sections']):
        rng = np.random.default_rng(spec['seed'] * 1000 + si)
        bars = sec['bars']; beats = bars * bpb
        root = spec['root'] + sec.get('shift', 0)
        mode = sec.get('mode', spec['mode'])
        pbc = bar_chords(sec['prog'], bars)
        # per-bar chord degree lists (+ beats if split)
        chords = []   # list of (beat_start, beats_len, tok)
        b = 0
        i = 0
        items = parse_prog(sec['prog'])
        while b < beats - 1e-6:
            tok, nb = items[i % len(items)]; i += 1
            L = nb * bpb
            L = min(L, beats - b)
            chords.append((b, L, tok)); b += L
        per_bar = []
        for bi in range(bars):
            t = bi * bpb
            for (cb, cl, tok) in chords:
                if cb <= t + 1e-6 < cb + cl:
                    per_bar.append(chord_degs(tok)); break
        lay = sec.get('layers', {})
        ev = []   # (part, beat, dur, midi, vel, kw)
        def M(d): return deg_midi(root, mode, d)
        # --- harmony parts ------------------------------------------------
        for (cb, cl, tok) in chords:
            cd = chord_degs(tok)
            if lay.get('pad', 0) > 0:
                base = [cd[0] - 7 * (1 if cd[0] > 4 else 0) + 0]
                voic = [cd[0] - 14 + 7, cd[1] - 7, cd[2] - 7] + ([cd[3] - 7] if len(cd) > 3 else [])
                ev.append(('pad', cb, cl, [M(x) for x in voic], lay['pad'], {}))
            if lay.get('choir', 0) > 0:
                voic = [cd[0] - 7, cd[1] - 7, cd[2] - 7, cd[0]]
                ev.append(('choir', cb, cl, [M(x) for x in voic], lay['choir'], {}))
            if lay.get('bassp', 0) > 0:     # sustained low strings (cello/bass) on the root
                ev.append(('bassp', cb, cl, [M(cd[0] - 21), M(cd[0] - 14)], lay['bassp'], {}))
            if lay.get('horn', 0) > 0 and cl >= 4:
                ev.append(('horn', cb, cl, [M(cd[0] - 7)], lay['horn'], {}))
                ev.append(('horn', cb, cl, [M(cd[2] - 7)], lay['horn'] * 0.8, {}))
        # --- arpeggio -----------------------------------------------------
        arp = sec.get('arp')
        if arp and lay.get('arp', 0) > 0:
            pats = {
                'up': [0, 1, 2, 3, 2, 1, 0, 1], 'roll': [0, 2, 1, 2, 0, 2, 1, 3], 'wave': [0, 1, 2, 1, 3, 2, 1, 2],
                'broken': [0, 2, 3, 1, 2, 3, 1, 2], 'tern': [0, 1, 2, 1, 2, 1], 'tern2': [0, 2, 1, 3, 2, 1],
                'pedal': [0, 3, 1, 3, 2, 3, 1, 3], 'sparse': [0, None, 2, None, 1, None, 3, None],
                'down': [3, 2, 1, 0, 1, 2, 3, 2],
            }
            pat = pats[arp['pat']]; step = arp.get('step', 0.5); o = arp.get('oct', 0)
            for (cb, cl, tok) in chords:
                cd = chord_degs(tok)
                tones = [cd[0] + 7 * o, cd[1] + 7 * o, cd[2] + 7 * o, cd[0] + 7 * (o + 1), cd[1] + 7 * (o + 1), cd[2] + 7 * (o + 1)]
                tt = cb; k = 0
                while tt < cb + cl - 1e-6:
                    idx = pat[k % len(pat)]
                    if idx is not None:
                        accent = 1.0 if (k % len(pat)) == 0 else 0.78 + 0.1 * rng.random()
                        ev.append(('arp', tt, step * 2.4, M(tones[idx % len(tones)]), lay['arp'] * accent, {}))
                    tt += step; k += 1
        # --- bass ---------------------------------------------------------
        bs = sec.get('bass')
        if bs and lay.get('bass', 0) > 0:
            for (cb, cl, tok) in chords:
                cd = chord_degs(tok); r0 = cd[0] - 14; f0 = cd[2] - 14
                if bs == 'root':
                    ev.append(('bass', cb, min(cl, 4) * 0.98, M(r0), lay['bass'], {}))
                    if cl > 4: ev.append(('bass', cb + 4, (cl - 4) * 0.98, M(r0), lay['bass'] * .9, {}))
                elif bs == 'rf':
                    t = cb
                    while t < cb + cl - 1e-6:
                        ev.append(('bass', t, 2, M(r0), lay['bass'], {})); ev.append(('bass', t + 2, 2, M(f0), lay['bass'] * .8, {})); t += 4
                elif bs == 'pulse':
                    t = cb
                    while t < cb + cl - 1e-6:
                        ev.append(('bass', t, 0.9, M(r0), lay['bass'] * (1.0 if int(t) % 4 == 0 else .75), {})); t += 1
                elif bs == 'walk':
                    t = cb
                    while t < cb + cl - 1e-6:
                        for k, dd in enumerate([r0, r0 + 2, f0, r0 + 4]):
                            ev.append(('bass', t + k, 0.95, M(dd), lay['bass'] * (1 if k == 0 else .8), {}))
                        t += 4
                elif bs == 'pedal':
                    pass
            if bs == 'pedal':
                ev.append(('bass', 0, beats, M(1 - 14), lay['bass'], {}))
        # --- melody -------------------------------------------------------
        mel = sec.get('mel')
        mel_notes = []; ctr_notes = []
        if mel and (lay.get('lead', 0) > 0):
            form = mel.get('form', 'period'); src = mel.get('src', 'glen'); ob = mel.get('oct', 0) * 7
            ops_pool = mel.get('ops', ['same', 'up2', 'down2', 'inv', 'oct', 'frag'])
            plen = mel.get('phrase', 8) * bpb
            ph0 = 0.0
            pi_ = 0
            while ph0 < beats - 1e-6:
                lim = min(ph0 + plen, beats)
                span = lim - ph0
                slot = span / 4.0
                srcs = src if isinstance(src, list) else [src]
                m0 = motifs[srcs[pi_ % len(srcs)]]
                m_b = motifs[srcs[(pi_ + 1) % len(srcs)]] if len(srcs) > 1 else motifs.get(mel.get('contrast', 'ans'), m0)
                notes = []
                orn = mel.get('orn', False)
                if form in ('period', 'seq'):
                    cur = ph0; k = 0; prev = None
                    while cur + 8 <= ph0 + span - 1e-6 and k < 6:
                        mm = m0 if k % 2 == 0 else m_b
                        if form == 'seq': op = ['same', 'up1', 'up2', 'down1', 'up3'][k % 5]
                        elif k == 0 or (k == 1 and pi_ == 0): op = 'same'
                        else:
                            op = ops_pool[int(rng.integers(len(ops_pool)))]
                            while op == prev and len(ops_pool) > 1: op = ops_pool[int(rng.integers(len(ops_pool)))]
                        prev = op
                        mo = op_apply(mm, op)
                        notes += place(mo, cur, ph0 + span - 8, orn, rng)
                        cur = ph0 + math.ceil((cur - ph0 + mot_len(mo)) / bpb) * bpb; k += 1
                    notes += place(cadence_for(mel.get('home', 1), 0), ph0 + span - 8, ph0 + span, False, rng)
                elif form == 'air':     # slow augmented statement, answer, held close
                    notes += place(op_apply(m0, 'aug'), ph0, ph0 + span / 2, orn, rng)
                    notes += place(op_apply(m_b, 'aug'), ph0 + span / 2, ph0 + span - 4, orn, rng)
                    notes += place({'d': [mel.get('home', 1) + 2, mel.get('home', 1)], 'r': [2, 4], 'n': 'cad'}, ph0 + span - 6, ph0 + span, False, rng)
                elif form == 'sparse':
                    notes += place(op_apply(m0, ops_pool[int(rng.integers(len(ops_pool)))]), ph0, ph0 + span / 2, orn, rng)
                    notes += place(op_apply(m_b, 'frag'), ph0 + span / 2 + slot * .5, ph0 + span, orn, rng)
                elif form == 'head':     # only the 4-note Glen head, restated with new endings
                    for k in range(4):
                        op = ['same', 'up1', 'same', 'down2'][k]
                        notes += place(op_apply(motifs['head'], op), ph0 + k * slot, ph0 + (k + 1) * slot, orn, rng)
                elif form == 'run':      # driven: statement, then sequenced diminutions of the motifs, then cadence
                    notes += place(op_apply(m0, 'same'), ph0, ph0 + span - 8, orn, rng)
                    cur = ph0 + math.ceil(mot_len(m0) / bpb) * bpb
                    k = 0
                    seqops = ['same', 'up1', 'up2', 'same', 'down1', 'up3', 'inv', 'up1']
                    while cur + 3 <= ph0 + span - 8 - 1e-6 and k < 24:
                        mm = [m_b, m0][k % 2]
                        mo = op_apply(op_apply(mm, 'dim'), seqops[(k + pi_) % len(seqops)])
                        notes += place(mo, cur, ph0 + span - 8, orn, rng)
                        cur += max(2.0, math.ceil(mot_len(mo) / 2.0) * 2.0); k += 1
                    notes += place(cadence_for(mel.get('home', 1), 0), ph0 + span - 8, ph0 + span, False, rng)
                notes = [(t, du, dg + ob, tg) for (t, du, dg, tg) in notes if t < lim - 1e-6]
                notes = snap(notes, per_bar, 7, bpb)
                if notes:    # register fit: bring the phrase to the instrument's comfortable centre (whole octaves only)
                    center = INST_CENTER.get(mel.get('inst', 'whistle'), 72)
                    mean = float(np.mean([M(dg) for (_, _, dg, _) in notes]))
                    kshift = int(round((center - mean) / 12.0)) * 7
                    notes = [(t, du, dg + kshift, tg) for (t, du, dg, tg) in notes]
                # shift into the phrase-local chord table
                mel_notes += notes
                ph0 = lim; pi_ += 1
            for (t, du, dg, tg) in mel_notes:
                ev.append(('lead', t, du, M(dg), lay['lead'], {'inst': mel.get('inst', 'whistle'), 'orn': mel.get('orn', False)}))
                if mel.get('dbl') and lay.get('lead2', 0) > 0:
                    ev.append(('lead2', t, du, M(dg + mel['dbl'][1]), lay['lead2'], {'inst': mel['dbl'][0]}))
                if mel.get('harp', 0):
                    ev.append(('pluck', t, du, M(dg + 7 * mel.get('harp_oct', 0)), lay.get('lead', 1) * mel['harp'], {}))
        # --- sparkle bells ---------------------------------------------------
        bl = sec.get('bells', 0)
        if bl and lay.get('bells', 0) > 0:
            t = 0.0
            while t < beats - 2:
                t += float(rng.exponential(bl))
                if t >= beats - 2: break
                bi = min(int(t // bpb), len(per_bar) - 1)
                cd = per_bar[bi]
                dg = cd[int(rng.integers(len(cd)))] + 7 * int(rng.choice([2, 2, 3]))
                ev.append(('bell', t, 3.0, M(dg), lay['bells'] * float(rng.uniform(.6, 1)), {}))
        # --- percussion ------------------------------------------------------
        pc = sec.get('perc')
        if pc and lay.get('perc', 0) > 0:
            kind = pc.get('kind', 'bod')
            vocab = [
                [(0, 'bod', .55), (1.5, 'gh', .18), (2, 'bod', .4), (3.5, 'gh', .14)],
                [(0, 'bod', .58), (1, 'gh', .16), (2.5, 'bod', .35), (3, 'gh', .12)],
                [(0, 'bod', .5), (.75, 'gh', .2), (2, 'bod', .45), (3.25, 'gh', .15)],
                [(0, 'bod', .62), (2, 'bod', .3), (2.75, 'gh', .18), (3.5, 'bod', .28)],
                [(0, 'bod', .48), (1.75, 'bod', .4), (3, 'gh', .16)],
                [(0, 'bod', .6), (1.25, 'gh', .2), (2, 'bod', .32), (3, 'bod', .3)],
                [(0, 'bod', .52), (.5, 'gh', .12), (1.5, 'gh', .14), (2, 'bod', .44), (3.75, 'gh', .18)],
            ]
            last = -1
            for bi in range(bars):
                if bi < pc.get('from', 0): continue
                if kind == 'bod':
                    k = int(rng.integers(len(vocab)))
                    while k == last: k = int(rng.integers(len(vocab)))
                    last = k
                    for (bt, ty, vv) in vocab[k]:
                        ev.append(('perc', bi * bpb + bt, .3, 0, lay['perc'] * vv * (1.2 if ty == 'bod' else 1.0), {'ty': ty}))
                elif kind == 'taiko':
                    if bi % pc.get('every', 2) == 0:
                        ev.append(('perc', bi * bpb, 1, 0, lay['perc'] * .9, {'ty': 'taiko'}))
                        if pc.get('double'): ev.append(('perc', bi * bpb + 1.5, 1, 0, lay['perc'] * .5, {'ty': 'taiko'}))
                elif kind == 'march':
                    for bt in (0, 1, 2, 3):
                        ev.append(('perc', bi * bpb + bt, 1, 0, lay['perc'] * (.9 if bt in (0, 2) else .55), {'ty': 'bod' if bt in (0, 2) else 'gh'}))
                elif kind == 'heart':
                    ev.append(('perc', bi * bpb, 1, 0, lay['perc'] * .8, {'ty': 'kick'}))
                    ev.append(('perc', bi * bpb + 1.5, 1, 0, lay['perc'] * .5, {'ty': 'kick'}))
        # timpani rolls / hits
        tp = sec.get('timp')
        if tp and lay.get('timp', 0) > 0:
            for bi in range(0, bars, tp.get('every', 4)):
                cd = per_bar[bi]
                ev.append(('timp', bi * bpb, 2, M(cd[0] - 21), lay['timp'], {}))
        # --- fx --------------------------------------------------------------
        for (bar, ty) in sec.get('fx', []):
            ev.append(('fx', bar * bpb, 8, 0, 0.5, {'ty': ty}))
        out.append({'start': t_beats, 'bars': bars, 'beats': beats, 'ev': ev, 'name': sec.get('name', f's{si}'),
                    'root': root, 'mode': mode, 'drone': lay.get('drone', 0), 'sub': lay.get('sub', 0), 'air': lay.get('air', 0),
                    'lp': sec.get('lp', 1.0), 'wet': sec.get('wet', 1.0), 'level': sec.get('level', 0.0),
                    'prog': sec['prog']})
        t_beats += beats
    return out

# ================================================================ renderer ==
_CACHE = {}
_SFZ_NOTE = {
    'flute': ('FluteSusVib.sfz', 0.9, 0.06, 0.12), 'oboe': ('OboeSusVib.sfz', 0.8, 0.07, 0.15),
    'clarinet': ('ClarinetSus.sfz', 0.9, 0.06, 0.15), 'bassoon': ('BassoonVib.sfz', 0.9, 0.08, 0.18),
    'cello': ('CelloEnsSusVib.sfz', 0.9, 0.12, 0.3), 'violin': ('ViolinEnsSusVib.sfz', 0.85, 0.12, 0.3),
    'viola': ('ViolaEnsSusVib.sfz', 0.9, 0.12, 0.3), 'horn': ('FHornSus.sfz', 0.8, 0.18, 0.35),
    'trombone': ('TromboneSus.sfz', 0.7, 0.2, 0.4), 'piccolo': ('PiccoloSus.sfz', 0.7, 0.04, 0.1),
    'cellopizz': ('CelloEnsPizz.sfz', 1.0, 0.002, 0.3), 'basspizz': ('ContrabassPizz.sfz', 1.0, 0.002, 0.3),
    'trumpet': ('TrumpetSusVib.sfz', 0.55, 0.05, 0.2),
}
_FLUID = {'voice': 53, 'ahh': 52, 'pan': 75, 'bagpipe': 109, 'ocarina': 79, 'celesta': 8, 'music': 10, 'fiddle': 110, 'harpf': 46}

def _q(x, step): return round(x / step) * step

def note(inst, midi, dur_s, vel, rng):
    """One note of a lead/colour instrument -> (L, R)."""
    key = (inst, int(round(midi)), _q(dur_s, 0.125), _q(vel, 0.1))
    if key in _CACHE: return _CACHE[key]
    hz = mtof(midi)
    d = max(0.12, dur_s)
    if inst == 'whistle':   out = A.tin_whistle(hz, d, vel=vel, tongued=True, vib=True, low=False)
    elif inst == 'lowwhistle': out = A.tin_whistle(hz, d, vel=vel, tongued=True, vib=True, low=True)
    elif inst == 'fiddle':  out = A.fiddle_note(hz, d, vel=vel, vib=True, slur=False)
    elif inst == 'harp':    out = A.harp_pluck(hz, max(0.8, d * 1.6), vel=vel, bright=0.55)
    elif inst == 'bell':    out = A.glass_bell(hz, max(2.0, d), np.random.default_rng(int(midi) * 7 + 3), vel=vel)
    elif inst in _SFZ_NOTE:
        nm, g, att, rel = _SFZ_NOTE[inst]
        s = SP.sfz(nm)
        if s is None: out = A.tin_whistle(hz, d, vel=vel)
        else: out = s.note(midi, d, vel=0.5 + 0.45 * vel, release=rel, attack=att, gain=g)
    elif inst in _FLUID:
        s = SP.sf2_preset(0, _FLUID[inst])
        if s is None: out = A.tin_whistle(hz, d, vel=vel)
        else: out = s.note(midi, d, vel=0.4 + 0.5 * vel, release=0.3, attack=0.06, gain=0.8)
    else: raise KeyError(inst)
    if not isinstance(out, tuple): out = (out, out.copy())
    out = (np.asarray(out[0], dtype=np.float32), np.asarray(out[1], dtype=np.float32))
    if len(_CACHE) > 4000: _CACHE.clear()
    _CACHE[key] = out
    return out

def timpani(midi, vel):
    s = SP.sfz('Timpani.sfz')
    if s is None: return C.taiko(np.random.default_rng(int(midi)), vel=vel), None
    return s.note(midi, 0.6, vel=0.5 + 0.45 * vel, release=2.0, attack=0.002, gain=0.9)

_IR = {}
def reverb_ir(sec, seed, dark):
    k = (sec, seed, dark)
    if k not in _IR:
        ir = E.make_cave_ir(sec, np.random.default_rng(seed), decay_pow=1.9, dark=dark)
        ir = ir / np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True) + 1e-12)
        _IR[k] = ir.astype(np.float32)
    return _IR[k]

def reverb(x, ir, pre=0.028):
    from scipy.signal import fftconvolve
    pd = int(pre * SR)
    y = np.zeros_like(x)
    for ch in (0, 1):
        c = fftconvolve(x[:, ch], ir[:, ch], mode='full')
        y[pd:, ch] = c[:len(x) - pd]
    return y

GAINS = dict(lead=1.0, lead2=0.8, pluck=0.55, arp=0.85, bass=0.8, bassp=1.0, pad=1.8, choir=1.0, horn=0.9, bell=0.9, perc=2.5, timp=1.0,
             drone=0.7, sub=0.45, air=1.0, fx=0.8)

def render_section(job):
    spec, sec, idx = job['spec'], job['sec'], job['idx']
    G = dict(GAINS); G.update(spec.get('gains', {})); G.update(job.get('gains') or {})
    only = job.get('only')
    bpm = spec['bpm']; spb = 60.0 / bpm
    length = sec['beats'] * spb; tail = 9.0
    n = int((length + tail) * SR)
    rng = np.random.default_rng(spec['seed'] * 77 + idx)
    close = np.zeros((n, 2), np.float32); mid = np.zeros((n, 2), np.float32)
    far = np.zeros((n, 2), np.float32); perc = np.zeros((n, 2), np.float32)
    def put(bus, t, L, R, g=1.0, pan=0.0):
        if R is None: R = L
        if pan:
            gl = math.sqrt(0.5 * (1 - pan)) * 1.414; gr = math.sqrt(0.5 * (1 + pan)) * 1.414
        else: gl = gr = 1.0
        E.add_stereo(bus, t, np.asarray(L) * g * gl, np.asarray(R) * g * gr)
    def on(p): return (only is None) or (p in only)
    root = sec['root']
    # --- beds ---
    dm = 36 + (root % 12)
    if sec['drone'] > 0 and on('drone'):
        L, R = A.bagpipe_drone(n, mtof(dm), gain=0.11 * sec['drone'] * G['drone'])
        L = np.array(L); R = np.array(R)
        e = np.ones(n); a = int(2.5 * SR); e[:a] = np.linspace(0, 1, a) ** 1.5
        b0 = int((length - 1.0) * SR); e[b0:] = np.linspace(1, 0, n - b0)
        put(far, 0, L * e, R * e)
    if sec['sub'] > 0 and on('sub'):
        L, R = A.sub_drone(n, mtof(dm - 12 if dm - 12 >= 28 else dm), gain=0.16 * sec['sub'] * G['sub'])
        e = np.ones(n); a = int(3 * SR); e[:a] = np.linspace(0, 1, a)
        b0 = int((length - 1.0) * SR); e[b0:] = np.linspace(1, 0, n - b0)
        put(far, 0, np.array(L) * e, np.array(R) * e)
    if sec['air'] > 0 and on('air'):
        res = A.air_noise(n, rng, lo=250, hi=2000, gain=0.03 * sec['air'] * G['air'])
        L, R = res if isinstance(res, tuple) else (res, res[::-1])
        e = np.ones(n); a = int(3 * SR); e[:a] = np.linspace(0, 1, a)
        b0 = int((length - 1.0) * SR); e[b0:] = np.linspace(1, 0, n - b0)
        put(far, 0, np.array(L) * e, np.array(R) * e)
    # --- events ---
    insts_pan = {'lead': -0.08, 'lead2': 0.28, 'pluck': 0.12}
    ai = 0
    for (part, beat, dbeats, midi, lvl, kw) in sec['ev']:
        if not on(part): continue
        t = beat * spb; dur = max(0.1, dbeats * spb)
        g = G.get(part, 1.0)
        if part == 'lead':
            inst = kw.get('inst', 'whistle')
            vel = min(1.0, 0.55 + 0.35 * lvl)
            L, R = note(inst, midi, dur * 0.96, vel, rng)
            put(close, t, L, R, 0.5 * g * lvl, insts_pan['lead'])
        elif part == 'lead2':
            L, R = note(kw.get('inst', 'fiddle'), midi, dur * 0.96, 0.55 + 0.3 * lvl, rng)
            put(close, t, L, R, 0.45 * g * lvl, insts_pan['lead2'])
        elif part == 'pluck':
            L, R = note('harp', midi, dur, 0.5 + 0.3 * lvl, rng)
            put(close, t, L, R, 0.55 * g * lvl, insts_pan['pluck'])
        elif part == 'arp':
            L, R = note('harp', midi, dur, 0.45 + 0.3 * min(1.0, lvl), rng)
            pan = 0.4 * math.sin(ai * 0.9); ai += 1
            put(close, t + float(rng.normal(0, 0.004)), L, R, 0.42 * g * lvl, pan)
        elif part == 'bass':
            nm = 'cellopizz' if dur < 1.2 else 'cello'
            if dur >= 1.2 and midi < 41: nm = 'cello'
            L, R = note(nm, midi, dur, 0.55 + 0.3 * lvl, rng)
            put(mid, t, L, R, 0.55 * g * lvl)
        elif part == 'bassp':
            nn = int((dur + 1.2) * SR)
            L, R = C.string_ensemble(nn, [mtof(m) for m in midi], gain=0.08 * lvl * g, attack=1.2, release=1.4, bright=0.25)
            put(mid, t - 0.3, L, R)
        elif part == 'pad':
            nn = int((dur + 2.0) * SR)
            L, R = C.string_ensemble(nn, [mtof(m) for m in midi], gain=0.10 * lvl * g, attack=min(2.2, dur * 0.3 + 0.5), release=1.6, bright=0.35)
            put(mid, t - 0.4, L, R)
        elif part == 'choir':
            nn = int((dur + 2.0) * SR)
            L, R = A.choir_chord(nn, [mtof(m) for m in midi], (450, 800, 1400), gain=0.10 * lvl * g, rng=rng)
            put(far, t - 0.3, L, R)
        elif part == 'horn':
            L, R = note('horn', midi[0], dur, 0.5 + 0.3 * lvl, rng)
            put(mid, t, L, R, 0.5 * g * lvl)
        elif part == 'bell':
            L, R = note('bell', midi, 2.5, 0.35 + 0.3 * lvl, rng)
            put(far, t, L, R, 0.55 * g * lvl, float(rng.uniform(-0.55, 0.55)))
        elif part == 'timp':
            res = timpani(midi, min(1.0, 0.5 + 0.4 * lvl))
            L, R = res if isinstance(res, tuple) and res[1] is not None else (res[0], res[0])
            put(mid, t, L, R, 0.6 * g * lvl)
        elif part == 'perc':
            ty = kw['ty']; vv = lvl
            if ty == 'bod':  s = A.bodhran(rng, 0.5, tight=False, vel=min(1, vv))
            elif ty == 'gh': s = A.bodhran(rng, 0.3, tight=True, vel=min(1, vv * 1.4)) if vv > .15 else C.ghost_stick(rng, vv)
            elif ty == 'taiko': s = C.taiko(rng, vel=min(1, vv))
            elif ty == 'kick': s = C.cinematic_kick(rng, vel=min(1, vv), hard=False)
            else: continue
            s = np.asarray(s[0] if isinstance(s, tuple) else s)
            put(perc, t + float(rng.normal(0, 0.006)), s, s, 0.55 * g, float(rng.uniform(-0.15, 0.15)))
        elif part == 'fx':
            ty = kw['ty']
            if ty == 'riser': L, R = C.riser(rng, dur, 250, 8000, vel=0.35 * g)
            elif ty == 'impact': L, R = C.impact(rng, 3.0, vel=0.6 * g)
            elif ty == 'down': s = C.downlifter(rng, 2.5, 0.3 * g); L, R = s, s[::-1]
            else: continue
            put(far, t, L, R)
    # --- mix ---
    ex = spec.get('air', 0.2)
    close = C.polish_stem(close.astype(np.float64), hp=45, air_db=3.0 * spec.get('bright', 1.0), mud_cut_db=-1.2)
    close = E.harmonic_exciter(C.stereo_shelf(close, 3500, 1.5 * spec.get('bright', 1.0), 'high'), amount=ex, freq=4200, ceil=15000).astype(np.float32)
    mid = C.polish_stem(mid.astype(np.float64), hp=32, mud_cut_db=-1.8)
    mid = C.stereo_shelf(mid, 3000, 2.0 * spec.get('bright', 1.0), 'high').astype(np.float32)
    far = C.polish_stem(far.astype(np.float64), hp=28, air_db=1.5 * spec.get('bright', 1.0)).astype(np.float32)
    perc = C.polish_stem(perc.astype(np.float64), hp=40, air_db=1.0).astype(np.float32)
    ir = reverb_ir(spec.get('ir', 3.6), 1000 + spec['seed'] % 50, spec.get('dark', 3400))
    send = 0.30 * close + 0.38 * mid + 0.55 * far + 0.25 * perc
    wet = reverb(send, ir)
    sec_wet = sec.get('wet', 1.0) * spec.get('wet', 0.62)
    out = 1.0 * close + 0.95 * mid + 0.85 * far + 0.9 * perc + sec_wet * wet
    if job.get('stems'):
        return idx, out, {'close': close, 'mid': mid, 'far': far, 'perc': perc, 'wet': wet * sec_wet}
    return idx, out, None

# ============================================================== assemble ==
def render_song(spec, workers=4, only_sections=None, only_parts=None, stems=False, gains=None, progress=None):
    from multiprocessing import get_context
    comp = compose(spec)
    spb = 60.0 / spec['bpm']
    total = comp[-1]['start'] + comp[-1]['beats']
    N = int((total * spb + 10.0) * SR)
    master = np.zeros((N, 2), np.float32)
    idxs = list(range(len(comp))) if only_sections is None else only_sections
    jobs = [dict(spec=spec, sec=comp[i], idx=i, only=only_parts, stems=stems, gains=gains) for i in idxs]
    stem_out = {}
    with get_context('fork').Pool(workers) as pool:
        for (idx, out, st) in pool.imap_unordered(render_section, jobs):
            off = int(round(comp[idx]['start'] * spb * SR))
            m = min(len(out), N - off)
            master[off:off + m] += out[:m]
            if st: stem_out[idx] = {k: v for k, v in st.items()}
            if progress: progress(idx, len(jobs))
    return master, comp, stem_out

def arc_curve(spec, comp, n):
    spb = 60.0 / spec['bpm']
    pts = spec.get('arc')
    if not pts: return None
    xs = [b * spec.get('bpb', 4) * spb * SR for b, _ in pts]
    ys = [d for _, d in pts]
    g = np.interp(np.arange(0, n, 2048), xs, ys)
    from scipy.signal import savgol_filter
    g = np.interp(np.arange(n), np.arange(0, n, 2048), g)
    k = int(3.0 * SR) | 1
    from scipy.ndimage import uniform_filter1d
    g = uniform_filter1d(g, k, mode='nearest')
    return (10 ** (g / 20.0)).astype(np.float32)

def hp30(x):
    from scipy.signal import sosfilt, butter
    sos = butter(2, 30, 'hp', fs=SR, output='sos')
    return np.stack([sosfilt(sos, x[:, c]) for c in (0, 1)], 1).astype(np.float32)

def glue(x, thr_db=-24.0, ratio=1.8, att=0.03, rel=0.5):
    from scipy.signal import lfilter
    lvl = np.max(np.abs(x), axis=1)
    a_r = math.exp(-1.0 / (rel * SR))
    env = lfilter([1 - a_r], [1, -a_r], lvl)         # slow average envelope
    env = np.maximum(env, 1e-6)
    over = 20 * np.log10(env) - thr_db
    red = np.where(over > 0, over * (1 - 1 / ratio), 0.0)
    a_a = math.exp(-1.0 / (att * SR))
    red = lfilter([1 - a_a], [1, -a_a], red)
    return (x * (10 ** (-red / 20.0))[:, None]).astype(np.float32)

def widen(x, split=140.0, gain=1.12):
    from scipy.signal import sosfilt, butter
    mid = 0.5 * (x[:, 0] + x[:, 1]); side = 0.5 * (x[:, 0] - x[:, 1])
    sos = butter(2, split, 'hp', fs=SR, output='sos')
    side = sosfilt(sos, side) * gain
    return np.stack([mid + side, mid - side], 1).astype(np.float32)

def lufs(x):
    import pyloudnorm as pyln
    return pyln.Meter(SR).integrated_loudness(x.astype(np.float64))

def true_peak_db(x):
    from scipy.signal import resample_poly
    tp = 0.0
    step = 10 * SR
    for i in range(0, len(x), step):
        seg = x[max(0, i - 2048):i + step + 2048]
        up = resample_poly(seg, 4, 1, axis=0)
        tp = max(tp, float(np.max(np.abs(up))))
    return 20 * math.log10(tp + 1e-12)

def limit(x, ceil_db=-1.2, look_ms=6.0):
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    c = 10 ** (ceil_db / 20.0)
    look = int(look_ms / 1000 * SR)
    pk = np.max(np.abs(x), axis=1)
    g = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    g = minimum_filter1d(g, 2 * look + 1, mode='nearest')
    g = uniform_filter1d(g, 2 * look + 1, mode='nearest')
    return (x * g[:, None]).astype(np.float32)

def master_song(raw, spec, comp, target=-15.0, tp_ceiling=-1.0, fade_in=3.5, fade_out=10.0):
    x = raw
    arc = arc_curve(spec, comp, len(x))
    if arc is not None: x = x * arc[:, None]
    # trim trailing silence (keep a natural tail), then fade
    lvl = np.max(np.abs(x), axis=1)
    from scipy.ndimage import uniform_filter1d
    sm = uniform_filter1d(lvl[::441], 20)
    thr = 10 ** (-62 / 20.0)
    nz = np.nonzero(sm > thr)[0]
    end = int(min(len(x), (nz[-1] * 441 + 1.0 * SR))) if len(nz) else len(x)
    x = x[:end].copy()
    x = hp30(x)
    x = glue(x, -26.0, 1.7, 0.05, 0.6)
    x = widen(x, 140.0, spec.get('width', 1.12))
    x = C.stereo_shelf(x.astype(np.float64), 3200, spec.get('tilt', 1.5), 'high').astype(np.float32)
    # fades
    n = len(x)
    fi = int(fade_in * SR); fo = int(fade_out * SR)
    x[:fi] *= (0.5 - 0.5 * np.cos(np.linspace(0, math.pi, fi)))[:, None]
    x[-fo:] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, fo)))[:, None]
    L0 = lufs(x)
    g = 10 ** ((target - L0) / 20.0)
    x = (x * g).astype(np.float32)
    for _ in range(4):
        x = limit(x, tp_ceiling - 0.25, 6.0)
        tp = true_peak_db(x)
        if tp <= tp_ceiling: break
        x = (x * 10 ** ((tp_ceiling - tp - 0.05) / 20.0)).astype(np.float32)
    # re-fit loudness after limiting (small), one pass
    L1 = lufs(x)
    if abs(L1 - target) > 0.25:
        x = (x * 10 ** ((target - L1) / 20.0)).astype(np.float32)
        x = limit(x, tp_ceiling - 0.25, 6.0)
    tp = true_peak_db(x)
    if tp > tp_ceiling:
        x = (x * 10 ** ((tp_ceiling - tp - 0.03) / 20.0)).astype(np.float32)
    return x, dict(lufs=lufs(x), tp=true_peak_db(x), dur=len(x) / SR)

def write_wav(path, x):
    import soundfile as sf
    sf.write(str(path), x, SR, subtype='PCM_24')

def encode_opus(wav, out, kbps=96):
    import subprocess
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(wav), '-c:a', 'libopus', '-b:a', f'{kbps}k', '-vbr', 'on',
                    '-application', 'audio', '-frame_duration', '20', '-ar', '48000', str(out)], check=True)
