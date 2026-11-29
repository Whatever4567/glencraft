# Glencraft Main Soundtrack: composition plan and results

11 songs of 10 to 13 minutes plus 5 beatless cave pieces. Every note is composed by `mainost.py` from a hand-tuned modal engine and played through free recorded instruments, then mastered.

## Method
- **Key and mode first**: each song has its own tonic, mode (ionian, dorian, phrygian, lydian, mixolydian, aeolian), tempo and a 10-13 minute form of 10-14 sections.
- **Motifs**: the Glen leitmotif (head, answer, tail) is the spine; each song also grows one or two of its own motifs (`m2`, `m3`) from a 16-motif library, developed by transposition, inversion, augmentation, diminution, fragmentation, retrograde and octave shifts.
- **Form**: sections are 12-24 bars; layers (drone, sub, air, pad, choir, harp arp, bells, lead, second lead, bass, bodhran, taiko, horns, timpani) follow an intensity curve so each song breathes (quiet open, two or three swells, a still middle, a lift, a long close).
- **Instruments**: VSCO-2 Community Edition (CC0) orchestral samples plus FluidR3_GM (MIT) for whistle, flute, oboe, clarinet, bassoon, violin, cello, harp, bodhran, taiko and horns; a synthesised bagpipe drone, air and reverb. No piano, no boop voices.
- **Space**: a synthesised impulse-response reverb (3.8-7.2 s), predelay and close/mid/far buses.
- **Master**: gain arc, 30 Hz high-pass, slow glue compressor, mid/side widening, gentle tilt, 3.5 s fade-in, 10 s fade-out, loudness-normalised to -15 LUFS (caves -17), 4x oversampled true-peak limiter at -1.0 dBTP, Opus 96 kbps OGG.

## Songs

| # | Title | Key | BPM | Duration | LUFS | True peak | Size |
|---|---|---|---|---|---|---|---|
| 1 | Glencraft Theme | D mixolydian | 72 | 12:23 | -15.5 | -1.03 dBTP | 9.2 MB |
| 2 | Highland Mist | D dorian | 64 | 11:25 | -15.0 | -1.22 dBTP | 8.9 MB |
| 3 | Glen Dawn | G mixolydian | 84 | 10:38 | -15.2 | -1.05 dBTP | 8.3 MB |
| 4 | Loch Night | E aeolian | 56 | 12:01 | -15.0 | -1.24 dBTP | 9.4 MB |
| 5 | Heather Air | E dorian | 92 | 10:46 | -15.1 | -1.05 dBTP | 8.3 MB |
| 6 | Under the Glen | B aeolian | 54 | 12:54 | -15.2 | -1.05 dBTP | 9.9 MB |
| 7 | Old Pine | C lydian | 76 | 10:41 | -15.1 | -1.05 dBTP | 8.4 MB |
| 8 | Skye Embers | G dorian | 66 | 12:02 | -15.6 | -1.03 dBTP | 9.3 MB |
| 9 | Stone and Peat | A aeolian | 88 | 10:42 | -15.2 | -1.05 dBTP | 8.2 MB |
| 10 | Cairn | D ionian | 96 | 10:39 | -15.2 | -1.05 dBTP | 8.2 MB |
| 11 | Ember Sea | A lydian | 48 | 12:10 | -15.0 | -1.21 dBTP | 9.0 MB |
| cave | Glasswater | E lydian | 50 | 9:07 | -17.0 | -2.72 dBTP | 7.0 MB |
| cave | Violet Hollow | C# phrygian | 48 | 9:30 | -17.0 | -3.74 dBTP | 7.2 MB |
| cave | Deep Lantern | B aeolian | 48 | 9:30 | -17.0 | -2.58 dBTP | 7.3 MB |
| cave | Agartha Light | F lydian | 50 | 9:36 | -17.0 | -3.79 dBTP | 7.3 MB |
| cave | Ember Hollow | D phrygian | 46 | 10:25 | -17.0 | -2.42 dBTP | 7.9 MB |

### Glencraft Theme (`glencraft_theme`)

