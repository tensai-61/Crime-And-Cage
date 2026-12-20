# Crime and Cage (web)

Oyunun oyuncuya görünen adı **Crime and Cage** (brief: `Docs/crime-and-cage-brief.md`, plan: `Docs/crime-and-cage-plan.md`). Depo/paket/URL adları (`ultra-us`) dağıtım için değişmedi.

Ozel arkadas grubu icin 2D tarayici sosyal cikarim oyunu. Unreal surumu (repo kokunde) arsivdir.
Kurallar/akis/oda yerlesimi 2019 surumunu izler; tum cizimler (tavuk karakterler, harita, ikonlar) bize aittir, sistem fontlari kullanilir.

## Calistirma
```
cd web
npm ci
npm run build
npm start            # http://localhost:8080  (PORT ortam degiskeni ile degisir)
```
Tek Node sureci hem istemciyi hem WebSocket'i (`/ws`) ayni portta sunar. Saglik kontrolu: `GET /healthz`.

## Testler
- `npm test`: sunucu birim testleri + basliksiz ws botlariyla cok oyunculu testler.
- `npm run shots`: Playwright (sistem Chrome'u, `CHROME_PATH`) ile masaustu 1280x720 ve Pixel 7 yatay tarayici testi + ekran goruntuleri (`../../web-shots` veya `SHOTS_DIR`).

## Yapi
- `src/shared`: ortak sabitler, ayarlar, harita (Docs/skeld-layout.md blockout sayilari), carpisma, mesaj tipleri.
- `src/server`: yetkili sunucu (oda, lobi, roller, 30 Hz simulasyon, 15 Hz anlik goruntu, hiz siniri, yeniden baglanma).
- `src/client`: Canvas istemci (Vite), tahmin + uzlasma, diger oyuncular icin interpolasyon, dokunmatik joystick.
- Takilabilir yapi: haritalar `src/shared/maps/*.ts` (`registerMap`), roller `src/shared/roles/*.ts` (`registerRole`) +
  sunucu davranisi `src/server/roles/*.ts` (`registerHooks`), gorev istasyonlari haritanin `stations` listesinde.
- Gorseller: `public/art/` + `manifest.json` (bkz. `public/art/README.md`). Ayni isimli dosyayi degistir -> oyunda degisir;
  dosya yoksa `src/client/procart.ts` yedek cizimi kullanilir. Karakter rengi maske katmaniyla boyanir.
  Varsayilan cizimleri yeniden uret: `node scripts/export-art.mjs`.

## Ana menu ve BASLAT
- **Kod gir:** 6 haneli davet kodu (`?room=KOD` linki menude Kod gir'i dolu acar).
- **Lobi bul:** herkese acik lobiler (dil, oyuncu sayisi, horoz sayisi, harita, yer var filtreleri); satira tikla = katil. Lobiyi kuran "Herkese acik lobi" ayariyla acik/ozel yapar (varsayilan ozel).
- **Lobi olustur:** once ayarlar, sonra olustur.
- **Local:** ayni agda acik Local lobi varsa ona katilir, yoksa yeni Local lobi kurar.
  - *Tarayici/sunucu surumu:* "ayni ag" = sunucunun gordugu ayni genel IP (`x-forwarded-for` ilk girdi, yoksa soket adresi). Ayni evdeki cihazlar NAT arkasinda ayni genel IP'yi paylastigi icin eslesir. Ozel/loopback IP'ler (10.x, 192.168.x, 172.16-31.x, 127.x, ::1, fe80/fc/fd) tek bir "lan" grubuna duser; yani exe host'una LAN'dan baglanan herkes ayni gruptadir. Yaklasimdir: CGNAT/mobil veride ilgisiz kisiler eslesebilir, VPN kullanan eslesmeyebilir.
  - *Exe:* once UDP yayini (255.255.255.255:41234, "CC_DISCOVER") ile ayni agdaki diger exe hostlari ~0.7 sn aranir; Local lobisi acik bir host varsa pencere o hosta gecer (`http://IP:8080/?local=1`). Yoksa kendi gomulu sunucusunda Local lobi kurar; LAN'daki tarayicilar/exe'ler ona katilir. Windows guvenlik duvari ilk calistirmada izin isteyebilir.
- **Kostum:** ten, pet, isimlik, pantolon, sapka, gozluk (localStorage `cc.cos`; manifestte `cos.<slot>.<id>` sprite'i varsa o, yoksa kodla cizilir). Lobide de degistirilebilir, herkese yansir.
- **Ayarlar:** takma ad, dil, efekt/muzik sesi (localStorage `cc.prof`).
- Menu arka plani `ui.menu.bg` (Muammer'in tasariminin karaktersiz/arayuzsuz AI-temizlenmis hali), logo `ui.menu.logo` (tasarimdan kirpma); manifestten degistirilebilir.

## Roller (29 Kasim durumu)
Yazili ve testli (lobide host acar; ayarlar rs_<rol>_<ad>):
- Tavuk: Police, Saboteador, Ventilation Technician, Engineer, Phenomenon, Adaptable, Doctor, Angel.
- Horoz: Souler, Ghost, Ninja (gorunmezlik + coklu kill; ileri atilma YOK), Gravedigger, Bomber.
- Civciv: Psychopath ("horoz oldururse kaybeder" kosulu yok: rolun kill'i yok), Symbiote, Faker (sahte sabotaj YOK).
- Iletisim sabotaji tavuk/civciv rol yeteneklerini kapatir.
Kalan: Security Guard, Sherlock Holmes, Chameleon, Custodian; Ninja atilma; Faker sahte sabotaj.

## Crime and Cage: taraflar ve roller
- Taraflar (`src/shared/roles/types.ts` `SIDES`): **Tavuk** (`hen`, #1A00B0), **Horoz** (`rooster`, #8B0000),
  **Civciv** (`chick`, notr, altin). Ic ayar anahtarlari (`impostors`, `crewVision`, `impostorVision`) degismedi.
- Oyuncu 5-20. Horoz sayisi: 1 (5+), 2 (7+), 3 (12+), 4 (17+); yetersiz oyuncuda secenek kapali, sunucu da reddeder.
  Civciv limiti: 1h->1, 2h->1, 3h->2, 4h->2 (Muammer ornekleri; `max(1, ceil(h/2))`).
- Rol katalogu `src/shared/roles/catalog.ts`: Tavuk 10, Horoz 7, Civciv 3 rol (metadata + i18n). Sadece
  `implemented: true` roller lobide gorunur ve dagitilir (simdilik Souler). Her rol icin host ayari: adet (`rc_<id>`) +
  sans % (`rp_<id>`); adetler taraf limitine kirpilir. Dagitim `src/server/logic.ts` `assignKinds`.
- Kazanma: Tavuk = tum gorevler veya tum horozlar elendi; Horoz = yasayan horoz >= yasayan tavuk+civciv;
  Civciv = `chickWin` kancasi (ilk hedefine ulasan kazanir). Sebep metni i18n anahtari (`win.*`).
- Dil: `src/shared/i18n/{tr,en}.ts` (ayni anahtarlar, test kontrol eder); secim localStorage `cc.lang`.
- **Souler (Horoz, pasif)**: ilk atilista rastgele yasayan bir tavuk olur ve onun adini/rengini alir; ikinci atilis = olum.

## Kontroller
Masaustu: WASD/oklar veya fareyi basili tut; Tab/M harita, Esc ayarlar, Enter baslat (host).
Mobil: sol yarida joystick, sagda buyuk dugmeler; tam ekran + yatay.

## Durum
Faz 1 + Faz 2 (1-6, 8'in yarıçap kısmı): öldürme (bekleme + mesafe), ceset, bildir, acil düğmesi (hak + bekleme),
toplantı (tartışma/oylama süresi, geç, gizli oy), sohbet (lobi, toplantı, hayalet kuralları), atılma ekranı (atılanı onayla),
kazanma (Horoz >= diğerleri, görevler bitti, Horozlar elendi), son ekranı -> lobi, hayaletler, görevler + 4 mini oyun,
görev çubuğu ayarı, ventler (2019 ağı), sunucu tarafı görünürlük (yarıçap).
+ Varlik sistemi, harita/rol kayitlari.
+ Sabotaj (`src/shared/sabotage.ts`): Işıklar (Tavuk görüşü x0.25, sunucu filtresi de daralır; Elektrik paneli),
  İletişim (Tavuk görev listesi gizli; İletişim paneli), Reaktör (30 sn, iki panel) ve O2 (45 sn, iki tuş takımı) kritik:
  süre biterse Horoz kazanır; kapılar (7 oda, 10 sn kapalı, sunucu + istemci çarpışması). Tek seferde bir sabotaj,
  onarımdan sonra 30 sn bekleme; sabotaj sürerken acil düğmesi kilitli; toplantı kritik sabotajı sıfırlar ve kapıları açar;
  hayalet Horoz da sabote edebilir. Basitleştirme: reaktör/O2 için iki noktanın aynı anda tutulması gerekmez, ikisinin de
  süre içinde onarılması yeter.
+ Duvar arkası görüş (`src/shared/vision.ts`): sunucu, görüş çizgisi duvardan geçen oyuncu/cesetleri göndermez;
  istemci sisi ışın poligonuyla çizilir. Hayaletler süzülür, parlar, hale taşır. Toplantıda sohbet açılınca tablet sola
  küçülür (mobilde kartları örtmez).
Kalan: reaktör/O2 için eşzamanlı tutma, ışık onarımı mini oyunu, kapılar için oda bazlı bekleme, kamera/Yönetim haritası.
- `node scripts/map-png.mjs [cikti.png]`: gelistirici araci, tum haritanin tepeden PNG gorunumu (oyuna dahil degil).
