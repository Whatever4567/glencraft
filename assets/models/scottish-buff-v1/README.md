# Scottish buff highlander — v3.1 texture pass (preview only, NOT live)

New commit on top of v3 (7c3a3ec), which stays in history. Nothing merged, game.html untouched.

## Changes
- Linen (Visualz linen-fur/linen) on the shirt/sleeves (Scottish_Linen_eee6d6). Shirt UVs scaled x0.5 so the weave
  reads as cloth, not a fine grid. Sleeve weave slightly coarser than v3.
- Fur (Visualz linen-fur/fur) on the sporran (Scottish_SporranFur_d9cfbd). The sporran's v already runs vertically
  (down the sporran), so no UV rotation was needed; the rotated test looked like horizontal streaks.
- Sizes: linen/fur 2048 on TV, 1024 on phone (phone tileables otherwise 512 as in v3). ORM packed R=AO G=rough B=metal,
  occlusion uses TEXCOORD_1 (= TEXCOORD_0). Colour maps: set LinearEncoding in the game (renderer outputs linear).
- Texture swap in place (old linen/fur images pruned). Non-alpha PNG textures re-encoded as JPEG (colour q85, normal/ORM q88);
  alpha masks (lashes, brows, eyes) kept PNG. Face/brows/eyes checked unchanged.
- Puffy shirt over the delts calmed: the sculpt displacement of the shirt yoke on the shoulders is diffused over the
  original mesh (removes the crumpled flaps), and the sleeve cap top is pulled 39% back toward the original cap profile.
  Front-on shoulder width unchanged (half-width 0.298 m at y1.40, 0.307 m at y1.44).

## Files
| file | tris | size |
|---|---|---|
| scottish-buff-with-jetpack.glb (TV) | 110,867 | 23.18 MB (v3 25.67) |
| scottish-buff-near-jetpack.glb (phone) | 67,382 | 14.96 MB (v3 18.05) |
| scottish-buff-far.glb (far) | 7,432 | 1.36 MB |

Rig: 58 joints, 0-39 identical (IBM 1.2e-7). glTF-Validator 0 errors.

---

# Scottish buff highlander — v3 (preview only, NOT live)

v3 replaces v2 at the same paths (v1 = 4cd9347, v2 = dfa993f stay in branch history). Nothing merged, game.html untouched.

## What changed vs v2
- Shoulders: front-on shoulder width ~1.25-1.3x v2 (half-width at y1.40: 0.239 -> 0.298 m). Big capped delts pushed out/up
  past the locked shoulder joints, higher trap slope into the neck. Outer delt mass skinned as an upper_arm/clavicle blend (60/40).
- Shirt: ragged yoke shoulder outline smoothed; yoke corners tucked under the sleeve cap and given sleeve weights (no flapping).
  Arm skin under the sleeve clamped 5 mm inside the sleeve and rides the sleeve weights (no skin through the sleeve cap).
- Bracer: wrist end closed with a wide inner lip; rigid forearm weights (no loose ring).
- Kilt: front apron = pelvis + kilt_FL/FR blend (smooth across the centre), thigh share cut by 75%, faster ramp onto the kilt bones.
  Upper thigh skin slimmed under the kilt (hidden at rest). Sporran rides kilt_FL/FR.
- Fist: weights diffused across the finger webs / knuckle row.
- Textures (Visualz): FP_ArmSkin 2048 bake (phone 1024), FP_BracerLeather 1024 bake (phone 512), leather_dark -> brown leather,
  boot -> brogues, buckle -> silver (metalness 0.7). ORM packed R=AO G=rough B=metal; occlusion uses TEXCOORD_1 (shares the
  TEXCOORD_0 accessor). Kilt tartan and hose sets were tried and NOT used (tartan changed the look/sash match; hose read khaki at distance).
- UVs: arm and bracer UVs unchanged from v1/v2 (no re-bake needed).

## Files and budgets
| file | tris | budget | size |
|---|---|---|---|
| scottish-buff-with-jetpack.glb (TV) | 110,867 | <=113,815 | 25.7 MB |
| scottish-buff-near-jetpack.glb (phone) | 67,382 | <=70,501 | 18.1 MB |
| scottish-buff-far.glb (far) | 7,432 | ~8k | 1.4 MB |
Max texture 2048 (TV), phone tileables 512. glTF-Validator 0 errors on all three.

## Kilt drive for the Animations bot (what the previews use)
- kilt_FL and kilt_FR together (apron moves as one): swing forward = min(max(thighL, thighR, 0) * 0.95, 1.3 rad).
- kilt_BL/BR: back swing = max(min(thighL, thighR, 0) * 0.9, -0.6 rad). kilt_L/R: own thigh * 0.5, clamped +-0.5 rad.
- sporran_02: 0.5 * max(thighL, thighR, 0).

