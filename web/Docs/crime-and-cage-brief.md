# Crime and Cage — Brief (Muammer, Zeyd onaylı; özel, paylaşılmaz)

OYUN: Crime and Cage. 2D tarayıcı oyunu, 36b2fc2 commit'inden devam (TS + Canvas client, Node WS server). Oyuncu sayısı en az 5, en fazla 20.
TARAFLAR: Tavuk (iyi), Horoz (kötü), Civciv (tarafsız, her civciv tek başına kazanır). Herkes AYNI karakter: tombul, yuvarlak bir tavuk-civciv karışımı. Taraf görünüşten anlaşılmaz, sadece renk ve aksesuar fark eder. Ölü horozun cesedi kemiksiz, tavuk ve civcivinki kemikli.
DİL: İngilizce ve Türkçe. Menüden seçilsin, bütün metinler bir dil dosyasından gelsin.
RENKLER (25, renk adı oyuncu adının altında yazar): Kırmızı, Mavi, Yeşil, Pembe, Mor, Siyah, Beyaz, Lacivert, Koyu Gri, Gri, Dorte Green, Mercan, Kahverengi, Turkuaz, Bordo, Fıstık Yeşili, Rainbow (sabit gökkuşağı çizgileri, animasyonsuz), Krem (sarımsı), Sarı, Turuncu, Açık Mavi, Eflatun, Olive, Benekli (siyah-beyaz inek deseni), Ayna (metalik krom).
ÖLÜLER: kimin horoz olduğunu göremez, 2 kat hızlıdır, duvardan geçer, yaşayanlara görünmez, sınırsız ve sadece ölülere açık bir chati vardır.

TAVUK ROLLERİ:
- Ventilation Technician: vente girer (cd en az 5 sn). "Vent Temizle" butonu o ventteki herkesi dışarı atar, vent boşsa yetenek boşa gider (cd en az 10 sn). Atılan Engineer ile atılan horoz aynı görünür.
- Engineer: vente girer (cd en az 5 sn). Ventte kalma süresini host seçer: 5, 10, 15, 30, 60 sn ya da sınırsız.
- Doctor: Scientist gibi canlı/ölü paneli. Pil başlangıcını host 10, 30 ya da 60 sn seçer, her görev başlangıcın %25'i kadar ekler.
- Security Guard: haritaya kamera koyar. Kamera sayısını host 2 ile 6 arasında seçer, sınır dolunca en eski kamera kalkar. Koyma cd sabit 10 sn. Kameraları panelden süre sınırı olmadan izler.
- Police: kill butonu var, cd yok. Horozu vurursa horoz ölür ve vurmaya devam edebilir. Tavuk ya da civciv vurursa vurulan ÖLMEZ, polis ölür. Bu ölüm otomatik raporlanır ve herkese şu yazı çıkar: "Polis rolündeki [ad] tarafından vurulan [ad] horoz değildir."
- Phenomenon: horoz tarafından öldürülünce diğer oyuncuların ekranında öldüğü yönü gösteren bir ok çıkar. Horozlar oku göremez, ölüler görebilir. Okun süresini host 3, 4 ya da 5 sn seçer.
- Saboteador: sabotajları uzaktan düzeltir, cd'yi host 30, 45 ya da 60 sn seçer.
- Angel: öldükten sonra yaşayan bir oyuncuya kalkan verir. Kalkan süresini host 15, 30 ya da 45 sn, cd'yi 30, 45 ya da 60 sn seçer. Kalkanlı oyuncuya gelen kill boşa gider, bunu sadece saldıran horoz ve Angel görür, horozun kill cd'si de sıfırlanır.
- Sherlock Holmes: bir cesette Report yerine Research'e basabilir (cd yok, sadece cesette çalışır). Basınca katil horozun ayak izleri görünür. Takip süresini host 15, 20 ya da 45 sn seçer. İzi sürüp horozu bulursa katili öğrenir. Research'teki ceset raporlanamaz, süre bitince otomatik raporlanır.
- Adaptable: horoz onu öldürünce ölmez ve ceset bırakmaz, rolsüz bir horoza dönüşür. Bunu bütün horozlar görür, tavuklar ve civcivler görmez.

