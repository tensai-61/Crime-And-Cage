// "Çiftlik" haritasi (Crime and Cage) isaret verisi. Kaynak: crime-and-cage-assets/map/farm-map-markers.json
// (2560x1440 izlenmis PNG piksel koordinatlari). Dunya birimi = piksel x FARM_SCALE.
// Harita tanimi: maps/farm.ts (izgara carpismasi farm-gen.ts).
// Gorsel katmanlar (Hami) manifest uzerinden gelecek: map.farm.* sprite adlari.
export const FARM_PX = { w: 2560, h: 1440 };
export const FARM_SCALE = 3;
export const farmW = (px: number) => Math.round(px * FARM_SCALE);

export const FARM_AREAS = [
  'Giriş', 'Kiler', 'Kamera Odası', 'Kupa Odası', 'Sağlık Odası', 'Yemek Salonu', 'Banyolar', // Ev
  'Havuz', 'Tarla', 'Köprü (yatay)', 'Köprü (dikey)', 'Gişe', 'Depo', 'Kümes 2', 'Çardak', 'Çiftlik', 'Traktör Hangarı',
  'Patika', 'Kümesler', 'Market', 'Büyük Çimenlik',
  'Kiler–Kupa Odası', // kapi sabotaji: Kiler ile Kupa arasindaki gecit
] as const;

export interface FarmVent { id: number; room: string; px: number; py: number; provisional?: string; }
/** 15 vent (Zeyd onayi: vent 16 yok). */
export const FARM_VENTS: FarmVent[] = [
  { id: 1, room: 'Tarla', px: 265, py: 168 },
  { id: 2, room: 'Kümes 2', px: 176, py: 1218 },
  { id: 3, room: 'Traktör Hangarı', px: 855, py: 1100 },
  { id: 4, room: 'Kümesler', px: 1833, py: 1258 },
  { id: 5, room: 'Market', px: 1926, py: 1259 },
  { id: 6, room: 'Havuz', px: 2478, py: 988 },
  { id: 7, room: 'Kupa Odası', px: 2017, py: 705 },
  { id: 8, room: 'Kiler', px: 1528, py: 104 },
  { id: 9, room: 'Sağlık Odası', px: 2149, py: 69 },
  { id: 10, room: 'Banyolar', px: 2469, py: 717 },
  { id: 11, room: 'Kamera Odası', px: 1277, py: 720 },
  { id: 12, room: 'Köprü (yatay)', px: 659, py: 292 },
  { id: 13, room: 'Köprü (yatay)', px: 743, py: 292 },
  { id: 14, room: 'Tarla', px: 1002, py: 78 },
  { id: 15, room: 'Tarla', px: 388, py: 78 }, // sablondaki numarasiz kutu (Zeyd onayi: vent 15)
];
/** 5 ag (Zeyd duzeltmesi: 13-14, vent 16 yok). */
export const FARM_VENT_NETWORKS: number[][] = [[1, 15, 12], [13, 14], [8, 11, 7], [9, 10, 6], [2, 3, 4, 5]];
export const farmVentLinks = (id: number) => (FARM_VENT_NETWORKS.find(n => n.includes(id)) ?? []).filter(x => x !== id);

/** Acil toplanti: dugme yok, Kupa Odasi'ndaki zil (gorsel + ses). */
export const FARM_BELL = { room: 'Kupa Odası', px: 1745, py: 676 };
/** v0.0.7 (1): lx/ly = boyali duvar kamerasinin mercegi (dunya birimi); kirmizi kayit isigi oraya cizilir (eskiden yurunur
 *  besleme noktasinin 70 px ustune cizilip boyali kameradan 100-330 px uzakta kaliyordu). Kopru kamerasinin boyali govdesi yok. */
export const FARM_CAMERAS: { id: string; px: number; py: number; lx?: number; ly?: number }[] = [
  { id: 'cam-kopru-giris', px: 1142, py: 285 }, { id: 'cam-saglik', px: 2155, py: 189, lx: 6349, ly: 488 }, { id: 'cam-yemek', px: 2181, py: 333, lx: 6522, ly: 782 },
  { id: 'cam-depo-kumes2', px: 49, py: 1201, lx: 140, ly: 3262 }, { id: 'cam-patika-kumesler', px: 1359, py: 1259, lx: 4098, ly: 3700 },
];

export type FarmSab = 'comms' | 'lights' | 'fire' | 'food';
/** comms: kameralar + tavuk/civciv yetenekleri (Saboteador dahil) kapanir. lights: horozlar etkilenmez. fire/food olumcul. */
export const FARM_SABOTAGE: Record<FarmSab, { lethal: boolean; seconds?: number; fix: { room: string; px: number; py: number }[] }> = {
  comms: { lethal: false, fix: [{ room: 'Kamera Odası', px: 1339, py: 617 }] },
  lights: { lethal: false, fix: [{ room: 'Kiler', px: 1724, py: 361 }] },
  fire: { lethal: true, seconds: 75, fix: [{ room: 'Çardak', px: 479, py: 1283 }, { room: 'Traktör Hangarı', px: 788, py: 1240 }, { room: 'Market', px: 2200, py: 1315 }] },
  food: { lethal: true, seconds: 90, fix: [{ room: 'Tarla', px: 212, py: 349 }, { room: 'Depo', px: 107, py: 1171 }, { room: 'Sağlık Odası', px: 2319, py: 125 }] },
};
/** Kapi sabotaji: 8 oda, oda basina kapi sayisi (kapi pikselleri henuz isaretlenmedi). */
export const FARM_DOOR_ROOMS: { room: string; doors: number }[] = [
  { room: 'Tarla', doors: 2 }, { room: 'Gişe', doors: 2 }, { room: 'Kamera Odası', doors: 1 }, { room: 'Kiler–Kupa Odası', doors: 1 },
  { room: 'Yemek Salonu', doors: 2 }, { room: 'Havuz', doors: 2 }, { room: 'Kümes 2', doors: 1 }, { room: 'Kümesler', doors: 1 },
];
/** 14 gorev noktasi (Muammer tasks.json: 10 isaretli + 4 yeni nokta). */
export const FARM_TASK_SPOTS = [
  { id: 'kitchen-stove', room: 'Yemek Salonu', px: 2345, py: 604 }, { id: 'medical-scanner', room: 'Sağlık Odası', px: 2453, py: 107 },
  { id: 'camera-monitors', room: 'Kamera Odası', px: 1345, py: 590 }, { id: 'fuse-box', room: 'Kiler', px: 2022, py: 350 },
  { id: 'water-pump', room: 'Havuz', px: 2189, py: 980 }, { id: 'tractor-repair', room: 'Traktör Hangarı', px: 777, py: 1259 },
  { id: 'egg-basket', room: 'Kümesler', px: 1422, py: 1333 }, { id: 'feed-machine', room: 'Kümesler', px: 1626, py: 1325 },
  { id: 'wiring-panel', room: 'Giriş', px: 1389, py: 75 }, { id: 'cash-register', room: 'Gişe', px: 151, py: 1026 },
  { id: 'scarecrow', room: 'Tarla', px: 320, py: 450 }, { id: 'trophy-polish', room: 'Kupa Odası', px: 1640, py: 718 },
  { id: 'hay-bales', room: 'Depo', px: 190, py: 1095 }, { id: 'market-shelves', room: 'Market', px: 2400, py: 1330 },
];
