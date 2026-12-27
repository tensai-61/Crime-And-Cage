// Server-only super-admin room diagnostics & controls.
// Every command re-verifies super-admin authorization on the server; never trusts client flags.
import type { Player, Room } from './room.js';
import type { SabKind } from '../shared/sabotage.js';
import { sabCrit } from '../shared/sabotage.js';

export type Side = 'hen' | 'rooster' | 'chick';

export const ROLE_SIDE = {
  hen: 'hen', ventTech: 'hen', engineer: 'hen', doctor: 'hen', securityGuard: 'hen', police: 'hen', phenomenon: 'hen',
  saboteador: 'hen', angel: 'hen', sherlock: 'hen', adaptable: 'hen', judge: 'hen', photographer: 'hen', scout: 'hen', captain: 'hen',
  rooster: 'rooster', bomber: 'rooster', ghost: 'rooster', gravedigger: 'rooster', ninja: 'rooster', chameleon: 'rooster', souler: 'rooster',
  custodian: 'rooster', poisoner: 'rooster', witch: 'rooster', impatient: 'rooster', arsonist: 'rooster',
  psychopath: 'chick', symbiote: 'chick', faker: 'chick', cannibal: 'chick', joker: 'chick', assassin: 'chick',
} as const satisfies Record<string, Side>;
export type RoleKey = keyof typeof ROLE_SIDE;
const isRoleKey = (v: unknown): v is RoleKey => typeof v === 'string' && Object.prototype.hasOwnProperty.call(ROLE_SIDE, v);

const SAB_BY_MAP = {
  skeld: ['lights', 'reactor', 'o2', 'comms'],
  mars: ['reactor', 'o2', 'toxin', 'comms'],
  cargo: ['reactor', 'o2', 'lights', 'comms'],
} as const satisfies Record<string, readonly SabKind[]>;
type GameMapId = keyof typeof SAB_BY_MAP;

const DOOR_ROOMS_BY_MAP = {
  skeld: ['Tarla', 'Gişe', 'Kamera Odası', 'Kiler–Kupa Odası', 'Yemek Salonu', 'Havuz', 'Kümes 2', 'Kümesler'],
  mars: ['Yaşam Üssü', 'Havuzlar', 'Kamera Odası', 'Oyun Odası', 'Kütüphane', 'WC', 'Mutfak'],
  cargo: ['Salon (İstişare Odası)', 'Dinlenme Odaları', 'Motor Kontrol Odası 1', 'Kontrol Odası 2', 'Mutfak', 'Depo', 'Kamera Odası'],
} as const satisfies Record<GameMapId, readonly string[]>;

const LIMITS = {
  speed: { min: 1, max: 4 },
  vision: { min: 1, max: 5 },
  birdsEye: { min: 0.25, max: 1 },
  blindSec: { min: 1, max: 60 },
  slowSec: { min: 1, max: 120 },
  slowMul: { min: 0.1, max: 0.9 },
  maxTargets: 16,
  maxSabotages: 16,
} as const;

type SabotagePick = { kind: SabKind } | { kind: 'door'; room: string };
type Targets = number[] | 'all';

type ModClientMsg =
  | { t: 'mod'; cmd: 'status' }
  | { t: 'mod'; cmd: 'revealRoles' }
  | { t: 'mod'; cmd: 'revealSides' }
  | { t: 'mod'; cmd: 'multiSabotage'; sabotages: SabotagePick[] }
  | { t: 'mod'; cmd: 'cancelSabotage' }
  | { t: 'mod'; cmd: 'noclip'; on: boolean }
  | { t: 'mod'; cmd: 'seeThroughWalls'; on: boolean }
  | { t: 'mod'; cmd: 'birdsEye'; zoom: number }
  | { t: 'mod'; cmd: 'skipVoting' }
  | { t: 'mod'; cmd: 'remoteKill'; target: number }
  | { t: 'mod'; cmd: 'multiKill'; targets: Targets }
  | { t: 'mod'; cmd: 'setOwnRole'; role: RoleKey }
  | { t: 'mod'; cmd: 'setPlayerRole'; target: number; role: RoleKey }
  | { t: 'mod'; cmd: 'remoteMeeting' }
  | { t: 'mod'; cmd: 'toggleGhost'; ghost?: boolean }
  | { t: 'mod'; cmd: 'speed'; mul: number }
  | { t: 'mod'; cmd: 'visionBoost'; mul: number }
  | { t: 'mod'; cmd: 'blind'; targets: Targets; seconds: number }
  | { t: 'mod'; cmd: 'slow'; targets: Targets; mul: number; seconds: number };

