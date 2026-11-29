#!/bin/bash
cd /workspace/qa/t1467
while ! grep -q QUEUE2DONE queue.log; do sleep 20; done
echo "$(date +%H:%M) START props-main3" >> queue.log
cd /workspace/glencraft && flock /workspace/qa/headless.lock env PORT=14698 RUNS=25 SKIP=SAVE-RT OUT=/workspace/qa/t1467/props/main3.json timeout 2400 node tests/properties/props-page.mjs /workspace/qa/t1467/main165 > /workspace/qa/t1467/props/main3.log 2>&1
cd /workspace/qa/t1467; echo "$(date +%H:%M) DONE props-main3" >> queue.log
echo "$(date +%H:%M) START props-prev3" >> queue.log
cd /workspace/glencraft && flock /workspace/qa/headless.lock env PORT=14699 RUNS=25 SKIP=SAVE-RT OUT=/workspace/qa/t1467/props/prev3.json timeout 2400 node tests/properties/props-page.mjs /workspace/qa/t1467/prev > /workspace/qa/t1467/props/prev3.log 2>&1
cd /workspace/qa/t1467; echo "$(date +%H:%M) QUEUE3DONE" >> queue.log
