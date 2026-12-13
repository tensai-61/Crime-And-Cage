# v0.0.6 (2): yeni dugme ikonlari (Muammer'in btn-role-* stiline uyumlu: beyaz daire, renkli halka + sembol).
# Uretir: btn-vent-hen.png (Hata 2: tavuk vent dugmesi mavi), btn-soul.png (N2: Souler 'Soul'), btn-role-cannibal.png,
# btn-role-poisoner.png (Poison Kill), btn-role-poisoner-2.png (Timed Kill), btn-role-witch.png.
# Calistir: python3 scripts/gen-icons-v006-2.py (web/ icinden)
from PIL import Image, ImageDraw, ImageFilter
import colorsys
A='public/art/'
S=512
def base(ring):
    im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.ellipse([8,8,S-8,S-8],fill=ring); d.ellipse([40,40,S-40,S-40],fill=(255,255,255,255))
    return im,d
def save(im,name): im.resize((256,256),Image.LANCZOS).save(A+name)
BLUE=(26,0,176,255); RED=(200,16,24,255); GOLD=(212,160,23,255); PURPLE=(122,60,200,255)
# Hata 2: kirmizi vent ikonunu maviye cevir (kirmizi pikseller -> tavuk mavisi, beyaz/alfa aynen)
v=Image.open(A+'icon-vent.png').convert('RGBA'); px=v.load()
for y in range(v.height):
    for x in range(v.width):
        r,g,b,a=px[x,y]
        h,l,s=colorsys.rgb_to_hls(r/255,g/255,b/255)
        if s>0.12 and (h<0.12 or h>0.88) and r>g+10:
            nr,ng,nb=colorsys.hls_to_rgb(0.69,l*0.8,s)
            px[x,y]=(int(nr*255),int(ng*255),int(nb*255),a)
v.save(A+'btn-vent-hen.png')
# N2: Soul (mor halka, ruh/hayalet silueti + parilti)
im,d=base(PURPLE)
d.ellipse([170,120,342,300],fill=PURPLE)
d.rectangle([170,210,342,360],fill=PURPLE)
for i,x in enumerate([170,213,256,299]):
    d.polygon([(x,355),(x+43,355),(x+21,400)],fill=PURPLE)
d.ellipse([205,185,235,220],fill=(255,255,255,255)); d.ellipse([277,185,307,220],fill=(255,255,255,255))
d.ellipse([232,250,280,290],fill=(255,255,255,255))
for (x,y,r) in [(120,150,14),(390,170,10),(400,330,12),(115,320,9)]:
    d.polygon([(x,y-r*2),(x+r*0.6,y-r*0.6),(x+r*2,y),(x+r*0.6,y+r*0.6),(x,y+r*2),(x-r*0.6,y+r*0.6),(x-r*2,y),(x-r*0.6,y-r*0.6)],fill=PURPLE)
save(im,'btn-soul.png')
# Cannibal (civciv altini): catal + bicak
im,d=base(GOLD)
d.rectangle([180,250,204,410],fill=GOLD)
for x in [158,180,202,224]: d.rectangle([x,120,x+14,250],fill=GOLD)
d.rounded_rectangle([158,230,238,270],radius=16,fill=GOLD)
d.polygon([(300,110),(350,130),(352,280),(300,280)],fill=GOLD)
d.rounded_rectangle([306,270,340,410],radius=12,fill=GOLD)
save(im,'btn-role-cannibal.png')
# Poisoner: zehir sisesi (Poison Kill) ve saatli sise (Timed Kill)
def bottle(d,col):
    d.rectangle([226,110,286,150],fill=col); d.rectangle([236,150,276,200],fill=col)
    d.ellipse([150,190,362,410],fill=col)
    d.ellipse([214,250,298,330],fill=(255,255,255,255))
    d.ellipse([228,272,250,294],fill=col); d.ellipse([262,272,284,294],fill=col)
    d.rectangle([232,330,280,350],fill=(255,255,255,255))
    for x in [236,252,268]: d.rectangle([x,330,x+6,350],fill=col)
im,d=base(RED); bottle(d,RED); save(im,'btn-role-poisoner.png')
im,d=base(RED); bottle(d,RED)
d.ellipse([300,90,430,220],fill=(255,255,255,255),outline=RED,width=16)
d.line([(365,155),(365,110)],fill=RED,width=14); d.line([(365,155),(400,170)],fill=RED,width=14)
save(im,'btn-role-poisoner-2.png')
# Witch: cadi sapkasi + yildiz
im,d=base(RED)
d.polygon([(256,90),(340,330),(172,330)],fill=RED)
d.ellipse([110,310,402,380],fill=RED)
d.rectangle([180,300,332,326],fill=(255,255,255,255))
x,y,r=340,150,22
d.polygon([(x,y-r*2),(x+r*0.6,y-r*0.6),(x+r*2,y),(x+r*0.6,y+r*0.6),(x,y+r*2),(x-r*0.6,y+r*0.6),(x-r*2,y),(x-r*0.6,y-r*0.6)],fill=RED)
save(im,'btn-role-witch.png')
print('ok')
