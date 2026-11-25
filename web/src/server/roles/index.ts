// Sunucu tarafi rol davranislari. Yeni rol: dosya yaz, burada registerHooks.
import type { Player, Room } from '../room.js';
import { soulerHooks } from './souler.js';
export type Fail = { ok: false; code: string; message: string };
export interface RoleHooks {
  /** ozel yetenek dugmesi */
  ability?(room: Room, p: Player, target: unknown): Fail | null;
  /** atilinca: true donerse oyuncu hayatta kalir */
  onEject?(room: Room, p: Player): boolean;
  /** toplanti/rapor basinda (ornek: bombalar, hastalik sifirlanir) */
  onMeeting?(room: Room): void;
  /** civciv kazanma kosulu: true = bu civciv kazandi */
  chickWin?(room: Room, p: Player): boolean;
  /** horoz oldurmesi geldiginde: true = oldurme bu kanca tarafindan ele alindi (kalkan, Adaptable...) */
  onKilled?(room: Room, victim: Player, killer: Player): boolean;
}
export const ROLE_HOOKS = new Map<string, RoleHooks>();
export function registerHooks(id: string, h: RoleHooks) { ROLE_HOOKS.set(id, h); }
registerHooks('souler', soulerHooks);
export const fail = (message: string): Fail => ({ ok: false, code: 'denied', message });
