// Harita kaydi: yeni harita eklemek icin dosyasini yazip burada registerMap cagir.
import type { MapDef } from './types.js';
import { FARM } from './farm.js';
import { MARS } from './mars.js';
import { CARGO } from './cargo.js';
import { BEYKOZ } from './beykoz.js';
import { LOBBY } from './lobby.js';
export * from './types.js';
export const MAP_REGISTRY = new Map<string, MapDef>();
export function registerMap(m: MapDef) { MAP_REGISTRY.set(m.id, m); }
registerMap(LOBBY);
registerMap(FARM);
registerMap(MARS); // v0.0.7 (1) Mars Arastirma Istasyonu
registerMap(CARGO); // v0.1.0 (1) Kargo Gemisi
registerMap(BEYKOZ); // v0.1.1 (1) Hirsiz Polis Beykoz
export const getMap = (id: string) => MAP_REGISTRY.get(id)!;
