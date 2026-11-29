# GLX-RAIN1471 sources

All rain visuals in this pass are drawn procedurally into small canvases at load (streak 16x128, splash atlas 4x64). No downloaded drop, splash or puddle textures.

Wet ground and puddles are shader injections on the existing block materials (and the packed C79b terrain material). Puddle colour is a tint toward the GLX-WATER1450 water colour and sheen. No new geometry, no KTX2, no normal or roughness maps.

The earlier GLX-RAIN1440 puddle mask (ambientCG Ground050, CC0, already in CREDITS.md) is kept in the file; this pass only hides those quads when the shader puddles are on.
