# Property tests (t1467) — which fixed bug each one guards

Run (node, no browser): `node tests/properties/props-node.mjs` (set `GLX_ROOT=<dir>` to test a preview build).
Run (headless, phone mode 844x390 Android, touch): `flock /workspace/qa/headless.lock node tests/properties/props-page.mjs <dir>`.
Needs `fast-check` and `acorn` (`npm i fast-check acorn`, or the copy in /workspace/qa/t1467/node_modules).
Tests only read and drive the game. They never edit index.html.

| Test id | Kind | Guards PR / rule | Property |
|---|---|---|---|
| INV-SAVE-RLE | node | save format (u16 extended blocks) | any block array survives rleEncode -> rleDecode exactly |
| INV-SAVE-RLE-OLD | node | save format (old byte saves) | byte-only worlds keep the old non-u16 encoding |
| INV-SAVE-RLE-GUARD | node | save format | corrupt / truncated save data is rejected, never overruns the world buffer |
| INV-INV-NONNEG | node | #23 inventory fixes | random add/use sequences never leave a negative count |
| INV-INV-CONSERVE | node | #23 | count = added - used whenever you never use more than you hold |
| INV-INV-ADDNEG | node | invariant probe | addItem with a negative amount can not push a count below zero (latent, see report) |
| INV-VER | node | #33, #169 | version.json = GAME_VERSION = top patch-notes entry, single GAME_VERSION value |
| INV-NOTES-ORDER | node | release rule | patch notes newest first, no duplicate versions |
| INV-NOTES-NOFOOD | node | release rule | no food words in the top patch-notes entry |
| INV-ASSETS | node | #22, #122 asset clean-ups | every local asset path in index.html exists |
| INV-SCRIPTS | node | #145, #146, #163 (unclosed tag) | every inline script block parses on its own |
| MENU-HUSH | page | #145, #163 | main menu ambience hush is on with no error |
| PHONE-DEFAULT | page | #167 | fresh phone with no preset boots in Phone quality, 3-chunk view |
| ICONS-RESOLVE | page | #22, #122 | every .ic-* icon (and .rec .ic-*) resolves to an image that loads |
| MENU-NAV-NOERR | page | #94, #19 controller menus | random menu key sequences never throw, frames keep coming |
| BEDROCK-FLOOR | page | #3, #24 void below bedrock | bottom layer is bedrock at random columns |
| NO-SURFACE-PORTALS | page | #80 no deep-cave portals | world generation places no portal blocks |
| SPAWN-OFF-666 | page | #148 | spawn is not at the old x 666 spot |
| CLAN-CASTLE-AT | page | #169 | the clan castle records where it was built |
| SAVE-RT | page | invariant (save/load), #113, #117 | serialize -> JSON -> applySave -> serialize is identical after random block edits |
| INV-PAGE | page | #23 + invariant | random add/use/craft in the real game: never negative, crafting takes exactly the inputs |
| MOVE-ON-ENTER | page | #153, #118 | you can walk as soon as the world is ready |
| CAVE-FOG | page | #154, #108 | underground, fog reaches >= 140 blocks (no fog wall) |
| SURFACE-FOG-HIDES-EDGE | page | #167 / c70 | surface fog ends before the loaded chunk edge |
| PAGE-ERRORS | page | all | no uncaught page errors in the session |
| GEN-DETERMINISM | page | invariant, #91 deterministic loading | the same seed builds the same world, block for block |

Not covered yet (and why) — see the t1467 report for the full list of 61 fix PRs:
first-person arms / hands / held items / guns jitter (#41 #45-47 #53 #61 #62 #64 #65 #84 #85 #100 #137 — the __fpa rig is off-limits and
needs visual checks), grass/foliage (#143 #166 — Grook is editing it), menu music/soundtrack (#136 — Muzic is changing it), visuals that need a
human eye (#96 #126 #133 #134), performance-only fixes (#44 #88 #106 #108 #111 #125 — covered by the perf gate, not a property).
