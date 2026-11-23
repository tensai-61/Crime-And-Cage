# Ultra Us - Varlik (Asset) Listesi

**Kural:** Sadece kendi yaptiginiz, isimlendirdiginiz kisiye yaptirdiginiz (commission) veya lisansi uygun (CC0 / ticari kullanim izinli) varliklar. Orijinal oyundan cikarilmis (rip/extract) dosya, ikon, ses veya font **kullanilmaz**, link de verilmez. Karakter ve gorseller **ozgun tasarim** olmali (orijinal karakterin birebir kopyasi degil); sadece oran ve yerlesim orijinale yakin olabilir. Her varligin lisansini `Docs/licenses.md`'ye yazin.

Ucretsiz/CC0 kaynak onerileri: Kenney.nl (CC0), Poly Haven (CC0), Quaternius (CC0), ambientCG (CC0), Google Fonts (OFL).

## Genel teknik kurallar
- **Mesh:** FBX (tercih) veya GLB. Birim cm (Unreal 1 birim = 1 cm), +Z yukari, +X ileri. Uygulanmis olcek (scale 1). Pivot: karakter ve prop'larda tabanin ortasi; duvar/zemin parcalarinda kose (grid'e oturmasi icin). Mumkunse 100 cm grid moduler.
- **Doku:** PNG, 2'nin kati (512/1024/2048), BaseColor + Normal + ORM (Occlusion/Roughness/Metallic).
- **UI:** PNG, seffaf arka plan, 1080p referans icin hedef boyutun 2 kati cizin (ornek 192 px dugme -> 384x384 PNG).
- **Font:** TTF/OTF, lisansi oyun icine gomeye izin vermeli (OFL uygun).
- **Ses (istege bagli):** WAV 48 kHz 16-bit, kisa efektler mono.

## 1. Karakter (en oncelikli)
| Varlik | Format | Olcu / not |
|---|---|---|
| Ozgun oyuncu karakteri | FBX, skeletal mesh + rig | ~120 cm boy, ~70 cm genislik, kapsule yakin tombul govde, kisa bacaklar; pivot ayak ortasi. Renk degistirilebilir tek materyal (renk parametresi) |
| Animasyonlar | FBX (ayni iskelet) | bekleme, yurume (~360 cm/s'ye uygun), olum/yere dusme, hayalet suzulme, vent'e girme/cikma, uzaya atilma suzulmesi |
| Govde (oldurulmus) | FBX static | yere yatik ceset |
| Hayalet varyanti | FBX veya materyal | yari saydam |

## 2. Skeld ortami (moduler)
| Varlik | Format | Olcu / not |
|---|---|---|
| Duvar parcasi (duz, kose, kapi boslugu 300-400 cm) | FBX | 100/200/400 cm genislik, 300 cm yukseklik, 40 cm kalinlik |
| Zemin karosu | FBX | 400x400 cm |
| Koridor parcalari | FBX | 400 cm genislik |
| Kayan kapi | FBX + acilma anim | 400 cm bosluk icin |
| Oda dekorlari (motor, reaktor, kalkan, navigasyon konsolu, admin masasi, guvenlik monitorleri, Cafeteria masalari) | FBX | odalara gore, `skeld-layout.md` olculeri |

## 3. Prop'lar (etkilesimli)
| Varlik | Format | Olcu / not |
|---|---|---|
| Vent kapagi | FBX + acilma anim | ~120x80 cm, zeminle ayni hizada |
| Acil durum dugmesi (masa ustunde) | FBX | ~50 cm, masa ~260 cm |
| Gorev konsollari (kablo paneli, kart okuyucu, yakit bidonu, cop kolu, tarama platformu vb.) | FBX | duvar panelleri ~80x80 cm, pivot arka-alt |
| Kamera | FBX | ~40 cm, isik yanip sonme |

## 4. UI (PNG, seffaf)
| Varlik | Hedef boyut (1080p) | Cizim boyutu |
|---|---|---|
| Kullan, Bildir, Oldur, Sabotaj, Vent dugmeleri | 192x192 | 384x384 |
| Harita, Ayar, Sohbet dugmeleri | 67x67 | 134x134 |
| Baslat dugmesi | 220x124 | 440x248 |
| Gorev cubugu cercevesi + dolgu | 614x49 | 1228x98 |
| Toplanti tableti arka plani | 1498x972 | 9-slice uygun |
| Oyuncu plakasi | 682x124 | 9-slice uygun |
| Oylama ikonlari (oy, gec, olu isareti, megafon) | 48-64 px | 2x |
| Harita cizimi (ust gorunus) | 1344x886 | 2x, kendi cizimimiz |
| Logo | 768x216 | 2x |
| Font | - | TTF/OTF, OFL lisansli, kalin/yuvarlak hatli |

## 5. Ses (istege bagli)
Oldurme, vent, acil toplanti alarmi, oy verme, gorev tamam, adim sesleri, lobi muzigi: kendi kaydiniz veya CC0 (freesound CC0 filtresi).

## Teslim
Dosyalari `Content/Imported/<Karakter|Skeld|Props|UI|Audio>` altina koyun; ben import ayarlarini ve kodu baglarim. Buyuk dosyalar icin Git LFS gerekir (henuz acik degil, ilk varliklardan once acilacak).
