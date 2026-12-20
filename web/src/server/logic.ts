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
  order.forEach((id, i) => roles.set(id, i < n ? 'rooster' : 'hen'));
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

import { STATIONS } from '../shared/tasks.js';
import type { Station } from '../shared/maps/types.js';
/** Ortak gorevler herkese ayni; uzun/kisa her oyuncuya rastgele. */
export function assignTasks(ids: number[], common: number, long: number, short: number, rng: () => number = Math.random, stations: Station[] = STATIONS): Map<number, string[]> {
  const pick = (kind: string, n: number, skip: string[] = []) => {
    const pool = stations.filter(s => s.kind === kind && !skip.includes(s.id)).map(s => s.id);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, n);
  };
  // v0.0.7 (1): haritada 'common' gorev yoksa (Mars) ortak gorevler kisa gorevlerden secilir (herkese ayni), kisa listeden dusulur
  const hasCommon = stations.some(s => s.kind === 'common');
  const commons = hasCommon ? pick('common', common) : pick('short', common);
  const out = new Map<number, string[]>();
  for (const id of ids) out.set(id, [...commons, ...pick('long', long), ...pick('short', short, hasCommon ? [] : commons)]);
  return out;
}

/** Oy sayimi: tek en yuksek oy alan oyuncu atilir; esitlik veya "gec" en yuksekse kimse atilmaz. */
/** v0.0.7 (1) weights: oy agirligi (Captain 2/3/4 oy sayilir); voters listesinde agirlik kadar tekrar eder (oy fisleri). */
export function tallyVotes(votes: Map<number, number>, weights?: Map<number, number>) {
  const by = new Map<number, number[]>();
  for (const [voter, target] of votes) { if (!by.has(target)) by.set(target, []); const w = Math.max(1, Math.floor(weights?.get(voter) ?? 1)); for (let i = 0; i < w; i++) by.get(target)!.push(voter); }
  const tally = [...by.entries()].map(([target, voters]) => ({ target, voters }));
  let max = 0; for (const t of tally) max = Math.max(max, t.voters.length);
  const top = tally.filter(t => t.voters.length === max);
  const tie = top.length > 1;
  const ejected = !tie && top.length === 1 && top[0].target !== -1 ? top[0].target : -1;
  return { tally, ejected, tie };
}

import { specialRoles } from '../shared/roles/index.js';
import { chickLimitFor, type Settings } from '../shared/constants.js';
/**
 * Ozel rolleri dagit. Her rol icin adet kadar zar atilir (cikma sansi %); cikanlar karistirilip taraf slotlarina yerlesir.
 * Horoz rolleri horoz slotlarini doldurur; Civciv rolleri Tavuk oyunculardan civciv limiti kadarini civcive cevirir.
 * Donus: id -> { side, kind }.
 */
export function assignKinds(teams: Map<number, Role>, s: Settings, rng: () => number = Math.random): Map<number, { side: Role; kind: string }> {
  const shuffle = <T>(a: T[]) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // Her taraf: acik (adet>0, sans tutan) rollerin havuzu karistirilir; slot sayisindan fazlaysa her slota havuzdan rastgele biri duser.
  const roll = (side: 'hen' | 'rooster' | 'chick') => {
    const out: string[] = [];
    for (const r of specialRoles(side)) for (let k = 0; k < (s[`rc_${r.id}`] ?? 0); k++) if (rng() * 100 < (s[`rp_${r.id}`] ?? 100)) out.push(r.id);
    return shuffle(out);
  };
  const out = new Map<number, { side: Role; kind: string }>();
  const roosters = shuffle([...teams].filter(([, t]) => t === 'rooster').map(([id]) => id));
  const hens = shuffle([...teams].filter(([, t]) => t !== 'rooster').map(([id]) => id));
  const rk = roll('rooster');
  roosters.forEach((id, i) => out.set(id, { side: 'rooster', kind: rk[i] ?? 'rooster' }));
  // v0.0.9 (2): 4 kisilik maclarda civciv rolu atanmaz (0 civciv -> 1 horoz + 3 tavuk); 5+ oyuncuda eskisi gibi.
  const maxChicks = teams.size <= 4 ? 0 : Math.min(chickLimitFor(roosters.length, teams.size), Math.max(0, hens.length - roosters.length - 1));
  const ck = roll('chick').slice(0, maxChicks);
  const hk = roll('hen');
  hens.forEach((id, i) => {
    if (i < ck.length) out.set(id, { side: 'chick', kind: ck[i] });
    else out.set(id, { side: 'hen', kind: hk[i - ck.length] ?? 'hen' });
  });
  return out;
}
