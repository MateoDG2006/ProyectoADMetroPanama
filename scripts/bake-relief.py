"""Genera public/relief/ (alturas, mapa oscuro, edificios y trazado de la Línea 1) para la escena 3D de relieve.

Uso:  python scripts/bake-relief.py
Fuentes: AWS Terrain Tiles (Terrarium), Esri World Dark Gray Base (teñido al azul del sitio), OpenStreetMap (relación 7712335 + edificios).
"""
import io, json, math, struct, time, urllib.parse, urllib.request
from pathlib import Path
from PIL import Image, ImageOps

Z = 14
LAT0, LAT1, LNG0, LNG1 = 8.975, 9.050, -79.555, -79.495  # Vía Ricardo J. Alfaro + Línea 1
OUT = Path(__file__).resolve().parent.parent / 'public' / 'relief'
UA = {'User-Agent': 'metro-relief-baker/0.1'}


def get(url, data=None):
    for wait in (0, 5, 15, 45):
        time.sleep(wait)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, data, UA), timeout=120) as r:
                return r.read()
        except Exception as e:
            print('reintento', url[:60], e)
    raise SystemExit(f'no se pudo descargar {url}')


def tile(lat, lng):
    n = 2 ** Z
    x = (lng + 180) / 360 * n
    y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    return int(x), int(y)


x0, y0 = tile(LAT1, LNG0)
x1, y1 = tile(LAT0, LNG1)
nx, ny = x1 - x0 + 1, y1 - y0 + 1
print(f'{nx}x{ny} tiles en z{Z}')

