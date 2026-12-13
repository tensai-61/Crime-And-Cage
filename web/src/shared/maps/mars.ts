// v0.0.7 (1) "Mars Arastirma Istasyonu" (2. harita). VERI: src/shared/data/mars-map.json + mars-props.json
// (Muammer'in v007 paketi, scripts/import-v007-art.py). Carpisma: 24 px izgara ('free' = 1, esya/kabin duvari = 2, duvar = 0).
// Isinlanma kapsulleri ventlerin yerini alir (12 kapsul, hepsi birbirine bagli). Kapi kurallari: doorRules (sabotage.ts).
import type { MapDef, Room, Rect, Station, Prop, MapCamera, DoorSprite, Stall, Vent } from './types.js';
import mapData from '../data/mars-map.json' with { type: 'json' };
import propData from '../data/mars-props.json' with { type: 'json' };
import { TASKS } from '../taskdefs.js';

type XY = { x: number; y: number };
interface RawRoom { id: string; name: string; nameEn: string; shape: { type: string; cx?: number; cy?: number; rx?: number; ry?: number; x0?: number; y0?: number; x1?: number; y1?: number; points?: [number, number][] } }
interface RawProp { id: string; room?: string; kind?: string; sprite: string; draw?: { x: number; y: number; w: number; h: number }; rect?: number[] | null; solid?: boolean; sortY?: number; layer?: 'floor' | 'ysort' | 'overhead'; states?: Record<string, string> }
interface RawTask { id: string; name: string; nameEn: string; room: string; x?: number; y?: number; prop?: string; visual: boolean; length: 'short' | 'long'; steps?: { step: string; name: string; pickOneOf?: { room: string; x: number; y: number }[]; room?: string; x?: number; y?: number }[] }
interface RawDoor { id: string; group: string; rect: number[]; sprites: { open: string; closed: string }; draw: { x: number; y: number; w: number; h: number }; sortY: number }
interface RawStall { id: string; stall: string; x: number; y: number; rect: number[]; interactRadius: number; sprites: { open: string; closed: string } }
interface RawSab { id: string; name: string; nameEn: string; lethal: boolean; seconds: number | null; fixPoints: { prop: string; x: number; y: number; room: string }[] }
export interface MarsRaw {
  id: string; name: string; nameEn: string; worldSize: [number, number];
  collision: { cell: number; cols: number; rows: number; rle: string };
  rooms: RawRoom[]; corridors: Record<string, { points: [number, number][]; width: number }>;
  spawn: { center: [number, number]; points: XY[] }; emergencyButton: { x: number; y: number; interactRadius: number };
  teleportPods: { allConnected: boolean; pods: { id: string; room: string; x: number; y: number; useRadius: number; sprite: string }[] };
  cameras: { id: string; name: string; x: number; y: number; viewRadius: number }[];
  sabotages: RawSab[]; doorGroups: { group: string; name: string; doors: string[] }[]; doors: RawDoor[];
  doorRules: { multipleGroupsSimultaneously: boolean; doorsBlockedWhileSabotageActive: boolean; sabotageBlockedWhileAnyDoorClosed: boolean; closeSeconds: number | null };
  wcStallDoors: RawStall[]; tasks: RawTask[];
}
export const MARS_RAW = mapData as unknown as MarsRaw;
const PROPS = (propData as unknown as { props: RawProp[] }).props;
const rect = (a: number[]): Rect => ({ x0: a[0], y0: a[1], x1: a[2], y1: a[3] });

