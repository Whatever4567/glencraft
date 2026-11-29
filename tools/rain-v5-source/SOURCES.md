# GLX-RAIN1490 sources

All rain visuals in this pass are procedural (small canvases at load, or shaders written for Glencraft):

- Overcast storm dome: a cheap back-face sphere with 1–2 octave value-noise cloud blobs. No downloaded sky or cloud textures.
- Ripple-ring atlas: 2 frames of 64 px, same idea as GLX-RAIN1480, redrawn here so this pass stands alone.
- Puddle reflection, fresnel, wet rims and ripple rings are procedural shaders.

No KTX2, no third-party normal or roughness maps, no new full-screen passes.

This pass does not delete GLX-RAIN1440 / 1471 / 1480. It applies the storm sky at the last moment (renderer.render) so later day-sky patches (GLX-SKY1312, GLX-G1340) cannot overwrite it. Grass and foliage code are not edited; puddle positions stay on `window.__rainPuddles` (and `window.__rainPuddles1490`) so those passes can leave a hole.
