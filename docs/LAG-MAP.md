# Glencraft lag map

Every performance / lag fix in `index.html`, generated from the GLX-LAGHUB1469 registry (`window.__lagHub`).
Line numbers are for this commit and drift as code is added above them; search for the id instead.
Nothing here was moved: each fix still lives where it was added. The hub only lists them and shows their state.

At runtime: `__lagHub.table()` in the console, or open the overlay with `?lagdebug` (or 5 taps on the version label on the title screen).

Total: **56** entries.

## Frame loop and frame rate

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| FPS1414 | 109313 | `window.__noFps1414` / `window.__noUncap1414` / `window.__noBudget1414` | Performance mode no longer capped at 30 fps; chunk meshing budget scaled down on 90/120 Hz screens | [#155](https://github.com/Whatever4567/glencraft/pull/155) (v1.2.151) |
| PERF1286 | 95263 | `window.__noGov1286` | Frame-rate governor: lower pixel ratio when GPU-bound, shorter view when CPU-bound, back up when there is headroom; bones re-uploaded only when they change | [#88](https://github.com/Whatever4567/glencraft/pull/88) (v1.2.86) |
| GUARD-B6 | 19477 | none (always on) | Old phone guard: under ~40 fps for 3 s gives fewer torch lights and lower resolution (2 steps max) | before repo history |
| C79-DYNRES | 29001 | `window.__noDynRes` | Old timer-based phone resolution changer (PERF1286 switches it off and replaces it) | before repo history (v0.9.64) |
| C160 | 40143 | none (always on) | Block textures readied once at the start (no hitch reaching a castle) and a frame-spike counter | before repo history (v1.0.28) |
| SMOOTH30-1469 | 113661 | `window.__noSmooth30_1469` / `?nosmooth30` | Smooth 30: steady 30 fps on an even beat for phones/TVs with no preset | this PR |

## View distance, fog and streaming

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| TERR1441 | 111632 | `window.__noTerr1441` / `?noterr1441` | Phones/TVs with no preset start on Phone quality and a 3-chunk view, fog hides the edge | [#167](https://github.com/Whatever4567/glencraft/pull/167) (v1.2.164) |
| B9E | 21418 | none (always on) | Chunk streaming: only chunks near you have meshes | before repo history |
| C70 | 27972 | none (always on) | Render distance setting counted in chunks | before repo history (v0.9.56) |
| C79 | 28975 | none (always on) | Lag fix: cave culling, render-distance streaming, idle lights skipped | before repo history (v0.9.64) |
| PERF1261 | 80638 | none (always on) | Render distance caps the work: chunks past it are not meshed and get unloaded; fog and far plane stay inside it | [#63](https://github.com/Whatever4567/glencraft/pull/63) (v1.2.61) |
| FIX1277 | 89807 | none (always on) | The laggy 1.2.76 cave / view-distance change reverted | [#79](https://github.com/Whatever4567/glencraft/pull/79) (v1.2.77) |
| CHUNKSLICE1470 | 118332 | `window.__noChunkSlice1470` / `?nochunkslice` (parts: `window.__noGenSlice1470`, `window.__noFastConv1470`, `window.__noGenThrottle1470`) | DEFAULT OFF (opt-in ?chunkslice). New land never freezes: one shared chunk-meshing budget per frame for all chunk builders (far chunks queued, nearest/in-view first; chunks within 10 blocks still built at once); background world generation after Quick Resume runs in 10-16 ms slices while you play instead of 300-400 ms, and only after frames with headroom (or every 3rd frame on phones); the one-off silver-ore conversion scan uses native search | v1.2.261 (default OFF, opt-in ?chunkslice) |
| POSTSLICE1470 | 38106 | `window.__noPostSlice1470` / `?nopostslice` | DEFAULT OFF (opt-in ?chunkslice). New worlds: the C131 cave/tunnel/ravine carving runs as resumable steps that pause between frames (exact copy of post() plus yield points) instead of one multi-second freeze | v1.2.261 (default OFF, opt-in ?chunkslice) |
| POSTSCAN1470 | 37927 | `window.__noPostScan1470` / `?nopostscan` | DEFAULT OFF (opt-in ?chunkslice). New worlds: the C131 column scan reads the world in memory order with a lookup table (same result, much faster) | v1.2.261 (default OFF, opt-in ?chunkslice) |

## Level of detail

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| C296 | 49097 | none (always on) | Far LOD: past ~40 blocks a chunk draws only its merged terrain mesh, no plant instances | before repo history (v1.0.103) |
| C88 | 29749 | none (always on) | Small cross plants (ferns, reeds, flowers) only draw near you | before repo history (v0.9.68) |

## Culling

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| C79-CAVECULL | 28985 | `window.__noCaveCull` | Cave faces under the surface are not meshed while you are above ground | before repo history (v0.9.64) |
| C79-DC | 29107 | `window.__noDC` | Phones: tiny or far objects are skipped before each draw | before repo history (v0.9.64) |
| CV1417 | 108902 | `window.__noCV1417` | Caves: a visibility trace draws only the cave chunks you can actually see | [#154](https://github.com/Whatever4567/glencraft/pull/154) (v1.2.150) |
| CV1417-OCC | 109279 | `window.__noCV1417` / `window.__noCV1417occ` | Cave chunks hidden behind rock are not drawn | [#154](https://github.com/Whatever4567/glencraft/pull/154) (v1.2.150) |
| CV1417-VEIL | 109155 | `window.__noCV1417` / `window.__noCV1417veil` | Cave seams remeshed once, when the neighbours are ready | [#154](https://github.com/Whatever4567/glencraft/pull/154) (v1.2.150) |
| C397 | 62338 | none (always on) | Deep drops: cull floor far below the sea | [#1](https://github.com/Whatever4567/glencraft/pull/1) (v1.1.96) |

## Draw calls and batching

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| C79-TA | 29011 | `window.__noTA` / `?nota` | All block textures in one texture array, so terrain needs fewer draws | before repo history (v0.9.64) |
| C89 | 29759 | `window.__noBioTint` | Biome grass tint baked into terrain vertices (no extra texture lookup) | before repo history (v0.9.68) |
| C150 | 39323 | none (always on) | Castle decor: one atlas, two merged meshes per castle | before repo history (v1.0.25) |
| PERF1222 | 63700 | none (always on) | Railings and fences: one shared merged shape each (1 draw instead of ~26) | [#22](https://github.com/Whatever4567/glencraft/pull/22) (v1.2.22) |
| V1304 | 97258 | none (always on) | HD torches merged to one mesh per material; world models culled by distance | [#106](https://github.com/Whatever4567/glencraft/pull/106) (v1.2.104) |
| B7-SUNHALO | 19650 | none (always on) | Sun rays: one halo sprite instead of a full-screen overlay with a per-frame ray march | before repo history |

## Simulation near the player

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| PERF-B6 | 19497 | none (always on) | Mob caps (12 total) and despawning | before repo history |
| C195 | 43621 | none (always on) | Lag spikes: tree-monster spot search no longer scans the whole world; far or deep cave mobs cleared | before repo history (v1.0.37) |
| FIX1278 | 90139 | none (always on) | Rain, drops, animations and mobs only run near you | [#80](https://github.com/Whatever4567/glencraft/pull/80) (v1.2.78) |
| ANIPOOL | 112961 | `window.__noAniPool` | Third-person player pose reuses its objects instead of making garbage every frame; hidden body not posed | [#181](https://github.com/Whatever4567/glencraft/pull/181) (v1.2.180) |

## Loading and hitches

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| C59 | 27335 | none (always on) | Faster world encoding; autosave spread across frames | before repo history (v0.9.49) |
| LOAD1285 | 94239 | none (always on) | Cooperative yields during world generation | [#87](https://github.com/Whatever4567/glencraft/pull/87) (v1.2.85) |
| LOAD1289 | 21906 | none (always on) | Yields inside big castle fills so one keep cannot block for seconds | [#91](https://github.com/Whatever4567/glencraft/pull/91) (v1.2.89) |
| QR1398 | 107288 | `window.__noQR1398` | Quick Resume: spawn area first, the rest streams in behind you | [#148](https://github.com/Whatever4567/glencraft/pull/148) (v1.2.144) |
| YP1410 | 94804 | `window.__noYP1410` | Pending yield resolved so the cave carve chain never stalls | [#152](https://github.com/Whatever4567/glencraft/pull/152) (v1.2.148) |
| PY1415 | 50987 | `window.__noPY1415` | Cave carve sliced across frames in play; a fresh world skips an extra full save | [#153](https://github.com/Whatever4567/glencraft/pull/153) (v1.2.149) |
| CAVE1427 | 109360 | `window.__noCave1427` | Spawn-ring caves carved on the loading screen, the rest after the land is done | [#156](https://github.com/Whatever4567/glencraft/pull/156) (v1.2.152) |
| ASSETFIX1468 | 13787 | `window.__noAssetFix1468` / `?noassetfix1468` | Model loader file (lib.js) loaded once; 3 missing title pictures no longer requested | [#177](https://github.com/Whatever4567/glencraft/pull/177) (v1.2.176) |
| KTX2PLAYER | 68651 | `window.__noKtx2Player` / `?noKtx2Player=1` | Player model loader can read KTX2 (compressed GPU textures, about 4x less GPU memory than PNG/JPG) and meshopt (smaller download): lazy shared Basis transcoder (1-2 workers, disposed after use), vendored in `assets/models/ktx2/`, falls back to the PNG/JPG player file on any failure. After the first GPU upload the JS copy of the compressed mip data is released (sub-switch `?noKtx2Free=1` / `window.__noKtx2Free`); if the graphics context is lost afterwards the page reloads. Loader side only: nothing is switched on until a compressed model is mapped (`window.__ktx2PlayerMap`, or `?ktx2test=<glb>` to try one) | this PR (v1.2.287) |

## Effects and particles

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| RAIN1440 | 40462 | `window.__noRain1440` | Rain: preallocated capped pools, GPU splashes, drop count backs off when frames run long | [#160](https://github.com/Whatever4567/glencraft/pull/160) (v1.2.163) |
| RAIN1471 | 40827 | `window.__noRain1471` | Rain sculpt pass with phone-sized pools | [#175](https://github.com/Whatever4567/glencraft/pull/175) (v1.2.172) |
| WATER1450 | 111018 | `window.__noWater1450` | Water look with no extra render passes; Fast / Performance get the cheap path | [#159](https://github.com/Whatever4567/glencraft/pull/159) (v1.2.154) |
| PART1461 | 112121 | `window.__noPart1461` | Block-break chips reuse a small capped pool | [#172](https://github.com/Whatever4567/glencraft/pull/172) (v1.2.168) |
| LEAF1462 | 112327 | `window.__noLeafFall1462` | Falling leaves share the capped particle pool | [#172](https://github.com/Whatever4567/glencraft/pull/172) (v1.2.168) |
| EMBER1463 | 112554 | `window.__noEmber1463` | Fewer embers on phones, Fast graphics and Performance mode | [#172](https://github.com/Whatever4567/glencraft/pull/172) (v1.2.168) |

## Textures (filtering only)

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| TEXF1470 | 111871 | `window.__noTexFilter1470` / `?notexfilter` | Texture filtering for the low tiers (Visualz) | [#170](https://github.com/Whatever4567/glencraft/pull/170) (v1.2.171) |

## Display settings

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| LITEDISP1469 | 113661 | `window.__noLiteDisp1469` / `?nolitedisp` | Lite display: pixel ratio capped at 1.25 for phones/TVs with no preset (no textures touched) | this PR |

## Grass (Grook owns, listed only)

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| GRASS1434 | 109692 | `window.__noGrass1434` | Grass top texture (Grook, listed only) | [#161](https://github.com/Whatever4567/glencraft/pull/161) (v1.2.155) |
| GRASS1435 | 111203 | `window.__noGrass1435` | 3D grass phone tier: fewer blades, no far ring, rebuilt only when you cross blocks (Grook, listed only) | [#162](https://github.com/Whatever4567/glencraft/pull/162) (v1.2.156) |
| GRASS1458-V2 | 111191 | `window.__noGrassV2` | Cheap V2 grass as the default (Grook, listed only) | [#166](https://github.com/Whatever4567/glencraft/pull/166) (v1.2.160) |
| FOL1464 | 113027 | `window.__noFol1464` | Breakable grass, flowers and trees on new worlds; 3D overlay grass off by default (Grook, listed only) | [#183](https://github.com/Whatever4567/glencraft/pull/183) (v1.2.181) |

## FP rig (listed only, never touched)

| id | line | off switch | what it does | added in |
|---|---:|---|---|---|
| PERF1282 | 54483 | none (always on) | View-model cull updates camera matrices once per frame, not per mesh (rig code, listed only) | [#84](https://github.com/Whatever4567/glencraft/pull/84) (v1.2.82) |
| FRAMEFIX1359 | 88536 | `window.__noFrameFix1359` | Pistol rest-frame jitter fix (FP rig, listed only) | v1.2.12x |

## What to attack next (for a steady 60 fps on a 2 GB phone)

Measured in phone mode (844x390, Android UA, touch), SwiftShader software GPU on the build box, seed 7, 2x world, on 1.2.176 + this hub.
SwiftShader runs the in-world scene at about 8-12 fps for everyone, so it shows where CPU time and memory go, not how fast a real phone GPU is.

1. **World memory (JS heap).** The overlay reads about 1.1 GB of JS heap in-world on the 2x map (the block array alone is 1728 x 128 x 1728 cells). On a 2 GB phone that means GC pauses and the browser killing the tab. Ideas: keep far columns compressed or chunk-sparse in memory, or give phones the 1x map by default.
2. **Terrain meshing / streaming hitches.** Every 60 s walk has 150-220 ms worst frames (`jsMax`) as new chunks are meshed, and resident scene triangles grow from about 190k to 250-340k over the walk. Ideas: mesh chunks in a Web Worker, or hold meshing to a hard per-frame ms budget; keep a cache ring bigger than the view ring (hysteresis) so edges are not remeshed back and forth.
3. **GPU texture memory (report only: textures are not to be changed).** About 144 MB of textures were live on the GPU after spawn (counted from WebGL uploads). The scene references 238 textures (about 364 MB if all were uploaded); 25 are over 512 px, the largest being the sunset sky plate (3840x1321, about 26 MB with mipmaps), the glove skin (2048x2048, about 21 MB) and 1024x1024 block textures (about 5.6 MB each). Animated texture re-uploads are small (about 7 per second, 1.9 Mpx/s). Shadows are off on phones, and there are no reflection or refraction render targets (rbN 0), so water/lava cost nothing extra. Display-side ideas that leave the art alone: upload model textures only when the model is first seen, and free them when far away.
