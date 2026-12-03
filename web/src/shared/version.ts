// Surum bilgisinin TEK kaynagi. Her guncellemede son haneyi artir (0.0.1 -> 0.0.2) ve NOTES'un basina yeni girdi ekle.
// package.json, desktop/package.json ve exe adi (CrimeAndCage-v<surum>.exe) buradan turetilir / test ile eslesmesi denetlenir.
export interface ReleaseNote { version: string; date: string; tr: string[]; en: string[]; }
export const NOTES: ReleaseNote[] = [
  {
    version: '0.0.3', date: '2026-12-03',
    tr: [
      'Açılış introsu artık tam sürüm (Unreal kartı dahil) ve geçilemez: dokunmak/tıklamak/tuş ile atlanmaz. Yalnızca ilk açılışta oynar; Ayarlar\'daki "İntroyu izle" düğmesi kaldırıldı. Web\'de ses için "Dokun / Başla" ekranı duruyor.',
      'Ekrandaki bilgi/ipucu yazıları kaldırıldı (görev ekranındaki ? ipucu, lobi "Değiştirmek için dokun", toplantı sohbet ipucu, menü notları).',
      'Rol gösterimi: tarafının (Tavuk/Horoz/Civciv) yanında artık kendi özel rolün de yazar (ör. "Rolün: Ninja"). Bunu yalnızca sen görürsün.',
      'Rol ayarları: host bir tarafta slot sayısından fazla özel rol açabilir; oyun başında her slota açık rollerden biri rastgele düşer.',
      'Daha doğal hareket: yön değişirken karakter anında ters dönmez, yumuşakça döner ve hafifçe ezilir; adım hızı gerçek hıza bağlı; yürürken hafif zıplama.',
    ],
    en: [
      'The opening intro is now the full version (with the Unreal card) and cannot be skipped by tap, click or key. It plays only on first launch; the "Watch intro" button in Settings was removed. The web "Tap / Start" audio screen stays.',
      'On-screen info/hint texts were removed (task-screen ? hint, lobby "tap to change", meeting chat hint, menu notes).',
      'Role reveal: besides your side (Hen/Rooster/Chick), your own special role is shown too (e.g. "Your role: Ninja"). Only you see it.',
      'Role settings: the host can enable more special roles than a side has slots; at game start each slot gets a random one of the enabled roles.',
      'More natural movement: characters no longer flip instantly when turning, they ease around with a slight squash; step speed follows actual speed; slight bob while walking.',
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
