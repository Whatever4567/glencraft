# Scottish buff highlander — v2 (preview only, NOT live)

v2 replaces the v1 files at the same paths (v1 is still in branch history at commit 4cd9347).
Nothing is merged or wired into game.html.

## What changed vs v1
- Much stronger build: chest width 0.194 -> ~0.30 m, chest front pushed forward ~6 cm (pecs fill the shirt),
  rounded delts + traps, lats for a V-taper, upper arm girth ~1.6x, forearm ~1.3x, thicker neck and calves.
  Face, hair and eyes untouched (neck-only change below y 1.555).
- Fingers: .01/.02 joints untouched; finger meshes moved onto those locked pivots (they sat 1.5-2.6 cm off the
  finger centreline). New .03 joints placed on the finger centreline at the last knuckle. Weights blended across knuckles.
- Sock laces: the spiky strands are hidden (vertices kept, so indices are stable) and replaced by clean
  criss-cross ties on the hose.
- Bracers: rigid (forearm-only weights), shortened so they stop before the wrist.

## Files and budgets
| file | tris | budget | size |
|---|---|---|---|
| scottish-buff-with-jetpack.glb (TV) | 110,867 | <=113,815 | 18.3 MB |
| scottish-buff-near-jetpack.glb (phone) | 67,382 | <=70,501 | 16.7 MB |
| scottish-buff-far.glb (far) | 7,442 | ~8k | 1.3 MB |

## Rig (unchanged contract)
- 58 joints: 0-39 identical to the live model (names, order, parents, rest TRS; inverse binds within 1.2e-7).
- 40-49 finger/thumb .03 (L first, then R), 50-55 kilt_FL/FR/BL/BR/L/R, 56-57 sporran_01/02.
- Sockets (not joints, no weights): hand_R_grip, hand_L_grip, camera_eye (under head).
- Max 4 weights per vertex, non-interleaved, 2K textures in the TV/phone files (4K sources kept off-repo).
- Kilt bones present -> GLX-MDLCLOTH (__noMdlCloth) must be OFF for this model.
- glTF-Validator: 0 errors on all three files.

## Still rough
- Full fist (~3.7 rad curl) reads as a claw with small slivers on the knuckle row; ~1.5 rad curl is clean.
- Kilt opens at the front in walk/run/squat (inner thigh visible) — needs Animations-side kilt drive or a mdlcloth replacement.
- Shirt shoulder corners flap a little at elbow 120 and squat.
- Cuff mouth can read as a hoop from a high angle when the wrist flexes.

---

# scottish-buff-v1: the buff kilted Highlander (PREVIEW, not wired into the game)

This is an incremental upgrade of `scottish-base-v2` (TV `scottish-base-with-jetpack.glb`, phone `scottish-base-near-jetpack.glb`), not a rebuild.
- Same meshes, vertex order and UVs. Head, face, hair, eyes and morph targets are untouched; only the hair index buffer is trimmed.
- The body is sculpted in place by a smooth volumetric field, weighted by the existing skin weights, and normals and tangents are carried through the field's Jacobian. The changes are:
  - broader chest and lats with a V-taper
  - flatter pecs and a lean belly
  - trapezius slope, deltoids, biceps and triceps
  - forearms about 1.3x near the elbow
  - calves about 1.35x at the back, thighs about 1.1x
- Shirt, sash, pack straps, hose, garters and laces sit in the same field as the body, so they stay layered and don't clip.

| File | Use | Tris | Joints | Mesh nodes | Max texture | Size |
|---|---|---:|---:|---:|---:|---:|
| scottish-buff-with-jetpack.glb | near, TV/desktop | 113,745 | 58 | 9 | 2048 | 18.2 MB |
| scottish-buff-near-jetpack.glb | near, Phone (GLX-MDLPHONENEAR slot) | 70,260 | 58 | 9 | 2048 (head) / 1024 (new FP maps) | 16.7 MB |
| scottish-buff-far.glb | far LOD (16 m+) | 7,505 | 58 | 9 | 256 | 1.3 MB |

- All three files are non-interleaved, uncompressed and use PNG/JPEG. There is no KTX2, Draco or meshopt, because the player loader doesn't have them.
- They pass glTF-Validator with 0 errors. The remaining warnings are infos only: empty socket nodes and unused source images.
- The 4K sources for the FP arm skin and bracer maps are kept OUT of the repo, at `/workspace/qa/player-buff/tex4k/` on the box.

## Rig (follows ANIMATION_RIG_SPEC.md)
- **Joints 0-39** are byte-identical to the live rig: same names, order, parents, node TRS and inverse bind matrices (max diff 1.2e-7). The relaxed A-pose is unchanged.
- **Joints 40-57** are new. They are children of existing joints:
  - 40-44: `finger.L.0.03`, `finger.L.1.03`, `finger.L.2.03`, `finger.L.3.03`, `thumb.L.03`
  - 45-49: the same for R
  - 50-55: `kilt_FL`, `kilt_FR`, `kilt_BL`, `kilt_BR`, `kilt_L`, `kilt_R` (under `pelvis`, at y 1.0, local axes = pelvis axes)
  - 56-57: `sporran_01` (strap/top, under `pelvis`) and `sporran_02` (bag and tassels)
- **Non-joint sockets:**
  - `hand_R_grip` (under `hand.R`) and `hand_L_grip` (under `hand.L`), each a copy of the TRS of `weapon_grip_slot0` / `weapon_grip_slot1`. The original sockets are kept.
  - `camera_eye` under `head` at (0, 1.678, 0.063), +Z forward.
