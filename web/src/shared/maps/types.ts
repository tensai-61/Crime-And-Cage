// Harita tanimi: yeni harita = bu tipte bir dosya + maps/index.ts'de registerMap.
export interface Rect { x0: number; y0: number; x1: number; y1: number; }
/** v0.0.7 (1) Mars: dikdortgen olmayan oda sekli (elips / cokgen); varsa roomAt bunu kullanir, x0..y1 sinir kutusudur. */
export type RoomShape = { type: 'ellipse'; cx: number; cy: number; rx: number; ry: number } | { type: 'polygon'; points: [number, number][] };
export interface Room extends Rect { name: string; label: string; floor: string; labelEn?: string; shape?: RoomShape; }
export interface Circle { x: number; y: number; r: number; }
/** Harita esyasi: s = art manifest'teki sprite adi; w/h dunya biriminde; tint = renk maskesi rengi. */
export interface Prop {
  s: string; x: number; y: number; w: number; h: number; tint?: string; /** y-siralama anahtari (map-v4) */ sortY?: number;
  /** v0.0.7 (1) Mars cizim katmani: floor (karolardan hemen sonra), ysort (karakterlerle y-sirali, varsayilan), overhead (en ustte) */
  layer?: 'floor' | 'ysort' | 'overhead';
  /** v0.0.7 (1) esya kimligi (oda.esya) ve durum kareleri (idle/active, ok/broken, idle/pulled) */
  id?: string; states?: Record<string, string>;
}
export interface Vent { id: number; x: number; y: number; links: number[]; /** v0.0.7 (1) Mars isinlanma kapsulunun odasi */ room?: string; }
export interface Station {
  id: string; name: string; room: string; x: number; y: number; kind: 'common' | 'long' | 'short'; game: string; minMs: number;
  /** v0.0.7 (1) gorsel gorev: calisirken herkes bu esyanin 'active' karesini gorur (Mars) */
  visual?: boolean; prop?: string;
  /** v0.0.7 (1) cok adimli gorev (Mars Veri Indir -> Yasam Ussu'ne Yukle): adim basina panel + noktalar (herhangi biri) */
  steps?: { game: string; minMs: number; pts: { x: number; y: number }[] }[];
}
/** v0.0.7 (1) haritanin guvenlik kamerasi (lx/ly = kirmizi isik, r = gorus yaricapi) */
export interface MapCamera { id: string; x: number; y: number; lx: number; ly: number; r?: number; name?: string; }
/** v0.0.7 (1) haritanin sabotajlari: ic anahtarlar (reactor/o2/lights/comms/toxin), onarim noktalari, kritik sure (ms). */
export interface MapSabotage { kinds: string[]; fix: Record<string, { id: string; x: number; y: number }[]>; crit: Record<string, number>; }
/** v0.0.7 (1) Mars WC kabin kapisi: sabotaj kapisi DEGIL; sure yok, herkes 'Kullan' ile acar/kapatir, kapaliyken kati. */
export interface Stall { id: string; x: number; y: number; rect: Rect; r: number; draw: { x: number; y: number; w: number; h: number }; sortY: number; open: string; closed: string; }
/** v0.0.7 (1) kapi sabotaji kapisinin cizimi (acik/kapali kare) */
export interface DoorSprite { id: string; group: string; rect: Rect; draw: { x: number; y: number; w: number; h: number }; sortY: number; open: string; closed: string; }
export interface MapDef {
  id: string; name: string; rooms: Room[]; corridors: Rect[]; obstacles: Circle[]; props: Prop[];
  vents: Vent[]; stations: Station[]; spawn: Circle; emergency: { x: number; y: number }; bounds: Rect; labels: boolean;
  /** Izgara carpismasi (varsa rooms/corridors yerine): 0 duvar, 1 yurunur, 2 su (gorus gecer). cell = dunya birimi. */
  grid?: { cell: number; cols: number; rows: number; data: Uint8Array };
  /** Kapi sabotaji dikdortgenleri (oda adi -> kapilar). Yoksa koridor kesisiminden hesaplanir. */
  doors?: Record<string, Rect[]>;
  /** Arka plan gorseli (manifest sprite adi), bounds boyunca cizilir; varsa oda zemini cizilmez. */
  bg?: string;
  /** v0.0.7 (1): karo klasoru (public/art/<tiles>/{hi,lo}/c*_r*.webp + tiles.json); Ciftlik 'map-v5', Mars 'map-mars' */
  tiles?: string;
  /** v0.0.7 (1): Ingilizce ad */
  nameEn?: string;
  /** v0.0.7 (1): ventler yerine isinlanma kapsulleri (dugme 'Isinlan', hepsi birbirine bagli) */
  teleport?: boolean;
  cameras?: MapCamera[]; camConsole?: { x: number; y: number };
  sab?: MapSabotage; doorRooms?: string[]; doorSprites?: DoorSprite[]; stalls?: Stall[];
  /** v0.0.7 (1): sabit dogma noktalari (Mars Yasam Ussu halkasi) */
  spawnPts?: { x: number; y: number }[];
  /** v0.1.0 (1) Kargo Gemisi: Admin radar + Vitals konsollari */
  adminConsole?: { x: number; y: number }; vitalsConsole?: { x: number; y: number };
  /** v0.1.0 (1) acil toplanti splash yazisi (Kargo: İSTİŞARE YAPILIYOR / COUNCIL IN SESSION) */
  meetingBanner?: { tr: string; en: string };
}
