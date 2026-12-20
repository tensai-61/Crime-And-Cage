# Ciftlik haritasi carpisma izgarasi ureticisi (gelistirici araci).
# Girdi: crime-and-cage-assets/map/farm-map-class-preview.png (siyah=duvar/bosluk, mavi=su, digerleri yurunur).
# Cikti: src/shared/maps/farm-gen.ts (RLE izgara). Kullanim: python3 scripts/farm-grid.py [class.png]
import sys, json
from collections import deque
import numpy as np
from PIL import Image
SRC = next((x for x in sys.argv[1:] if not x.startswith('--')), None) or '/workspace/crime-and-cage-assets/map/farm-map-class-preview.png'
CELL = 8  # kaynak piksel
a = np.array(Image.open(SRC).convert('RGB')).astype(int)
H, W = a.shape[:2]
black = (np.abs(a - [20, 16, 14]).sum(2) < 60)
blue = (np.abs(a - [32, 160, 232]).sum(2) < 60)
rows, cols = H // CELL, W // CELL
g = np.ones((rows, cols), np.uint8)
for r in range(rows):
    for c in range(cols):
        b = black[r*CELL:(r+1)*CELL, c*CELL:(c+1)*CELL].mean(); w = blue[r*CELL:(r+1)*CELL, c*CELL:(c+1)*CELL].mean()
        g[r, c] = 0 if b >= 0.3 else (2 if w >= 0.5 else 1)
# Kuzey tarlalar Kopru'nun kuzey duvariyla kapali: vent 15 ve 14'e ulasmak icin duvarda gecit ac (kaynak px).
CARVE = [(360, 200, 440, 290), (960, 200, 1040, 290)]
for x0, y0, x1, y1 in CARVE: g[y0//CELL:y1//CELL+1, x0//CELL:x1//CELL+1] = 1
g[0, :] = g[-1, :] = 0; g[:, 0] = g[:, -1] = 0
# baglanti: yesil merkezden BFS, ulasilamayan yurunur adalari raporla
def comps():
    seen = np.zeros_like(g, bool); out = []
    for r in range(rows):
        for c in range(cols):
            if g[r, c] == 1 and not seen[r, c]:
                q = deque([(r, c)]); seen[r, c] = True; cells = []
                while q:
                    y, x = q.popleft(); cells.append((y, x))
                    for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
                        ny, nx = y+dy, x+dx
                        if 0 <= ny < rows and 0 <= nx < cols and g[ny, nx] == 1 and not seen[ny, nx]: seen[ny, nx] = True; q.append((ny, nx))
                out.append(cells)
    return sorted(out, key=len, reverse=True)
cs = comps()
print('bilesenler:', [(len(c), (c[0][1]*CELL, c[0][0]*CELL)) for c in cs[:12]])
if '--report' in sys.argv: sys.exit()
for c in cs[1:]:  # ana bilesen disindaki kucuk adalar duvar olur
    for y, x in c: g[y, x] = 0
s = ''.join('#.~'[v] for v in g.flatten())
rle = []; i = 0
while i < len(s):
    j = i
    while j < len(s) and s[j] == s[i]: j += 1
    rle.append(f'{j-i}{s[i]}'); i = j
open('src/shared/maps/farm-gen.ts', 'w').write(
  '// URETILDI: scripts/farm-grid.py. Elle duzenleme. # duvar, . yurunur, ~ su (gorus gecer, yurunmez).\n'
  f'export const FARM_GRID = {{ cell: {CELL}, cols: {cols}, rows: {rows}, rle: {json.dumps("".join(rle))} }};\n')
print('rle', len(''.join(rle)))
