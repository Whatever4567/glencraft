#!/bin/bash
# gate2.sh NEW OUT : 3 back-to-back pairs (base = clean main clone), each run capped at 200 s
W=/workspace/modelz-work; NEW=$1; O=$2; mkdir -p $O; T=$W/tools/perfwalk.mjs; echo "start $(date +%H:%M:%S) lock=${LOCKED:-no}"
for i in 1 2 3; do
  timeout 200 node $T $W/glencraft $O/base-$i.json $((17410+(i-1)*2)) > $O/base-$i.log 2>&1
  timeout 200 node $T $NEW $O/new-$i.json $((17411+(i-1)*2)) > $O/new-$i.log 2>&1
  echo "pair $i $(date +%H:%M:%S)"
done
python3 $W/tools/gate_table.py $O
