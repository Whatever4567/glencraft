# Hands model handoff for Animations (Skulpter, 12 Dec 2026)

## Files (on the box, /workspace/gc-skhands/deliver/)
- scottish-base-skhands.glb: a copy of scottish-base-v2/scottish-base.glb (v2, thumb re-bound).
  - Both visual_arm_slot0_hand / visual_arm_slot1_hand GLOVE HeadSkin primitives are re-sculpted (2220 verts each, same order, UVs, index, material).
  - 40 joints. Names, order and parents are identical. Inverse binds are identical for 36 joints; only thumb.L/R.01 and thumb.L/R.02 changed (new local TRS + new inverse binds).
  - Adds hand_R_grip (under hand.R) and hand_L_grip (under hand.L), copied exactly from weapon_grip_slot0 / weapon_grip_slot1. They are not skin joints. The old sockets are unchanged.
  - Non-interleaved (0 bufferViews with byteStride). It passes today's 40-joint check.
- skin-R.bin / skin-L.bin: the runtime data used by GLX-SKHANDS in PR #282 (now with the thumb weights).
- thumb-bind.json: local position + quaternion (glTF xyzw) of thumb.R/L.01 (in hand.R/L) and .02 (in .01). The same numbers are inlined in GLX-SKHANDS (THUMB).
- verify3.json: the offline deformation numbers below.
- The 50-joint tips file and tips-R.json are removed: Animations chose the 40-joint version, and that file carried the old thumb. It can be regenerated from tools/sk-hands/ if the .03 joints are wanted later.

## Rig contract kept
Metres, +Y up, +Z front, character right = -X, A-pose. Joints 0-39 keep name, order and parent; only the four thumb binds changed (below). Every finger joint has local +Y down the bone and local +X across the knuckles, so a positive rotation about +X curls toward the palm. Slot mapping is unchanged: `arms[1]` = R = `weapon_grip_slot0` = `visual_arm_slot0_hand`.

| idx | joint | bind position (m) | local +X | local +Y |
|---|---|---|---|---|
| 21 | `hand.R` | (-0.2935, 1.0000, 0.0500) | (0.994, -0.078, -0.073) | (-0.073, -0.995, 0.066) |
| 22 | `finger.R.0.01` | (-0.2815, 0.9320, 0.0560) | (0.994, -0.082, -0.066) | (-0.066, -0.974, 0.216) |
| 23 | `finger.R.0.02` | (-0.2834, 0.9050, 0.0620) | (0.994, 0.082, 0.073) | (0.073, -0.990, 0.119) |
| 24 | `finger.R.1.01` | (-0.2930, 0.9270, 0.0560) | (0.996, -0.067, -0.056) | (-0.056, -0.982, 0.183) |
| 25 | `finger.R.1.02` | (-0.2949, 0.8948, 0.0620) | (0.996, 0.068, 0.061) | (0.061, -0.993, 0.100) |
| 26 | `finger.R.2.01` | (-0.3045, 0.9270, 0.0560) | (0.995, -0.074, -0.061) | (-0.061, -0.978, 0.198) |
| 27 | `finger.R.2.02` | (-0.3064, 0.8974, 0.0620) | (0.995, 0.074, 0.067) | (0.067, -0.992, 0.109) |
| 28 | `finger.R.3.01` | (-0.3160, 0.9320, 0.0560) | (0.992, -0.100, -0.078) | (-0.078, -0.964, 0.253) |
| 29 | `finger.R.3.02` | (-0.3179, 0.9091, 0.0620) | (0.991, 0.099, 0.086) | (0.086, -0.986, 0.140) |
| 30 | `thumb.R.01` | (-0.2778, 0.9810, 0.0520) | (0.469, 0.686, 0.557) | (0.557, -0.719, 0.416) |
| 31 | `thumb.R.02` | (-0.2631, 0.9620, 0.0630) | (0.954, 0.267, 0.137) | (0.137, -0.792, 0.594) |

L side = x-mirror of position; local +Y and +Z mirrored, +X = Y x Z (the same convention as the fingers: finger.L.1.01 X is (0.996, 0.067, 0.056)).
Thumb local +Z (palmar, across the palm toward the fingers): thumb.R.01 (-0.906, -0.298, -0.301), thumb.R.02 (-0.880, -0.322, -0.349).
Local TRS: thumb.R.01 in hand.R p=(0.035471, 0.029501, 0.014430) q=(0.039026, -0.551813, -0.363879, 0.749381); thumb.R.02 in thumb.R.01 p=(0, 0.041476, 0) q=(-0.025946, 0.015027, -0.028050, 0.999157). L = mirror (see thumb-bind.json).

## What the mesh does now
- **Fingers 0-3.** Each finger tube sits on its `.01/.02` chain, with the finger centre 2 mm dorsal of the pivot line at every crease. The lateral offset along local X is kept: rotation about X makes it harmless, and it keeps a natural hand width.
  - Live mesh, for comparison: the centre was 14-20 mm palm-side of the PIP pivot, and the pivot sat about 7 mm outside the skin.
