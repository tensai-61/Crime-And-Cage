// Crime and Cage v0.0.2: 14 gorev (Muammer'in final ekranlari, crime-and-cage-assets/tasks/tasks.json).
// Her ekran boyali "baslangic durumu"nu gosterir; oyuncu kalan adimlari yapar. Istemci cozumu (answer) gonderir,
// SUNUCU check() ile dogrular (ayrica sure ve mesafe). Ayni dosya istemci + sunucu + testlerde kullanilir.
export type TaskKind = 'common' | 'long' | 'short';
export interface TaskDef {
  id: string; num: number; file: string; room: string; kind: TaskKind; minMs: number; visual: boolean;
  title: { tr: string; en: string }; hint: { tr: string; en: string };
  /** sunucu dogrulamasi: istemcinin gonderdigi cozum gecerli mi */
  check(a: unknown): boolean;
  /** dogru cozum ornegi (testler ve botlar icin) */
  solve(): unknown;
}
const arr = (a: unknown): unknown[] | null => Array.isArray(a) && a.length <= 32 ? a : null;
const num = (a: unknown, k: string): number | null => { if (!a || typeof a !== 'object') return null; const v = (a as Record<string, unknown>)[k]; return typeof v === 'number' && Number.isFinite(v) ? v : null; };
const sameSet = (a: unknown, want: string[]) => { const x = arr(a); return !!x && x.length === want.length && x.every(v => typeof v === 'string') && new Set(x).size === x.length && want.every(w => x.includes(w)); };
const samePairs = (a: unknown, want: [string, string][]) => { const x = arr(a); if (!x || x.length !== want.length) return false;
  const ok = x.map(p => Array.isArray(p) && p.length === 2 ? `${p[0]}>${p[1]}` : ''); return new Set(ok).size === ok.length && want.every(([l, r]) => ok.includes(`${l}>${r}`)); };
/** Kasa: odenecek kalan tutar ve kullanilabilir bozuk paralar (ekranda 18 ₺, tepside 10 ₺). */
export const CASH_COINS: Record<string, number> = { 'coin-5a': 5, 'coin-5b': 5, 'coin-1a': 1, 'coin-1b': 1, 'coin-1c': 1 };
export const CASH_LEFT = 8;
export const CAM_ZONE: [number, number] = [0.72, 0.98]; // v4 panel yesil bolge (tasks.json green-zone.range)

const D = (id: string, num: number, room: string, kind: TaskKind, minMs: number, visual: boolean, tr: string, en: string, htr: string, hen: string, check: (a: unknown) => boolean, solve: () => unknown): TaskDef =>
  ({ id, num, file: `${String(num).padStart(2, '0')}-${id === 'tractor-repair' ? 'tractor-bolts' : id}`, room, kind, minMs, visual, title: { tr, en }, hint: { tr: htr, en: hen }, check, solve });

