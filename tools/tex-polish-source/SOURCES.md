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
Each photo is resized to 1024, made seamless with a half-period roll blend, lightly graded (about 40% Lab mix; heather 20% so the photo keeps its own flower colour) toward the
block's current in-game map, then wrap-around unsharp-masked. Original JPEGs stay in `user-photos/`.

| Block key | Output | Source photo | Notes |
|---|---|---|---|
| moss_block | moss_block-1478.webp | moss-photo.jpg | Wins over TEX1472 moss. Flag `__noMossPhoto`. |
| cobblestone | cobblestone-1478.webp | cobble-photo.jpg | Wins over TEX1403 cobble. Flag `__noPhotoCobble`. |
| house_brick | house_brick-1478.webp | house-brick-photo.jpg | Wins over TEX1470 house bricks. Flag `__noPhotoBrick`. |
| stone_bricks | stone_bricks-1478.webp | stone-bricks-photo.jpg | Castle stone bricks. Written into the current map (TEX1403 cannot swap it back). Photo colours kept; BRICK1459 is marked already-done so it does not retint. Flag `__noPhotoStoneBrick`. |
| blackstone | blackstone-1478.webp | blackstone-bricks-photo.jpg | Applied to the existing Blackstone block (already brick-coursed). No new block. Flag `__noPhotoBlackstone`. |
| gravel | gravel-1478.webp | gravel-photo-v2.jpg | Replaces the earlier gravel photo. Wins over TEX1470. Flag `__noPhotoGravel`. |
| dirt | dirt-1478.webp | dirt-photo.jpg | Only the dirt block. grass_side and grass_top are not painted (TEX1393 grass blades and grass-side soil stay). Flag `__noPhotoDirt`. |
| heather | heather-1478.webp | heather-photo.jpg | Existing heather ground block (id 4). Flag `__noPhotoHeather`. |
| lava | lava-1478.webp | lava-photo.jpg | Written into the existing lava map. GLX-C265 flow shader, UV scroll and glow stay on the same material. Flag `__noPhotoLava`. |
| magma | magma-1478.webp | magma-photo.jpg | Existing Magma block; keeps its unlit (MeshBasic) glow. Flag `__noPhotoMagma`. |
| flowstone | flowstone-1478.webp | flowstone-photo.jpg | Existing Flowstone block (id 47). Flag `__noPhotoFlowstone`. |
| hmoss | hmoss-1478.webp | hanging-moss-photo.jpg | Existing Hanging moss block (id 402, opaque solid). Flag `__noPhotoHangMoss`. |
| hellrock | hellrock-1478.webp | hellrock-photo.jpg | Existing Hellrock block (id 206). Flag `__noPhotoHellrock`. |
| (none — asset only) | mossy_cobble-1478.webp | mossy-cobble-photo.jpg | No mossy cobble block exists (`T.MOSSYCOBBLE` is never assigned). Flag `__noPhotoMossyCobble` is reserved and unused. |

Not changed: CLANCOBBLE / CLANCOBBLEDAMP (not present on this tree; still guarded), all wood, grass_top, grass_side, all leaves, glass. GLX-BRICK1459 stays in the tree but does not retint the castle-brick photo while it is on.

# GLX-TEXSWEEP1 sources, every-block sweep batch 1 (all CC0)

Built by `make_texsweep1.py SRC REF OUT` (SRC = the Poly Haven 2k diffuse JPEGs below, REF = the current in-game maps
dumped as PNG for colour statistics). Scans are not committed; download the 2k JPG diffuse maps from the links.

