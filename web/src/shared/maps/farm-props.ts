// v0.0.5 Ciftlik haritasi esyalari: VERI src/shared/data/farm-props.json (Muammer'in props.json'undan; kod degismeden yeni
// esya eklenir: { id, rect:[x0,y0,x1,y1], solid, kind, sprite? }). solid = izgarada hucre 2 (yurunmez, gorus gecer).
// sprite yoksa esya boyali haritada zaten cizili. vents: farm vent id -> boyali izgara merkezi (yurunur ise aynen kullanilir).
import type { Rect } from './types.js';
import data from '../data/farm-props.json' with { type: 'json' };

export interface MapProp { id: string; rect: Rect; solid: boolean; kind?: string; estimated?: boolean; sprite: string | null; draw?: { x: number; y: number; w: number; h: number }; /** v4: y-siralama anahtari (ayak cizgisi) */ sortY?: number }
interface RawProp { id: string; rect: number[]; solid: boolean; kind?: string; estimated?: boolean; sprite?: string; draw?: MapProp['draw']; sortY?: number }
const raw = data as unknown as { props: RawProp[]; vents: Record<string, { x: number; y: number }> };

export const FARM_PROPS: MapProp[] = raw.props.map(p => ({ id: p.id, rect: { x0: p.rect[0], y0: p.rect[1], x1: p.rect[2], y1: p.rect[3] }, solid: !!p.solid, kind: p.kind, estimated: p.estimated, sprite: p.sprite ?? null, draw: p.draw, sortY: p.sortY ?? p.rect[3] }));

/** Boyali haritada yurunur olup izgarada duvar kalan yerler (hucre -> 1). Vent 2: hangarin sag ust kama duvari cizimde ~2590'da basliyor. */
export const FARM_OPEN_RECTS: Rect[] = [{ x0: 2568, y0: 3264, x1: 2592, y1: 3336 }];

/** Boyali vent izgaralari (oyun vent id = farm id - 1). Vent 2 = (2565, 3300). */
export const FARM_POINT_FIX: { vents: Record<number, { x: number; y: number }> } = {
  vents: Object.fromEntries(Object.entries(raw.vents).map(([k, v]) => [Number(k) - 1, v])),
};
