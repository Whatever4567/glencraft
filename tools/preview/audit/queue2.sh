#!/bin/bash
cd /workspace/qa/t1467
while ! grep -q QUEUEDONE queue.log; do sleep 20; done
for i in 4 5; do echo "$(date +%H:%M) START gate$i" >> queue.log; PAIRS=$i TAG=t1467 B=/workspace/qa/t1467/prev tools/gate.sh >> gate/t1467.log 2>&1; echo "$(date +%H:%M) DONE gate$i" >> queue.log; done
echo "$(date +%H:%M) QUEUE2DONE" >> queue.log
