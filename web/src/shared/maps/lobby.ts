import type { MapDef } from './types.js';
const laptop = { x: 520, y: 260, r: 70 };
export const LOBBY: MapDef = {
  id: 'lobby', name: 'Bekleme Gemisi', labels: false,
  rooms: [{ name: 'Lobby', label: '', x0: -800, y0: -450, x1: 800, y1: 450, floor: '#4a5563' }], corridors: [],
  obstacles: [laptop],
  props: [{ s: 'prop.laptop', x: laptop.x, y: laptop.y, w: 160, h: 120 }, ...[0, 1, 2, 3, 4].map(i => ({ s: 'prop.bench', x: -630 + i * 300, y: -420, w: 180, h: 40 }))],
  vents: [], stations: [], spawn: { x: -100, y: 0, r: 250 }, emergency: { x: 1e9, y: 1e9 }, bounds: { x0: -800, y0: -450, x1: 800, y1: 450 },
};
