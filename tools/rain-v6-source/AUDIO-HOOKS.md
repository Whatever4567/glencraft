# Weather audio hooks (GLX-RAIN1500): fixed spec

This spec was agreed with Muzic, the weather sound designer, who codes against it. GLX-RAIN1500 contains **no audio code**. Muzic's audio has its own off flag, `window.__noWeatherAmb`, which this patch does not touch.

When `window.__noRain1500` is set (or `localStorage glen_rain1500 = 'off'`), **neither the state object nor the event exists**.

## `window.__weatherState`

This is a single object, updated in place about every **250 ms**.

```js
window.__weatherState = { type, intensity, wind, windDir, sheltered, snow }
```

| field | type | meaning |
|---|---|---|
| `type` | exactly one of `'clear' \| 'rain' \| 'storm' \| 'snow' \| 'sandstorm' \| 'mist'` | `sandstorm`: a desert sandstorm. `snow`: precipitation falling as snow. `storm`: a thunderstorm. `rain`: light or heavy rain. `mist`: no precipitation, but valley mist is showing (after rain or at dawn). Otherwise `clear`. The priority is sandstorm > snow > storm > rain > mist > clear. |
| `intensity` | 0 to 1 | Strength of the current type. It eases in and out with the weather and is 0 deep in caves or other dimensions. For `mist` it is the mist level, and for `sandstorm` it is the storm strength. |
| `wind` | 0 to 1 | Wind strength, which is the speed in m/s divided by 10, clamped. It rises during gust squalls. |
| `windDir` | radians | The direction the wind blows toward: `atan2(z, x)` in world X/Z. |
| `sheltered` | boolean | True when a solid block is overhead (a roof, a cave or an overhang). Leaves do not count. |
| `snow` | boolean | True when you are above Y 71 (the snow line, SEA + 30) or when snow weather is falling. |

## Event `glencraft-lightning`

This is a `CustomEvent` on `window`, fired when the flash happens.

```js
window.addEventListener('glencraft-lightning', e => {
  const { distance, intensity } = e.detail;
  // distance: blocks from the player to the flash, clamped to about 20-400
  // intensity: 0-1 (close ground strikes about 0.8-1, distant sheet lightning about 0.15-0.4)
});
```

- Ground strikes come from the game's `strike()` in thunderstorms. `distance` is clamped to at least 20.
- Distant sheet lightning fires in thunderstorms every 7 to 21 s, at a distance of 220 to 400 and an intensity of 0.15 to 0.4.
- The game's own old `strike()` still calls `sfx('thunder')`. That is legacy code and was left untouched.

## `window.__rainWet`

This is the existing hook, a 0 to 1 wetness value. In v6 it dries slowly after rain, taking about 2.5 minutes. It is turned off by `__noRainDry1500`.

## Versioning

No version number is pre-claimed. Whoever merges first bumps `version.json`, and the other rebases onto main.
