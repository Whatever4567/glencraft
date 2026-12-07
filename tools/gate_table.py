import json,sys
o=sys.argv[1]; rows=[]
for i in (1,2,3):
  try: b=json.load(open(f'{o}/base-{i}.json')); n=json.load(open(f'{o}/new-{i}.json'))
  except Exception as e: print('pair',i,'missing',e); continue
  rows.append((i,b,n)); print(f"pair {i}: base {b['ver']} js50 {b['js50']} js95 {b['js95']} frames {b['frames']} | new js50 {n['js50']} js95 {n['js95']} frames {n['frames']} | d95 {n['js95']-b['js95']:+.2f} d50 {n['js50']-b['js50']:+.2f} errs {len(n['pageerrors'])}")
if rows:
  f=lambda k,j: sum(r[j][k] for r in rows)/len(rows)
  cap=all(r[2]['js95']<=60.2 for r in rows)
  print(f"MEAN base js50 {f('js50',1):.2f} js95 {f('js95',1):.2f} | new js50 {f('js50',2):.2f} js95 {f('js95',2):.2f} | all new js95<=60.2 {cap}")
  print('GATE', 'PASS' if cap and len(rows)==3 and f('js95',2)<=f('js95',1)+0.5 and f('js50',2)<=f('js50',1)+1.0 else 'FAIL')
