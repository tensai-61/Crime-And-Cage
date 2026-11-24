# Skeld harita modeli (skeld.glb)

## Dosya (box'ta Python + Blender 5.3 headless ile dogrulandi)
- glTF 2.0 (Sketchfab), 16.5 MB, normal git dosyasi (LFS yok).
- 121 mesh / 121 primitive, 94 materyal, 47 gomulu doku (jpeg/png, hepsi cozuldu), ~395k vertex, ~222k ucgen. Iskelet/animasyon yok.
- Dugum adlari materyal adlari (`piso_caf`, `pared_ad`, `TEXT_NAV`...), oda adi yok; odalar zemin meshlerinin kutularindan bulundu (Docs/skeld-layout.md).
- Ham model koordinati (Sketchfab_model altinda): Z-up, x = dogu, y = kuzey. Kutu x 132..5198, y 7..2978, z -370..260. Zemin z = 0.
- Kok dugum: olcek 1/600 + Z-up -> Y-up donusu (glTF metre). Yani 1 ham birim = 1.67 mm glTF'de; Interchange m -> cm cevirince 0.167 cm.

## 2026-11-24c
Kaynak `skeld.glb` Blender ile tek mesh'e birlestirildi (121 parca -> 1 mesh / 94 primitive, 47 doku, koordinatlar ayni). Nanite kapali aktarilir; mevcut asset'te acik ise otomatik kapatilir.
Isik kodla kurulur (ASkeldBlockout::SpawnLighting): seviyede yoksa gunes (8 lux, atmosfer gunesi), gokyuzu isigi (gercek zamanli yakalama), SkyAtmosphere, hafif sis, sinirsiz post process ile sabit pozlama (EV100 3.5). Hepsi Movable.

## Olcek secimi: 1 ham birim = 1 cm (`DefaultGame.ini` [UltraUs.SkeldModel] Scale=1.0)
- Karakter 120 cm boy, govde genisligi ~63 cm (canta dahil derinlik ~85 cm).
- Koridorlar 205-233 birim -> 2.1-2.3 m = karakter genisliginin ~3.3-3.7 kati (hedef 2.5-3; "karakter kapinin 1/3-1/4'u" kuralina uyuyor).
- Cafeteria ~12.6 x 12.5 m, tum harita ~48 x 29 m. 360 cm/sn hizla Reactor -> Navigation ~13 sn.
- Yan etki: model duvarlari 91 cm, masalar 29 cm (stilize, alcak duvarli model). Ustten kamerada gorusu acar. MaxStepHeight 25 cm: masalara cikilmaz.
- Daha buyuk/kucuk istenirse sadece `Scale` degistir (or. 1.2); noktalar ve HUD haritasi otomatik olceklenir.

## Ice aktarma (otomatik)
`Content/Python/ultraus_import.py`: editor acilinca (asset registry taramasi bitince) `/Game/Maps/Skeld/SM_Skeld` yoksa
Interchange glTF ile **tek birlesik Static Mesh** (94 materyal slotu, dokular ve materyaller dahil) olarak aktarir, `SM_Skeld` adini verir,
collision'i **complex-as-simple** yapar (`body_setup.collision_trace_flag = CTF_USE_COMPLEX_AS_SIMPLE`) ve kaydeder. Bir kez olur.
Neden birlesik: tek sabit asset yolu, C++ tek bilesen kurar, ice aktarma isimlerine bagimli degil, collision tek trimesh (karakterler ucgen zeminde yurur).
Yedek: `ImportAssets.bat` (editor kapaliyken).

## Calisma aninda (ASkeldBlockout)
- Her makine BeginPlay'de `SM_Skeld`'i yukler. Interchange'in eksen/birim donusumunu varsaymaz: mesh kutusunu bilinen ham kutuyla
  karsilastirip eksen permutasyonu + isaret + birimi bulur (kutu asimetrik oldugu icin tek cozum), sonra dunya = (kuzey, dogu, yukari) x Scale,
  orta masa dunya (0,0). Sonuc Output Log'da: `UltraUs: Skeld modeli kuruldu ... hata x%`.
- Collision complex-as-simple bellekte de garanti edilir. Model yoksa koddaki blockout kurulur (log: `SM_Skeld yok, blockout kuruluyor`).
- Dogus, acil durum dugmesi, ventler, gorev noktalari ve HUD harita overlay'i modele gore (model yoksa blockout'a gore).

## Elle (otomatik ve ImportAssets.bat basarisizsa)
1. Content Browser > `Maps/Skeld` klasoru.
2. Import > `Assets/Source/Maps/skeld.glb`. Static Meshes acik, Skeletal/Animations kapali, Combine Static Meshes acik, materyal + doku acik.
3. Olusan Static Mesh'i `SM_Skeld` yap. Ac > Collision Complexity = Use Complex Collision As Simple. Save All.
