// "Çiftlik" haritasi (Crime and Cage, varsayilan oyun haritasi). Ic kimlik 'skeld' olarak kaldi (protokol/test uyumu).
// Carpisma: farm-gen.ts izgarasi (scripts/farm-grid.py ile siniflandirilmis PNG'den). Gorsel: manifest 'map.farm'.
// Oda dikdortgenleri sadece isim/etiket ve kapi icin yaklasik sinirlardir; Hami'nin katmanli cizimi gelince guncellenir.
import type { MapDef, Room, Rect, Station } from './types.js';
import { FARM_GRID } from './farm-gen.js';
import { FARM_SCALE as S, FARM_VENTS, FARM_VENT_NETWORKS, FARM_BELL, FARM_DOOR_ROOMS, FARM_TASK_SPOTS } from './farm-data.js';
import { TASKS } from '../taskdefs.js';
import { FARM_PROPS, FARM_POINT_FIX, FARM_OPEN_RECTS } from './farm-props.js';
export { FARM_PROPS, FARM_POINT_FIX, FARM_OPEN_RECTS };

const data = new Uint8Array(FARM_GRID.cols * FARM_GRID.rows);
{ let i = 0; for (const m of FARM_GRID.rle.matchAll(/(\d+)([#.~])/g)) { const v = m[2] === '#' ? 0 : m[2] === '.' ? 1 : 2; data.fill(v, i, i + +m[1]); i += +m[1]; } }
const CELL = FARM_GRID.cell * S;
/** v0.0.4: traktor kati alani (geriye uyumluluk); v0.0.5: tum esyalar farm-props.ts FARM_PROPS'ta. */
/** map-v4: ocagin (yemek.stove) guneyinde kalan, ana bolgeden kopuk 96x24'luk yurunur cep -> kapatilir (sikisma cebi olmasin). */
/** v0.0.5 (3): zemine boyali (karoda) dis mekan esyalari icin kati ayak kutulari (cit, lahana, saman rulosu, agac govdesi,
 *  araba, kasa, yalak, cuval). Kutular cizimin opak ayak bandindan (alt kenar) alinmistir; tavuk ustunden/icinden gecemez. */
export const FARM_BAKED_SOLIDS: (Rect & { id: string })[] = [
  { id: 'tarla.hay_roll', x0: 1000, y0: 2430, x1: 1220, y1: 2505 },
  { id: 'tarla.cabbages', x0: 1550, y0: 2450, x1: 2180, y1: 2820 },
  { id: 'tarla.wheat', x0: 2200, y0: 2600, x1: 2300, y1: 2760 },
  { id: 'tarla.fence2', x0: 1320, y0: 2940, x1: 1590, y1: 2990 },
  { id: 'tarla.fence3', x0: 1724, y0: 2940, x1: 1990, y1: 2990 },
  { id: 'tarla.fence4', x0: 2090, y0: 2940, x1: 2360, y1: 2990 },
  { id: 'bahce.cart', x0: 1070, y0: 3080, x1: 1370, y1: 3185 },
  { id: 'bahce.crates', x0: 870, y0: 3240, x1: 1080, y1: 3340 },
  { id: 'bahce.sacks', x0: 940, y0: 3720, x1: 1080, y1: 3790 },
  { id: 'bahce.tree1', x0: 2700, y0: 3100, x1: 2830, y1: 3180 },
  { id: 'bahce.trough', x0: 3050, y0: 3180, x1: 3320, y1: 3290 },
  { id: 'bahce.tree2', x0: 2950, y0: 2400, x1: 3070, y1: 2470 },
  { id: 'avlu.tree3', x0: 3990, y0: 2830, x1: 4130, y1: 2900 },
  { id: 'avlu.fence5', x0: 3650, y0: 3020, x1: 3890, y1: 3064 },
  { id: 'avlu.hay_roll', x0: 4400, y0: 2890, x1: 4616, y1: 2970 },
  { id: 'avlu.fence6', x0: 4596, y0: 3000, x1: 4844, y1: 3050 },
  { id: 'avlu.tree4', x0: 5510, y0: 2830, x1: 5630, y1: 2900 },
];
export const FARM_FILL_RECTS: Rect[] = [{ x0: 6888, y0: 1776, x1: 6984, y1: 1800 }, ...FARM_BAKED_SOLIDS];
export const FARM_SOLID_RECTS: Rect[] = [...FARM_PROPS.filter(p => p.solid).map(p => p.rect), ...FARM_FILL_RECTS];
const cellAt = (x: number, y: number) => { const c = Math.floor(x / CELL), r = Math.floor(y / CELL); return c < 0 || r < 0 || c >= FARM_GRID.cols || r >= FARM_GRID.rows ? 0 : data[r * FARM_GRID.cols + c]; };
/** Yurunur ve etrafi da acik (oyuncu yaricapi) en yakin hucre merkezine kaydir. */
function nudge(px: number, py: number): { x: number; y: number } {
  const x = px * S, y = py * S, O = [-40, -24, 0, 24, 40], ok = (cx: number, cy: number) => O.every(dx => O.every(dy => cellAt(cx + dx, cy + dy) === 1));
  if (ok(x, y)) return { x, y };
  for (let r = 1; r < 30; r++) for (let a = 0; a < 16; a++) { const cx = x + Math.cos(a / 8 * Math.PI) * r * 12, cy = y + Math.sin(a / 8 * Math.PI) * r * 12; if (ok(cx, cy)) return { x: Math.round(cx), y: Math.round(cy) }; }
  return { x, y };
}
const R = (name: string, label: string, x0: number, y0: number, x1: number, y1: number): Room => ({ name, label, x0: x0 * S, y0: y0 * S, x1: x1 * S, y1: y1 * S, floor: '#000' });
// Siralama onemli: roomAt ilk eslesmeyi doner (buyuk cimenlik en sonda).
const rooms: Room[] = [
  R('Tarla', 'Tarla', 62, 100, 325, 612), R('Köprü (yatay)', 'Köprü', 325, 250, 1225, 375), R('Köprü (dikey)', 'Köprü', 137, 612, 262, 862),
  R('Gişe', 'Gişe', 25, 862, 262, 1087), R('Depo', 'Depo', 20, 1092, 200, 1237), R('Kümes 2', 'Kümes 2', 20, 1237, 200, 1420),
  R('Kamera Odası', 'Kamera Odası', 1227, 455, 1445, 750), R('Giriş', 'Giriş', 1227, 33, 1420, 455), R('Kiler', 'Kiler', 1420, 33, 2085, 410),
  R('Kupa Odası', 'Kupa Odası', 1420, 410, 2085, 760), R('Sağlık Odası', 'Sağlık Odası', 2100, 25, 2500, 200), R('Yemek Salonu', 'Yemek Salonu', 2150, 300, 2400, 612),
  R('Banyolar', 'Banyolar', 2400, 200, 2500, 750), R('Havuz', 'Havuz', 2112, 750, 2512, 1037), R('Traktör Hangarı', 'Traktör Hangarı', 687, 1045, 900, 1425),
  R('Kümesler', 'Kümesler', 1362, 1220, 1875, 1420), R('Market', 'Market', 1875, 1220, 2512, 1420), R('Çardak', 'Çardak', 400, 1150, 560, 1420),
  R('Çiftlik', 'Çiftlik', 462, 800, 800, 962), R('Patika', 'Patika', 962, 975, 2225, 1220), R('Tarla', 'Tarla', 0, 0, 1225, 800),
  R('Büyük Çimenlik', 'Büyük Çimenlik', 0, 750, 2560, 1440),
];
/** Kapi: oda kenarinda iceri+disari yurunur hucre dizisi (kisa olanlar; uzun acik kenarlar kapi sayilmaz). */
function doorsOf(room: Room): Rect[] {
  const out: Rect[] = [], c0 = Math.floor(room.x0 / CELL), c1 = Math.floor(room.x1 / CELL), r0 = Math.floor(room.y0 / CELL), r1 = Math.floor(room.y1 / CELL);
  const at = (c: number, r: number) => cellAt(c * CELL + 1, r * CELL + 1) === 1;
  const edges: [number, number, number, number, boolean][] = [[c0, r0, 0, -1, true], [c0, r1, 0, 1, true], [c0, r0, -1, 0, false], [c1, r0, 1, 0, false]];
  for (const [ec, er, ox, oy, horiz] of edges) {
    const n = horiz ? c1 - c0 : r1 - r0; let run = -1;
    for (let i = 0; i <= n + 1; i++) {
      const c = horiz ? ec + i : ec, r = horiz ? er : er + i;
      const open = i <= n && at(c, r) && at(c + ox, r + oy) && at(c - ox, r - oy);
      if (open && run < 0) run = i;
      if (!open && run >= 0) {
        if (i - run <= 14) {
          const a = run, b = i - 1;
          out.push(horiz ? { x0: (ec + a) * CELL, y0: (er - 1) * CELL, x1: (ec + b + 1) * CELL, y1: (er + 2) * CELL }
                         : { x0: (ec - 1) * CELL, y0: (er + a) * CELL, x1: (ec + 2) * CELL, y1: (er + b + 1) * CELL });
        }
        run = -1;
      }
    }
  }
  return out;
}
// kati esyalar nokta kaydirmadan (nudge) once islenir: gorev noktasi traktorden uzak, yurunur hucreye kayar
for (const r of FARM_OPEN_RECTS) for (let y = Math.floor(r.y0 / CELL); y < Math.ceil(r.y1 / CELL); y++) for (let x = Math.floor(r.x0 / CELL); x < Math.ceil(r.x1 / CELL); x++) { const i = y * FARM_GRID.cols + x; if (data[i] === 0) data[i] = 1; }
for (const r of FARM_SOLID_RECTS) for (let y = Math.floor(r.y0 / CELL); y < Math.ceil(r.y1 / CELL); y++) for (let x = Math.floor(r.x0 / CELL); x < Math.ceil(r.x1 / CELL); x++) { const i = y * FARM_GRID.cols + x; if (data[i] === 1) data[i] = 2; }
/** boyali izgara merkezi yurunur ise aynen, degilse ona en yakin yurunur hucre; veri yoksa eski kaynak nokta */
const ventAt = (v: { id: number; px: number; py: number }) => { const a = FARM_POINT_FIX.vents[v.id - 1]; if (!a) return nudge(v.px, v.py); const fits = [[0, 0], [24, 0], [-24, 0], [0, 24], [0, -24], [24, 24], [-24, -24], [24, -24], [-24, 24]].every(([dx, dy]) => data[Math.floor((a.y + dy) / CELL) * FARM_GRID.cols + Math.floor((a.x + dx) / CELL)] === 1); return fits ? { x: a.x, y: a.y } : nudge(a.x / S, a.y / S); };
const vents = FARM_VENTS.slice().sort((a, b) => a.id - b.id).map(v => ({ id: v.id - 1, ...ventAt(v), links: (FARM_VENT_NETWORKS.find(n => n.includes(v.id)) ?? []).filter(x => x !== v.id).map(x => x - 1) }));
/** Gorevler: shared/taskdefs.ts (tur, sure) + farm-data.ts FARM_TASK_SPOTS (konum). game = gorev kimligi. */
/** v0.0.6 (2) N3 (Halis): 'kitchen-stove' isaret noktasi (7035,1812) duvar kosesinde kaldigi icin nudge onu ocagin ARKASINDAKI
 *  48 px'lik dar araliga (6962,1635) itiyordu (yalniz ocagin etrafindan dolasarak, darbogazdan girilebiliyordu). Nokta ocagin
 *  onune/batisina, acik zemine alindi. Dunya birimi. */
export const FARM_STATION_FIX: Record<string, { x: number; y: number }> = { 'kitchen-stove': { x: 6855, y: 1716 } };
const stations: Station[] = TASKS.map(t => { const sp = FARM_TASK_SPOTS.find(s => s.id === t.id)!; const fx = FARM_STATION_FIX[t.id]; return { id: t.id, name: `task.${t.id}`, room: t.room, ...(fx ? nudge(fx.x / S, fx.y / S) : nudge(sp.px, sp.py)), kind: t.kind, game: t.id, minMs: t.minMs }; });
/** Elle yerlestirilen kapilar (kaynak px): Tarla'nin dogu/guney agizlari, Kiler->Kupa gecidi. */
const px = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0: x0 * S, y0: y0 * S, x1: x1 * S, y1: y1 * S });
const MANUAL_DOORS: Record<string, Rect[]> = {
  'Tarla': [px(300, 240, 350, 390), px(120, 595, 280, 635)],
  'Kiler–Kupa Odası': [px(1975, 365, 2080, 400)],
};
const bell = nudge(FARM_BELL.px, FARM_BELL.py);
const spawn = nudge(1650, 910);
export const FARM_POINT = nudge;
export const FARM: MapDef = {
  id: 'skeld', name: 'Çiftlik', rooms, corridors: [], labels: false, bg: 'map.farm',
  // v0.0.5: zil/vent/konsol boyali haritada cizili (yer tutucu sprite yok); zilin carpismasi farm-props.json'daki rect
  obstacles: [{ x: bell.x, y: bell.y - 10, r: 1 }], // (r 1: carpismasiz; CAF_TABLE uyumlulugu)
  props: [
    // v0.0.5: sprite'i olan harita esyalari (Muammer'in yeni cizimleri; null = haritada zaten cizili)
    ...FARM_PROPS.filter(p => p.sprite).map(p => { const d = p.draw ?? { x: (p.rect.x0 + p.rect.x1) / 2, y: (p.rect.y0 + p.rect.y1) / 2, w: p.rect.x1 - p.rect.x0, h: p.rect.y1 - p.rect.y0 }; return { s: p.sprite!, ...d, sortY: p.sortY }; }),
  ],
  vents, stations, spawn: { ...spawn, r: 330 }, emergency: bell,
  bounds: { x0: 0, y0: 0, x1: FARM_GRID.cols * CELL, y1: FARM_GRID.rows * CELL },
  grid: { cell: CELL, cols: FARM_GRID.cols, rows: FARM_GRID.rows, data },
  doors: Object.fromEntries(FARM_DOOR_ROOMS.map(d => [d.room, MANUAL_DOORS[d.room] ?? doorsOf(rooms.find(r => r.name === d.room)!)])),
};
