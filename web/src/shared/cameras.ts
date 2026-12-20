// v0.0.6 (3) Guvenlik kameralari. Kamera Odasi'ndaki monitor (gorev istasyonu 'camera-monitors') kamera konsoludur:
// yaninda 'Kamera' dugmesiyle 5 kameranin canli goruntusu acilir (kirmizi isik yanar, Iletisim sabotajinda kapanir, toplantida kapanir).
// Kamera konumlari farm-data.ts FARM_CAMERAS (Muammer'in isaretli duvar montajlari); yururlugun icine oturtulur (FARM_POINT).
import { FARM_CAMERAS } from './maps/farm-data.js';
import { FARM_POINT } from './maps/farm.js';
import { stationById } from './tasks.js';
import { USE_DIST } from './constants.js';

/** lx/ly: kirmizi kayit isiginin cizildigi boyali kamera mercegi (yoksa besleme noktasinin 70 px ustu) */
export interface Camera { id: string; x: number; y: number; lx: number; ly: number; /** v0.0.7 (1) gorus yaricapi (Mars 900) */ r?: number; name?: string }
export const CAMERAS: Camera[] = FARM_CAMERAS.map(c => { const p = FARM_POINT(c.px, c.py); return { id: c.id, ...p, lx: c.lx ?? p.x, ly: c.ly ?? p.y - 70 }; });
/** konsol = Kamera Odasi monitoru (gorev istasyonuyla ayni nokta) */
export const CAM_CONSOLE = (() => { const s = stationById('camera-monitors')!; return { x: s.x, y: s.y }; })();
/** konsola bu mesafeden fazla uzaklasan izlemeyi birakir (USE_DIST + pay) */
export const CAM_LEAVE_DIST = USE_DIST + 80;
/** kameranin gorus yaricapi (dunya birimi) ve ekran basina oyuncu siniri */
export const CAM_VIEW_R = 720;
export interface CamFeed { id: string; x: number; y: number; players: { id: number; x: number; y: number; fire?: 1; lk?: number }[]; bodies: { id: number; x: number; y: number; bone: boolean }[] }

// ---- v0.0.7 (1) harita bazli kameralar (Mars: 4 tavan kubbesi, konsol Kamera Odasi monitorleri) ----
import type { MapDef } from './maps/types.js';
export function camerasOf(map: Pick<MapDef, 'cameras'> | undefined): Camera[] { return map?.cameras ?? CAMERAS; }
export function camConsoleOf(map: Pick<MapDef, 'camConsole'> | undefined): { x: number; y: number } { return map?.camConsole ?? CAM_CONSOLE; }
export function camViewR(c: { r?: number }): number { return c.r ?? CAM_VIEW_R; }