- Inspiration / source: Song 1, the launch song. `music/menu_theme.ogg/.mp3` (GLX-MENU1377, 112 s, D mixolydian, ~72 BPM), itself a remix of the_glen_opens, glencraft_theme_extended, highland_mist, glen_dawn, heather_air and old_pine.
- Character: The Glen leitmotif (the opening of glencraft_theme_extended) stated in four colours (low whistle, whistle with fiddle, whistle with violin and horns, then lifted a tone) between two developments and a still, wordless-choir middle.
- Key / tempo: D mixolydian, 72 BPM; motifs: Glen leitmotif + lilt, sigh
- Form: dawn (12 bars) → glen_a (24 bars, lowwhistle) → glen_b (24 bars, whistle, bod) → dev_one (24 bars, flute, bod) → stillness (16 bars, oboe) → rise (16 bars, fiddle, march) → glen_tutti (24 bars, whistle, taiko) → home_air (16 bars, cello, bod) → dev_two (16 bars, fiddle, march) → glen_final (16 bars, whistle, taiko) → glen_lift (16 bars, whistle, taiko) → coda (16 bars, lowwhistle)
- Result: 12:23, -15.5 LUFS, -1.03 dBTP, centroid 539 Hz

### Highland Mist (`highland_mist`)

- Inspiration / source: Classic track highland_mist.mp3 (D dorian) and its mist-and-whistle mood.
- Character: Slow mist, answering phrase of the Glen theme in oboe, low whistle and flute over a bagpipe drone.
- Key / tempo: D dorian, 64 BPM; motifs: Glen leitmotif + dawn, cry
- Form: mist_rise (12 bars) → first_light (20 bars, lowwhistle) → the_glen_shows (20 bars, lowwhistle) → flute_air (20 bars, flute) → choir_hollow (16 bars, oboe) → climb (12 bars, flute) → mist_breaks (24 bars, whistle) → long_shadow (16 bars, oboe) → glen_returns (24 bars, lowwhistle) → dusk_mist (16 bars, lowwhistle)
- Result: 11:25, -15.0 LUFS, -1.22 dBTP, centroid 571 Hz

### Glen Dawn (`glen_dawn`)

- Inspiration / source: Classic track glen_dawn.mp3 (G mixolydian sunrise).
- Character: Sunrise build: fiddle and flute over bright harp and bodhran.
- Key / tempo: G mixolydian, 84 BPM; motifs: Glen leitmotif + arch, climb
- Form: before_light (12 bars) → first_birds_of_gold (20 bars, flute) → sun_on_the_ridge (24 bars, whistle, bod) → dew (24 bars, oboe) → morning_reel (20 bars, fiddle, march) → hush_before_noon (20 bars, lowwhistle) → sunrise_tutti (24 bars, whistle, taiko) → gold_over_water (16 bars, cello) → lark_ascending (20 bars, flute, march) → high_sun (24 bars, whistle, taiko) → warm_afternoon (16 bars, lowwhistle)
- Result: 10:38, -15.2 LUFS, -1.05 dBTP, centroid 567 Hz

### Loch Night (`loch_night`)

- Inspiration / source: Classic track loch_night.mp3 (E aeolian, night).
- Character: Still water: glass bells, low whistle and cello, almost no percussion.
- Key / tempo: E aeolian, 56 BPM; motifs: Glen leitmotif + sigh, fall
- Form: black_water (14 bars) → moon_on_the_loch (16 bars, lowwhistle) → the_glen_remembered (16 bars, lowwhistle) → reeds (16 bars, oboe) → deep_water (16 bars, cello, heart) → stars_fall_in (16 bars, whistle) → night_swell (20 bars, oboe) → stillness (20 bars, lowwhistle) → echo_of_the_glen (16 bars, whistle) → last_ripple (16 bars, lowwhistle)
- Result: 12:01, -15.0 LUFS, -1.24 dBTP, centroid 500 Hz

### Heather Air (`heather_air`)

- Inspiration / source: Classic track heather_air.mp3 (E dorian jig feel).
- Character: Walking reel feel, fiddle lead, bodhran, bright flute.
- Key / tempo: E dorian, 92 BPM; motifs: Glen leitmotif + reel, lilt
- Form: over_the_moor (12 bars) → first_steps (24 bars, whistle, bod) → heather_reel (24 bars, fiddle, march) → jig_in_the_wind (24 bars, flute, march) → the_lull (24 bars, oboe) → gathering_wind (16 bars, fiddle, march) → the_gathering (24 bars, whistle, taiko) → bog_cotton (24 bars, clarinet, bod) → reel_of_the_glen (24 bars, fiddle, march) → homeward (24 bars, whistle, taiko) → peat_smoke (24 bars, lowwhistle)
- Result: 10:46, -15.1 LUFS, -1.05 dBTP, centroid 523 Hz

