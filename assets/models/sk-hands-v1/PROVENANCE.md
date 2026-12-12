# sk-hands-v1 (GLX-SKHANDS, Skulpter)

Re-sculpted first-person glove hand skin for the existing `GLOVE | R/L articulated finger 0` HeadSkin primitive
(2220 verts per side) from `scottish-base-v2/scottish-base.glb`, used by `__handsFp1285` (FP glove).

- Same vertex count, order, UVs, index buffer, material and textures. Only positions, normals, JOINTS_0 and WEIGHTS_0 change.
- Starting shape = the GLX-ARM1390 fingertip-pulp sculpt (`fp-hands-1390/skin-*-pos.bin`), so the pulps are kept.
- Fingers 0-3 straightened onto their locked `finger.<S>.<d>.01/.02` chains (pivot inside the finger; finger centre 2 mm
  dorsal of the pivot line), length and lateral spread kept; palm/web band blended with a harmonic solve.
- Edge loops pulled toward each PIP crease (Gaussian axial pull, same vertices).
- Weights: hand->.01 across the MCP (+-10 mm, split between neighbouring fingers on the palm), .01->.02 across the PIP
  (+-9 mm), hand<->forearm across the wrist (+-13 mm). <= 4 influences per vertex, sum 1. Bones/binds untouched.
- Thumb (v2): thumb.<S>.01/.02 re-bound onto the real mesh thumb (R: .01 (-0.2615, 0.967, 0.035) at the thumb root, .02 (-0.2445, 0.934, 0.0165)
  at the IP crease; L = x-mirror; local +Y down the thumb, local +X = curl axis, positive +X curls across the palm toward the fingers).
  Thumb geometry is not moved; its weights are re-done as smooth hand->.01->.02 blends (web -16/+26 mm, IP +-10 mm, lateral falloff 12->40 mm).
  The runtime patch applies the new local TRS + boneInverses to the FP glove's own bone copies only (numbers in THUMB inside GLX-SKHANDS,
  also thumb-bind.json in the handoff).
- `skin-R.bin` / `skin-L.bin`: float32 position xyz (2220x3), float32 normal xyz (2220x3), uint8 joints (2220x4),
  float32 weights (2220x4), glTF accessor order and space. L is the exact x-mirror of R (as in the source GLB).
- Built by `tools/sk-hands/` (python3 + numpy + scipy). `window.__noSkHands = true` / `?noSkHands=1` (before load) keeps the live hand.
- `scottish-base.glb` is not replaced.
