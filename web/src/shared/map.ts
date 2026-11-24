// Gemi haritasi: Docs/skeld-layout.md blockout tablosu (plan cm = oyun birimi).
// MX = sag, MY = asagi. Yurunebilir alan = oda + koridor dikdortgenlerinin birlesimi.
import { PLAYER_RADIUS, MapId } from './constants.js';

/** Oyuncuya gorunen harita adi (kendi adimiz). Ic kimlik 'skeld' sadece kodda kalir. */
export const MAP_NAME = 'Orbi İstasyonu';

export interface Rect { x0: number; y0: number; x1: number; y1: number; }
export interface Room extends Rect { name: string; label: string; floor: string; }

export const ROOMS: Room[] = [
  { name: 'Cafeteria', label: 'Kafeterya', x0: -1300, y0: -3200, x1: 1300, y1: -1200, floor: '#5d6b7a' },
  { name: 'Weapons', label: 'Silahlar', x0: 2000, y0: -3000, x1: 3200, y1: -1800, floor: '#56636f' },
  { name: 'O2', label: 'O2', x0: 1600, y0: -1100, x1: 2600, y1: -300, floor: '#4f6b66' },
  { name: 'Navigation', label: 'Navigasyon', x0: 3900, y0: -1000, x1: 5100, y1: 400, floor: '#4d5f78' },
  { name: 'Shields', label: 'Kalkanlar', x0: 2350, y0: 1150, x1: 3450, y1: 2250, floor: '#5a5f73' },
  { name: 'Communications', label: 'İletişim', x0: 950, y0: 2300, x1: 2050, y1: 3100, floor: '#55606a' },
  { name: 'Storage', label: 'Depo', x0: -800, y0: 600, x1: 800, y1: 2400, floor: '#6a6556' },
  { name: 'Admin', label: 'Yönetim', x0: 950, y0: -250, x1: 2050, y1: 650, floor: '#5f5a6e' },
  { name: 'Electrical', label: 'Elektrik', x0: -2100, y0: 500, x1: -1100, y1: 1500, floor: '#64604c' },
  { name: 'LowerEngine', label: 'Alt Motor', x0: -3950, y0: 950, x1: -2650, y1: 2250, floor: '#644f4f' },
  { name: 'Security', label: 'Güvenlik', x0: -2700, y0: -250, x1: -2100, y1: 550, floor: '#4f5a64' },
  { name: 'Reactor', label: 'Reaktör', x0: -5250, y0: -1100, x1: -4150, y1: 700, floor: '#5a4f66' },
  { name: 'UpperEngine', label: 'Üst Motor', x0: -3950, y0: -2750, x1: -2650, y1: -1450, floor: '#644f4f' },
  { name: 'MedBay', label: 'Revir', x0: -2350, y0: -1300, x1: -1350, y1: -300, floor: '#4f6670' },
];

export const CORRIDORS: Rect[] = [
  { x0: -2750, y0: -2300, x1: -1200, y1: -1900 },
  { x0: -1900, y0: -2300, x1: -1500, y1: -1200 },
  { x0: -3500, y0: -1550, x1: -3100, y1: 1050 },
  { x0: -4250, y0: -200, x1: -3400, y1: 200 },
  { x0: -3200, y0: -200, x1: -2600, y1: 200 },
  { x0: -2750, y0: 1700, x1: -700, y1: 2100 },
  { x0: -1600, y0: 1400, x1: -1200, y1: 2100 },
  { x0: -200, y0: -1300, x1: 200, y1: 700 },
  { x0: 100, y0: 0, x1: 1050, y1: 400 },
  { x0: 1200, y0: -2600, x1: 2100, y1: -2200 },
  { x0: 2700, y0: -1900, x1: 3100, y1: -300 },
  { x0: 2500, y0: -1050, x1: 2800, y1: -650 },
  { x0: 2700, y0: -700, x1: 4000, y1: -300 },
  { x0: 4100, y0: 300, x1: 4500, y1: 1700 },
  { x0: 3350, y0: 1300, x1: 4500, y1: 1700 },
  { x0: 700, y0: 1750, x1: 2450, y1: 2150 },
  { x0: 1300, y0: 2050, x1: 1700, y1: 2400 },
];

/** Kafeterya ortasindaki masa (acil durum dugmesi). Engel olarak da sayilir. */
export const CAF_TABLE = { x: 0, y: -2200, r: 170 };
export const CAF_SIDE_TABLES = [[-700, -400], [700, -400], [-700, 450], [700, 450]].map(([dx, dy]) => ({ x: CAF_TABLE.x + dx, y: CAF_TABLE.y + dy, r: 140 }));
export const SPAWN_RADIUS = 380;

