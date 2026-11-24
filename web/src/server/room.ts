import { randomBytes } from 'node:crypto';
import {
  BASE_SPEED, COUNTDOWN_S, DEFAULT_SETTINGS, DT, LOAD_TIMEOUT_MS, MAX_PLAYERS, MapId, Phase, REVEAL_MS, Role,
  Settings, effectiveImpostors, validateSetting,
} from '../shared/constants.js';
import { MAPS, moveWithCollision, spawnPoint } from '../shared/map.js';
import { ERR, PlayerInfo, ServerMsg } from '../shared/protocol.js';
import { Bucket, assignRoles, canPickColor, canStart, lowestFreeColor } from './logic.js';

export interface RoomTimings { graceMs: number; countdownS: number; revealMs: number; loadTimeoutMs: number; }
export const DEFAULT_TIMINGS: RoomTimings = {
  graceMs: Number(process.env.RECONNECT_GRACE_MS ?? 20000), countdownS: COUNTDOWN_S, revealMs: REVEAL_MS, loadTimeoutMs: LOAD_TIMEOUT_MS,
};

export interface Player {
  id: number; name: string; color: number; token: string; order: number;
  connected: boolean; send: ((m: ServerMsg) => void) | null; graceTimer: NodeJS.Timeout | null;
  x: number; y: number; ack: number; inputs: { seq: number; mx: number; my: number }[]; inputBucket: Bucket;
  role: Role | null; loaded: MapId | null;
}

type Fail = { ok: false; code: string; message: string };
const fail = (code: string, message: string): Fail => ({ ok: false, code, message });

export class Room {
  players = new Map<number, Player>();
  hostId = -1;
  phase: Phase = 'lobby';
  map: MapId = 'lobby';
  settings: Settings = { ...DEFAULT_SETTINGS };
  countdown = 0;
  tick = 0;
  private nextId = 1;
  private timers = new Set<NodeJS.Timeout>();
  private loadTimer: NodeJS.Timeout | null = null;

  constructor(public code: string, private onEmpty: (r: Room) => void, public timings: RoomTimings = DEFAULT_TIMINGS,
    private rng: () => number = Math.random) {}

  get size() { return this.players.size; }

  addPlayer(name: string, send: (m: ServerMsg) => void): { ok: true; player: Player } | Fail {
    if (this.phase !== 'lobby') return fail(ERR.IN_PROGRESS, 'Oyun basladi, katilamazsin.');
    if (this.players.size >= MAX_PLAYERS) return fail(ERR.FULL, 'Oda dolu (10/10).');
    const color = lowestFreeColor([...this.players.values()].map(p => p.color));
    const id = this.nextId++;
    const sp = spawnPoint('lobby', this.players.size, MAX_PLAYERS);
    const p: Player = {
      id, name, color, token: randomBytes(16).toString('hex'), order: id, connected: true, send, graceTimer: null,
      x: sp.x, y: sp.y, ack: 0, inputs: [], inputBucket: new Bucket(40, 20), role: null, loaded: null,
    };
    this.players.set(id, p);
    if (this.hostId < 0) this.hostId = id;
    this.broadcastRoom();
    return { ok: true, player: p };
  }

  findByToken(token: string): Player | undefined {
    for (const p of this.players.values()) if (p.token === token) return p;
    return undefined;
  }

  /** Yeniden baglanma: ayni oyuncuya yeni soket baglanir, kacirdigi durum tekrar gonderilir. */
  resume(p: Player, send: (m: ServerMsg) => void) {
    if (p.graceTimer) { clearTimeout(p.graceTimer); p.graceTimer = null; }
    p.connected = true; p.send = send; p.inputs = [];
    send({ t: 'joined', code: this.code, you: p.id, token: p.token });
    this.broadcastRoom();
    p.loaded = null;
    send({ t: 'loadMap', map: this.map, spawn: { x: p.x, y: p.y } });
    if (this.phase !== 'lobby' && this.phase !== 'countdown') {
      if (p.role) send(this.roleMsg(p));
      if (this.phase === 'playing' || this.phase === 'reveal') send({ t: 'phase', phase: this.phase });
    }
  }

  disconnect(p: Player) {
    if (!this.players.has(p.id)) return;
    p.connected = false; p.send = null;
    this.broadcastRoom();
    p.graceTimer = setTimeout(() => this.removePlayer(p.id), this.timings.graceMs);
  }

