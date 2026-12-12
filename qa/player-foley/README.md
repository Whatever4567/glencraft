# GLX-PFOLEY previews (v1.2.285)

Rendered offline in real Chrome (OfflineAudioContext) from the actual module, `tools/playerfoley-source/render.mjs`. All files are raised by the same +14 dB so they are easy to hear on a phone; the balance between them is the in-game balance.

- `walk_tour.ogg`: walk on grass, stone, wood, sand, snow, wading in water, then a sprint on grass with breathing building up, a jump, a landing on stone, a few steps and breathing recovering.
- `steps_<surface>.ogg`: 8 walking steps then 10 running steps on each surface.
- `jump_land.ogg`: jumps and landings (grass, stone, a small hop on wood, a bigger drop on sand, snow, a big fall on stone).
- `breathing.ogg`: 14 s of sprinting (breathing builds) then 9 s of recovery.
- `cloth_jingle.ogg`: the kilt rustle and sporran / buckle jingle layers on their own.
- `ab_old_vs_new.ogg`: for each of grass, stone, wood, sand: 4 old steps (REAL_MAT), then 4 new steps (2 walking, 2 running).
- `metrics.json`, `qa_variation.json`: peak, voices, old vs new step loudness, step-to-step similarity (cross-correlation 0.08-0.48, so no two steps match), phone-speaker band energy.
