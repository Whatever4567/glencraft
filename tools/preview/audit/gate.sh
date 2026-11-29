#!/bin/bash
# t1467 perf gate: A=main snapshot vs B=preview, phone mode, seed 7, 2x, paired 60 s walks (Grook perfcap).
set -u
O=${O:-/workspace/qa/t1467/gate}; A=${A:-/workspace/qa/t1467/main165}; B=${B:-}
TAG=${TAG:-t1467}; PERFCP=/workspace/qa/t1435/tools/perfcap.mjs; BASE=${BASE:-14670}
mkdir -p "$O"
surf() {
  local n=$1 dir=$2 port=$3
  flock /workspace/qa/headless.lock env PHONE=1 PERF_WALK=1 WALK_MS=60000 ONLY=none PORT=$port timeout 900 \
    node "$PERFCP" "$dir" "$n" "$O" > "$O/${n}.log" 2>&1
  rm -f "$O/${n}-biomap.png"
  echo -n "$n "; grep -h PERFWALK "$O/${n}.log" | grep -oE '"(js50|js95|jsMean|jsMax|frames|renderMs|ver)":"?[0-9.]*' | tr '\n' ' '; echo
}
for i in ${PAIRS:-1 2 3}; do
  surf $TAG-main-$i "$A" $((BASE + (i-1)*2))
  [ -n "$B" ] && surf $TAG-prev-$i "$B" $((BASE + 1 + (i-1)*2))
done
echo GATEDONE