  removePlayer(id: number) {
    const p = this.players.get(id);
    if (!p) return;
    if (p.graceTimer) clearTimeout(p.graceTimer);
    this.players.delete(id);
    if (this.players.size === 0) { this.destroy(); return; }
    if (this.hostId === id) {
      const next = [...this.players.values()].sort((a, b) => Number(b.connected) - Number(a.connected) || a.order - b.order)[0];
      this.hostId = next.id;
    }
    if (this.phase === 'countdown' && this.players.size < 4) this.backToLobby();
    else if (this.phase === 'loading') this.checkAllLoaded();
    this.broadcastRoom();
  }

  setColor(p: Player, color: unknown): Fail | null {
    if (this.phase !== 'lobby' && this.phase !== 'countdown') return fail(ERR.BAD_MSG, 'Renk sadece lobide degisir.');
    if (color === p.color) return null;
    const used = [...this.players.values()].filter(o => o !== p).map(o => o.color);
    if (!canPickColor(color, used)) return fail(ERR.COLOR_TAKEN, 'Bu renk alinmis.');
    p.color = color as number;
    this.broadcastRoom();
    return null;
  }

  setSetting(p: Player, key: unknown, value: unknown): Fail | null {
    if (p.id !== this.hostId) return fail(ERR.NOT_HOST, 'Ayarlari sadece oda sahibi degistirir.');
    if (this.phase !== 'lobby') return fail(ERR.BAD_MSG, 'Ayarlar sadece lobide degisir.');
    if (typeof key !== 'string') return fail(ERR.BAD_MSG, 'Gecersiz ayar.');
    const v = validateSetting(key, value);
    if (v === null) return fail(ERR.BAD_MSG, 'Gecersiz ayar degeri.');
    (this.settings as unknown as Record<string, unknown>)[key] = v;
    this.broadcastRoom();
    return null;
  }

  start(p: Player): Fail | null {
    const c = canStart(p.id === this.hostId, this.phase, this.players.size);
    if (!c.ok) return fail(c.reason === 'not_host' ? ERR.NOT_HOST : ERR.NOT_ENOUGH,
      c.reason === 'not_enough' ? 'En az 4 oyuncu gerekli.' : c.reason === 'not_host' ? 'Sadece oda sahibi baslatir.' : 'Su an baslatilamaz.');
    this.phase = 'countdown';
    this.countdown = this.timings.countdownS;
    this.broadcastRoom();
    const step = () => {
      if (this.phase !== 'countdown') return;
      this.countdown--;
      if (this.countdown <= 0) this.beginLoading(); else { this.broadcastRoom(); this.later(step, 1000); }
    };
    this.later(step, 1000);
    return null;
  }

  /** Host oyunu bitirip herkesi lobiye dondurur (Faz 1: kazanma kosulu yok). */
  toLobby(p: Player): Fail | null {
    if (p.id !== this.hostId) return fail(ERR.NOT_HOST, 'Sadece oda sahibi.');
    if (this.phase === 'lobby') return null;
    this.backToLobby();
    return null;
  }

  private backToLobby() {
    this.clearTimers();
    this.phase = 'lobby'; this.map = 'lobby'; this.countdown = 0;
    let i = 0;
    for (const p of this.players.values()) {
      const sp = spawnPoint('lobby', i++, MAX_PLAYERS);
      p.x = sp.x; p.y = sp.y; p.role = null; p.loaded = null; p.inputs = [];
      p.send?.({ t: 'loadMap', map: 'lobby', spawn: sp });
    }
    this.broadcastRoom();
  }

  private beginLoading() {
    this.phase = 'loading'; this.map = 'skeld';
    const list = [...this.players.values()];
    list.forEach((p, i) => {
      const sp = spawnPoint('skeld', i, list.length);
      p.x = sp.x; p.y = sp.y; p.loaded = null; p.inputs = []; p.role = null;
      p.send?.({ t: 'loadMap', map: 'skeld', spawn: sp });
    });
    this.broadcastRoom();
    this.loadTimer = this.later(() => {
      for (const p of [...this.players.values()]) if (p.loaded !== 'skeld') {
        p.send?.({ t: 'error', code: 'load_timeout', message: 'Harita zamaninda yuklenemedi.' });
        this.removePlayer(p.id);
      }
      if (this.phase === 'loading' && this.players.size < 4) this.backToLobby();
    }, this.timings.loadTimeoutMs);
  }

