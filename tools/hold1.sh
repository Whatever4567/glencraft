#!/bin/bash
# one lock hold: cloth lab then neck gate (3 pairs), every run capped
W=/workspace/modelz-work; echo "got lock $(date +%H:%M:%S)"
timeout 200 node $W/tools/lab-cloth.mjs $W/cloth $W/lab/c1 > $W/logs/c1.log 2>&1; echo "cloth lab rc=$? $(date +%H:%M:%S)"
O=$W/lab/g-neck; mkdir -p $O; T=$W/tools/perfwalk.mjs
for i in 1 2 3; do
  timeout 200 node $T $W/glencraft $O/base-$i.json $((17400+(i-1)*2)) > $O/base-$i.log 2>&1
  timeout 200 node $T $W/neck2 $O/new-$i.json $((17401+(i-1)*2)) > $O/new-$i.log 2>&1
  echo "pair $i $(date +%H:%M:%S)"
done
python3 $W/tools/gate_table.py $O