### Under the Glen (`under_the_glen`)

- Inspiration / source: Classic track under_the_glen.mp3 (the old cave track, B aeolian).
- Character: The hill hollow: low strings, bassoon, taiko heartbeat, choir.
- Key / tempo: B aeolian, 54 BPM; motifs: Glen leitmotif + stone, ember
- Form: beneath_the_turf (14 bars) → root_and_stone (16 bars, bassoon, heart) → the_glen_below (16 bars, lowwhistle) → hollow_hill (16 bars, cello, taiko) → lanterns (16 bars, oboe, heart) → the_door_opens (14 bars, cello, taiko) → under_tutti (16 bars, horn, taiko) → seams_of_silver (16 bars, lowwhistle) → roots_remember (16 bars, whistle, heart) → far_below (16 bars, horn, taiko) → earth_settles (16 bars, lowwhistle)
- Result: 12:54, -15.2 LUFS, -1.05 dBTP, centroid 482 Hz

### Old Pine (`old_pine`)

- Inspiration / source: Classic track old_pine.mp3 (C lydian woodland).
- Character: Woodland: flute, clarinet and oboe over warm horns and triplet harp.
- Key / tempo: C lydian, 76 BPM; motifs: Glen leitmotif + bow, pivot
- Form: resin_and_light (12 bars) → first_pines (24 bars, flute) → the_glen_among_trees (24 bars, clarinet) → needle_floor (20 bars, oboe) → wind_through_boughs (16 bars, flute) → canopy_opens (24 bars, whistle, bod) → moss (16 bars, bassoon) → old_growth (24 bars, oboe, bod) → the_gathering_boughs (24 bars, whistle, taiko) → amber_dusk (16 bars, lowwhistle)
- Result: 10:41, -15.1 LUFS, -1.05 dBTP, centroid 560 Hz

### Skye Embers (`skye_embers`)

- Inspiration / source: Classic track skye_embers.mp3 (G dorian).
- Character: Slow fiddle air with cello, glowing horns and harp.
- Key / tempo: G dorian, 66 BPM; motifs: Glen leitmotif + ember, tide
- Form: last_of_the_light (12 bars) → first_embers (20 bars, fiddle) → the_glen_by_firelight (24 bars, lowwhistle, bod) → cello_in_the_dark (20 bars, cello) → sparks (16 bars, fiddle, march) → hearth_tutti (24 bars, whistle, taiko) → ash (16 bars, oboe) → red_horizon (24 bars, fiddle, bod) → embers_glow_bright (24 bars, whistle, taiko) → banked_fire (16 bars, lowwhistle)
- Result: 12:02, -15.6 LUFS, -1.03 dBTP, centroid 574 Hz

### Stone and Peat (`stone_and_peat`)

- Inspiration / source: Classic track stone_and_peat.mp3 (A aeolian).
- Character: Weight and march: bassoon, trombone, horn, cello, taiko.
- Key / tempo: A aeolian, 88 BPM; motifs: Glen leitmotif + stone, hop
- Form: cold_stone (12 bars, heart) → the_cairn_path (24 bars, bassoon, march) → the_glen_in_stone (24 bars, lowwhistle, march) → peat_cutters (20 bars, horn, march) → mist_on_the_moor (24 bars, oboe) → uphill (16 bars, fiddle, march) → summit_cairn (24 bars, whistle, taiko) → wind_over_stone (24 bars, bassoon) → the_long_descent (24 bars, horn, march) → stone_remembers (24 bars, whistle, taiko) → peat_embers (16 bars, lowwhistle)
- Result: 10:42, -15.2 LUFS, -1.05 dBTP, centroid 431 Hz

### Cairn (`cairn`)

- Inspiration / source: Classic track cairn.mp3 (D ionian).
- Character: Marching ascent with whistle and fiddle, rising key lifts and a big finale.
- Key / tempo: D ionian, 96 BPM; motifs: Glen leitmotif + cairn, climb
- Form: first_stone (12 bars) → trail (24 bars, flute, bod) → the_glen_climbs (24 bars, whistle, march) → switchbacks (24 bars, fiddle, march) → rest_at_the_wall (24 bars, oboe) → scree (24 bars, fiddle, march) → top_of_the_hill (24 bars, whistle, taiko) → view_across (24 bars, cello) → second_summit (24 bars, whistle, march) → cairn_of_cairns (24 bars, whistle, taiko) → wind_at_the_top (24 bars, lowwhistle)
- Result: 10:39, -15.2 LUFS, -1.05 dBTP, centroid 518 Hz

