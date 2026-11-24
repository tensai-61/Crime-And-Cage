# Ultra Us (web) - Faz 1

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

## Kontroller
Masaustu: WASD/oklar veya fareyi basili tut; Tab/M harita, Esc ayarlar, Enter baslat (host).
Mobil: sol yarida joystick, sagda buyuk dugmeler; tam ekran + yatay.

## Durum
Faz 1 + Faz 2 (1-6, 8'in yarıçap kısmı): öldürme (bekleme + mesafe), ceset, bildir, acil düğmesi (hak + bekleme),
toplantı (tartışma/oylama süresi, geç, gizli oy), sohbet (lobi, toplantı, hayalet kuralları), atılma ekranı (atılanı onayla),
kazanma (Impostor >= mürettebat, görevler bitti, Impostorlar elendi), son ekranı -> lobi, hayaletler, görevler + 4 mini oyun,
görev çubuğu ayarı, ventler (2019 ağı), sunucu tarafı görünürlük (yarıçap).
Kalan: sabotaj (ışık, reaktör, O2, iletişim, kapılar) + kritik sabotaj zaferi, duvar arkası görüş (raycast).
- `node scripts/map-png.mjs [cikti.png]`: gelistirici araci, tum haritanin tepeden PNG gorunumu (oyuna dahil degil).
