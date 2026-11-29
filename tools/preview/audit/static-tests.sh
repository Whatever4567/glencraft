#!/bin/bash
# run every non-browser repo test in <dir>/tests ; prints "name exit"
D=$1; cd $D/tests
for f in $(grep ^S /workspace/qa/t1467/audit/testkinds.txt | cut -c3-); do
  timeout 120 node $f > /dev/null 2>&1; echo "$f $?"
done