const ALL_SABS = new Set<string>(['lights', 'reactor', 'o2', 'comms', 'toxin']);
const isIntId = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 1_000_000;
const inRange = (v: unknown, { min, max }: { min: number; max: number }): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

function parseTargets(v: unknown): Targets | null {
  if (v === 'all') return 'all';
  if (!Array.isArray(v) || v.length === 0 || v.length > LIMITS.maxTargets) return null;
  const out: number[] = [];
  const seen = new Set<number>();
  for (const x of v) { if (!isIntId(x)) return null; if (!seen.has(x)) { seen.add(x); out.push(x); } }
  return out;
}

function parseSabotages(v: unknown): SabotagePick[] | null {
  if (!Array.isArray(v) || v.length === 0 || v.length > LIMITS.maxSabotages) return null;
  const out: SabotagePick[] = [];
  for (const item of v) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const o = item as Record<string, unknown>;
    if (o.kind === 'door') {
      if (typeof o.room !== 'string' || !o.room || o.room.length > 64) return null;
      out.push({ kind: 'door', room: o.room });
    } else if (typeof o.kind === 'string' && ALL_SABS.has(o.kind)) {
      out.push({ kind: o.kind as SabKind });
    } else return null;
  }
  return out;
}

function parseModClientMsg(raw: unknown): { ok: true; msg: ModClientMsg } | { ok: false; reason: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'bad_msg' };
  const m = raw as Record<string, unknown>;
  if (m.t !== 'mod' || typeof m.cmd !== 'string') return { ok: false, reason: 'bad_msg' };
  switch (m.cmd) {
    case 'status':
    case 'revealRoles':
    case 'revealSides':
    case 'cancelSabotage':
    case 'skipVoting':
    case 'remoteMeeting':
      return { ok: true, msg: { t: 'mod', cmd: m.cmd } };
    case 'noclip':
    case 'seeThroughWalls':
      return typeof m.on === 'boolean' ? { ok: true, msg: { t: 'mod', cmd: m.cmd, on: m.on } } : { ok: false, reason: 'bad_bool' };
    case 'birdsEye':
      return inRange(m.zoom, LIMITS.birdsEye) ? { ok: true, msg: { t: 'mod', cmd: 'birdsEye', zoom: m.zoom } } : { ok: false, reason: 'bad_zoom' };
    case 'speed':
      return inRange(m.mul, LIMITS.speed) ? { ok: true, msg: { t: 'mod', cmd: 'speed', mul: m.mul } } : { ok: false, reason: 'bad_speed' };
    case 'visionBoost':
      return inRange(m.mul, LIMITS.vision) ? { ok: true, msg: { t: 'mod', cmd: 'visionBoost', mul: m.mul } } : { ok: false, reason: 'bad_vision' };
    case 'toggleGhost':
      return m.ghost === undefined || typeof m.ghost === 'boolean'
        ? { ok: true, msg: { t: 'mod', cmd: 'toggleGhost', ...(m.ghost !== undefined ? { ghost: m.ghost } : {}) } }
        : { ok: false, reason: 'bad_bool' };
    case 'remoteKill':
      return isIntId(m.target) ? { ok: true, msg: { t: 'mod', cmd: 'remoteKill', target: m.target } } : { ok: false, reason: 'bad_target' };
    case 'multiKill': {
      const targets = parseTargets(m.targets);
      return targets ? { ok: true, msg: { t: 'mod', cmd: 'multiKill', targets } } : { ok: false, reason: 'bad_target' };
    }
    case 'setOwnRole':
      return isRoleKey(m.role) ? { ok: true, msg: { t: 'mod', cmd: 'setOwnRole', role: m.role } } : { ok: false, reason: 'bad_role' };
    case 'setPlayerRole':
      if (!isIntId(m.target)) return { ok: false, reason: 'bad_target' };
      return isRoleKey(m.role) ? { ok: true, msg: { t: 'mod', cmd: 'setPlayerRole', target: m.target, role: m.role } } : { ok: false, reason: 'bad_role' };
    case 'multiSabotage': {
      const sabotages = parseSabotages(m.sabotages);
      return sabotages ? { ok: true, msg: { t: 'mod', cmd: 'multiSabotage', sabotages } } : { ok: false, reason: 'bad_sabotage' };
    }
    case 'blind': {
      const targets = parseTargets(m.targets);
      if (!targets) return { ok: false, reason: 'bad_target' };
      return inRange(m.seconds, LIMITS.blindSec) ? { ok: true, msg: { t: 'mod', cmd: 'blind', targets, seconds: m.seconds } } : { ok: false, reason: 'bad_seconds' };
    }
    case 'slow': {
      const targets = parseTargets(m.targets);
      if (!targets) return { ok: false, reason: 'bad_target' };
      if (!inRange(m.mul, LIMITS.slowMul)) return { ok: false, reason: 'bad_mul' };
      return inRange(m.seconds, LIMITS.slowSec) ? { ok: true, msg: { t: 'mod', cmd: 'slow', targets, mul: m.mul, seconds: m.seconds } } : { ok: false, reason: 'bad_seconds' };
    }
    default:
      return { ok: false, reason: 'bad_cmd' };
  }
}

