#!/usr/bin/env python3
"""Bake real OSM building footprints for GlenTheftAuto (v1.2.222).

Input : Geofabrik scotland-latest.osm.pbf (OpenStreetMap contributors, ODbL)
Output: world/gta-buildings.bin.gz  (same bbox / projection as gta-clyde-glasgow.bin.gz)

Record (little endian), buildings sorted by 256 m tile of their centroid:
  u8 cls, u8 roof, u8 flags(1=real height,2=real colour), u8 nRings
  u16 height dm, u16 min_height dm, u8 r,g,b, u8 pad
  per ring: u16 nPts, then u16 x0,z0 (0.25 m units) and int16 dx,dz deltas
Header (u32 length + JSON): bbox, NX, NZ, cell, q, tile, tilesX, tilesZ, offs (byte offsets per tile), n
"""
import sys, json, gzip, struct, math, re
import osmium

PBF, OUT = sys.argv[1], sys.argv[2]
LAT0, LON0, LAT1, LON1 = 55.848, -4.4575, 55.9355, -4.21964126107074
NX, NZ, CELL, Q, TILE = 3712, 2432, 4.0, 0.25, 256.0
WX, WZ = NX * CELL, NZ * CELL
TX, TZ = int(math.ceil(WX / TILE)), int(math.ceil(WZ / TILE))

def proj(lon, lat):
    return (lon - LON0) / (LON1 - LON0) * WX, (LAT1 - lat) / (LAT1 - LAT0) * WZ

# kit classes: 0 tenement sandstone, 1 red sandstone, 2 house/harl, 3 brick, 4 retail/commercial,
# 5 industrial shed, 6 church/civic stone, 7 tower flats concrete, 8 garage/shed, 9 school/college
PAL = {0: (214, 198, 170), 1: (150, 100, 84), 2: (226, 222, 212), 3: (140, 92, 72), 4: (178, 180, 182),
       5: (150, 156, 160), 6: (170, 150, 122), 7: (196, 196, 190), 8: (120, 118, 112), 9: (188, 160, 130)}
NAMED = {'white': (236, 236, 232), 'grey': (150, 150, 150), 'gray': (150, 150, 150), 'red': (150, 70, 60),
         'brown': (120, 86, 60), 'beige': (220, 204, 170), 'yellow': (220, 200, 130), 'cream': (232, 222, 196),
         'black': (50, 50, 50), 'orange': (200, 120, 70), 'blue': (90, 110, 150), 'green': (90, 120, 90),
         'sandstone': (214, 196, 160), 'tan': (200, 176, 130)}

def num(s):
    if not s: return None
    m = re.match(r'\s*([0-9]+(?:\.[0-9]+)?)', s.replace(',', '.'))
    return float(m.group(1)) if m else None

def colour(s):
    if not s: return None
    s = s.strip().lower()
    if s in NAMED: return NAMED[s]
    m = re.match(r'#?([0-9a-f]{6})$', s)
    if m: v = m.group(1); return tuple(int(v[i:i + 2], 16) for i in (0, 2, 4))
    m = re.match(r'#?([0-9a-f]{3})$', s)
    if m: v = m.group(1); return tuple(int(c * 2, 16) for c in v)
    return None

def classify(t, area, lv):
    b = t.get('building', 'yes'); mat = (t.get('building:material') or '').lower()
    am = t.get('amenity', ''); shop = t.get('shop')
    if b in ('church', 'cathedral', 'chapel') or am in ('place_of_worship', 'townhall', 'library'): return 6
    if b in ('civic', 'public', 'government', 'train_station', 'transportation'): return 6
    if b in ('school', 'college', 'university') or am in ('school', 'college', 'university'): return 9
    if b in ('garage', 'garages', 'shed', 'hut', 'carport', 'roof', 'kiosk', 'greenhouse', 'container'): return 8
    if b in ('industrial', 'warehouse', 'factory', 'manufacture', 'storage_tank', 'hangar', 'service'): return 5
    if b in ('retail', 'commercial', 'supermarket', 'office', 'hospital', 'hotel', 'sports_centre', 'stadium') or shop: return 4
    if 'brick' in mat: return 3
    if b in ('house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'semi'): return 3 if 'brick' in mat else 2
    if b in ('apartments', 'residential', 'flats', 'dormitory'):
        if lv and lv >= 7: return 7
        if lv and lv <= 2: return 2
        return 0
    # building=yes: guess from size
    if area < 30: return 8
    if area > 2500: return 5
    if lv and lv >= 7: return 7
    if area < 160: return 2
    return 0

DEFH = {0: 13.5, 1: 13.5, 2: 7.0, 3: 7.0, 4: 8.0, 5: 9.0, 6: 14.0, 7: 30.0, 8: 3.0, 9: 10.0}
PITCH = {0, 1, 2, 3, 6}
ROOF = {'flat': 0, 'gabled': 1, 'hipped': 2, 'pyramidal': 3, 'skillion': 0, 'half-hipped': 2, 'gambrel': 1, 'mansard': 2, 'dome': 0, 'round': 0}

def simplify(pts, eps=0.35):
    if len(pts) < 4: return pts
    def rec(a, b, out):
        ax, az = pts[a]; bx, bz = pts[b]; dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz) or 1e-9
        best, bi = -1, -1
        for i in range(a + 1, b):
            d = abs((pts[i][0] - ax) * dz - (pts[i][1] - az) * dx) / L
            if d > best: best, bi = d, i
        if best > eps: rec(a, bi, out); out.append(pts[bi]); rec(bi, b, out)
    out = [pts[0]]; rec(0, len(pts) - 1, out); out.append(pts[-1])
    return out

