#!/bin/bash
# ab2.sh : interleaved in-page A/B, neck then cloth, 2 runs each, 3 s flips, 100 s walk, each run capped at 200 s
W=/workspace/modelz-work; cd $W; mkdir -p lab/ab2
export AB_FLIP=3000 AB_SKIP=2 AB_MS=100000
for i in 1 2; do
 timeout 200 node tools/abwalk.mjs $W/neck2 __noMdlNeck lab/ab2/neck-$i.json $((17460+i)) > lab/ab2/neck-$i.log 2>&1; echo "neck $i $(date +%H:%M:%S)"
 timeout 200 node tools/abwalk.mjs $W/cloth __noMdlCloth lab/ab2/cloth-$i.json $((17470+i)) > lab/ab2/cloth-$i.log 2>&1; echo "cloth $i $(date +%H:%M:%S)"
done
for f in lab/ab2/*.json; do echo $f; python3 -c "import json;r=json.load(open('$f'));print(' on ',r['on'],'\n off',r['off'],'\n d50 %+.2f d95 %+.2f dmean %+.2f errs %d'%(r['on']['js50']-r['off']['js50'],r['on']['js95']-r['off']['js95'],r['on']['mean']-r['off']['mean'],len(r.get('errs') or [])))"; done
echo ABDONE