## Still rough (v3)
- Fist: small palm-side slivers between fingers at ~1.5 rad and full curl (palm skin folds through the curled proximal
  phalanges; weights can't remove it — needs extra edge loops on the palm web or a corrective fist blend shape).
- Squat: knees come out past the apron hem (thigh longer than the apron); the ring flare is gone.

---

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

## v3.2 (preview only, not live): Highlander target pass (reference-target.jpg)
Changes on TV + phone:
- New: clean leather crossbody strap (right shoulder -> left hip) with 2 pewter buckles; bracers 1.42x longer, flared, 21 silver studs each; sporran chain (links on TV, tube on phone); frayed kilt hem (TV only); sleeves fitted to the arm with rolled cuffs; collar lapel flaps flattened into an open V.
- Props as separate non-skinned meshes the game can hide: `prop_claymore` under `back_weapon_socket` (child of spine.002), `prop_satchel` under `hip_satchel_socket` (child of pelvis, RIGHT hip as in the reference). Hide with `obj.getObjectByName('prop_claymore').visible=false`.
- Face: squarer jaw, fuller chin, stronger brow (all head prims moved by the same field, so the blink/look morph targets still work); stubble and eye-socket shading painted into the existing head colour map; irises recoloured hazel; darker brows; messier hair (TV hair thinned 21.2k -> 13.1k tris).
- Skin warmer/tanned; forearm veins in the existing FP_ArmSkin colour and normal maps (no new maps). Tartan darker green/navy (kilt + sash).
- Baked per-vertex AO in COLOR_0 (unsigned byte, normalized; rest pose, 32 rays). GLTFLoader turns on vertexColors automatically.
- Perf: 1-triangle sock-lace prims removed. Yoke/shoulder skin weights smoothed (Modelz's stretched yoke triangle: forward-arm test went from 1.8 cm -> 15.2 cm to a worst case of 1.4 -> 4.9 cm at the armpit with arms overhead).
- Colour stays LinearEncoding in game (matches previews).
- `realism-r128.js`: optional phone-safe shader patch (skin wrap-light SSS, cloth sheen rim). Call `GlencraftRealism.apply(root)` after load.

Files (fallbacks are the plain names):
| file | what |
|---|---|
| scottish-buff-with-jetpack.glb / .meshopt.glb | TV |
| scottish-buff-near-jetpack.glb / .meshopt.glb / .ktx2.meshopt.glb | phone (plain = non-meshopt fallback) |
| scottish-buff-far.glb / .meshopt.glb / .ktx2.meshopt.glb | far: 1 material, 1 x 256 atlas, 2 draws (body + jetpack), 8.5k tris, no props |
| scottish-buff-fp-arms.glb / .meshopt.glb / .ktx2.meshopt.glb | first-person arms copy, same 58-joint skeleton (the arms are still in the near file too) |
Meshopt uses `--quantization-volume scene` (1 skin, 58 joints kept). KTX2 = ETC1S colour/ORM + UASTC normals; needs KTX2Loader + Basis transcoder.

GPU memory estimate (textures w*h*4*4/3 decoded, KTX2 1 B/px *4/3; geometry = accessor bytes):
| variant | file MB | textures | tex GPU MiB | geo GPU MiB | total GPU MiB | draws | materials | tris |
|---|---|---|---|---|---|---|---|---|
| phone near (fallback) | 14.93 | 35 | 153.8 | 7.2 | 160.9 | 52 | 26 | 70,252 |
| phone near meshopt | 8.35 | 35 | 153.8 | 3.1 | 156.8 | 52 | 26 | 70,252 |
| phone near KTX2+meshopt | 12.49 | 35 | 38.5 | 3.1 | 41.6 | 52 | 26 | 70,252 |
| far | 0.76 | 1 | 0.3 | 0.7 | 1.0 | 2 | 1 | 8,456 |
| far meshopt / KTX2+meshopt | 0.15 / 0.15 | 1 | 0.3 / 0.1 | 0.3 | 0.7 / 0.4 | 2 | 1 | 8,456 |
| fp arms / meshopt / KTX2+meshopt | 3.89 / 3.43 / 5.54 | 12 | 64 / 64 / 16 | 0.6 / 0.3 / 0.3 | 64.6 / 64.3 / 16.3 | 10 | 4 | 15,192 |
| TV / meshopt | 23.77 / 18.38 | 35 | 345.7 | 9.8 / 4.0 | 355.6 / 349.7 | 53 | 26 | 108,665 |

Rough spots: shirt torso still boxy at the yoke; a few small collar fragments; draw calls went up (+9 on phone, from the new strap/studs/chain/cuffs/props prims); the sash is still a flat ribbon; the claymore guard reads as a large hoop from some angles.