export interface RoomModHooks {
  noclipFor(p: Player): boolean;
  speedMulFor(p: Player): number;
  visionMulFor(p: Player): number;
  seesAll(p: Player): boolean;
  extraSabotages(): SabKind[];
  onLeave(p: Player): void;
  onDestroy(): void;
}

interface ModState {
  noclip: boolean;
  seeThroughWalls: boolean;
  birdsEye: number;
  speed: number;
  vision: number;
  extraSabs: Map<SabKind, number>;
  slows: Map<number, { mul: number; until: number }>;
  rateAt: number[];
}

const freshState = (): ModState => ({
  noclip: false, seeThroughWalls: false, birdsEye: 1, speed: 1, vision: 1,
  extraSabs: new Map(), slows: new Map(), rateAt: [],
});

const IN_GAME = ['playing', 'meeting', 'eject'];

export class SuperBridge {
  private states = new WeakMap<Room, Map<number, ModState>>();
  private readonly checkEmail?: (email: string) => boolean;

  constructor(opts?: { checkEmail?: (email: string) => boolean }) {
    this.checkEmail = opts?.checkEmail;
  }

  isSuperAdmin(p: Player | null | undefined): boolean {
    if (!p || p.superAdmin !== true || !p.acct?.email) return false;
    return this.checkEmail ? this.checkEmail(p.acct.email) : false;
  }

  hooksFor(room: Room): RoomModHooks {
    return {
      noclipFor: p => this.noclipFor(room, p),
      speedMulFor: p => this.speedMulFor(room, p),
      visionMulFor: p => this.visionMulFor(room, p),
      seesAll: p => this.seesAll(room, p),
      extraSabotages: () => this.extraSabotages(room),
      onLeave: p => this.onLeave(room, p),
      onDestroy: () => this.onDestroy(room),
    };
  }

  /** TEST lobisi (room.test): burada kapali. */
  blocked(room: Room): boolean { return room.test === true; }

  onJoin(room: Room, p: Player): void {
    if (!this.isSuperAdmin(p) || this.blocked(room)) return;
    this.sendRaw(p, { t: 'mod', cmd: 'hello', superAdmin: true });
  }

  onLeave(room: Room, p: Player): void {
    this.states.get(room)?.delete(p.id);
  }

  onDestroy(room: Room): void {
    this.states.delete(room);
  }