### Ember Sea (`ember_sea`)

- Inspiration / source: Classic track ember_sea.mp3 (A lydian, the vast one).
- Character: Vast and slow: choir, strings, horns, timpani swells and deep drones.
- Key / tempo: A lydian, 48 BPM; motifs: Glen leitmotif + tide, dawn
- Form: swell_far_out (12 bars) → long_water (16 bars, lowwhistle) → the_glen_over_the_sea (16 bars, lowwhistle) → under_the_swell (12 bars, oboe, heart) → tide_turns (16 bars, horn) → ember_sea_tutti (16 bars, whistle, taiko) → glass_calm (12 bars, lowwhistle) → far_lights (16 bars, oboe, heart) → the_whole_sea_burns (16 bars, whistle, taiko) → slack_water (12 bars, lowwhistle)
- Result: 12:10, -15.0 LUFS, -1.21 dBTP, centroid 449 Hz

### Glasswater (`cave_blue`)

- Inspiration / source: GLX mood_blue.ogg (blue crystal layer) and t1134 reference.
- Character: Glass bells, breath choir, nothing rhythmic.
- Key / tempo: E lydian, 50 BPM; motifs: Glen leitmotif + dawn, sigh
- Form: threshold (12 bars) → glass_forms (20 bars, voice) → crystal_choir (24 bars, voice) → refraction (16 bars, voice) → light_through_ice (24 bars, voice) → settling_dust (16 bars)
- Result: 9:07, -17.0 LUFS, -2.72 dBTP, centroid 490 Hz

### Violet Hollow (`cave_purple`)

- Inspiration / source: mood_purple.ogg (purple layer).
- Character: Phrygian hollow: violet choir, cello, low stone drone.
- Key / tempo: C# phrygian, 48 BPM; motifs: Glen leitmotif + sigh, fall
- Form: descent (12 bars) → violet_air (20 bars, voice) → amethyst_choir (24 bars, voice) → hollow_below (16 bars, cello) → violet_swell (24 bars, voice) → quiet_stone (16 bars)
- Result: 9:30, -17.0 LUFS, -3.74 dBTP, centroid 459 Hz

### Deep Lantern (`cave_deep`)

- Inspiration / source: under_the_glen.mp3 and the cave1 bed.
- Character: The lantern-lit dark: bassoon and low whistle under slow bells.
- Key / tempo: B aeolian, 48 BPM; motifs: Glen leitmotif + stone, ember
- Form: dripstone (12 bars) → lantern_light (20 bars, bassoon) → long_gallery (24 bars, lowwhistle) → underground_river (16 bars, oboe) → the_big_dark (24 bars, cello) → seep (16 bars)
- Result: 9:30, -17.0 LUFS, -2.58 dBTP, centroid 420 Hz

### Agartha Light (`cave_agartha`)

- Inspiration / source: mood_agartha.ogg (Agartha).
- Character: A golden lydian light: the Glen theme remembered inside the earth by wordless voices.
- Key / tempo: F lydian, 50 BPM; motifs: Glen leitmotif + dawn, tide
- Form: gate_of_gold (14 bars) → inner_light (20 bars, voice) → the_glen_remembered (24 bars, voice) → hall_of_voices (20 bars, voice) → sun_below_the_world (24 bars, flute) → amber_dust (16 bars)
- Result: 9:36, -17.0 LUFS, -3.79 dBTP, centroid 462 Hz

### Ember Hollow (`cave_hell`)

- Inspiration / source: The old hell bed (D phrygian pad) and ember_sea.
- Character: The Nether: low, hot, beatless; cello and low whistle over a furnace drone.
- Key / tempo: D phrygian, 46 BPM; motifs: Glen leitmotif + ember, fall
- Form: cinder_fall (14 bars) → ash_wind (20 bars, bassoon) → furnace_hall (24 bars, cello) → molten_dark (20 bars, lowwhistle) → the_long_burn (24 bars, cello) → embers_cooling (16 bars)
- Result: 10:25, -17.0 LUFS, -2.42 dBTP, centroid 434 Hz

## Licences
- VSCO-2 Community Edition samples: CC0 1.0.
- FluidR3_GM sound font: MIT.
- Everything else (composition, bagpipe drone, air, reverb impulse responses, mix and master) is original and synthesised here. No third-party recordings.
