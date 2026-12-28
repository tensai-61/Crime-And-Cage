// Gorev kaydi: istasyonlar haritada (maps/*), mini oyunlar istemcide client/tasks/* altinda kayitli.
import { MAPS } from './map.js';
import type { Station } from './maps/types.js';
import type { MapId } from './constants.js';
export type { Station };
export type TaskKind = Station['kind'];
export type TaskGame = string;
export const STATIONS: Station[] = MAPS.skeld.stations;
/** v0.0.7 (1): istasyon kimlikleri haritalar arasinda benzersiz (Mars 'm.' onekli); tum haritalarda aranir. */
const ALL = (): Station[] => [...MAPS.skeld.stations, ...(MAPS.mars?.stations ?? []), ...(MAPS.cargo?.stations ?? []), ...(MAPS.beykoz?.stations ?? [])];
export const stationById = (id: string) => ALL().find(s => s.id === id);
/** haritanin gorev istasyonlari */
export const stationsOf = (map: MapId) => MAPS[map]?.stations ?? STATIONS;
/** cok adimli gorevde gecerli adimin noktalari (adimsiz gorev: istasyonun kendisi) */
export function taskPoints(s: Station, step = 0): { x: number; y: number }[] { return s.steps ? (s.steps[Math.min(step, s.steps.length - 1)]?.pts ?? []) : [s]; }
/** gecerli adimin paneli (shared/taskdefs.ts) ve en kisa suresi */
export function taskGame(s: Station, step = 0): { game: string; minMs: number } { const st = s.steps?.[Math.min(step, s.steps.length - 1)]; return st ? { game: st.game, minMs: st.minMs } : { game: s.game, minMs: s.minMs }; }
