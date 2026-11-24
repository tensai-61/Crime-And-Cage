// Mesaj bicimleri. Istemci -> sunucu mesajlari sunucuda tek tek dogrulanir.
import type { Phase, Role, Settings, MapId } from './constants.js';

export type ClientMsg =
  | { t: 'create'; name: string }
  | { t: 'join'; name: string; code: string }
  | { t: 'resume'; code: string; token: string }
  | { t: 'color'; color: number }
  | { t: 'setting'; key: string; value: number | boolean }
  | { t: 'start' }
  | { t: 'loaded'; map: MapId }
  | { t: 'input'; seq: number; mx: number; my: number }
  | { t: 'leave' }
  | { t: 'toLobby' }
  | { t: 'ping'; at: number };

export interface PlayerInfo { id: number; name: string; color: number; host: boolean; connected: boolean; }
export interface PlayerState { id: number; x: number; y: number; ack: number; }

export type ServerMsg =
  | { t: 'joined'; code: string; you: number; token: string }
  | { t: 'error'; code: string; message: string }
  | { t: 'room'; code: string; phase: Phase; map: MapId; players: PlayerInfo[]; settings: Settings; countdown: number; loaded: number[] }
  | { t: 'loadMap'; map: MapId; spawn: { x: number; y: number } }
  | { t: 'role'; role: Role; teammates: number[]; impostorCount: number }
  | { t: 'phase'; phase: Phase }
  | { t: 'snap'; tick: number; players: PlayerState[] }
  | { t: 'pong'; at: number };

/** Hata kodlari (istemci Turkce mesaj gosterir). */
export const ERR = {
  NOT_FOUND: 'not_found', FULL: 'full', IN_PROGRESS: 'in_progress', BAD_NAME: 'bad_name', BAD_MSG: 'bad_msg',
  COLOR_TAKEN: 'color_taken', NOT_HOST: 'not_host', NOT_ENOUGH: 'not_enough', RATE: 'rate', BAD_TOKEN: 'bad_token',
} as const;
