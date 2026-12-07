# GLX-SKRAIN phone perf gate (2026-12-07, local, commit 806d818)
lab-v6.mjs MODE=perf, phone 844x390 Android UA, seed 7, heavy rain, 45 s walk, swiftshader headless, under flock /workspace/qa/headless.lock.
| run | js50 | js95 | jsMean | render95 | frames |
|---|---|---|---|---|---|
| rain detail ON | 35.0 | 64.6 | 39.66 | 22.1 | 253 |
| OFF (window.__noRainDetail=1) | 32.7 | 61.0 | 38.1 | 20.4 | 261 |
On minus off js95 = 3.6 ms (gate <= 15 ms): PASS.