  handle(room: Room, p: Player, raw: unknown): boolean {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || (raw as { t?: unknown }).t !== 'mod') return false;
    if (!room.players.has(p.id) || !this.isSuperAdmin(p) || this.blocked(room)) {
      this.sendRaw(p, { t: 'mod', cmd: 'denied', code: 'denied', message: 'Yetki yok.' });
      return true;
    }
    const s = this.state(room, p);
    const now = Date.now();
    s.rateAt = s.rateAt.filter(t => now - t < 1000);
    if (s.rateAt.length >= 25) {
      this.sendRaw(p, { t: 'mod', cmd: 'denied', code: 'rate', message: 'Çok hızlı istek.' });
      return true;
    }
    s.rateAt.push(now);
    const parsed = parseModClientMsg(raw);
    if (!parsed.ok) {
      this.sendRaw(p, { t: 'mod', cmd: 'denied', code: parsed.reason, message: 'Geçersiz komut.' });
      return true;
    }
    this.exec(room, p, s, parsed.msg);
    return true;
  }

  private sendRaw(p: Player, msg: unknown) {
    (p.send as ((m: unknown) => void) | null)?.(msg);
  }

  private state(room: Room, p: Player): ModState {
    let rm = this.states.get(room);
    if (!rm) { rm = new Map(); this.states.set(room, rm); }
    let s = rm.get(p.id);
    if (!s) { s = freshState(); rm.set(p.id, s); }
    return s;
  }

  private saState(room: Room): ModState | null {
    const rm = this.states.get(room);
    if (!rm) return null;
    for (const [id, s] of rm) {
      const p = room.players.get(id);
      if (p && this.isSuperAdmin(p)) return s;
    }
    return null;
  }

  private gameMap(room: Room): GameMapId {
    if (room.playMap === 'mars' || room.map === 'mars') return 'mars';
    if (room.playMap === 'cargo' || room.map === 'cargo') return 'cargo';
    return 'skeld';
  }

  private pruneSabs(room: Room, s: ModState) {
    const now = Date.now();
    for (const [k, end] of s.extraSabs) if (end && now >= end) s.extraSabs.delete(k);
    if (!IN_GAME.includes(room.phase)) s.extraSabs.clear();
  }

  private sendState(room: Room, p: Player) {
    if (!this.isSuperAdmin(p)) return;
    const s = this.state(room, p);
    this.pruneSabs(room, s);
    this.sendRaw(p, {
      t: 'mod', cmd: 'state', superAdmin: true,
      flags: { noclip: s.noclip, seeThroughWalls: s.seeThroughWalls, birdsEye: s.birdsEye, speed: s.speed, vision: s.vision },
      phase: room.phase, map: this.gameMap(room),
      players: [...room.players.values()].map(o => ({ id: o.id, name: o.name, alive: o.alive, connected: o.connected, ...(o.npc ? { npc: true } : {}) })),
      sabotages: [...(room.sab ? [room.sab.kind] : []), ...s.extraSabs.keys()],
      doors: [...room.doors.keys()],
      meeting: room.meeting?.stage ?? null,
      self: { alive: p.alive, role: p.role ? p.kind : null, side: p.role },
    });
  }

  private deny(p: Player, of: string, code: string, message: string) {
    this.sendRaw(p, { t: 'mod', cmd: 'denied', of, code, message });
  }

  private ack(p: Player, of: string, data?: Record<string, unknown>) {
    this.sendRaw(p, { t: 'mod', cmd: 'ack', of, ...(data ? { data } : {}) });
  }

  private resolveTargets(room: Room, p: Player, tg: Targets, includeSelf: boolean, aliveOnly: boolean): Player[] | null {
    const all = [...room.players.values()];
    let list: Player[];
    if (tg === 'all') list = all;
    else {
      list = [];
      for (const id of tg) { const o = room.players.get(id); if (!o) return null; list.push(o); }
    }
    return list.filter(o => (includeSelf || o.id !== p.id) && (!aliveOnly || o.alive));
  }

  private exec(room: Room, p: Player, s: ModState, m: ModClientMsg) {
    const now = Date.now();
    const playing = room.phase === 'playing';
    const inGame = IN_GAME.includes(room.phase);
    const denyPhase = () => this.deny(p, m.cmd, 'wrong_phase', 'Bu işlem şu anki aşamada yapılamaz.');

    switch (m.cmd) {
      case 'status':
        this.sendState(room, p);
        return;

      case 'revealRoles':
        this.sendRaw(p, { t: 'mod', cmd: 'roles', roles: [...room.players.values()].map(o => ({ id: o.id, name: o.name, role: o.role ? o.kind : null, side: o.role })) });
        return;

      case 'revealSides':
        this.sendRaw(p, { t: 'mod', cmd: 'sides', sides: [...room.players.values()].map(o => ({ id: o.id, name: o.name, side: o.role })) });
        return;

      case 'multiSabotage': {
        if (!playing) return denyPhase();
        const map = this.gameMap(room);
        const kinds = SAB_BY_MAP[map] as readonly string[];
        const rooms = DOOR_ROOMS_BY_MAP[map] as readonly string[];
        for (const sb of m.sabotages) {
          if (sb.kind === 'door' ? !rooms.includes(sb.room) : !kinds.includes(sb.kind)) {
            return this.deny(p, m.cmd, 'bad_sabotage', 'Bu haritada olmayan sabotaj/kapı.');
          }
        }
        const started: string[] = [];
        for (const sb of m.sabotages) {
          if (sb.kind === 'door') {
            if (!room.doors.has(sb.room)) { room.doors.set(sb.room, now + room.timings.doorMs); started.push('door:' + sb.room); }
            continue;
          }
          if (room.sab?.kind === sb.kind || s.extraSabs.has(sb.kind)) continue;
          const crit = sabCrit(room.pm, sb.kind);
          const critMs = crit ? (room.timings.sabCritMs ?? crit) : 0;
          if (!room.sab) room.sab = { kind: sb.kind, endsAt: critMs ? now + critMs : 0, fixed: new Set<string>() };
          else s.extraSabs.set(sb.kind, critMs ? now + critMs : 0);
          started.push(sb.kind);
        }
        room.rebuildDoors();
        room.sendSab();
        this.sendState(room, p);
        return this.ack(p, m.cmd, { started });
      }

      case 'cancelSabotage':
        if (!inGame) return denyPhase();
        room.sab = null;
        s.extraSabs.clear();
        room.doors.clear();
        room.rebuildDoors();
        room.sendSab();
        this.sendState(room, p);
        return this.ack(p, m.cmd);

      case 'noclip':
        s.noclip = m.on;
        this.sendState(room, p);
        return this.ack(p, m.cmd, { on: m.on });

      case 'seeThroughWalls':
        s.seeThroughWalls = m.on;
        this.sendState(room, p);
        return this.ack(p, m.cmd, { on: m.on });

      case 'birdsEye':
        s.birdsEye = m.zoom;
        this.sendState(room, p);
        return this.ack(p, m.cmd, { zoom: m.zoom });

      case 'skipVoting':
        if (room.phase !== 'meeting' || !room.meeting) return denyPhase();
        room.skipMeeting();
        return this.ack(p, m.cmd);

      case 'remoteKill': {
        if (!playing) return denyPhase();
        const t = room.players.get(m.target);
        if (!t) return this.deny(p, m.cmd, 'bad_target', 'Hedef bulunamadı.');
        if (!t.alive) return this.deny(p, m.cmd, 'bad_target', 'Hedef zaten ölü.');
        room.killPlayer(t, 'kill', p.id);
        room.checkWin();
        return this.ack(p, m.cmd, { killed: [t.id] });
      }

      case 'multiKill': {
        if (!playing) return denyPhase();
        const list = this.resolveTargets(room, p, m.targets, false, true);
        if (!list) return this.deny(p, m.cmd, 'bad_target', 'Hedef bulunamadı.');
        for (const t of list) room.killPlayer(t, 'kill', p.id);
        if (list.length) room.checkWin();
        return this.ack(p, m.cmd, { killed: list.map(t => t.id) });
      }

      case 'setOwnRole':
        if (!inGame) return denyPhase();
        room.applyRole(p, m.role);
        this.sendState(room, p);
        return this.ack(p, m.cmd, { role: m.role, side: ROLE_SIDE[m.role] });

      case 'setPlayerRole': {
        if (!inGame) return denyPhase();
        const t = room.players.get(m.target);
        if (!t) return this.deny(p, m.cmd, 'bad_target', 'Hedef bulunamadı.');
        room.applyRole(t, m.role);
        this.sendState(room, p);
        return this.ack(p, m.cmd, { target: t.id, role: m.role, side: ROLE_SIDE[m.role] });
      }

      case 'remoteMeeting':
        if (!playing) return denyPhase();
        room.startMeeting(p, -1);
        return this.ack(p, m.cmd);

      case 'toggleGhost': {
        if (!inGame) return denyPhase();
        const wantGhost = m.ghost ?? p.alive;
        if (wantGhost && p.alive) room.killPlayer(p, 'kill', p.id);
        else if (!wantGhost && !p.alive) {
          p.alive = true;
          p.publicDead = false;
          p.soulUntil = 0;
          room.bodies = room.bodies.filter(b => b.id !== p.id);
          p.send?.({ t: 'tp', x: p.x, y: p.y });
          room.sendMe(p);
        }
        this.sendState(room, p);
        return this.ack(p, m.cmd, { ghost: !p.alive });
      }

      case 'speed':
        s.speed = m.mul;
        this.sendState(room, p);
        return this.ack(p, m.cmd, { mul: m.mul });

      case 'visionBoost':
        s.vision = m.mul;
        this.sendState(room, p);
        return this.ack(p, m.cmd, { mul: m.mul });

      case 'blind': {
        if (!playing) return denyPhase();
        const list = this.resolveTargets(room, p, m.targets, true, false);
        if (!list) return this.deny(p, m.cmd, 'bad_target', 'Hedef bulunamadı.');
        for (const t of list) { t.blindUntil = Math.max(t.blindUntil, now + m.seconds * 1000); room.sendMe(t); }
        return this.ack(p, m.cmd, { targets: list.map(t => t.id), seconds: m.seconds });
      }

      case 'slow': {
        if (!playing) return denyPhase();
        const list = this.resolveTargets(room, p, m.targets, true, false);
        if (!list) return this.deny(p, m.cmd, 'bad_target', 'Hedef bulunamadı.');
        for (const t of list) s.slows.set(t.id, { mul: m.mul, until: now + m.seconds * 1000 });
        return this.ack(p, m.cmd, { targets: list.map(t => t.id), mul: m.mul, seconds: m.seconds });
      }
    }
  }

  noclipFor(room: Room, p: Player): boolean {
    if (!this.isSuperAdmin(p) || this.blocked(room)) return false;
    return this.states.get(room)?.get(p.id)?.noclip === true;
  }

  speedMulFor(room: Room, p: Player): number {
    let mul = 1;
    if (this.isSuperAdmin(p) && !this.blocked(room)) mul *= this.states.get(room)?.get(p.id)?.speed ?? 1;
    const sa = this.saState(room);
    const sl = sa?.slows.get(p.id);
    if (sl && sa) { if (Date.now() < sl.until) mul *= sl.mul; else sa.slows.delete(p.id); }
    return mul;
  }

  visionMulFor(room: Room, p: Player): number {
    if (!this.isSuperAdmin(p) || this.blocked(room)) return 1;
    return this.states.get(room)?.get(p.id)?.vision ?? 1;
  }

  seesAll(room: Room, p: Player): boolean {
    if (!this.isSuperAdmin(p) || this.blocked(room)) return false;
    const s = this.states.get(room)?.get(p.id);
    return !!s && (s.seeThroughWalls || s.birdsEye < 1);
  }

  extraSabotages(room: Room): SabKind[] {
    const sa = this.saState(room);
    if (!sa) return [];
    this.pruneSabs(room, sa);
    return [...sa.extraSabs.keys()];
  }
}
