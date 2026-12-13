# v0.0.7 (1): 4. Buyuk Guncelleme rol ikonlari (btn-role-* stili: beyaz daire, renkli halka + sembol).
# Uretir: btn-role-photographer.png (fotograf makinesi), btn-role-assassin.png (nisangah), btn-role-scout.png (ayak izi),
# btn-role-captain.png (kaptan yildizi) + manifest 'icon.role.<id>'. Calistir: python3 scripts/gen-icons-v007.py (web/ icinden)
import json
from PIL import Image, ImageDraw
A='public/art/'
S=512
W=(255,255,255,255)
def base(ring):
    im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.ellipse([8,8,S-8,S-8],fill=ring); d.ellipse([40,40,S-40,S-40],fill=W)
    return im,d
def save(im,name): im.resize((256,256),Image.LANCZOS).save(A+name)
BLUE=(26,0,176,255); GOLD=(212,160,23,255)
# Photographer (tavuk mavisi): govde + objektif + flas
im,d=base(BLUE)
d.rounded_rectangle([120,180,392,360],radius=28,fill=BLUE)
d.rounded_rectangle([200,140,300,190],radius=12,fill=BLUE)
d.ellipse([196,206,316,326],fill=W); d.ellipse([218,228,294,304],fill=BLUE)
d.rectangle([330,200,365,222],fill=W)
save(im,'btn-role-photographer.png')
# Assassin (civciv altini): nisangah
im,d=base(GOLD)
d.ellipse([130,130,382,382],outline=GOLD,width=26)
d.ellipse([206,206,306,306],outline=GOLD,width=20)
for (x0,y0,x1,y1) in [(243,96,269,190),(243,322,269,416),(96,243,190,269),(322,243,416,269)]: d.rectangle([x0,y0,x1,y1],fill=GOLD)
d.ellipse([244,244,268,268],fill=GOLD)
save(im,'btn-role-assassin.png')
# Scout (mavi): iki ayak izi
im,d=base(BLUE)
for (ox,oy) in [(150,250),(270,140)]:
    d.ellipse([ox,oy,ox+80,oy+120],fill=BLUE)
    for k,(tx,ty) in enumerate([(-6,-34),(22,-46),(52,-40),(76,-22)]): d.ellipse([ox+tx,oy+ty,ox+tx+24,oy+ty+26],fill=BLUE)
d.ellipse([150+10,370,150+70,410],fill=BLUE); d.ellipse([270+10,260,270+70,300],fill=BLUE)
save(im,'btn-role-scout.png')
# Captain (mavi): kaptan yildizi + serit
im,d=base(BLUE)
import math
pts=[]
for i in range(10):
    r=150 if i%2==0 else 62; a=-math.pi/2+i*math.pi/5
    pts.append((256+r*math.cos(a),236+r*math.sin(a)))
d.polygon(pts,fill=BLUE)
d.rounded_rectangle([150,380,362,412],radius=10,fill=BLUE)
save(im,'btn-role-captain.png')
man=json.load(open(A+'manifest.json'))
for n in ('photographer','assassin','scout','captain'):
    man['sprites']['icon.role.'+n]={'file':'btn-role-%s.png'%n,'w':256,'h':256,'ax':128,'ay':128}
json.dump(man,open(A+'manifest.json','w'),ensure_ascii=False,indent=1)
print('ok')
