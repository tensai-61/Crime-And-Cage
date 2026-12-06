// v0.0.5 Ciftlik haritasi esyalari (veri tabanli). Her esya: kati alan (rect, dunya birimi; hucre 2 = yurunmez, gorus gecer)
// + istege bagli sprite (art manifest anahtari; null = boyali haritada zaten cizili). Muammer'in yeni esyalari buraya bir satir
// olarak eklenir: { id, rect, sprite: 'prop.xxx', draw: { x, y, w, h } }. Denetim: 2560 onizleme + carpisma izgarasi (v0.0.5).
import type { Rect } from './types.js';

export interface MapProp { id: string; rect: Rect; sprite: string | null; draw?: { x: number; y: number; w: number; h: number } }
const P = (id: string, x0: number, y0: number, x1: number, y1: number, sprite: string | null = null): MapProp => ({ id, rect: { x0, y0, x1, y1 }, sprite });

export const FARM_PROPS: MapProp[] = [
  // Traktor Hangari (Muammer, map-v2/hangar-fix.json)
  P('tractor', 2214, 3416, 2495, 3761),
  // (lahana yatagi, el arabasi, kasalar: bati gecidini kapatiyordu; Muammer'in props.json'u ile v0.0.5b'de)
  // Bahce / cimenlik: boyali haritada olup carpismasi olmayan esyalar (v0.0.5 denetimi)
  P('hay-roll-west', 1000, 2340, 1225, 2500),
  P('fence-garden-1', 1320, 2885, 1595, 2975), P('fence-garden-2', 1725, 2885, 1995, 2975), P('fence-garden-3', 2110, 2885, 2380, 2975),
  P('gazebo', 1215, 3420, 1650, 3840),
  P('sacks-gazebo', 895, 3700, 1055, 3825),
  P('well', 3375, 2420, 3600, 2665),
  P('tree-ne-trunk', 3040, 2360, 3150, 2515),
  P('tree-mid-trunk', 2755, 2990, 2830, 3175),
  P('trough', 3095, 3120, 3365, 3300),
  P('fence-east', 3660, 2985, 3905, 3075),
  P('tree-east1-trunk', 4030, 2765, 4120, 2905),
  P('hay-roll-east', 4435, 2810, 4645, 2985),
  P('fence-east2', 4630, 2960, 4875, 3070),
  P('tree-east2-trunk', 5490, 2725, 5585, 2925),
  P('fruit-crate', 6985, 3645, 7420, 3930),
];

/** Boyali haritada yurunur olup izgarada duvar kalan yerler (hucre -> 1). Vent 2: hangarin sag ust kama duvari cizimde ~2590'da basliyor. */
export const FARM_OPEN_RECTS: Rect[] = [{ x0: 2568, y0: 3264, x1: 2592, y1: 3336 }];

/** Elle duzeltilen noktalar (dunya birimi): nudge yerine aynen kullanilir. Vent 2 = boyali izgara (Muammer, 855x1100 px * 3). */
export const FARM_POINT_FIX: { vents: Record<number, { x: number; y: number }> } = { vents: { 2: { x: 2565, y: 3300 } } };
