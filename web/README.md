# Error 404 (web)

Oyunun oyuncuya görünen adı **Error 404**. Depo/paket/URL adları (`ultra-us`) dağıtım için değişmedi.

Ozel arkadas grubu icin 2D tarayici sosyal cikarim oyunu. Unreal surumu (repo kokunde) arsivdir.
Kurallar/akis/oda yerlesimi 2019 surumunu izler; tum cizimler (robot karakter, gemi, ikonlar) bize aittir, sistem fontlari kullanilir.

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

## Ozel roller (host lobide 0/1 secer)
- **Doktor (Impostor)**: normal oldurme yok. "Kriz" panelinden yasayan bir Crewmate secer; kurban 10 sn sonra olur (ceset kalir).
  Kurban katili gormez, bu sure icinde bildirim almaz. Bekleme = max(ayar, 2 x oldurme beklemesi).
- **Profesör (Crewmate)**: kriz baslayinca SADECE o "⚠️ Biri kriz geçiriyor!" + alarm sesi + yon oku gorur. 10 sn icinde
  kurbana ulasip "Kurtar"a basarsa kurtarir. Bekleme >= 20 sn. %25 yavas yurur.
- **Souler (Impostor)**: atilana kadar normal Impostor. Ilk atilista rastgele yasayan bir Crewmate olur (cesedi kalmaz, olum
  ekrani gorur) ve Souler kalici olarak onun adini/rengini alir. Ikinci atilis = gercek olum.
- **Şerif (Crewmate)**: "Vur". Impostor'u vurursa Impostor olur, Crewmate'i vurursa Serif olur. Bekleme host ayari.
- Sayilar 2019 kurallarina uyar: ozel Impostor rolleri Impostor slotlarini doldurur (en fazla 2 Impostor, 2 Impostor icin >= 7 oyuncu).
  Slottan fazla ozel Impostor rolu acik ise rastgele olanlar verilir.
- Kenar durumlari: toplanti baslarken suren kriz tamamlanir (kurban olu sayilir, ceset yok). Souler atilirken yasayan Crewmate
  yoksa normal olur. "Atılanı onayla" aciksa Souler'in atilisi "Impostor'du" ve kalan sayisi gercek (Souler dahil) gosterir.
  Serifin vurdugu Souler tamamen olur. Kazanma kontrolleri her olumden sonra normal calisir. Rol turu sadece sahibine gider.

## Kontroller
Masaustu: WASD/oklar veya fareyi basili tut; Tab/M harita, Esc ayarlar, Enter baslat (host).
Mobil: sol yarida joystick, sagda buyuk dugmeler; tam ekran + yatay.

## Durum
Faz 1 + Faz 2 (1-6, 8'in yarıçap kısmı): öldürme (bekleme + mesafe), ceset, bildir, acil düğmesi (hak + bekleme),
toplantı (tartışma/oylama süresi, geç, gizli oy), sohbet (lobi, toplantı, hayalet kuralları), atılma ekranı (atılanı onayla),
kazanma (Impostor >= mürettebat, görevler bitti, Impostorlar elendi), son ekranı -> lobi, hayaletler, görevler + 4 mini oyun,
görev çubuğu ayarı, ventler (2019 ağı), sunucu tarafı görünürlük (yarıçap).
+ Varlik sistemi, harita/rol kayitlari, Doktor/Profesör/Souler/Şerif.
+ Sabotaj (`src/shared/sabotage.ts`): Işıklar (Crewmate görüşü x0.25, sunucu filtresi de daralır; Elektrik paneli),
  İletişim (Crewmate görev listesi gizli; İletişim paneli), Reaktör (30 sn, iki panel) ve O2 (45 sn, iki tuş takımı) kritik:
  süre biterse Impostor kazanır; kapılar (7 oda, 10 sn kapalı, sunucu + istemci çarpışması). Tek seferde bir sabotaj,
  onarımdan sonra 30 sn bekleme; sabotaj sürerken acil düğmesi kilitli; toplantı kritik sabotajı sıfırlar ve kapıları açar;
  hayalet Impostor da sabote edebilir. Basitleştirme: reaktör/O2 için iki noktanın aynı anda tutulması gerekmez, ikisinin de
  süre içinde onarılması yeter.
+ Duvar arkası görüş (`src/shared/vision.ts`): sunucu, görüş çizgisi duvardan geçen oyuncu/cesetleri göndermez;
  istemci sisi ışın poligonuyla çizilir. Hayaletler süzülür, parlar, hale taşır. Toplantıda sohbet açılınca tablet sola
  küçülür (mobilde kartları örtmez).
Kalan: reaktör/O2 için eşzamanlı tutma, ışık onarımı mini oyunu, kapılar için oda bazlı bekleme, kamera/Yönetim haritası.
- `node scripts/map-png.mjs [cikti.png]`: gelistirici araci, tum haritanin tepeden PNG gorunumu (oyuna dahil degil).
