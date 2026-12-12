# GLX-PFOLEY sound sources (all CC0)

Download these into `/tmp/foley/src` and unpack to `/tmp/foley/src/x/<archive name without extension>/` before running `build_bank.py`:

| file | page | used for |
|---|---|---|
| Fantozzi-footsteps.7z | https://opengameart.org/content/fantozzis-footsteps-grasssand-stone | stone0-5, sand0-5, grass body (low-passed) |
| RPGsounds_Kenney.zip (to x/kenney) | https://opengameart.org/content/50-rpg-sound-effects | wood0-5 (footstep00-08), cloth0-5, jingle0-3 (handleCoins2, beltHandle1) |
| corsica_s-walking_in_snow.7z | https://opengameart.org/content/42-snow-and-gravel-footsteps | snow0-5 |
| water-splash-slime-sfx.zip | https://opengameart.org/content/40-cc0-water-splash-slime-sfx | water0-5 |

Procedural (rendered in `build_bank.py`, seed 1285): grass blade crush, heel0-3, landb0-1, bout0-3 (exhale), bin0-2 (inhale), eff0-2 (jump effort).

Build: `python3 build_bank.py` (numpy, scipy, soundfile, ffmpeg with libvorbis) -> foley_bank.ogg + foley_bank.json, then
`python3 make.py <version> ../glx-playerfoley.js` and `python3 ../inline-playerfoley.py`.
Previews: `node render.mjs` (real Chrome OfflineAudioContext) -> /tmp/foley-previews, `python3 qa.py` for the variation / phone-speaker metrics.
