# Ultra Us — Unreal Engine 5 Teknik Planı (V1, 22 Kasım 2026)

Not: Kutumda (Linux) Unreal Editor yok. Kurulumu Epic hesabı + GitHub bağlantısı ve yaklaşık 100 GB indirme ister, hesap Zeyd'in. Bu yüzden proje iskeleti kod olarak hazır, Zeyd'in bilgisayarında Unreal 5.x ile açılacak. İskelet henüz derlenmedi/test edilmedi.

## 1. Bugünkü hedef (gerçekçi)
1. Unreal 5.x (Epic Games Launcher, C++ şablonu) kurulu bilgisayarda `UltraUs.uproject` açılır, derlenir.
2. Kaba "The Skeld" kutu haritası: Cafeteria, Admin, Storage, Electrical, Reactor, MedBay vb. odalar kutu duvarlarla, koridor ve vent noktalarıyla.
3. Editörde "2 oyunculu + dedicated server" (PIE) ile iki karakter aynı haritada dolaşır, birbirini görür.
4. Sunucu, oyun başlayınca rolleri rastgele dağıtır (Impostor/Crewmate); her oyuncu yalnızca kendi rolünü görür.
Bugün olmayacak: gerçek internet üzerinden bağlantı, görevler, toplantı, güzel grafik.

## 2. Mimari
- Sunucu otoriteli (Unreal'ın yerleşik replication sistemi). Rol, cinayet, görev, oy, kazanma kontrolü sadece sunucuda. Rol bilgisi `COND_OwnerOnly` ile replicate edilir (Crewmate başkasının rolünü göremez).
- Sınıflar: `AUltraUsGameMode` (sunucu: rol dağıtımı, maç akışı), `AUltraUsGameState` (oyun fazı), `AUltraUsPlayerState` (renk, rol, hayatta mı), `AUltraUsCharacter` (hareket, üçüncü şahıs kamera).
- Görüş: oyuncu çevresinde yarıçaplı sis + gerçek örtülme (sonraki adım).

## 3. Online ve IP gizliliği (ham P2P yok)
- Aşama 1 (ücretsiz): Listen server + Epic Online Services (EOS) P2P Relay. Trafik röleden geçer, oyuncular birbirinin IP'sini görmez. EOS ücretsiz, ama bir Epic Developer Portal ürünü oluşturmak gerekir (hesap Zeyd'de, kart istemez).
- Aşama 2 (isteğe bağlı): Dedicated server. Unreal'da dedicated server derlemesi için Epic'in kaynak kodundan derlenen motor gerekir (launcher sürümü yetmez; Epic GitHub erişimi + uzun derleme). Barındırma için makine gerekir; ücretsiz ve kartsız seçenek bulana kadar ertelenir. Para ve hesap kararı Zeyd'in.
- Oda kodu: EOS Lobbies ile üretilen kısa kod.

## 4. Yol haritası
| Gün | İş |
|---|---|
| Bugün | Proje iskeleti, kutu Skeld, PIE'da 2 oyuncu, sunucuda rol dağıtımı |
| 1-2 | Lobi + oda kodu (EOS), renk seçimi, vent, öldürme, rapor |
| 3-5 | Görevler (ilk 5 tür), toplantı + oylama, sabotaj, kazanma koşulları |
| 6-7 | Görüş sistemi, mini harita, arkadaş grubuyla internet testi |

## 5. Zeyd'den gerekenler
1. Epic Games Launcher + Unreal Engine 5.x kurulumu (Visual Studio 2022 "Game development with C++" iş yüküyle).
2. EOS için Epic Developer Portal hesabı/ürünü (Aşama 1'e geçerken).
3. Dedicated server istenirse: barındırma ve ücret kararı.

## 6. Hukuk
Among Us adı, haritaları ve görselleri Innersloth'un. V1 sadece arkadaş grubu; herkese açık (itch.io dahil) yayından önce özgün isim ve görsel gerekir (tasarım dokümanı §10).
