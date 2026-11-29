"""The 11 main mixes: sources (disjoint supports), pace, keys, and arrangement shapes (all different)."""
def B(role, dur, e, src=None, over=None, **kw):
    d = dict(role=role, dur=dur, e=e)
    if src: d['src'] = src
    if over: d['over'] = over
    d.update(kw); return d
MIXES = {}
def M(sid, **kw): MIXES[sid] = dict(kw)

# 1 -- THE LAUNCH SONG. menu_theme + the six sources it was remixed from. Glen-theme spine (allowed here: this IS the loading song).
M('menu_theme', num=1, title='Glencraft Theme', lead='menu_theme', supports=['glencraft_theme_extended', 'the_glen_opens', 'old_pine', 'glen_dawn'],
  pace=1.0, bpm=72, xf=7.0, target=-14.0, seed=11, width=1.12, sat=0.25, mb=0.9,
  shape=[B('intro', 45, .12, src='the_glen_opens'), B('groove', 60, .45, src='menu_theme'), B('build', 24, .6, src='glencraft_theme_extended'), B('peak', 70, .85, src='menu_theme', over='the_glen_opens', over_gain=.35),
         B('break', 50, .2, src='glencraft_theme_extended'), B('groove', 55, .55, src='old_pine'), B('peak', 80, .9, src='glencraft_theme_extended', over='menu_theme', over_gain=.4),
         B('break', 40, .25, src='the_glen_opens'), B('groove', 60, .6, src='glen_dawn'), B('peak', 75, .95, src='menu_theme', over='glencraft_theme_extended', over_gain=.4), B('outro', 80, .1, src='glencraft_theme_extended')])
# 2 -- chilled drift. slow burn, long intro, gentle peaks.
M('highland_mist', num=2, title='Highland Mist', lead='highland_mist', supports=['still_water', 'down_among_the_reeds', 'choir_of_the_hollow'],
  pace=0.93, bpm=62, xf=8.0, target=-15.0, seed=21, width=1.1, sat=0.2, mb=0.7, alpha=0.7,
  shape=[B('intro', 80, .12, src='choir_of_the_hollow'), B('groove', 60, .4, src='highland_mist'), B('break', 45, .2, src='still_water'), B('groove', 60, .55, src='highland_mist'),
         B('peak', 70, .85, src='highland_mist', over='still_water', over_gain=.4), B('break', 40, .25, src='down_among_the_reeds'), B('groove', 55, .5, src='down_among_the_reeds'),
         B('peak', 60, .8, src='highland_mist', over='choir_of_the_hollow', over_gain=.35), B('outro', 75, .1, src='highland_mist')])
# 3 -- uplifting morning: two big lifts, bright.
M('glen_dawn', num=3, title='Glen Dawn', lead='glen_dawn', supports=['heather_road', 'midday_glen', 'open_sketch'],
  pace=1.07, bpm=90, xf=6.0, target=-13.0, seed=31, width=1.18, sat=0.3, mb=1.0, impact=1.2,
  shape=[B('intro', 40, .15, src='open_sketch'), B('build', 28, .5, src='glen_dawn'), B('peak', 65, .85, src='glen_dawn', over='heather_road', over_gain=.4), B('groove', 50, .55, src='midday_glen'),
         B('break', 40, .2, src='heather_road'), B('build', 24, .55, src='open_sketch'), B('peak', 70, .9, src='midday_glen', over='glen_dawn', over_gain=.4), B('groove', 55, .6, src='heather_road'),
         B('peak', 55, .8, src='glen_dawn', over='open_sketch', over_gain=.4), B('outro', 70, .1, src='glen_dawn')])
# 4 -- night, beatless-ish, starts deep and rises slowly; long single arc.
M('loch_night', num=4, title='Loch Night', lead='loch_night', supports=['owl_hour', 'watcher_on_the_ridge', 'white_pass', 'purple_chamber'],
  pace=0.9, bpm=56, xf=9.0, target=-15.0, seed=41, width=1.15, sat=0.15, mb=0.6, alpha=0.65,
  shape=[B('intro', 70, .1, src='purple_chamber'), B('groove', 55, .3, src='owl_hour'), B('groove', 60, .45, src='loch_night'), B('break', 45, .2, src='white_pass'),
         B('groove', 55, .5, src='watcher_on_the_ridge'), B('peak', 80, .9, src='loch_night', over='owl_hour', over_gain=.4), B('break', 50, .2, src='purple_chamber'),
         B('groove', 50, .5, src='white_pass'), B('outro', 80, .1, src='loch_night')])
