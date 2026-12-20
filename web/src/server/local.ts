// Antrenman modu: tek oyuncu + botlar, sunucusuz. Ayni Room (sunucu kurallari) ve dispatchGame tarayicida
// (web ve exe) calisir; istemciye mesajlar JSON kopyasiyla, ag gecikmesi yokmus gibi iletilir.
import { TICK_HZ, SNAPSHOT_HZ, sanitizeName, MIN_PLAYERS, MAX_PLAYERS } from '../shared/constants.js';
import { sanitizeCos } from '../shared/cosmetics.js';
import { ERR, type ClientMsg, type ServerMsg } from '../shared/protocol.js';
import { dispatchGame } from './dispatch.js';
import { BotDriver } from './bots.js';
import { DEFAULT_TIMINGS, Room, type Player, type RoomTimings } from './room.js';
import { SuperBridge } from './super.js';

export const TRAINING_CODE = 'ANTREN';
export const TRAINING_BOTS = 7;
/** Antrenman icin makul varsayilanlar (normal lobiler Zeyd kurali 1 ile sifirdan baslar). */
export const TRAINING_SETTINGS = { impostors: 1, discussionTime: 15, votingTime: 45, emergencyMeetings: 1, emergencyCooldown: 15, killCooldown: 25, commonTasks: 1, longTasks: 1, shortTasks: 2 };

export class LocalGame {
  room: Room; bots: BotDriver; me: Player | null = null;
  /** Antrenman tarayicida calisir: admin/super-admin isareti istemcideki /api/me hesabindan gelir (yalniz yerel oyun; cevrim ici odalarda sunucu dogrular). */
  private bridge: SuperBridge | null = null;
  private sa = false;
  private loop: ReturnType<typeof setInterval> | null = null; private tick = 0;
  constructor(private toClient: (m: ServerMsg) => void, opts: { bots?: number; timings?: Partial<RoomTimings>; rng?: () => number; admin?: boolean; superAdmin?: boolean } = {}) {
    this.room = new Room(TRAINING_CODE, () => {}, { ...DEFAULT_TIMINGS, graceMs: 3_600_000, ...opts.timings }, opts.rng);
    Object.assign(this.room.settings, TRAINING_SETTINGS);
    this.room.training = true;
    this.admin = opts.admin === true || opts.superAdmin === true; this.sa = opts.superAdmin === true;
    if (this.sa) { this.bridge = new SuperBridge({ checkEmail: () => true }); this.room.modHooks = this.bridge.hooksFor(this.room); }
    this.bots = new BotDriver(this.room, opts.rng);
    this.botCount = Math.max(MIN_PLAYERS - 1, Math.min(MAX_PLAYERS - 1, Number.isFinite(opts.bots) ? Math.round(opts.bots!) : TRAINING_BOTS)); // v0.0.5 (3): Ayarlar'dan
  }
  private botCount: number; private admin: boolean;
  private send = (m: ServerMsg) => { this.toClient(m); };
  start() {
    if (this.loop) return;
    const per = Math.round(TICK_HZ / SNAPSHOT_HZ);
    this.loop = setInterval(() => { this.tick++; this.bots.step(); this.room.step(this.tick % per === 0); }, 1000 / TICK_HZ);
  }
  stop() { if (this.loop) clearInterval(this.loop); this.loop = null; this.room.destroy(); }
  receive(m: ClientMsg) {
    const anyM = m as unknown as Record<string, unknown>;
    if (m.t === 'ping') { if (typeof m.at === 'number') this.send({ t: 'pong', at: m.at }); return; }
    if (m.t === 'list') { this.send({ t: 'lobbies', list: [] }); return; }
    if (m.t === 'resume') return;
    if (m.t === 'create' || m.t === 'join' || m.t === 'local') {
      if (this.me) return;
      const name = sanitizeName(anyM.name) || 'Oyuncu';
      this.room.lang = anyM.lang === 'en' ? 'en' : 'tr';
      const res = this.room.addPlayer(name, this.send, sanitizeCos(anyM.cos));
      if (!res.ok) { this.send({ t: 'error', code: res.code, message: res.message }); return; }
      this.me = res.player;
      this.me.admin = this.admin;
      if (this.sa) { this.me.superAdmin = true; this.me.acct = { email: 'local', token: '' }; }
      this.send({ t: 'joined', code: this.room.code, you: this.me.id, token: this.me.token });
      this.bots.fill(1 + this.botCount);
      this.send(this.room.roomMsg());
      this.send({ t: 'loadMap', map: 'lobby', spawn: { x: this.me.x, y: this.me.y } });
      this.start();
      if (this.bridge) this.bridge.onJoin(this.room, this.me);
      return;
    }
    if (!this.me) { this.send({ t: 'error', code: ERR.BAD_MSG, message: 'Önce bir odaya gir.' }); return; }
    if (m.t === 'leave') { this.stop(); return; }
    if ((anyM as { t?: unknown }).t === 'mod') { if (this.bridge) this.bridge.handle(this.room, this.me, anyM); else this.send({ t: 'mod', cmd: 'denied', code: 'denied', message: 'Yetki yok.' } as unknown as ServerMsg); return; }
    const f = dispatchGame(this.room, this.me, m, () => {});
    if (f) this.send({ t: 'error', code: f.code, message: f.message });
  }
}
