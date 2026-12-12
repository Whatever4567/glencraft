
import numpy as np
from skrig import lbs
def tri_n(V,F):
    n=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); a=np.linalg.norm(n,axis=1); return n/(a[:,None]+1e-15),a
def deform_metrics(P,J,W,F,S,region):
    Q=lbs(P,J,W,S)
    # expected rotation per tri: rotation part of weighted skin matrix at centroid verts
    Rv=np.zeros((len(P),3,3))
    for k in range(J.shape[1]): Rv+=W[:,k,None,None]*S[J[:,k],:3,:3]
    n0,a0=tri_n(P,F); n1,a1=tri_n(Q,F)
    Rt=Rv[F[:,0]]+Rv[F[:,1]]+Rv[F[:,2]]
    ne=np.einsum('nij,nj->ni',Rt,n0); ne/=np.linalg.norm(ne,axis=1)[:,None]+1e-15
    m=region[F].all(1)
    fold=((n1*ne).sum(1)<0)&m
    coll=(a1<0.25*a0)&m
    stretch=(a1>2.5*a0)&m
    return Q,dict(folded=int(fold.sum()),collapsed=int(coll.sum()),stretched=int(stretch.sum()),tris=int(m.sum())),fold|coll
