import sys, json, struct, zlib
rivers = json.load(open(sys.argv[1]))
lakes = json.load(open(sys.argv[2]))
out = sys.argv[3]
Q = 1e5
feats = []
def lines(g):
    if g['type'] == 'LineString': return [g['coordinates']]
    if g['type'] == 'MultiLineString': return g['coordinates']
    return []
def polys(g):
    if g['type'] == 'Polygon': return [g['coordinates']]
    if g['type'] == 'MultiPolygon': return g['coordinates']
    return []
for f in rivers['features']:
    p = f['properties']
    if p.get('featurecla') != 'River': continue
    for ln in lines(f['geometry']):
        if len(ln) >= 2: feats.append((0, int(p.get('scalerank') or 9), [ln]))
for f in lakes['features']:
    p = f['properties']
    for poly in polys(f['geometry']):
        feats.append((1, int(p.get('scalerank') or 9), poly))
buf = bytearray(b'NE01')
buf += struct.pack('<I', len(feats))
for kind, rank, rings in feats:
    buf += struct.pack('<BBH', kind, rank, len(rings))
    for ring in rings:
        buf += struct.pack('<I', len(ring))
        px = py = 0
        for lon, lat, *_ in ring:
            x, y = round(lon * Q), round(lat * Q)
            buf += struct.pack('<ii', x - px, y - py)
            px, py = x, y
data = zlib.compress(bytes(buf), 9)
open(out, 'wb').write(data)
print('features', len(feats), 'raw', len(buf), 'compressed', len(data))
