# GLX-RAIN1480 sources

All rain visuals in this pass are drawn procedurally into small canvases at load, or written as shaders:

- Ripple-ring normal atlas: 2 frames of 64 px, red/green slope and blue ring height, used as a flipbook on phones.
- Far-rain curtain, close drops, valley mist, puddle reflection and wall streaks are procedural shaders written for Glencraft.
- No downloaded drop, splash, puddle or sky textures. No KTX2, no normal or roughness maps from third parties.

The earlier GLX-RAIN1440 puddle mask (ambientCG Ground050, CC0, already in CREDITS.md) is still used for puddle shape. This pass upgrades those quads in place and keeps the old 1440 / 1471 shaders on a backup so they can be restored. Grass code is not edited; puddle positions are published on `window.__rainPuddles` for the grass pass to leave a hole.
