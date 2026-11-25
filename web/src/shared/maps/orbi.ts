// "Orbi İstasyonu": Docs/skeld-layout.md blockout sayilari (oda grafi 2019 yerlesimini izler; cizim bize ait).
import type { MapDef, Room } from './types.js';

const rooms: Room[] = [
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
const T = { x: 0, y: -2200, r: 170 };
const side = [[-700, -400], [700, -400], [-700, 450], [700, 450]].map(([dx, dy]) => ({ x: T.x + dx, y: T.y + dy, r: 140 }));
const vents = [
  { id: 0, x: -3300, y: -1700, links: [1] }, { id: 1, x: -4600, y: -900, links: [0] },
  { id: 2, x: -4600, y: 500, links: [3] }, { id: 3, x: -3300, y: 1900, links: [2] },
  { id: 4, x: -1700, y: -600, links: [5, 6] }, { id: 5, x: -2300, y: 300, links: [4, 6] }, { id: 6, x: -1800, y: 800, links: [4, 5] },
  { id: 7, x: 900, y: -2900, links: [8, 9] }, { id: 8, x: 1700, y: 500, links: [7, 9] }, { id: 9, x: 2900, y: -1100, links: [7, 8] },
  { id: 10, x: 2900, y: -2600, links: [11] }, { id: 11, x: 4300, y: -800, links: [10] },
  { id: 12, x: 4600, y: 200, links: [13] }, { id: 13, x: 2800, y: 1900, links: [12] },
];
const stations: MapDef['stations'] = [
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

export const ORBI: MapDef = {
  id: 'skeld', name: 'Orbi İstasyonu', rooms, labels: true,
  corridors: [
    { x0: -2750, y0: -2300, x1: -1200, y1: -1900 }, { x0: -1900, y0: -2300, x1: -1500, y1: -1200 },
    { x0: -3500, y0: -1550, x1: -3100, y1: 1050 }, { x0: -4250, y0: -200, x1: -3400, y1: 200 },
    { x0: -3200, y0: -200, x1: -2600, y1: 200 }, { x0: -2750, y0: 1700, x1: -700, y1: 2100 },
    { x0: -1600, y0: 1400, x1: -1200, y1: 2100 }, { x0: -200, y0: -1300, x1: 200, y1: 700 },
    { x0: 100, y0: 0, x1: 1050, y1: 400 }, { x0: 1200, y0: -2600, x1: 2100, y1: -2200 },
    { x0: 2700, y0: -1900, x1: 3100, y1: -300 }, { x0: 2500, y0: -1050, x1: 2800, y1: -650 },
    { x0: 2700, y0: -700, x1: 4000, y1: -300 }, { x0: 4100, y0: 300, x1: 4500, y1: 1700 },
    { x0: 3350, y0: 1300, x1: 4500, y1: 1700 }, { x0: 700, y0: 1750, x1: 2450, y1: 2150 },
    { x0: 1300, y0: 2050, x1: 1700, y1: 2400 },
  ],
  obstacles: [T, ...side],
  props: [
    ...side.map(t => ({ s: 'prop.table', x: t.x, y: t.y, w: t.r * 2, h: t.r * 2 })),
    { s: 'prop.table', x: T.x, y: T.y, w: T.r * 2, h: T.r * 2 }, { s: 'prop.button', x: T.x, y: T.y, w: 100, h: 100 },
    ...vents.map(v => ({ s: 'prop.vent', x: v.x, y: v.y, w: 100, h: 68 })),
    ...stations.map(s => ({ s: 'prop.console', x: s.x, y: s.y, w: 90, h: 60 })),
    { s: 'prop.ring', x: -4900, y: -200, w: 340, h: 340, tint: '#8f6dd6' }, { s: 'prop.ring', x: -3350, y: -2050, w: 300, h: 300, tint: '#d6866d' },
    { s: 'prop.ring', x: -3350, y: 1600, w: 300, h: 300, tint: '#d6866d' }, { s: 'prop.ring', x: 4550, y: -300, w: 240, h: 240, tint: '#6dbad6' },
    ...[[-500, 900], [300, 1100], [-300, 1800], [400, 2000]].map(([x, y]) => ({ s: 'prop.crate', x: x + 90, y: y + 75, w: 180, h: 150 })),
  ],
  vents, stations, spawn: { x: T.x, y: T.y, r: 380 }, emergency: { x: T.x, y: T.y },
  bounds: { x0: -5250, y0: -3200, x1: 5100, y1: 3100 },
};
