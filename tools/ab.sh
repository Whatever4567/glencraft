#!/bin/bash
W=/workspace/modelz-work; cd $W
for i in 1 2; do
 timeout 200 node tools/abwalk.mjs $W/neck2 __noMdlNeck lab/ab/neck-$i.json $((17460+i)) > lab/ab/neck-$i.log 2>&1; echo "neck $i $(date +%H:%M:%S)"
 timeout 200 node tools/abwalk.mjs $W/cloth __noMdlCloth lab/ab/cloth-$i.json $((17470+i)) > lab/ab/cloth-$i.log 2>&1; echo "cloth $i $(date +%H:%M:%S)"
done
for f in lab/ab/*.json; do echo $f; python3 -c "import json;r=json.load(open('$f'));print(' on ',r['on'],'\n off',r['off'],'\n d50 %+.2f d95 %+.2f dmean %+.2f'%(r['on']['js50']-r['off']['js50'],r['on']['js95']-r['off']['js95'],r['on']['mean']-r['off']['mean']))"; done
echo ABDONE
