import type { MapDef } from './types.js';
// Lobi: ana menudeki ciftlik avlusu (ui.menu.bg) ekrani tam kaplar; oyuncular cimende (ahirin onunde) dolasir.
export const LOBBY: MapDef = {
  id: 'lobby', name: 'Çiftlik Avlusu', labels: false, bg: 'ui.menu.bg',
  rooms: [{ name: 'Lobby', label: '', x0: -800, y0: -230, x1: 800, y1: 440, floor: '#6fae4a' }], corridors: [],
  obstacles: [], props: [],
  vents: [], stations: [], spawn: { x: -60, y: 110, r: 250 }, emergency: { x: 1e9, y: 1e9 }, bounds: { x0: -960, y0: -540, x1: 960, y1: 540 },
};
