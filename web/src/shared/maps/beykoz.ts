// v0.1.1 (1) Hirsiz Polis: Ciftlik / Cavusbasi Beykoz 1:1 mahalle haritasi.
import type { MapDef, Room } from './types.js';
import raw from '../data/beykoz-grid.json' with { type: 'json' };
import { PRISON } from '../cops.js';

const G = raw.collision;
const data = new Uint8Array(G.cols * G.rows);
{ let i = 0; for (const m of G.rle.matchAll(/(\d+)([#.])/g)) { data.fill(m[2] === '.' ? 1 : 0, i, i + +m[1]); i += +m[1]; } }

const W = raw.worldSize[0], H = raw.worldSize[1];
const rooms: Room[] = [
  { name: 'Bozo Cd.', label: 'Bozo Cd.', labelEn: 'Bozo St.', floor: '#8a8a70', x0: 0.40 * W, y0: 0.28 * H, x1: 0.56 * W, y1: 0.42 * H },
  { name: 'Parla Modam', label: 'Parla Modam', labelEn: 'Parla Modam', floor: '#c4b48a', x0: 0.44 * W, y0: 0.44 * H, x1: 0.56 * W, y1: 0.54 * H },
  { name: 'Shila Garden', label: 'Shila Garden', labelEn: 'Shila Garden', floor: '#b7a078', x0: 0.48 * W, y0: 0.58 * H, x1: 0.60 * W, y1: 0.70 * H },
  { name: 'Hapishane', label: 'Hapishane', labelEn: 'Prison', floor: '#5a6a78', x0: PRISON.x0, y0: PRISON.y0, x1: PRISON.x1, y1: PRISON.y1 },
  { name: 'Şair Zihni Sk.', label: 'Şair Zihni Sk.', labelEn: 'Şair Zihni St.', floor: '#9a9070', x0: 0.32 * W, y0: 0.72 * H, x1: 0.48 * W, y1: 0.86 * H },
];

export const BEYKOZ: MapDef = {
  id: 'beykoz', name: 'Çiftlik / Çavuşbaşı Beykoz', nameEn: 'Çiftlik / Çavuşbaşı Beykoz',
  rooms, corridors: [], labels: true, bg: 'map.beykoz',
  obstacles: [
    { x: 0.256 * W, y: 0.602 * H, r: 54 },
    { x: 0.348 * W, y: 0.695 * H, r: 54 },
    { x: 0.376 * W, y: 0.875 * H, r: 54 },
    { x: 0.544 * W, y: 0.692 * H, r: 54 },
    { x: 0.723 * W, y: 0.408 * H, r: 54 },
  ],
  props: [], vents: [], stations: [],
  spawn: { x: raw.spawn.x, y: raw.spawn.y, r: 180 },
  emergency: { x: raw.spawn.x, y: raw.spawn.y },
  bounds: { x0: 0, y0: 0, x1: W, y1: H },
  grid: { cell: G.cell, cols: G.cols, rows: G.rows, data },
};
