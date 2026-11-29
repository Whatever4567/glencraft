# Grass hook for visible puddles (GLX-RAIN1480)

The rain pass does not edit grass. Puddles are raised by 0.18 and given a stronger polygon offset, and they are larger and more reflective, but 3D grass blades can still hide them.

## API (read-only)

`window.__rainPuddles`

- `list`: `{x, y, z, r, k, stone}[]` — world-space centres, radius in blocks, fill `k` 0..1
- `isPuddle(x, z, slop?)`: true if `(x,z)` is inside a puddle (default slop 0.2)
- `at(x, z)`: the puddle record or null
- `wet`, `level`, `rev`

Event: `glencraft-puddles` with `{list, rev, wet, level}`. Fires when the set of puddles changes.

## What to call

In the 3D grass tuft spawn / update (not in this pass):

```
const pud = window.__rainPuddles;
if (pud && pud.isPuddle(wx, wz)) {
  // skip the tuft, or scale blade height to about 0.15–0.25 so a short wet fringe remains
}
```

Optional: listen for `glencraft-puddles` and restyle already-spawned tufts in the new puddle radii without a full rebuild. A hole of radius `r` around each `list` entry is enough; no grass shader changes are required.
