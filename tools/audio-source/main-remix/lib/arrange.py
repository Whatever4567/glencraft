"""Auto-arranger: builds an extended DJ-style mix from real source audio (contiguous original excerpts + stem layering + FX)."""
import os, sys, json, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import remixlib as R
SR = R.SR
ROOT = R.ROOT
_prof = {}
def prof(name):
    if name not in _prof:
        _prof[name] = json.load(open(f'{ROOT}/profiles/{name}.json'))
    return _prof[name]

def frames(name, key): return np.array(prof(name)['frames'][key], float)

def energy_curve(name):
    """0..1 per 0.5 s frame within the source: loudness + percussion + brightness (rank-normalised)."""
    p = prof(name); f = np.array(p['frames']['full']); pc = np.array(p['frames']['perc']); c = np.array(p['cent'], float)
    m = min(len(f), len(pc), len(c)); f, pc, c = f[:m], pc[:m], c[:m]
    def rk(v):
        o = v.argsort().argsort() / max(1, len(v) - 1); return o
    e = 0.55 * rk(f) + 0.25 * rk(pc - f) + 0.20 * rk(c)
    k = 6; e = np.convolve(np.pad(e, (k, k), mode='edge'), np.ones(2 * k + 1) / (2 * k + 1), mode='valid')
    return e

def best_shift(chroma_a, chroma_b, lim=4):
    """semitones to shift b so its chroma profile best matches a"""
    a = np.array(chroma_a); b = np.array(chroma_b); best = (-9, 0)
    for s in range(-lim, lim + 1):
        c = np.corrcoef(a, np.roll(b, s))[0, 1]
        if c > best[0] + 1e-6 or (abs(c - best[0]) < 1e-6 and abs(s) < abs(best[1])): best = (c, s)
    return best[1], float(best[0])

def pick_start(name, dur, target, used, rng, role=None, from_end=False, near=None):
    """choose excerpt start (source seconds) at a section boundary whose mean energy is closest to target, avoiding used ranges."""
    p = prof(name); e = energy_curve(name); total = p['dur']
    dur = min(dur, total - 1.0)
    if from_end: return max(0.0, total - dur - 0.5), dur
    cands = [b for b in p['bounds'] if b + dur <= total + 0.5]
    if not cands: cands = [0.0]; dur = min(dur, total)
    best = None
    for b in cands:
        i0, i1 = int(b * 2), int((b + dur) * 2); i1 = min(i1, len(e))
        if i1 <= i0: continue
        sc = abs(float(e[i0:i1].mean()) - target)
        ov = sum(max(0.0, min(b + dur, ub) - max(b, ua)) for ua, ub in used.get(name, [])) / dur
        sc += 1.6 * ov + rng.uniform(0, 0.03)
        if near is not None: sc += 0.0
        if best is None or sc < best[0]: best = (sc, b)
    return best[1], dur

def rms_db(x): return 20 * math.log10(float(np.sqrt(np.mean(x ** 2))) + 1e-9)

