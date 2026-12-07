# GLX-SKMOBS (Skulpter mob sculpt) - stopped at 50% usage, no game code written yet
Findings (live main 1.2.257):
- Mobs: sheep -> sheep2.glb (skinned, 1293 verts, Int16 quantized, morph targets, glStyle bake => vertexColors=true + box UVs + 2k HD map),
  pig -> pig3.glb (23k verts, MeshStandard, no vertex colours), haggis -> haggis2.glb (5005 verts, skinned) + tam meshes.
- Hooks: window.__c135.post (runs on attach, push at end of file so it runs last) and __c135.frame (per-frame, for LOD).
- Likely cause of "black sheep" in other attempts: sheep material has vertexColors=true after glStyle, so any added/merged geometry
  without a 'color' attribute renders black. Any addon must copy color+uv+skin from nearest base vertex, pad morph attributes.
- Plan: per model, one merged geometry (base + wool puffs / fur locks), swapped onto the base SkinnedMesh near the camera,
  original geometry far away or with ?noSkMobs=1. Zero extra draw calls, zero new materials.
- Draft PR 239 (GLX-SCULPTMOBS1548) by another bot is the earlier attempt.
- Test harness: tests/sk-mobs-lib.mjs (boot, stage, pin, clean close-up render + mob-pixel colour stats), sk-mobs-probe*.mjs.
