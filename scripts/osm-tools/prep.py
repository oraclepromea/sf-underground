import json, math, heapq, collections, sys
import os
DATA_DIR = os.environ.get('SF_DATA', '/tmp/sf-osm')
LAT0, LON0 = 37.7850, -122.4200
KX = 111320*math.cos(math.radians(LAT0)); KZ = 110540.0
def proj(lat, lon): return ((lon-LON0)*KX, -(lat-LAT0)*KZ)
def unproj(x, z): return (LAT0 - z/KZ, LON0 + x/KX)
ways_raw = {}
for f in ['osm_a.json','osm_b.json','res_1.json','res_2.json','res_3.json','res_4.json']:
    for e in json.load(open(os.path.join(DATA_DIR, f)))['elements']:
        if e.get('type')=='way' and e.get('geometry'): ways_raw[e['id']] = e
CLS = {'motorway':0,'trunk':1,'primary':2,'secondary':3,'tertiary':4,'residential':5,'unclassified':5,'living_street':5,'motorway_link':6,'trunk_link':6,'primary_link':6,'secondary_link':6,'tertiary_link':6}
def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; ax, az = a; bx, bz = b
    dx, dz = bx-ax, bz-az; L2 = dx*dx+dz*dz
    md, mi = 0, -1
    for i in range(1, len(pts)-1):
        px, pz = pts[i]
        if L2 == 0: d = math.hypot(px-ax, pz-az)
        else:
            t = max(0, min(1, ((px-ax)*dx+(pz-az)*dz)/L2)); d = math.hypot(px-(ax+t*dx), pz-(az+t*dz))
        if d > md: md, mi = d, i
    if md <= eps: return [a, b]
    l = rdp(pts[:mi+1], eps); r = rdp(pts[mi:], eps)
    return l[:-1] + r
def plen(pts): return sum(math.hypot(pts[i+1][0]-pts[i][0], pts[i+1][1]-pts[i][1]) for i in range(len(pts)-1))
ways = []
for e in ways_raw.values():
    t = e['tags']; hw = t.get('highway'); c = CLS.get(hw)
    if c is None: continue
    pts = [proj(p['lat'], p['lon']) for p in e['geometry']]
    if t.get('area') == 'yes': continue
    if plen(pts) < 4: continue
    sp = rdp(pts, 4.0)
    name = t.get('name')
    ref = t.get('ref') or ''
    if 'I 80' in ref or (name == 'Dwight D. Eisenhower Highway'): name = 'Bay Bridge (I-80)'
    if name == 'Presidio Parkway': name = 'Presidio Parkway (US-101)'
    if name == 'Route 80': name = 'Bay Bridge (I-80)'
    ways.append({'cls': c, 'name': name, 'pts': sp, 'raw': pts})
print('ways kept', len(ways), 'pts', sum(len(w['pts']) for w in ways))
# ---- graph
G = collections.defaultdict(list)
def key(p): return (round(p[0]*2), round(p[1]*2))
for wi, w in enumerate(ways):
    pts = w['raw']
    for i in range(len(pts)-1):
        a, b = key(pts[i]), key(pts[i+1]); l = math.hypot(pts[i+1][0]-pts[i][0], pts[i+1][1]-pts[i][1])
        if l < 0.01: continue
        G[a].append((b, l, wi)); G[b].append((a, l, wi))
# connect nearby unshared nodes (snap tolerance 3m)
nodes = list(G.keys())
grid = collections.defaultdict(list)
for n in nodes: grid[(n[0]//8, n[1]//8)].append(n)
for n in nodes:
    cx, cy = n[0]//8, n[1]//8
    for dx in (-1,0,1):
        for dy in (-1,0,1):
            for m in grid[(cx+dx, cy+dy)]:
                if m <= n: continue
                d = math.hypot(m[0]-n[0], m[1]-n[1])/2
                if 0.01 < d < 9.0:
                    G[n].append((m, d, -1)); G[m].append((n, d, -1))
POS = {k: (k[0]/2, k[1]/2) for k in nodes}
def nearest(lat, lon, maxm=80):
    x, z = proj(lat, lon); best, bd = None, 1e18
    kx, kz = round(x*2), round(z*2)
    for dx in range(-int(maxm*2), int(maxm*2)+1):
        for dz in range(-int(maxm*2), int(maxm*2)+1):
            k = (kx+dx, kz+dz)
            if k in POS:
                d = math.hypot(POS[k][0]-x, POS[k][1]-z)
                if d < bd: bd, best = d, k
    return best, bd
def dij(a, b):
    dist = {a: 0.0}; prev = {}; pq = [(0.0, a)]
    while pq:
        d, u = heapq.heappop(pq)
        if u == b: break
        if d > dist.get(u, 1e18): continue
        for v, l, wi in G[u]:
            nd = d + l
            if nd < dist.get(v, 1e18): dist[v] = nd; prev[v] = (u, wi); heapq.heappush(pq, (nd, v))
    if b not in dist: return None
    path = []; ws = []; cur = b
    while cur != a:
        u, wi = prev[cur]; path.append(cur); ws.append(wi); cur = u
    path.append(a); path.reverse(); ws.reverse()
    return path, ws, dist[b]
def route(wps, name=''):
    nodes_ = []
    for lat, lon in wps:
        k, d = nearest(lat, lon)
        if k is None: print('  !! no node near', lat, lon); return None
        nodes_.append((k, d))
    pts = []; used = []; total = 0
    for i in range(len(nodes_)-1):
        a, b = nodes_[i][0], nodes_[i+1][0]
        r = dij(a, b)
        if r is None: print('  !! no path', i, name); return None
        path, ws, d = r
        total += d; used += ws
        seg = [POS[p] for p in path]
        if pts: seg = seg[1:]
        pts += seg
    streets = []
    for wi in used:
        if wi < 0: continue
        n = ways[wi]['name'] or ('Unnamed' if ways[wi]['cls'] != 0 else 'Highway')
        if not streets or streets[-1] != n: streets.append(n)
    return pts, total, streets, nodes_
if __name__ == '__main__':
    import importlib.util