dem = Image.new('RGB', (nx * 256, ny * 256))
dark = Image.new('RGB', (nx * 512, ny * 512))  # textura en z+1: 2x2 tiles de 256 por tile de altura
for ty in range(ny):
    for tx in range(nx):
        x, y = x0 + tx, y0 + ty
        dem.paste(Image.open(io.BytesIO(get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png'))).convert('RGB'), (tx * 256, ty * 256))
        for dy in (0, 1):
            for dx in (0, 1):
                t = get(f'https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{Z + 1}/{2 * y + dy}/{2 * x + dx}')
                dark.paste(Image.open(io.BytesIO(t)).convert('RGB'), (tx * 512 + dx * 256, ty * 512 + dy * 256))

# Terrarium: h = R*256 + G + B/256 - 32768. Se guarda en decímetros (Int16 LE); el mar queda en 0.
heights = [max(0, round(((r * 256 + g + b / 256) - 32768) * 10)) for r, g, b in dem.get_flattened_data()]
OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'heights.bin').write_bytes(struct.pack(f'<{len(heights)}h', *heights))
ImageOps.colorize(ImageOps.autocontrast(dark.convert('L'), cutoff=1), black='#02060d', mid='#0b1830', white='#8cc4ff', midpoint=200).save(OUT / 'dark.jpg', quality=85)

overpass = lambda q: json.loads(get('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode()))
inside = lambda p: LAT0 - .01 < p[0] < LAT1 + .01 and LNG0 - .01 < p[1] < LNG1 + .01

# Línea 1: vías y estaciones (con nombre).
l1 = overpass('[out:json][timeout:90];relation(7712335);out geom;node(r);out tags;')['elements']
members = l1[0]['members']
names = {e['id']: e.get('tags', {}).get('name', '') for e in l1[1:]}
track = [[[round(g['lat'], 6), round(g['lon'], 6)] for g in m['geometry']] for m in members if m['type'] == 'way' and m['role'] == '']
stops = [[round(m['lat'], 6), round(m['lon'], 6), names.get(m['ref'], '')] for m in members if m['type'] == 'node' and m['role'].startswith('stop')]

# Edificios: huella en metros locales (mismo sistema que la escena 3D) + altura.
n = 2 ** Z
TILE_M = 40075016.686 * math.cos(math.radians((LAT0 + LAT1) / 2)) / n
def local(lat, lng):
    u = (lng + 180) / 360 * n - x0
    v = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n - y0
    return (u - nx / 2) * TILE_M, (v - ny / 2) * TILE_M

def height(tags, wid):
    try:
        if 'height' in tags: return float(tags['height'].split()[0])
        if 'building:levels' in tags: return max(1, float(tags['building:levels'])) * 3.2
    except ValueError:
        pass
    return 4 + (wid * 2654435761 % 1000) / 1000 * (3 if tags.get('building') in ('house', 'residential') else 6)

blds = overpass(f'[out:json][timeout:180];way["building"]({LAT0},{LNG0},{LAT1},{LNG1});out tags geom;')['elements']
buf = []
for b in blds:
    pts = [local(g['lat'], g['lon']) for g in b.get('geometry', [])]
    if len(pts) > 3 and pts[0] == pts[-1]: pts.pop()
    if len(pts) < 3: continue
    buf += [min(height(b.get('tags', {}), b['id']), 300), len(pts)] + [c for p in pts for c in p]
(OUT / 'buildings.bin').write_bytes(struct.pack(f'<{len(buf)}f', *buf))

# Calles con nombre: puntos de etiqueta cada ~1.2 km (punto + otro a ~40 m para la dirección).
RANK = {'motorway': 0, 'trunk': 0, 'primary': 0, 'secondary': 1, 'tertiary': 2}
roads_raw = overpass(f'[out:json][timeout:120];way["highway"~"^(motorway|trunk|primary|secondary|tertiary)$"]["name"]({LAT0},{LNG0},{LAT1},{LNG1});out tags geom;')['elements']
dist_m = lambda a, b: math.hypot((a[0] - b[0]) * 110574, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))
roads = {}
for wy in roads_raw:
    name, rank = wy['tags']['name'], RANK[wy['tags']['highway']]
    road = roads.setdefault(name, {'name': name, 'rank': rank, 'at': []})
    road['rank'] = min(road['rank'], rank)
    g = [(p['lat'], p['lon']) for p in wy.get('geometry', [])]
    walked, nxt = 0, 300  # primera etiqueta a 300 m del inicio del tramo
    for a, b in zip(g, g[1:]):
        seg = dist_m(a, b)
        while seg and walked + seg >= nxt:
            t = (nxt - walked) / seg
            pa = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            t2 = min(1, t + 40 / seg)
            pb = (a[0] + (b[0] - a[0]) * t2, a[1] + (b[1] - a[1]) * t2)
            if pa != pb and inside(pa) and all(dist_m(pa, q[:2]) > 900 for q in road['at']):
                road['at'].append([round(pa[0], 6), round(pa[1], 6), round(pb[0], 6), round(pb[1], 6)])
            nxt += 1200
        walked += seg
roads = sorted((rd for rd in roads.values() if rd['at']), key=lambda rd: rd['rank'])

meta = {
    'z': Z, 'x0': x0, 'y0': y0, 'nx': nx, 'ny': ny, 'demSize': [nx * 256, ny * 256], 'tileM': TILE_M,
    'line1': [w for w in track if any(map(inside, w))],
    'line1Stops': [s for s in stops if inside(s)],
    'roads': roads,
    'attribution': 'Mapa base: Esri, HERE, Garmin · Edificios y Línea 1: © OpenStreetMap · Relieve: AWS Terrain Tiles (SRTM)',
}
(OUT / 'meta.json').write_text(json.dumps(meta, ensure_ascii=False), encoding='utf-8')

# Contornos para los bordes animados de la intro.
# País: Natural Earth 1:10m (límite terrestre, sin aguas territoriales; dominio público). Ciudad: OSM no tiene límite de ciudad, así que se unen los corregimientos
# urbanos (centro al sur de 9.10°N, sin los muy rurales) del Distrito de Panamá (relación 8415626).
from shapely.geometry import LineString, shape
from shapely.ops import polygonize, unary_union
ne = json.loads(get('https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_0_countries.geojson'))
pa = shape(next(f for f in ne['features'] if f['properties'].get('ISO_A2') == 'PA')['geometry'])
country = max(getattr(pa, 'geoms', [pa]), key=lambda g: g.area).simplify(0.01).exterior.coords  # territorio continental
corr = overpass('[out:json][timeout:120];relation(8415626);map_to_area->.d;relation["boundary"="administrative"]["admin_level"="8"](area.d);out geom;')['elements']
RURAL = {'Ancón', 'Las Cumbres', 'Las Garzas'}  # muy extensos (Canal, bosque): estiran el contorno fuera de la ciudad
urban = []
for c in corr:
    lines = [LineString([(g['lon'], g['lat']) for g in m['geometry']]) for m in c['members'] if m['type'] == 'way' and m.get('geometry')]
    poly = unary_union(list(polygonize(unary_union(lines))))
    if not poly.is_empty and poly.centroid.y < 9.10 and c['tags'].get('name') not in RURAL:
        urban.append(poly)
        print('  corregimiento urbano:', c['tags'].get('name'))
city = unary_union(urban).buffer(0.0005).buffer(-0.0005).simplify(0.0008)
city = max(getattr(city, 'geoms', [city]), key=lambda g: g.area)
(OUT / 'bounds.json').write_text(json.dumps({
    'country': [[round(y, 5), round(x, 5)] for x, y in country],
    'city': [[round(y, 5), round(x, 5)] for x, y in city.exterior.coords],
}), encoding='utf-8')
print('listo:', OUT, 'altura máx', max(heights) / 10, 'm ·', len(blds), 'edificios ·', len(roads), 'calles')
