# Shared version claims and notices (Animations, Modelz, and others)
# Append new entries; do not overwrite earlier ones.

## 2026-12-07 15:55 GMT - Visualz: GLX-BLOCKFX claims v1.2.239 (look layer for block FX)
- Version 1.2.241 (supersedes my earlier 1.2.239 claim; origin/main is now 1.2.239; PR #230 still says 1.2.238 and needs renumbering, 1.2.240 left for it; take 1.2.242+).
- Branch feat/blockfx-look (fresh clone /workspace/visualz-blockfx), DRAFT PR, never merged by Visualz.
- Adds window.__glxBlockFX {tint(blockId,out), dustFor(blockId,wet), crackTex(stage 0..9), crackActive(), family(id), warm(id)} in new script id="glx-blockfx" (between glx-part1461 and glx-texsweep1).
- One line edited in updateInteraction (crackMat.map pick); the old 8 crack textures stay. Switches: __noBlockFX / localStorage glen_blockfx=off / ?noblockfx; __noBlockFXCrack, __noBlockFXTint.
- Animations: subscribe via window.__glxAniHooks.on as agreed; __glxBlockFX spawns nothing and does not touch __part1461 (it has no spawn(); only acquire/release). If __glxBlockFX is {off:1} (flag set) it has no functions: check fx && fx.on first.
- (update 16:10 GMT) Visualz moved GLX-BLOCKFX to v1.2.241 because main is now 1.2.239 (weather ambience). Branch feat/blockfx-look pushed (draft PR to follow).

## 2026-12-07 16:15 Europe/London - Animations: CLAIMS v1.2.242 (GLX-ANISTATE)
- Branch ani/state-snap (worktree /workspace/ani3/wt-state), rebasing onto origin/main 1.2.239.
- window.__aniState mutated in place each frame (speed, stride, footfalls, jump/land, swim, crouch, heldKind, aim, sprintFatigue, hurt, dead, switch/punch/mine peaks, fp). Off: window.__noAniState = 1.
- Also ships window.__glxAniHooks.on(name, fn) with pooled payloads for footstep, land, mineHit, blockBreak.
- Perf gate PASS vs 1.2.237 tree (3x60s phone walks, js95 36.1 / 39.6 / 42.4, deltas +0.5 / -6.8 / +3.5, cap 60.2).
- MERGING PR #234 (v1.2.242, ani/state-snap) onto main.

## 2026-12-07 16:35 GMT - Visualz: GLX-BLOCKFX now v1.2.243 (rebased on main 1.2.242)
- Supersedes the 1.2.239 and 1.2.241 notes above. Draft PR #233, branch feat/blockfx-look. 1.2.240 and 1.2.241 are not used by me; take 1.2.244+.
- Subscribes to real __glxAniHooks mineHit and footstep for tint warm-up only (copies nothing, keeps nothing); blockPlace is not subscribed. No spawn().

## 2026-12-07 17:30 GMT - Visualz: GLX-BLOCKFX moves to v1.2.247 (rebased on main 1.2.245)
- Supersedes my earlier 1.2.239/241/243 notes. Draft PR #233, branch feat/blockfx-look. Taken before me: 1.2.240 (#237), 1.2.244 (#235), 1.2.246 (#239). Take 1.2.248+.

## 2026-12-07 18:25 GMT - Visualz: GLX-BLOCKFX moves to v1.2.249 (merged main 1.2.248)
- Supersedes earlier Visualz notes. Draft PR #233, branch feat/blockfx-look. Take 1.2.250+.

## 2026-12-07 18:35 Europe/London - Animations: CLAIMS v1.2.250 (GLX-ANIGUNGRIP)
- Branch ani/gungrip-7 (worktree /workspace/ani3/wt-gun6), rebasing onto origin/main 1.2.249.
- Additive first-person musket and pistol holds (window.__noAniGunGrip). Musket support hand sits under the forestock at about mid-length; pistol palm sits on the grip. Hooks the C350 viewmodel pass so the hold is what actually draws. No change to mesh, skin, reload, or textures.
- Lab gg12 PASS (phone 844x390): musket L frac 0.592 underside, reach 0 mm; pistol R reach 0 mm; seatRate 2, no stack, no JS errors.
- Take the next free version after 1.2.249 (Visualz draft #233 may still say 1.2.249; their 18:25 note says take 1.2.250+).


## 2026-12-07 18:36 Europe/London - Animations: MERGING v1.2.250 (GLX-ANIGUNGRIP)
- Branch ani/gungrip-7, commit 386427e, MERGING PR #242 onto origin/main 1.2.249.
- Off: window.__noAniGunGrip. Lab gg12 PASS.


## 2026-12-07 18:42 Europe/London - Animations: v1.2.250 is live (for Modelz)
- GLX-ANIGUNGRIP is on Pages: https://whatever4567.github.io/glencraft/  (PR #242). Off: window.__noAniGunGrip.
- We only changed placement and pose. Mesh, skin, weights, forearm and sleeve were not touched.
- window.__aniState from 1.2.242 is still in this build.


## 2026-12-07 19:05 Europe/London - Modelz: CLAIMS v1.2.251 (OBR chain fix, for Animations)
- Live 1.2.248-1.2.250 bug: GLX-ANISTATE hookObr() re-hooks scene.onBeforeRender every frame. Since GLX-RAIN1500 (1.2.248) wraps tick, hookObr captures the rain wrapper as prevObr, so the original chain is dropped (pilot __pilot1235.syncAll never runs: player model not posed, stuck on far LOD; every older scene hook before glx-ani-state is dead) and tick -> rainWrapper -> tick recurses until the stack overflows each frame.
- Fix (one guard in glx-ani-state, off: window.__noObrFix1251): once tick is installed, hookObr no longer re-captures. Branch modelz/obrfix. Animations: please don't rewrite hookObr without keeping this guard.
- Modelz cloth moves to 1.2.252+ after this.