- **Weights:** 4 or fewer per vertex, summing to 1.
  - Kilt: the waistband is on `pelvis`. The hem (t = smoothstep 0.98→0.62 by height) blends between the two nearest kilt bones by angle, with a thigh share of (0.35 + 0.25·fz²)·t².
  - Sporran: blends pelvis → sporran_01 → sporran_02 by height.
  - Finger weights on the arm-skin meshes are rebuilt geometrically along each finger chain, which removes the old "hand-weighted fingertip" spikes.
- **New bones are undriven, so they sit at rest.** The game's 40-joint check (`Pilot skeleton mismatch`) must be relaxed behind a flag before this file can load.
- **Kilt bones and GLX-MDLCLOTH:** if the kilt bones are driven, turn GLX-MDLCLOTH off (`__noMdlCloth`) for this model, or the kilt will double-swing. The load-time kilt reweight in `__mergeScottish1236` should also be skipped for this model, because the weights are already authored.

### Mixamo aliases
- Hips=pelvis, Spine=spine.001, Spine1=spine.002, Spine2=none, Neck=neck, Head=head
- Left/RightShoulder=clavicle.L/R, Arm=upper_arm, ForeArm=forearm, Hand=hand
- HandIndex1-3 = finger.X.0.01/.02/.03, Middle = finger.X.1.*, Ring = finger.X.2.*, Pinky = finger.X.3.*, Thumb1-3 = thumb.X.01/.02/.03
- UpLeg=thigh, Leg=shin, Foot=foot, ToeBase=none
- At runtime, three r128 strips the dots, so `thigh.L` becomes `thighL` and `finger.L.0.03` becomes `fingerL003`.

### Kilt and sporran driver used in the deformation previews (reference for Animations)
- `th` = thigh forward swing in radians (+ = knee forward), applied as a model-space delta about X on the rest world orientation, the same way as the game's `rotate()`.
- Front bones (FL/FR): swing = 0.95·max(th,0) + 0.25·min(th,0).
- Back bones (BL/BR): swing = 0.95·min(th,0) + 0.25·max(th,0).
- Side bones (L/R): swing = 0.55·th.
- Bone rotation = −swing about model X.
- `sporran_02`: −0.5·max(thL,thR,0).
- Add a damped spring on top for flow. Skip it beyond 16 m or off screen.
- Fingers: positive rotation about local +X curls toward the palm, the same as `.01`/`.02`. The previews use a full fist of .01 1.15, .02 1.30, .03 0.95 rad.

## UV and atlas plan (for Visualz)
- The existing UVs are kept. The body is **per-material tiled**, not atlased:
  - linen shirt and sash
  - tartan kilt
  - hose
  - leather (belt, sporran back, garters, laces)
  - fur
  - brogues
  - the head skin atlas (2048)
- Tiled CC0 maps from `/workspace/visualz-kilt-tex/` drop straight into those materials: colour, normal, ORM (occlusion R, roughness G, metal B).
- There are 2 new materials with their own UVs:
  - `FP_ArmSkin`: the forearm, hand and finger skin of `visual_arm_slot0/1_hand`. It uses a unique 0-1 UV, linearly remapped from the old head-atlas region u 0.565-0.765, v 0.115-0.995. Its maps are basecolor, normal and ORM (2048 in the GLB, 4096 source).
  - `FP_BracerLeather`: the bracer tubes. u wraps the forearm twice and v runs elbow→wrist. Its maps are basecolor, normal and ORM (1024 in the GLB, 2048 source).
- **A single body atlas was NOT made.** It would need a full UV re-layout, which would break the existing tiled detail and the index-based patches. A tiled 512-1K material looks sharper than a 4K atlas at this size.

## Mesh layout and in-game compatibility
- The 9 region mesh nodes are kept: `visual_head_hair_eyes`, `visual_arm_slot0_hand` (R), `visual_arm_slot1_hand` (L), `visual_torso_outfit`, `visual_leg_slot0/1`, `visual_kilt_clothing`, `visual_sporran_clothing`, `gear_white_pack`. The other 10 regions are copied in from the crystal-armour file at load.
- **They were not merged into 1 body mesh.** That would break the region-visibility toggles, helmFit/packFit, the FP glove split and the armour merge (conflict C4).
- FP arms are their own skinned mesh nodes on the same skeleton: sleeve, upper arm, forearm, hand, plus the bracer primitive.
- New primitives are appended at the END of the meshes, so existing vertex indices are unchanged:
  - shirt side panels (546 v / 960 t) in `visual_torso_outfit`
  - bracers in the arm meshes
- The index-based patches (gloves 1282/1285, torsoSides1262, aBack1284) still see the same topology. They should still be A/B checked: torsoSides1262 V1SIDES now overlaps the new built-in side panels and should be gated off for this model.
- Phone: the v1.2.276 chest/belly push was replaced by this sculpt on the prims that share vertex order, so the buff field isn't applied twice.

## Known rough edges
- **Full fist:** the finger joints are locked by the spec, and they sit 1-2 cm off the finger geometry. The fingers are separate open-ended tubes, so a full fist opens visible seams at the knuckles. The current game curl (about 0.7 rad) is fine. A clean AAA fist needs the finger joints moved (a spec change) or a new hand mesh.
- **Not done:**
  - corrective blend shapes, because the game has nothing to drive them
  - new edge loops or retopology, because existing topology was kept for patch compatibility
  - sword, satchel and strap
  - a Mixamo clip test, because Mixamo needs an Adobe login; hand-keyed poses were used instead
- **Not visible in raw previews:** the sock laces show spiky strands, which is pre-existing in the source mesh. The runtime finish patches (neck v1.2.259, smoothing v1.2.273/274) don't run in the preview viewer.