# 5 -- jig energy with the pop cue: wave shape (short blocks, frequent lifts).
M('heather_air', num=5, title='Heather Air', lead='heather_air', supports=['starlight_show', 'pine_shelter', 'drove_road', 'moor_light'],
  pace=1.1, bpm=100, xf=5.0, target=-12.5, seed=51, width=1.2, sat=0.35, mb=1.0, impact=1.3,
  shape=[B('intro', 30, .2, src='moor_light'), B('groove', 40, .5, src='heather_air'), B('build', 20, .6, src='drove_road'), B('peak', 50, .85, src='starlight_show', over='heather_air', over_gain=.4),
         B('break', 30, .25, src='pine_shelter'), B('groove', 40, .55, src='drove_road'), B('build', 20, .65, src='heather_air'), B('peak', 55, .9, src='heather_air', over='drove_road', over_gain=.4),
         B('groove', 40, .5, src='pine_shelter'), B('break', 30, .2, src='moor_light'), B('build', 20, .6, src='starlight_show'), B('peak', 60, .95, src='starlight_show', over='pine_shelter', over_gain=.35),
         B('outro', 60, .1, src='heather_air')])
# 6 -- dark and deep: inverted shape. starts big, descends into the hollow, one late surge.
M('under_the_glen', num=6, title='Under the Glen', lead='under_the_glen', supports=['ash_line', 'northern_quiet', 'long_sand', 'stone_memory'],
  pace=0.92, bpm=54, xf=8.0, target=-15.0, seed=61, width=1.15, sat=0.3, mb=0.8, alpha=0.7,
  shape=[B('peak', 45, .8, src='under_the_glen'), B('groove', 55, .5, src='ash_line'), B('break', 55, .2, src='stone_memory'), B('groove', 60, .45, src='northern_quiet'),
         B('break', 50, .15, src='under_the_glen'), B('build', 30, .55, src='long_sand'), B('peak', 70, .9, src='under_the_glen', over='ash_line', over_gain=.4), B('groove', 50, .5, src='long_sand'),
         B('outro', 85, .1, src='stone_memory')])
# 7 -- woodland, steady; three equal arcs.
M('old_pine', num=7, title='Old Pine', lead='old_pine', lead_semis=-3, supports=['bothy_smoke', 'ridge_wind', 'last_light'],
  pace=1.0, bpm=76, xf=7.0, target=-14.0, seed=71, width=1.12, sat=0.25, mb=0.9,
  shape=[B('intro', 45, .15, src='bothy_smoke'), B('groove', 55, .5, src='old_pine'), B('peak', 50, .8, src='ridge_wind', over='old_pine', over_gain=.35), B('break', 40, .2, src='last_light'),
         B('groove', 55, .5, src='bothy_smoke'), B('peak', 60, .85, src='old_pine', over='last_light', over_gain=.4), B('break', 35, .25, src='ridge_wind'),
         B('groove', 55, .55, src='last_light'), B('peak', 55, .8, src='old_pine', over='bothy_smoke', over_gain=.4), B('outro', 70, .1, src='old_pine')])
# 8 -- warm embers; question-and-answer between two voices, slow.
M('skye_embers', num=8, title='Skye Embers', lead='skye_embers', lead_semis=2, supports=['peat_fire', 'watcher_on_the_ridge', 'inner_sun', 'red_horizon'],
  pace=0.95, bpm=66, xf=7.0, target=-14.0, seed=81, width=1.14, sat=0.28, mb=0.85,
  shape=[B('intro', 55, .12, src='inner_sun'), B('groove', 45, .45, src='skye_embers'), B('groove', 45, .45, src='peat_fire'), B('peak', 55, .8, src='skye_embers', over='peat_fire', over_gain=.4),
         B('break', 45, .2, src='red_horizon'), B('groove', 45, .5, src='watcher_on_the_ridge'), B('groove', 45, .5, src='skye_embers'), B('peak', 65, .9, src='peat_fire', over='skye_embers', over_gain=.4),
         B('break', 35, .2, src='inner_sun'), B('outro', 75, .1, src='skye_embers')])
# 9 -- driving: sustained plateau; heavy sources.
M('stone_and_peat', num=9, title='Stone and Peat', lead='stone_and_peat', lead_semis=2, supports=['claymore', 'boss_of_the_glen', 'crystal_hunt', 'hardcore_remix'],
  pace=1.1, bpm=104, xf=4.0, target=-11.0, seed=91, width=1.22, sat=0.45, mb=1.2, impact=1.6,
  shape=[B('intro', 30, .2, src='crystal_hunt'), B('build', 24, .55, src='stone_and_peat'), B('peak', 70, .85, src='stone_and_peat', over='claymore', over_gain=.4), B('groove', 45, .6, src='claymore'),
         B('build', 20, .7, src='boss_of_the_glen'), B('peak', 75, .95, src='boss_of_the_glen', over='stone_and_peat', over_gain=.4), B('break', 30, .25, src='crystal_hunt'), B('build', 22, .7, src='hardcore_remix'),
         B('peak', 80, .95, src='stone_and_peat', over='crystal_hunt', over_gain=.4), B('groove', 45, .6, src='claymore'), B('outro', 55, .1, src='stone_and_peat')])
