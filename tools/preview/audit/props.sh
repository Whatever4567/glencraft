#!/bin/bash
# usage: props.sh <dir> <tag> <port>
cd /workspace/glencraft
flock /workspace/qa/headless.lock env PORT=$3 RUNS=${RUNS:-25} OUT=/workspace/qa/t1467/props/$2.json timeout 2400 node tests/properties/props-page.mjs $1 > /workspace/qa/t1467/props/$2.log 2>&1
echo PROPSDONE >> /workspace/qa/t1467/props/$2.log
