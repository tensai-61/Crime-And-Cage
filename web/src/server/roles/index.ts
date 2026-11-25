// Sunucu tarafi rol davranislari. Yeni rol: dosya yaz, burada registerHooks.
import type { Player, Room } from '../room.js';
import { doctorHooks } from './doctor.js';
import { professorHooks } from './professor.js';
import { sheriffHooks } from './sheriff.js';
import { soulerHooks } from './souler.js';
export type Fail = { ok: false; code: string; message: string };
export interface RoleHooks {
  /** ozel yetenek dugmesi */
  ability?(room: Room, p: Player, target: unknown): Fail | null;
  /** atilinca: true donerse oyuncu hayatta kalir */
  onEject?(room: Room, p: Player): boolean;
}
export const ROLE_HOOKS = new Map<string, RoleHooks>();
export function registerHooks(id: string, h: RoleHooks) { ROLE_HOOKS.set(id, h); }
registerHooks('doctor', doctorHooks);
registerHooks('professor', professorHooks);
registerHooks('sheriff', sheriffHooks);
registerHooks('souler', soulerHooks);
export const fail = (message: string): Fail => ({ ok: false, code: 'denied', message });
