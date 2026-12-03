#!/usr/bin/env python3
"""v0.0.2 sanat ithalati: Muammer'in HD karakter katmanlari, kostumler, 14 gorev ekrani, menu katmanlari,
Baloo 2 fontu ve intro videolari -> web/public/art (ve public/intro). Kaynak: /workspace/crime-and-cage-assets.
Boyut icin: govde maskeleri gri+alfa (LA) PNG, detay/kostum katmanlari 256 renk PNG, gorev ekranlari WebP q90.
Tekrar calistirilabilir; intro videolari ayri uretilir (scripts/build-intro.sh)."""
import json, os, shutil, sys
from PIL import Image
A = os.environ.get('CC_ASSETS', '/workspace/crime-and-cage-assets')
OUT = os.path.join(os.path.dirname(__file__), '..', 'public')
C = os.path.join(A, 'characters')
def mk(p): os.makedirs(os.path.dirname(p), exist_ok=True); return p
def la(src, dst):
    im = Image.open(src).convert('RGBA'); r, g, b, a = im.split()
    Image.merge('LA', (im.convert('L'), a)).save(mk(dst), optimize=True)
def q(src, dst, colors=256):
    im = Image.open(src).convert('RGBA')
    im.quantize(colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE).save(mk(dst), optimize=True)
def cp(src, dst): shutil.copyfile(src, mk(dst))

j = json.load(open(os.path.join(C, 'characters.json')))
FR = ['idle', 'walk0', 'walk1', 'walk2', 'walk3']
out = {'frameSize': j['frameSize'], 'feet': j['feet'], 'pivot': j['pivot'], 'frames': FR, 'kinds': {}, 'overlays': {}, 'plates': {},
       'corpse': {'anchor': j['corpse']['anchor']}, 'patterns': ['rainbow', 'cow', 'chrome']}
for kind, kd in j['kinds'].items():
    o = out['kinds'][kind] = {'frames': {}}
    for f in FR:
        fd = kd['frames'][f]; o['frames'][f] = {'t': fd['body_transform']}
        for nc in ['', '_nocomb']:
            la(os.path.join(C, fd['body_mask' + nc]), f'{OUT}/art/chars/{kind}/{f}_body{nc}.png')
            q(os.path.join(C, fd['details' + nc]), f'{OUT}/art/chars/{kind}/{f}_det{nc}.png')
    if 'brows_overlay' in kd:
        q(os.path.join(C, kd['brows_overlay']), f'{OUT}/art/chars/{kind}/brows.png'); o['brows'] = True
    for pat in out['patterns']:
        for nc in ['', '_nocomb']:
            q(os.path.join(C, 'sheets', f'{kind}_{pat}_sheet{nc}.png'), f'{OUT}/art/chars/pat/{kind}_{pat}{nc}.png')
for kind, ov in j['overlays'].items():
    out['overlays'][kind] = {}
    for key, d in ov.items():
        name = os.path.basename(d['file']); q(os.path.join(C, d['file']), f'{OUT}/art/chars/ov/{name}')
        out['overlays'][kind][key] = {k: d[k] for k in ('x', 'y', 'w', 'h', 'layer', 'hidesComb', 'frames') if k in d} | {'file': 'ov/' + name}
for pid, d in j['plates'].items():
    q(os.path.join(C, d['file']), f'{OUT}/art/chars/ov/plate_{pid}.png'); out['plates'][pid] = {'w': d['w'], 'h': d['h'], 'file': f'ov/plate_{pid}.png'}
la(os.path.join(C, j['ghost']['body_mask']), f'{OUT}/art/chars/ghost/body.png')
q(os.path.join(C, j['ghost']['details']), f'{OUT}/art/chars/ghost/det.png')
la(os.path.join(C, j['corpse']['body_mask']), f'{OUT}/art/chars/corpse/body.png')
q(os.path.join(C, j['corpse']['details']), f'{OUT}/art/chars/corpse/det.png')
json.dump(out, open(mk(f'{OUT}/art/chars/characters.json'), 'w'), separators=(',', ':'))

# 14 gorev ekrani (yazisiz final; _old-v1 ve _old-v2-text kullanilmaz)
T = os.path.join(A, 'tasks'); tj = json.load(open(os.path.join(T, 'tasks.json')))
for t in tj['tasks']:
    Image.open(os.path.join(T, t['file'])).convert('RGB').save(mk(f"{OUT}/art/tasks/{t['file'][:-4]}.webp"), quality=90, method=6)

# menu katmanlari
M = os.path.join(A, 'ui', 'menu-layers')
cp(f'{M}/menu-bg-clean-2560x1440.jpg', f'{OUT}/art/ui/menu-bg-2560.jpg'); cp(f'{M}/menu-bg-clean-1920x1080.jpg', f'{OUT}/art/ui/menu-bg-1920.jpg')
cp(f'{M}/voting-bg-clean-1920x1080.jpg', f'{OUT}/art/ui/voting-bg-1920.jpg')
q(f'{M}/logo-crime-and-cage@2x.png', f'{OUT}/art/ui/logo@2x.png')
for b in ['code-box', 'nick-sign', 'plank-wide-a-3.7x1', 'plank-wide-b-3.7x1', 'plank-wide-a', 'start-green', 'toggle-en-tr', 'en-tr-plank-with-toggle', 'icon-gear', 'icon-palette']:
    q(f'{M}/buttons-blank/{b}.png', f'{OUT}/art/ui/btn-{b}.png')
cp('/usr/share/fonts/truetype/sand-box/google/Baloo 2/Baloo2-VariableFont_wght.ttf', f'{OUT}/fonts/Baloo2.ttf')
print('ok')
