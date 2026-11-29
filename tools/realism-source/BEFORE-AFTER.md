# GLX-REAL1460 before / after (v1.2.158 -> v1.2.159-realism)

Not yet checked by eye in a browser or on the phone; these are what the code does.

| Area | Before (v1.2.158) | After (v1.2.159-realism) | Tiers |
|---|---|---|---|
| Air towards the sun | Distance haze took the sky-plate horizon colour (SKY1312) or plain fog colour; same brightness in every direction | Extra warm forward-scatter glow in the air when you look towards the sun, growing with distance; strongest at sunrise and sunset, gone at night, in storms, caves, other realms and under water | Fancy (computers/TVs), Realistic, Photo-real |
| Valley mist | None (only distance fog) | Height mist that thickens below ~7 blocks above the waterline (up to ~12 at dusk), only at a distance, never in caves; drifts slowly on Realistic/Photo-real | Fancy (computers/TVs), Realistic, Photo-real |
| Colour grade | ACES + C215 warm grade (whites protected by G1356) | Plus a mild golden-hour warm grade during sunrise/sunset only, whites protected the same way | same as above |
| Stone, cobble, bark, turf | Flat-shaded block faces | Bump relief from each block's own texture (no new textures) catches the low sun | Photo-real; Realistic on computers/TVs |
| Heather moors | Purple-brown heather block tops only | Purple heather clumps on heather blocks near you (92% of tops), spilling onto neighbouring grass; wind sway, shrink away at the ring edge | Realistic, Photo-real (phone: 14-block ring, max 900 clumps; computer/TV: 24 blocks, 2600) |
| Pines and spruces | Cube canopies of solid leaf blocks | Same solid leaf blocks and texture, plus hanging needle sprigs on open sides and under the lowest boughs, swinging outwards, swaying in the wind | Realistic, Photo-real (phone: 16-block ring, max 900; computer/TV: 26 blocks, 2600) |
| Fast / Performance / Fancy on phones | - | Unchanged (the block returns before doing anything) | - |

Cost notes: no render targets, no post-processing, no extra shadow casters, no pixel-ratio change. Atmosphere is ~20 ALU ops appended to
existing fragment shaders (one extra varying). Decoration is 3 instanced draw calls (alpha-tested, opaque, no blending), rebuilt by a
block scan only after you move a few blocks (or every 4-5 s), alternating heather and pine so only one scan runs per 250 ms tick.
Assets: 30 KB total.
