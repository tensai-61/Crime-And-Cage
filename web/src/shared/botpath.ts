// Bot yol bulma: 24 birimlik izgarada BFS, oyuncuyla AYNI carpisma (walkable, oyuncu yaricapi dahil). Antrenman botlari ve testler kullanir.
import type { MapDef } from './maps/types.js';
import { walkable } from './map.js';

export type Pt = { x: number; y: number };
const G = 24;
const cache = new WeakMap<MapDef, Map<string, boolean>>();
function okc(m: MapDef, x: number, y: number): boolean {
  let c = cache.get(m); if (!c) { c = new Map(); cache.set(m, c); }
  const k = `${x},${y}`; let v = c.get(k);
  if (v === undefined) { v = walkable(m, x, y) && walkable(m, x + 6, y) && walkable(m, x - 6, y) && walkable(m, x, y + 6) && walkable(m, x, y - 6); c.set(k, v); } // 6 birim pay: takip toleransi
  return v;
}
function snap(m: MapDef, p: Pt): [number, number] {
  const H = G / 2, x = Math.round((p.x - H) / G) * G + H, y = Math.round((p.y - H) / G) * G + H; // izgara hucre merkezleri
  for (let r = 0; r < 16; r++) for (const [dx, dy] of [[0, 0], [G, 0], [-G, 0], [0, G], [0, -G], [G, G], [-G, -G], [G, -G], [-G, G]]) if (okc(m, x + dx * r, y + dy * r)) return [x + dx * r, y + dy * r];
  return [x, y];
}
/** from -> to yol noktalari (to dahil). Yol yoksa [to] (dogrudan yuru). 8 yonlu, kose kesmeden. */
export function findPath(m: MapDef, from: Pt, to: Pt, maxNodes = 120000): Pt[] {
  const [sx, sy] = snap(m, from), [gx, gy] = snap(m, to), k = (x: number, y: number) => `${x},${y}`;
  const prev = new Map<string, string | null>([[k(sx, sy), null]]); const q: [number, number][] = [[sx, sy]]; let found = false;
  for (let i = 0; i < q.length && i < maxNodes; i++) {
    const [x, y] = q[i]; if (x === gx && y === gy) { found = true; break; }
    for (const [dx, dy] of [[G, 0], [-G, 0], [0, G], [0, -G], [G, G], [G, -G], [-G, G], [-G, -G]]) {
      const nx = x + dx, ny = y + dy, nk = k(nx, ny);
      if (prev.has(nk) || !okc(m, nx, ny)) continue;
      if (dx && dy && (!okc(m, x + dx, y) || !okc(m, x, y + dy))) continue;
      if (!walkable(m, x + dx / 2, y + dy / 2)) continue; // ara nokta (ince kose)
      prev.set(nk, k(x, y)); q.push([nx, ny]);
    }
  }
  if (!found) return [to];
  const out: Pt[] = []; let c: string | null | undefined = k(gx, gy);
  while (c) { const [x, y] = c.split(',').map(Number); out.unshift({ x, y }); c = prev.get(c); }
  // ayni dogrultudaki ara noktalari ayikla (daha akici yuruyus)
  const slim: Pt[] = [];
  for (let i = 0; i < out.length; i++) {
    const a = out[i - 1], b = out[i], c2 = out[i + 1]; // komsu adimlar tam ayni yondeyse ara noktayi at (kose kesmez)
    if (a && c2 && b.x - a.x === c2.x - b.x && b.y - a.y === c2.y - b.y) continue;
    slim.push(b);
  }
  slim.push(to);
  return slim;
}
