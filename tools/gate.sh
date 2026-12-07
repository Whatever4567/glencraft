#!/bin/bash
# Modelz paired perf gate: 3 back-to-back pairs (base vs new), 60 s phone walk, seed 7, js = renderer.render JS time.
# Usage: gate.sh BASE_DIR NEW_DIR OUT_DIR [PORT0]. Pass: every new js95 <= 60.2, mean new js95 <= mean base js95 (+noise), js50 within ~1 ms.
set -u
BASE=$1; NEW=$2; OUT=$3; PORT0=${4:-17400}; mkdir -p "$OUT"
T=/workspace/modelz-work/tools/perfwalk.mjs
for i in 1 2 3; do
  flock -w 5400 /workspace/qa/headless.lock bash -c "timeout 240 node $T '$BASE' '$OUT/base-$i.json' $((PORT0+(i-1)*2)) > '$OUT/base-$i.log' 2>&1; timeout 240 node $T '$NEW' '$OUT/new-$i.json' $((PORT0+(i-1)*2+1)) > '$OUT/new-$i.log' 2>&1"
  echo "pair $i done $(date +%H:%M:%S)"
done
python3 - "$OUT" <<'PY'
import json,os,sys
o=sys.argv[1]; rows=[]
for i in (1,2,3):
  try: b=json.load(open(f'{o}/base-{i}.json')); n=json.load(open(f'{o}/new-{i}.json'))
  except Exception as e: print('pair',i,'missing',e); continue
  rows.append((i,b,n)); print(f"pair {i}: base js50 {b['js50']} js95 {b['js95']} frames {b['frames']} | new js50 {n['js50']} js95 {n['js95']} frames {n['frames']} | d95 {n['js95']-b['js95']:+.2f} d50 {n['js50']-b['js50']:+.2f} errs {len(n['pageerrors'])}")
if rows:
  mb=sum(r[1]['js95'] for r in rows)/len(rows); mn=sum(r[2]['js95'] for r in rows)/len(rows)
  m5b=sum(r[1]['js50'] for r in rows)/len(rows); m5n=sum(r[2]['js50'] for r in rows)/len(rows)
  cap=all(r[2]['js95']<=60.2 for r in rows)
  print(f"MEAN base js50 {m5b:.2f} js95 {mb:.2f} | new js50 {m5n:.2f} js95 {mn:.2f} | cap {cap}")
  print('GATE', 'PASS' if cap and len(rows)==3 and mn<=mb+0.5 and m5n<=m5b+1.0 else 'FAIL')
PY
