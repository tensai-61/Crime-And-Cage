# Ultra Us - Arayuz (UI) Yerlesim Plani (V1)

**Onemli:** Buradaki tum konum/boyutlar, 2019 PC surumunun herkese acik ekran goruntulerine ve wiki anlatimlarina bakilarak **tahmini** cikarilmistir; piksel-hassas olcum degildir. Belirsiz olanlar "?" ile isaretli. Sadece **yerlesim, oran ve akis** alinir; orijinal gorsel, ikon, font, ses ve metinler kullanilmaz. Yer tutucular duz kutu + kendi Turkce yazimizdir.

Referans ekran: 16:9, 1920x1080. Degerler ekranin orani (0-1): **X,Y = sol ust kose, G,Y = genislik, yukseklik**. Kodda: `Source/UltraUs/UltraUsUILayout.h` (tek kaynak; bu tabloyla ayni tutulmali). Cizim: `AUltraUsHUD` (Canvas, her pencerede sadece yerel oyuncu).

## 1. Ana menu (simdilik sadece `UltraPreview menu` onizlemesi; menu haritasi V1 sonu)
| Oge | Capa | X | Y | G | Yuk | Not |
|---|---|---|---|---|---|---|
| Oyun logosu | ust orta | 0.30 | 0.08 | 0.40 | 0.20 | kendi logomuz |
| Dugme yigini (4 adet: Yerel / Cevrimici / Nasil oynanir / Serbest oyun) | orta | 0.40 | 0.40 + i*0.105 | 0.20 | 0.08 | sira orijinaldeki gibi ? |
| Ayarlar | sag ust | 0.955 | 0.015 | 0.035 | 0.062 | |

## 2. Lobi (gemi ici bekleme alani)
| Oge | Capa | X | Y | G | Yuk | Not |
|---|---|---|---|---|---|---|
| Ayar ozeti (herkes gorur, kucuk yazi) | sol ust | 0.010 | 0.020 | 0.26 | 0.52 | host tiklarsa panel acilir |
| Oyuncu sayisi `x/10` | alt orta-sol | 0.400 | 0.885 | 0.070 | 0.070 | |
| Baslat (sadece host) | alt orta | 0.478 | 0.862 | 0.115 | 0.115 | yuklenmeyen varsa "herkes yuklenmeli" |
| Ozellestir (laptop yaninda Kullan) | sag alt | 0.885 | 0.800 | 0.100 | 0.178 | Kullan dugmesiyle ayni yer |
| Sohbet | sag ust | 0.912 | 0.015 | 0.035 | 0.062 | |
| Ayarlar (dislisi) | sag ust | 0.955 | 0.015 | 0.035 | 0.062 | |
| Oyun Ayarlari paneli (host) | orta | 0.25 | 0.08 | 0.50 | 0.82 | orijinalde kaydirilabilir liste ? |
| Oda kodu | alt orta | ~0.45 | ~0.95 | ~0.10 | ~0.04 | V1'de oda kodu yok (EOS sonra) |

## 3. Oyun ici HUD
| Oge | Capa | X | Y | G | Yuk | Not |
|---|---|---|---|---|---|---|
| Toplam gorev cubugu | sol ust | 0.010 | 0.015 | 0.320 | 0.045 | Impostor da gorur |
| Gorev listesi | sol, cubugun alti | 0.010 | 0.075 | 0.220 | 0.260 | yari saydam; Impostor'da sahte gorevler |
| Ayarlar | sag ust | 0.955 | 0.015 | 0.035 | 0.062 | |
| Harita dugmesi | sag ust, ayarin alti | 0.955 | 0.090 | 0.035 | 0.062 | Tab/M de acar |
| Kullan (Crewmate) | sag alt kose | 0.885 | 0.800 | 0.100 | 0.178 | ~192 px kare |
| Bildir | Kullan'in ustu | 0.885 | 0.610 | 0.100 | 0.178 | |
| Sabotaj (Impostor) | sag alt kose | 0.885 | 0.800 | 0.100 | 0.178 | Impostor'da Kullan yerine; Kullan sadece yakinda kullanilabilir sey varken burada belirir ? |
| Oldur (Impostor) | Sabotaj'in solu | 0.775 | 0.800 | 0.100 | 0.178 | ustunde bekleme sayaci |
| Vent (Impostor) | Oldur'un ustu | 0.775 | 0.610 | 0.100 | 0.178 | orijinalde baglama gore beliriyor olabilir ? |

## 4. Harita overlay'i
| Oge | X | Y | G | Yuk | Not |
|---|---|---|---|---|---|
| Harita paneli (oda planini ortalar, %90 doldurur) | 0.15 | 0.09 | 0.70 | 0.82 | kendi konumun kirmizi nokta |
| Kapat (X) | 0.155 | 0.098 | 0.030 | 0.050 | sol ust ? |
| Sabotaj ikonlari (Impostor) | oda uzerinde | | | | V1 sonraki adim |

## 5. Toplanti / oylama ekrani (tablet)
| Oge | X | Y | G | Yuk | Not |
|---|---|---|---|---|---|
| Arka plan karartma | 0 | 0 | 1 | 1 | |
| Tablet | 0.110 | 0.050 | 0.780 | 0.900 | |
| Baslik ("Impostor kim?" - kendi metnimiz) | orta | 0.10 | | | |
| Oyuncu plakalari: 2 sutun x 5 satir | 0.135 + sutun*0.375 | 0.165 + satir*0.133 | 0.355 | 0.115 | sol: renk kutusu, sag: isim |
| Oylamayi gec | 0.135 | 0.865 | 0.110 | 0.055 | sol alt |
| Sayac ("Oylama bitiyor: Xs") | 0.600 | 0.875 | 0.270 | 0.040 | sag alt |
| Sohbet dugmesi | 0.835 | 0.065 | 0.040 | 0.070 | tabletin sag ustu |

## 6. Atilma (ejection) ekrani
Siyah uzay arka plani; atilan oyuncu ekranin ortasinda (Y ~0.40-0.52) soldan saga suzulur; sonuc yazisi ortada Y ~0.62. "Atilani onayla" acikken rol de soylenir.

## 7. Rol ekrani (mac basi, ~4 sn)
Siyah arka plan; rol adi ust ortada (Y ~0.18, buyuk); alt satir Y ~0.30 (Crewmate: kac Impostor var; Impostor: takim arkadaslari); oyuncu dizisi orta (Y ~0.50-0.68), yerel oyuncu ortada one cikar.

## 8. Zafer / yenilgi ekrani
Siyah arka plan; buyuk sonuc yazisi ust orta (Y ~0.17); kazanan takim orta sirada (Y ~0.50); alt kosede "tekrar oyna / cik" dugmeleri (? , V1 sonu).

## Kod durumu
- Cizilen: lobi (sayi, ayar ozeti, host paneli, Baslat), oyun ici HUD (tum dugmeler, cubuk, liste, harita dugmesi), harita overlay, rol ekrani. Toplanti/atilma/zafer/menu: `UltraPreview meeting|eject|win|lose|reveal|menu|none` konsol komutuyla sadece o pencerede onizlenir (oyun mantigi henuz yok).
- Tiklama: Baslat (host -> `ServerRequestStart`, sunucu dogrular), Harita ac/kapa, ayar paneli. Kisayol: Enter=Baslat, Tab/M=Harita, O=Ayar paneli. Diger dugmeler islevsiz yer tutucu.
- Gercek gorseller gelince UMG widget'larina tasinacak (bu oranlar korunarak).
