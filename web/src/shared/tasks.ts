// Gorev istasyonlari (2019 oda yerlerine yakin) ve kendi basit mini oyunlarimiz.
export type TaskKind = 'common' | 'long' | 'short';
export type TaskGame = 'hold' | 'sequence' | 'wires' | 'slider';
export interface Station { id: string; name: string; room: string; x: number; y: number; kind: TaskKind; game: TaskGame; minMs: number; }

export const STATIONS: Station[] = [
  { id: 'swipe', name: 'Kart okut', room: 'Admin', x: 1300, y: -100, kind: 'common', game: 'slider', minMs: 400 },
  { id: 'wiresE', name: 'Kabloları bağla', room: 'Electrical', x: -1300, y: 650, kind: 'common', game: 'wires', minMs: 800 },
  { id: 'fuel', name: 'Yakıt doldur', room: 'Storage', x: -600, y: 2280, kind: 'long', game: 'hold', minMs: 5500 },
  { id: 'scan', name: 'Revir taraması', room: 'MedBay', x: -1600, y: -1150, kind: 'long', game: 'hold', minMs: 5500 },
  { id: 'reactor', name: 'Reaktörü başlat', room: 'Reactor', x: -5100, y: -200, kind: 'long', game: 'sequence', minMs: 1500 },
  { id: 'dlCaf', name: 'Veri indir', room: 'Cafeteria', x: -1100, y: -3050, kind: 'short', game: 'hold', minMs: 2500 },
  { id: 'dlWeap', name: 'Veri indir', room: 'Weapons', x: 2400, y: -2880, kind: 'short', game: 'hold', minMs: 2500 },
  { id: 'o2', name: 'Filtre temizle', room: 'O2', x: 2000, y: -980, kind: 'short', game: 'sequence', minMs: 1500 },
  { id: 'nav', name: 'Rotayı dengele', room: 'Navigation', x: 4980, y: -300, kind: 'short', game: 'slider', minMs: 400 },
  { id: 'shields', name: 'Kalkanları aç', room: 'Shields', x: 2900, y: 2130, kind: 'short', game: 'sequence', minMs: 1500 },
  { id: 'comms', name: 'Veri indir', room: 'Communications', x: 1500, y: 2980, kind: 'short', game: 'hold', minMs: 2500 },
  { id: 'calib', name: 'Dağıtıcıyı ayarla', room: 'Electrical', x: -1500, y: 1380, kind: 'short', game: 'slider', minMs: 400 },
  { id: 'lowEng', name: 'Motoru hizala', room: 'LowerEngine', x: -3830, y: 1500, kind: 'short', game: 'slider', minMs: 400 },
  { id: 'upEng', name: 'Motoru hizala', room: 'UpperEngine', x: -3830, y: -2100, kind: 'short', game: 'slider', minMs: 400 },
  { id: 'wiresS', name: 'Kabloları bağla', room: 'Security', x: -2220, y: 430, kind: 'short', game: 'wires', minMs: 800 },
  { id: 'wiresN', name: 'Kabloları bağla', room: 'Navigation', x: 4050, y: -880, kind: 'short', game: 'wires', minMs: 800 },
];
export const stationById = (id: string) => STATIONS.find(s => s.id === id);
export const HOLD_MS: Record<TaskKind, number> = { common: 3000, long: 6000, short: 3000 };
