// Sabotajlar (Ciftlik). Ic anahtarlar: reactor = Yangin (75 sn, 3 nokta), o2 = Yiyecek (90 sn, 3 nokta). Sure bitince Horoz kazanir.
import type { MapDef, Rect } from './maps/types.js';
import { FARM_POINT } from './maps/farm.js';
import { FARM_SABOTAGE, FARM_DOOR_ROOMS } from './maps/farm-data.js';
export type SabKind = 'lights' | 'reactor' | 'o2' | 'comms';
export const SAB_KINDS: SabKind[] = ['lights', 'reactor', 'o2', 'comms'];
export const SAB_LABEL: Record<SabKind, string> = { lights: 'Işıklar', reactor: 'Yangın', o2: 'Yiyecek', comms: 'İletişim' };
export const SAB_BANNER: Record<SabKind, string> = {
  lights: "💡 Işıklar kesildi! Kiler'deki paneli onar.", comms: "📡 İletişim kesildi! Kamera Odası'nda onar.",
  reactor: "🔥 Yangın! Çardak, Traktör Hangarı ve Market'te söndür", o2: "🌾 Yiyecek bitiyor! Tarla, Depo ve Sağlık Odası'nda onar",
};
/** onarma noktalari: reaktor ve O2 icin ikisi de gerekli */
const fixPts = (k: keyof typeof FARM_SABOTAGE, id: string) => FARM_SABOTAGE[k].fix.map((f, i) => ({ id: FARM_SABOTAGE[k].fix.length > 1 ? `${id}${'ABC'[i]}` : id, ...FARM_POINT(f.px, f.py) }));
export const SAB_FIX: Record<SabKind, { id: string; x: number; y: number }[]> = {
  lights: fixPts('lights', 'lights'), comms: fixPts('comms', 'comms'), reactor: fixPts('fire', 'reactor'), o2: fixPts('food', 'o2'),
};
export const SAB_CRIT_MS: Partial<Record<SabKind, number>> = { reactor: FARM_SABOTAGE.fire.seconds! * 1000, o2: FARM_SABOTAGE.food.seconds! * 1000 };
export const SAB_CD_MS = 30000;
export const DOOR_MS = 10000;
export const DOOR_CD_MS = 20000;
export const FIX_DIST = 170;
export const LIGHTS_VISION = 0.25;
/** Kapi sabotajli 8 oda (Zeyd/Muammer listesi). */
export const DOOR_ROOMS = FARM_DOOR_ROOMS.map(d => d.room);

/** Odanin kapilari: odaya giren her koridorun oda kenarindaki kesisimi. */
export function doorRects(map: MapDef, roomName: string): Rect[] {
  if (map.doors) return map.doors[roomName] ?? [];
  const r = map.rooms.find(x => x.name === roomName); if (!r) return [];
  const out: Rect[] = [];
  for (const c of map.corridors) {
    const e = { x0: r.x0 - 40, y0: r.y0 - 40, x1: r.x1 + 40, y1: r.y1 + 40 };
    const x0 = Math.max(c.x0, e.x0), x1 = Math.min(c.x1, e.x1), y0 = Math.max(c.y0, e.y0), y1 = Math.min(c.y1, e.y1);
    if (x1 > x0 && y1 > y0 && !(c.x0 >= r.x0 && c.x1 <= r.x1 && c.y0 >= r.y0 && c.y1 <= r.y1)) out.push({ x0, y0, x1, y1 });
  }
  return out;
}
