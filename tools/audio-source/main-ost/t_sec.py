import sys; sys.path.insert(0,'.')
import mainost as M, time
from songs import SONGS
spec=SONGS[sys.argv[1]]; comp=M.compose(spec)
for i in [int(x) for x in sys.argv[2].split(',')]:
    t=time.time(); r=M.render_section(dict(spec=spec,sec=comp[i],idx=i)); print(i, comp[i]['name'], r[1].shape, round(time.time()-t,1),'s', flush=True)
