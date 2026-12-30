// Sunucu tarafi rol davranislari. Yeni rol: dosya yaz, burada registerHooks.
import type { Player, Room } from '../room.js';
import { soulerHooks } from './souler.js';
import { henHooks } from './hens.js';
import { roosterHooks } from './roosters.js';
import { chickHooks } from './chicks.js';
import { v007Hooks } from './v007.js';
import { v008Hooks } from './v008.js';
import { v012Hooks } from './v012.js';
export type Fail = { ok: false; code: string; message: string };
export interface RoleHooks {
  /** ozel yetenek dugmesi */
  ability?(room: Room, p: Player, target: unknown, action?: unknown): Fail | null;
  /** atilinca: true donerse oyuncu hayatta kalir */
  onEject?(room: Room, p: Player): boolean;
  /** toplanti/rapor basinda (ornek: bombalar, hastalik sifirlanir) */
  onMeeting?(room: Room): void;
  /** civciv kazanma kosulu: true = bu civciv kazandi */
  chickWin?(room: Room, p: Player): boolean;
  /** horoz oldurmesi geldiginde: true = oldurme bu kanca tarafindan ele alindi (kalkan, Adaptable...) */
  onKilled?(room: Room, victim: Player, killer: Player): boolean;
  /** horoz oldurmesi gerceklestikten sonra (ornek: Phenomenon oku); her kayitli rol icin cagrilir */
  afterKill?(room: Room, victim: Player, killer: Player): void;
}
export const ROLE_HOOKS = new Map<string, RoleHooks>();
export function registerHooks(id: string, h: RoleHooks) { ROLE_HOOKS.set(id, h); }
registerHooks('souler', soulerHooks);
for (const [id, h] of Object.entries({ ...henHooks, ...roosterHooks, ...chickHooks, ...v007Hooks, ...v008Hooks, ...v012Hooks })) registerHooks(id, h);
export const fail = (message: string): Fail => ({ ok: false, code: 'denied', message });
