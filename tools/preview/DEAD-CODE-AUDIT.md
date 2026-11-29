# t1467 dead-code audit + preview build (report; index.html is NOT changed)

Base: main 882141c (v1.2.165). index.html = 37,645,144 bytes, 489 top-level blocks (54 script, 435 style).

## What the file is made of
| part | bytes |
|---|---:|
| main game script (block 234) | 31,553,023 |
| of which base64 pictures/sounds | ~26 MB (TEX 16.1 MB / 69 textures, TEX30 hi-res tiles 7.8 MB / 40, IC35 icons 1.3 MB) |
| approved pilot model script (block 443) | 1,328,027 |
| Three.js r128 | 603,462 |
| patch notes | 265,972 |
| all 435 style blocks | 2,545,903 |

## Provably dead and cut from the preview build (`node tools/preview/build-preview.cjs` -> dist-preview/index.html)
| group | how it is proven | bytes |
|---|---|---:|
| 416 exact-duplicate `<style>` blocks (207 copies of one 8.3 KB block, 206 of a 2 KB block, 5x, 2x). Last copy kept. | CSS cascade: an identical later rule always wins over the same earlier rule, so earlier copies never decide any style. Headless computed-style compare of every element + every .ic-* icon (main vs preview) differs only in timing-dependent things that also differ main-vs-main. | 2,140,705 |
| 21 function declarations shadowed by a later same-name declaration in the same scope (generate, makeHaggis x2, makeSheep, makeDuck, buildChunk, rebuild, toolIcon, updateRays, renderFurnace, buildCraftList, updateCraftList, renderChest, openMenu, syncEntities, addItem, refocus, setTab, menuCamera, closePanels, visibleItems) -> `function f(){}` | JavaScript hoisting binds the name to the last declaration before any code runs; acorn scan of direct scope bodies only. Held-item/FP/gun/tree/grass names left alone on purpose. | 28,410 |
| 3 chest textures in TEX (chest_front/side/top) -> "" | runtime accessor probe: overwritten by the GLX-V126C procedural chest tiles right after the literal, never read first | 176,909 |
| **total** | | **2,346,024 (6.23%)** |

Not cut (reported only): glx-menuBird1397 (syntax error, swallows glx-tex1403 - off limits), door + furnace_fire textures (never read in the probe session, not proven dead), coverage-unused functions (88.7% of script bytes ran in one phone session; "not run" is not "dead").

Over the wire (gzip): 22,712,025 -> 22,557,183 bytes (-0.7%). The duplicates compress well, so the win is in parsing/memory, not download.
