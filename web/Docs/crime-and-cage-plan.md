# Crime and Cage — Uygulama Planı

Dal: `crime-and-cage` (d47f81c'den). `main` yedek olarak dokunulmadan kalır. Kaynak brief: `crime-and-cage-brief.md`.
Korunan altyapı: asset klasörü + manifest + maske tonlama, harita/rol/sunucu-davranış kayıtları, sabotajlar (ışık, iletişim,
reaktör, O2, kapılar), duvar arkası görüş, bot test altyapısı, mobil arayüz, Playwright tarayıcı kontrolleri.
İptal edilenler (bu dalda kaldırılır/değiştirilir): Error 404 adı ve neon logosu, Virüs/Anti-Virüs/Bug takımları,
Doktor/Profesör/Souler/Şerif rolleri (Souler horoz rolü olarak yeniden yazılır; Doctor yeni tanımla tavuk rolü olur).

## Fazlar
**A — Temel**
1. Brief + bu plan. 2. Ad "Crime and Cage" (başlık, menü, düz logo; repo/URL kimlikleri aynı).
3. i18n: `src/shared/i18n/en.ts`, `tr.ts`; menüde dil seçimi (localStorage); bütün arayüz metni dil dosyasından (sunucu hata
   mesajları kod + parametre olarak gönderilir, istemci çevirir).
4. Taraflar: `hen` (Tavuk/Hen, iyi), `rooster` (Horoz/Rooster, kötü), `chick` (Civciv/Chick, tarafsız, tek başına kazanır).
   Kazanma: Horoz = sayı eşitliği veya kritik sabotaj; Tavuk = görevler bitti veya tüm horozlar elendi; Civciv = role özel
   kanca (`ChickWinHook`, A'da boş).
5. Oyuncu 5–20 (başlatmak için en az 5). Horoz sayısı ayarı (bkz. aşağıdaki tablo).
A2: tek karakter (tombul tavuk-civciv, orijinal çizim, renk maskesi + aksesuar yuvası), 25 renk (ad altında renk adı;
Rainbow sabit çizgiler, Benekli inek deseni, Ayna krom), ölü kuralları (2x hız, duvardan geçer, yaşayanlara görünmez, horozları
göremez, sınırsız ölü sohbeti), cesetler (horoz kemiksiz, tavuk/civciv kemikli).

**B — Tavuk rolleri** (10 rol) · **C — Horoz rolleri** (7 rol) · **D — Civciv rolleri + kazanma koşulları** (3 rol) ·
**E — Cila, denge (Ninja nerf), testler, Halis testi, tek oynanabilir link** (Zeyd'e yalnızca E sonunda).

## Horoz sayısı (öneri, belgelenmiş kural)
Host 1–5 seçer; etkin sayı = min(seçim, floor((oyuncu − 1) / 3)), en az 1. Örnek: 5–6 oyuncu → 1, 7–9 → 2, 10–12 → 3,
13–15 → 4, 16–20 → 5. Civcivler horoz sayısına dahil değildir; özel horoz rolleri horoz slotlarını doldurur.
Civciv sayısı: host 0–3; etkin = min(seçim, oyuncu − 2·horoz − 1) (tavuklar her zaman çoğunluk).

## Rol → mekanik matrisi
| Rol | Taraf | Mekanik (sunucu yetkili) | Host ayarları | Faz |
|---|---|---|---|---|
| Ventilation Technician | Tavuk | vent kullanımı (cd ≥5 sn); "Vent Temizle": o ventteki herkesi çıkarır, boşsa boşa gider (cd ≥10 sn); çıkarılan Engineer/horoz aynı görünür | vent cd, temizle cd | B |
| Engineer | Tavuk | vent kullanımı (cd ≥5 sn), ventte kalma süresi sınırı | ventte kalma: 5/10/15/30/60/sınırsız | B |
| Doctor | Tavuk | canlı/ölü paneli, pil ile çalışır; her görev pil +%25 başlangıç | pil: 10/30/60 sn | B |
| Security Guard | Tavuk | kamera yerleştir (cd 10 sn sabit), sınırda en eski kalkar; panelden süresiz izleme | kamera sayısı 2–6 | B |
| Police | Tavuk | vur (cd yok): horoz → ölür; tavuk/civciv → polis ölür, otomatik rapor + herkese mesaj | — | B |
| Phenomenon | Tavuk | horozca öldürülünce yön oku (horozlar hariç; ölüler görür) | ok süresi 3/4/5 sn | B |
| Saboteador | Tavuk | sabotajı uzaktan düzelt | cd 30/45/60 sn | B |
| Angel | Tavuk | ölünce: yaşayana kalkan; kalkanlıya kill boşa, sadece saldıran + Angel görür, horoz kill cd sıfırlanır | kalkan 15/30/45, cd 30/45/60 | B |
| Sherlock Holmes | Tavuk | cesette Research (Report yerine): katil horozun ayak izleri; ceset süre sonunda otomatik rapor; horoza ulaşırsa katili öğrenir | takip 15/20/45 sn | B |
| Adaptable | Tavuk | horozca öldürülünce ölmez, ceset yok, rolsüz horoza döner; sadece horozlara bildirilir | — | B |
| Bomber | Horoz | normal kill yok; oyunculara gizli bomba (1–3 aktif), panel, Explosion → 1,5 sn sonra bombalılar ölür; rapor/toplantı siler | aktif bomba 1–3, cd 20/30/45/60 | C |
| Ghost | Horoz | görünmezlik (vent, kill, 2x hız); kill görünmezliği bitirir | cd 5/15/30, süre 15/30 | C |
| Gravedigger | Horoz | kill + "Yok Et" + "Taşı" (taşınan ceset görünmez), ortak cd | (normal kill cd) | C |
| Ninja | Horoz | 5 sn görünmezlik (cd 20), atılma (cd 3; görenler horoz olduğunu anlar), çoklu kill | çoklu kill 2/3 | C |
| Chameleon | Horoz | başka oyuncu kılığı; kılıkta kill/vent, kılık düşmez | süre 5/10/15/30/60/sınırsız, cd 5/10/15/30 | C |
| Souler | Horoz | ilk atılışta ölmez, bir tavuğun kılığına girer (tavuk ölür, ceset yok); ikinci atılış ölüm | — | C |
| Custodian | Horoz | yeni vent aç (en yakına bağlanır), oyun başı en fazla 15 | cd 15/30/45 | C |
| Psychopath | Civciv | körlük (cd ≥20 sn), %15 yavaşlatma (cd ≥15 sn); atılırsa kazanır, horoz öldürürse kaybeder | körlük cd, yavaşlatma cd | D |
| Symbiote | Civciv | "Hastala" (cd 5 sn), sadece kendisi "hapşu" duyar; aynı turda tüm yaşayanlar hasta → kazanır; toplantı/rapor sıfırlar; atılırsa kaybeder | — | D |
| Faker | Civciv | sahte ceset (cd 30 sn), sahte sabotaj (cd ≈ sabotaj); sahte cesedi raporlayan sonraki tur %15 yavaş; 10 yavaşlatma → kazanır | — | D |

Her rol için host ayrıca "adet" (0–1, ileride 0–2) seçer. Rol ayarları `SETTING_SPECS` içine rol başına gruplanır; lobi ayar
paneli rol gruplarını katlanabilir bölümler halinde gösterir (B'de).

## Teknik notlar
- Rol tanımı: `src/shared/roles/<rol>.ts` (`registerRole`), davranış: `src/server/roles/<rol>.ts` (`registerHooks`).
  Yeni kancalar: `onKilled` (Phenomenon, Adaptable, Angel kalkanı), `onReport` (Sherlock), `onMeeting` (Bomber, Symbiote),
  `chickWin` (civciv kazanma), `canSee` (görünmezlik/kılık filtrelemesi snapshot'ta).
- Görünmezlik ve kılık sunucuda uygulanır (snapshot filtresi + oda mesajında görünen ad/renk); gizli bilgi sadece doğru istemciye.
- Testler: her rol için bot testi + birim testi; tarayıcı kontrolleri masaüstü + Pixel 7 yatay.
