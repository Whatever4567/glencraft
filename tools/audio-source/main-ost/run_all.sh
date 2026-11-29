#!/bin/bash
cd /workspace/gc-mainost/tools/audio-source/main-ost
PY=/workspace/pwenv-music/bin/python
i=1
for s in glencraft_theme highland_mist glen_dawn loch_night heather_air under_the_glen old_pine skye_embers stone_and_peat cairn ember_sea; do
  if [ -f /workspace/qa/music-main/songs/$(printf %02d $i)_$s.qa.json ] && [ -z "$FORCE" ]; then i=$((i+1)); continue; fi
  echo "=== $i $s $(date +%T)"
  $PY run_song.py $s --workers 6 --master 2>&1 | grep -v -i warn | tail -3
  $PY finish_song.py $s $i 2>&1 | grep -v -i warn | tail -3
  i=$((i+1))
done
echo ALLDONE
