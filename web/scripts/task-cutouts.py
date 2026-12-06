#!/usr/bin/env python3
"""v0.0.5 (3): gorev panelindeki hareketli ogeler (drag, drag-rotate, rotate, slider) icin arka plansiz kesitler.
Kaynak: crime-and-cage-assets/tasks/NN-*.png (1920x1080). Her oge dikdortgeninden kenarlardan flood-fill (kenar renk
kumelerine toleransla yakin, kenara bagli pikseller) -> seffaf; alfa temizligi + hafif kenar yumusatma.
Cikti: public/art/tasks/cut/<gorev>__<oge>.webp + src/shared/data/task-cutouts.json. Orijinaller: assets/tasks/_backup-cutouts/."""
import json, os, shutil, sys
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage
A = sys.argv[1] if len(sys.argv) > 1 else '/workspace/crime-and-cage-assets/tasks'
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(W, 'public/art/tasks/cut'); os.makedirs(OUT, exist_ok=True)
BK = os.path.join(A, '_backup-cutouts'); os.makedirs(BK, exist_ok=True)
TYPES = {'drag', 'drag-rotate', 'slider'}  # rotate (civata) zaten daireye kirpiliyor
d = json.load(open(os.path.join(A, 'tasks.json')))
res, report = {}, []
def cut(rgb, a0, tol=34, tall=False):
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]]).astype(float)
    q = (border // 24).astype(int); keys, cnt = np.unique(q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2], return_counts=True)
    centers = []
    for k in keys[np.argsort(-cnt)][:4]:
        m = (q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2]) == k
        if m.sum() >= len(border) * 0.04: centers.append(border[m].mean(0))
    f = rgb.astype(float); bg = np.zeros((h, w), bool)
    for c in centers: bg |= np.sqrt(((f - c) ** 2).sum(-1)) < tol
    bg |= a0 < 20
    lab, _ = ndimage.label(bg)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    rm = np.isin(lab, list(edge))
    keep = ~rm
    keep = ndimage.binary_opening(keep, iterations=1)  # tek pikselli artiklar
    lab2, n = ndimage.label(keep)  # en buyuk parca(lar) disindaki kirintilar
    if n > 1:
        sz = ndimage.sum(keep, lab2, range(1, n + 1)); big = sz.max()
        keep = np.isin(lab2, [i + 1 for i, s in enumerate(sz) if s >= big * 0.06])
    keep = ndimage.binary_fill_holes(keep) if centers else keep
    # GrabCut ile iyilestirme: kenar 3 px kesin arka plan, renk-flood'un kenara bagli bolgesi olasi arka plan, gerisi olasi on plan
    gm = np.where(keep, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8); gm[:3] = gm[-3:] = cv2.GC_BGD; gm[:, :3] = gm[:, -3:] = cv2.GC_BGD
    cy0, cx0 = h // 2, w // 2; gm[cy0 - h // 8:cy0 + h // 8, cx0 - w // 8:cx0 + w // 8] = cv2.GC_FGD
    if tall: gm[int(h * 0.12):int(h * 0.75), cx0 - w // 14:cx0 + w // 14] = cv2.GC_FGD  # korkuluk: sapka + govde
    try:
        bgd, fgd = np.zeros((1, 65)), np.zeros((1, 65)); cv2.grabCut(np.ascontiguousarray(rgb[..., ::-1]).astype(np.uint8), gm, None, bgd, fgd, 6, cv2.GC_INIT_WITH_MASK)
        keep = (gm == cv2.GC_FGD) | (gm == cv2.GC_PR_FGD)
        lab3, n3 = ndimage.label(keep)
        if n3 > 1: sz = ndimage.sum(keep, lab3, range(1, n3 + 1)); keep = lab3 == (int(np.argmax(sz)) + 1)
        keep = ndimage.binary_fill_holes(keep); rm = ~keep
    except cv2.error: pass
    alpha = ndimage.gaussian_filter(keep.astype(float), 0.8)  # hafif kenar yumusatma
    alpha = np.minimum(alpha * 1.25, 1.0) * (a0 / 255.0)
    return (alpha * 255).astype(np.uint8), float(rm[[0, -1], :].mean() + rm[:, [0, -1]].mean()) / 2, float(keep.mean())
for t in d['tasks']:
    src = os.path.join(A, t['file']); bk = os.path.join(BK, t['file'])
    if not os.path.exists(bk): shutil.copy2(src, bk)
    im = np.array(Image.open(bk).convert('RGBA'))
    for e in t['elements']:
        if e['type'] not in TYPES: continue
        x, y, w, h = e['x'], e['y'], e['w'], e['h']
        reg = im[y:y + h, x:x + w]; a, edge_rm, kept = cut(reg[..., :3], reg[..., 3].astype(float), tall=e['type'] == 'drag-rotate')
        out = reg.copy(); out[..., 3] = a
        name = f"{t['id']}__{e['id']}"; Image.fromarray(out).save(os.path.join(OUT, name + '.webp'), 'WEBP', quality=90, method=6)
        res[f"{t['id']}:{x},{y},{w},{h}"] = name
        ok = edge_rm > 0.85 and 0.08 < kept < 0.92
        report.append({'el': name, 'edgeRemoved': round(edge_rm, 2), 'kept': round(kept, 2), 'ok': ok})
# coin-1c dikdortgeni komsu paraya tasiyor: ayni 1 TL cizimi olan coin-1a kesiti kullanilir
for k, v in list(res.items()):
    if v == 'cash-register__coin-1c': res[k] = 'cash-register__coin-1a'
if os.path.exists(os.path.join(OUT, 'cash-register__coin-1c.webp')): os.remove(os.path.join(OUT, 'cash-register__coin-1c.webp'))
json.dump(res, open(os.path.join(W, 'src/shared/data/task-cutouts.json'), 'w'), indent=1)
json.dump(report, open('/workspace/cc-v005-work/cutouts/report.json', 'w'), indent=1)
for r in report: print(('OK  ' if r['ok'] else 'BAD ') + r['el'], r['edgeRemoved'], r['kept'])
