# Crime and Cage görselleri (art)

Oyundaki tüm görseller (karakter, düğme ikonları, harita eşyaları, zemin dokusu) bu klasörden yüklenir.
Liste `manifest.json` içindedir. Buradaki varsayılan çizimler bize aittir; başka oyundan görsel koyma.

## Bir görseli değiştirmek
1. Aynı dosya adıyla yeni PNG'yi bu klasöre koy (ör. `icon-kill.png`). Çözünürlük serbest; oran `w:h` ile aynı olsun.
2. `npm run build` (veya çalışan sunucuda `dist/client/art/` içindeki dosyayı değiştir), sayfayı yenile.
3. Dosya silinir ya da bozuk olursa oyun yerleşik yedek çizimi kullanır, çökmez.

## manifest.json alanları
- `file`: dosya adı. `w`, `h`: oyunda çizilen boyut (dünya birimi ya da düğmede ölçek). `ax`, `ay`: tutma noktası (karakterde ayak hizası).
- `tint: "mask"`: **renk maskesi**. Dosya gri tonlu olmalı; oyun onu oyuncunun rengiyle çarpar. Beyaz = tam renk, gri = gölge, siyah = siyah kalır.

## Karakter
Oyuncu karakteri (yuvarlak, tombul, tüylü tavuk / horoz / civciv; Zeyd'in `main-menu-lobby.jpg` tasarımı) dosya değil,
`src/client/chicken.ts` içinde kodla çizilir: her ölçekte keskin, 25 oyuncu rengine boyanır, kostümler gövdenin üstüne giyilir.
Cesetler `corpse-hen-*.png` / `corpse-rooster-*.png` (renk maskesi + kemik/tüy katmanı), uçuşan tüy `feather-mask.png`.

## Diğerleri
- `icon-*.png`: düğme ikonları (renk maskesi; Virüs düğmelerinde kırmızıya boyanır).
- `prop-*.png`: masa, acil düğmesi, vent, konsol, kasa, motor halkası (`prop-ring` renk maskesi).
- `tile-floor.png`: zemin deseni (tekrarlanır, saydam olmalı; oda rengi altından görünür).

Varsayılanları yeniden üretmek için: `node scripts/export-art.mjs` (bu klasördeki dosyaların ÜSTÜNE yazar).
