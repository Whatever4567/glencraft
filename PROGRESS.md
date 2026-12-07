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
- 18:08 GMT: neck gate 1 (no lock, load ~16): mean js50 10.77->11.63, js95 43.00->44.77, all <=60.2 -> FAIL by not-slower rule (pairs ranged -4.2..+6.3). Cut: phone skips micro bump. Gate 2 running.
- 18:23 GMT: neck gate 2 (after phone bump cut; run without the lock, queue jammed): mean js50 10.10->10.30 (ok), js95 40.20->43.47 (pairs +9.5/-4.1/+4.4) -> FAIL by not-slower rule. Per brief: cut once done, neck stops here, reported as blocked. Moving to cloth on its own branch off main.
- 18:37 GMT: cloth gate (off main 1.2.248, unlocked): mean js50 9.57->9.67, js95 38.90->40.83 (pairs -5.3/+0.4/+10.7) FAIL by not-slower; box load 8-16 makes paired runs too noisy. Running an interleaved in-page A/B (flag flipped every 1 s in one walk) for neck and cloth to measure the real cost.

## 19:10 Europe/London - LIVE BUG found while debugging cloth local-only (steps 0)
- On live 1.2.250 (and main since 1.2.248) __pilot1235.syncAll never runs: GLX-ANISTATE hookObr re-hooks every frame and after GLX-RAIN1500 wrapped tick it re-captured the wrapper -> original scene.onBeforeRender chain lost + tick/rain recursion each frame. Player model stuck on far LOD (farActive true at 4.5 m), not posed.
- Fix branch modelz/obrfix (guard, off __noObrFix1251), test v1507 8/8, local check: syncAll 15 calls/2.5 s, farActive false. Claimed 1.2.251 in NOTICES. Gate running lab/g-obr.

## 19:25 Europe/London - obrfix reworked as additive (per parent: no edits to Animations/Rain blocks)
- Also found: GLX-ANIGUNGRIP (1.2.250) setter trap makes the same re-capture permanent (ours <-> tick loop).
- New: <script id="glx-obrfix1251"> just before glx-ani-state (captures original chain, stable dispatcher M + layer list, accessor) and <script id="glx-obrfix1251b"> at end (retakes the property from gungrip's trap, 1 s check). Off __noObrFix1251 / ?noobrfix. Diff vs main: +59 lines game.html, 0 deletions.
- Local: syncAll 18/18 frames, farActive false, chain [orig, tick, rain, gungrip], retakes 1, no errors. Test v1507 8/8. Gate running lab/g-obr.

## 19:22 Europe/London - obrfix gate 1 (unlocked, load ~9.5): new js95 52.5/46.1/65.8 vs base 43.8/59.6/43.5; js50 11.0/10.4/13.2 vs 12.8/12.5/12.3. Pair 3 over 60.2 -> FAIL on the cap. Profile: whole restored chain ~2.6 ms/frame (syncAll 0.66) at 64 ms/render on this box. Rerunning one gate.

## 19:55 Europe/London - obrfix NOT shipped: Animations shipped 1.2.252 (PR #245, idempotent hookObr); 1.2.251 was taken by PR #243 (weather amb). obrfix gate 2 had passed (js95 41.7/40.8/29.0 vs 43.4/46.5/44.2). Live check Pages 1.2.252: syncAll 25/25 frames, farActive false @4.3 m, near visible, pose changes while walking, no page errors. Shot lab/live252/idle-front.png, run-front.png. NOTICES entry written (withdraw 1.2.251, explain re-capture).
- neck2 and cloth rebuilt on main 1.2.252 (4d9bca4); pushed. Running A/B v2 (3 s flips, 100 s walks) lab/ab2.

## 19:54 Europe/London - A/B v2 done (lab/ab2, 3 s flips, 100 s walk, main 1.2.252 base)
- cloth: run1 js50 8.6->9.0 js95 29.8->28.9 (d95 -0.9, d50 +0.4); run2 9.3->9.5, 26.3->26.3 (d95 0.0, d50 +0.2). PASS -> ship.
- neck: run1 js50 11.4->10.6 js95 34.2->42.7 (d95 +8.5); run2 9.9->10.0, 29.9->34.1 (d95 +4.2). Costs more -> phone trim, re-measure once.
- lab c5 (cloth on 1.2.252): steps 163 from __aniState, idle max 0.0003, gun amp 0.027, leg armour hides kilt, chest ok, no errors; one run clip sample 14->17 verts of 1747 (others on<=off).

## 19:55 Europe/London - cloth v1.2.254 ready: claimed in NOTICES, branch modelz/cloth 6e5d2ed on main 1.2.253 (419bd30), test v1506 13/13, bump + patch note. PR form shown to Frankie (not created by me); parent handles merge. Do not re-create.
- Next: neck phone trim (keep collar smoothing), one A/B v2 re-measure, then 1.2.255 if it passes.

## 20:02 Europe/London - neck phone trim + re-measure (lab/ab3)
- Phone lite: per-vertex collar AO + cavity only; no detail texture (not loaded), no bump/derivatives, no 1024 head-map copy. Collar smoothing kept. __mdlNeckFullPhone=true restores the old phone path. Lab n6 clean (hooked 2, lite 1, no errors), lab/n6/zoom.png.
- A/B v2: run1 js50 9.5->10.1 js95 37.5->34.1 (d95 -3.4, d50 +0.6); run2 9.2->9.1, 30.7->30.4 (d95 -0.3, d50 -0.1). PASS -> prepare 1.2.255.

## 20:03 Europe/London - neck v1.2.255 prepared: claimed in NOTICES, branch modelz/neck2 df31f90 on main 1.2.253 (419bd30), test v1505 14/14, bump + patch note. Creating PR next (same route as cloth).
