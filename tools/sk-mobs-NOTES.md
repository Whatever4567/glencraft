# GLX-SKMOBS (Skulpter mob sculpt) - working notes (resume from here)

Branch `skulpter/v1.2.262-sk-mobs` = origin/main (1.2.261) + PR #239's GLX-SCULPTMOBS1548 block (ported unchanged, then parked)
+ new GLX-SKMOBS block. Version claimed: 1.2.262 (1.2.263 is claimed by PR #230). NOT merged, NOT released.

## Files
- `tools/sk-mobs-src/skmobs.js`  - the source of the `<script id="glx-skMobs">` block (edit here, then `python3 tools/sk-mobs-src/inject.py`).
- `tools/sk-mobs-src/inject.py`  - idempotent: (re)injects the block before `</html>` and parks the PR #239 apply() (opt-in `window.__sc1548v1 = 1`).
- `tests/sk-mobs-lib.mjs`        - phone-lab helpers (boot / stage / pin / close-up render).
- `tests/sk-mobs-verify.mjs`     - before/after shots (flag off/on, same angles), bounds, LOD/sheared check, fps/js95 ABAB. Run under the lock:
  `cd <repo> && python3 -m http.server 15621 --bind 127.0.0.1 &` then `flock /workspace/qa/headless.lock node tests/sk-mobs-verify.mjs`
  (OUT=/workspace/gc-skulpter-shots/mobs/after/raw by default).
- `tests/sk-mobs-bounds.mjs`     - bounds probe used on the PR #239 build.
- Lab (fast, no game boot): /workspace/qa/skmobs/lab (`node run.mjs`, `?f=pig3&dbg=1` = displacement heat map), `grid.py out side,q34,front`.

## Off switches
`window.__noSkMobs = 1`, `?noSkMobs=1`; the old `window.__noSculptMobs1548` / `?nosculptmobs` also turn it off.

## What PR #239 got wrong (findings)
1. ROOT CAUSE of the +-5e6 bounds (game6.log): PR #239 took sculpted vertices back into bind space with `mesh.bindMatrixInverse`.
   three.js r128 skinned meshes in bindMode 'attached' reset bindMatrixInverse to inverse(matrixWorld) EVERY frame, so it is not
   inverse(bindMatrix). A geometry built while the mob stood at the origin came out fine; one built lazily after the mob was placed in
   the world was shifted by the inverse world matrix (lab repro /workspace/qa/skmobs/lab/rc.html: sheep bounds ~(-690,-133,-672) vs ~230
   for the original), and the skinning then multiplied that error out to +-5e6. Fix: `BI = bindMatrix.clone().invert()` (GLX-SKMOBS).
2. Its new geometry dropped the sheep's 5 morph targets (breath, blink, ears, mouth) while the material keeps morphTargets on,
   and had morphTargetsRelative=false, so base influence became (1 - sum) -> the mesh would shrink when a morph plays.
3. Dark scaly sheep plates: icosahedron "clumps" with flat facets + a baked darkening multiplier (AO 0.72-0.84) in a patched shader.
   That multiplier is shading (Visualz territory) - removed in GLX-SKMOBS (no shader/material changes at all).
4. Pig barely changed: it assumed the pig faces -z. pig3 faces about +z and is turned ~9 degrees in its own space; bone names lie.
   GLX-SKMOBS finds the long axis (PCA) and the true left-right axis from the two ear tips, the snout from the front-most centre.
5. Haggis identical: its fur detection read the texture under the game's restyle; GLX-SKMOBS uses bones + the model's own texture
   only to keep horns (grey) and the face/nose (geometry box) out of the coat.

## Method (GLX-SKMOBS)
- Per source geometry (shared by every mob of that kind), built lazily the first time one comes near (one build per 400 ms tick max).
- Weld seams, region mask per model (smoothed, exactly 0 where refinement stops), midpoint subdivision of region triangles only
  (Phong-tessellation midpoints inside, straight midpoints on "hard" edges next to unrefined triangles -> no cracks),
  displacement in bind space, normals = original normal + (sculpted face normal - unsculpted face normal).
- Every new vertex = barycentric mix of <=3 original vertices: colour, UVs, all extra attributes, top-4 skin weights, morph deltas.
  Base vertices keep their index order. Colours re-synced if the game rewrites the source colour attribute.
- sheep2: 3 levels on the fleece (2290 -> ~31k tris), Worley "dome" clumps (0.125) + curls (0.055) + 0.024 loft, less under belly.
- haggis2: 1 level (6418 -> ~16.6k tris), locks = Worley cells stretched 3x downwards, lower coat longer + hangs, brow fringe.
- pig3: no refinement (37k tris already); snout drawn forward + rim + nostrils, ears bigger, jowls, 3 throat rolls, 2 neck-top rolls,
  elbow fold, belly hangs, shoulders/hams, leg creases.
- LOD: phone 12 blocks / max 4 mobs, desktop 16 / 8; hysteresis +2. Sheared sheep -> game geometry. Removed mobs -> game geometry.
- Safety: each vertex offset capped at 8% of model size; non-finite offsets -> 0.

## Status / next
- 2026-12-08 04:00 GMT: commit 44473f9 pushed (BI fix + time-sliced build: phone 3 ms/frame slices, worst chunk ~6 ms, sliced == sync).
  In-game verify queued: /workspace/qa/skmobs/job1.sh under flock (PR probe -> bounds-pr239.log, then verify -> verify1.log).
  Servers: :15621 (this worktree, /tmp/skm-http.pid), :15623 (PR #239 checkout, /tmp/skm-http-pr.pid). Kill by PID when done.
- 04:20 GMT verify1 done (verify1.log, shots raw/): bounds sane (max |x| sculpt 431.5/430.9/432 world = mob position; game geometry
  read with three's raw boneTransform gives 6.5e6 sheep / 5.0e6 haggis because their positions are Int16-normalized -> raw reader artifact,
  so always measure with __c135.spos). Perf ABABx4: off fps 5.33 js95 45.9 / on fps 5.13 js95 43.7 (noise +-1 fps). LOD + sheared OK.
  haggis q34 phone "after" shot was a black frame -> verify now retakes; re-run queued job2.sh -> raw2/, verify2.log.
  PR #254 opened as DRAFT (do not merge). PR #239 in-game probe today (bounds-pr239.log) did NOT reproduce the blow-up (its builds ran
  at attach time); lab repro rc.html does.
- 04:55 GMT b451a8f: pig + haggis shapes made stronger (owner feedback: too subtle at phone distance). Previous source kept at
  /workspace/qa/skmobs/skmobs.pre-strong.js. Lab dmax pig 0.132, haggis 0.16 (= cap). job2 (raw2/, verify2.log) re-queued on this build.
- 05:20 GMT verify2 done on b451a8f (raw2/, verify2.log): bounds sane (431.5/430.7/431.9), LOD/sheared OK, no errors.
  Perf off 6.33 fps / js95 41.3 vs on 5.80 / 42.7. Side-by-sides rebuilt from raw2 (no black frames; the pig q34 close-up
  'after' render has a viewport-offset glitch, labelled; lab comparisons lab-*.jpg added). PR #254 body updated. Still a DRAFT, not merged.
  Possible next: re-shoot pig q34 close; pig snout looks a bit long/pointy from the front quarter; beastie locks look jagged up close.
  Done: side-by-side JPGs
- 05:55 GMT review round (PR #254 comments), commit 759c9e2:
  pig snout pull 0.07 -> 0.012 (about the original length); the hump behind the ear was the neck-top rolls (now 0.004) plus the far ear's growth (smaller).
  haggis: lock height is 0 at Worley cell borders (f2-f1), so there are no steps between cells (the per-cell random height made the 'shards');
  Taubin-smoothed coat base (2 rounds), smoothed offsets (1), normals 60% from the sculpted surface. Debug off switch for the soft path: window.__noSkSoft=1.
  Phone LOD 8 blocks / 3 mobs; sheep levels 2 (9220 tris instead of 31396).
  Lab (model's own texture): the sheep is WHITE, so the near-black in game comes from the game's restyle, not the shape -> tests/sk-mobs-sheepdark.mjs measures it
  (flag off/on vs live, fleece band brightness, test-only factor isolation: no vertex colours / no map / white material colour).
  job3.sh queued: sheepdark (-> after/sheepdark/, sheepdark.log) then verify (-> after/raw3/, verify3.log). in /workspace/gc-skulpter-shots/mobs/after/, open PREVIEW PR (do not merge).
- See the latest report in the PR description. Remaining ideas: haggis lock definition could be stronger; pig neck rolls tuning.

## Sheep darkness (05:43 GMT, tests/sk-mobs-sheepdark.mjs, after/sheepdark/)
Fleece-band luminance (0-255), same camera: side  off 41.3 / on 40.9 / live(1.2.266) 41.3;  3/4  off 36.2 / on 52.1 / live 41.2.
-> the sculpt does NOT darken the sheep. Test-only isolation (side view): without vertex colours 41 -> 69.5 (live 101); without the colour map 41 -> 96 (live 128);
material colour is already white (no change). Material: MeshLambertMaterial 'TexMap', color ffffff, vertexColors on, map assets/tex/sheep2_2k.webp
(mean texel 160/153/140 = light), map.encoding sRGB(3001) but renderer.outputEncoding Linear(3000) + ACES tone mapping (exposure 1.05): the texel is
decoded to linear (~0.36) and never re-encoded; the baked vertex colours (glStyle, mean 0.64/0.60/0.55) multiply it down again. -> for Visualz.
NOTE: live is already 1.2.266, so the 1.2.262 number on this branch is stale; renumber + rebase before any merge.

## FPS round (06:00 GMT)
verify3 (759c9e2, phone LOD 8/3, sheep 2 levels): off 6.17 fps / js95 27.1 vs on 5.89 / 30.4. Pairs on-minus-off: -0.64, +0.11, -0.33, -0.24.
In verify3 the sheep wandered past 8 blocks during warm-up, so its shots were the game shape (invalid); verify now holds the animals near.
Haggis level 0 tried in the lab (out11): the shards come back, so it stays at 1 level. Colour re-sync now writes in place (4b13143).
Close-up 'sky band' frames: the capture rendered at 640x480 while a game render path assumes canvas size -> now captures at drawing-buffer size (b9f7208).
job4.sh queued: verify -> raw4/ (verify4.log), sheepdark -> sheepdark2/ (sheepdark2.log).

## 06:20 GMT
verify4 (4b13143): bounds sane; perf off 6.84 / js95 24.8 vs on 6.40 / 25.8; pairs -0.17, -1.40, -0.51, +0.30 -> still a consistent fps loss.
The raw4 shots are unusable: the test's close-up called renderer.setViewport() with drawing-buffer pixels, which left the game view shrunk (sky band).
Fixed in 70e7a11. In game the haggis coat looked like lumpy dough (too much relief + smoothed normals), so it is softened (lock 0.06, normals 35%, cells 0.1 x 0.42).
Queued: job5 perfsplit (which animal costs fps -> perfsplit.log/json), job6 verify -> raw5/ + sheepdark -> sheepdark3/.

## 07:00 GMT
perfsplit (perfsplit.json) inconclusive: the staged animals were not held near (pig/haggis configs had near=0) and fps drifted 5 -> 6.5 during the run.
verify5 (70e7a11): bounds sane (432.9/431.8/429.9), LOD ok; perf off 6.41 / js95 39.6 vs on 5.93 / 41.0; pairs -0.62, -0.53, -0.76, 0.00 -> still a loss.
11d8c7d: phone budget cut again: sheep 1 level (3676 tris), haggis 0 levels (6418 tris, same as the game; soft look from smoothing + displacement),
pig unchanged (no new vertices). Lab phone-path check: out14. Queued job7: verify -> raw6/ (verify6.log).

## 07:25 GMT final for this round
verify6 (11d8c7d): perf off 6.21 / js95 31.3 vs on 6.02 / 32.1; pairs -0.11, -0.91, +0.13, +0.11. Bounds sane, LOD ok, no errors, frames clean.
sheepdark3: off 60.0 / on 64.8 (side), 52.0 / 75.9 (3/4); live 1.2.268 measured 10.3 (much darker; live changed since 1.2.266 = 41.3).
Sheets rebuilt from raw6 + sheepdark3. PR #254 body updated (still a DRAFT). Open: the haggis phone path still shows a few sharp tips on the lower fringe
(original fur cards); the sheep phone level 1 clumps are coarser; renumber/rebase vs live 1.2.268 before any merge.

## Round 3 (07:30 GMT)
8219ca3: haggis fur-card tips (Body bone coat incl. lower fringe): spiky vertices (|centroid-p|/mean edge > 0.22) pulled toward their neighbours
(2 rounds, k 0.5) + soft normals, phone and desktop. Sheep phone: clumps 0.085 (was 0.125), even height, loft 0.012 (same 3,676 tris).
c2d5fa8: merged origin/main (1.2.269) into the branch (no force-push; the repo merges main into feature branches); renumbered to v1.2.271
(1.2.270 claimed by #256 and #260). Live version.json = 1.2.268. No Visualz sheep colour fix on main yet.
/workspace disk was full (0 B); I deleted only my own lab outputs; lab output now goes to /tmp/skmlab.
job8 queued: verify -> after/raw7 (verify7.log), sheepdark -> after/sheepdark4 (live brightness check).

## 07:55 GMT
verify7 (1.2.271): shots + bounds OK (432.8/431.7/430.0), LOD OK; it hung at perfSetup (page stopped responding), so I killed it by PID; perf re-queued as job9 (raw8, verify8.log).
Main moved to 1.2.273 meanwhile (1.2.271/272 were taken) -> merged again, renumbered to v1.2.274 (dc212a4).
sheepdark4: live is 1.2.272/273; fleece 64.0 side / 71.2 3/4 vs 10.3 at 1.2.268. There is no Visualz sheep commit on main, and sheepdark does not pin the time of day,
so the brightness between runs (and between off/on in one run) moves with the day cycle -> treat cross-run numbers as unreliable.

## 08:20 GMT round 3 done
verify8 (dc212a4, v1.2.274): perf off 5.01 / js95 66.5 vs on 4.94 / 50.9; pairs -0.61, +0.37, -0.16, +0.12. Bounds 432.8/431.8/430.0. LOD OK, no errors.
Sheets rebuilt from raw8. PR #254 title/body updated (draft, on hold for Visualz). Haggis now reads smooth/rounded rather than shaggy; a few thin wisps remain.
Open idea: if more shag is wanted, add soft hanging locks to the lower body instead of pulling tips in further.

## 08:34 GMT round 4 in progress
- e111b1f: haggis hanging locks (vertical Worley strands, x/z 0.09 by y 0.9, outward 0.085*strand*hang, drop 0.16 on sides, smoothDisp 0, softNormals 0.2), haggis now 1 level on phone too (16.6k tris). Partial refine (refineMaxY) left a seam line, kept code but unused.
- sheep phone loft: 0.05 + 0.026*dome1 on phone, c1 0.085 (same 3676 tris).
- b3662ed: merged origin/main, renumbered to v1.2.275 (live + main were 1.2.274; open PRs max 1.2.274 = ours). PR title updated.
- next: verify9 under lock (queued behind other bots), sheets from raw9.
## 08:55 GMT round 4 done
- verify9 (raw9): perf off 5.19/js95 51.63, on 5.28/js95 51.85 (pairs fps on-off: +0.09/+0.05, +0.38, +0.69, -0.45 roughly); bounds OK (haggis on2 sculpt 429.94); lod OK; errs [].
- sheets rebuilt from raw9 with /workspace/qa/skmobs/tools-sheet/sheet.py. PR body + title updated.
