// Duvar arkasi gorus: oda/koridor disi alan (duvar) gorusu keser. Masalar keser degil.
import type { MapDef, Rect } from './maps/types.js';
export function open(map: MapDef, x: number, y: number): boolean {
  if (map.grid) { const g = map.grid, c = Math.floor(x / g.cell), r = Math.floor(y / g.cell); return c >= 0 && r >= 0 && c < g.cols && r < g.rows && g.data[r * g.cols + c] !== 0; }
  for (const r of map.rooms) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
  for (const r of map.corridors) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
  return false;
}
const STEP = 20;
/** v0.0.7 (2) Bug 1: kapali kapi / kabin dikdortgeni gorusu duvar gibi keser (dogru-dikdortgen kesisimi; ic noktadan baslayan isin engellenmez). */
function segHitsRect(ax: number, ay: number, bx: number, by: number, r: Rect): boolean {
  if (ax >= r.x0 && ax <= r.x1 && ay >= r.y0 && ay <= r.y1) return false;
  let t0 = 0, t1 = 1; const dx = bx - ax, dy = by - ay;
  const clip = (p: number, q: number) => { if (p === 0) return q >= 0; const t = q / p; if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } return true; };
  return clip(-dx, ax - r.x0) && clip(dx, r.x1 - ax) && clip(-dy, ay - r.y0) && clip(dy, r.y1 - ay) && t0 <= t1;
}
const blockedByDoor = (doors: readonly Rect[], ax: number, ay: number, bx: number, by: number) => doors.length > 0 && doors.some(r => segHitsRect(ax, ay, bx, by, r));
/** doors: kapali kapi/kabin dikdortgenleri (v0.0.7 (2)) */
export function lineOfSight(map: MapDef, a: { x: number; y: number }, b: { x: number; y: number }, doors: readonly Rect[] = []): boolean {
  if (blockedByDoor(doors, a.x, a.y, b.x, b.y)) return false;
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / STEP);
  for (let i = 1; i < n; i++) { const t = i / n; if (!open(map, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false; }
  return true;
}
/** Gorus poligonu: rays isin, her biri duvara, kapali kapiya ya da r'ye kadar. */
export function visibilityPolygon(map: MapDef, x: number, y: number, r: number, rays = 180, doors: readonly Rect[] = []): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let d = 0;
    while (d < r && open(map, x + dx * (d + STEP), y + dy * (d + STEP)) && !blockedByDoor(doors, x, y, x + dx * (d + STEP), y + dy * (d + STEP))) d += STEP;
    if (d < r) { let lo = d, hi = d + STEP; for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (open(map, x + dx * m, y + dy * m) && !blockedByDoor(doors, x, y, x + dx * m, y + dy * m)) lo = m; else hi = m; } d = lo + 30; } else d = r;
    out.push({ x: x + dx * Math.min(d, r), y: y + dy * Math.min(d, r) });
  }
  return out;
}