- **Edge loops.** Loops are pulled toward each PIP without adding vertices.
  - Vertex count was not raised, because old patches (1282/1285/1390/MDLHANDMESH) key on 2220 verts.
  - In FP, MDLHANDMESH Loop-subdivides the glove (2220 to 8360 verts), which doubles the loops on every crease.
- **Weights.** Blends run hand→.01 across the MCP (±10 mm, shared between neighbouring fingers on the palm), .01→.02 across the PIP (±9 mm), and hand↔forearm across the wrist (±13 mm). At most 4 influences per vertex; they sum to 1 within 2e-5.
  - Histogram for 0/1/2/3/4 influences (R hand): 0/1328/735/64/93. Weights sum to 1 within 1e-6.
- **Offline LBS, R hand, live → new:**
  - Fist at 1.4 rad on .01 + .02: folded 295 → 44, stretched 223 → 7.
  - TP pilot rule full curl: folded 242 → 4.
  - Most of what's left is tight inner-crease skin buried inside the closed fist.

## Things to decide or tune
1. **Thumb: done, option (a).** thumb.<S>.01 is at the mesh thumb root, thumb.<S>.02 at the IP crease (mid-thumb); local +Y runs down the thumb and local +X is the curl axis.
   - Positive rotation about local +X curls the thumb across the palm toward the fingers (offline: tip-to-palm-centre 77 mm at 0 rad, 54 mm at 0.5, 33 mm at 1.0, 32 mm at 1.4).
   - Thumb weights: smooth hand -> .01 across the web (-16 mm to +26 mm along the thumb) with a lateral falloff of 12 -> 40 mm on the palm, and .01 -> .02 across the IP crease (+-10 mm). At most 4 influences per vertex, sum 1.
   - In the game, GLX-SKHANDS applies the new local position/quaternion, bindQ, along/dorsal/flex (along=+Y, dorsal=-Z, flex=+X local) and the boneInverses to the FP glove's own bone copies, before the new skin weights are written. The shared glTF is not touched, so the base and buff TP models keep their thumbs. Lab: bind-pose check of bone.matrixWorld x boneInverse for thumb.01/.02 vs the hand = 1e-13 on both gloves.
   - The thumb rows in the FP tables (t[0], t[1], tY, tZ) were tuned on the old thumb. tY (twist about +Y) and tZ (swing about +Z) now act on a real thumb: pick and fist still fold ~15-20 triangles in the web at tY 0.9 / tZ 0.6. Smaller tY/tZ would be cleaner (Animations to tune).
2. **Curl values.** The FP POSES / grip tables (ANIHAND, PHAND1360, GUNGRIP, hand magnet) were tuned on the old offset mesh. On the new mesh the same values give a deeper, real curl (pick and musket support hand). Some grips may want slightly less curl, or a seat offset retune.
3. **Third person.** The live TP hand is Grook's buff model (`scottish-buff-v1`), which isn't touched here.
   - In the phone lab the buff TP hand keeps its own GLB data: GLX-ARM1390 does not overwrite it.
   - The buff hand has the same pivot offset issue (12-17 mm on the fingers, 35-50 mm on the thumb). The same builder (`tools/sk-hands/`) can be run on it if Grook wants.

## In-game patch (PR #282, draft)
- `GLX-SKHANDS`. Off before load with `?noSkHands=1` or `window.__noSkHands = true`. Stats are in `window.__skHands`.
- Lab results: applied 2, held 2, late 0, bones 18 per glove (22 names mapped to hand, as expected).

## Thumb v2 numbers (offline LBS, same pose tables as the game, L negates tY/tZ; folded/collapsed/stretched triangles; before = live GLB with an X-axis curl)
| pose | fingers before | fingers after | thumb before | thumb after (R) | thumb after (L) |
|---|---|---|---|---|---|
| empty | 38/9/0 | 0/0/0 | 3/0/12 | 0/0/0 | 0/0/0 |
| block | 158/12/30 | 0/0/0 | 33/0/30 | 0/1/0 | 3/2/0 |
| fist | 209/8/107 | 0/0/1 | 59/0/62 | 15/4/0 | 11/4/1 |
| pick | 205/5/132 | 0/3/1 | 58/1/67 | 18/5/0 | 20/6/1 |
| fingers 1.4 + thumb 1.4/1.2, no twist | 207/7/105 | 0/0/1 | 59/0/69 | 7/4/0 | 11/4/0 |

R-side before numbers shown; L is within a few triangles. Thumb region = 427 (R) / 425 (L) triangles.
Phone lab (844x390, Android UA, phone quality, flock): 0 page errors, 0 console errors, applied 2, thumb 2, held 2, late 0; empty / pick / block / musket / pistol, FP -> TP -> FP. Frame time 16.7-17.1 ms with the patch vs 17.0-17.8 ms without (same 60 fps cap); draw calls and triangles identical.
