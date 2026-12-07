# Weather audio hooks (GLX-RAIN1500)

These hooks are for the weather sound designer. GLX-RAIN1500 writes no audio. It only publishes the weather state. The hooks keep running even when the v6 visuals are off (`window.__noRain1500`). You can turn the hooks off with `window.__noWeatherHooks1500 = 1`.

## `window.__weatherState`

This is one object. It is updated in place every frame, from inside `updateWeather`, so hold the reference and read it in your own loop.

| field | type | meaning |
|---|---|---|
| `type` | `'clear' \| 'light' \| 'heavy' \| 'thunder'` | The current weather. It reads `'clear'` in the desert, where rain and snow are masked. |
| `intensity` | 0 to 1 | Precipitation strength. It eases in and out with the weather (light about 0.45, heavy about 0.8, thunder 1). It is 0 deep in caves and in other dimensions. Use it as the master rain or snow level. |
| `snow` | boolean | True when the precipitation falls as snow (above the snow line, Y 71 and up, or in snowy biomes). |
| `sheltered` | boolean | True when there is a solid block over your head (roof, cave, overhang). It is checked 4 times a second. Use it for the "rain on a roof" filter. |
| `open` | 0 to 1 | How open the shelter is. It is 1 outdoors. Under cover it is the share of the sky still reachable nearby, from GLX-C216. |
| `cave` | 0 to 1 | How deep underground you are. |
| `wind` | `{x, z, speed, gust, dir}` | Wind in metres per second on the world X and Z axes. `speed` is its length, `dir` is the angle in radians (`atan2(z, x)`), and `gust` runs from 0 to about 1.8 and peaks during squalls. Use it for wind gust layers. |
| `wet` | 0 to 1 | The same value as `window.__rainWet`. After rain it now dries over about 2.5 minutes. Use it for drips and post-rain ambience. |
| `storm` | 0 to 1 | The cloud deck and storm build-up. It is slower than `intensity`. |
| `sand` | boolean | True during a desert sandstorm. |
| `rainbow` | 0 to 1 | How strongly the rainbow is showing (for a soft "after the storm" cue). |
| `lightning` | seconds | The `performance.now()/1000` time of the last flash. |
| `t` | seconds | The time the object was last updated. |

## Event `glencraft-lightning`

```js
window.addEventListener('glencraft-lightning', e => {
  const {distance, x, z, kind} = e.detail;
  // distance in blocks/metres from the player to the flash.
  // Thunder delay is about distance / 343 s; a real strike is distance < ~60.
});
```

- `kind: 'strike'`: a real bolt hits the ground (game `strike()`). `distance` is usually 0 to 30 m.
- `kind: 'sheet'`: distant sheet lightning in a thunderstorm, every 7 to 21 s. `distance` is 1500 to 5000 m, so use a low, distant rumble.
- `kind: 'test'`: fired by `__rain1500.testBolt(dist)` (QA only).

The game's own `strike()` still calls the old `sfx('thunder')`. If you take over thunder, mute that path on your side.

## Event `glencraft-weather`

`{type, snow, sand}` fires once each time the weather type, the snow state or the sandstorm state changes.

## `window.__rainWet`

This is the existing hook from v1.2.179: a 0 to 1 wetness value. In v6, drying after rain is slower, at about 2.5 minutes from fully wet to dry. It is turned off by `__noRainDry1500`.

## `window.__rainPuddles`

This is the existing read-only puddle list (`list`, `isPuddle(x, z)`, event `glencraft-puddles`). It is useful for puddle splash footsteps.
