# Muammer'in UI cizimlerini public/art'a aktarir (daire kirpma + seffaf kenar) ve manifest'e yazar.
# Kullanim: python3 scripts/import-ui-art.py  (kaynak: /workspace/crime-and-cage-assets)
import json, glob, os
import numpy as np
from PIL import Image, ImageDraw
A = '/workspace/crime-and-cage-assets'; OUT = 'public/art'; M = json.load(open(f'{OUT}/manifest.json'))
ROLE_ID = {'ventilation-technician': 'ventTech', 'security-guard': 'securityGuard', 'sherlock-holmes': 'sherlock'}
def circle_png(im, box, out, size=256):
    c = im.crop(box).convert('RGB').resize((size, size), Image.LANCZOS).convert('RGBA')
    mask = Image.new('L', (size * 4, size * 4), 0); ImageDraw.Draw(mask).ellipse((4, 4, size * 4 - 4, size * 4 - 4), fill=255)
    c.putalpha(mask.resize((size, size), Image.LANCZOS)); c.save(f'{OUT}/{out}')
def ring_box(im, y0, y1, x0=0, x1=None):
    a = np.array(im.convert('L')).astype(int); x1 = x1 or a.shape[1]
    ys, xs = np.where(a[y0:y1, x0:x1] < 200); cx = (xs.min() + xs.max()) / 2 + x0; cy = (ys.min() + ys.max()) / 2 + y0
    r = max(xs.max() - xs.min(), ys.max() - ys.min()) / 2 + 4
    return (int(cx - r), int(cy - r), int(cx + r), int(cy + r))
def segs(idx, gap):
    out = []; st = pr = idx[0]
    for v in idx[1:]:
        if v > pr + gap: out.append((st, pr)); st = v
        pr = v
    out.append((st, pr)); return out
def circles(im):
    """Kart uzerindeki daireler (soldan saga): yazi satirlarini atlayip en uzun satir bandini kullanir."""
    a = np.array(im.convert('L')) < 200
    y0, y1 = max(segs(np.where(a.any(1))[0], 8), key=lambda r: r[1] - r[0])
    return [(int(x0) - 4, int(y0) - 4, int(x1) + 4, int(y1) + 4) for x0, x1 in segs(np.where(a[y0:y1].any(0))[0], 15)]
def add(name, file, w=256, h=256, ax=None, ay=None):
    M['sprites'][name] = {'file': file, 'w': w, 'h': h, 'ax': w // 2 if ax is None else ax, 'ay': h // 2 if ay is None else ay}
# eylem tablosu: 5 daire, kolonlara bolunmus
sheet = Image.open(f'{A}/buttons/actions/use-report-kill-vent-sabotage.jpg')
for i, n in enumerate(['use', 'report', 'kill', 'vent', 'sabotage']):
    W = sheet.width / 5; circle_png(sheet, ring_box(sheet, 190, 425, int(i * W), int((i + 1) * W)), f'icon-{n}.png'); add(f'icon.{n}', f'icon-{n}.png')
for f in sorted(glob.glob(f'{A}/buttons/roles/*.jpg')):
    k = os.path.basename(f)[:-4]; rid = ROLE_ID.get(k, k); im = Image.open(f)
    for i, b in enumerate(circles(im)):  # ilk daire ana yetenek; digerleri .2, .3
        suf = '' if i == 0 else f'.{i + 1}'; fn = f'btn-role-{rid}{suf.replace(".", "-")}.png'
        circle_png(im, b, fn); add(f'icon.role.{rid}{suf}', fn)
for f in sorted(glob.glob(f'{A}/buttons/toggles/*.jpg')):
    k = os.path.basename(f)[:-4]; im = Image.open(f)
    circle_png(im, circles(im)[0], f'btn-toggle-{k}.png'); add(f'icon.toggle.{k}', f'btn-toggle-{k}.png')
for f in sorted(glob.glob(f'{A}/role-icons/*.png')):
    k = os.path.basename(f)[:-4]; rid = ROLE_ID.get(k, k)
    Image.open(f).convert('RGBA').resize((256, 256), Image.LANCZOS).save(f'{OUT}/roleicon-{rid}.png'); add(f'roleicon.{rid}', f'roleicon-{rid}.png')
for f in sorted(glob.glob(f'{A}/map/panels/*-landscape-16x9.png')):
    k = os.path.basename(f).split('-')[0]
    Image.open(f).convert('RGB').save(f'{OUT}/panel-{k}.jpg', quality=85); add(f'panel.{k}', f'panel-{k}.jpg', 1920, 1080, 0, 0)
M['ui_note'] = "Butonlar/rol ikonlari/paneller: Muammer cizimleri (scripts/import-ui-art.py). Rol ikonlari Zeyd onayi bekliyor; ayni isimle degistirilebilir."
json.dump(M, open(f'{OUT}/manifest.json', 'w'), indent=1, ensure_ascii=False)
print('ok', len(M['sprites']))
