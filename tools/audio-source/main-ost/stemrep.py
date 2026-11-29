import sys, pickle, numpy as np
sys.path.insert(0,'.')
import mainost as M
song=sys.argv[1]
st=pickle.load(open(f'/workspace/qa/music-main/work/{song}.stems.pkl','rb'))
for idx,d in sorted(st.items()):
    tot=sum(d.values())
    print('section',idx,'total LUFS',round(M.lufs(tot[:, :]),1))
    for k,v in d.items():
        try: print('   ',k.ljust(6),round(M.lufs(v),1))
        except Exception as e: print(k,'err')
