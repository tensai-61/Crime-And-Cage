// Harita tanimi: yeni harita = bu tipte bir dosya + maps/index.ts'de registerMap.
export interface Rect { x0: number; y0: number; x1: number; y1: number; }
export interface Room extends Rect { name: string; label: string; floor: string; }
export interface Circle { x: number; y: number; r: number; }
/** Harita esyasi: s = art manifest'teki sprite adi; w/h dunya biriminde; tint = renk maskesi rengi. */
export interface Prop { s: string; x: number; y: number; w: number; h: number; tint?: string; /** y-siralama anahtari (map-v4) */ sortY?: number }
export interface Vent { id: number; x: number; y: number; links: number[]; }
export interface Station { id: string; name: string; room: string; x: number; y: number; kind: 'common' | 'long' | 'short'; game: string; minMs: number; }
export interface MapDef {
  id: string; name: string; rooms: Room[]; corridors: Rect[]; obstacles: Circle[]; props: Prop[];
  vents: Vent[]; stations: Station[]; spawn: Circle; emergency: { x: number; y: number }; bounds: Rect; labels: boolean;
  /** Izgara carpismasi (varsa rooms/corridors yerine): 0 duvar, 1 yurunur, 2 su (gorus gecer). cell = dunya birimi. */
  grid?: { cell: number; cols: number; rows: number; data: Uint8Array };
  /** Kapi sabotaji dikdortgenleri (oda adi -> kapilar). Yoksa koridor kesisiminden hesaplanir. */
  doors?: Record<string, Rect[]>;
  /** Arka plan gorseli (manifest sprite adi), bounds boyunca cizilir; varsa oda zemini cizilmez. */
  bg?: string;
}
