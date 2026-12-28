// v0.1.1 (1) Hirsiz Polis (Cops & Robbers): hapishane geometrisi, tutuklama/kurtarma ve kazanma kurallari.
import type { Settings } from './constants.js';
import raw from './data/beykoz-grid.json' with { type: 'json' };

export const COPS_MODE = 1;
export const ARREST_DIST = 250;
export const RESCUE_DIST = 240;
export const ARREST_CD_MS = 2000;
export const RESCUE_CD_MS = 2000;

export const BEYKOZ_WORLD = { w: raw.worldSize[0], h: raw.worldSize[1] };
export const PRISON = {
  x0: raw.prison.x0, y0: raw.prison.y0, x1: raw.prison.x1, y1: raw.prison.y1, wall: raw.prison.wall,
};
export const PRISON_IN = { x: raw.prisonIn.x, y: raw.prisonIn.y };
export const PRISON_OUT = { x: raw.rescue.x, y: raw.rescue.y };
export const BEYKOZ_SPAWN = { x: raw.spawn.x, y: raw.spawn.y };

export const isCopsMode = (s: { gameMode?: number } | null | undefined) => (s?.gameMode ?? 0) === COPS_MODE;

export function copsDurationMs(s: Pick<Settings, 'matchMin' | 'matchSec'> | { matchMin?: number; matchSec?: number }): number {
  const min = Math.max(0, Math.floor(Number(s.matchMin) || 0));
  const sec = Math.max(0, Math.min(59, Math.floor(Number(s.matchSec) || 0)));
  const ms = (min * 60 + sec) * 1000;
  return ms > 0 ? ms : 5 * 60 * 1000; // 0:00 birakilirsa 5 dk
}

export function polisCountFor(setting: number, players: number): number {
  const n = Math.max(1, Math.min(4, Math.floor(setting) || 1));
  return Math.max(1, Math.min(n, Math.max(1, players - 1)));
}

export function inPrisonOuter(x: number, y: number, pad = 0): boolean {
  return x >= PRISON.x0 - pad && x <= PRISON.x1 + pad && y >= PRISON.y0 - pad && y <= PRISON.y1 + pad;
}

export function inPrisonInterior(x: number, y: number): boolean {
  const w = PRISON.wall;
  return x >= PRISON.x0 + w && x <= PRISON.x1 - w && y >= PRISON.y0 + w && y <= PRISON.y1 - w;
}

/** Hapishane disinda, parmakliklara yakin (kurtarma noktasi). */
export function outsidePrisonBars(x: number, y: number, dist = RESCUE_DIST): boolean {
  if (inPrisonOuter(x, y, 0)) return false;
  const cx = Math.max(PRISON.x0, Math.min(PRISON.x1, x));
  const cy = Math.max(PRISON.y0, Math.min(PRISON.y1, y));
  return Math.hypot(x - cx, y - cy) <= dist;
}

export function clampToPrisonInterior(x: number, y: number): { x: number; y: number } {
  const w = PRISON.wall + 8;
  return {
    x: Math.round(Math.max(PRISON.x0 + w, Math.min(PRISON.x1 - w, x)) * 100) / 100,
    y: Math.round(Math.max(PRISON.y0 + w, Math.min(PRISON.y1 - w, y)) * 100) / 100,
  };
}

export type CopsActor = { id: number; kind: string; jailed?: boolean; x: number; y: number; alive?: boolean };

export function canArrest(officer: CopsActor, thief: CopsActor, dist = ARREST_DIST): boolean {
  if (officer.kind !== 'polis' || thief.kind !== 'hirsiz') return false;
  if (officer.jailed || thief.jailed) return false;
  if (officer.alive === false || thief.alive === false) return false;
  if (officer.id === thief.id) return false;
  return Math.hypot(officer.x - thief.x, officer.y - thief.y) <= dist;
}

export function canRescue(rescuer: CopsActor, jailedCount: number): boolean {
  if (rescuer.kind !== 'hirsiz' || rescuer.jailed) return false;
  if (rescuer.alive === false) return false;
  if (jailedCount <= 0) return false;
  return outsidePrisonBars(rescuer.x, rescuer.y);
}

export type CopsWin = { winner: 'hen' | 'rooster'; reason: 'win.copsJailed' | 'win.copsTime' } | null;

/** Polis (hen) tum hirsizlar hapisteyse hemen kazanir; sure dolunca en az bir hirsiz serbestse hirsizlar (rooster) kazanir. */
export function copsWinCheck(players: { kind: string; jailed?: boolean }[], timeLeftMs: number): CopsWin {
  const thieves = players.filter(p => p.kind === 'hirsiz');
  if (!thieves.length) return null;
  const free = thieves.filter(p => !p.jailed).length;
  if (free === 0) return { winner: 'hen', reason: 'win.copsJailed' };
  if (timeLeftMs <= 0) return { winner: 'rooster', reason: 'win.copsTime' };
  return null;
}

export function assignCopsTeams(ids: number[], polisSetting: number, rng: () => number = Math.random): Map<number, 'polis' | 'hirsiz'> {
  const n = polisCountFor(polisSetting, ids.length);
  const order = ids.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const out = new Map<number, 'polis' | 'hirsiz'>();
  order.forEach((id, i) => out.set(id, i < n ? 'polis' : 'hirsiz'));
  return out;
}
