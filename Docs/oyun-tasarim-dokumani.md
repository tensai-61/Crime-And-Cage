# Ultra Us — Oyun Tasarım Dokümanı

**Proje:** Ultra Us  
**Sürüm:** V1 taslağı (22 Kasım 2026, Europe/Istanbul)  
**Tür:** Ticari olmayan, arkadaş grubu için online 3D fan yapımı (Among Us kurallarının sadık 3D uyarlaması)  
**Dağıtım (V1):** Yalnızca özel / arkadaş grubu. Herhangi bir herkese açık yayın (itch.io dahil) için bkz. [§10 Yayın notu](#10-yayın-notu).

Bu belge V1'in neyi birebir kopyalayacağını ve 3D + online tarafta nelerin kararlaştırılması gerektiğini kaydeder. Orijinal oyunun isimleri, rolleri, haritaları, görevleri ve kuralları korunur; yenilikler sonraki sürümlere bırakılır.

Kaynaklar (2026-11-22): Innersloth Yardım Merkezi “Roles Explanation” (29 Eylül 2026 güncellemesi), Innersloth [Fan Creation Policy](https://www.innersloth.com/fan-creation-policy/) ve [Among Us Mod Policy](https://www.innersloth.com/among-us-mod-policy/) (30 Temmuz 2026), resmi rol duyuruları, Wikipedia “Among Us” oyun akışı, protokol örneği (`SyncSettings`) ve SkeldJS `GameSettings` varsayılanları. Fandom wiki sayfaları Cloudflare yüzünden bu turda açılamadı; harita ayrıntılarında ikincil rehberler ve çapraz kontrol kullanıldı. Doğrulanamayan noktalar ilgili yerde işaretlidir.

> **V1 kapsam kararı (Zeyd, 23 Kasım 2026):** V1, Among Us'ın 2021 rol güncellemesi öncesi hâlidir, birebir. Yalnızca **Crewmate** ve **Impostor** vardır; Scientist, Engineer, Guardian Angel, Shapeshifter ve bu belgedeki diğer özel roller (§3.2–3.3, §4.3) V1'de **yok**. Lobi 4–10 oyuncu (15 yok), Impostor 1–2 (3 Impostor seçeneği yok; 2 Impostor için en az 7 oyuncu). Arkadaş ekleme sistemi ve Hide and Seek yok. Herkes yüklenmeden maç başlamaz. Bu not, belgenin geri kalanıyla çelişirse geçerlidir.

---

## 1. Özet ve hedef

Ultra Us, Among Us’ın **Classic** modunun 3D ve online bir fan uyarlamasıdır. İlk sürüm “daha çok rollü, daha çok haritalı” bir oyun değil; üzerine sonra yenilik eklenecek **oynanabilir temel**dir.

- **Oyuncu sayısı:** 4–15 (orijinalle aynı).
- **Amaç:** Arkadaş grubuyla internet üzerinden oynamak. Satışa çıkmaz.
- **Sadakat:** Aynı rol adları, harita adları, görev türleri, sabotajlar, toplantı/oylama ve kazanma koşulları. Özel roller lobide açılıp kapatılabilir.
- **Tek temel fark (bilinçli):** 2D yukarıdan bakış yerine 3D sahne ve buna uygun kamera, görüş, katlar, çarpışma, animasyon ve arayüz. Kurallar değişmez.
- **Kapsam dışı (V1):** Hide and Seek, resmi olmayan yeni roller/haritalar, ücretli kozmetik, herkese açık mağaza sayfası.

Among Us ve ilgili tüm adlar, karakterler ve haritalar Innersloth LLC’ye aittir. Ultra Us resmi, lisanslı veya Innersloth onaylı değildir.

---

## 2. Oyun akışı

V1 yalnızca Classic akışını uygular.

### 2.1 Lobi

1. Ev sahibi bir oda açar; oda kodu üretilir (orijinaldeki gibi kısa, paylaşılabilir kod).
2. Oyuncular koda girerek katılır; renk ve kozmetik seçer (aynı renk iki kişide olmaz).
3. Ev sahibi harita, Impostor sayısı, görev sayıları, görüş, hız, rol şansları vb. ayarları belirler. Oyuncu sayısı ve Impostor sayısı oda oluşturulurken de kilitlenebilir.
4. En az 4 oyuncu olunca ev sahibi oyunu başlatır. Oda dolunca (en fazla 15) yeni katılım kapanır.

### 2.2 Rol dağıtımı

Sunucu (istemci değil) rolleri rastgele dağıtır.

- Belirlenen sayıda oyuncu **Impostor** olur; kalanlar **Crewmate**’tir.
- Açık özel roller, lobideki *maks. oyuncu* ve *çıkma şansı (%)* ile Impostor veya Crewmate havuzundan seçilir. Şans 0 ise o rol o partide çıkmaz.
- Impostor’lar birbirini ve varsa özel Impostor rollerini görür. Crewmate kendi rolünü görür, diğerlerinin rolünü görmez.
- **Guardian Angel** ve **Influencer** hayattayken sıradan Crewmate gibi oynar; yetileri ancak ölümden sonra açılır.

### 2.3 Görevler

- Her Crewmate’e ortak (common), uzun ve kısa görevler verilir. Ortak görevler tüm mürettebatta aynıdır.
- Görevler harita üzerindeki noktalarda minioyun / etkileşim olarak tamamlanır. Çok adımlı görevler (ör. yakıt al–dök, veri indir–yükle) birden fazla odaya yayılır.
- Görev çubuğu ayara göre sürekli, yalnızca toplantıda veya hiç güncellenmez.
- **Görsel görevler** açıksa, yakındaki oyuncular animasyonu görür (Impostor bu animasyonu taklit edemez). Kapalıysa yalnızca görevi yapan kişi animasyonu görür.
- Ölü Crewmate (hayalet) görev yapmaya devam eder; bu, görev zaferine sayılır.
- Impostor görev tamamlayamaz ama görev noktasında durarak “yapıyor” gibi görünebilir.

### 2.4 Sabotaj

Impostor, bekleme süresi dolunca haritadan sabotaj seçer. Türler haritaya göre değişir (§5).

- **Kritik sabotaj** (Reactor Meltdown, O2, Polus’ta Seismic Stabilizers, Airship’te Avert Crash Course): süre içinde düzeltilmezse Impostor kazanır. Genelde iki ayrı noktada eşzamanlı etkileşim ister. Bu sırada acil toplantı butonu kullanılamaz.
- **Lights:** Crewmate görüşü ciddi biçimde kısılır. Impostor görüşü etkilenmez (veya çok daha az etkilenir). Tek noktadan onarılır (Airship’te birden fazla onarım noktası vardır).
- **Communications:** Görev listesi, Admin, kameralar, Vitals, MIRA’daki kapı kayıtları gibi sistemler kapanır. Scientist / Engineer / Guardian Angel yetileri de bu sabotaj sırasında çalışmaz.
- **Kapı:** Odayı kilitler. Skeld’de süre bitince kendiliğinden açılır; Polus ve bazı diğer haritalarda oyuncunun yerindeki anahtar/kartla açması gerekir.
- **The Fungle — Mushroom Mixup:** Oyuncu renklerini/kozmetiğini kısa süre karıştırır, isimleri gizler; cinayet sabote değildir.

Onarımın geçerli sayılması sunucuda doğrulanır.

### 2.5 Cinayet

- Impostor, kill mesafesi ve bekleme süresi içinde yakındaki bir Crewmate’i öldürür. Mesafe ayarı: Short / Medium / Long.
- Ceset yerinde kalır (Viper hariç: asit cinayetinden sonra ceset ayardaki sürede erir). Noisemaker ölürse alarm yine çalar.
- Phantom görünmezken öldüremez. Guardian Angel kalkanı aktifken cinayet başarısız olur; kalkan kırılma efekti ve sonraki toplantıda koruma bildirimi vardır.
- Bekleme süresi toplantı sırasında durur; toplantı bitince yeniden başlar (orijinaldeki gibi tam süreye dönmesi V1’de uygulanacak davranıştı; canlı istemcide sapma varsa ona uyulur).
- Cinayet menzili, hedef durumu ve cooldown yalnızca sunucuda onaylanır.

### 2.6 Rapor

Canlı herhangi bir oyuncu (katil dahil) cesedi raporlayabilir. Oyun durur, tüm canlılar toplantıya alınır. Hayalet raporlayamaz ve konuşamaz (yalnızca diğer hayaletlerle).

### 2.7 Acil toplantı

Toplantı odasındaki butonla çağrılır (Skeld/MIRA: Cafeteria; Polus: Office; Airship: Meeting Room; Fungle: Meeting Room).

- Oyuncu başına sınırlı hak (varsayılan 1) ve toplantı sonrası bekleme süresi vardır.
- Kritik sabotaj sırasında buton çalışmaz.
- Rapor gibi tam toplantı + oylama başlatır; ceset bağlamı yoktur.

### 2.8 Tartışma ve oylama

1. **Tartışma süresi:** Yalnızca sohbet (V1’de metin; ses dış araçla veya sonraki sürümde). Oy verilmez.
2. **Oylama süresi:** Her canlı oyuncu bir oyuncu veya Skip seçer. Anonim oylama açıksa oy renkleri gizlenir.
3. En çok oyu alan seçenek (oyuncu veya Skip) uygulanır. Eşitlikte kimse atılmaz.
4. Atılan oyuncu oyundan düşer, hayalet olur. **Confirm Ejects** açıksa Impostor olup olmadığı ve kalan Impostor sayısı açıklanır; kapalıysa açıklanmaz.
5. **Judge** Overrule kullanırsa o turdaki oy yok sayılır ve Judge’ın seçtiği kişi atılmaya çalışılır. Hedef Crewmate ise Judge kendi atılır (§3).

Hayaletler oy kullanamaz ve canlı sohbetine yazamaz.

### 2.9 Kazanma koşulları

**Crewmate**

- Tüm canlı ve ölü Crewmate görevleri tamamlanır, veya
- Tüm Impostor’lar oylanarak (veya Judge ile) atılır.

**Impostor**

- Canlı Crewmate sayısı canlı Impostor sayısına eşitlenir (cinayet veya yanlış atma), veya
- Kritik sabotaj süre sonunda onarılmaz.

Oyun biter bitmez kazanan taraf ve roller açıklanır; lobiye dönülür.

---

## 3. Roller

Innersloth Yardım Merkezi (29 Eylül 2026) Classic’te iki ana taraf ve şu özel rolleri listeler. V1 bu listenin tamamını destekler. Ebeveyn brifingindeki dokuz ada ek olarak güncel oyunda **Detective**, **Judge**, **Influencer** ve **Viper** de resmi rollerdendir.

Her özel rol lobide kapatılabilir. Aşağıdaki sayısal varsayılanlar SkeldJS `GameSettings` / protokol rekonstrüksiyonundan gelir; canlı istemciyle çelişirse istemci esas alınır.

### 3.1 Ana taraflar

**Crewmate**  
Görevleri bitir, Impostor’ları bul, toplantıda oy kullan. Vent kullanamaz, öldüremez, sabotaj yapamaz.

**Impostor**  
Mürettebatı öldürerek veya kritik sabotajla kazan. Vent kullanır, sabotaj açar, görev taklidi yapar. Diğer Impostor’ları görür; onları öldüremez.

### 3.2 Crewmate özel rolleri

**Engineer**  
Vent ağını kullanır; hızlı gezer, saklanır, tehlikeli odadan çıkar. Ventteyken öldürülemez. Official metin “sınırlı sayıda kullanım” der; ayarlarda **vent bekleme süresi** (varsayılan 30 sn) ve **ventte kalma süresi** (varsayılan 15 sn; çok düşük değerde süresiz kabul edilen davranış wiki’de anlatılır, resmi aralık olarak 0–60 sn görülür) vardır. Communications sabotajında vent kapanır. Birisi o ventte “Clean Vent” yapıyorsa giriş/geçiş engellenir.

**Scientist**  
Taşınabilir Vitals: haritanın her yerinden kimsenin canlı, ölü veya bağlantısı kopmuş olduğunu görür. Pil süresi görev bitirerek (tüm görevler bittiyse ayrı bekleme ile) dolar. Varsayılan pil **5 sn**, görevler bittikten sonraki bekleme **15 sn**. Pil aralığı 5–30 sn, bekleme 5–60 sn. Communications sırasında kullanılamaz.

**Guardian Angel**  
Hayattayken normal Crewmate. Öldükten sonra bir canlıyı kısa süreli kalkanla korur; Impostor o hedefi öldüremez, kalkan kırılır. Varsayılan: koruma süresi **10 sn** (5–30), bekleme **60 sn** (35–120). Impostor’ların kalkanı önceden görüp görmemesi ayrı ayardır (kütüphane varsayılanı: kapalı). Crewmate kalkanı normalde görmez; korunan kişi korunduğunu bilir. Sonraki toplantıda koruma bildirimi çıkar. Communications sırasında kullanılamaz. Haunt yetisi yoktur.

**Tracker**  
Bir oyuncuya izleyici koyar; haritada o kişinin yerini görür. Varsayılan: bekleme **15 sn**, izleme süresi **30 sn**, gecikme **1 sn**.

**Noisemaker**  
Öldürülünce alarm çalar, cinayet konumunu herkese duyurur. Ev sahibi, Impostor’ların alarmı alıp almayacağını seçer (varsayılan: alır). Alarm süresi varsayılan **10 sn**. Viper cesedi eritse bile alarm çalar.

**Detective** *(v17, 2025)*  
Not defteri: bulunan her ceset için not tutar. Interrogate ile kimin yalan söylediğine dair bilgi toplar (resmi yardım metni Tracker ile birlikte kullanılmasını önerir). Ayar: şüpheli/vaka limiti, kütüphane varsayılanı **3**. Interrogate’in kesin arayüzü ve sayısal aralıkları bu turda resmi dökümden doğrulanamadı; uygulama canlı oyuna bakılarak kilitlenecek.

**Judge** *(v18, 2026)*  
Belirli sayıda görev bitirince toplantıda **Overrule** yüklenir: o turun oylamasını yok sayıp bir oyuncuyu atmayı dener. Hedef Impostor değilse Judge atılır. Görev eşiği lobi ayarıdır (ikincil kaynaklar 0 ile görevin tamamı arasında der; resmi varsayılan bu turda doğrulanamadı). Kullanım hakkı parti başına sınırlıdır (duyurularda “güçlü, dikkatli kullan” vurgusu vardır; “yalnızca bir kez” ifadesi resmi yardım metninde geçmez, uygulama öncesi canlı ayarlardan teyit edilecek).

**Influencer** *(v19, 2026; hayalet rolü)*  
Hayattayken normal Crewmate. Öldükten sonra seçtiği canlı Crewmate’e önceden tanımlı resimli mesaj gönderir. Mesaj yorum ister; yanlış ipucu Impostor’a yarar. Bekleme süresi lobi ayarıdır. İkincil bir kaynak 10–60 sn, varsayılan 15 sn der; resmi varsayılan doğrulanamadı.

### 3.3 Impostor özel rolleri

**Shapeshifter**  
Canlı bir oyuncunun görünümünü (isim, renk, kozmetik) sınırlı süre kopyalar. Süre bitince kendi haline döner. Dönüşümün ortası görüşteki Crewmate’lerce görülür; ayar açıksa yerde iz (skin/kanıt) kalır. Toplantıda her zaman kendi asıl görünümüyle durur. Varsayılan süre **8 sn**, bekleme **10 sn**. “İz bırak” için kütüphane varsayılanı kapalıdır; canlı oyundaki önerilen ayar farklı olabilir, teyit edilmeli.

**Phantom**  
Duman efektiyle kısa süre görünmez olur. Kaybolma ve görünme başkalarınca görülür, ara durum görülmez. Görünmezken öldüremez. Kaçış veya pusu içindir. Varsayılan: bekleme **15 sn**, süre **30 sn**.

**Viper** *(v17, 2025)*  
Asitle öldürür; ceset ayardaki sürede tamamen erir, raporlanacak bir şey kalmayabilir. Tenha yerde cinayet gizlenebilir. Noisemaker alarmı yine çalışır. Varsayılan erime süresi **15 sn**.

---

## 4. Lobi ayarları

Aşağıdaki **Recommended Settings / varsayılan** değerler resmi `SyncSettings` örneği ve SkeldJS varsayılanlarıyla örtüşür. Aralıklar yaygın lobi arayüzüne göredir.

### 4.1 Oda oluşturma

| Ayar | Aralık | Varsayılan | Not |
|---|---|---|---|
| Harita | The Skeld, MIRA HQ, Polus, The Airship, The Fungle | (seçilir) | V1 beş haritayı da sunar |
| Maks. oyuncu | 4–15 | Eskiden 10; bugünkü oluşturma varsayılanı 15 olabilir (canlı istemcide teyit) | |
| Impostor sayısı | 1–3 | 1 | 1 Impostor: en az 4 oyuncu; 2 Impostor: en az 7; 3 Impostor: en az 9 |
| Oda gizliliği | Özel / (ileride genel) | V1: yalnızca özel + kod | |

### 4.2 Oyun ayarları

| Ayar | Aralık | Varsayılan |
|---|---|---|
| Confirm Ejects | Açık / Kapalı | Açık |
| Emergency Meetings (kişi başı) | 0–9 | 1 |
| Anonymous Votes | Açık / Kapalı | Kapalı |
| Emergency Cooldown | 0–60 sn (5’er) | 15 sn |
| Discussion Time | 0–120 sn (15’er) | 15 sn |
| Voting Time | 0–300 sn (15’er) | 120 sn |
| Player Speed | 0,5x–3,0x (0,25) | 1,0x |
| Crewmate Vision | 0,25x–5,0x | 1,0x |
| Impostor Vision | 0,25x–5,0x | 1,5x |
| Kill Cooldown | 10–60 sn (2,5’er) | 45 sn |
| Kill Distance | Short / Medium / Long | Medium |
| Task Bar Updates | Always / Meetings / Never | Always |
| Visual Tasks | Açık / Kapalı | Açık |
| Common Tasks | 0–2 | 1 |
| Long Tasks | 0–3 | 1 |
| Short Tasks | 0–5 | 2 |

Arkadaş grubu çoğu lobide kill cooldown’u 45’ten düşürür; V1 varsayılanı yine resmi 45 sn’dir, ev sahibi değiştirir.

### 4.3 Rol ayarları (özet varsayılanlar)

Her rol: **maks. sayı** + **çıkma şansı (%)**. Özel roller kapalı gelmeli (0 / %0), ev sahibi açar.

| Rol | Başlıca ayarlar ve varsayılan |
|---|---|
| Engineer | Vent bekleme 30 sn; ventte kalma 15 sn |
| Scientist | Pil 5 sn; bekleme 15 sn |
| Guardian Angel | Bekleme 60 sn; süre 10 sn; Impostor kalkanı görsün: kapalı |
| Tracker | Bekleme 15 sn; süre 30 sn; gecikme 1 sn |
| Noisemaker | Alarm 10 sn; Impostor alsın: açık |
| Detective | Şüpheli limiti 3 (diğerleri teyit) |
| Judge | Overrule görev eşiği (teyit) |
| Influencer | Mesaj bekleme (teyit) |
| Shapeshifter | Süre 8 sn; bekleme 10 sn; iz bırak: teyit |
| Phantom | Bekleme 15 sn; süre 30 sn |
| Viper | Erime 15 sn |

---

## 5. Haritalar

V1, orijinal beş haritayı aynı oda adları, görev noktaları, vent bağlantıları ve sistemlerle sunar. 3D kat planı 2D haritadaki komşulukları bozmaz. Aşağıdaki görev listeleri ana/sık görevlerdir; eksiksiz resmi görev tablosu uygulama sırasında canlı oyundan tamamlanacaktır.

### 5.1 The Skeld

Klasik uzay gemisi; yeni oyuncu için varsayılan harita. Toplantı butonu: **Cafeteria**.

**Odalar:** Cafeteria, Weapons, O2, Navigation, Shields, Communications, Storage, Admin, Electrical, Lower Engine, Upper Engine, Security, MedBay, Reactor ve bunları bağlayan koridorlar.

**Sistemler:** Security’de **4 kamera** (kullanılırken kırmızı ışık yanar). Admin’de oda düzeyinde oyuncu konumu (ventteki oyuncu tam yer vermez). **Vitals paneli yok** (Scientist taşınabilir Vitals hariç).

**Sabotajlar:** Reactor Meltdown (iki el tarayıcısı, Reactor), O2 (Admin ve O2 tuş takımları), Communications (Communications, kadran), Lights (Electrical), kapılar (yaklaşık 10 sn, kendiliğinden açılır).

**Ventler (dört ağ):**

- Weapons — Navigation — Shields
- Cafeteria — Admin — doğu koridoru
- Electrical — MedBay — Security
- Upper Engine — Reactor — Lower Engine

**Görsel görevler:** Clear Asteroids (Weapons, uzun), Empty Garbage/Chute (Cafeteria/O2, uzun), Prime Shields (Shields, kısa), Submit Scan (MedBay, uzun).

**Sık görevler (örnek):** Swipe Card (Admin, ortak), Fix Wiring (Electrical, Storage, Admin, Navigation, Cafeteria, Security; sabit sıra), Download/Upload Data (indirme çeşitli odalar, yükleme Admin), Start Reactor, Unlock Manifolds, Align Engine Output, Fuel Engines, Calibrate Distributor, Chart Course, Stabilize Steering, Divert Power, Inspect Sample, Clean Vent.

### 5.2 MIRA HQ

Ofis/karargâh kulesi. Toplantı butonu: **Cafeteria**. **Kamera yok**, **kapı sabotajı yok**, **Vitals paneli yok**. Yerine Communications’ta **Door Log** (sensör geçiş kayıtları) vardır. Admin haritası vardır. Communications sabotajı hem görev listesini hem Admin’i hem kapı kayıtlarını kapatır; kayıtlar silinir. Lights onarımı Office’teki paneldir (ayrı Electrical odası yoktur).

**Odalar:** Launchpad, Cafeteria, Office, Admin, Greenhouse, Balcony, Storage, Laboratory, Reactor, Decontamination, Locker Room, MedBay, Communications, koridorlar.

**Sabotajlar:** Reactor Meltdown (iki nokta; Launchpad ve Reactor tarafı), O2 (koridor + O2/Greenhouse tuş takımları), Communications (iki tuş takımı — bu haritaya özgü), Lights.

**Ventler:** Tek, haritayı dolaşan büyük ağ. Cafeteria, Storage ve Communications’ta vent yoktur; telafi için koridor ventleri vardır. (Locker Room’da vent olup olmadığı kaynaklarda çelişiyor; uygulama orijinal haritadan kopyalanacak.)

**Görsel görev:** Yalnızca Submit Scan (MedBay, uzun).

### 5.3 Polus

Gezegen üssü; odalar daha dağınık, açık alanlar var. Doğum: Dropship. Toplantı butonu ve toplantı sonrası toplanma: **Office**.

**Odalar:** Dropship, Electrical, Office, Admin, O2, Boiler Room, Communications, Decontamination, Laboratory, MedBay, Security, Specimen Room, Storage, Weapons, dış alanlar (Seismic Stabilizer panelleri dahil).

**Sistemler:** Office’te **Vitals** ve bitişiğinde **Admin**. Security’de kameralar (yaklaşık 6 kubbe; tek ekranda gezinilir; Office/Communications, Laboratory, O2, Electrical ve Office çevresi kapsanır).

**Sabotajlar:** **Reset Seismic Stabilizers** (kritik; iki dış panel, iki oyuncu), Communications, Lights (Electrical), kapılar (Skeld’den farklı: süreyle açılmaz, yakındaki anahtarla açılır; Impostor başka kapıları da kilitleyebilir).

**Ventler:** Birden fazla zincir; bir kısmı koridorda ve kamera görüşündedir. Örnek: Office–Storage–Communications hattı; Laboratory çevresi. Tam graf orijinalden kopyalanacak.

**Görsel görevler:** Submit Scan (Laboratory; bu haritada kısa), Clear Asteroids (Weapons, kısa).

### 5.4 The Airship

En büyük harita; Henry Stickmin evreninden. Birden fazla kat, merdivenler, Meeting Room ile Gap Room arasında **hareketli platform**. Toplantı butonu: **Meeting Room**. Toplantı sonrası oyuncular **üç rastgele odadan** doğuş seçer (yaygın havuz: Brig, Engine Room, Records, Main Hall, Kitchen, Cargo Bay).

**Odalar (başlıcaları):** Cockpit, Vault, Viewing Deck, Engine Room, Kitchen, Main Hall, Gap Room, Meeting Room, Showers, Lounge, Records, Cargo Bay, Medical, Security, Armory, Communications, Ventilation, Brig, Electrical.

**Sistemler:** Admin **Cockpit** ve **Records**’ta. Vitals **Medical**’da. Security kameraları (yaklaşık 7): Engine Room, Vault, Security, Cargo Bay, Meeting Room ve Records girişleri.

**Sabotajlar:** **Avert Crash Course** (kritik; Reactor yok; iki tuş takımı Gap Room’da), Communications, Lights (onarım: Gap Room, Viewing Deck veya Cargo Bay), kapılar (kart okutarak açılır). O2 yok.

**Ventler (dört üçlü ağ):**

- Cockpit — Vault — Viewing Deck
- Engine Room — Kitchen — Main Hall
- Gap Room (doğu/batı) — Main Hall
- Cargo Bay — Records — Showers

### 5.5 The Fungle

Mantar ormanlı ada. Toplantı butonu: **Meeting Room**. **Admin paneli yok.** Vitals **Laboratory**’de. Klasik kamera ızgarası yerine **Lookout**’ta dürbün/teleskop güvenliği vardır.

**Odalar (başlıcaları):** Cafeteria, Communications, Dropship, Greenhouse, Jungle, Kitchen, Laboratory, Lookout, Meeting Room, Mining Pit, Reactor, Splash Zone, Storage, The Dorm, Upper Engine, Beach, The Cliffs. (İkincil rehber listeleri; oda sınırları orijinal haritadan kilitlenecek.)

**Sabotajlar:** Reactor Meltdown (iki el okuyucusu), Communications, kapılar, **Mushroom Mixup** (renk/kozmetik karışır, isimler kısa süre gizlenir; yaklaşık 10 sn — süre teyit edilecek).

**Ventler (üç ağ):**

- Kitchen — Jungle
- Reactor — Lookout — The Cliffs
- Beach — Splash Zone — Laboratory

---

## 6. 3D’ye uyarlama notları

Kurallar aynı kalır; değişen yalnızca algı ve kontrol. V1’de şu kararlar önerilir:

**Kamera**  
Saf birinci şahış, cisimleri ve “yanından geçme” ipuçlarını zayıflatır. Saf tepeden bakış ise 3D yatırımı boşa çıkarır. V1 için öneri: omuz üstü / hafif yüksek **üçüncü şahıs**, isteğe bağlı daha yüksek “taktik” açı (orijinale yakın). Ev sahibi veya oyuncu kamera tercihi sonraya bırakılabilir; varsayılan tek ve okunaklı olsun.

**Görüş ve karanlık**  
Orijinal hem mesafe (vision çarpanı) hem duvar arkasını gizleme kullanır. 3D’de: oyuncu çevresinde görüş yarıçapı (karanlık/sis) + gerçek örtülme (occlusion). Crewmate ve Impostor yarıçapları lobi çarpanlarına bağlıdır. Lights sabotajı yalnızca Crewmate yarıçapını sert düşürür. Kameranın bakış açısı, 2D’deki “ekranda görünürlük”ten daha fazla bilgi vermemeli; köşe arkası hâlâ gizli kalmalı.

**Dikey katlar**  
The Airship (ve kısmen diğer haritalar) merdiven, platform ve kat geçişi ister. Vent yolculuğu kat değiştirebilir. Mini harita katları ayırmalı veya kat anahtarı sunmalıdır. Düşme, merdivende cinayet mesafesi ve platform zamanlaması sunucuda net kurallara bağlanır.

**Çarpışma**  
Orijinalde oyuncular birbirinin içinden geçer; kalabalıkta saklanma bunun parçasıdır. V1 sadık kalır: oyuncular birbirini katı engel saymaz, duvar/mobilya sayar. İsteğe bağlı hafif itme, kameraların iç içe geçmesini azaltır ama hareketi kilitlemez.

**Animasyonlar (minimum set)**  
Yürüme, durma, görev etkileşimi, vent gir/çık, cinayet, rapor, acil buton, atılma, kalkan kırılması, Shapeshifter dönüşümü (ortası görünür), Phantom kaybol/görün, Viper erimesi, Noisemaker alarmı, görsel görevler (scan, asteroid, kalkan, çöp). Sahte görev yapan Impostor, görsel görevin başarılı animasyonunu üretemez.

**Arayüz**  
Görev listesi, kişisel harita, Impostor sabotaj haritası, kullan/öldür/rapor/vent/sabotaj düğmeleri, cooldown göstergeleri, sohbet, oylama paneli, Admin, Vitals, kameralar/door log/dürbün, rol simgesi. 3D’de etkileşim “bakış + kullan” veya yaklaşınca bağlam düğmesiyle çalışır; 2D’deki net “kullan alanı” korunmalı, yanlışlıkla yanlış paneli açmamalı.

**Görev minioyunları**  
Aynı mantık (kablolar, kart kaydırma, reaktör, tuş kodu vb.), 3D panel üzerinde. Süre ve başarı koşulları orijinale yakın tutulur.

---

## 7. Online çok oyunculu gereksinimler

### 7.1 Temel

- Ev sahibi oda açar, **oda kodu** paylaşılır; oyuncular internet üzerinden katılır.
- **4–15 oyuncu.** Impostor alt sınırları §4.1’deki gibidir.
- **Sunucu otoritesi:** rol dağıtımı, cinayet, görev tamamlama, sabotaj açma/onarma, vent kullanımı, görüş/ceset raporu, oylar ve kazanma kontrolü sunucuda (veya eşdeğer otorite sürecinde) karara bağlanır. İstemcinin “X’i öldürdüm / tüm görevler bitti” iddiası tek başına geçerli değildir.
- V1 özel odadır; genel lobi listesi gerekmez.

### 7.2 IP gizliliği — ham P2P yok

Oyuncuların ev IP’leri birbirine görünmez. **Ham (direkt) P2P yasaktır.** İki kabul edilen model:

1. **Ayrılmış (dedicated) sunucu:** Her istemci yalnızca sunucuya bağlanır. En temiz gizlilik ve en sağlam otorite.
2. **Relay (röle):** Trafik bir röle hizmetinden geçer; karşı taraf ev IP’sini görmez. Listen-server / ev sahibi-istemci modeli ancak tüm trafik röleden gidiyorsa kabul edilir. Röle tek başına oyun mantığını yönetmez; hile riski dedicated sunucuya göre yüksektir.

NAT’ı delmek için IP değiş tokuşu (STUN ile doğrudan bağlantı, “IP’yi arkadaşa ver” vb.) V1’de yoktur.

**Motor tarafı röle seçenekleri (karar değil, mevcut araçlar):**

- **Unreal Engine 5:** Epic Online Services **P2P Relay** (EOS; hizmetin kendisi ücretsiz, zorunlu röle ile IP gizlenebilir). Steam’de yayınlanırsa **Steam Datagram Relay (SDR)**. Bunlar bağlantı rölesidir, dedicated oyun sunucusu barındırmaz. UE5’in kendi **dedicated server** (headless, `NM_DedicatedServer`) derlemesi vardır; barındırma ayrıca kurulur.
- **Unity:** **Unity Relay** (Multiplayer Services SDK; Lobby ile birlikte). **Photon** Cloud/Relay. Steam’de yine **SDR**. Unity Netcode for GameObjects sunucu otoritesi veya dağıtık otorite sunar. Dedicated sunucu self-host veya üçüncü taraf host ile mümkündür. Unity’nin kendi Multiplay Game Server Hosting desteği 31 Mart 2026’da sona erdi; barındırma artık üçüncü taraflara (eski Multiplay’in yeni işletmecisi, Edgegap vb.) kaydı.

### 7.3 Hile önleme (temel, V1)

- Cinayet: mesafe, görüş, cooldown, hedef durumu, Phantom görünmezliği, GA kalkanı sunucuda.
- Görev ve sabotaj tamamlama sunucuda; istemci yalnızca girdi gönderir.
- Vent ve rol yetileri rol + harita + sabotaj durumuna göre sunucuda.
- Oylar bir kez, yalnızca canlı oyuncudan, yalnızca oylama evresinde.
- Zaman ve rastgelelik (roller, Airship doğuşları, Mixup) sunucuda.
- Anormal hız / teleport reddedilir.

Bu, ticari anti-hile paketi demek değildir; ev IP’sinin gizlenmesi ve sunucu onayının yeterli tabanıdır.

### 7.4 Unreal Engine 5 ve Unity — kısa, tarafsız karşılaştırma

Karar bu belgede verilmez. V1 için motor seçimi ayrıca yapılır.

| Konu | Unreal Engine 5 | Unity |
|---|---|---|
| Yerleşik netcode | İstemci–sunucu; listen server ve dedicated server birinci sınıf | Netcode for GameObjects; sunucu otoritesi veya dağıtık otorite; dedicated mümkün ama barındırma sizin |
| Röle (IP gizleme) | EOS P2P Relay; Steam’de SDR | Unity Relay; Photon; Steam’de SDR |
| Dedicated sunucu | Headless sunucu derlemesi olgun; orkestrasyon ve hosting size ait | Headless mümkün; resmi Multiplay hosting 2026’da çekildi, üçüncü taraf gerekir |
| Maliyet | Motor ücretsiz (güncel royalty/şartlar kontrol edilmeli). EOS lobi, oturum, röle, ses ve anti-hile için ücretsiz; sunucu makinesi ayrıca ücretlidir | Editör ve NGO ücretsiz (güncel Unity plan/şartları kontrol edilmeli). Unity Relay’de küçük işler için resmi ücretsiz katman vardır (duyurulan ölçü: ilk 50 ortalama aylık CCU ve CCU başına 3 GiB/ay bant genişliği). Sunucu barındırma ayrıca |
| Kolaylık | 3D görüntü, aydınlatma ve yerleşik dedicated server güçlü; öğrenme eğrisi daha dik | Orijinal Among Us Unity ile yapılmıştır; küçük ekipte iterasyon genelde daha hızlıdır. Aynı 3D kalite için daha fazla sahne işi gerekebilir |

İki motorda da “sadece ev sahibi açsın, IP’sini paylaşsın” modeli V1 gereksinimini karşılamaz.

---

## 8. V1 kapsamı ve sonraki sürümler

### V1’de olacak

- Classic akış, §3’teki tüm güncel resmi roller, §4 ayarları, beş resmi harita.
- Online 4–15, oda kodu, sunucu otoritesi, ham P2P’siz bağlanma.
- 3D hareket, görüş, vent, cinayet, toplantı, temel kozmetik (renk + basit görünüm).
- Yalnızca özel dağıtım (arkadaş grubu).

### V1’de olmayacak

- Yeni resmi olmayan roller, yeni haritalar, Hide and Seek.
- Herkese açık itch.io / mağaza sayfası (önce §10).
- Zorunlu proximity ses (sonra eklenebilir).
- Satış veya ücretli skin.

### Sonraki sürümler için kısa fikir listesi

Bunlar V1’e girmez; temel oturunca seçilir.

- **Roller:** Bekçi (kısa süreli oda kilidi), Tamirci (sabotajı tek başına hızlandırır), Sahte tanık (toplantıda tek kullanımlık “kanıt” kartı), Korsan yayıncı (kamerayı kısa süre şaşırtır). Hepsi orijinal listeden ayrı, kendi adlarımızla.
- **Haritalar:** Okul kampüsü, gece otobüsü, boğaziçi feribotu, yeraltı sığınağı. Orijinal beşli durur, yenileri eklenir.
- **Skin / kozmetik:** Arkadaş grubuna özel renkler, şapka ve evcil hayvan; ev yapımı, orijinal Among Us asset’i olmadan. Toplantıda ve Shapeshifter kopyasında tutarlı görünmeli.
- **Oynanış:** Proximity ses, gözlemci kamerası, tekrar (replay), kısa “günlük meydan okuma” ayar seti.

---

## 9. Asset notu

Fan yapımı Among Us 3D modelleri, sesleri ve harita kitleri sıkça dolaşır; lisansları birbirinden farklıdır (kişisel kullanım, CC, ticari yasak, “yeniden dağıtma yok” vb.).

- Yayın veya depodan önce her dosyanın lisansına bakılır; izin yoksa eklenmez.
- Kullanılan her varlıkta yazar adı ve kaynak kredilenir.
- Orijinal oyunun paketinden karakter, ses, logo, font veya harita çıkarılmaz ve dağıtılmaz.
- Belirsiz lisanslı model özel denemede kalsa bile arkadaş grubu dışına verilmez.
- itch.io veya benzeri bir sayfa gündeme gelirse hem bu lisanslar hem §10 birlikte bakılır.

---

## 10. Yayın notu

**V1 yalnızca arkadaş grubuna özel dağıtım içindir.** Bu, Innersloth’un kişisel / ticari olmayan kullanıma dair çerçevesine en yakın duran yoldur. “Satışa çıkmayacak” demek, herkese açık bir sayfanın otomatik serbest olduğu anlamına gelmez.

Herkese açık bir itch.io (veya benzeri) yayınından **önce** güncel politikalar yeniden okunur:

- [Fan Creation Policy](https://www.innersloth.com/fan-creation-policy/)
- [Among Us Mod Policy](https://www.innersloth.com/among-us-mod-policy/) (son değişiklik: 30 Temmuz 2026)

**Politikaların bu tarihteki özeti (hukuki tavsiye değildir):**

- Among Us IP’sinin (karakter, isim, söz, sahne, logo, sanat) **kişisel, ticari olmayan** kullanımı örneklerde hoş görülür (fan art, özel etkinlik). Resmi veya lisanslı olduğu ima edilemez. Innersloth kişisel kullanım için lisans vermez; yönergeyi dilediği an değiştirebilir ve kaldırma talep edebilir.
- Fan Creation Policy, fan oyunları ve modlar için Mod Policy’ye yönlendirir. Innersloth, Among Us’ın **port, mod veya devam oyununun** dağıtımı/üretimi için **şu anda lisans başvurusu kabul etmemektedir**.
- Mod Policy, resmi oyuna yapılan **modlar** içindir (mod damgası, feragatname, temel oyunu paketlememek). itch.io, kendi yaptığınız bir **mod** için örnek olarak geçer (ücret “modest” olabilir; oynanış özelliklerini paywall arkasına almak teşvik edilmez).
- Aynı politikada açıkça **yasak** olanlar: “Among Us IP’sini üçüncü taraf oyunlara entegre etmek” (bu politikayla karşılanmayan ayrı bir lisans ister) ve “Among Us’ın yetkisiz klonlarını veya portlarını her türlü şekilde yapmak, satmak, dağıtmak veya sunmak”.

Ultra Us, resmi oyunun üstüne bir mod değil, aynı isimler / roller / haritalar / kurallarla duran **bağımsız bir 3D yeniden yapım**dır. Bu tanım, yukarıdaki “yetkisiz klon veya port” yasağına yakındır. Ücretsiz itch.io sayfası bile kamu dağıtımı sayılır; politika bunu otomatik olarak serbest bırakmaz.

**Dolayısıyla:** V1 özel kalır. Bir gün herkese açık yayın düşünülürse orijinal Among Us isimleri, logosu, karakter görünümü ve harita adları yerine **özgün adlar ve görseller** ciddi biçimde değerlendirilir; gerekirse Innersloth’a (`legal@` politikada verilen iletişim) sorulur. “Fans made, not affiliated with Among Us or Innersloth LLC” feragatnamesi tek başına klon yasağını aşmaz.

Innersloth’un resmi 3D/VR ürünleri de vardır; kamu sayfasında “resmi 3D Among Us” izlenimi yaratılmaz.

---

*Ultra Us resmi bir Innersloth ürünü değildir. Among Us, Innersloth LLC’nin ticari markasıdır.*
