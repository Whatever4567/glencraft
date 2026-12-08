import json, struct, numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def load(p):
    b=open(p,'rb').read(); assert b[:4]==b'glTF'
    jl=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+jl]); o=20+jl
    bl=struct.unpack('<I',b[o:o+4])[0]; bin_=b[o+8:o+8+bl]; return j,bytearray(bin_)
def acc(j,bin_,i):
    a=j['accessors'][i]
    if 'bufferView' not in a:
        arr=np.zeros((a['count'],NC[a['type']]),CT[a['componentType']])
        sp=a.get('sparse')
        if sp:
            ii=sp['indices']; vv=sp['values']
            ib=j['bufferViews'][ii['bufferView']]; vb=j['bufferViews'][vv['bufferView']]
            idx=np.frombuffer(bytes(bin_),CT[ii['componentType']],count=sp['count'],offset=ib.get('byteOffset',0)+ii.get('byteOffset',0))
            val=np.frombuffer(bytes(bin_),CT[a['componentType']],count=sp['count']*NC[a['type']],offset=vb.get('byteOffset',0)+vv.get('byteOffset',0)).reshape(-1,NC[a['type']])
            arr[idx]=val
        return arr
    bv=j['bufferViews'][a['bufferView']]
    dt=CT[a['componentType']]; n=NC[a['type']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0)
    st=bv.get('byteStride',0); isz=np.dtype(dt).itemsize*n
    if st and st!=isz:
        raw=np.frombuffer(bytes(bin_),np.uint8,count=st*a['count'],offset=off).reshape(a['count'],st)[:,:isz]
        arr=np.frombuffer(raw.tobytes(),dt).reshape(a['count'],n)
    else: arr=np.frombuffer(bytes(bin_),dt,count=a['count']*n,offset=off).reshape(a['count'],n)
    if a.get('normalized') and dt!=np.float32: arr=arr.astype(np.float32)/np.iinfo(dt).max
    return arr.copy()
