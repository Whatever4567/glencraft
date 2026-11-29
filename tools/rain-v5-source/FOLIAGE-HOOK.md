# Foliage / grass hook for visible puddles (GLX-RAIN1490)

The rain pass does not edit grass or foliage. After v1.2.181 the 3D grass overlay is off, but the plant meshes that now stand in for grass can still hide puddles, especially when a plant block sits on a grass top (the older puddle placer skipped those cells).

This pass spawns puddles on grassy dips even when a plant is on the block, lifts the water slightly, and makes the pool large and bright so it can read between stems. Tall plant instances can still cover a pool on a phone screen.

## API (read-only)

`window.__rainPuddles` (same object as 1480, list updated by this pass too)

- `list`: `{x, y, z, r, k, stone}[]` — world-space centres, radius in blocks, fill `k` 0..1
- `isPuddle(x, z, slop?)`: true if `(x,z)` is inside a puddle (default slop 0.25)
- `at(x, z)`: the puddle record or null
- `wet`, `level`, `rev`

Event: `glencraft-puddles` with `{list, rev, wet, level}`.

`window.__rainPuddles1490` is the same object.

## What to call (in foliage / plant spawn, not in this pass)

```
const pud = window.__rainPuddles;
if (pud && pud.isPuddle(wx, wz)) {
  // skip the plant, or scale it to about 0.15–0.25 so a short wet fringe remains
}
```

A hole of radius `r` around each `list` entry is enough; no grass or foliage shader changes are required.
