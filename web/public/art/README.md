# Crime and Cage görselleri (art)

Oyundaki tüm görseller (karakter, düğme ikonları, harita eşyaları, zemin dokusu) bu klasörden yüklenir.
Liste `manifest.json` içindedir. Buradaki varsayılan çizimler bize aittir (Orbi robotu); başka oyundan görsel koyma.

## Bir görseli değiştirmek
1. Aynı dosya adıyla yeni PNG'yi bu klasöre koy (ör. `orbi-front.png`). Çözünürlük serbest; oran `w:h` ile aynı olsun.
2. `npm run build` (veya çalışan sunucuda `dist/client/art/` içindeki dosyayı değiştir), sayfayı yenile.
3. Dosya silinir ya da bozuk olursa oyun yerleşik yedek çizimi kullanır, çökmez.

## manifest.json alanları
- `file`: dosya adı. `w`, `h`: oyunda çizilen boyut (dünya birimi ya da düğmede ölçek). `ax`, `ay`: tutma noktası (karakterde ayak hizası).
- `tint: "mask"`: **renk maskesi**. Dosya gri tonlu olmalı; oyun onu oyuncunun rengiyle çarpar. Beyaz = tam renk, gri = gölge, siyah = siyah kalır.

## Karakter katmanları (alttan üste)
- `orbi-back-idle/walk1/walk2.png`: gölge + tekerlekler (yürüme kareleri)
- `orbi-mask.png`: gövde (renk maskesi; 12 oyuncu rengi buradan gelir)
- `orbi-front.png`: yüz ekranı + anten (renklenmez)
Yeni bir karakter çiziyorsan bu üç katmanı aynı tuval boyutunda ve aynı ayak noktasıyla hazırla.

## Diğerleri
- `icon-*.png`: düğme ikonları (renk maskesi; Virüs düğmelerinde kırmızıya boyanır).
- `prop-*.png`: masa, acil düğmesi, vent, konsol, kasa, motor halkası (`prop-ring` renk maskesi), lobi bilgisayarı.
- `tile-floor.png`: zemin deseni (tekrarlanır, saydam olmalı; oda rengi altından görünür).

Varsayılanları yeniden üretmek için: `node scripts/export-art.mjs` (bu klasördeki dosyaların ÜSTÜNE yazar).
