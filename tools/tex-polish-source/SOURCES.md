# GLX-TEX1470 sources (all CC0)

Built by `make_tex1470.py SRC REF OUT` (SRC = the scans below, REF = the current in-game maps dumped as PNG for colour
statistics). Scans are not committed; download the 2k JPG diffuse/colour maps from the links.

| Block key(s) | Output | Source | Author(s) | Licence |
|---|---|---|---|---|
| stone_bricks (gated out at 1.2.171, unused) | stone_bricks-1470.webp | Layout/palette: the game's own GLX-C121 brick painter (8 courses, 3 per course). Grain: [Poly Haven rock_surface](https://polyhaven.com/a/rock_surface) | Amal Kumar | CC0 |
| house_brick | house_brick-1470.webp | Layout/palette: GLX-C121 house brick. Grain: [Poly Haven clay_plaster](https://polyhaven.com/a/clay_plaster) + rock_surface | Amal Kumar | CC0 |
| gravel | gravel-1470.webp | [Poly Haven river_small_rocks](https://polyhaven.com/a/river_small_rocks) | Rob Tuytel, Rico Cilliers | CC0 |
| packsnow, snow_layer | snow-1470.webp | [ambientCG Snow010A](https://ambientcg.com/view?id=Snow010A) (colour x ambient occlusion) | ambientCG (Lennart Demes) | CC0 |
| harl | harl-1470.webp | [Poly Haven white_stucco_02](https://polyhaven.com/a/white_stucco_02) (half-size window, made seamless) | Dimitrios Savva | CC0 |
| slate_roof | slate_roof-1470.webp | [Poly Haven grey_roof_tiles_02](https://polyhaven.com/a/grey_roof_tiles_02) | Rob Tuytel | CC0 |

Grading: CIE Lab mean/contrast transfer onto each block's current in-game colours (contrast may only rise within set
limits), wrap-around unsharp mask so the grain survives down the mip chain, 1024 px WebP (q84). Bricks keep the
painter's exact palette; GLX-BRICK1459 still retints the castle brick at runtime.

# GLX-TEX1472 sources, phase 2 (all CC0)

Built by `make_tex1472.py SRC REF OUT` (same method as phase 1; REF also needs `__texImg_stone.png`, the plain stone the
GLX-C107 ore painter draws on).

| Block key(s) | Output | Source | Author(s) | Licence |
|---|---|---|---|---|
| coal_ore, iron_ore, copper_ore, diamond_ore | orebase-1472.webp (stone only; ore pieces still drawn by GLX-C107 at run time) | [Poly Haven rock_surface](https://polyhaven.com/a/rock_surface) (half-size window, made seamless) | Amal Kumar | CC0 |
| red_sandstone | red_sandstone-1472.webp | Layout: the game's own 16 courses x 8 half bond. Grain: [Poly Haven sandstone_cracks](https://polyhaven.com/a/sandstone_cracks) | Rob Tuytel | CC0 |
| white_stone | white_stone-1472.webp | [Poly Haven rock_05](https://polyhaven.com/a/rock_05) (half-size window, made seamless) | Rob Tuytel | CC0 |
| tile_roof | tile_roof-1472.webp | [Poly Haven roof_tiles](https://polyhaven.com/a/roof_tiles) | Stephan Seeliger | CC0 |
| asphalt | asphalt-1472.webp | [Poly Haven concrete_floor_01](https://polyhaven.com/a/concrete_floor_01) (fine aggregate, low chroma) | Rob Tuytel | CC0 |
| pavement | pavement-1472.webp | [Poly Haven concrete_floor_02](https://polyhaven.com/a/concrete_floor_02) (half-size window, made seamless) + a narrow joint round each slab | Rob Tuytel | CC0 |
| moss_block | moss_block-1472.webp | [ambientCG Moss002](https://ambientcg.com/view?id=Moss002) (colour x ambient occlusion) | ambientCG (Lennart Demes) | CC0 |

Not polished on purpose: stone_bricks (GLX-BRICK1459 and the castle work own it), all wood, grass and grass_side, all
leaves (must stay solid and opaque), glass (its frame and see-through look are its identity), dirt (it must match the soil
on the grass block's sides, GLX-TEX1393).

# GLX-USERTEX1478 sources (user-supplied photos)

Built by `make_usertex1478.py SRC REF OUT`. These are Frankie Maxwell's own photos, not third-party CC0 scans.
Each photo is resized to 1024, made seamless with a half-period roll blend, lightly graded (about 40% Lab mix) toward the
block's current in-game map, then wrap-around unsharp-masked. Original JPEGs stay in `user-photos/`.

| Block key | Output | Source photo | Notes |
|---|---|---|---|
| moss_block | moss_block-1478.webp | moss-photo.jpg | Wins over TEX1472 moss. Flag `__noMossPhoto`. |
| cobblestone | cobblestone-1478.webp | cobble-photo.jpg | Wins over TEX1403 cobble. Flag `__noPhotoCobble`. |
| house_brick | house_brick-1478.webp | house-brick-photo.jpg | Wins over TEX1470 house bricks. Flag `__noPhotoBrick`. |
| blackstone | blackstone-1478.webp | blackstone-bricks-photo.jpg | Applied to the existing Blackstone block (already brick-coursed). No new block. Flag `__noPhotoBlackstone`. |
| gravel | gravel-1478.webp | gravel-photo.jpg | Wins over TEX1470 gravel. Flag `__noPhotoGravel`. |
| (none — asset only) | mossy_cobble-1478.webp | mossy-cobble-photo.jpg | No mossy cobble block exists (`T.MOSSYCOBBLE` is never assigned). Flag `__noPhotoMossyCobble` is reserved and unused. |

Not changed: stone_bricks (GLX-BRICK1459 and the castle work own it), CLANCOBBLE / CLANCOBBLEDAMP (not present on this tree; still guarded), all wood, grass and grass_side, all leaves, glass, dirt.
