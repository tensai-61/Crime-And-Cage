// Surum bilgisinin TEK kaynagi. Her guncellemede son haneyi artir (0.0.1 -> 0.0.2) ve NOTES'un basina yeni girdi ekle.
// package.json, desktop/package.json ve exe adi (CrimeAndCage-v<surum>.exe) buradan turetilir / test ile eslesmesi denetlenir.
export interface ReleaseNote { version: string; date: string; tr: string[]; en: string[]; }
export const NOTES: ReleaseNote[] = [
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
