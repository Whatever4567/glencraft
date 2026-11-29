#!/bin/bash
# waits for run_all.sh, then re-renders song 1 (true-peak fix) and the five cave/Nether pieces
cd /workspace/gc-mainost/tools/audio-source/main-ost
PY=/workspace/pwenv-music/bin/python
while ! grep -q ALLDONE /workspace/qa/music-main/run_all.log; do sleep 10; done
i=12
for s in glencraft_theme cave_blue cave_purple cave_deep cave_agartha cave_hell; do
  n=$i; [ $s = glencraft_theme ] && n=1
  echo "=== $n $s $(date +%T)"
  $PY run_song.py $s --workers 6 --master 2>&1 | grep -v -i warn | tail -3
  $PY finish_song.py $s $n 2>&1 | grep -v -i warn | tail -3
  [ $s != glencraft_theme ] && i=$((i+1))
done
echo CAVESDONE
