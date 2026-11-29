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

# GLX-TEX1497 sources (Grook, all CC0)

Built by `make_tex1497.py SRC REF OUT` (REF = the current in-game maps as PNG for colour and layout, plus `orebase-1472.webp`
and the game's obsidian map). Layouts (book rows, pickets, bars, marker symbols, ore cluster places) follow the live maps.

| Block key(s) | Output | Grain source | Licence |
|---|---|---|---|
| bookshelf | bookshelf-1497.webp | [Poly Haven oak_veneer_01](https://polyhaven.com/a/oak_veneer_01), [medieval_wood](https://polyhaven.com/a/medieval_wood), [brown_leather](https://polyhaven.com/a/brown_leather), [fabric_leather_02](https://polyhaven.com/a/fabric_leather_02) | CC0 |
| ench_top, ench_side | ench_top-1497.webp, ench_side-1497.webp | [Poly Haven velour_velvet](https://polyhaven.com/a/velour_velvet) + the game's obsidian map | CC0 |
| silver_ore, lazurite_ore | silver_ore-1497.webp, lazurite_ore-1497.webp | stone: orebase-1472.webp (Visualz, rock_surface); lapis grain [granite_wall](https://polyhaven.com/a/granite_wall) | CC0 |
| fence | fence-1497.webp | [Poly Haven oak_veneer_01](https://polyhaven.com/a/oak_veneer_01) | CC0 |
| railing | railing-1497.webp | [Poly Haven rusty_metal_02](https://polyhaven.com/a/rusty_metal_02), [rust_coarse_01](https://polyhaven.com/a/rust_coarse_01) | CC0 |
| keep_red, keep_orange, keep_green | keep_*-1497.webp | [Poly Haven painted_metal_shutter](https://polyhaven.com/a/painted_metal_shutter), rusty_metal_02, rust_coarse_01 | CC0 |
| fern, reeds, cobweb | fern/reeds/cobweb-1497.webp | drawn in code; leaf/velvet grain from brown_leather / fabric_leather_02 | CC0 |