export const TASKS: TaskDef[] = [
  D('kitchen-stove', 1, 'Yemek Salonu', 'short', 1200, false, 'Ocak', 'Stove', 'Malzemeleri gösterilen sırayla tencereye at.', 'Drop the ingredients into the pot in the order shown.',
    a => { const x = arr(a); return !!x && x.length === 2 && x[0] === 'havuc' && x[1] === 'patates'; }, () => ['havuc', 'patates']),
  D('medical-scanner', 2, 'Sağlık Odası', 'long', 10000, true, 'Tarayıcı', 'Scanner', 'Tarayıcıda 10 saniye dur.', 'Stand in the scanner for 10 seconds.',
    a => a === 'scan', () => 'scan'),
  D('camera-monitors', 3, 'Kamera Odası', 'short', 800, false, 'Sinyal', 'Signal', 'Sinyal çubuğunu yeşil bölgede durdur.', 'Stop the signal bar inside the green zone.',
    a => { const v = num(a, 'v'); return v !== null && v >= CAM_ZONE[0] && v <= CAM_ZONE[1]; }, () => ({ v: 0.85 })),
  D('fuse-box', 4, 'Kiler', 'common', 900, false, 'Sigorta Kutusu', 'Fuse Box', 'Atmış sigortaları bulup kaldır.', 'Find the tripped fuses and flip them up.',
    a => sameSet(a, ['A1', 'B3']), () => ['A1', 'B3']),
  D('water-pump', 5, 'Havuz', 'long', 3000, false, 'Su Pompası', 'Water Pump', 'Kolu basılı tut, suyu çizgiye kadar doldur.', 'Hold the lever until the water reaches the line.',
    a => { const v = num(a, 'fill'); return v !== null && v >= 0.75 && v <= 1.01; }, () => ({ fill: 0.75 })),
  D('tractor-repair', 6, 'Traktör Hangarı', 'short', 1500, false, 'Cıvata Sıkma', 'Tighten Bolts', 'Gevşek cıvataları çevirerek sık.', 'Turn the loose bolts until they are tight.',
    a => { const b2 = num(a, 'bolt-2'), b4 = num(a, 'bolt-4'); return b2 !== null && b4 !== null && b2 >= 360 && b4 >= 360; }, () => ({ 'bolt-2': 360, 'bolt-4': 360 })),
  D('egg-basket', 7, 'Kümesler', 'short', 1200, false, 'Yumurta Toplama', 'Egg Basket', 'Yumurtaları folluklardan sepete sürükle.', 'Drag the eggs from the nests into the basket.',
    a => sameSet(a, ['egg-nest1-1', 'egg-nest1-2', 'egg-nest2-1']), () => ['egg-nest1-1', 'egg-nest1-2', 'egg-nest2-1']),
  D('feed-machine', 8, 'Kümesler', 'short', 2000, false, 'Yem Makinesi', 'Feed Machine', 'Yem çuvalını huniye boşalt.', 'Empty the feed sack into the hopper.',
    a => { const v = num(a, 'pour'); return v !== null && v >= 1 && v <= 1.01; }, () => ({ pour: 1 })),
  D('wiring-panel', 9, 'Giriş', 'common', 900, false, 'Kablo Panosu', 'Wiring Panel', 'Aynı renkteki kabloları birleştir.', 'Connect the wires of the same colour.',
    a => samePairs(a, [['kirmizi', 'kirmizi'], ['yesil', 'yesil']]), () => [['kirmizi', 'kirmizi'], ['yesil', 'yesil']]),
  D('cash-register', 10, 'Gişe', 'short', 1200, false, 'Kasa', 'Cash Register', 'Ekrandaki tutarı paralarla tam olarak öde.', 'Pay the exact amount shown with the coins.',
    a => { const x = arr(a); return !!x && new Set(x).size === x.length && x.every(c => typeof c === 'string' && c in CASH_COINS) && x.reduce((s: number, c) => s + CASH_COINS[c as string], 0) === CASH_LEFT; },
    () => ['coin-5a', 'coin-1a', 'coin-1b', 'coin-1c']),
  D('scarecrow', 11, 'Tarla', 'long', 2500, true, 'Korkuluk', 'Scarecrow', 'Devrilmiş korkuluğu kaldırıp dik konuma getir.', 'Lift the fallen scarecrow until it stands upright.',
    a => { const v = num(a, 'angle'); return v !== null && Math.abs(v) <= 6; }, () => ({ angle: 0 })),
  D('trophy-polish', 12, 'Kupa Odası', 'long', 2500, true, 'Kupa Parlatma', 'Trophy Polish', 'Kupayı bezle ovarak parlat.', 'Rub the trophy with the cloth until it shines.',
    a => { const v = num(a, 'shine'); return v !== null && v >= 1 && v <= 1.01; }, () => ({ shine: 1 })),
  D('hay-bales', 13, 'Depo', 'short', 900, false, 'Saman Balyası', 'Hay Bales', 'Balyaları rafa boyuna göre diz.', 'Stack the hay bales on the shelf by size.',
    a => samePairs(a, [['bale-buyuk', 'slot-buyuk']]), () => [['bale-buyuk', 'slot-buyuk']]),
  D('market-shelves', 14, 'Market', 'short', 1200, false, 'Raf Düzeni', 'Market Shelves', 'Ürünleri doğru etiketli rafa sürükle.', 'Drag each product onto the matching shelf.',
    a => samePairs(a, [['product-veg', 'shelf-sebze'], ['product-fruit', 'shelf-meyve']]), () => [['product-veg', 'shelf-sebze'], ['product-fruit', 'shelf-meyve']]),
];
export const taskDef = (id: string) => TASKS.find(t => t.id === id);
