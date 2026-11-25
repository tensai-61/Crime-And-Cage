// Sabotajlar (Orbi Istasyonu). Kritik olanlar (reaktor, O2) sure bitince Impostor kazanir.
import type { MapDef, Rect } from './maps/types.js';
export type SabKind = 'lights' | 'reactor' | 'o2' | 'comms';
export const SAB_KINDS: SabKind[] = ['lights', 'reactor', 'o2', 'comms'];
export const SAB_LABEL: Record<SabKind, string> = { lights: 'Işıklar', reactor: 'Reaktör', o2: 'O2', comms: 'İletişim' };
export const SAB_BANNER: Record<SabKind, string> = {
  lights: '💡 Işıklar kesildi! Elektrik panelini onar.', comms: '📡 İletişim sabote edildi! Görevler gizli.',
  reactor: '☢️ Reaktör erimesi! İki paneli de onar', o2: '🫁 Oksijen tükeniyor! İki tuş takımını da onar',
};
/** onarma noktalari: reaktor ve O2 icin ikisi de gerekli */
export const SAB_FIX: Record<SabKind, { id: string; x: number; y: number }[]> = {
  lights: [{ id: 'lights', x: -1850, y: 1380 }],
  comms: [{ id: 'comms', x: 1150, y: 2450 }],
  reactor: [{ id: 'reactorA', x: -5100, y: -950 }, { id: 'reactorB', x: -5100, y: 550 }],
  o2: [{ id: 'o2A', x: 2450, y: -450 }, { id: 'o2B', x: 1800, y: 500 }],
};
export const SAB_CRIT_MS: Partial<Record<SabKind, number>> = { reactor: 30000, o2: 45000 };
export const SAB_CD_MS = 30000;
export const DOOR_MS = 10000;
export const DOOR_CD_MS = 20000;
export const FIX_DIST = 170;
export const LIGHTS_VISION = 0.25;
/** 2019 haritasindaki kapili odalar */
export const DOOR_ROOMS = ['Cafeteria', 'MedBay', 'Security', 'Electrical', 'Storage', 'UpperEngine', 'LowerEngine'];

/** Odanin kapilari: odaya giren her koridorun oda kenarindaki kesisimi. */
export function doorRects(map: MapDef, roomName: string): Rect[] {
  const r = map.rooms.find(x => x.name === roomName); if (!r) return [];
  const out: Rect[] = [];
  for (const c of map.corridors) {
    const e = { x0: r.x0 - 40, y0: r.y0 - 40, x1: r.x1 + 40, y1: r.y1 + 40 };
    const x0 = Math.max(c.x0, e.x0), x1 = Math.min(c.x1, e.x1), y0 = Math.max(c.y0, e.y0), y1 = Math.min(c.y1, e.y1);
    if (x1 > x0 && y1 > y0 && !(c.x0 >= r.x0 && c.x1 <= r.x1 && c.y0 >= r.y0 && c.y1 <= r.y1)) out.push({ x0, y0, x1, y1 });
  }
  return out;
}
