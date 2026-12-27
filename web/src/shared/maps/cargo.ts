// v0.1.0 (1) "Kargo Gemisi" (3. harita). VERI: cargo-ship.json (manifest + carpısma izgarasi).
// Dunya birimi = kaynak piksel x 3. Sintine kapaklari vent gibi calisir (3 ag x 3 kapak).
import type { MapDef, Room, Rect, Station, MapCamera, Vent } from './types.js';
import raw from '../data/cargo-ship.json' with { type: 'json' };
import { TASKS } from '../taskdefs.js';

type XY = { x: number; y: number };
const S = raw.scale as number;
const W = (n: number) => Math.round(n * S);

const G = raw.collision;
const data = new Uint8Array(G.cols * G.rows);
{ let i = 0; for (const m of G.rle.matchAll(/(\d+)([#.~])/g)) { const v = m[2] === '#' ? 0 : m[2] === '.' ? 1 : 2; data.fill(v, i, i + +m[1]); i += +m[1]; } }
const CELL = G.cell;
const cellAt = (x: number, y: number) => { const c = Math.floor(x / CELL), r = Math.floor(y / CELL); return c < 0 || r < 0 || c >= G.cols || r >= G.rows ? 0 : data[r * G.cols + c]; };
export function cargoNudge(x: number, y: number): XY {
  const O = [-30, -15, 0, 15, 30], ok = (cx: number, cy: number) => O.every(dx => O.every(dy => cellAt(cx + dx, cy + dy) === 1));
  if (ok(x, y)) return { x, y };
  for (let r = 1; r < 40; r++) for (let a = 0; a < 16; a++) { const cx = x + Math.cos(a / 8 * Math.PI) * r * 8, cy = y + Math.sin(a / 8 * Math.PI) * r * 8; if (ok(cx, cy)) return { x: Math.round(cx), y: Math.round(cy) }; }
  return { x, y };
}

const ROOM_BY_ID = new Map(raw.rooms.map(r => [r.id, r]));
const rooms: Room[] = raw.rooms.map(r => ({
  name: r.name, label: r.name, labelEn: r.nameEn, floor: '#000',
  x0: W(r.x0), y0: W(r.y0), x1: W(r.x1), y1: W(r.y1),
}));
const roomName = (id: string) => ROOM_BY_ID.get(id)?.name ?? id;

const hatchIds = raw.hatches.map(h => h.id);
const vents: Vent[] = raw.hatches.map((h, i) => {
  const net = raw.networks.find(n => n.hatches.includes(h.id));
  const links = (net?.hatches ?? []).map(id => hatchIds.indexOf(id)).filter(j => j >= 0 && j !== i);
  const p = cargoNudge(W(h.px[0]), W(h.px[1]));
  return { id: i, ...p, links, room: roomName(h.room) };
});

const cameras: MapCamera[] = raw.cameras.eyes.map(c => {
  const p = cargoNudge(W(c.px[0]), W(c.px[1]));
  return { id: c.id, ...p, lx: p.x, ly: p.y - 70, r: 780, name: c.location };
});
const camConsole = cargoNudge(W(raw.cameras.monitorConsole.px[0]), W(raw.cameras.monitorConsole.px[1]));
const adminConsole = cargoNudge(W(raw.intelConsoles.radar.px[0]), W(raw.intelConsoles.radar.px[1]));
const vitalsConsole = cargoNudge(W(raw.intelConsoles.vitals.px[0]), W(raw.intelConsoles.vitals.px[1]));

const SAB_KEY: Record<string, string> = { engine_overheat: 'reactor', hull_leak: 'o2', generator_lights: 'lights', radio_comms: 'comms' };
const sabFix: Record<string, { id: string; x: number; y: number }[]> = {}, sabCrit: Record<string, number> = {};
for (const s of raw.sabotages) {
  const k = SAB_KEY[s.id]; if (!k) continue;
  sabFix[k] = s.fixPoints.map((f, i) => ({ id: s.fixPoints.length > 1 ? k + 'AB'[i] : k, ...cargoNudge(W(f.px[0]), W(f.px[1])) }));
  if (s.type === 'critical' && s.durationSec) sabCrit[k] = s.durationSec * 1000;
}
export const CARGO_SAB_NAMES: Record<string, { tr: string; en: string }> = Object.fromEntries(raw.sabotages.map(s => [SAB_KEY[s.id], { tr: s.name, en: s.nameEn }]));

const doors: Record<string, Rect[]> = {};
const doorRooms: string[] = [];
for (const d of raw.doors) {
  const gname = roomName(d.room);
  if (!doors[gname]) { doors[gname] = []; doorRooms.push(gname); }
  const [x0, y0] = d.segment.from, [x1, y1] = d.segment.to;
  const pad = 14;
  doors[gname].push({
    x0: W(Math.min(x0, x1) - (d.orientation === 'vertical' ? pad : 0)),
    y0: W(Math.min(y0, y1) - (d.orientation === 'horizontal' ? pad : 0)),
    x1: W(Math.max(x0, x1) + (d.orientation === 'vertical' ? pad : 0)),
    y1: W(Math.max(y0, y1) + (d.orientation === 'horizontal' ? pad : 0)),
  });
}

/** Cargo Ship gorevi -> sunucu dogrulama paneli (istemci katmanli Kargo ekranini acar). */
export const CARGO_TASK_GAME: Record<string, string> = {
  vis_bow_spotlight: 'medical-scanner', vis_steam_vent: 'water-pump', vis_trash_chute: 'hay-bales',
  task_helm: 'wiring-panel', task_fuel_pressure: 'fuse-box', task_monitor_calibration: 'camera-monitors',
  task_bunks: 'hay-bales', task_plumbing: 'tractor-repair', task_tea: 'kitchen-stove',
  task_wiring: 'wiring-panel', task_logbook: 'cash-register', task_cook: 'kitchen-stove',
  task_crates: 'market-shelves', task_fuel_transfer: 'feed-machine', task_fuel_transfer_engine: 'fuse-box',
  task_lifebuoy: 'trophy-polish',
};
const minMs = (game: string) => TASKS.find(t => t.id === game)!.minMs;
export const CARGO_TASK_NAMES: Record<string, { tr: string; en: string }> = {};
const stations: Station[] = raw.tasks.map(t => {
  const id = 'c.' + t.id, game = CARGO_TASK_GAME[t.id];
  CARGO_TASK_NAMES[id] = { tr: t.name, en: t.nameEn };
  const kind: Station['kind'] = t.visual ? 'long' : (t.steps ? 'long' : 'short');
  if (t.steps && t.steps.length >= 2) {
    const a = cargoNudge(W(t.steps[0].px[0]), W(t.steps[0].px[1]));
    const b = cargoNudge(W(t.steps[1].px[0]), W(t.steps[1].px[1]));
    const ug = CARGO_TASK_GAME[t.id + '_engine'];
    return { id, name: 'task.' + id, room: roomName(t.room), ...a, kind, game, minMs: minMs(game),
      steps: [{ game, minMs: minMs(game), pts: [a] }, { game: ug, minMs: minMs(ug), pts: [b] }] };
  }
  const p = cargoNudge(W(t.px[0]), W(t.px[1]));
  return { id, name: 'task.' + id, room: roomName(t.room), ...p, kind, game, minMs: minMs(game), ...(t.visual ? { visual: true } : {}) };
});

const spawn = cargoNudge(W(raw.spawn.px[0]), W(raw.spawn.px[1]));
export const CARGO: MapDef = {
  id: 'cargo', name: raw.name, nameEn: raw.nameEn, rooms, corridors: [], labels: false, bg: 'map.cargo',
  obstacles: [{ x: spawn.x, y: spawn.y, r: 1 }],
  props: [], vents, stations,
  spawn: { ...spawn, r: 210 },
  emergency: spawn,
  bounds: { x0: 0, y0: 0, x1: raw.worldSize[0], y1: raw.worldSize[1] },
  grid: { cell: CELL, cols: G.cols, rows: G.rows, data },
  doors, doorRooms,
  cameras, camConsole, adminConsole, vitalsConsole,
  sab: { kinds: ['reactor', 'o2', 'lights', 'comms'], fix: sabFix, crit: sabCrit },
  meetingBanner: raw.spawn.meeting.banner,
};
