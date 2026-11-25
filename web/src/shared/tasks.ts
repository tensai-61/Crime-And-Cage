// Gorev kaydi: istasyonlar haritada (maps/*), mini oyunlar istemcide client/tasks/* altinda kayitli.
import { MAPS } from './map.js';
import type { Station } from './maps/types.js';
export type { Station };
export type TaskKind = Station['kind'];
export type TaskGame = string;
export const STATIONS: Station[] = MAPS.skeld.stations;
export const stationById = (id: string) => STATIONS.find(s => s.id === id);
