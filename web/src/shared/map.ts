// Harita fizigi (istemci + sunucu ayni kod). Veriler maps/ altinda.
import { PLAYER_RADIUS, MapId } from './constants.js';
import { getMap, MapDef, Rect, Room } from './maps/index.js';
export type { MapDef, Rect, Room };

export const MAPS = { skeld: getMap('skeld'), lobby: getMap('lobby'), mars: getMap('mars'), cargo: getMap('cargo'), beykoz: getMap('beykoz') } as Record<MapId, MapDef>;
/** v0.0.7 (1) / v0.1.0 (1) oynanabilir haritalar (lobi ayari gameMap: 0 = Ciftlik, 1 = Mars, 2 = Kargo Gemisi) */
export const GAME_MAPS = ['skeld', 'mars', 'cargo', 'beykoz'] as const;
export type GameMapId = typeof GAME_MAPS[number];
export const gameMapOf = (idx: unknown): GameMapId => (idx === 1 ? 'mars' : idx === 2 ? 'cargo' : idx === 3 ? 'beykoz' : 'skeld');
export const mapLabel = (id: MapId, lang = 'tr') => { const m = MAPS[id]; return lang === 'en' && m.nameEn ? m.nameEn : m.name; };
export const MAP_NAME = MAPS.skeld.name;
export const ROOMS = MAPS.skeld.rooms;
export const CORRIDORS = MAPS.skeld.corridors;
export const VENTS = MAPS.skeld.vents;
export const CAF_TABLE = MAPS.skeld.obstacles[0];
export const CAF_SIDE_TABLES = MAPS.skeld.obstacles.slice(1);
export const MAP_BOUNDS = MAPS.skeld.bounds;
export const SPAWN_RADIUS = MAPS.skeld.spawn.r;
export const LOBBY_ROOM = MAPS.lobby.rooms[0];
export const LOBBY_LAPTOP = MAPS.lobby.obstacles[0];

const INSET = PLAYER_RADIUS;
/** Izgara hucresi: 0 duvar, 1 yurunur, 2 su. */
export function gridAt(map: MapDef, x: number, y: number): number {
  const g = map.grid!; const c = Math.floor(x / g.cell), r = Math.floor(y / g.cell);
  return c < 0 || r < 0 || c >= g.cols || r >= g.rows ? 0 : g.data[r * g.cols + c];
}
const D = INSET * 0.75;
export function walkable(map: MapDef, x: number, y: number): boolean {
  if (map.grid) {
    for (const o of map.obstacles) { const dx = x - o.x, dy = y - o.y, rr = o.r + INSET; if (o.r > 1 && dx * dx + dy * dy < rr * rr) return false; }
    return gridAt(map, x, y) === 1 && gridAt(map, x + D, y) === 1 && gridAt(map, x - D, y) === 1 && gridAt(map, x, y + D) === 1 && gridAt(map, x, y - D) === 1
      && gridAt(map, x + D, y + D) === 1 && gridAt(map, x - D, y - D) === 1 && gridAt(map, x + D, y - D) === 1 && gridAt(map, x - D, y + D) === 1;
  }
  for (const o of map.obstacles) { const dx = x - o.x, dy = y - o.y, rr = o.r + INSET; if (dx * dx + dy * dy < rr * rr) return false; }
  const inR = (r: Rect) => x >= r.x0 + INSET && x <= r.x1 - INSET && y >= r.y0 + INSET && y <= r.y1 - INSET;
  for (const r of map.rooms) if (inR(r)) return true;
  for (const r of map.corridors) if (inR(r)) return true;
  return false;
}
export function roomAt(map: MapDef, x: number, y: number): Room | null {
  for (const r of map.rooms) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1 && inShape(r, x, y)) return r;
  return null;
}
/** v0.0.7 (1) Mars: elips / cokgen oda */
function inShape(r: Room, x: number, y: number): boolean {
  const s = r.shape; if (!s) return true;
  if (s.type === 'ellipse') { const dx = (x - s.cx) / s.rx, dy = (y - s.cy) / s.ry; return dx * dx + dy * dy <= 1; }
  let inside = false; const p = s.points;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) inside = !inside; }
  return inside;
}
const inRect = (r: Rect, x: number, y: number, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && y >= r.y0 - pad && y <= r.y1 + pad;
/** v0.0.7 (2) N7: kapali kapiya (INSET payi dahil) girmis olan oyuncu kapiyi GECEMEZ; yalniz uzaklasabilir ya da kapi boyunca kayabilir.
 *  d = isaretli uzaklik (kapinin icinde negatif). Pay icindeyken adim, kapiya yaklasmiyorsa (d azalmiyorsa) serbest. */
const rectD = (r: Rect, x: number, y: number) => Math.max(r.x0 - x, x - r.x1, r.y0 - y, y - r.y1);
/** blocked: kapali kapilar. Zaten kapinin icindeyse (ya da payinda) uzaklasabilir/yanlamasina kayabilir (sikismaz) ama icinden gecemez. */
export function moveWithCollision(map: MapDef, x: number, y: number, dx: number, dy: number, blocked: Rect[] = []): { x: number; y: number } {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
  const sx = dx / steps, sy = dy / steps;
  const ok = (nx: number, ny: number) => walkable(map, nx, ny) && (!blocked.length || !blocked.some(b => { const dn = rectD(b, nx, ny); return dn <= INSET && dn < rectD(b, x, y); }));
  for (let i = 0; i < steps; i++) { if (sx !== 0 && ok(x + sx, y)) x += sx; if (sy !== 0 && ok(x, y + sy)) y += sy; }
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 };
}
/** v0.0.7 (2) N9 Ninja atilmasi: moveWithCollision ile ayni yol, ama bitis noktasi HER ZAMAN yurunebilir: yolun son yurunebilir noktasinda biter
 *  (baslangic de yurunemezse oldugu yerde kalir). Adimlar 8 birimden kisa parcalara bolunur. */
