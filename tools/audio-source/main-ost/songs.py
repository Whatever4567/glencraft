"""Song specs for the Glencraft Main Soundtrack (11 songs) + cave pieces.
Each spec: key/mode/tempo/seed, motifs (Glen leitmotif + generated per-song motif), form (sections) and a dynamic arc."""
def S(name, bars, prog, **kw):
    d = dict(name=name, bars=bars, prog=prog); d.update(kw); return d

L_ = lambda **k: k   # layers

SONGS = {}

# ------------------------------------------------------------------------------------------------
# 1. GLENCRAFT THEME - the launch / loading song (music/menu_theme.*), D mixolydian, 72 BPM.
SONGS['glencraft_theme'] = dict(
    id='glencraft_theme', title='Glencraft Theme', root=62, mode='mixolydian', bpm=72, seed=1101,
    mot={'m2': 'lilt', 'm3': 'sigh'}, width=1.12, ir=3.8, dark=3300, wet=0.6,
    sections=[
        S('dawn', 12, '1w:2 7:2 1w:2 4a:2', layers=L_(drone=1, sub=.8, air=.8, arp=.55, bells=.8, choir=.0), arp=dict(pat='sparse', step=1.0), bells=7, fx=[]),
        S('glen_a', 24, '1 4 1 1 4 1 4 1', layers=L_(drone=1, sub=.7, air=.5, lead=.8, arp=.6, pad=.45, bells=.5),
          mel=dict(src=['glen', 'ans'], form='period', inst='lowwhistle', home=1, phrase=8, harp=.5), arp=dict(pat='up', step=.5), bells=10),
        S('glen_b', 24, '1 4 1 1 4 1 6 1', layers=L_(drone=1, sub=.7, lead=.9, lead2=.55, arp=.65, pad=.7, perc=.55, bass=.55, bells=.4),
          mel=dict(src=['glen', 'ans'], form='period', inst='whistle', home=1, phrase=8, orn=True, dbl=('fiddle', -2), harp=.4),
          arp=dict(pat='roll', step=.5), bass='rf', perc=dict(kind='bod', **{'from': 8}), bells=12),
        S('dev_one', 24, '6 4 1 7 6 4 5 5', layers=L_(drone=.8, sub=.6, lead=.9, arp=.7, pad=.8, perc=.6, bass=.7, bassp=.4, bells=.5),
          mel=dict(src=['m2', 'head'], form='seq', inst='flute', home=1, phrase=8, harp=.55, ops=['same', 'up2', 'inv', 'down2', 'oct']),
          arp=dict(pat='wave', step=.5), bass='walk', perc=dict(kind='bod'), mode='dorian'),
        S('stillness', 16, '1 6 4 5', layers=L_(drone=.9, sub=.8, air=.8, lead=.8, pad=.5, choir=.7, horn=.0, arp=.35, bells=.9),
          mel=dict(src=['ans', 'tail'], form='air', inst='oboe', home=1, phrase=16), arp=dict(pat='sparse', step=1.0), bells=6, shift=-2, wet=1.3, lp=.8),
        S('rise', 16, '6 4 1 5 6 4 7 5', layers=L_(drone=.8, sub=.9, lead=.9, arp=.9, pad=.9, perc=.8, bass=.75, timp=.6, bells=.5, choir=.4),
          mel=dict(src=['glen', 'm2'], form='run', inst='fiddle', home=5, phrase=8, orn=True),
          arp=dict(pat='broken', step=.5), bass='pulse', perc=dict(kind='march'), timp=dict(every=4), fx=[(8, 'riser')]),
        S('glen_tutti', 24, '1 4 1 1 4 1 4 1', layers=L_(drone=1, sub=1, lead=1, lead2=.8, arp=.9, pad=1, choir=.8, horn=.8, perc=1, bass=.9, bassp=.7, timp=.8, bells=.6),
          mel=dict(src=['glen', 'ans'], form='period', inst='whistle', home=1, phrase=8, orn=True, dbl=('violin', 7), harp=.7, harp_oct=0),
          arp=dict(pat='up', step=.5), bass='rf', perc=dict(kind='taiko', every=2, double=True), timp=dict(every=4), fx=[(0, 'impact')]),
        S('home_air', 16, '4 1 4 5 6 4 1 1', layers=L_(drone=.8, sub=.6, lead=.9, arp=.55, pad=.6, bassp=.5, bells=.5, perc=.3),
          mel=dict(src=['ans', 'm3'], form='sparse', inst='cello', home=1, phrase=8, harp=.5), arp=dict(pat='tern', step=1 / 3), perc=dict(kind='bod'), bells=9, shift=5, mode='mixolydian'),
        S('dev_two', 16, '1 7 6 7 4 1 5 5', layers=L_(drone=.9, sub=.8, lead=.9, lead2=.5, arp=.8, pad=.7, perc=.8, bass=.8, bells=.5),
          mel=dict(src=['head', 'm2', 'm3'], form='run', inst='fiddle', home=1, phrase=8, orn=True, dbl=('flute', 0)),
          arp=dict(pat='roll', step=.5), bass='walk', perc=dict(kind='march')),
        S('glen_final', 16, '1 4 1 1 4 1 4 1', layers=L_(drone=1, sub=1, lead=1, lead2=.9, arp=1, pad=1, choir=.9, horn=.9, perc=1, bass=1, bassp=.8, timp=.9, bells=.7),
          mel=dict(src=['glen', 'ans'], form='period', inst='whistle', home=1, phrase=8, orn=True, dbl=('violin', 7), harp=.8),
          arp=dict(pat='up', step=.5), bass='rf', perc=dict(kind='taiko', every=2, double=True), timp=dict(every=4)),
        S('glen_lift', 16, '1 4 1 1 4 1 4 1', shift=2, layers=L_(drone=1, sub=1, lead=1, lead2=1, arp=1, pad=1, choir=1, horn=1, perc=1, bass=1, bassp=.9, timp=1, bells=.8),
          mel=dict(src=['glen', 'ans'], form='period', inst='whistle', home=1, phrase=8, orn=True, dbl=('violin', 7), harp=.9),
          arp=dict(pat='up', step=.5), bass='rf', perc=dict(kind='taiko', every=1, double=True), timp=dict(every=2), fx=[(0, 'impact')]),
        S('coda', 16, '1w 1w 7 4a 1 7 4a:2 1w:2', layers=L_(drone=1, sub=.8, air=.7, lead=.7, arp=.5, pad=.5, bells=.9, choir=.5),
          mel=dict(src=['head', 'tail'], form='head', inst='lowwhistle', home=1, phrase=8, harp=.6), arp=dict(pat='sparse', step=1.0), bells=6, wet=1.2),
    ],
    arc=[(0, -4), (12, -2.5), (36, -1.5), (60, -1), (84, 0), (108, -3.5), (124, -1), (140, 0.5), (164, -2.5), (180, -1.5), (196, 0.5), (212, 0.5), (220, -2.5), (236, -5)],
)


