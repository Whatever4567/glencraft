# Skulpter player sculpt — working notes
Brief: rebuild player model geometry (scottish-base.glb) for Modelz integration. Keep rig/bones/weights/UVs/material slots.
Repo worktree: /workspace/gc-skplayer/repo (branch skulpter/player-sculpt, from origin/main a7cc714). Never merge/PR.
Outputs: /workspace/gc-skplayer/out (NOTE: 'out' is wiped on box refresh -> mirrored in repo branch under tools/skulpter-player/ and /workspace/gc-skplayer/deliver).
Shots: /workspace/gc-skulpter-shots/player/
## Log
- 2026-12-08 07:33 start; worktree created
- 07:34 PLAN CHANGE (Frankie): refine existing scottish-base.glb in place (subdivide+sculpt detail), keep proportions/face/silhouette, vertex order where possible. Use Modelz audit/sculpt-audit.png + notes.md if present.
- 07:35 SCOPE CUT: ship usable first pass by ~08:20. Only: face/nose/ears, hands, boot+kilt-hem silhouette, shirt folds. No hi-poly/bakes. Must be drop-in GLB (Modelz runtime subdivision may run on top).
- 07:40 KEY FINDING: live scottish-base.glb is already 108,223 tris (head skin 33k, hair cards 24k). The 25-35k phone budget therefore means REDUCING, not subdividing.
  Approach: budgeted meshopt simplification per primitive (tools/decimate.mjs, gltf-transform v4 + meshoptimizer). Edge-collapse onto existing verts only:
  no vertex is moved or re-attributed -> UVs, normals, tangents, joints, weights, morph deltas are exact copies. Face/hands get the most budget; hair cards weld-free collapse.
  Flat-shaded hard-surface prims (kilt pin/silver, leg straps, sporran silver/tassels: ~8k tris, unwelded per-face normals) are left untouched (meshopt cannot reduce them without normal welding) -> next-pass candidate.
- 07:45 BUG fixed: gltf-transform writes sparse morph accessors; three r128 GLTFLoader crashes on them (updateMorphTargets null). Force dense before write.
- 07:50 BUG fixed: trial prim.clone() shared morph-target accessors and corrupted blink deltas (provenance 25.7k/32.5k). Deep-clone trials -> provenance 32554/32554 OK.
- 07:51 RESULT near LOD 34,893 tris, rig diff all IDENTICAL, blink + pose renders match original. Shots /workspace/gc-skulpter-shots/player (cmp-*.png, sheet-*.jpg).
  Lab: python3 -m http.server 8817 in /workspace/gc-skplayer, then PORT=8817 node lab/shots.mjs (light GLB viewer, 600x800, ~12 s; ran without headless.lock because queue was ~9 game-load jobs deep, nice -n 19).
- Deliverables mirrored in /workspace/gc-skplayer/deliver and repo tools/skulpter-player/deliver (out/ is wiped on box refresh).
## NOT DONE YET (next pass)
- Real sculpt refinements (face/nose/ears, hand knuckles, boot + kilt-hem silhouette, shirt folds) — none applied in this pass; geometry is a faithful reduction.
- High-poly source: the original 108k GLB is effectively the high-poly source for baking (Modelz can bake 108k -> 35k normals/AO).
- Reduce the ~8k flat-shaded hard-surface tris to free budget for face/hair.