| Block key(s) | Output | Source | Author(s) | Licence |
|---|---|---|---|---|
| sand | sand-sw1.webp | [Poly Haven sand_02](https://polyhaven.com/a/sand_02) | Poly Haven | CC0 |
| sandstone | sandstone-sw1.webp | [Poly Haven cliff_side](https://polyhaven.com/a/cliff_side) (top-left quarter: horizontal sediment layers, made seamless) | Poly Haven | CC0 |
| peat | peat-sw1.webp | [Poly Haven mud_forest](https://polyhaven.com/a/mud_forest) | Poly Haven | CC0 |
| farmland_top | farmland_top-sw1.webp | [Poly Haven farm_furrows](https://polyhaven.com/a/farm_furrows) (central strip, 7 furrows per block, made seamless left-right) | Poly Haven | CC0 |
| glowgrass | glowgrass-sw1.webp | [Poly Haven sparse_grass](https://polyhaven.com/a/sparse_grass) re-hued to the GLX-C298 teal (#1d5a4a), plus seeded cyan sparkles (#6fe8ff / #c8f8ff) | Poly Haven + procedural | CC0 |
| cave_iri, cave_pearl, cave_cream, cave_pool, cave_rose, cave_light | cave_*-sw1.webp | Layout and palette: the game's own GLX-CAVE1366 tile painter (same grid, grout colour and per-tile colours). Grout grain: [concrete_floor_02](https://polyhaven.com/a/concrete_floor_02); glaze mottle: [white_stucco_02](https://polyhaven.com/a/white_stucco_02); fine speckle: [sand_02](https://polyhaven.com/a/sand_02) | Rob Tuytel, Dimitrios Savva, Poly Haven | CC0 |

Grading: CIE Lab mean/contrast transfer onto each block's current in-game colours (80-85% mix; contrast may only rise
within set limits), wrap-around unsharp mask so the grain survives down the mip chain, 1024 px WebP (q84). Phones and
TVs load them at 512 px. Farmland's Frankie reference and the cyan glow grass reference were not on the box, so both use
the CC0 scans above.

# GLX-TEXSWEEP2 sources, every-block sweep batch 2 (all CC0)

Built by `make_texsweep2.py SRC REF OUT` (SRC = the Poly Haven 2k diffuse JPEGs below, REF = the current in-game maps
dumped as PNG for colour statistics and, for stone and deepslate, large-scale structure). Scans are not committed;
download the 2k JPG diffuse maps from the links.

| Block key(s) | Output | Source | Author(s) | Licence |
|---|---|---|---|---|
| stone (and stone stairs) | stone-sw2.webp | [Poly Haven ground_grey](https://polyhaven.com/a/ground_grey) plus a little [rock_08](https://polyhaven.com/a/rock_08); large-scale mottling from the current TEX1403 map (ink outlines blurred out) | Poly Haven | CC0 |
| deepslate | deepslate-sw2.webp | [Poly Haven dark_rock_02](https://polyhaven.com/a/dark_rock_02); wavy beds from the current TEX1403 map | Poly Haven | CC0 |
| mud | mud-sw2.webp | [Poly Haven brown_mud_03](https://polyhaven.com/a/brown_mud_03) | Poly Haven | CC0 |
| podzol_top | podzol_top-sw2.webp | [Poly Haven brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) and [forrest_ground_03](https://polyhaven.com/a/forrest_ground_03) | Poly Haven | CC0 |
| podzol_side | podzol_side-sw2.webp | [Poly Haven brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) plus a little [forest_leaves_03](https://polyhaven.com/a/forest_leaves_03) | Poly Haven | CC0 |
| mossblk | mossblk-sw2.webp | [Poly Haven mossy_rock](https://polyhaven.com/a/mossy_rock), grey rock pulled toward the block's green | Poly Haven | CC0 |
| ds_cobble | ds_cobble-sw2.webp | Layout: the game's current rounded cobbles. Fill: [Poly Haven dark_rock_02](https://polyhaven.com/a/dark_rock_02) | Poly Haven | CC0 |
| darkstone | darkstone-sw2.webp | [Poly Haven dark_rock_02](https://polyhaven.com/a/dark_rock_02) (a quieter crop, contrast capped) | Poly Haven | CC0 |
| hbedrock | hbedrock-sw2.webp | [Poly Haven rock_08](https://polyhaven.com/a/rock_08) and [ground_grey](https://polyhaven.com/a/ground_grey) | Poly Haven | CC0 |
| soulsand | soulsand-sw2.webp | [Poly Haven brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) | Poly Haven | CC0 |
| concrete | concrete-sw2.webp | [Poly Haven concrete_floor_02](https://polyhaven.com/a/concrete_floor_02) | Poly Haven | CC0 |
| kerb | kerb-sw2.webp | [Poly Haven ground_grey](https://polyhaven.com/a/ground_grey), slightly smoother and lighter than concrete | Poly Haven | CC0 |

Grading: CIE Lab mean/contrast transfer onto each block's current in-game colours (about 85-95% mix; contrast may only rise
within set limits), wrap-around unsharp mask so the grain survives down the mip chain, 1024 px WebP (q84). Phones and
TVs load them at 512 px. Wet mud (wetmud / wetmud_side) is deferred again: its sunken surface uses separate CanvasTextures
plus an additive sheen layer.

# GLX-TEXSWEEP3 sources, every-block sweep batch 3 (all CC0)

Built by `make_texsweep3.py SRC REF OUT` (SRC = the Poly Haven 2k diffuse JPEGs below, REF = the current
in-game maps dumped as PNG for colour statistics and layout). Scans are not committed; download the 2k
JPG diffuse maps from the links.

| Block key(s) | Output | Source | Author(s) | Licence |
|---|---|---|---|---|
| mossy_bricks | mossy_bricks-sw3.webp | Layout and moss patches from the current map. Fill: [Poly Haven castle_brick_01](https://polyhaven.com/a/castle_brick_01) and [castle_brick_07](https://polyhaven.com/a/castle_brick_07) | Poly Haven | CC0 |
| deepslate_bricks | deepslate_bricks-sw3.webp | Current running-bond layout (luminance) on [Poly Haven dark_rock_02](https://polyhaven.com/a/dark_rock_02) | Poly Haven | CC0 |
| deepslate_tiles | deepslate_tiles-sw3.webp | Current tile layout, cells filled with [Poly Haven dark_rock_02](https://polyhaven.com/a/dark_rock_02) | Poly Haven | CC0 |
| peatbrick | peatbrick-sw3.webp | Current brick bond (luminance) on [Poly Haven brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) and [brown_mud_03](https://polyhaven.com/a/brown_mud_03) | Poly Haven | CC0 |
| hellbrick | hellbrick-sw3.webp | Current brick layout, cells filled with [Poly Haven castle_brick_02_red](https://polyhaven.com/a/castle_brick_02_red) and [burned_ground_01](https://polyhaven.com/a/burned_ground_01) | Poly Haven | CC0 |
| mars_bricks | mars_bricks-sw3.webp | Current running-bond layout, cells filled with [Poly Haven castle_brick_02_red](https://polyhaven.com/a/castle_brick_02_red) and [large_red_bricks](https://polyhaven.com/a/large_red_bricks) | Poly Haven | CC0 |
| moon_bricks | moon_bricks-sw3.webp | Current running-bond layout, cells filled with [Poly Haven castle_brick_01](https://polyhaven.com/a/castle_brick_01) and [ground_grey](https://polyhaven.com/a/ground_grey) | Poly Haven | CC0 |
| road_white | road_white-sw3.webp | [Poly Haven white_stucco_02](https://polyhaven.com/a/white_stucco_02) and [concrete_floor_02](https://polyhaven.com/a/concrete_floor_02), graded to the current cream marking | Poly Haven | CC0 |
| basaltblk | basaltblk-sw3.webp | Current stacked joints (luminance) on [Poly Haven dark_rock_02](https://polyhaven.com/a/dark_rock_02) | Poly Haven | CC0 |
| columnar_basalt | columnar_basalt-sw3.webp | Current hexagonal columns, cells filled with [Poly Haven dark_rock_02](https://polyhaven.com/a/dark_rock_02) | Poly Haven | CC0 |
| mars_stone | mars_stone-sw3.webp | Horizontal beds from the current map on [Poly Haven red_laterite_soil_stones](https://polyhaven.com/a/red_laterite_soil_stones) and [cracked_red_ground](https://polyhaven.com/a/cracked_red_ground) | Poly Haven | CC0 |
| moon_basalt | moon_basalt-sw3.webp | [Poly Haven dark_rock_02](https://polyhaven.com/a/dark_rock_02) and [rock_08](https://polyhaven.com/a/rock_08) | Poly Haven | CC0 |

Grading: CIE Lab mean/contrast transfer onto each block's current in-game colours, wrap-around unsharp
mask, 1024 px WebP (q84). Phones and TVs load them at 512 px. Wet mud (wetmud / wetmud_side) stays deferred.