# 10 -- festival: Cairn + the 165 BPM album sides slowed to a stride; builds into huge drops.
M('cairn', num=10, title='Cairn', lead='cairn', lead_semis=2, supports=['cairn_flash', 'till_the_hills', 'bounce_the_glen', 'nightcore_loch'],
  pace=1.0, bpm=118, xf=5.0, target=-11.5, seed=101, width=1.25, sat=0.4, mb=1.1, impact=1.5,
  ratio_adj={'cairn_flash': .72, 'till_the_hills': .72, 'bounce_the_glen': .72, 'nightcore_loch': .72},
  shape=[B('intro', 35, .15, src='cairn'), B('build', 25, .55, src='till_the_hills'), B('peak', 65, .85, src='cairn_flash', over='cairn', over_gain=.4), B('break', 35, .25, src='cairn'),
         B('build', 25, .65, src='bounce_the_glen'), B('peak', 70, .95, src='bounce_the_glen', over='cairn_flash', over_gain=.4), B('groove', 45, .5, src='cairn'),
         B('build', 22, .65, src='nightcore_loch'), B('peak', 70, .95, src='till_the_hills', over='cairn', over_gain=.4), B('break', 30, .2, src='nightcore_loch'), B('outro', 55, .1, src='cairn')])
# 11 -- vast ambient; very slow, almost no groove, slow swells.
M('ember_sea', num=11, title='Ember Sea', lead='ember_sea', lead_semis=-2, supports=['ember', 'between_worlds', 'silver_sea', 'desert2'],
  pace=0.88, bpm=48, xf=10.0, target=-16.0, seed=111, width=1.2, sat=0.12, mb=0.5, alpha=0.6,
  shape=[B('intro', 80, .1, src='between_worlds'), B('groove', 60, .35, src='ember_sea'), B('break', 50, .2, src='ember'), B('groove', 60, .45, src='silver_sea'),
         B('peak', 70, .85, src='ember_sea', over='between_worlds', over_gain=.4), B('break', 55, .2, src='desert2'), B('groove', 55, .5, src='ember'),
         B('peak', 55, .8, src='ember_sea', over='silver_sea', over_gain=.35), B('outro', 90, .08, src='ember_sea')])

# ------------------------------------------------------------------ CAVE / NETHER pieces (rebuilt from the game's own cave audio)
CAVES = {}
def cave(sid, num, title, mood, vault, third, dur, extra=None, semis_main=0, lp_main=4500, ratio_orig=0.88, hell=False):
    L = [
     dict(kind='stretch', src=mood, a=0, b=40, at=0, len=230, level=-28, lp=lp_main, rev=.55, fi=30, fo=40, semis=semis_main, seed=1),
     dict(kind='stretch', src=mood, a=0, b=40, at=30, len=330, level=-30, lp=320, rev=.2, fi=40, fo=50, semis=semis_main - 12, seed=2, win=2.2),
     dict(kind='grain', src=vault, stem='perc', a=20, b=140, at=75, len=190, level=-33, density=1.3, rev=.6, fi=25, fo=30, semis_set=(-12, -5, 0, 7), lp=5500),
     dict(kind='orig', src=mood, stem='full', a=0, b=40, at=165, len=60, level=-24, ratio=ratio_orig, rev=.5, fi=12, fo=18, lp=5200, semis=semis_main),
     dict(kind='stretch', src=vault, a=30, b=100, at=190, len=210, level=-26, lp=lp_main + 500, rev=.5, fi=30, fo=35, seed=4),
     dict(kind='grain', src=third, stem='harm', a=40, b=170, at=255, len=170, level=-34, density=1.0, rev=.65, fi=25, fo=30, semis_set=(-12, 0, 7, 12), lp=4800),
     dict(kind='orig', src=vault, stem='harm', a=45, b=135, at=330, len=95, level=-25, ratio=0.92, rev=.55, fi=18, fo=24, lp=5000, hp=90),
     dict(kind='stretch', src=third, a=20, b=80, at=400, len=170, level=-27, lp=lp_main, rev=.55, fi=30, fo=45, seed=7),
     dict(kind='stretch', src=mood, a=0, b=40, at=440, len=dur - 440, level=-27, lp=3800, rev=.6, fi=30, fo=50, semis=semis_main + 7, seed=9, win=2.2),
    ]
    if extra: L += extra
    CAVES[sid] = dict(num=num, title=title, dur=dur, layers=L, mood=mood, vault=vault, third=third, target=-17.0)
cave('cave_blue', 12, 'Glasswater', 'mood_blue', 'blue_vault', 'down_among_the_reeds', 560, lp_main=5200)
cave('cave_purple', 13, 'Violet Hollow', 'mood_purple', 'purple_chamber', 'stone_memory', 585, lp_main=4200, ratio_orig=.85)
cave('cave_deep', 14, 'Deep Lantern', 'under_the_glen', 'below_the_map', 'northern_quiet', 580, lp_main=3600, ratio_orig=.9)
cave('cave_agartha', 15, 'Agartha Light', 'mood_agartha', 'choir_of_the_hollow', 'inner_sun', 590, lp_main=5600, ratio_orig=.9)
cave('cave_hell', 16, 'Ember Hollow', 'ember', 'ash_line', 'red_horizon', 620, lp_main=3000, ratio_orig=.85)
