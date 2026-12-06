// Surum bilgisinin TEK kaynagi. Her guncellemede son haneyi artir (0.0.1 -> 0.0.2) ve NOTES'un basina yeni girdi ekle.
// package.json, desktop/package.json ve exe adi (CrimeAndCage-v<surum>.exe) buradan turetilir / test ile eslesmesi denetlenir.
export interface ReleaseNote { version: string; /** ayni surumun bolumu: v0.0.5 (1), v0.0.5 (2) */ part?: number; date: string; tr: string[]; en: string[]; }
export const NOTES: ReleaseNote[] = [
  {
    version: '0.0.5', part: 2, date: '2026-12-06',
    tr: [
      'Ayarlar: bilgilendirme yazısı kaldırıldı; yeni "Rol Bilgisi" düğmesi oyundaki her rolü kısaca anlatır.',
      'Admin hesabı: Saman hep 999.999, alışverişte azalmaz (sunucuda; şifre depoda yalnızca hash olarak tutulur).',
      'Yeni harita çizimi (Muammer, map-v4): alçak 3/4 bakış, karakter boyuna göre ölçeklenmiş 120 eşya, duvar yüzleri yürünen zemini örtmüyor. Eşyalar ve karakterler ayak çizgisine göre sıralanıyor: dolabın arkasındaki tavuk arkada kalır. Taburelere takılınmaz.',
      'Görev ekranları v4: haritanın üstünde çerçeveli panel; arkada oyun %35 karartılmış olarak görünmeye devam eder. Dokunma alanları yeni çizimlere göre.',
      '10 nokta eşyaların yanına taşındı (kamera, kupa, kasa, market rafları, iletişim, yem makinesi, sağlık tarayıcısı, korkuluk, saman balyaları, toplantı zili masanın önünde); hepsine oyuncular ve botlar ulaşabiliyor.',
      'Bir hesap aynı anda iki odada oynayamaz (ödül bir kez). Botların yol bulması daha hafif.',
      'Admin hesabı seviye 999; tüm kostümler, eşyalar, isimlikler, rozet kademeleri, küpler ve seviye ödülleri açık (sunucuda, yeni eşyalar da otomatik). Lobide ve oyunda adının üstünde kırmızı "ADMIN" rozeti herkese görünür.',
    ],
    en: [
      'Settings: the info text is gone; a new "Role Info" button briefly explains every role in the game.',
      'Admin account: Saman is always 999,999 and never goes down when buying (server-side; the password is stored only as a hash).',
      'New map art (Muammer, map-v4): lower 3/4 view, 120 props scaled to the characters, wall faces never cover walkable floor. Props and characters are sorted by foot line: a chicken behind a cabinet stays behind it. Stools no longer block you.',
      'Task screens v4: a framed panel over the map; the game stays visible behind a 35% dim. Touch areas match the new art.',
      '10 points moved next to their objects (camera, trophy, register, market shelves, comms, feed machine, health scanner, scarecrow, hay bales, meeting bell in front of the table); players and bots can reach all of them.',
      'One account can no longer play in two rooms at once (rewards once). Lighter bot pathfinding.',
      'Admin account is level 999 and owns every costume, item, nameplate, badge tier, cube and level reward (server-side; new items included automatically). A red "ADMIN" badge above its name is visible to everyone in the lobby and in game.',
    ],
  },
  {
    version: '0.0.5', part: 1, date: '2026-12-06',
    tr: [
      'Hesaplar: Ayarlar > Hesap Oluştur / Giriş Yap. Kayıttan sonra e-postana 6 haneli doğrulama kodu gelir; "Şifremi unuttum" ile kodla şifre sıfırlanır. Hesapsız oyuncular "Anonymous" görünür; kostüm, takma ad, Saman ve market için giriş gerekir.',
      'Market (menüde): Saman ile alınan paketler (tüm eşyalar bir kerede) ve temalı küpler. Küpün kilidini Saman ile açarsın; aktif seçtiğin küp her maçta kendi puanını kazanır (100, galibiyette +50) ve küpün eşyalarını o puanla istediğin sırayla alırsın. Gerçek para yok; Saman, küp puanları ve eşyalar hesabında, sunucuda.',
      'Saman + Seviye: her çevrim içi maç 50 Saman, galibiyet +15, görev başına +1 (en çok 10). XP: 100, galibiyet +50, görev başına +10; her seviye biraz daha fazla XP ister. Seviye atladığın maçta Saman 2 katı. Her 25 seviyede özel eşyalar otomatik açılır. Seviyen adının yanında görünür. Antrenman/LAN ve hesapsız oyun ödül vermez.',
      'Lobide renk, kostüm (şapka, kıyafet, desen…) ve takma ad değiştirilebilir; sunucu rengin boş olduğunu ve eşyanın sende olduğunu denetler.',
      'Harita: Muammer\'in yeni eşyalarıyla güncellenmiş karolar; boyalı eşyalar (zil, kuyular, tezgâhlar, banklar, çardak, ağaç gövdeleri, balyalar, çitler…) artık katı; ventler boyalı ızgaraların üstünde, vent 2 tam yerinde.',
      'Oyun sonu: son olaydan sonra kısa bekleme, ekran yavaşça kararır, ardından Zafer/Yenilgi ekranı yavaşça belirir (herkeste aynı anda).',
    ],
    en: [
      'Accounts: Settings > Create Account / Log In. After signing up you get a 6-digit verification code by email; "Forgot password" resets it with a code. Players without an account show as "Anonymous"; costumes, nickname, Saman and the market need an account.',
      'Market (in the menu): bundles bought with Saman (all items at once) and themed cubes. Unlock a cube with Saman; the cube you set as active earns its own points every match (100, +50 on a win) and you buy that cube\'s items with those points in any order. No real money; Saman, cube points and items live on your account on the server.',
      'Saman + Level: every online match gives 50 Saman, +15 for a win, +1 per task (max 10). XP: 100, +50 for a win, +10 per task; each level needs a bit more XP. Saman is doubled in the match you level up. Special items unlock every 25 levels. Your level shows next to your name. Training/LAN and playing without an account give no rewards.',
      'In the lobby you can change colour, costume (hat, outfit, pattern…) and nickname; the server checks the colour is free and that you own the item.',
      'Map: tiles updated with Muammer\'s new props; painted props (bell, wells, stalls, benches, gazebo, tree trunks, hay rolls, fences…) are now solid; vents sit on their painted grates, vent 2 exactly in place.',
      'Game end: a short pause after the final event, the screen slowly fades to black, then the Victory/Defeat screen fades in (in sync for everyone).',
    ],
  },
  {
    version: '0.0.4', date: '2026-12-03',
    tr: [
      'Traktör Hangarı düzeltildi: boyalı haritadaki traktörün içinden geçilemiyor (kabin, kaput ve tekerler katı). Görüş traktörün üstünden geçiyor.',
      'Muammer\'in düzeltilmiş hangar çizimi: traktör küçültülüp kapıdan uzaklaştırıldı; kapıdan geniş bir yol var, traktörün tamamı katı.',
      'Daha doğal hareket: kısa hızlanma/yavaşlama (~0,15 sn), daha yumuşak dönüş, yürüme animasyonu hıza bağlı. Atılma ekranında evcil hayvan artık gösterilmiyor.',
      'Ceset bildirilince herkese aynı anda kocaman "DEAD BODY REPORTED" ekranı (bildiren ve cesedin rengiyle), acil durum düğmesine basılınca "EMERGENCY MEETING" ekranı çıkıyor; ardından toplantı başlıyor.',
      'Toplantı sohbeti: en yeni mesaj en üstte, yeni mesaj üstten kayarak geliyor; yazma kutusu üstte.',
    ],
    en: [
      'Tractor Hangar fixed: you can no longer walk through the tractor on the painted map. Vision still passes over the tractor.',
      'Muammer\'s fixed hangar art: the tractor is smaller and moved away from the door; there is a wide path from the door and the whole tractor is solid.',
      'More natural movement: short acceleration/deceleration (~0.15 s), smoother turning, walk animation follows speed. Pets are no longer shown on the ejection screen.',
      'When a body is reported everyone sees a big "DEAD BODY REPORTED" screen at the same time (with the reporter and the body colour); pressing the emergency button shows "EMERGENCY MEETING"; then the meeting starts.',
      'Meeting chat: newest message on top, new messages slide in at the top; the input box is at the top.',
    ],
  },
  {
    version: '0.0.3', date: '2026-12-03',
    tr: [
      'Açılış introsu artık tam sürüm (Unreal kartı dahil) ve geçilemez: dokunmak/tıklamak/tuş ile atlanmaz. Yalnızca ilk açılışta oynar; Ayarlar\'daki "İntroyu izle" düğmesi kaldırıldı. Web\'de ses için "Dokun / Başla" ekranı duruyor.',
      'Ekrandaki bilgi/ipucu yazıları kaldırıldı (görev ekranındaki ? ipucu, lobi "Değiştirmek için dokun", toplantı sohbet ipucu, menü notları).',
      'Rol gösterimi: tarafının (Tavuk/Horoz/Civciv) yanında artık kendi özel rolün de yazar (ör. "Rolün: Ninja"). Bunu yalnızca sen görürsün.',
      'Rol ayarları: host bir tarafta slot sayısından fazla özel rol açabilir; oyun başında her slota açık rollerden biri rastgele düşer.',
      'Daha doğal hareket: yön değişirken karakter anında ters dönmez, yumuşakça döner ve hafifçe ezilir; adım hızı gerçek hıza bağlı; yürürken hafif zıplama.',
      'Kostüm seçici: her kostümün tavuk üzerinde görseli var; seçili olan yeşil çerçeve ve ✓ ile belli.',
      'Yeni: Oyna > Antrenman. Botlara karşı tek başına, internetsiz oyna (web ve exe). Botlar haritada gezer, görev yapar; horoz botlar öldürür, sabotaj verir, vent kullanır; botlar ceset bildirir ve oy verir.',
      'Oylama ekranı Muammer\'in yeni ahır/tahta pano arka planı ve tahta düğmesiyle.',
      'Harita: Muammer\'in boyalı yeni çiftlik haritası, tam çözünürlükte (7680x4320) karolar hâlinde; yalnızca ekrandaki parçalar çizilir, mobil ve düşük çözünürlüklü ekranlar hafif sürümü yükler. Odalar, duvarlar, ventler ve görev yerleri aynı.',
      'Lobi kurulunca tüm süreler ve rol sayıları 0\'dan başlar; host tek tek ayarlar.',
      'Mobilde toplantı sohbetine yazarken klavye yatay ekranı bozmaz (yan çevir uyarısı çıkmaz, ekran küçülmez).',
      'Host oyundan çıkarsa veya koparsa, yeni host ondan sonra ilk katılan oyuncu olur (oyun bitince lobide de).',
    ],
    en: [
      'The opening intro is now the full version (with the Unreal card) and cannot be skipped by tap, click or key. It plays only on first launch; the "Watch intro" button in Settings was removed. The web "Tap / Start" audio screen stays.',
      'On-screen info/hint texts were removed (task-screen ? hint, lobby "tap to change", meeting chat hint, menu notes).',
      'Role reveal: besides your side (Hen/Rooster/Chick), your own special role is shown too (e.g. "Your role: Ninja"). Only you see it.',
      'Role settings: the host can enable more special roles than a side has slots; at game start each slot gets a random one of the enabled roles.',
      'More natural movement: characters no longer flip instantly when turning, they ease around with a slight squash; step speed follows actual speed; slight bob while walking.',
      'Costume picker: every costume has a picture on a hen; the selected one has a green frame and a ✓.',
      'New: Play > Training. Play alone against bots, offline (web and exe). Bots walk the map and do tasks; rooster bots kill, sabotage and vent; bots report bodies and vote.',
      'Voting screen uses Muammer\'s new barn/wooden board background and wooden button.',
      'Map: Muammer\'s new painted farm map at full resolution (7680x4320) as tiles; only on-screen parts are drawn, mobile and low-resolution screens load a lighter version. Rooms, walls, vents and task spots are unchanged.',
      'When a lobby is created all timers and role counts start at 0; the host sets them one by one.',
      'On mobile, typing in meeting chat no longer breaks landscape (no rotate warning, no shrinking).',
      'If the host leaves or disconnects, the new host is the first player who joined after them (also in the lobby after the game).',
    ],
  },
  {
    version: '0.0.2', date: '2026-12-03',
    tr: [
      '14 yeni görev ekranı (Ocak, Tarayıcı, Sinyal, Sigorta Kutusu, Su Pompası, Cıvata Sıkma, Yumurta Toplama, Yem Makinesi, Kablo Panosu, Kasa, Korkuluk, Kupa Parlatma, Saman Balyası, Raf Düzeni). Sol üstteki ? isteğe bağlı ipucunu gösterir. Görev tamamlamayı sunucu doğrular; ölü tavuklar görev yapmaya devam edebilir.',
      'Yeni boyalı HD karakterler: her oyuncu kendi renginde, 4 kareli yürüme, hayalet ve ceset. Kostümler gövdeye oturur; şapka takılınca ibik gizlenir. Oyun sırasında herkes aynı tavuk görünümündedir (horoz kaşları ve küçük civciv yalnızca rol ve kazanma ekranlarında).',
      'Ana menü Muammer\'in katmanlarıyla yeniden yapıldı: HD arka plan, şeffaf logo, ahşap düğmeler, Baloo 2 yazı tipi. Menüdeki karakterlerin rengi artık senin renginle çakışmıyor.',
      'Açılış introsu: oyun ilk açıldığında oynar; dokunarak veya bir tuşla geçilir. Ayarlar > İntroyu izle ile tekrar izlenir.',
      'Görüntü netliği: yüksek çözünürlüklü ekranlarda bulanıklık giderildi (2560 sınırı kaldırıldı, piksel yoğunluğuna göre çizim, yüksek kaliteli ölçekleme, harita JPEG yerine yüksek kaliteli WebP).',
    ],
    en: [
      '14 new task screens (Stove, Scanner, Signal, Fuse Box, Water Pump, Tighten Bolts, Egg Basket, Feed Machine, Wiring Panel, Cash Register, Scarecrow, Trophy Polish, Hay Bales, Market Shelves). The ? at the top left shows an optional hint. The server checks every completed task; dead hens can keep doing tasks.',
      'New painted HD characters: each player in their own colour, 4-frame walk, ghost and corpse. Costumes sit on the body; the comb hides under hats. During play everyone looks like the same hen (rooster brows and the small chick appear only on the role and win screens).',
      'Main menu rebuilt from Muammer\'s layers: HD background, transparent logo, wooden buttons, Baloo 2 font. The menu characters no longer share your colour.',
      'Opening intro: plays on first launch; tap or press any key to skip. Watch it again from Settings > Watch intro.',
      'Sharper display: no more blur on high-resolution screens (2560 cap removed, devicePixelRatio-aware drawing, high-quality scaling, the map ships as high-quality WebP instead of JPEG).',
    ],
  },
  {
    version: '0.0.1', date: '2026-11-29',
    tr: [
      'Yeni karakterler: yuvarlak, tombul, tüylü tavuk, horoz ve civcivler (kırmızı ibik, turuncu gaga ve ayaklar, iri siyah gözler). Her oyuncu kendi renginde; kostümler gövdenin üstüne giyilir. Eski robot karakterler tamamen kaldırıldı.',
      'Yeni ana menü: çiftlik avlusu ve kırmızı ahır, ahşap kafesli CRIME AND CAGE logosu, karakterlerin üstünde ahşap isim tabelaları, KOD ve oyuncu sayısı, Kostüm, EN/TR, Ayarlar ve yeşil BAŞLAT.',
      'Lobi de çiftlik avlusunda; oda kodu ve oyuncu sayısı sağ üstte.',
      'Sürüm numarası ana menüde; bu Sürüm Notları ekranı eklendi.',
      'Önceki sürümden gelenler: 16 rol yeteneği ve rol ekranları, oylama (çan çağıranın kartında, tekrarsız renkler), renkli cesetler (kemik ve tüy efekti), 18 ses, 6 yuvalı kostüm ve profil, EN/TR dil, Başlat menüsünün 4 seçeneği (Kod gir, Lobi bul, Lobi oluştur, Local), sabotajlar ve Windows exe.',
    ],
    en: [
      'New characters: round, chubby, fluffy hens, roosters and chicks (red comb, orange beak and feet, big black eyes). Every player has their own colour; costumes are worn on top of the body. The old robot characters are gone.',
      'New main menu: farmyard with the red barn, wooden caged CRIME AND CAGE logo, wooden name signs above the characters, CODE and player count, Customize, EN/TR, Settings and a green START.',
      'The lobby is in the farmyard too; room code and player count top-right.',
      'Version number on the main menu; this Release Notes screen.',
      'Carried over: 16 role abilities and role screens, voting (bell on the caller\'s card, unique colours), coloured corpses (bone and feather effects), 18 sounds, 6-slot costumes and profile, EN/TR, the 4 Start options (Enter code, Find lobby, Create lobby, Local), sabotages and the Windows exe.',
    ],
  },
];
export const VERSION = NOTES[0].version;
export const VERSION_LABEL = `v${VERSION}`;