# ================================================================================================
# helper: one call per section; layers follow an intensity (0..1) so the arc is easy to read
def sc(name, bars, prog, i, lead=None, src='glen', form='period', arp=None, step=.5, bass=None, perc=None, dbl=None,
       choir=0.0, horn=None, timp=None, bells=None, fx=(), shift=0, mode=None, orn=False, harp=0.0, home=1, air=None,
       wet=1.0, drone=None, pad=None, phrase=8, ops=None, bassp=None, aoct=1, pat=None, lead2=None):
    lay = dict(drone=(0.55 + 0.45 * (1 - i)) if drone is None else drone, sub=0.4 + 0.5 * i,
               air=(max(0, 1.0 - 1.4 * i)) if air is None else air,
               pad=(0.25 + 0.75 * i) if pad is None else pad, choir=choir,
               arp=(0.3 + 0.65 * i) if arp else 0, bells=(0.95 - 0.5 * i) if bells else 0,
               lead=(0.6 + 0.4 * i) if lead else 0, lead2=(lead2 if lead2 is not None else (max(0.0, (i - 0.5) * 2) if dbl else 0)),
               bass=(0.5 + 0.5 * i) if bass else 0, bassp=(0.25 + 0.55 * i) if bassp is None else bassp,
               perc=(0.35 + 0.65 * i) if perc else 0,
               horn=(horn if horn is not None else (0.9 * i if i > 0.8 else 0)),
               timp=(timp if timp is not None else (i if (i > 0.8 and perc) else 0)))
    d = dict(name=name, bars=bars, prog=prog, layers=lay, shift=shift, wet=wet)
    if mode: d['mode'] = mode
    if lead:
        mel = dict(src=src, form=form, inst=lead, oct=0, home=home, phrase=phrase, orn=orn, harp=harp)
        if ops: mel['ops'] = ops
        if dbl: mel['dbl'] = dbl
        d['mel'] = mel
    if arp: d['arp'] = dict(pat=arp, step=step, oct=aoct)
    if bass: d['bass'] = bass
    if perc: d['perc'] = perc if isinstance(perc, dict) else dict(kind=perc)
    if bells: d['bells'] = bells
    if timp is None and i > 0.8 and perc: d['timp'] = dict(every=4)
    elif timp: d['timp'] = dict(every=4)
    if fx: d['fx'] = list(fx)
    return d

def song(id_, title, root, mode, bpm, seed, mot, secs, arc, **kw):
    d = dict(id=id_, title=title, root=root, mode=mode, bpm=bpm, seed=seed, mot=mot, sections=secs, arc=arc)
    d.update(kw); return d

TH = '1 4 1 1 4 1 4 1'          # D-mixolydian "theme" progression: carries the Glen theme unchanged
def cum(secs, vals):
    """arc points: one dB value per section, put at the section's middle bar."""
    pts = []; b = 0
    for s, v in zip(secs, vals):
        pts.append((b + s['bars'] / 2.0, v)); b += s['bars']
    pts[0] = (0, vals[0]); pts.append((b, vals[-1] - 2)); return pts