def area_of(r):
    s = 0
    for i in range(len(r)):
        x0, z0 = r[i]; x1, z1 = r[(i + 1) % len(r)]; s += x0 * z1 - x1 * z0
    return s / 2

recs = []
stats = {'n': 0, 'realH': 0, 'levels': 0, 'colour': 0, 'roofTag': 0}

class H(osmium.SimpleHandler):
    def area(self, a):
        t = a.tags
        if 'building' not in t or t.get('building') == 'no': return
        if t.get('location') == 'underground' or t.get('layer', '0').startswith('-'): return
        rings = []
        try:
            for outer in a.outer_rings():
                o = [(n.lon, n.lat) for n in outer]
                if not o: continue
                lon = sum(p[0] for p in o) / len(o); lat = sum(p[1] for p in o) / len(o)
                if not (LAT0 <= lat <= LAT1 and LON0 <= lon <= LON1): return
                rr = [o] + [[(n.lon, n.lat) for n in inn] for inn in a.inner_rings(outer)]
                rings.append(rr); break  # first outer ring only
        except Exception:
            return
        if not rings: return
        td = {k.k: k.v for k in t}
        pr = []
        for ring in rings[0]:
            p = [proj(x, y) for x, y in ring]
            if len(p) > 1 and p[0] == p[-1]: p = p[:-1]
            if len(p) > 4:
                k = max(range(len(p)), key=lambda i: (p[i][0] - p[0][0]) ** 2 + (p[i][1] - p[0][1]) ** 2)
                p = simplify(p[:k + 1])[:-1] + simplify(p[k:] + [p[0]])[:-1]
            if len(p) < 3: continue
            pr.append(p)
        if not pr or len(pr[0]) < 3: return
        ar = area_of(pr[0])
        if abs(ar) < 6: return
        # outer CCW in x/z (positive signed area), holes opposite
        if ar < 0: pr[0].reverse()
        for h in pr[1:]:
            if area_of(h) > 0: h.reverse()
        lv = num(td.get('building:levels'))
        hgt = num(td.get('height'))
        cls = classify(td, abs(ar), lv)
        rs = td.get('roof:shape')
        roof = ROOF.get(rs, 1 if (cls in PITCH and abs(ar) < 1500) else 0) if rs else (1 if (cls in PITCH and abs(ar) < 1500) else 0)
        flags = 0
        if hgt: flags |= 1; stats['realH'] += 1
        elif lv:
            rl = num(td.get('roof:levels')) or 0
            hgt = lv * 3.1 + rl * 2.4 + (1.2 if roof else 0.6); flags |= 1; stats['levels'] += 1
        else:
            hgt = DEFH[cls]
        mh = num(td.get('min_height'))
        if mh is None and td.get('building:min_level'): mh = num(td.get('building:min_level')) * 3.1
        col = colour(td.get('building:colour'))
        if col: flags |= 2; stats['colour'] += 1
        else: col = PAL[cls]
        if rs: stats['roofTag'] += 1
        cx = sum(p[0] for p in pr[0]) / len(pr[0]); cz = sum(p[1] for p in pr[0]) / len(pr[0])
        ti = min(TZ - 1, max(0, int(cz // TILE))) * TX + min(TX - 1, max(0, int(cx // TILE)))
        b = bytearray(struct.pack('<BBBBHHBBBB', cls, roof, flags, len(pr), min(65535, int(hgt * 10)), min(65535, int((mh or 0) * 10)), *col, 0))
        for p in pr:
            q = [(max(0, min(65535, round(x / Q))), max(0, min(65535, round(z / Q)))) for x, z in p]
            b += struct.pack('<HHH', len(q), q[0][0], q[0][1])
            for i in range(1, len(q)):
                b += struct.pack('<hh', q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])
        recs.append((ti, bytes(b)))
        stats['n'] += 1

H().apply_file(PBF, locations=True)
recs.sort(key=lambda r: r[0])
offs = [0] * (TX * TZ + 1)
body = bytearray(); k = 0
for ti in range(TX * TZ):
    offs[ti] = len(body)
    while k < len(recs) and recs[k][0] == ti: body += recs[k][1]; k += 1
offs[TX * TZ] = len(body)
hdr = json.dumps({'v': 1, 'bbox': [LAT0, LON0, LAT1, LON1], 'NX': NX, 'NZ': NZ, 'cell': CELL, 'q': Q, 'tile': TILE,
                  'tilesX': TX, 'tilesZ': TZ, 'n': stats['n'], 'stats': stats,
                  'attribution': 'Building footprints (c) OpenStreetMap contributors (ODbL), Geofabrik scotland-latest.osm.pbf'}).encode()
offb = struct.pack('<%dI' % len(offs), *offs)
data = struct.pack('<I', len(hdr)) + hdr + struct.pack('<I', len(offb)) + offb + bytes(body)
with gzip.open(OUT, 'wb', 9) as f: f.write(data)
print(json.dumps(stats), len(data))
