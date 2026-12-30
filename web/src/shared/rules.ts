// v0.0.6 ortak oyun kurallari (istemci + sunucu ayni kod; birim testli): duvar arkasi etkilesim, hayalet yetenekleri,
// vent yakinligi, rapor menzili, isimlik yerlesimi, toplanti etiketi.
import type { MapDef } from './maps/types.js';
import { lineOfSight, open } from './vision.js';
import { REPORT_DIST, USE_DIST, VENT_DIST } from './constants.js';

type P = { x: number; y: number };
const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);

/** Hedefe duvardan gecmeden ulasilabiliyor mu. Istasyon/ceset kendisi bir esyanin ya da duvar kenarinin icinde olabilir:
 *  hedefin etrafindaki (yaricap pad) acik noktalardan herhangi birine gorus yeterli; oyuncunun kendi hucresi kapaliysa
 *  (hayalet duvar icinde) gorus yok sayilir. */
export function reachable(map: MapDef, from0: P, to: P, pad = 70): boolean {
  // oyuncu merkezi bir esyanin kenar hucresine dusebilir (carpisma yaricapi): 60 px icindeki en yakin acik nokta kullanilir
  const from = open(map, from0.x, from0.y) ? from0 : nearOpen(map, from0, 60);
  if (!from) return false;
  if (lineOfSight(map, from, to)) return true;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, q = { x: to.x + Math.cos(a) * pad, y: to.y + Math.sin(a) * pad };
    if (open(map, q.x, q.y) && lineOfSight(map, from, q) && lineOfSight(map, q, to)) return true;
  }
  return false;
}

function nearOpen(map: MapDef, p: P, r: number): P | null {
  for (const d of [20, 40, r]) for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, q = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }; if (open(map, q.x, q.y)) return q; }
  return null;
}

/** Gorev istasyonu kullanilabilir mi: menzil + duvar. Hayaletler duvardan gecer (Among Us gibi): yalnizca menzil. */
export function canUseStation(map: MapDef, p: P, st: P, alive: boolean, range = USE_DIST): boolean {
  if (dist(p, st) > range) return false;
  return alive ? reachable(map, p, st) : true;
}

/** Rapor: yakin (REPORT_DIST) ve gorus hatti olan ceset. */
export function canReportBody(map: MapDef, p: P, body: P, range = REPORT_DIST): boolean {
  return dist(p, body) <= range && reachable(map, p, body, 60);
}

/** Vent: menzilde bir vent var mi (dugme gri/aktif). */
export function ventInRange(vents: readonly P[], p: P, range = VENT_DIST): boolean {
  return vents.some(v => dist(v, p) <= range);
}

/** Yalnizca olunce (hayalet) kullanilan yetenekler: Angel kalkani, Souler "Soul". Digerleri yalnizca hayattayken. */
export const GHOST_ABILITY_ROLES = ['angel', 'souler', 'brainrotter'] as const;
export const isGhostAbility = (kind: string) => (GHOST_ABILITY_ROLES as readonly string[]).includes(kind);
export function abilityUsable(kind: string, alive: boolean): boolean { return isGhostAbility(kind) ? !alive : alive; }

/** Souler "Soul" penceresi: oldukten sonra bu sure icinde dugmeye basmazsa yetenek yanar (oyun sonsuza dek beklemez). */
export const SOUL_WINDOW_MS = 30000;
export const SOUL_RANGE = 350;

/** Isimlik ekrandan tasmasin: merkez x, yarim genislik; ekran (0..w) icinde kenar payiyla sinirla. */
export function clampLabelX(cx: number, halfW: number, screenW: number, margin = 12): number {
  if (halfW * 2 + margin * 2 >= screenW) return screenW / 2;
  return Math.max(halfW + margin, Math.min(screenW - halfW - margin, cx));
}
export function clampLabelY(cy: number, halfH: number, screenH: number, margin = 8): number {
  return Math.max(halfH + margin, Math.min(screenH - halfH - margin, cy));
}
/** Ust uste binen isimlikleri dikeyde ayir: kutular (y'ye gore) cakisiyorsa asagidakini yukari it. Sira korunur. */
export function separateLabels<T extends { x: number; y: number; w: number; h: number }>(list: T[], gap = 4): T[] {
  const out = list.map(l => ({ ...l })).sort((a, b) => b.y - a.y);
  for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) {
    const a = out[i], b = out[j];
    if (Math.abs(a.x - b.x) * 2 < (a.w + b.w) && Math.abs(a.y - b.y) * 2 < (a.h + b.h) + gap) a.y = b.y - (a.h + b.h) / 2 - gap;
  }
  return out;
}

/** Toplanti karti etiketi: ad, renk adi anahtari ve renk HEP ayni oyuncunun yetkili rengi; horoz takim isareti ayri etiket
 *  (adi kirmiziya boyamak "kirmizi" renk etiketiyle karisiyordu). */
export function meetingLabel(p: { id: number; name: string; color: number }, colors: readonly { id: string; hex: string }[], viewer: { you: number; role?: string | null; teammates?: number[] }) {
  const c = colors[p.color] ?? colors[0];
  const team = viewer.role === 'rooster' && (p.id === viewer.you || (viewer.teammates ?? []).includes(p.id));
  return { name: p.name, nameColor: '#2d1a0a', colorKey: 'color.' + c.id, colorHex: c.hex, team };
}
