#!/bin/bash
# serial queue for speed1467 phase 1; each step takes the lock itself. Log: /workspace/qa/t1467/queue.log
cd /workspace/qa/t1467
L=queue.log
step() { echo "$(date +%H:%M) START $1" >> $L; }
done_() { echo "$(date +%H:%M) DONE $1" >> $L; }
pair() { i=$1; step gate$i; PAIRS=$i TAG=t1467 B=/workspace/qa/t1467/prev tools/gate.sh >> gate/t1467.log 2>&1; done_ gate$i; }
load() { step load; for i in 1 2 3; do flock /workspace/qa/headless.lock env PORT=14690 timeout 900 node tools/loadprobe.mjs /workspace/qa/t1467/main165 1 >> audit/load-main.log 2>&1; flock /workspace/qa/headless.lock env PORT=14691 timeout 900 node tools/loadprobe.mjs /workspace/qa/t1467/prev 1 >> audit/load-prev.log 2>&1; done; done_ load; }
props() { step props-$2; tools/props.sh $1 $2 $3; done_ props-$2; }
pair 1
load
props /workspace/qa/t1467/prev prev 14696
pair 2
props /workspace/qa/t1467/main165 main 14697
pair 3
echo "$(date +%H:%M) QUEUEDONE" >> $L
