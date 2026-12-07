# Modelz work log (box-reset safe: branches pushed to origin)
- 2026-12-07 15:00 GMT: fresh shallow clone /workspace/modelz-work/glencraft (kept on clean main: Animations' gate-state.sh uses it as BASE). Main is 1.2.237; game now lives in game.html (index.html is the lobby). Live URL for the game: https://whatever4567.github.io/glencraft/game.html?glen=1
- Branch modelz/neck2 (worktree /workspace/modelz-work/neck2): glx-mdlneck rebuilt from scratch (old modelz/neck was lost). Source block: src/mdlneck.html, apply with tools/apply_block.py.
- Tools: tools/boot.mjs (shared, Animations' perfwalk imports it: don't break its exports), tools/lab.mjs (face shots on/off + FP), tools/perfwalk.mjs (copy of Animations'), tools/gate.sh (3 back-to-back pairs under /workspace/qa/headless.lock).
- Cloth (job 2) block drafted in src/mdlcloth.html (vertex-shader sway; no cloth bones in the rig).
- Player rig facts: bind space = metres, +z front, neck bone y 1.48, head 1.57; head skin mesh visual_head_hair_eyes_1 (17020 v), linen torso visual_torso_outfit001 (3688 v), kilt tartan visual_kilt_clothing001 (3334 v). QUALITY is a global let ('phone' on Android UA).
- 2026-12-07 16:08 GMT: lab n1 (face on/off shots) queued on headless.lock behind ~8 jobs; next free version is 1.2.242+ per NOTICES.md.
- 16:32 GMT: main is 1.2.242 (__aniState live). neck2 and cloth rebuilt on top of it (clean re-apply, no rebase conflicts). Requeued neck cycle n2 + cloth lab c1.
- 17:29 GMT: neck fixed (vUv compile error; collar loop now 120 verts, max move 7.5 mm), lab n4 clean: face shots lab/n4/zoom.png. Queued hold1 (cloth lab + neck gate).
- 17:50 GMT: cloth lab c3 clean on __aniState: idle 0 sway, run drag<=5 cm, kilt-in-leg vertex counts on<=off every sample, swim ok, gun fades out (amp 0.05), leg armour hides kilt, chest armour covers sash. Shots lab/c3. Test tests/v1506-mdlcloth.cjs.
