#!/bin/bash
# ab3.sh : A/B v2 (3 s flips, 100 s walk), neck only, 2 runs, 200 s cap each
W=/workspace/modelz-work; cd $W; mkdir -p lab/ab3
export AB_FLIP=3000 AB_SKIP=2 AB_MS=100000
for i in 1 2; do timeout 200 node tools/abwalk.mjs $W/neck2 __noMdlNeck lab/ab3/neck-$i.json $((17480+i)) > lab/ab3/neck-$i.log 2>&1; echo "neck $i $(date +%H:%M:%S)"; done
for f in lab/ab3/*.json; do echo $f; python3 -c "import json;r=json.load(open('$f'));print(' on ',r['on'],'\n off',r['off'],'\n d50 %+.2f d95 %+.2f dmean %+.2f errs %d'%(r['on']['js50']-r['off']['js50'],r['on']['js95']-r['off']['js95'],r['on']['mean']-r['off']['mean'],len(r.get('errs') or [])))"; done
echo ABDONE