def build(spec, log=print):
    """spec keys: id, lead, supports, pace, shape, xf, drive, seed, key_lead(optional semis), contrast, bpm_nominal"""
    rng = np.random.RandomState(spec.get('seed', 1))
    pool = [spec['lead']] + spec.get('supports', [])
    lead = spec['lead']; pace = spec['pace']; xf = spec.get('xf', 6.0)
    # per-source: key shift to match the lead, and tempo-feel ratio (pace * source tempo adjust)
    shifts = {}; corr = {}
    for s in pool:
        if s == lead: shifts[s] = spec.get('lead_semis', 0); corr[s] = 1.0
        else:
            sh, c = best_shift(prof(lead)['chroma'], prof(s)['chroma'], spec.get('maxshift', 4))
            shifts[s] = sh + spec.get('lead_semis', 0); corr[s] = c
    shape = [dict(b) for b in spec['shape']]
    net = sum(b['dur'] for b in shape) - xf * (len(shape) - 1)
    sc = spec.get('minutes', 11.3) * 60.0 / net
    for b in shape: b['dur'] = b['dur'] * sc
    total = sum(b['dur'] for b in shape) - xf * (len(shape) - 1) + 20
    cv = R.Canvas(total + 30)
    used = {}; t = 0.0; blocks = []; prev_end_role = None
    # --- balance source usage: no source more than ~1.3x its own length; spill to the least-used support ---
    use = {k: 0.0 for k in pool}
    def need(b, src): return b['dur'] * spec.get('pace', 1) * spec.get('ratio_adj', {}).get(src, 1.0)
    for bi, b in enumerate(shape):
        src = b.get('src') or lead
        if src == 'S': src = pool[1 + (bi % max(1, len(pool) - 1))] if len(pool) > 1 else lead
        n_ = need(b, src)
        if use[src] + n_ > 1.3 * prof(src)['dur']:
            alt = sorted([s_ for s_ in pool if s_ != src], key=lambda s_: (use[s_] / prof(s_)['dur'], -corr.get(s_, 0)))
            alt = [s_ for s_ in alt if use[s_] + need(b, s_) <= 1.3 * prof(s_)['dur']] or alt
            if alt:
                log('  balance: block %d %s -> %s' % (bi, src, alt[0])); src = alt[0]; n_ = need(b, src)
        b['src'] = src; use[src] += n_
        if b.get('over'):
            o = b['over']
            if use[o] + n_ * 0.9 > 1.3 * prof(o)['dur']:
                alt = sorted([s_ for s_ in pool if s_ not in (src,)], key=lambda s_: use[s_] / prof(s_)['dur'])
                if alt: b['over'] = alt[0]; o = alt[0]
            use[o] += n_ * 0.9
    beat = 60.0 / spec.get('bpm', 72.0)
    for bi, b in enumerate(shape):
        role = b['role']; src = b.get('src') or lead
        if src == 'S': src = pool[1 + (bi % max(1, len(pool) - 1))] if len(pool) > 1 else lead
        dur = b['dur']; ratio = pace * spec.get('ratio_adj', {}).get(src, 1.0)
        src_dur = dur * ratio        # source seconds needed to fill dur of output
        a, sd = pick_start(src, src_dur, b['e'], used, rng, role, from_end=(role == 'outro'))
        sd = min(sd, src_dur); odur = sd / ratio
        used.setdefault(src, []).append((a, a + sd))
        sh = shifts[src]
        def stem(st, g=1.0, name=src, a=a, sd=sd, sh=sh, ratio=ratio):
            return R.seg(name, st, a, a + sd, ratio, sh) * g
        # ---- treatment by role ----
        def percstem(name=src, a=a, sd=sd):
            p_ = prof(name); fr = np.array(p_['frames'].get('drums', [-90])); i0, i1 = int(a * 2), int((a + sd) * 2)
            return 'drums' if (R.have_stems(name) and len(fr) > i0 and fr[i0:i1].mean() > -48) else 'perc'
        if role == 'intro':
            x = stem('harm') + stem('perc', 0.35)
            x = R.sweep(x, 'lp', 450, 9000, 80)
            x = R.reverb(x, 3.0, 0.18)[:len(x)]
        elif role == 'build':
            x = stem('harm') + stem(percstem(), 1.0)
            x = R.sweep(x, 'hp', 60, 2200, 90)
            _r = R.noise_riser(odur, 250, 9500, 0.9, seed=bi); _r = _r[:len(x)] if len(_r) >= len(x) else np.pad(_r, ((0, len(x) - len(_r)), (0, 0)))
            x = x + _r
        elif role == 'peak':
            x = stem('full')
            if b.get('over'):
                osrc = b['over']; ash = shifts.get(osrc, 0)
                oa, osd = pick_start(osrc, odur * pace, b['e'], used, rng)
                oy = R.seg(osrc, 'harm', oa, oa + osd, pace * spec.get('ratio_adj', {}).get(osrc, 1.0), ash)
                oy = R.hp(oy, 180)
                m = min(len(x), len(oy)); x[:m] += oy[:m] * b.get('over_gain', 0.45)
                used.setdefault(osrc, []).append((oa, oa + osd))
        elif role == 'groove':
            x = stem('full')
        elif role == 'break':
            x = R.hp(stem('harm'), 140)
            x = R.reverb(x, 4.0, 0.4)[:len(x)]
            x = R.echo(x, beat * 0.75, 0.42, 0.35, 0.5)[:len(x)]
        elif role == 'outro':
            x = stem('full')
            x = R.sweep(x, 'lp', 14000, 600, 100)
            x = R.echo(x, beat * 1.5, 0.5, 0.4, 7.0)
        else:
            x = stem('full')
        # level by role (arc), measured on the block
        tgt = spec.get('levels', {}).get(role, {'intro': -27, 'build': -22, 'groove': -21, 'peak': -18, 'break': -25, 'outro': -25}[role])
        tgt = spec.get('lvl0', 0) + tgt
        x = R.ride(x, tgt, spec.get('alpha', 0.8))
        # mix in with equal-power crossfades; transition FX at the join
        fi = xf if bi > 0 else min(3.0, xf); fo = xf if bi < len(shape) - 1 else 0.0
        cv.add(x, t, 1.0, fi, fo)
        if bi > 0 and b.get('fx', True):
            prevrole = shape[bi - 1]['role']
            if role in ('peak',) or (role == 'groove' and prevrole in ('build',)):
                cv.add(R.reverse_cymbal(min(xf + 1.5, 4.0), 0.55, seed=bi), t - min(xf + 1.5, 4.0) + xf * 0.5, 1.0)
                cv.add(R.impact(3.0, 0.5 * spec.get('impact', 1.0)), t + xf * 0.5, 1.0)
        blocks.append(dict(i=bi, role=role, src=src, a=round(a, 1), b=round(a + sd, 1), at=round(t, 1), dur=round(odur, 1), ratio=round(ratio, 3), semis=sh,
                           over=b.get('over'), e=b['e']))
        log('  block %d %-6s %-24s src %6.1f-%6.1f -> mix %6.1f +%5.1fs  semis %+d' % (bi, role, src, a, a + sd, t, odur, sh))
        t += odur - xf
    cv.trim(t + xf + 8)
    return cv.x, blocks, dict(shifts=shifts, corr=corr)
