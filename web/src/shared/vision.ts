// Duvar arkasi gorus: oda/koridor disi alan (duvar) gorusu keser. Masalar keser degil.
import type { MapDef } from './maps/types.js';
export function open(map: MapDef, x: number, y: number): boolean {
  if (map.grid) { const g = map.grid, c = Math.floor(x / g.cell), r = Math.floor(y / g.cell); return c >= 0 && r >= 0 && c < g.cols && r < g.rows && g.data[r * g.cols + c] !== 0; }
  for (const r of map.rooms) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
  for (const r of map.corridors) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return true;
  return false;
}
const STEP = 20;
export function lineOfSight(map: MapDef, a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  const d = Math.hypot(b.x - a.x, b.y - a.y), n = Math.ceil(d / STEP);
  for (let i = 1; i < n; i++) { const t = i / n; if (!open(map, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false; }
  return true;
}
/** Gorus poligonu: rays isin, her biri duvara ya da r'ye kadar. */
export function visibilityPolygon(map: MapDef, x: number, y: number, r: number, rays = 180): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    let d = 0;
    while (d < r && open(map, x + dx * (d + STEP), y + dy * (d + STEP))) d += STEP;
    if (d < r) { let lo = d, hi = d + STEP; for (let k = 0; k < 4; k++) { const m = (lo + hi) / 2; if (open(map, x + dx * m, y + dy * m)) lo = m; else hi = m; } d = lo + 30; } else d = r;
    out.push({ x: x + dx * Math.min(d, r), y: y + dy * Math.min(d, r) });
  }
  return out;
}
