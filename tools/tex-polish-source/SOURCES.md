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