  markLoaded(p: Player, map: unknown) {
    if (map !== 'lobby' && map !== 'skeld') return;
    p.loaded = map;
    if (this.phase === 'loading') { this.checkAllLoaded(); this.broadcastRoom(); }
  }

  private checkAllLoaded() {
    if (this.phase !== 'loading') return;
    for (const p of this.players.values()) if (p.loaded !== 'skeld') return;
    if (this.loadTimer) { clearTimeout(this.loadTimer); this.timers.delete(this.loadTimer); this.loadTimer = null; }
    const roles = assignRoles([...this.players.keys()], this.settings.impostors, this.rng);
    for (const p of this.players.values()) p.role = roles.get(p.id)!;
    for (const p of this.players.values()) p.send?.(this.roleMsg(p));
    this.setPhase('reveal');
    this.later(() => { if (this.phase === 'reveal') this.setPhase('playing'); }, this.timings.revealMs);
  }

  impostorCount() { return effectiveImpostors(this.settings.impostors, this.players.size); }

  private roleMsg(p: Player): ServerMsg {
    const teammates = p.role === 'impostor'
      ? [...this.players.values()].filter(o => o.role === 'impostor' && o.id !== p.id).map(o => o.id) : [];
    const impostorCount = [...this.players.values()].filter(o => o.role === 'impostor').length;
    return { t: 'role', role: p.role!, teammates, impostorCount };
  }

  private setPhase(phase: Phase) {
    this.phase = phase;
    this.broadcast({ t: 'phase', phase });
    this.broadcastRoom();
  }

  input(p: Player, seq: unknown, mx: unknown, my: unknown): boolean {
    if (typeof seq !== 'number' || !Number.isInteger(seq) || seq > p.ack + 1e6) return false;
    if (seq <= p.ack) return true; // eski/yinelenen girdi (or. yeniden baglanma sonrasi): yok say
    if (typeof mx !== 'number' || typeof my !== 'number' || !Number.isFinite(mx) || !Number.isFinite(my)) return false;
    if (!p.inputBucket.take()) return true; // fazla hizli: sessizce dusur (istemci uzlasma ile duzelir)
    if (p.inputs.length >= 30) p.inputs.shift();
    p.inputs.push({ seq, mx, my });
    return true;
  }

  /** Sabit adim: 30 Hz. */
  step(sendSnapshot: boolean) {
    this.tick++;
    const canMove = this.phase === 'lobby' || this.phase === 'countdown' || this.phase === 'playing';
    const map = MAPS[this.map];
    const speed = BASE_SPEED * this.settings.playerSpeed * DT;
    for (const p of this.players.values()) {
      // tick basina en fazla 3 girdi (gecikmeli paketleri yakalamak icin), fazlasi kuyrukta bekler
      for (let n = 0; n < 3 && p.inputs.length; n++) {
        const inp = p.inputs.shift()!;
        if (inp.seq <= p.ack) continue;
        p.ack = inp.seq;
        if (!canMove || (this.phase === 'playing' && p.loaded !== 'skeld')) continue;
        let { mx, my } = inp;
        const len = Math.hypot(mx, my);
        if (len > 1) { mx /= len; my /= len; }
        const r = moveWithCollision(map, p.x, p.y, mx * speed, my * speed);
        p.x = r.x; p.y = r.y;
      }
    }
    if (sendSnapshot && canMove) {
      const players = [...this.players.values()].map(p => ({ id: p.id, x: p.x, y: p.y, ack: p.ack }));
      this.broadcast({ t: 'snap', tick: this.tick, players });
    }
  }

  roomMsg(): ServerMsg {
    const players: PlayerInfo[] = [...this.players.values()].map(p => ({
      id: p.id, name: p.name, color: p.color, host: p.id === this.hostId, connected: p.connected,
    }));
    const loaded = [...this.players.values()].filter(p => p.loaded === this.map).map(p => p.id);
    return { t: 'room', code: this.code, phase: this.phase, map: this.map, players, settings: this.settings, countdown: this.countdown, loaded };
  }

  broadcastRoom() { this.broadcast(this.roomMsg()); }
  broadcast(m: ServerMsg) { for (const p of this.players.values()) p.send?.(m); }

  private later(fn: () => void, ms: number) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
    return t;
  }
  private clearTimers() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.loadTimer = null; }

  destroy() {
    this.clearTimers();
    for (const p of this.players.values()) if (p.graceTimer) clearTimeout(p.graceTimer);
    this.players.clear();
    this.onEmpty(this);
  }
}
