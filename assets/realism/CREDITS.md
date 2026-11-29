# Glencraft realism assets (GLX-REAL1460, v1.2.158-realism)

All source material is CC0 (public domain). No attribution is legally required; it is listed here anyway.

| File | Size | Made from | Source | Licence |
|---|---|---|---|---|
| `pine_sprigs.webp` (512x256, RGBA, alpha cut-out) | ~12 KB | Two fir sprigs cropped from the `fir_tree_01` twig atlas (diffuse + alpha, 1k), re-graded to a darker, cooler highland pine green, hard alpha mask, colour bled into the transparent area so mipmaps never show white fringes | Poly Haven, "Fir Tree 01" https://polyhaven.com/a/fir_tree_01 | CC0 |
| `heather_clump.webp` (256x256, RGBA, alpha cut-out) | ~18 KB | Base foliage: a grass clump cropped from `grass_medium_01` (diffuse + alpha, 1k), re-graded to wiry dark heather green-brown. Flower spikes: painted procedurally (tools/realism-source/make_assets.py) in heather mauves and purples | Poly Haven, "Grass Medium 01" https://polyhaven.com/a/grass_medium_01 | CC0 |

Poly Haven licence: https://polyhaven.com/license (CC0 1.0 Universal).

Rebuild: `python3 tools/realism-source/make_assets.py` (expects the Poly Haven 1k JPGs next to it; download URLs are in that script's header).
