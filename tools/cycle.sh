#!/bin/bash
# One lock hold: lab (face shots, state) then, if the patch is healthy, the 3-pair gate. Usage: cycle.sh NEWDIR TAG
NEW=$1; TAG=$2; W=/workspace/modelz-work; BASE=$W/glencraft; O=$W/lab/$TAG; mkdir -p $O
echo "got lock $(date +%H:%M:%S)"
timeout 300 node $W/tools/lab.mjs $NEW $O > $O/lab.log 2>&1; echo "lab rc=$? $(date +%H:%M:%S)"
if ! python3 -c "import json,sys;r=json.load(open('$O/results.json'));s=r.get('stateOn') or {};sys.exit(0 if s.get('on')==1 and not s.get('err') and not r.get('errs') else 1)"; then echo "LAB NOT HEALTHY, skipping gate"; exit 3; fi
T=$W/tools/perfwalk.mjs
for i in 1 2 3; do
  timeout 240 node $T $BASE $O/base-$i.json $((17400+(i-1)*2)) > $O/base-$i.log 2>&1
  timeout 240 node $T $NEW $O/new-$i.json $((17401+(i-1)*2)) > $O/new-$i.log 2>&1
  echo "pair $i $(date +%H:%M:%S)"
done
python3 $W/tools/gate_table.py $O