/** Bekleme alani (lobi gemisi): tek oda + bilgisayar masasi. */
export const LOBBY_ROOM: Room = { name: 'Lobby', label: '', x0: -800, y0: -450, x1: 800, y1: 450, floor: '#4a5563' };
export const LOBBY_LAPTOP = { x: 520, y: 260, r: 70 };

export interface MapDef { id: MapId; rooms: Room[]; corridors: Rect[]; obstacles: { x: number; y: number; r: number }[]; }
export const MAPS: Record<MapId, MapDef> = {
  skeld: { id: 'skeld', rooms: ROOMS, corridors: CORRIDORS, obstacles: [CAF_TABLE, ...CAF_SIDE_TABLES] },
  lobby: { id: 'lobby', rooms: [LOBBY_ROOM], corridors: [], obstacles: [LOBBY_LAPTOP] },
};

const INSET = PLAYER_RADIUS;
/** Merkez noktasi yurunebilir mi? (her dikdortgen yaricap kadar iceri cekilir) */
export function walkable(map: MapDef, x: number, y: number): boolean {
  for (const o of map.obstacles) {
    const dx = x - o.x, dy = y - o.y, rr = o.r + INSET;
    if (dx * dx + dy * dy < rr * rr) return false;
  }
  const inR = (r: Rect) => x >= r.x0 + INSET && x <= r.x1 - INSET && y >= r.y0 + INSET && y <= r.y1 - INSET;
  for (const r of map.rooms) if (inR(r)) return true;
  for (const r of map.corridors) if (inR(r)) return true;
  return false;
}

export function roomAt(map: MapDef, x: number, y: number): Room | null {
  for (const r of map.rooms) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r;
  return null;
}

/** Deterministik hareket: eksen eksen, kucuk alt adimlarla (istemci ve sunucu ayni sonucu bulur). */
export function moveWithCollision(map: MapDef, x: number, y: number, dx: number, dy: number): { x: number; y: number } {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
  const sx = dx / steps, sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0 && walkable(map, x + sx, y)) x += sx;
    if (sy !== 0 && walkable(map, x, y + sy)) y += sy;
  }
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
}

export function spawnPoint(mapId: MapId, index: number, total: number): { x: number; y: number } {
  if (mapId === 'lobby') {
    const a = (index / Math.max(1, total)) * Math.PI * 2;
    return { x: Math.round(Math.cos(a) * 300) - 100, y: Math.round(Math.sin(a) * 200) };
  }
  const a = -Math.PI / 2 + (index / Math.max(1, total)) * Math.PI * 2;
  return { x: Math.round(CAF_TABLE.x + Math.cos(a) * SPAWN_RADIUS), y: Math.round(CAF_TABLE.y + Math.sin(a) * SPAWN_RADIUS) };
}

/** 2019 gemisinin 14 venti ve baglantilari (kendi konumlarimiz, ayni ag). */
export const VENTS: { id: number; x: number; y: number; links: number[] }[] = [
  { id: 0, x: -3300, y: -1700, links: [1] }, { id: 1, x: -4600, y: -900, links: [0] },
  { id: 2, x: -4600, y: 500, links: [3] }, { id: 3, x: -3300, y: 1900, links: [2] },
  { id: 4, x: -1700, y: -600, links: [5, 6] }, { id: 5, x: -2300, y: 300, links: [4, 6] }, { id: 6, x: -1800, y: 800, links: [4, 5] },
  { id: 7, x: 900, y: -2900, links: [8, 9] }, { id: 8, x: 1700, y: 500, links: [7, 9] }, { id: 9, x: 2900, y: -1100, links: [7, 8] },
  { id: 10, x: 2900, y: -2600, links: [11] }, { id: 11, x: 4300, y: -800, links: [10] },
  { id: 12, x: 4600, y: 200, links: [13] }, { id: 13, x: 2800, y: 1900, links: [12] },
];
export const MAP_BOUNDS = { x0: -5250, y0: -3200, x1: 5100, y1: 3100 };
/** Hayaletler duvardan gecer; sadece harita sinirinda kalir. */
export function moveGhost(x: number, y: number, dx: number, dy: number) {
  const B = MAP_BOUNDS;
  return { x: Math.round(Math.max(B.x0, Math.min(B.x1, x + dx)) * 100) / 100, y: Math.round(Math.max(B.y0, Math.min(B.y1, y + dy)) * 100) / 100 };
}
