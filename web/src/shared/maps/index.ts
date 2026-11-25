// Harita kaydi: yeni harita eklemek icin dosyasini yazip burada registerMap cagir.
import type { MapDef } from './types.js';
import { FARM } from './farm.js';
import { LOBBY } from './lobby.js';
export * from './types.js';
export const MAP_REGISTRY = new Map<string, MapDef>();
export function registerMap(m: MapDef) { MAP_REGISTRY.set(m.id, m); }
registerMap(LOBBY);
registerMap(FARM); // eski Orbi haritasi (orbi.ts) kayitli degil
export const getMap = (id: string) => MAP_REGISTRY.get(id)!;
