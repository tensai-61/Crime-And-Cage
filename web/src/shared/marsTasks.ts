// v0.0.7 (2): Mars final gorev panelleri - saf yardimcilar (istemci + testler).
import MARS from './data/mars-tasks.json' with { type: 'json' };
export type Box = [number, number, number, number];
export interface MarsTaskDef { id: string; file: string; visual: boolean; title: string; titleEn: string; instruction: string; elements: Record<string, Box> }
export const MARS_PANELS = (MARS as unknown as { panel: Box; backdrop: number; tasks: Record<string, MarsTaskDef> }).tasks;
export const MARS_PANEL_KEYS = Object.keys(MARS_PANELS);
/** Mars istasyonu (+ adim) -> Mars panel anahtari ('01'..'11b'). Mars disi istasyonlar null (Ciftlik paneli acilir). */
export function marsPanelKey(stationId: string, step = 0): string | null {
  if (!stationId.startsWith('m.')) return null;
  const id = stationId.slice(2);
  if (id === 'data_transfer') return step >= 1 ? '11b' : '11a';
  return MARS_PANEL_KEYS.find(k => MARS_PANELS[k].id === id) ?? null;
}
const overlapLen = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);
/** Yan yana duran ve yatayda cakisan kutulari cakismanin ortasindan boler (09: raflar ~10-23 px cakisiyor). */
export function splitOverlaps(boxes: Record<string, Box>, ids: string[]): Record<string, Box> {
  const out: Record<string, Box> = Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, [...b] as Box]));
  const sorted = ids.slice().sort((a, b) => out[a][0] - out[b][0]);
  for (let i = 0; i + 1 < sorted.length; i++) {
    const a = out[sorted[i]], b = out[sorted[i + 1]];
    const ar = a[0] + a[2], bl = b[0];
    if (ar > bl && overlapLen(a[1], a[1] + a[3], b[1], b[1] + b[3]) > 0) { const mid = Math.round((ar + bl) / 2); a[2] = mid - a[0]; b[2] = b[0] + b[2] - mid; b[0] = mid; }
  }
  return out;
}
export function boxesOverlap(a: Box, b: Box): boolean { return overlapLen(a[0], a[0] + a[2], b[0], b[0] + b[2]) > 0 && overlapLen(a[1], a[1] + a[3], b[1], b[1] + b[3]) > 0; }
/** 09 disk renkleri (soldan saga, resimden): yesil, sari, kirmizi, mavi */
export const DISK_COLORS = ['yesil', 'sari', 'kirmizi', 'mavi'];
export const VIALS = ['kirmizi', 'sari', 'yesil'];
/** 06: tuplerin rafta durdugu yerler karistirilir; sonuc asla sirali (kimlik) dizilim olmaz. order[slot] = tup indeksi */
export function shuffleTubes(n = 3, rnd: () => number = Math.random): number[] {
  for (let tries = 0; tries < 50; tries++) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.some((v, i) => v !== i)) return a;
  }
  return Array.from({ length: n }, (_, i) => (i + 1) % n);
}
