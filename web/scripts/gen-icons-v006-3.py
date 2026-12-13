# v0.0.6 (3): 2. ve 3. Guncelleme rol ikonlari (btn-role-* stili: beyaz daire, renkli halka + sembol).
# Uretir: btn-role-judge.png (tokmak), btn-role-impatient.png (ileri sar), btn-role-joker.png (soytari sapkasi),
# btn-role-arsonist.png (Place: kibrit), btn-role-arsonist-2.png (Fire: alev).
# Calistir: python3 scripts/gen-icons-v006-3.py (web/ icinden)
from PIL import Image, ImageDraw
A='public/art/'
S=512
W=(255,255,255,255)
def base(ring):
    im=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(im)
    d.ellipse([8,8,S-8,S-8],fill=ring); d.ellipse([40,40,S-40,S-40],fill=W)
    return im,d
def save(im,name): im.resize((256,256),Image.LANCZOS).save(A+name)
BLUE=(26,0,176,255); RED=(200,16,24,255); GOLD=(212,160,23,255); ORANGE=(230,110,10,255)
# Judge (tavuk mavisi): hakim tokmagi + taban
im,d=base(BLUE)
d.polygon([(170,150),(250,90),(320,180),(240,240)],fill=BLUE)
d.line([(245,165),(360,330)],fill=BLUE,width=30)
d.rounded_rectangle([140,350,330,395],radius=14,fill=BLUE)
d.rounded_rectangle([175,320,295,352],radius=10,fill=BLUE)
save(im,'btn-role-judge.png')
# Impatient (horoz kirmizisi): ileri sar (iki ucgen) + kum saati cizgisi
im,d=base(RED)
d.polygon([(130,150),(260,256),(130,362)],fill=RED)
d.polygon([(250,150),(380,256),(250,362)],fill=RED)
d.rectangle([385,150,410,362],fill=RED)
save(im,'btn-role-impatient.png')
# Joker (civciv altini): uc uclu soytari sapkasi + cingiraklar
im,d=base(GOLD)
d.polygon([(150,330),(110,140),(220,270)],fill=GOLD)
d.polygon([(200,320),(256,110),(312,320)],fill=GOLD)
d.polygon([(362,330),(402,140),(292,270)],fill=GOLD)
d.rounded_rectangle([140,310,372,370],radius=20,fill=GOLD)
for (x,y) in [(110,135),(256,100),(402,135)]: d.ellipse([x-22,y-22,x+22,y+22],fill=GOLD)
save(im,'btn-role-joker.png')
# Arsonist Place (kirmizi): kibrit copu + bas
im,d=base(RED)
d.line([(170,370),(320,170)],fill=RED,width=28)
d.ellipse([290,120,370,210],fill=RED)
save(im,'btn-role-arsonist.png')
# Arsonist Fire (turuncu): alev
im,d=base(ORANGE)
d.polygon([(256,90),(330,200),(360,290),(330,370),(256,410),(182,370),(152,290),(190,210),(220,250)],fill=ORANGE)
d.polygon([(256,250),(295,320),(280,370),(256,385),(232,370),(217,320)],fill=W)
save(im,'btn-role-arsonist-2.png')
print('ok')
