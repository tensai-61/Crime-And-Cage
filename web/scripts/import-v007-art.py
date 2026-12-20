# v0.0.7 (1): Muammer'in Mars Arastirma Istasyonu paketi + Isinlan dugmeleri + vent/isinlanma animasyonlari -> web/public/art.
# Kaynak: /workspace/crime-and-cage-assets/v007 (README.md). Calistir: python3 scripts/import-v007-art.py [kaynak] (web/ icinden)
# - mars-map/tiles/*.png -> map-mars/hi/c{c}_r{r}.webp (2048, kayipli q92) + map-mars/lo (1024, q86) + map-mars/tiles.json (map-v5 bicimi)
# - mars-map/props/*.png -> map-mars/props/<ad>.webp (kayipsiz, alfa korunur) ; manifest 'map.mars.v1.<ad>' (dogal boyut, merkez capa)
# - ui/btn-teleport-*.png -> btn-teleport-*.png ; manifest 'icon.teleport.<taraf>'
# - animations/*-sheet.png -> anim/*.webp (kayipsiz) ; JSON'lar src/shared/data/ altina
# - mars-map.json + mars-props.v1.json -> src/shared/data/mars-map.json (izgara RLE ile sikistirilir), mars-props.json
import json, os, sys, ast, shutil
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else '/workspace/crime-and-cage-assets/v007'
A = 'public/art/'; D = 'src/shared/data/'
os.makedirs(A + 'map-mars/hi', exist_ok=True); os.makedirs(A + 'map-mars/lo', exist_ok=True); os.makedirs(A + 'map-mars/props', exist_ok=True); os.makedirs(A + 'anim', exist_ok=True)
man = json.load(open(A + 'manifest.json'))
S = man['sprites']
# --- karolar ---
tj = json.load(open(SRC + '/mars-map/tiles.json'))
tiles = []
for t in tj['tiles']:
    im = Image.open(SRC + '/mars-map/' + t['file']).convert('RGB')
    assert im.size == (2048, 2048), t['file']
    c, r = t['col'], t['row']
    im.save(A + 'map-mars/hi/c%d_r%d.webp' % (c, r), 'WEBP', quality=92, method=6)
    im.resize((1024, 1024), Image.LANCZOS).save(A + 'map-mars/lo/c%d_r%d.webp' % (c, r), 'WEBP', quality=86, method=6)
    tiles.append({'c': c, 'r': r, 'x': t['world']['x0'], 'y': t['world']['y0'], 'w': t['w'], 'h': t['h'], 'sw': t['w'], 'sh': t['h']})
json.dump({'world': tj['worldSize'], 'tile': tj['tileSize'], 'tiles': tiles, 'drawHint': tj['drawHint']}, open(A + 'map-mars/tiles.json', 'w'))
# --- esyalar (tum dosyalar: durum degisimi karelerinin de hepsi) ---
for f in sorted(os.listdir(SRC + '/mars-map/props')):
    if not f.endswith('.png'): continue
    n = f[:-4]; im = Image.open(SRC + '/mars-map/props/' + f).convert('RGBA')
    im.save(A + 'map-mars/props/' + n + '.webp', 'WEBP', quality=94, alpha_quality=100, method=6)
    S['map.mars.v1.' + n] = {'file': 'map-mars/props/' + n + '.webp', 'w': im.size[0], 'h': im.size[1], 'ax': im.size[0] / 2, 'ay': im.size[1] / 2}
# kucuk onizleme (karo yuklenene kadar)
prev = Image.open(SRC + '/previews/mars-map-overview.jpg').convert('RGB').resize((2560, 1440), Image.LANCZOS)
prev.save(A + 'map-mars.webp', 'WEBP', quality=80, method=6)
S['map.mars'] = {'file': 'map-mars.webp', 'w': 7680, 'h': 4320, 'ax': 0, 'ay': 0}
# --- Isinlan dugmeleri ---
for side in ('hen', 'rooster', 'chick'):
    for suf in ('', '-tr', '-en'):
        shutil.copyfile(SRC + '/ui/btn-teleport-%s%s.png' % (side, suf), A + 'btn-teleport-%s%s.png' % (side, suf))
    S['icon.teleport.' + side] = {'file': 'btn-teleport-%s.png' % side, 'w': 256, 'h': 256, 'ax': 128, 'ay': 128}
shutil.copyfile(SRC + '/ui/teleport-buttons.json', D + 'teleport-buttons.json')
# --- animasyonlar ---
for n in ('farm-vent', 'mars-teleport'):
    im = Image.open(SRC + '/animations/%s-sheet.png' % n).convert('RGBA')
    im.save(A + 'anim/%s-sheet.webp' % n, 'WEBP', lossless=True, method=6)
    j = json.load(open(SRC + '/animations/%s-anim.json' % n)); j['sheet'] = 'anim/%s-sheet.webp' % n; j['sheetSize'] = list(im.size)
    json.dump(j, open(D + '%s-anim.json' % n, 'w'), ensure_ascii=False, indent=1)
# --- harita verisi ---
m = json.load(open(SRC + '/mars-map/mars-map.json'))
col = m['collision']
def rows(v): return ast.literal_eval(v) if isinstance(v, str) else v
walk, free = rows(col['walkable']), rows(col['free'])
cols, nrows = int(col['cols']), int(col['rows'])
assert len(walk) == nrows and len(free) == nrows and all(len(r) == cols for r in walk + free)
# 0 duvar, 1 yurunur (free), 2 kati esya ama gorus gecer (walkable - free: esya kutulari, WC kabin yan duvarlari, havuzlar)
flat = ''.join(('.' if free[r][c] == '1' else ('~' if walk[r][c] == '1' else '#')) for r in range(nrows) for c in range(cols))
rle = []; i = 0
while i < len(flat):
    j = i
    while j < len(flat) and flat[j] == flat[i]: j += 1
    rle.append('%d%s' % (j - i, flat[i])); i = j
m['collision'] = {'cell': int(col['cell']), 'cols': cols, 'rows': nrows, 'rle': ''.join(rle), 'note': col.get('note', '')}
json.dump(m, open(D + 'mars-map.json', 'w'), ensure_ascii=False, separators=(',', ':'))
p = json.load(open(SRC + '/mars-map/mars-props.v1.json'))
json.dump(p, open(D + 'mars-props.json', 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump(man, open(A + 'manifest.json', 'w'), ensure_ascii=False, indent=1)
print('ok', len(tiles), 'tiles', len(S), 'sprites')