# 2. HIGHLAND MIST ---- D dorian, 64 BPM: slow mist, low whistle & flute, choir, bagpipe drone ----------------------------------
s = [
 sc('mist_rise', 12, '1w:2 7:2 1w:2 4a:2', .12, bells=True, arp='sparse', step=1.0, aoct=1, air=1.0, wet=1.2),
 sc('first_light', 20, '1 7 4 1 6 4 7 1', .3, lead='lowwhistle', src=['dawn', 'cry'], form='sparse', arp='wave', step=.5, harp=.5, bells=True),
 sc('the_glen_shows', 20, TH, .42, lead='lowwhistle', src=['glen', 'ans'], form='period', arp='up', pad=.6, bells=True, harp=.5, perc=None),
 sc('flute_air', 20, '1 7 6 7 4 1 7 1', .48, lead='flute', src=['cry', 'dawn'], form='seq', arp='roll', bass='rf', bassp=.5, bells=True, ops=['same', 'up2', 'down2', 'inv']),
 sc('choir_hollow', 16, '6 4 1 5 6 4 1 1', .35, choir=.9, lead='oboe', src=['ans', 'tail'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, wet=1.4, shift=-2),
 sc('climb', 12, '1 7 4 1 6 7 4 5', .62, lead='flute', src=['cry', 'glen'], form='run', arp='broken', bass='pulse', bassp=.6, choir=.5, dbl=('violin', 7), fx=[(4, 'riser')]),
 sc('mist_breaks', 24, TH, .85, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', choir=.7, horn=.7, dbl=('violin', 7), harp=.7, orn=True, bells=True, fx=[(0, 'impact')]),
 sc('long_shadow', 16, '1 7 6 7 1 4 7 1', .4, lead='oboe', src=['dawn', 'cry'], form='sparse', arp='tern', step=1 / 3, bassp=.5, choir=.5, bells=True),
 sc('glen_returns', 24, TH, .78, lead='lowwhistle', src=['glen', 'ans'], form='period', arp='roll', bass='rf', choir=.8, horn=.6, dbl=('flute', 7), orn=True, harp=.6, bells=True),
 sc('dusk_mist', 16, '1w 1w 7 4a 1 7 4a:2 1w:2', .22, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, aoct=1, choir=.5, bells=True, air=.9, wet=1.3),
]
SONGS['highland_mist'] = song('highland_mist', 'Highland Mist', 62, 'dorian', 64, 1202, {'m2': 'dawn', 'm3': 'cry'}, s,
    cum(s, [-4, -3, -2, -1.5, -3, -1.5, 0.5, -2.5, 0, -4]), ir=4.2, dark=3000, wet=.66)

# 3. GLEN DAWN ---- G mixolydian, 84 BPM: sunrise build, fiddle, flute, bright harp, bodhran ---------------------------------------
s = [
 sc('before_light', 12, '1w:2 7:2 1w:2 4a:2', .12, bells=True, arp='sparse', step=1.0, aoct=1, air=1.0, wet=1.2),
 sc('first_birds_of_gold', 20, TH, .32, lead='flute', src=['arch', 'climb'], form='sparse', arp='up', bells=True, harp=.5),
 sc('sun_on_the_ridge', 24, TH, .5, lead='whistle', src=['glen', 'ans'], form='period', arp='roll', bass='rf', perc={'kind': 'bod', 'from': 8}, harp=.5, orn=True),
 sc('dew', 24, '6 4 1 7 6 4 1 5', .4, lead='oboe', src=['climb', 'arch'], form='seq', arp='tern', step=1 / 3, bassp=.5, bells=True),
 sc('morning_reel', 20, '1 7 4 1 6 4 7 1', .66, lead='fiddle', src=['reel', 'arch'], form='run', arp='broken', bass='pulse', perc='march', dbl=('flute', 7), orn=True),
 sc('hush_before_noon', 20, '1 6 4 5', .3, choir=.8, lead='lowwhistle', src=['ans', 'tail'], form='air', phrase=12, arp='sparse', step=1.0, aoct=1, wet=1.3, shift=-2),
 sc('sunrise_tutti', 24, TH, .92, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc={'kind': 'taiko', 'every': 2, 'double': True}, choir=.8, horn=.9, dbl=('violin', 7), harp=.8, orn=True, bells=True, fx=[(0, 'impact')]),
 sc('gold_over_water', 16, '4 1 4 5 6 4 1 1', .45, lead='cello', src=['arch', 'dawn'], form='sparse', arp='wave', bassp=.5, bells=True, shift=5),
 sc('lark_ascending', 20, '1 7 6 7 4 1 5 5', .7, lead='flute', src=['climb', 'reel'], form='run', arp='roll', bass='walk', perc='march', dbl=('whistle', 0), orn=True),
 sc('high_sun', 24, TH, 1.0, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc={'kind': 'taiko', 'every': 1, 'double': True}, choir=1.0, horn=1.0, dbl=('violin', 7), harp=.9, orn=True, bells=True, shift=2, fx=[(0, 'impact')]),
 sc('warm_afternoon', 16, '1w 1w 7 4a 1 7 4a:2 1w:2', .24, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, aoct=1, choir=.5, bells=True, wet=1.2),
]
SONGS['glen_dawn'] = song('glen_dawn', 'Glen Dawn', 67, 'mixolydian', 84, 1303, {'m2': 'arch', 'm3': 'climb'}, s,
    cum(s, [-4, -3, -1.5, -2.5, -0.5, -4, 0.5, -2.5, -0.5, 0.5, -5]), ir=3.4, dark=3600, wet=.58)

# 4. LOCH NIGHT ---- E aeolian, 56 BPM: still water, glass bells, low whistle, cello, choir; almost no percussion --------------------
s = [
 sc('black_water', 14, '1w:2 7:2 6:2 7:2 1w:2 4a:2 1w:2', .1, bells=True, arp='sparse', step=1.0, aoct=1, air=1.0, wet=1.4),
 sc('moon_on_the_loch', 16, '1 7 6 7 1 4 7 1', .28, lead='lowwhistle', src=['sigh', 'fall'], form='sparse', arp='wave', harp=.5, bells=True),
 sc('the_glen_remembered', 16, '1 4 1 1 4 1 4 1', .38, lead='lowwhistle', src=['glen', 'ans'], form='period', arp='up', pad=.55, bells=True, harp=.5, bassp=.5),
 sc('reeds', 16, '6 7 1 3 6 7 1 5', .34, lead='oboe', src=['fall', 'sigh'], form='air', phrase=16, arp='tern', step=1 / 3, choir=.6, bells=True),
 sc('deep_water', 16, '1 6 3 7 1 6 7 5', .5, lead='cello', src=['sigh', 'tail'], form='seq', arp='broken', bass='rf', choir=.7, bells=True, perc={'kind': 'heart'}, shift=-3, mode='phrygian'),
 sc('stars_fall_in', 16, '1 7 4 1', .6, lead='whistle', src=['fall', 'glen'], form='run', arp='roll', choir=.9, horn=.6, bells=True, dbl=('violin', 7), fx=[(8, 'riser')]),
 sc('night_swell', 20, '1 7 6 7 4 1 5 1', .78, lead='oboe', src=['sigh', 'ans'], form='period', arp='up', bass='rf', choir=1.0, horn=.8, dbl=('cello', -7), bells=True, harp=.6, fx=[(0, 'impact')], timp=.5),
 sc('stillness', 20, '1w 4a 1w 7 6 7 1w 1w', .22, lead='lowwhistle', src=['dawn', 'tail'], form='sparse', arp='sparse', step=1.0, aoct=1, choir=.5, bells=True, air=1.0, wet=1.5),
 sc('echo_of_the_glen', 16, '1 4 1 1 4 1 4 1', .62, lead='whistle', src=['glen', 'ans'], form='period', arp='roll', bass='rf', choir=.8, bells=True, dbl=('flute', 7), harp=.6, orn=True),
 sc('last_ripple', 16, '1w 1w 7 4a 1 7 4a:2 1w:2', .15, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, aoct=1, bells=True, choir=.4, wet=1.4),
]
SONGS['loch_night'] = song('loch_night', 'Loch Night', 64, 'aeolian', 56, 1404, {'m2': 'sigh', 'm3': 'fall'}, s,
    cum(s, [-4, -3, -2.5, -3, -2, -1, 0, -4, -0.5, -5]), ir=4.8, dark=2800, wet=.72)

# 5. HEATHER AIR ---- E dorian, 92 BPM: walking jig/reel feel, fiddle lead, bodhran, bright flute -----------------------------------
s = [
 sc('over_the_moor', 12, '1w:2 7:2 1w:2 4a:2', .15, bells=True, arp='sparse', step=1.0, aoct=1, air=.8),
 sc('first_steps', 24, TH, .4, lead='whistle', src=['glen', 'ans'], form='period', arp='up', perc={'kind': 'bod', 'from': 4}, bass='rf', harp=.5, orn=True, bells=True),
 sc('heather_reel', 24, '1 7 4 1 6 4 7 1', .6, lead='fiddle', src=['reel', 'lilt'], form='run', arp='broken', bass='pulse', perc='march', dbl=('flute', 7), orn=True),
 sc('jig_in_the_wind', 24, '1 7 6 7 1 4 7 1', .66, lead='flute', src=['lilt', 'reel', 'hop'], form='seq', arp='tern', step=1 / 3, bass='walk', perc='march', orn=True, dbl=('fiddle', 0), ops=['same', 'up2', 'inv', 'oct']),
 sc('the_lull', 24, '6 4 1 5 6 4 1 1', .3, choir=.7, lead='oboe', src=['ans', 'lilt'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, shift=-2, wet=1.3),
 sc('gathering_wind', 16, '1 7 4 1 6 7 4 5', .78, lead='fiddle', src=['reel', 'glen'], form='run', arp='roll', bass='pulse', perc='march', timp=.5, choir=.4, fx=[(8, 'riser')], orn=True),
 sc('the_gathering', 24, TH, .95, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc={'kind': 'taiko', 'every': 2, 'double': True}, choir=.8, horn=.9, dbl=('violin', 7), harp=.8, orn=True, bells=True, fx=[(0, 'impact')]),
 sc('bog_cotton', 24, '4 1 4 5 6 4 1 1', .42, lead='clarinet', src=['lilt', 'hop'], form='sparse', arp='wave', bassp=.5, perc={'kind': 'bod'}, bells=True, shift=5),
 sc('reel_of_the_glen', 24, '1 7 4 1 6 4 7 5', .85, lead='fiddle', src=['glen', 'reel', 'ans'], form='run', arp='broken', bass='walk', perc='march', dbl=('whistle', 0), orn=True, timp=.5, choir=.5),
 sc('homeward', 24, TH, 1.0, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc={'kind': 'taiko', 'every': 1, 'double': True}, choir=1.0, horn=1.0, dbl=('violin', 7), harp=.9, orn=True, bells=True, shift=2, fx=[(0, 'impact')]),
 sc('peat_smoke', 24, '1w 1w 7 4a 1 7 4a:2 1w:2', .24, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, aoct=1, choir=.4, bells=True, wet=1.2),
]
SONGS['heather_air'] = song('heather_air', 'Heather Air', 64, 'dorian', 92, 1505, {'m2': 'reel', 'm3': 'lilt'}, s,
    cum(s, [-4, -2.5, -1, -0.5, -4, -1, 0.5, -3, 0, 0.5, -5]), ir=3.2, dark=3600, wet=.55)

# 6. UNDER THE GLEN ---- B aeolian, 54 BPM: the hill hollow, low strings, bassoon, taiko heartbeat, choir --------------------------
s = [
 sc('beneath_the_turf', 14, '1w:2 7:2 6:2 7:2 1w:2 4a:2 1w:2', .12, bells=True, arp='sparse', step=1.0, aoct=1, air=1.0, wet=1.4),
 sc('root_and_stone', 16, '1 7 6 7 1 4 7 1', .3, lead='bassoon', src=['stone', 'ember'], form='sparse', arp='pedal', bassp=.7, bells=True, perc={'kind': 'heart'}),
 sc('the_glen_below', 16, '1 4 1 1 4 1 4 1', .42, lead='lowwhistle', src=['glen', 'ans'], form='period', arp='up', bassp=.7, harp=.5, bells=True),
 sc('hollow_hill', 16, '6 7 1 3 6 7 1 5', .45, choir=.9, lead='cello', src=['ember', 'stone'], form='air', phrase=16, arp='sparse', step=1.0, bassp=.8, perc={'kind': 'taiko', 'every': 4}),
 sc('lanterns', 16, '1 6 3 7 1 6 7 5', .55, lead='oboe', src=['ember', 'stone'], form='seq', arp='wave', bass='rf', choir=.6, bells=True, perc={'kind': 'heart'}, mode='dorian'),
 sc('the_door_opens', 14, '1 7 4 1', .66, lead='cello', src=['stone', 'glen'], form='run', arp='roll', choir=.8, horn=.7, bells=True, timp=.6, perc={'kind': 'taiko', 'every': 2}, fx=[(6, 'riser')]),
 sc('under_tutti', 16, '1 7 6 7 4 1 5 1', .88, lead='horn', src=['glen', 'ans'], form='period', arp='up', bass='rf', choir=1.0, horn=.9, dbl=('cello', -7), harp=.7, bells=True, perc={'kind': 'taiko', 'every': 2, 'double': True}, fx=[(0, 'impact')]),
 sc('seams_of_silver', 16, '1w 4a 1w 7 6 7 1w 1w', .3, lead='lowwhistle', src=['dawn', 'tail'], form='sparse', arp='sparse', step=1.0, choir=.6, bells=True, air=.9, wet=1.5),
 sc('roots_remember', 16, '1 4 1 1 4 1 4 1', .7, lead='whistle', src=['glen', 'ans'], form='period', arp='roll', bass='rf', choir=.9, bells=True, dbl=('flute', 7), orn=True, harp=.6, perc={'kind': 'heart'}),
 sc('far_below', 16, '1 7 6 7 4 1 5 1', .9, lead='horn', src=['stone', 'glen'], form='seq', arp='up', bass='rf', choir=1.0, horn=.9, bells=True, perc={'kind': 'taiko', 'every': 2, 'double': True}, shift=-2, fx=[(0, 'impact')]),
 sc('earth_settles', 16, '1w 1w 7 4a 1 7 4a:2 1w:2', .14, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, choir=.5, bells=True, wet=1.4),
]
SONGS['under_the_glen'] = song('under_the_glen', 'Under the Glen', 59, 'aeolian', 54, 1606, {'m2': 'stone', 'm3': 'ember'}, s,
    cum(s, [-4, -3, -2, -2.5, -1.5, -1, 0.5, -3.5, -0.5, 0, -5]), ir=4.6, dark=2700, wet=.7)

# 7. OLD PINE ---- C lydian, 76 BPM: woodland, flute/clarinet/oboe, warm horns, tern arps -----------------------------------------
s = [
 sc('resin_and_light', 12, '1w:2 5:2 1w:2 2:2', .14, bells=True, arp='sparse', step=1.0, aoct=1, air=.9),
 sc('first_pines', 24, '1 2 1 5 1 2 6 5', .34, lead='flute', src=['bow', 'pivot'], form='sparse', arp='tern2', step=1 / 3, harp=.5, bells=True),
 sc('the_glen_among_trees', 24, '1 5 1 1 5 1 5 1', .5, lead='clarinet', src=['glen', 'ans'], form='period', arp='up', bass='rf', bassp=.5, harp=.5, bells=True, orn=False),
 sc('needle_floor', 20, '6 5 1 2 6 5 1 1', .45, lead='oboe', src=['pivot', 'bow'], form='seq', arp='tern', step=1 / 3, bassp=.5, bells=True, choir=.4),
 sc('wind_through_boughs', 16, '1 2 1 5 1 2 6 5', .66, lead='flute', src=['bow', 'glen'], form='run', arp='broken', bass='pulse', dbl=('clarinet', -7), choir=.4, fx=[(8, 'riser')]),
 sc('canopy_opens', 24, '1 5 1 1 5 1 5 1', .88, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', choir=.8, horn=.9, dbl=('violin', 7), harp=.8, bells=True, perc={'kind': 'bod'}, fx=[(0, 'impact')]),
 sc('moss', 16, '4 1 4 5 6 4 1 1', .3, lead='bassoon', src=['pivot', 'bow'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, bells=True, shift=5, wet=1.2),
 sc('old_growth', 24, '1 2 1 5 1 2 6 5', .72, lead='oboe', src=['bow', 'pivot', 'glen'], form='seq', arp='roll', bass='walk', choir=.6, horn=.6, dbl=('flute', 7), bells=True, perc={'kind': 'bod'}),
 sc('the_gathering_boughs', 24, '1 5 1 1 5 1 5 1', 1.0, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', choir=1.0, horn=1.0, dbl=('violin', 7), harp=.9, orn=True, bells=True, perc={'kind': 'taiko', 'every': 2, 'double': True}, shift=2, fx=[(0, 'impact')]),
 sc('amber_dusk', 16, '1w 1w 5 2a 1 5 2a:2 1w:2', .2, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, aoct=1, choir=.5, bells=True, wet=1.3),
]
SONGS['old_pine'] = song('old_pine', 'Old Pine', 60, 'lydian', 76, 1707, {'m2': 'bow', 'm3': 'pivot'}, s,
    cum(s, [-4, -2.5, -1.5, -2.5, -1, 0.5, -3.5, -1, 0.5, -5]), ir=3.8, dark=3200, wet=.6)

# 8. SKYE EMBERS ---- G dorian, 66 BPM: slow fiddle air, cello, glowing horns, bodhran, harp -----------------------------------
s = [
 sc('last_of_the_light', 12, '1w:2 7:2 1w:2 4a:2', .14, bells=True, arp='sparse', step=1.0, aoct=1, air=.9, wet=1.2),
 sc('first_embers', 20, '1 7 4 1 6 4 7 1', .3, lead='fiddle', src=['ember', 'tide'], form='air', phrase=8, arp='wave', harp=.5, bells=True),
 sc('the_glen_by_firelight', 24, TH, .46, lead='lowwhistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', bassp=.5, perc={'kind': 'bod', 'from': 8}, harp=.5, bells=True),
 sc('cello_in_the_dark', 20, '6 4 1 7 6 4 1 5', .42, lead='cello', src=['tide', 'ember'], form='seq', arp='tern', step=1 / 3, bassp=.5, choir=.4, bells=True),
 sc('sparks', 16, '1 7 4 1 6 7 4 5', .66, lead='fiddle', src=['ember', 'glen'], form='run', arp='broken', bass='pulse', perc='march', dbl=('flute', 7), orn=True, fx=[(8, 'riser')]),
 sc('hearth_tutti', 24, TH, .9, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', choir=.8, horn=.9, dbl=('violin', 7), harp=.8, orn=True, bells=True, perc={'kind': 'taiko', 'every': 2, 'double': True}, fx=[(0, 'impact')]),
 sc('ash', 16, '1 6 4 5 1 6 4 1', .28, lead='oboe', src=['tide', 'tail'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, choir=.7, shift=-2, wet=1.4),
 sc('red_horizon', 24, '1 7 6 7 4 1 5 5', .74, lead='fiddle', src=['ember', 'tide', 'glen'], form='seq', arp='roll', bass='walk', perc={'kind': 'bod'}, choir=.6, horn=.6, dbl=('cello', -7), orn=True, bells=True),
 sc('embers_glow_bright', 24, TH, 1.0, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', choir=1.0, horn=1.0, dbl=('violin', 7), harp=.9, orn=True, bells=True, perc={'kind': 'taiko', 'every': 1, 'double': True}, shift=2, fx=[(0, 'impact')]),
 sc('banked_fire', 16, '1w 1w 7 4a 1 7 4a:2 1w:2', .2, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, aoct=1, choir=.5, bells=True, wet=1.3),
]
SONGS['skye_embers'] = song('skye_embers', 'Skye Embers', 67, 'dorian', 66, 1808, {'m2': 'ember', 'm3': 'tide'}, s,
    cum(s, [-4, -3, -1.5, -2.5, -1, 0.5, -3.5, -1, 0.5, -5]), ir=4.0, dark=3000, wet=.64)

# 9. STONE AND PEAT ---- A aeolian, 88 BPM: weighty, bassoon/trombone/horn/cello, taiko, marching drive -------------------------
s = [
 sc('cold_stone', 12, '1w:2 7:2 6:2 7:2', .16, bells=True, arp='sparse', step=1.0, bassp=.8, air=1.0, wet=1.2, perc={'kind': 'heart'}),
 sc('the_cairn_path', 24, '1 7 6 7 1 4 7 1', .4, lead='bassoon', src=['stone', 'hop'], form='sparse', arp='pedal', bass='rf', bassp=.7, perc={'kind': 'march', 'from': 4}, bells=True),
 sc('the_glen_in_stone', 24, '1 4 1 1 4 1 4 1', .55, lead='lowwhistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc='march', harp=.5, bells=True),
 sc('peat_cutters', 20, '1 6 3 7 1 6 7 5', .65, lead='horn', src=['stone', 'hop'], form='seq', arp='broken', bass='pulse', perc='march', dbl=('cello', 0), choir=.4),
 sc('mist_on_the_moor', 24, '6 4 1 5 6 4 1 1', .3, choir=.8, lead='oboe', src=['ans', 'tail'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, shift=-2, wet=1.4),
 sc('uphill', 16, '1 7 6 7 1 4 7 5', .78, lead='fiddle', src=['hop', 'stone'], form='run', arp='roll', bass='walk', perc='march', timp=.6, choir=.5, orn=True, fx=[(8, 'riser')]),
 sc('summit_cairn', 24, '1 4 1 1 4 1 4 1', .96, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc={'kind': 'taiko', 'every': 1, 'double': True}, choir=.9, horn=1.0, dbl=('violin', 7), harp=.8, orn=True, bells=True, fx=[(0, 'impact')]),
 sc('wind_over_stone', 24, '4 1 4 5 6 4 1 1', .32, lead='bassoon', src=['stone', 'hop'], form='air', phrase=16, arp='sparse', step=1.0, bassp=.7, bells=True, shift=5, wet=1.3),
 sc('the_long_descent', 24, '1 7 6 7 4 1 5 1', .7, lead='horn', src=['stone', 'glen', 'hop'], form='seq', arp='tern', step=1 / 3, bass='rf', perc='march', choir=.6, dbl=('cello', -7), orn=True, timp=.5),
 sc('stone_remembers', 24, '1 4 1 1 4 1 4 1', 1.0, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc={'kind': 'taiko', 'every': 1, 'double': True}, choir=1.0, horn=1.0, dbl=('violin', 7), harp=.9, orn=True, bells=True, shift=2, fx=[(0, 'impact')]),
 sc('peat_embers', 16, '1w 1w 7 4a 1 7 4a:2 1w:2', .18, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, choir=.5, bells=True, wet=1.3),
]
SONGS['stone_and_peat'] = song('stone_and_peat', 'Stone and Peat', 57, 'aeolian', 88, 1909, {'m2': 'stone', 'm3': 'hop'}, s,
    cum(s, [-4, -2.5, -1.5, -1, -4, -0.5, 0.5, -3.5, -0.5, 0.5, -5]), ir=3.6, dark=3000, wet=.58)

# 10. CAIRN ---- D ionian, 96 BPM: marching ascent, whistle & fiddle, rising key lifts, huge finale ------------------------------
s = [
 sc('first_stone', 12, '1w:2 5:2 1w:2 4a:2', .16, bells=True, arp='sparse', step=1.0, aoct=1, air=.8),
 sc('trail', 24, '1 5 4 1 1 5 4 5', .4, lead='flute', src=['cairn', 'climb'], form='period', arp='up', perc={'kind': 'bod', 'from': 4}, bass='rf', harp=.5, bells=True),
 sc('the_glen_climbs', 24, '1 4 1 1 4 1 4 1', .6, lead='whistle', src=['glen', 'ans'], form='period', arp='roll', bass='rf', perc='march', harp=.5, orn=True, bells=True, mode='mixolydian'),
 sc('switchbacks', 24, '1 5 6 4 1 5 4 5', .7, lead='fiddle', src=['cairn', 'climb', 'glen'], form='run', arp='broken', bass='pulse', perc='march', dbl=('flute', 7), orn=True),
 sc('rest_at_the_wall', 24, '6 4 1 5 6 4 1 1', .3, choir=.7, lead='oboe', src=['ans', 'tail'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, shift=-2, wet=1.3),
 sc('scree', 24, '1 5 4 1 6 5 4 5', .8, lead='fiddle', src=['cairn', 'glen'], form='run', arp='roll', bass='walk', perc='march', timp=.5, choir=.4, orn=True, fx=[(8, 'riser')]),
 sc('top_of_the_hill', 24, '1 4 1 1 4 1 4 1', .96, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc={'kind': 'taiko', 'every': 1, 'double': True}, choir=.9, horn=1.0, dbl=('violin', 7), harp=.8, orn=True, bells=True, fx=[(0, 'impact')], mode='mixolydian'),
 sc('view_across', 24, '4 1 4 5 6 4 1 1', .34, lead='cello', src=['cairn', 'climb'], form='sparse', arp='wave', bassp=.6, bells=True, shift=5, choir=.5),
 sc('second_summit', 24, '1 5 4 1 1 5 4 5', .9, lead='whistle', src=['cairn', 'glen', 'climb'], form='seq', arp='up', bass='rf', perc='march', choir=.8, horn=.9, dbl=('fiddle', 0), orn=True, bells=True, shift=2, timp=.6),
 sc('cairn_of_cairns', 24, '1 4 1 1 4 1 4 1', 1.0, lead='whistle', src=['glen', 'ans'], form='period', arp='up', bass='rf', perc={'kind': 'taiko', 'every': 1, 'double': True}, choir=1.0, horn=1.0, dbl=('violin', 7), harp=.9, orn=True, bells=True, shift=4, fx=[(0, 'impact')], mode='mixolydian'),
 sc('wind_at_the_top', 24, '1w 1w 5 4a 1 5 4a:2 1w:2', .18, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, aoct=1, choir=.5, bells=True, wet=1.3),
]
SONGS['cairn'] = song('cairn', 'Cairn', 62, 'ionian', 96, 2010, {'m2': 'cairn', 'm3': 'climb'}, s,
    cum(s, [-4, -2.5, -1, -0.5, -4, -0.5, 0.5, -3.5, 0, 0.5, -5]), ir=3.2, dark=3700, wet=.55)

# 11. EMBER SEA ---- A lydian, 48 BPM: vast and slow; choir, strings, horns, timpani swells, deep drones ----------------------
s = [
 sc('swell_far_out', 12, '1w:2 2:2 1w:2 5:2 1w:2 2:2 1w:2', .14, bells=True, arp='sparse', step=1.0, aoct=1, air=1.0, wet=1.6, choir=.5),
 sc('long_water', 16, '1 2 1 5 1 2 6 5', .3, lead='lowwhistle', src=['tide', 'dawn'], form='air', phrase=8, arp='wave', step=1.0, harp=.5, choir=.7, bells=True),
 sc('the_glen_over_the_sea', 16, '1 5 1 1 5 1 5 1', .42, lead='lowwhistle', src=['glen', 'ans'], form='period', arp='up', step=1.0, bassp=.6, choir=.7, bells=True, harp=.5),
 sc('under_the_swell', 12, '6 5 1 2 6 5 1 1', .4, lead='oboe', src=['tide', 'ember'], form='sparse', arp='tern', step=1 / 3, choir=.9, bassp=.7, bells=True, perc={'kind': 'heart'}),
 sc('tide_turns', 16, '1 2 1 5 1 2 6 5', .62, lead='horn', src=['tide', 'glen'], form='run', arp='roll', step=1.0, bass='rf', choir=1.0, bells=True, timp=.7, fx=[(6, 'riser')]),
 sc('ember_sea_tutti', 16, '1 5 1 1 5 1 5 1', .94, lead='whistle', src=['glen', 'ans'], form='period', arp='up', step=1.0, bass='rf', choir=1.0, horn=1.0, dbl=('violin', 7), harp=.8, orn=True, bells=True, perc={'kind': 'taiko', 'every': 2, 'double': True}, fx=[(0, 'impact')]),
 sc('glass_calm', 12, '4 1 4 5 6 4 1 1', .24, lead='lowwhistle', src=['dawn', 'tail'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, choir=.8, shift=-2, wet=1.7, bells=True),
 sc('far_lights', 16, '1 2 1 5 1 2 6 5', .7, lead='oboe', src=['tide', 'dawn', 'glen'], form='seq', arp='roll', step=1.0, bass='rf', choir=1.0, horn=.8, dbl=('cello', -7), bells=True, timp=.6, perc={'kind': 'heart'}),
 sc('the_whole_sea_burns', 16, '1 5 1 1 5 1 5 1', 1.0, lead='whistle', src=['glen', 'ans'], form='period', arp='up', step=1.0, bass='rf', choir=1.0, horn=1.0, dbl=('violin', 7), harp=.9, orn=True, bells=True, perc={'kind': 'taiko', 'every': 1, 'double': True}, shift=2, fx=[(0, 'impact')]),
 sc('slack_water', 12, '1w 1w 5 2a 1 5 2a:2 1w:2', .14, lead='lowwhistle', src=['head', 'tail'], form='head', arp='sparse', step=1.0, choir=.6, bells=True, wet=1.6, air=.9),
]
SONGS['ember_sea'] = song('ember_sea', 'Ember Sea', 57, 'lydian', 48, 2111, {'m2': 'tide', 'm3': 'dawn'}, s,
    cum(s, [-4, -3, -2, -3, -1.5, 0.5, -3.5, -1, 0.5, -5]), ir=5.4, dark=2800, wet=.78)

# ================================================================================================
# CAVE PIECES - beatless, ethereal, liminal (breathy wordless voice, glass bells, deep drone, vast reverb). ~7-8 min each.
def cave(id_, title, root, mode, bpm, seed, mot, secs, vals, **kw):
    return song(id_, title, root, mode, bpm, seed, mot, secs, cum(secs, vals), lufs=-17.0, tilt=0.8, **kw)

s = [
 sc('threshold', 12, '1w:4 1w:4 7:4', .10, bells=True, arp='sparse', step=1.0, aoct=1, air=1.0, wet=1.8, choir=.35, pad=.2),
 sc('glass_forms', 20, '1 7 4 1', .24, lead='voice', src=['dawn', 'sigh'], form='sparse', phrase=16, arp='sparse', step=1.0, aoct=1, choir=.7, bells=True, wet=1.8, air=.9, pad=.3),
 sc('crystal_choir', 24, '1 2 1 5 1 2 6 5', .34, lead='voice', src=['tide', 'fall'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, choir=1.0, bells=True, wet=1.9, pad=.4),
 sc('refraction', 16, '4a 1 5 1', .3, lead='voice', src=['dawn', 'tail'], form='sparse', phrase=16, arp='wave', step=1.0, aoct=1, choir=.8, bells=True, wet=1.8, shift=-2, pad=.3),
 sc('light_through_ice', 24, '1 2 1 5 1 2 6 5', .46, lead='voice', src=['sigh', 'tide'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, choir=1.0, bells=True, wet=1.9, horn=.0, pad=.5, fx=[(0, 'impact')]),
 sc('settling_dust', 16, '1w:4 1w:4 5:4 1w:4', .14, bells=True, arp='sparse', step=1.0, aoct=1, air=1.0, wet=2.0, choir=.45, pad=.2),
]
SONGS['cave_blue'] = cave('cave_blue', 'Glasswater', 64, 'lydian', 50, 3101, {'m2': 'dawn', 'm3': 'sigh'}, s, [-6, -4, -2.5, -3.5, -1, -6], ir=6.5, dark=3000, wet=.9)

s = [
 sc('descent', 12, '1w:4 1w:4 2:4', .10, bells=True, arp='sparse', step=1.0, aoct=0, air=1.0, wet=1.8, choir=.45, pad=.25),
 sc('violet_air', 20, '1 2 1 7', .24, lead='voice', src=['sigh', 'fall'], form='sparse', phrase=16, arp='sparse', step=1.0, choir=.8, bells=True, wet=1.8, pad=.35),
 sc('amethyst_choir', 24, '1 2 7 1 1 2 6 7', .36, lead='voice', src=['fall', 'ember'], form='air', phrase=16, arp='pedal', step=2.0, choir=1.0, bells=True, wet=1.9, pad=.45, bassp=.7),
 sc('hollow_below', 16, '1w:4 6:4 7:4 1w:4', .28, lead='cello', src=['stone', 'sigh'], form='sparse', phrase=16, arp='sparse', step=1.0, choir=.9, bells=True, wet=2.0, pad=.35, bassp=.8),
 sc('violet_swell', 24, '1 2 7 1 1 2 6 7', .5, lead='voice', src=['sigh', 'fall'], form='air', phrase=16, arp='sparse', step=1.0, choir=1.0, bells=True, wet=2.0, pad=.55, bassp=.8, fx=[(0, 'impact')]),
 sc('quiet_stone', 16, '1w:4 1w:4 2:4 1w:4', .12, bells=True, arp='sparse', step=1.0, air=1.0, wet=2.1, choir=.5, pad=.2),
]
SONGS['cave_purple'] = cave('cave_purple', 'Violet Hollow', 61, 'phrygian', 48, 3202, {'m2': 'sigh', 'm3': 'fall'}, s, [-6, -4, -2.5, -3.5, -1, -6], ir=7.0, dark=2600, wet=.95)

s = [
 sc('dripstone', 12, '1w:4 1w:4 7:4', .10, bells=True, arp='sparse', step=1.0, air=1.0, wet=1.8, choir=.3, pad=.2),
 sc('lantern_light', 20, '1 7 6 7', .22, lead='bassoon', src=['stone', 'ember'], form='sparse', phrase=16, arp='sparse', step=1.0, bassp=.8, bells=True, wet=1.8, choir=.5, pad=.3),
 sc('long_gallery', 24, '1 4 1 7 1 4 7 1', .34, lead='lowwhistle', src=['ember', 'sigh'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, choir=.8, bells=True, wet=1.9, pad=.4, bassp=.7),
 sc('underground_river', 16, '6 7 1 5', .3, lead='oboe', src=['sigh', 'tail'], form='sparse', phrase=16, arp='wave', step=1.0, aoct=1, choir=.7, bells=True, wet=1.9, pad=.4),
 sc('the_big_dark', 24, '1 4 1 7 1 4 7 1', .46, lead='cello', src=['ember', 'stone'], form='air', phrase=16, arp='sparse', step=1.0, choir=1.0, bells=True, wet=2.0, pad=.55, bassp=.9, horn=.4, fx=[(0, 'impact')]),
 sc('seep', 16, '1w:4 1w:4 7:4 1w:4', .12, bells=True, arp='sparse', step=1.0, air=1.0, wet=2.1, choir=.4, pad=.2),
]
SONGS['cave_deep'] = cave('cave_deep', 'Deep Lantern', 59, 'aeolian', 48, 3303, {'m2': 'stone', 'm3': 'ember'}, s, [-6, -4, -2.5, -3.5, -1, -6], ir=6.8, dark=2500, wet=.9)

s = [
 sc('gate_of_gold', 14, '1w:4 5:4 1w:4 2:2', .12, bells=True, arp='sparse', step=1.0, aoct=1, air=.9, wet=1.8, choir=.5, pad=.25),
 sc('inner_light', 20, '1 2 1 5', .3, lead='voice', src=['dawn', 'tide'], form='sparse', phrase=16, arp='wave', step=1.0, aoct=1, choir=.9, bells=True, wet=1.8, pad=.4, harp=.0),
 sc('the_glen_remembered', 24, '1 5 1 1 5 1 5 1', .4, lead='voice', src=['glen', 'ans'], form='period', phrase=8, arp='sparse', step=1.0, aoct=1, choir=1.0, bells=True, wet=1.8, pad=.5),
 sc('hall_of_voices', 20, '1 2 1 5 1 2 6 5', .5, lead='voice', src=['tide', 'dawn'], form='air', phrase=16, arp='sparse', step=1.0, aoct=1, choir=1.0, bells=True, wet=1.9, pad=.55, horn=.5, bassp=.6),
 sc('sun_below_the_world', 24, '1 5 1 1 5 1 5 1', .62, lead='flute', src=['glen', 'ans'], form='period', phrase=8, arp='up', step=1.0, aoct=1, choir=1.0, bells=True, wet=1.9, pad=.7, horn=.8, bassp=.7, dbl=('voice', 0), fx=[(0, 'impact')]),
 sc('amber_dust', 16, '1w:4 1w:4 5:4 1w:4', .14, bells=True, arp='sparse', step=1.0, aoct=1, air=1.0, wet=2.0, choir=.5, pad=.2),
]
SONGS['cave_agartha'] = cave('cave_agartha', 'Agartha Light', 65, 'lydian', 50, 3404, {'m2': 'dawn', 'm3': 'tide'}, s, [-6, -4, -3, -2, 0, -6], ir=7.0, dark=3200, wet=.95)

s = [
 sc('cinder_fall', 14, '1w:4 1w:4 2:4', .12, bells=True, arp='sparse', step=1.0, aoct=0, air=1.0, wet=1.9, choir=.35, pad=.3, bassp=.6),
 sc('ash_wind', 20, '1 2 1 7', .24, lead='bassoon', src=['ember', 'fall'], form='sparse', phrase=16, arp='sparse', step=2.0, aoct=0, choir=.6, bells=True, wet=1.9, pad=.4, bassp=.9),
 sc('furnace_hall', 24, '1 2 7 1 1 2 6 7', .38, lead='cello', src=['stone', 'ember'], form='air', phrase=16, arp='pedal', step=2.0, choir=.9, bells=True, wet=2.0, pad=.5, bassp=1.0, horn=.5),
 sc('molten_dark', 20, '1w:4 6:4 7:4 1w:4', .3, lead='lowwhistle', src=['fall', 'sigh'], form='sparse', phrase=16, arp='sparse', step=1.0, choir=.8, bells=True, wet=2.0, pad=.45, bassp=.9),
 sc('the_long_burn', 24, '1 2 7 1 1 2 6 7', .5, lead='cello', src=['ember', 'fall'], form='air', phrase=16, arp='sparse', step=1.0, choir=1.0, bells=True, wet=2.1, pad=.6, bassp=1.0, horn=.6, fx=[(0, 'impact')]),
 sc('embers_cooling', 16, '1w:4 1w:4 2:4 1w:4', .12, bells=True, arp='sparse', step=1.0, air=1.0, wet=2.1, choir=.4, pad=.25),
]
SONGS['cave_hell'] = cave('cave_hell', 'Ember Hollow', 62, 'phrygian', 46, 3505, {'m2': 'ember', 'm3': 'fall'}, s, [-6, -4, -2.5, -3.5, -1, -6], ir=7.2, dark=2300, wet=.95)
