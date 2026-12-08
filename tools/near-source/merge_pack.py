# merge_pack.py JET.glb NEAR.glb OUT.glb : copy the gear_white_pack node (mesh, materials, textures) from the live
# scottish-base-with-jetpack.glb into Skulpter's player-base-near.glb (same rig), so the near file is a drop-in for the jetpack file.
import json, struct, sys, copy
def rd(p):
    b = open(p, 'rb').read(); o = 12; J = B = None
    while o < len(b):
        l, t = struct.unpack('<II', b[o:o+8]); d = b[o+8:o+8+l]
        if t == 0x4E4F534A: J = json.loads(d)
        elif t == 0x004E4942: B = bytearray(d)
        o += 8 + l
    return J, B
A, AB = rd(sys.argv[1]); C, CB = rd(sys.argv[2])
ni = [i for i, n in enumerate(A['nodes']) if n.get('name') == 'gear_white_pack'][0]
node = copy.deepcopy(A['nodes'][ni]); mesh = copy.deepcopy(A['meshes'][node['mesh']])
bvmap, accmap, matmap, texmap, imgmap, smpmap = {}, {}, {}, {}, {}, {}
def pad():
    while len(CB) % 4: CB.append(0)
def bv(i):
    if i in bvmap: return bvmap[i]
    v = copy.deepcopy(A['bufferViews'][i]); s = v.get('byteOffset', 0); data = AB[s:s+v['byteLength']]
    pad(); v['byteOffset'] = len(CB); v['buffer'] = 0; CB.extend(data)
    C['bufferViews'].append(v); bvmap[i] = len(C['bufferViews']) - 1; return bvmap[i]
def acc(i):
    if i in accmap: return accmap[i]
    a = copy.deepcopy(A['accessors'][i])
    if 'sparse' in a: a['sparse']['indices']['bufferView'] = bv(a['sparse']['indices']['bufferView']); a['sparse']['values']['bufferView'] = bv(a['sparse']['values']['bufferView'])
    if 'bufferView' in a: a['bufferView'] = bv(a['bufferView'])
    C['accessors'].append(a); accmap[i] = len(C['accessors']) - 1; return accmap[i]
def img(i):
    if i in imgmap: return imgmap[i]
    m = copy.deepcopy(A['images'][i]); m['bufferView'] = bv(m['bufferView']); C.setdefault('images', []).append(m); imgmap[i] = len(C['images']) - 1; return imgmap[i]
def smp(i):
    if i in smpmap: return smpmap[i]
    C.setdefault('samplers', []).append(copy.deepcopy(A['samplers'][i])); smpmap[i] = len(C['samplers']) - 1; return smpmap[i]
def tex(i):
    if i in texmap: return texmap[i]
    t = copy.deepcopy(A['textures'][i]); t['source'] = img(t['source'])
    if 'sampler' in t: t['sampler'] = smp(t['sampler'])
    C.setdefault('textures', []).append(t); texmap[i] = len(C['textures']) - 1; return texmap[i]
def fixtex(o):
    if isinstance(o, dict):
        for k, v in list(o.items()):
            if k == 'index' and isinstance(v, int) and ('texCoord' in o or len(o) <= 3): o[k] = tex(v)
            else: fixtex(v)
    elif isinstance(o, list):
        for v in o: fixtex(v)
def mat(i):
    if i in matmap: return matmap[i]
    m = copy.deepcopy(A['materials'][i]); fixtex(m); C['materials'].append(m); matmap[i] = len(C['materials']) - 1; return matmap[i]
for p in mesh['primitives']:
    p['attributes'] = {k: acc(v) for k, v in p['attributes'].items()}
    if 'indices' in p: p['indices'] = acc(p['indices'])
    if 'targets' in p: p['targets'] = [{k: acc(v) for k, v in t.items()} for t in p['targets']]
    if 'material' in p: p['material'] = mat(p['material'])
C['meshes'].append(mesh); node['mesh'] = len(C['meshes']) - 1
# same rig: use the near file's skin with identical joint names
jn = lambda J, s: [J['nodes'][j]['name'] for j in J['skins'][s]['joints']]
sk = [s for s in range(len(C['skins'])) if jn(C, s) == jn(A, node['skin'])]; assert sk, 'no matching skin'; node['skin'] = sk[0]
C['nodes'].append(node); C['scenes'][C.get('scene', 0)]['nodes'].append(len(C['nodes']) - 1)
for e in A.get('extensionsUsed', []):
    C.setdefault('extensionsUsed', []);
    if e not in C['extensionsUsed']: C['extensionsUsed'].append(e)
pad(); C['buffers'][0]['byteLength'] = len(CB)
js = json.dumps(C, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(CB)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(CB), 0x004E4942) + bytes(CB)
open(sys.argv[3], 'wb').write(out); print('ok', len(out), 'nodes', len(C['nodes']), 'materials', len(C['materials']), 'meshes', len(C['meshes']))
