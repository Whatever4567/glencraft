# GLX-RAIN1500 sources and licences

No third-party files are used. Every texture is generated at runtime in a canvas: a tileable value-noise fBm for the clouds, mist and rain-sheet edges, and a rain streak strip. All geometry is built in code. The references below are techniques only. No code or assets were copied.

- Flat cloud deck projected per pixel onto a sky shell, with a one-tap offset toward the sun to shade cloud undersides. This is the classic "2D cloud layer with sun-offset lighting" trick described in Inigo Quilez's articles on clouds and fBm (https://iquilezles.org/articles/fbm/). The article text is the author's. Here it is used as a technique only.
- Raindrop rings on water as expanding Gaussian rings driven by an age parameter. This is a common real-time technique (for example the Sébastien Lagarde / DONTNOD "Water drop" rain articles, https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/). It is used as a technique only.
- The rainbow angles (primary at about 40.4° to 42.4°, secondary at about 50° to 53° with reversed colours, brighter sky inside the primary) come from public optics data (https://en.wikipedia.org/wiki/Rainbow, CC BY-SA text, facts only).
- Multi-stroke lightning flicker (3 to 5 return strokes about 40 to 100 ms apart) comes from public meteorology facts (https://en.wikipedia.org/wiki/Lightning, facts only).
- Optional CC0 texture sources I checked and did not need, because the procedural versions are smaller and phone-friendly: ambientCG (CC0, https://ambientcg.com) and Poly Haven (CC0, https://polyhaven.com).