HOROZ ROLLERİ:
- Bomber: normal kill yok. Tavuk ya da civcivlerin üstüne gizlice bomba koyar (odalara koyamaz), aynı anda 1 ile 3 arası bomba. Koyma cd'sini host 20, 30, 45 ya da 60 sn seçer. Bombalı kişiler Scientist tarzı bir panelde listelenir. Explosion butonuna basınca 1,5 sn sonra bombalı herkes ölür. Rapor ya da toplantı olursa bombalar silinir.
- Ghost: görünmez olur. Görünmezken vente girebilir, kill alabilir ve 2 kat hızlıdır. Kill alınca görünmezlik biter. Cd'yi host 5, 15 ya da 30 sn, süreyi 15 ya da 30 sn seçer.
- Gravedigger: kill alabilir, "Yok Et" ve "Taşı" butonları var. Taşınırken ceset başkalarına görünmez. Kill, Yok Et ve Taşı aynı cd'yi paylaşır, birini kullanınca hepsi sıfırlanır.
- Ninja: 5 sn görünmezlik (cd 20 sn). İleri atılma (cd 3 sn), atılırken gören horoz olduğunu anlar. Çoklu kill: yakınındaki 2 ya da 3 kişiyi aynı anda öldürür, sayıyı host seçer. Testte fazla güçlü çıkarsa nerf'lenecek.
- Chameleon: başka bir oyuncunun kılığına girer. Süreyi host 5, 10, 15, 30, 60 sn ya da sınırsız, cd'yi 5, 10, 15 ya da 30 sn seçer. Kılıktayken kill alıp vente girebilir, kılık düşmez.
- Souler: atılana kadar normal horozdur. İlk atılışta ölmez, bir tavuğun kılığına girer. O tavuk ölüm animasyonuyla ölür, cesedi düşmez. Souler o kılıkta kalır, ikinci kez atılırsa tamamen ölür.
- Custodian: haritada yeni vent açar, açtığı vent en yakın vente bağlanır ve normal vent sayılır. Oyun başına en fazla 15 vent, cd'yi host 15, 30 ya da 45 sn seçer.

CİVCİV ROLLERİ:
- Psychopath: tavuk ve horozlara geçici körlük (cd en az 20 sn) ve %15 yavaşlatma (cd en az 15 sn) verir. Oylamayla atılırsa kazanır, bir horoz öldürürse kaybeder.
- Symbiote: "Hastala" butonu (cd sabit 5 sn). Hastalanan fark etmez, sadece Symbiote'un ekranında "hapşu" sesi çıkar. Aynı turda yaşayan herkesi hastalırsa kazanır, toplantı ya da rapor olursa hastalık sıfırlanır. Oylamayla atılırsa kaybeder.
- Faker: sahte ceset bırakır (cd sabit 30 sn) ve sahte sabotaj başlatır (cd normal sabotaj kadar, yaklaşık 10 sn). Sahte cesedi raporlayan bir sonraki tur %15 yavaşlar. 10 yavaşlatmaya ulaşınca kazanır, sahte sabotaj bu sayıya dahil değil.

KURALLAR: Bütün görseller (karakter, renk maskesi, aksesuar, buton, ikon, tile) tek bir asset klasöründen ve manifest'ten yüklensin, dosya değiştirilerek değiştirilebilsin. Sadece orijinal ya da CC0 asset kullan, Innersloth veya Goose Goose Duck asset'i yok. Host ayarları lobi menüsünde. Harita sonra kararlaştırılacak, şimdilik Orbi İstasyonu yer tutucu olarak kalsın.
Yarım build Zeyd'e gitmeyecek: önce Halis test etsin, sonra Zeyd'e tek ve oynanabilir bir link verilsin.