// ---- izgara ----
const G = MARS_RAW.collision, CELL = G.cell;
const data = new Uint8Array(G.cols * G.rows);
{ let i = 0; for (const m of G.rle.matchAll(/(\d+)([#.~])/g)) { const v = m[2] === '#' ? 0 : m[2] === '.' ? 1 : 2; data.fill(v, i, i + +m[1]); i += +m[1]; } }
const cellAt = (x: number, y: number) => { const c = Math.floor(x / CELL), r = Math.floor(y / CELL); return c < 0 || r < 0 || c >= G.cols || r >= G.rows ? 0 : data[r * G.cols + c]; };
/** oyuncu yaricapi kadar etrafi da acik en yakin noktaya kaydir (gorev/konsol noktalari esyanin icine dusmesin) */
export function marsNudge(x: number, y: number): XY {
  const O = [-30, -15, 0, 15, 30], ok = (cx: number, cy: number) => O.every(dx => O.every(dy => cellAt(cx + dx, cy + dy) === 1));
  if (ok(x, y)) return { x, y };
  for (let r = 1; r < 40; r++) for (let a = 0; a < 16; a++) { const cx = x + Math.cos(a / 8 * Math.PI) * r * 8, cy = y + Math.sin(a / 8 * Math.PI) * r * 8; if (ok(cx, cy)) return { x: Math.round(cx), y: Math.round(cy) }; }
  return { x, y };
}

// ---- odalar (kucukler once: roomAt ilk eslesmeyi doner; Yasam Ussu elipsi en sonda) ----
const roomOf = (r: RawRoom): Room => {
  const s = r.shape;
  if (s.type === 'ellipse') return { name: r.name, label: r.name, labelEn: r.nameEn, floor: '#000', x0: s.cx! - s.rx!, y0: s.cy! - s.ry!, x1: s.cx! + s.rx!, y1: s.cy! + s.ry!, shape: { type: 'ellipse', cx: s.cx!, cy: s.cy!, rx: s.rx!, ry: s.ry! } };
  if (s.type === 'polygon') { const xs = s.points!.map(p => p[0]), ys = s.points!.map(p => p[1]); return { name: r.name, label: r.name, labelEn: r.nameEn, floor: '#000', x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), shape: { type: 'polygon', points: s.points! } }; }
  return { name: r.name, label: r.name, labelEn: r.nameEn, floor: '#000', x0: s.x0!, y0: s.y0!, x1: s.x1!, y1: s.y1! };
};
const ROOM_BY_ID = new Map(MARS_RAW.rooms.map(r => [r.id, r]));
const rooms: Room[] = [...MARS_RAW.rooms.filter(r => r.id !== 'yasam'), ...MARS_RAW.rooms.filter(r => r.id === 'yasam')].map(roomOf);
const roomName = (id: string) => ROOM_BY_ID.get(id)?.name ?? id;
/** koridor cizgileri -> parca basina sinir kutusu (mini harita ve buyuk harita icin) */
const corridors: Rect[] = Object.values(MARS_RAW.corridors).flatMap(c => {
  const out: Rect[] = [], w = c.width / 2; let last = c.points[0];
  for (let i = 1; i < c.points.length; i++) { const p = c.points[i]; if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 60 && i < c.points.length - 1) continue;
    out.push({ x0: Math.min(last[0], p[0]) - w, y0: Math.min(last[1], p[1]) - w, x1: Math.max(last[0], p[0]) + w, y1: Math.max(last[1], p[1]) + w }); last = p; }
  return out;
});

// ---- esyalar (cizim katmanlari: floor -> ysort -> overhead) ----
const STALL_IDS = new Set(MARS_RAW.wcStallDoors.map(s => s.stall));
export const MARS_PROPS: Prop[] = PROPS.filter(p => p.draw && !STALL_IDS.has(p.id)).map(p => ({
  s: p.sprite, x: p.draw!.x, y: p.draw!.y, w: p.draw!.w, h: p.draw!.h, sortY: p.sortY ?? (p.rect ? p.rect[3] : p.draw!.y + p.draw!.h / 2),
  layer: p.layer ?? 'ysort', id: p.id, ...(p.states ? { states: p.states } : {}),
}));
const propById = (id: string) => PROPS.find(p => p.id === id);

// ---- isinlanma kapsulleri (vent yerine; allConnected) ----
const pods = MARS_RAW.teleportPods.pods;
const vents: Vent[] = pods.map((p, i) => ({ id: i, x: p.x, y: p.y, room: p.room === 'corridor' ? '' : roomName(p.room), links: pods.map((_, j) => j).filter(j => j !== i) }));

// ---- kameralar (tavan kubbesi; kirmizi isik noktanin 70 px ustunde) + konsol (Kamera Odasi monitorleri) ----
const cameras: MapCamera[] = MARS_RAW.cameras.map(c => ({ id: c.id, x: c.x, y: c.y, lx: c.x, ly: c.y - 70, r: c.viewRadius, name: c.name }));
const mon = propById('kamera.monitors')!;
const camConsole = marsNudge((mon.rect![0] + mon.rect![2]) / 2, mon.rect![3] + 50);

// ---- sabotajlar: Depo Yangini = reactor (2 nokta), Oksijen = o2 (4 salter), Toksin = toxin (fiskiye), Iletisim = comms (radar) ----
const SAB_KEY: Record<string, string> = { fire_storage: 'reactor', oxygen: 'o2', toxin: 'toxin', comms: 'comms' };
const sabFix: Record<string, { id: string; x: number; y: number }[]> = {}, sabCrit: Record<string, number> = {};
/** onarim noktasi -> esya kimligi (durum karesi: o2 salteri idle/pulled, radar ok/broken) */
export const MARS_FIX_PROP: Record<string, string> = {};
for (const s of MARS_RAW.sabotages) {
  const k = SAB_KEY[s.id]; if (!k) continue;
  sabFix[k] = s.fixPoints.map((f, i) => { const id = s.fixPoints.length > 1 ? k + 'ABCD'[i] : k; MARS_FIX_PROP[id] = f.prop; return { id, ...marsNudge(f.x, f.y) }; });
  if (s.lethal && s.seconds) sabCrit[k] = s.seconds * 1000;
}
export const MARS_SAB_NAMES: Record<string, { tr: string; en: string }> = Object.fromEntries(MARS_RAW.sabotages.map(s => [SAB_KEY[s.id], { tr: s.name, en: s.nameEn }]));

// ---- kapilar: 7 grup / 16 kapi (sabotaj kapilari) ----
const doors: Record<string, Rect[]> = {}, doorSprites: DoorSprite[] = [];
const GROUP_NAME = new Map(MARS_RAW.doorGroups.map(g => [g.group, g.name]));
for (const g of MARS_RAW.doorGroups) doors[g.name] = [];
for (const d of MARS_RAW.doors) {
  const gname = GROUP_NAME.get(d.group)!; doors[gname].push(rect(d.rect));
  doorSprites.push({ id: d.id, group: gname, rect: rect(d.rect), draw: d.draw, sortY: d.sortY, open: d.sprites.open, closed: d.sprites.closed });
}
// ---- WC kabinleri (sabotaj kapisi degil) ----
const stalls: Stall[] = MARS_RAW.wcStallDoors.map(s => { const p = propById(s.stall)!; return { id: s.id, x: s.x, y: s.y, rect: rect(s.rect), r: s.interactRadius, draw: p.draw!, sortY: p.sortY ?? p.rect![3], open: s.sprites.open, closed: s.sprites.closed }; });

// ---- gorevler: 11 nokta (3 gorsel). Mars gorev ekranlari sonra gelecek; simdilik mevcut Ciftlik panelleri (MARS_TASK_GAME) ----
/** Mars gorevi -> gecici panel (shared/taskdefs.ts; sunucu ayni panelin check() kuraliyla dogrular) */
export const MARS_TASK_GAME: Record<string, string> = {
  oxygen_pressure: 'fuse-box', water_filter: 'water-pump', unclog_drain: 'tractor-repair', heat_food: 'kitchen-stove',
  health_scan: 'medical-scanner', soil_analysis: 'hay-bales', meteor_defense: 'trophy-polish', feed_capsules: 'feed-machine',
  data_disks: 'market-shelves', camera_calibration: 'camera-monitors', data_transfer: 'wiring-panel', data_transfer_upload: 'cash-register',
};
const minMs = (game: string) => TASKS.find(t => t.id === game)!.minMs;
export const MARS_TASK_NAMES: Record<string, { tr: string; en: string }> = {};
const stations: Station[] = MARS_RAW.tasks.map(t => {
  const id = 'm.' + t.id, game = MARS_TASK_GAME[t.id];
  MARS_TASK_NAMES[id] = { tr: t.name, en: t.nameEn };
  if (t.steps) {
    const dl = t.steps.find(s => s.step === 'download')!, ul = t.steps.find(s => s.step === 'upload')!;
    const up = marsNudge(ul.x!, ul.y!), ug = MARS_TASK_GAME[t.id + '_upload'];
    return { id, name: 'task.' + id, room: roomName(ul.room!), ...up, kind: t.length, game, minMs: minMs(game),
      steps: [{ game, minMs: minMs(game), pts: dl.pickOneOf!.map(p => marsNudge(p.x, p.y)) }, { game: ug, minMs: minMs(ug), pts: [up] }] };
  }
  return { id, name: 'task.' + id, room: roomName(t.room), ...marsNudge(t.x!, t.y!), kind: t.length, game, minMs: minMs(game), ...(t.visual ? { visual: true, prop: t.prop } : {}) };
});

const em = MARS_RAW.emergencyButton;
export const MARS: MapDef = {
  id: 'mars', name: MARS_RAW.name, nameEn: MARS_RAW.nameEn, rooms, corridors, labels: false, bg: 'map.mars', tiles: 'map-mars',
  obstacles: [{ x: em.x, y: em.y, r: 1 }], // acil durum dugmesi (r 1: carpismasiz; masa izgarada kati)
  props: MARS_PROPS, vents, stations, teleport: true,
  spawn: { x: MARS_RAW.spawn.center[0], y: MARS_RAW.spawn.center[1], r: 330 }, spawnPts: MARS_RAW.spawn.points,
  emergency: { x: em.x, y: em.y },
  bounds: { x0: 0, y0: 0, x1: MARS_RAW.worldSize[0], y1: MARS_RAW.worldSize[1] },
  grid: { cell: CELL, cols: G.cols, rows: G.rows, data },
  doors, doorRooms: MARS_RAW.doorGroups.map(g => g.name), doorSprites, stalls,
  cameras, camConsole, sab: { kinds: ['reactor', 'o2', 'toxin', 'comms'], fix: sabFix, crit: sabCrit },
};
/** Mars kapi kurallari (Zeyd v0.0.7 (1)); her iki haritada da ayni uygulanir */
export const DOOR_RULES = MARS_RAW.doorRules;
