#!/bin/bash
# GLX-RAIN1500 perf gate: phone 844x390 Android UA, seed 7, 2x world, 60 s walk below the snow line.
# Gate: js95 <= 60.2 with rain ON and v6 ON. Also reports rain off and the v6-off baseline (rain on).
# One heavy job: the whole chain runs under a single flock. Usage: gate-r1500.sh <port> <outdir>
set -u
PORT=${1:-15501}; OUT=${2:-/workspace/qa/t1500/perf}
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
mkdir -p "$OUT"; : > "$OUT/gate.out"
run() { # name rain init
  env MODE=perf RAIN=$2 INIT="$3" WALK_MS=${WALK_MS:-60000} TAG=$1 SHOT_DIR="$OUT" OUT_JSON="$OUT/$1.json" \
    URL="http://127.0.0.1:$PORT/game.html?glen=1&nosw=1" timeout 900 node "$ROOT/tools/rain-v6-source/lab-v6.mjs" > "$OUT/$1.log" 2>&1
  echo "$1 rc=$? $(grep -h PERFWALK "$OUT/$1.log" | grep -oE '"(frames|js50|js95|jsMean|w|y|snowy|vis|tier)":[^,]*' | tr '\n' ' ')" >> "$OUT/gate.out"
}
flock /workspace/qa/headless.lock bash -c "$(declare -f run); ROOT='$ROOT' OUT='$OUT' PORT='$PORT' WALK_MS='${WALK_MS:-60000}'; \
  run on-rain heavy ''; run on-clear clear ''; run off-rain heavy 'window.__noRain1500=1'"
J=$(grep '^on-rain' "$OUT/gate.out" | grep -oE '"js95":[0-9.]+' | cut -d: -f2)
if [ -n "$J" ] && awk "BEGIN{exit !($J <= 60.2)}"; then echo "GATE PASS js95(on,rain)=$J" >> "$OUT/gate.out"; else echo "GATE FAIL js95(on,rain)=${J:-none}" >> "$OUT/gate.out"; fi
echo GATEDONE >> "$OUT/gate.out"