export function dashMove(map: MapDef, x: number, y: number, dx: number, dy: number, blocked: Rect[] = []): { x: number; y: number } {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
  let cx = x, cy = y, lx = x, ly = y; const startOk = walkable(map, x, y);
  for (let i = 0; i < n; i++) {
    const r = moveWithCollision(map, cx, cy, dx / n, dy / n, blocked); cx = r.x; cy = r.y;
    if (walkable(map, cx, cy)) { lx = cx; ly = cy; }
  }
  return startOk || walkable(map, lx, ly) ? { x: lx, y: ly } : { x, y };
}
export function moveGhost(x: number, y: number, dx: number, dy: number, map: MapDef = MAPS.skeld) {
  const B = map.bounds;
  return { x: Math.round(Math.max(B.x0, Math.min(B.x1, x + dx)) * 100) / 100, y: Math.round(Math.max(B.y0, Math.min(B.y1, y + dy)) * 100) / 100 };
}
export function spawnPoint(mapId: MapId, index: number, total: number): { x: number; y: number } {
  const m = MAPS[mapId], S = m.spawn;
  if (mapId === 'lobby') { const a = (index / Math.max(1, total)) * Math.PI * 2; return { x: Math.round(Math.cos(a) * 300) + S.x, y: Math.round(Math.sin(a) * 200) + S.y }; }
  if (m.spawnPts?.length) { // v0.0.7 (1) Mars: Yasam Ussu masasinin etrafindaki halka (12 nokta; fazlasi ayni elips uzerinde arada)
    const P = m.spawnPts, n = P.length;
    if (total <= n) { const p = P[Math.floor(index * n / Math.max(1, total)) % n]; if (walkable(m, p.x, p.y)) return { ...p }; }
    const rx = Math.max(...P.map(p => Math.abs(p.x - S.x))), ry = Math.max(...P.map(p => Math.abs(p.y - S.y)));
    const a = -Math.PI / 2 + (index / Math.max(1, total)) * Math.PI * 2, x = Math.round(S.x + Math.cos(a) * rx), y = Math.round(S.y + Math.sin(a) * ry);
    if (walkable(m, x, y)) return { x, y };
    return [...P].sort((p, q) => Math.hypot(p.x - x, p.y - y) - Math.hypot(q.x - x, q.y - y))[0];
  }
  const a = -Math.PI / 2 + (index / Math.max(1, total)) * Math.PI * 2;
  const x = Math.round(S.x + Math.cos(a) * S.r), y = Math.round(S.y + Math.sin(a) * S.r);
  if (walkable(m, x, y)) return { x, y };
  // v0.0.5: halka bir harita esyasina (cit, balya) denk gelirse merkeze dogru en yakin yurunur noktaya kay
  for (let k = 1; k <= 12; k++) { const r = S.r * (1 - k / 12), px = Math.round(S.x + Math.cos(a) * r), py = Math.round(S.y + Math.sin(a) * r); if (walkable(m, px, py)) return { x: px, y: py }; }
  return { x: S.x, y: S.y };
}
