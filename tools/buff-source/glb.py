import pygltflib,numpy as np
CT={5126:np.float32,5123:np.uint16,5121:np.uint8,5125:np.uint32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def acc(g,blob,i):
    a=g.accessors[i]
    if a.bufferView is None or a.sparse is not None:
        n=NC[a.type]; dt=np.dtype(CT[a.componentType])
        out=np.zeros((a.count,n),dt) if a.bufferView is None else _acc(g,blob,i)[0]
        if a.sparse is not None:
            sp=a.sparse; ib=g.bufferViews[sp.indices.bufferView]; vb=g.bufferViews[sp.values.bufferView]
            idt=np.dtype(CT[sp.indices.componentType])
            ix=np.frombuffer(bytes(blob[ib.byteOffset+(sp.indices.byteOffset or 0):][:sp.count*idt.itemsize]),idt)
            vv=np.frombuffer(bytes(blob[vb.byteOffset+(sp.values.byteOffset or 0):][:sp.count*dt.itemsize*n]),dt).reshape(sp.count,n)
            out=out.copy(); out[ix]=vv
        return out,None,None
    return _acc(g,blob,i)
def _acc(g,blob,i):
    a=g.accessors[i]; bv=g.bufferViews[a.bufferView]; dt=np.dtype(CT[a.componentType]); n=NC[a.type]
    off=bv.byteOffset+(a.byteOffset or 0); stride=bv.byteStride or dt.itemsize*n
    raw=np.frombuffer(blob,dtype=np.uint8,count=stride*(a.count-1)+dt.itemsize*n,offset=off)
    if stride==dt.itemsize*n: return np.frombuffer(raw.tobytes(),dtype=dt).reshape(a.count,n).copy(), off, stride
    out=np.zeros((a.count,n),dt)
    for k in range(n): out[:,k]=np.ndarray((a.count,),dt,raw.tobytes(),k*dt.itemsize,(stride,))
    return out,off,stride
def bones(g,blob):
    ibm,_,_=acc(g,blob,g.skins[0].inverseBindMatrices); ibm=ibm.reshape(-1,4,4).transpose(0,2,1)
    W=np.linalg.inv(ibm); names=[g.nodes[j].name for j in g.skins[0].joints]
    return names,W[:,:3,3],W
