# Ultra Us - The Skeld Yerlesim Plani (V1)

**Not:** Oda konum/boyutlari herkese acik Skeld haritasi cizimlerine gore **yaklasik** cikarildi; oranlar ve baglantilar esas alindi, birebir olcu degil. Belirsizler "?" ile isaretli. Kod: `Source/UltraUs/SkeldBlockout.cpp` (bu tabloyla ayni sayilar).

**Koordinat:** Plan (cm), MX = dogu/ekranda sag, MY = guney/ekranda asagi; Cafeteria ust ortada. Unreal dunyasi: `X = -MY`, `Y = MX` (kamera +X'e bakar, yani kuzey ekranin ustu). Duvar 300 cm yuksek, 40 cm kalin. Toplam alan ~10.400 x 6.300 cm.

## Odalar (X0,Y0 = sol ust; X1,Y1 = sag alt)
| Oda | X0 | Y0 | X1 | Y1 | Yaklasik yer |
|---|---|---|---|---|---|
| Cafeteria | -1300 | -3200 | 1300 | -1200 | ust orta, en buyuk |
| Weapons | 2000 | -3000 | 3200 | -1800 | sag ust |
| O2 | 1600 | -1100 | 2600 | -300 | orta sag |
| Navigation | 3900 | -1000 | 5100 | 400 | en sag |
| Shields | 2350 | 1150 | 3450 | 2250 | sag alt |
| Communications | 950 | 2300 | 2050 | 3100 | alt, Shields-Storage arasi |
| Storage | -800 | 600 | 800 | 2400 | alt orta |
| Admin | 950 | -250 | 2050 | 650 | orta, Storage'in sag ustu |
| Electrical | -2100 | 500 | -1100 | 1500 | alt orta-sol |
| Lower Engine | -3950 | 950 | -2650 | 2250 | sol alt |
| Security | -2700 | -250 | -2100 | 550 | sol orta, motorlarin arasi |
| Reactor | -5250 | -1100 | -4150 | 700 | en sol |
| Upper Engine | -3950 | -2750 | -2650 | -1450 | sol ust |
| MedBay | -2350 | -1300 | -1350 | -300 | ust orta-sol |

## Koridorlar (genislik 400 cm; uclari odaya ~100 cm girer, kesisimde kapi boslugu otomatik acilir)
| Koridor | X0 | Y0 | X1 | Y1 |
|---|---|---|---|---|
| Upper Engine - Cafeteria | -2750 | -2300 | -1200 | -1900 |
| MedBay kolu (ust koridordan asagi) | -1900 | -2300 | -1500 | -1200 |
| Motor koridoru (Upper Engine - Lower Engine, dikey) | -3500 | -1550 | -3100 | 1050 |
| Reactor kolu | -4250 | -200 | -3400 | 200 |
| Security kolu | -3200 | -200 | -2600 | 200 |
| Lower Engine - Storage | -2750 | 1700 | -700 | 2100 |
| Electrical kolu | -1600 | 1400 | -1200 | 2100 |
| Cafeteria - Storage (dikey) | -200 | -1300 | 200 | 700 |
| Admin kolu | 100 | 0 | 1050 | 400 |
| Cafeteria - Weapons | 1200 | -2600 | 2100 | -2200 |
| Weapons - guney | 2700 | -1900 | 3100 | -300 |
| O2 kolu | 2500 | -1050 | 2800 | -650 |
| O2 - Navigation | 2700 | -700 | 4000 | -300 |
| Navigation - guney | 4100 | 300 | 4500 | 1700 |
| Navigation - Shields | 3350 | 1300 | 4500 | 1700 |
| Shields - Storage | 700 | 1750 | 2450 | 2150 |
| Communications kolu | 1300 | 2050 | 1700 | 2400 |

## Vent agi (14 vent, 2019 Skeld; gruplar icinde gecis)
| Grup | Ventler (plan MX, MY) |
|---|---|
| Sol | Upper Engine (-3300,-1700) - Reactor ust (-4600,-900) / Reactor alt (-4600,500) - Lower Engine (-3300,1900) |
| Orta-sol | MedBay (-1700,-600) - Security (-2300,300) - Electrical (-1800,800) |
| Orta | Cafeteria (900,-2900) - Admin (1700,500) - Cafeteria-Storage koridoru (0,300) ? (koridor ventinin yeri belirsiz) |
| Sag | Weapons (2900,-2600) - Navigation ust (4300,-800); Navigation alt (4600,200) - Shields (2800,1900) |

## Gorev yerleri (V1 klasik gorevler, yaklasik)
| Oda | Gorevler |
|---|---|
| Cafeteria | kablo tamiri, veri indirme, cop bosaltma |
| Weapons | asteroit temizleme, veri indirme |
| O2 | filtre temizleme, cop bosaltma |
| Navigation | rota cizme, dumen dengeleme, veri yukleme/indirme, kablo ? |
| Shields | kalkan aktive etme |
| Communications | veri indirme |
| Storage | yakit doldurma (bidon), kablo tamiri, cop bosaltma |
| Admin | kart okutma, veri yukleme, kablo tamiri |
| Electrical | dagitici kalibre, guc yonlendirme, veri indirme, kablo tamiri |
| Upper / Lower Engine | motor cikisi hizalama, yakit doldurma |
| Reactor | reaktor baslatma, manifold kilidi acma |
| Security | kablo tamiri |
| MedBay | tarama, numune inceleme |

## Ozel noktalar
- **Acil durum dugmesi:** Cafeteria masasinin ortasi (kodda masa + dugme kutusu var). Dogus: masa etrafinda 500 cm yaricapli daire.
- **Kameralar:** monitor Security'de; 4 kamera ? (yaklasik: Navigation koridoru, Admin koridoru, Security/motor koridoru, MedBay-Upper Engine koridoru).
- **Admin harita masasi:** Admin odasi ortasi (kim hangi odada).
- **Sabotaj noktalari:** Reactor (2 el panosu), O2 (O2 + Admin tus takimi), Electrical (isik), Communications, kapilar (oda kapilari).
- **Kapilar:** V1'de kapi bosluklari acik; kapanabilir kapilar sabotajla birlikte gelecek.


## Modele hizali noktalar (skeld.glb, `ASkeldBlockout` model modu)
Model koordinati: glb icindeki ham birimler, x = dogu, y = kuzey, z = yukari, zemin z = 0. Olcek `Scale` = 1.0 cm/birim (Docs/import-skeld.md).
Dunya (Scale 1.0): `X = (y - 2250)`, `Y = (x - 2810)`, yani orta masa dunya (0,0). Plan/HUD: MX = dunya Y, MY = -dunya X.
Kod: `Source/UltraUs/SkeldBlockout.cpp` (`ModelRooms`, `ModelVents`, `ModelTasks`). Model yoksa yukaridaki blockout tablolari kullanilir.

### Ozel noktalar
| Nokta | Model x,y | Dunya X,Y | Guven | Kaynak |
|---|---|---|---|---|
| Acil durum dugmesi / orta masa | 2810, 2250 | 0, 0 | yuksek | 5 masa (4'er parca, 110x110) ortadaki; ustunde kucuk dugme parcalari (z 29) |
| Dogus cemberi | orta masa, r = 200 | r = 200 | yuksek | masa yaricapi ~125, komsu masalar ~270 uzakta; 10 nokta |

### Odalar (zemin meshlerinin kutulari)
| Oda | x0 | y0 | x1 | y1 | Guven (kaynak) |
|---|---|---|---|---|---|
| Cafeteria | 2188 | 1597 | 3451 | 2848 | yuksek (piso_caf) |
| Weapons | 3680 | 1996 | 4200 | 2588 | orta (textu_pi) |
| O2 | 3391 | 1608 | 3770 | 1866 | orta (text_c01) |
| Navigation | 4584 | 1341 | 5068 | 1864 | yuksek (TEXT_NAV) |
| Shields | 3670 | 429 | 4205 | 1027 | orta (textu_01) |
| Communications | 3057 | 141 | 3627 | 573 | yuksek (text_com) |
| Storage | 2313 | 137 | 3009 | 1187 | yuksek (piso_alm) |
| Admin | 3110 | 938 | 3675 | 1446 | yuksek (pared_ad) |
| Electrical | 1752 | 692 | 2319 | 1321 | yuksek (piso_ele) |
| LowerEngine | 713 | 532 | 1252 | 1086 | dusuk (motores_pi alt kismi) |
| Security | 1275 | 1271 | 1577 | 1883 | yuksek (piso_cam) |
| Reactor | 262 | 1086 | 738 | 1991 | orta (PISO_MED01/02, konuma gore) |
| UpperEngine | 713 | 1991 | 1252 | 2502 | dusuk (motores_pi ust kismi) |
| MedBay | 1640 | 1434 | 2325 | 2076 | yuksek (PISO_M02 + tarama pedi) |

### Ventler (14 ayni zemin izgarasi, 55x40, z~0; 2019 Skeld vent sayisiyla ayni)
| Vent | Model x,y | Dunya X,Y | Guven |
|---|---|---|---|
| UpperEngine | 1207, 2464 | 214, -1603 | yuksek (konum), orta (oda adi) |
| ReactorTop | 453, 1698 | -552, -2357 | yuksek (konum), orta (oda adi) |
| ReactorBottom | 601, 1333 | -917, -2209 | yuksek (konum), orta (oda adi) |
| LowerEngine | 1200, 576 | -1674, -1610 | yuksek (konum), orta (oda adi) |
| MedBay | 1716, 1633 | -617, -1094 | yuksek (konum), orta (oda adi) |
| Security | 1512, 1389 | -861, -1298 | yuksek (konum), orta (oda adi) |
| Electrical | 1820, 1257 | -993, -990 | yuksek (konum), orta (oda adi) |
| Cafeteria | 3352, 2097 | -153, 542 | yuksek (konum), orta (oda adi) |
| Admin | 3176, 1001 | -1249, 366 | yuksek (konum), orta (oda adi) |
| EastCorridor (O2/Shields arasi) | 3953, 1469 | -781, 1143 | yuksek (konum), orta (oda adi) |
| Weapons | 3872, 2541 | 291, 1062 | yuksek (konum), orta (oda adi) |
| NavigationTop | 4705, 1812 | -438, 1895 | yuksek (konum), orta (oda adi) |
| NavigationBottom | 4705, 1400 | -850, 1895 | yuksek (konum), orta (oda adi) |
| Shields | 3953, 508 | -1742, 1143 | yuksek (konum), orta (oda adi) |

Vent gruplari (orijinal): UpperEngine-ReactorTop, ReactorBottom-LowerEngine, MedBay-Security-Electrical, Cafeteria-Admin-EastCorridor, Weapons-NavigationTop, NavigationBottom-Shields.
Not: blockout'taki "Cafeteria-Storage koridoru ?" venti modelde O2/Shields arasindaki dogu koridorunda cikti.

### Gorev noktalari (ilk set; gorevler kodlaninca tek tek konsollara oturtulacak)
| Gorev/oda | Model x,y | Dunya X,Y | Guven |
|---|---|---|---|
| MedBay Scan | 2075, 1575 | -675, -735 | yuksek (test_med/medicina pedi) |
| Admin Swipe/Map | 3395, 1145 | -1105, 585 | orta (Admin ortasindaki kutu) |
| Cafeteria | 2530, 2530 | 280, -280 | dusuk (KB masa) |
| Weapons | 3940, 2292 | 42, 1130 | orta (oda merkezi) |
| O2 | 3580, 1737 | -513, 770 | orta |
| Navigation | 4826, 1602 | -648, 2016 | orta |
| Shields | 3937, 728 | -1522, 1127 | orta |
| Communications | 3342, 357 | -1893, 532 | orta |
| Storage | 2661, 662 | -1588, -149 | orta |
| Electrical | 2035, 1006 | -1244, -775 | orta |
| LowerEngine | 982, 809 | -1441, -1828 | dusuk |
| UpperEngine | 982, 2246 | -4, -1828 | dusuk |
| Security | 1426, 1577 | -673, -1384 | orta |
| Reactor | 500, 1538 | -712, -2310 | orta |
