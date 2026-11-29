#!/bin/bash
cd /workspace/qa/t1467
flock /workspace/qa/headless.lock env PHONE=1 COV=1 TEXDUMP=1 HOLDMAP=1 SCEN=/workspace/qa/t1467/tools/scen.js ONLY=spawn,highlands,ben,hamlet,castles PORT=${PORT:-14680} timeout 1500 node tools/covcap.mjs ${DIR:-inst} ${TAG:-inst} cov > cov/${TAG:-inst}.log 2>&1
rm -f cov/*.png; echo COVDONE >> cov/${TAG:-inst}.log
