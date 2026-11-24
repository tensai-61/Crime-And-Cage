// Saf oyun kurallari (birim testleri bunlari dogrudan cagirir).
import { COLORS, MIN_PLAYERS, effectiveImpostors, Role, ROOM_CODE_ALPHABET, ROOM_CODE_LEN } from '../shared/constants.js';

export function lowestFreeColor(used: Iterable<number>): number {
  const set = new Set(used);
  for (let i = 0; i < COLORS.length; i++) if (!set.has(i)) return i;
  return -1;
}

export function canPickColor(color: unknown, used: Iterable<number>): boolean {
  if (typeof color !== 'number' || !Number.isInteger(color) || color < 0 || color >= COLORS.length) return false;
  for (const c of used) if (c === color) return false;
  return true;
}

export type StartCheck = { ok: true } | { ok: false; reason: 'not_host' | 'not_enough' | 'bad_phase' };
export function canStart(isHost: boolean, phase: string, players: number): StartCheck {
  if (!isHost) return { ok: false, reason: 'not_host' };
  if (phase !== 'lobby') return { ok: false, reason: 'bad_phase' };
  if (players < MIN_PLAYERS) return { ok: false, reason: 'not_enough' };
  return { ok: true };
}

/** Fisher-Yates ile rastgele Impostor secimi. rng testte sabitlenebilir. */
export function assignRoles(ids: number[], impostorSetting: number, rng: () => number = Math.random): Map<number, Role> {
  const n = effectiveImpostors(impostorSetting, ids.length);
  const order = ids.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const roles = new Map<number, Role>();
  order.forEach((id, i) => roles.set(id, i < n ? 'impostor' : 'crewmate'));
  return roles;
}

export function makeRoomCode(exists: (c: string) => boolean, rng: () => number = Math.random): string {
  for (;;) {
    let s = '';
    for (let i = 0; i < ROOM_CODE_LEN; i++) s += ROOM_CODE_ALPHABET[Math.floor(rng() * ROOM_CODE_ALPHABET.length)];
    if (!exists(s)) return s;
  }
}

export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toUpperCase();
  return new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LEN}}$`).test(s) ? s : null;
}

/** Basit jeton kovasi: saniyede `rate`, en fazla `burst`. */
export class Bucket {
  private tokens: number; private last: number;
  constructor(private rate: number, private burst: number, now = Date.now()) { this.tokens = burst; this.last = now; }
  take(now = Date.now()): boolean {
    this.tokens = Math.min(this.burst, this.tokens + ((now - this.last) / 1000) * this.rate);
    this.last = now;
    if (this.tokens < 1) return false;
    this.tokens -= 1; return true;
  }
}
