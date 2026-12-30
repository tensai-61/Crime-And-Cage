import { DEFAULT_COS, type Cos } from '../shared/cosmetics.js';
import { equipAllowed, matchReward, type MatchReward } from '../shared/economy.js';
import {
  BASE_SPEED, GHOST_SPEED_MUL, BASE_VISION, CHAT_MAX, COUNTDOWN_S, DEFAULT_SETTINGS, DT, EJECT_MS, EMERGENCY_DIST, END_MS, END_FX, FIRST_KILL_CD_S,
  KILL_DIST, LOAD_TIMEOUT_MS, MAX_PLAYERS, MIN_PLAYERS, MapId, Phase, REPORT_DIST, REVEAL_MS, Role, Settings, USE_DIST, VENT_DIST,
  VOTE_RESULT_MS, effectiveImpostors, maxImpostorsFor, PLAYERS_FOR_ROOSTERS, SETTING_SPECS, validateSetting, roleOpt,
} from '../shared/constants.js';
import { CAF_TABLE, MAPS, dashMove, walkable, roomAt, gameMapOf, moveGhost, moveWithCollision, spawnPoint, type GameMapId } from '../shared/map.js';
import { ERR, LobbySummary, MeetingState, PlayerInfo, PlayerState, ServerMsg } from '../shared/protocol.js';
import { STATIONS, stationById, stationsOf, taskGame, taskPoints } from '../shared/tasks.js';
import { taskDef } from '../shared/taskdefs.js';
import { ROLE_HOOKS } from './roles/index.js';
import type { RoomModHooks } from './super.js';
import { FAKER_GOAL, SLOW_MUL, BLIND_VISION } from './roles/chicks.js';
import { BURN_MS, NINJA_DASH_DIST, NINJA_DASH_CD_MS } from './roles/roosters.js';
import { CAM_LEAVE_DIST, camConsoleOf, camerasOf, camViewR, type CamFeed } from '../shared/cameras.js';
import { SAB_CD_MS, DOOR_MS, DOOR_CD_MS, FIX_DIST, LIGHTS_VISION, doorRects, sabKinds, sabFix, sabCrit, doorRooms, canCloseDoor, canStartSab, type SabKind } from '../shared/sabotage.js';
import { PHOTO_MAX_CHARS, PHOTO_RE, PHOTO_GAP_MS, ASSASSIN_GOAL, PRINT_STEP, type PrintMode } from '../shared/v007.js';
import type { Rect, Vent } from '../shared/maps/types.js';
import { GUARD_PLACE_CD_MS, GUARD_CAM_R, CUSTODIAN_MAX_VENTS, CUSTODIAN_MIN_GAP, CHAMELEON_KILL_DROPS, DISGUISE_ALIAS_BASE, TRAIL_KEEP_MS } from '../shared/v008.js';
import { CHRONOS_GOAL, PHANTOM_SPEED, POS_HIST_MS, REWIND_MS } from '../shared/v012.js';
import { lineOfSight } from '../shared/vision.js';
import { abilityUsable, canReportBody, canUseStation, SOUL_RANGE, SOUL_WINDOW_MS } from '../shared/rules.js';
import { ROLE_REGISTRY } from '../shared/roles/index.js';
import { audienceOf, canSignal, sanitizeSignal, type Line } from './voice.js';
import { roleDef } from '../shared/roles/index.js';
import { Bucket, assignKinds, assignRoles, assignTasks, canPickColor, canStart, lowestFreeColor, tallyVotes } from './logic.js';
import { ARREST_CD_MS, ARREST_DIST, PRISON_IN, PRISON_OUT, RESCUE_CD_MS, assignCopsTeams, canArrest, canRescue, clampToPrisonInterior, copsDurationMs, copsWinCheck, isCopsMode } from '../shared/cops.js';
import type { ModerationStore } from './moderation.js';
import { formatRemain, muteKey } from '../shared/modrules.js';

export interface RoomTimings {
  graceMs: number; countdownS: number; revealMs: number; loadTimeoutMs: number;
  voteResultMs: number; ejectMs: number; endMs: number; endFx: { holdMs: number; fadeMs: number; inMs: number }; firstKillCdS: number; killCdOverrideS: number | null; taskMinScale: number; heartMs: number; sabCritMs: number | null; doorMs: number; sabCdMs: number; splashMs: number;
}
export const DEFAULT_TIMINGS: RoomTimings = {
  graceMs: Number((typeof process !== 'undefined' ? process.env?.RECONNECT_GRACE_MS : undefined) ?? 20000), countdownS: COUNTDOWN_S, revealMs: REVEAL_MS, loadTimeoutMs: LOAD_TIMEOUT_MS,
  voteResultMs: VOTE_RESULT_MS, ejectMs: EJECT_MS, endMs: END_MS, endFx: { ...END_FX }, firstKillCdS: FIRST_KILL_CD_S, killCdOverrideS: null, taskMinScale: 1, heartMs: 10000, sabCritMs: null, doorMs: DOOR_MS, sabCdMs: SAB_CD_MS, splashMs: 2600,
};

export interface Player {
  id: number; name: string; color: number; token: string; order: number;
  connected: boolean; send: ((m: ServerMsg) => void) | null; graceTimer: NodeJS.Timeout | null;
  x: number; y: number; ack: number; inputs: { seq: number; mx: number; my: number }[]; inputBucket: Bucket; chatBucket: Bucket;
  role: Role | null; loaded: MapId | null;
  alive: boolean; publicDead: boolean; killReadyAt: number; emergencyUsed: number;
  tasks: { id: string; done: boolean; /** v0.0.7 (1) cok adimli gorev (Mars Veri Aktarimi) adimi */ step?: number }[]; taskStarted: Map<string, number>; vent: number;
  kind: string; abilityReadyAt: number; heartUntil: number; soulUsed: boolean; origName: string; origColor: number;
  cos: Cos;
  /** v0.0.5 hesap (sadece hesapli sunucuda): e-posta + oturum jetonu (bellekte), sahip olunan esyalar */
  acct?: { email: string; token: string } | null; owned?: readonly string[]; level?: number; admin?: boolean; superAdmin?: boolean;
  /** vent rolleri: ventten cikinca bekleme; Engineer: vente giris zamani */
  ventReadyAt: number; ventAt: number;
  /** Ghost/Ninja gorunmezlik bitisi; Gravedigger tasinan ceset (-1 yok) */
  invisUntil: number; carry: number;
  /** civciv etkileri: korluk/yavaslik bitisi, sonraki tura kadar yavas (Faker), ikinci yetenek cd, atilinca kazanir, sayac */
  /** v0.0.5 (4) ses: son yollanan kume, sinyal sel sayaci */ voiceKey?: string; rtcAt: number; rtcN: number;
  blindUntil: number; slowUntil: number; slowRound: boolean; cd2ReadyAt: number; ejectWin: boolean; count: number;
  /** Doctor pili (ms) ve panel acilis zamani (0 = kapali); Angel kalkani bitisi ve kalkani veren */
  battery: number; docOpenAt: number; shieldUntil: number; shieldBy: number;
  /** v0.0.6 Souler: olunce 'Soul' dugmesi bu zamana kadar acik (0 = kapali) */ soulUntil: number;
  /** v0.0.6 TEST lobisi NPC'si (hareketsiz, soketsiz) */ npc?: boolean;
  /** v0.0.6 (2): yavaslik yuzdesi (Psychopath 15, Witch 15/20/25), Witch gorus artisi (bitis + yuzde) */
  slowPct?: number; visionUntil?: number; visionPct?: number;
  /** v0.0.7 (1) Assassin: bu turdaki kill sayisi (tur basina en fazla 1); Photographer: son fotograf zamani */
  rkills?: number; photoAt?: number;
  /** v0.0.7 (2) Ninja atilmasi: son hareket yonu (birim vektor) */ faceX?: number; faceY?: number;
  /** v0.0.7 (2) Ninja Coklu kill'in KENDI beklemesi (normal kill'den ayri; 2x kill beklemesi) */ multiReadyAt?: number;
  /** v0.1.1 (1) Hirsiz Polis: hapiste */ jailed?: boolean;
  /** v0.1.1 (1) baglanti IP (ban / mute) */ ip?: string;
  /** v0.1.2 (1) yeni rol etkileri */
  freezeUntil?: number; muteUntil?: number; deafUntil?: number; hackUntil?: number; reverseUntil?: number;
  xrayUntil?: number; halfDeadUntil?: number; gammaUntil?: number; cd3ReadyAt?: number;
}

/** Oturum jetonu: Node ve tarayicida ortak (Web Crypto). Antrenman modu Room'u tarayicida calistirir. */
function randToken(): string { const b = new Uint8Array(16); globalThis.crypto.getRandomValues(b); return Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); }
type Fail = { ok: false; code: string; message: string };
const fail = (code: string, message: string): Fail => ({ ok: false, code, message });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export class Room {
  players = new Map<number, Player>();
  hostId = -1;
  phase: Phase = 'lobby';
  map: MapId = 'lobby';
  settings: Settings = { ...DEFAULT_SETTINGS };
  countdown = 0;
  tick = 0;
  /** bone: Tavuk/Civciv cesedinde kemik var, Horoz cesedi kemiksiz (tasarim: corpses.jpg). */
  bodies: { id: number; x: number; y: number; bone: boolean; by?: number; faker?: number; /** v0.0.6 (2) Poison Kill: bu anda eriyip kaybolur */ dissolveAt?: number;
    /** v0.0.8 (1) Sherlock: oldurenin id'si, olum ani, arastirmada (kilitli; deger = Sherlock id) */ killer?: number; at?: number; res?: number }[] = [];
  /** v0.0.6 (2) Poisoner Timed Kill: kurban -> { zehirleyen, olum ani } (toplantida durur: kalan sure 'left'te saklanir) */
  poison = new Map<number, { by: number; at: number; left?: number }>();
  /** v0.0.6 (3) Arsonist -> kibritli oyuncular (Fire'a kadar kalir); yanan oyuncu -> { yakan, olum ani } (toplanti/rapor sondurur) */
  matches = new Map<number, Set<number>>();
  fires = new Map<number, { by: number; at: number }>();
  /** v0.0.6 (3) guvenlik kameralarini izleyenler (konsolda) ve kirmizi kamera isigi durumu */
  camViewers = new Set<number>(); private camLit = false;
  /** Symbiote -> hastalananlar (tur boyu) */
  sick = new Map<number, Set<number>>();
  /** Bomber -> bombali oyuncular */
  bombs = new Map<number, Set<number>>();
  meeting: { stage: MeetingState['stage']; endsAt: number; caller: number; body: number; votes: Map<number, number>; tally?: MeetingState['tally']; notice?: MeetingState['notice'] } | null = null;
  lastMeetingEnd = 0;
  winner: 'hen' | 'rooster' | 'chick' | null = null;
  /** Antrenman odasi (botlar): Saman odulu yok. */
  training = false;
  /** v0.0.5 sahiplik kancasi: hesaplar gelince oyuncunun sunucudaki envanterini doner. null = misafir (istemci UI suzer). */
  ownership: ((p: Player) => readonly string[] | null) | null = null;
  /** odul uygunlugu (hesapli sunucuda: hesabi olan) ve odul kaydi (hesaba Saman) */
  rewardFor: ((p: Player) => boolean) | null = null;
  rewardReason: ((p: Player) => 'guest' | 'lan' | null) | null = null;
  onReward: ((p: Player, r: MatchReward) => void) | null = null;
  sab: { kind: SabKind; endsAt: number; fixed: Set<string> } | null = null;
  sabReadyAt = 0; doorReadyAt = 0;
  doors = new Map<string, number>();
  doorBlocks: Rect[] = [];
  modHooks?: RoomModHooks;
  /** v0.0.7 (1) oynanan harita (lobi ayari gameMap); kapi grubu bazli bekleme; kapali WC kabinleri */
  playMap: GameMapId = 'skeld';
  /** v0.1.1 (1) Hirsiz Polis mac bitis zamani (0 = yok) */ copsEndsAt = 0;
  moderation: ModerationStore | null = null;
  doorCd = new Map<string, number>();
  stalls = new Set<string>();
  /** v0.0.7 (1) Assassin -> hedef; Scout -> takip; Photographer -> fotograflar; gorsel gorev istasyonu -> bitis */
  assassinT = new Map<number, number>();
  tracks = new Map<number, { target: number; until: number; mode: PrintMode; lx: number; ly: number }>();
  photos = new Map<number, { data: string; shared: boolean }[]>();
  vtasks = new Map<string, number>();
  get pm() { return MAPS[this.playMap]; }
  /** v0.0.8 (1) Security Guard kameralari (yalniz sahibi bilir) ve panel izleyicileri; Sherlock arastirmalari; Chameleon kiliklari;
   *  oyuncu iz gecmisi (Sherlock icin); Custodian ventleri (null = haritanin kendi ventleri) */
  guardCams = new Map<number, { id: string; x: number; y: number }[]>();
  guardViewers = new Set<number>();
  research = new Map<number, { body: number; killer: number; until: number; lx: number; ly: number; found: boolean; /** v0.0.9 (1) cesedin yeri + Sherlock izleri takip ederek cesetten uzaklasti mi */ bx: number; by: number; left: boolean }>();
  disguise = new Map<number, { as: number; until: number; alias: number }>();
  trails = new Map<number, { x: number; y: number; a: number; at: number }[]>();
  ventList: Vent[] | null = null; ventsMade = 0; private camSeq = 0;
  /** v0.1.2 (1) Icemaker ayni tur dondurma sayaci; Chronos konum gecmisi; Brainrotter ele gecirme; Mirrorer yansitma hedefi */
  freezeHits = new Map<number, number>();
  /** v0.1.2 (1) Hacker -> oyun boyunca Hack/Deaf/Reverse ile vurulan oyuncular */
  hackHits = new Map<number, Set<number>>();
  posHist = new Map<number, { t: number; x: number; y: number }[]>();
  possess: { by: number; target: number; until: number } | null = null;
  reflectTo = new Map<number, number>();
  get vents(): Vent[] { return this.ventList ?? this.pm.vents; }
  private nextId = 1;
  private timers = new Set<NodeJS.Timeout>();
  private loadTimer: NodeJS.Timeout | null = null;
  private stageTimer: NodeJS.Timeout | null = null;

  constructor(public code: string, private onEmpty: (r: Room) => void, public timings: RoomTimings = DEFAULT_TIMINGS,
    private rng: () => number = Math.random) {}
  rand() { return this.rng(); }

  get size() { return this.players.size; }
  private get inGame() { return this.phase === 'playing' || this.phase === 'meeting' || this.phase === 'eject'; }

  /** Oda dili (kurucunun dili), ag anahtari (Local eslesmesi icin kurucunun agi), Local ile kurulduysa true. */
  lang = 'tr'; netKey = ''; localLobby = false;
  /** v0.0.6 (1) admin TEST lobisi: 9 hareketsiz 'TEST' NPC, aninda baslat, oyun icinde ayar/rol degistir. */
  test = false; testAutoWin = false; testForce = new Map<number, string>();
  /** Lobi olustur: secilen ayarlar (oyuncu sayisi sinirlari baslangicta effectiveImpostors ile uygulanir). */
  applySettings(raw: unknown) {
    if (!raw || typeof raw !== 'object') return;
    for (const [k, val] of Object.entries(raw as Record<string, unknown>).slice(0, 80)) {
      if (!Object.prototype.hasOwnProperty.call(SETTING_SPECS, k)) continue;
      const v = validateSetting(k, val); if (v !== null) (this.settings as unknown as Record<string, unknown>)[k] = v;
    }
  }
  summary(): LobbySummary {
    const host = this.players.get(this.hostId);
    const mid = isCopsMode(this.settings) ? 'beykoz' as const : gameMapOf(this.settings.gameMap);
    return { code: this.code, host: host?.name ?? '?', players: this.players.size, max: MAX_PLAYERS, roosters: isCopsMode(this.settings) ? this.settings.polisCount : this.settings.impostors, lang: this.lang, map: MAPS[mid].name, mapId: mid };
  }
  /** Lobide isim/kostum degisikligi; herkese yayinlanir. */
  profile(p: Player, name: string | null, cos: Cos | null): Fail | null {
    if (this.phase !== 'lobby') return fail(ERR.DENIED, 'Profil sadece lobide değişir.');
    if (name) { p.name = name; p.origName = name; }
    if (cos) {
      const owned = this.ownership?.(p) ?? null;
      const ok = equipAllowed(cos, owned);
      if (owned && JSON.stringify(ok) !== JSON.stringify(cos)) return fail(ERR.DENIED, 'Bu kostüm sende yok.');
      p.cos = ok;
    }
    this.broadcastRoom();
    return null;
  }

  addPlayer(name: string, send: (m: ServerMsg) => void, cos: Cos = DEFAULT_COS): { ok: true; player: Player } | Fail {
    if (this.phase !== 'lobby') return fail(ERR.IN_PROGRESS, 'Oyun başladı, katılamazsın.');
    if (this.players.size >= MAX_PLAYERS) return fail(ERR.FULL, `Oda dolu (${MAX_PLAYERS}/${MAX_PLAYERS}).`);
    const color = lowestFreeColor([...this.players.values()].map(p => p.color));
    const id = this.nextId++;
    const sp = spawnPoint('lobby', this.players.size, MAX_PLAYERS);
    const p: Player = {
      id, name, color, token: randToken(), order: id, connected: true, send, graceTimer: null,
      x: sp.x, y: sp.y, ack: 0, inputs: [], inputBucket: new Bucket(40, 20), chatBucket: new Bucket(1, 4), role: null, loaded: null,
      rtcAt: 0, rtcN: 0, alive: true, publicDead: false, killReadyAt: 0, emergencyUsed: 0, tasks: [], taskStarted: new Map(), vent: -1,
      kind: 'hen', abilityReadyAt: 0, heartUntil: 0, soulUsed: false, origName: name, origColor: color, cos: { ...cos }, ventReadyAt: 0, ventAt: 0, invisUntil: 0, carry: -1, blindUntil: 0, slowUntil: 0, slowRound: false, cd2ReadyAt: 0, ejectWin: false, count: 0, battery: 0, docOpenAt: 0, shieldUntil: 0, shieldBy: -1, soulUntil: 0,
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
      if (p.role) { send(this.roleMsg(p)); this.sendMe(p); this.sendSab(p); }
      if (this.ventList) send({ t: 'vents', list: this.ventList });
      if (this.phase !== 'loading') send({ t: 'phase', phase: this.phase });
      if (this.meeting) send({ t: 'meeting', m: this.meetingState() });
      if (this.camLit) send({ t: 'camlight', on: true });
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
    this.modHooks?.onLeave(p);
    this.players.delete(id); this.camViewers.delete(id); this.guardViewers.delete(id); this.disguise.delete(id); this.syncCamLight();
    if (this.players.size === 0 || ![...this.players.values()].some(q => !q.npc)) { this.destroy(); return; }
    if (this.hostId === id) this.hostId = this.nextHost(id);
    this.bodies = this.bodies.filter(b => b.id !== id);
    if (this.phase === 'countdown' && this.players.size < MIN_PLAYERS) this.backToLobby();
    else if (this.phase === 'loading') this.checkAllLoaded();
    else if (this.meeting) { this.meeting.votes.delete(id); for (const [v, t] of this.meeting.votes) if (t === id) this.meeting.votes.delete(v); this.checkAllVoted(); }
    this.broadcastRoom();
    if (this.phase === 'playing') this.checkWin();
  }

  setColor(p: Player, color: unknown): Fail | null {
    if (this.phase !== 'lobby' && this.phase !== 'countdown') return fail(ERR.BAD_MSG, 'Renk sadece lobide değişir.');
    if (color === p.color) return null;
    const used = [...this.players.values()].filter(o => o !== p).map(o => o.color);
    if (!canPickColor(color, used)) return fail(ERR.COLOR_TAKEN, 'Bu renk alınmış.');
    p.color = color as number;
    this.broadcastRoom();
    return null;
  }

  setSetting(p: Player, key: unknown, value: unknown): Fail | null {
    if (p.id !== this.hostId) return fail(ERR.NOT_HOST, 'Ayarları sadece oda sahibi değiştirir.');
    if (this.phase !== 'lobby') return fail(ERR.BAD_MSG, 'Ayarlar sadece lobide değişir.');
    if (typeof key !== 'string') return fail(ERR.BAD_MSG, 'Geçersiz ayar.');
    const v = validateSetting(key, value);
    if (v === null) return fail(ERR.BAD_MSG, 'Geçersiz ayar değeri.');
    const n = this.players.size;
    if (key === 'impostors' && (v as number) > maxImpostorsFor(n)) return fail(ERR.DENIED, `${v} horoz için en az ${PLAYERS_FOR_ROOSTERS[v as number]} oyuncu gerekli.`);
    const spec = SETTING_SPECS[key];
    // v0.0.3 (Zeyd): bir tarafta slot sayisindan FAZLA rol acilabilir; her slot icin acik rollerden biri rastgele secilir (assignKinds)
    (this.settings as unknown as Record<string, unknown>)[key] = v;
    this.broadcastRoom();
    return null;
  }

  start(p: Player): Fail | null {
    const c = canStart(p.id === this.hostId, this.phase, this.players.size);
    if (!c.ok) return fail(c.reason === 'not_host' ? ERR.NOT_HOST : ERR.NOT_ENOUGH,
      c.reason === 'not_enough' ? 'En az 4 oyuncu gerekli.' : c.reason === 'not_host' ? 'Sadece oda sahibi başlatır.' : 'Şu an başlatılamaz.');
    if (this.test) { this.beginLoading(); return null; } // TEST lobisi: geri sayim yok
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

  toLobby(p: Player): Fail | null {
    if (p.id !== this.hostId) return fail(ERR.NOT_HOST, 'Sadece oda sahibi.');
    if (this.phase === 'lobby') return null;
    this.backToLobby();
    return null;
  }


  // ---------- v0.0.6 (1) admin TEST lobisi ----------
  /** 9 hareketsiz 'TEST' NPC ekler (soketsiz; hic girdi gondermez -> yerinden kipirdamaz). */
  setupTestLobby(n = 9) {
    this.test = true;
    for (let i = 0; i < n && this.players.size < MAX_PLAYERS; i++) {
      const r = this.addPlayer('TEST', () => {});
      if (r.ok) { r.player.send = null; r.player.npc = true; }
    }
    this.broadcastRoom();
  }
  /** Rolu canli degistir (taraf rolden turetilir), bekleme sureleri sifirlanir; horoz takimlari herkese yeniden yollanir. */
  applyRole(t: Player, kind: string) {
    const now = Date.now();
    t.kind = kind; t.role = roleDef(kind).side;
    t.abilityReadyAt = now; t.killReadyAt = now; t.multiReadyAt = now; t.cd2ReadyAt = 0; for (const [id, z] of [...this.poison]) if (z.by === t.id) this.poison.delete(id); this.matches.delete(t.id); t.ventReadyAt = 0; t.invisUntil = 0; t.carry = -1; t.count = 0;
    t.battery = kind === 'doctor' ? roleOpt(this.settings, 'doctor', 'battery') * 1000 : 0; t.docOpenAt = 0;
    t.soulUsed = false; t.soulUntil = 0; if (!t.alive) this.armSoul(t);
    for (const o of this.players.values()) if (o.role) { o.send?.(this.roleMsg(o)); this.sendMe(o); }
  }
  /** Admin test kontrolleri (yalnizca TEST lobisinde ve sunucunun isAdmin isaretli hesabi). */
  admin(p: Player, action: unknown, a: Record<string, unknown> = {}): Fail | null {
    if (!this.test || !p.admin) return fail(ERR.DENIED, 'Sadece admin TEST lobisinde kullanılabilir.');
    const inGame = this.phase === 'playing' || this.phase === 'meeting' || this.phase === 'eject';
    const tgt = typeof a.target === 'number' ? this.players.get(a.target) : p;
    if (!tgt) return fail(ERR.BAD_MSG, 'Geçersiz hedef.');
    const now = Date.now();
    switch (action) {
      case 'setting': {
        if (typeof a.key !== 'string' || !Object.prototype.hasOwnProperty.call(SETTING_SPECS, a.key)) return fail(ERR.BAD_MSG, 'Geçersiz ayar.');
        const v = validateSetting(a.key, a.value); if (v === null) return fail(ERR.BAD_MSG, 'Geçersiz ayar değeri.');
        (this.settings as unknown as Record<string, unknown>)[a.key] = v; break;
      }
      case 'role': {
        const kind = typeof a.kind === 'string' ? a.kind : '';
        const def = ROLE_REGISTRY.get(kind); if (!def || !(def.base || def.implemented)) return fail(ERR.BAD_MSG, 'Geçersiz rol.');
        if (inGame) this.applyRole(tgt, kind); else this.testForce.set(tgt.id, kind);
        break;
      }
      case 'kill': if (!inGame || !tgt.alive) return fail(ERR.DENIED, 'Hedef zaten ölü.'); this.killPlayer(tgt, 'kill', p.id); break;
      case 'revive': {
        if (!inGame || tgt.alive) return fail(ERR.DENIED, 'Hedef zaten hayatta.');
        tgt.alive = true; tgt.publicDead = false; tgt.soulUntil = 0; this.bodies = this.bodies.filter(b => b.id !== tgt.id);
        tgt.send?.({ t: 'tp', x: tgt.x, y: tgt.y }); this.sendMe(tgt); break;
      }
      case 'eject': if (this.phase !== 'playing') return fail(ERR.DENIED, 'Sadece oyun sırasında.'); this.meeting = null; this.eject(tgt.id, false); break;
      case 'bring': { // NPC'yi adminin yanina getir (kill/rapor/yetenek denemek icin)
        if (!inGame) return fail(ERR.DENIED, 'Sadece oyun sırasında.');
        if (tgt !== p) { tgt.x = p.x + 70; tgt.y = p.y; if (tgt.alive === false) for (const b of this.bodies) if (b.id === tgt.id) { b.x = tgt.x; b.y = tgt.y; } }
        break;
      }
      case 'cooldowns':
        for (const o of this.players.values()) { o.killReadyAt = now; o.multiReadyAt = now; o.abilityReadyAt = now; o.cd2ReadyAt = 0; o.ventReadyAt = 0; this.sendMe(o); }
        this.sabReadyAt = now; this.doorReadyAt = now; this.doorCd.clear(); this.lastMeetingEnd = now - this.settings.emergencyCooldown * 1000; this.sendSab(); break;
      case 'meeting': if (this.phase !== 'playing') return fail(ERR.DENIED, 'Sadece oyun sırasında.'); this.startMeeting(p, -1); break;
      case 'autoWin': this.testAutoWin = a.value === true; if (this.testAutoWin) this.checkWin(); break;
      case 'restart': this.backToLobby(); this.beginLoading(); break;
      case 'lobby': this.backToLobby(); break;
      default: return fail(ERR.BAD_MSG, 'Geçersiz admin işlemi.');
    }
    this.broadcastRoom();
    return null;
  }

  /** Zeyd kurali 4: yeni host = eski host'tan sonra ilk katilan (katilma sirasi), bagli olanlar once. */
  nextHost(oldId: number): number {
    const old = this.players.get(oldId)?.order ?? oldId;
    const all = [...this.players.values()].filter(p => p.id !== oldId), humans = all.filter(p => !p.npc), list = humans.length ? humans : all;
    if (!list.length) return oldId;
    const after = (p: Player) => (p.order > old ? 0 : 1); // once host'tan sonra katilanlar, sonra oncekiler
    return list.sort((a, b) => Number(b.connected) - Number(a.connected) || after(a) - after(b) || a.order - b.order)[0].id;
  }
  private backToLobby() {
    this.clearTimers();
    // Zeyd kurali 4: oyun bitince host kopuksa lobide host, ondan sonra ilk katilan (bagli) oyuncuya gecer
    const h = this.players.get(this.hostId); if (!h || !h.connected) this.hostId = this.nextHost(this.hostId);
    this.phase = 'lobby'; this.map = 'lobby'; this.countdown = 0; this.bodies = []; this.poison.clear(); this.matches.clear(); this.fires.clear(); this.camStopAll('lobby'); this.meeting = null; this.winner = null; this.sab = null; this.doors.clear(); this.doorBlocks = []; this.resetV007();
    let i = 0;
    for (const p of this.players.values()) {
      const sp = spawnPoint('lobby', i++, MAX_PLAYERS);
      if (p.origName) { p.name = p.origName; p.color = p.origColor; }
      Object.assign(p, { x: sp.x, y: sp.y, role: null, kind: 'hen', heartUntil: 0, soulUsed: false, ventReadyAt: 0, ventAt: 0, invisUntil: 0, carry: -1, blindUntil: 0, slowUntil: 0, slowRound: false, cd2ReadyAt: 0, ejectWin: false, count: 0, battery: 0, docOpenAt: 0, shieldUntil: 0, shieldBy: -1, soulUntil: 0, slowPct: 0, visionUntil: 0, visionPct: 0, rkills: 0, photoAt: 0, faceX: 1, faceY: 0, loaded: null, inputs: [], alive: true, publicDead: false, tasks: [], vent: -1, emergencyUsed: 0, jailed: false });
      p.taskStarted.clear();
      p.send?.({ t: 'loadMap', map: 'lobby', spawn: sp });
    }
    this.broadcastRoom();
  }

  private beginLoading() {
    this.playMap = isCopsMode(this.settings) ? 'beykoz' : gameMapOf(this.settings.gameMap); // v0.0.7 (1) / v0.1.1 (1)
    this.phase = 'loading'; this.map = this.playMap;
    const list = [...this.players.values()];
    list.forEach((p, i) => {
      const sp = spawnPoint(this.playMap, i, list.length);
      p.x = sp.x; p.y = sp.y; p.loaded = null; p.inputs = []; p.role = null;
      p.send?.({ t: 'loadMap', map: this.playMap, spawn: sp });
      if (p.npc) p.loaded = this.playMap; // NPC haritayi beklemez
    });
    this.broadcastRoom();
    this.loadTimer = this.later(() => {
      for (const p of [...this.players.values()]) if (p.loaded !== this.playMap) {
        p.send?.({ t: 'error', code: 'load_timeout', message: 'Harita zamanında yüklenemedi.' });
        this.removePlayer(p.id);
      }
      if (this.phase === 'loading' && this.players.size < MIN_PLAYERS) this.backToLobby();
    }, this.timings.loadTimeoutMs);
  }

  markLoaded(p: Player, map: unknown) {
    if (map !== 'lobby' && map !== 'skeld' && map !== 'mars' && map !== 'cargo' && map !== 'beykoz') return;
    p.loaded = map;
    if (this.phase === 'loading') { this.checkAllLoaded(); this.broadcastRoom(); }
  }

  private checkAllLoaded() {
    if (this.phase !== 'loading') return;
    for (const p of this.players.values()) if (p.loaded !== this.playMap) return;
    if (this.loadTimer) { clearTimeout(this.loadTimer); this.timers.delete(this.loadTimer); this.loadTimer = null; }
    const cops = isCopsMode(this.settings);
    const roles = cops ? new Map([...assignCopsTeams([...this.players.keys()], this.settings.polisCount, this.rng)].map(([id, team]) => [id, team === 'polis' ? 'hen' as const : 'rooster' as const])) : assignRoles([...this.players.keys()], this.settings.impostors, this.rng);
    const kinds = cops ? new Map([...roles].map(([id, side]) => [id, { side, kind: side === 'hen' ? 'polis' : 'hirsiz' }])) : assignKinds(roles, this.settings, this.rng);
    for (const [id, kind] of this.testForce) if (this.test && kinds.has(id) && ROLE_REGISTRY.has(kind)) kinds.set(id, { side: roleDef(kind).side, kind });
    const s = this.settings;
    const tasks = cops ? new Map([...this.players.keys()].map(id => [id, [] as string[]])) : assignTasks([...this.players.keys()], s.commonTasks, s.longTasks, s.shortTasks, this.rng, stationsOf(this.playMap));
    this.poison.clear(); this.matches.clear(); this.fires.clear(); this.bodies = []; this.resetV007();
    const now = Date.now();
    for (const p of this.players.values()) {
      const k = kinds.get(p.id)!; p.role = k.side; p.kind = k.kind; p.origName = p.name; p.origColor = p.color; p.heartUntil = 0; p.soulUsed = false; p.soulUntil = 0; p.battery = p.kind === 'doctor' ? roleOpt(this.settings, 'doctor', 'battery') * 1000 : 0; p.docOpenAt = 0; p.shieldUntil = 0; p.shieldBy = -1; p.slowPct = 0; p.visionUntil = 0; p.visionPct = 0; p.count = 0; p.blindUntil = 0; p.slowUntil = 0; p.cd2ReadyAt = 0; p.ejectWin = false;
      p.abilityReadyAt = now + this.timings.revealMs + this.timings.firstKillCdS * 1000;
      p.alive = true; p.publicDead = false; p.emergencyUsed = 0; p.vent = -1;
      p.tasks = cops || k.side === 'chick' ? [] : tasks.get(p.id)!.map(id => ({ id, done: false })); p.taskStarted.clear(); // v0.0.9 (1): civcivler gorev yapamaz
      p.jailed = false;
      p.killReadyAt = now + this.timings.revealMs + this.timings.firstKillCdS * 1000;
      if (p.kind === 'joker') p.killReadyAt = now + this.timings.revealMs + this.jokerCdMs(); // v0.0.6 (3) Joker ilk kill de x3
      p.multiReadyAt = p.killReadyAt; // v0.0.7 (2) Ninja Coklu kill: ilk kill kapisiyla ayni
      p.rkills = 0; p.photoAt = 0;
      if (p.kind === 'assassin') p.abilityReadyAt = now + this.timings.revealMs; // v0.0.7 (1) Assassin: kill bekleme suresi yok
      this.sabReadyAt = p.killReadyAt; this.doorReadyAt = p.killReadyAt; this.sab = null; this.doors.clear(); this.doorBlocks = [];
    }
    this.lastMeetingEnd = now + this.timings.revealMs;
    this.copsEndsAt = cops ? now + this.timings.revealMs + copsDurationMs(this.settings) : 0;
    for (const p of this.players.values()) if (p.kind === 'assassin') this.assignAssassinTarget(p, false);
    this.pairLovers();
    this.freezeHits.clear(); this.hackHits.clear(); this.posHist.clear(); this.possess = null; this.reflectTo.clear();
    for (const p of this.players.values()) { p.send?.(this.roleMsg(p)); this.sendMe(p); }
    this.sendSab();
    this.setPhase('reveal');
    this.later(() => { if (this.phase === 'reveal') { this.setPhase('playing'); this.sendTaskbar(true); } }, this.timings.revealMs);
  }

  impostorCount() { return effectiveImpostors(this.settings.impostors, this.players.size); }

  private roleMsg(p: Player): ServerMsg {
    const cops = isCopsMode(this.settings);
    const teammates = cops
      ? [...this.players.values()].filter(o => o.kind === p.kind && o.id !== p.id).map(o => o.id)
      : p.role === 'rooster' ? [...this.players.values()].filter(o => o.role === 'rooster' && o.id !== p.id).map(o => o.id)
      : p.kind === 'zaljubljen' ? [...this.players.values()].filter(o => o.kind === 'zaljubljen' && o.id !== p.id).map(o => o.id) : [];
    const impostorCount = cops ? [...this.players.values()].filter(o => o.kind === 'hirsiz').length : [...this.players.values()].filter(o => o.role === 'rooster').length;
    return { t: 'role', role: p.role!, kind: p.kind, teammates, impostorCount };
  }

  sendMe(p: Player) {
    const now = Date.now();
    p.send?.({
      t: 'me', alive: p.alive, killInMs: p.role === 'rooster' || p.kind === 'joker' ? Math.max(0, p.killReadyAt - now) : 0,
      ...(p.kind === 'ninja' ? { multiInMs: Math.max(0, (p.multiReadyAt ?? 0) - now) } : {}),
      emergencyLeft: Math.max(0, this.settings.emergencyMeetings - p.emergencyUsed),
      emergencyInMs: Math.max(0, this.lastMeetingEnd + this.settings.emergencyCooldown * 1000 - now), tasks: p.tasks, vent: p.vent,
      abilityInMs: roleDef(p.kind).ability ? Math.max(0, p.abilityReadyAt - now) : 0,
      invisMs: Math.max(0, p.invisUntil - now), bombs: p.kind === 'bomber' ? [...(this.bombs.get(p.id) ?? [])] : undefined, carry: p.carry,
      ...(p.kind === 'souler' && !p.alive && !p.soulUsed && p.soulUntil > now ? { soulMs: p.soulUntil - now } : {}),
      blindMs: Math.max(0, p.blindUntil - now), slowed: this.slowed(p), ...(this.slowed(p) ? { slowMul: this.slowMul(p), ...(p.slowUntil > now ? { slowMs: p.slowUntil - now } : {}) } : {}), ability2InMs: Math.max(0, p.cd2ReadyAt - now),
      ...(p.kind === 'doctor' ? { batteryMs: this.batteryLeft(p), vitals: p.docOpenAt ? [...this.players.values()].map(o => ({ id: o.id, alive: o.alive })) : undefined } : {}),
      ...(p.kind === 'poisoner' ? { poisoned: [...this.poison].filter(([, v]) => v.by === p.id).map(([id]) => id) } : {}),
      ...((p.visionUntil ?? 0) > now ? { visionMul: 1 + (p.visionPct ?? 0) / 100, visionMs: p.visionUntil! - now } : {}),
      ...(p.kind === 'cannibal' ? { progress: p.count, goal: roleOpt(this.settings, 'cannibal', 'goal') } : {}),
      ...(p.kind === 'arsonist' ? { matched: [...(this.matches.get(p.id) ?? [])], matchesLeft: Math.max(0, roleOpt(this.settings, 'arsonist', 'matches') - p.count) } : {}),
      ...(this.fires.has(p.id) ? { burnMs: Math.max(0, this.fires.get(p.id)!.at - now) } : {}),
      ...(roleDef(p.kind).meeting ? { powerLeft: this.powerLeft(p) } : {}),
      ...(p.kind === 'assassin' ? { atarget: this.assassinT.get(p.id) ?? -1, progress: p.count, goal: ASSASSIN_GOAL, roundKillUsed: (p.rkills ?? 0) > 0 } : {}),
      ...(p.kind === 'photographer' ? { photosLeft: Math.max(0, roleOpt(this.settings, 'photographer', 'quota') - (this.photos.get(p.id)?.length ?? 0)), photoShared: (this.photos.get(p.id) ?? []).map(f => f.shared) } : {}),
      ...(p.kind === 'scout' && this.tracks.has(p.id) ? { trackMs: Math.max(0, this.tracks.get(p.id)!.until - now), tracking: this.tracks.get(p.id)!.target } : {}),
      ...(p.kind === 'securityGuard' ? { camsPlaced: this.guardCams.get(p.id)?.length ?? 0, camsMax: roleOpt(this.settings, 'securityGuard', 'max'), guardView: this.guardViewers.has(p.id) } : {}),
      ...(p.kind === 'sherlock' && this.research.has(p.id) ? { researchMs: Math.max(0, this.research.get(p.id)!.until - now) } : {}),
      ...(this.disguise.has(p.id) ? { disguiseAs: this.disguise.get(p.id)!.as, disguiseMs: this.disguise.get(p.id)!.until ? Math.max(0, this.disguise.get(p.id)!.until - now) : -1 } : {}),
      ...(p.kind === 'custodian' ? { ventsLeft: Math.max(0, CUSTODIAN_MAX_VENTS - this.ventsMade) } : {}),
      ...(isCopsMode(this.settings) ? { jailed: !!p.jailed, copsLeftMs: Math.max(0, this.copsEndsAt - now), arrestInMs: Math.max(0, p.killReadyAt - now) } : {}),
      ...((p.freezeUntil ?? 0) > now ? { freezeMs: p.freezeUntil! - now } : {}),
      ...((p.muteUntil ?? 0) > now ? { muteMs: (p.muteUntil === Number.POSITIVE_INFINITY ? 1e12 : p.muteUntil!) - now } : {}),
      ...((p.deafUntil ?? 0) > now ? { deafMs: p.deafUntil! - now } : {}),
      ...((p.hackUntil ?? 0) > now ? { hackMs: p.hackUntil! - now } : {}),
      ...((p.reverseUntil ?? 0) > now ? { reverseMs: p.reverseUntil! - now } : {}),
      ...((p.xrayUntil ?? 0) > now ? { xrayMs: p.xrayUntil! - now } : {}),
      ...((p.halfDeadUntil ?? 0) > now ? { halfDeadMs: p.halfDeadUntil! - now } : {}),
      ...((p.gammaUntil ?? 0) > now ? { gammaMs: p.gammaUntil! - now } : {}),
      ...(p.kind === 'hacker' ? { ability3InMs: Math.max(0, (p.cd3ReadyAt ?? 0) - now), progress: this.hackerProgress(p).n, goal: this.hackerProgress(p).goal } : {}),
      ...(p.kind === 'chronos' ? { progress: p.count, goal: CHRONOS_GOAL } : {}),
      ...(p.kind === 'zaljubljen' ? { lover: [...this.players.values()].find(o => o.kind === 'zaljubljen' && o.id !== p.id)?.id ?? -1 } : {}),
      ...(this.possess && this.possess.by === p.id && this.possess.until > now ? { possessMs: this.possess.until - now, possessTarget: this.possess.target } : {}),
      ...(this.possess && this.possess.target === p.id && this.possess.until > now ? { possessedMs: this.possess.until - now } : {}),
      ...(p.kind === 'mirrorer' && this.reflectTo.has(p.id) ? { reflectTarget: this.reflectTo.get(p.id) } : {}),
      ...(p.kind === 'symbiote' ? { progress: this.sick.get(p.id)?.size ?? 0, goal: [...this.players.values()].filter(o => o.alive && o !== p).length } : p.kind === 'faker' ? { progress: p.count, goal: FAKER_GOAL } : {}),
    });
  }

  private setPhase(phase: Phase) {
    this.phase = phase;
    this.broadcast({ t: 'phase', phase });
    this.broadcastRoom();
  }

  // ---------- oyun eylemleri ----------
  kill(p: Player, targetId: unknown): Fail | null {
    if (isCopsMode(this.settings)) return fail(ERR.DENIED, 'Bu modda öldürme yok.');
    targetId = this.resolveId(targetId);
    const joker = p.kind === 'joker'; // v0.0.6 (3) Joker (civciv) de oldurur: herkesi (horoz dahil), bekleme normal x3
    if (this.phase !== 'playing' || (p.role !== 'rooster' && !joker) || !roleDef(p.kind).normalKill || !p.alive || p.vent >= 0) return fail(ERR.DENIED, 'Şu an öldüremezsin.');
    const t = typeof targetId === 'number' ? this.players.get(targetId) : undefined;
    if (!t || t === p || !t.alive || (!joker && t.role === 'rooster') || t.vent >= 0) return fail(ERR.DENIED, 'Geçersiz hedef.');
    if (Date.now() < p.killReadyAt) return fail(ERR.DENIED, 'Bekleme süresi dolmadı.');
    if (dist(p, t) > KILL_DIST[this.settings.killDistance]) return fail(ERR.DENIED, 'Çok uzak.');
    p.x = t.x; p.y = t.y; p.inputs = [];
    p.killReadyAt = Date.now() + (joker ? this.jokerCdMs() : this.killCdMs());
    p.send?.({ t: 'tp', x: p.x, y: p.y });
    this.sendMe(p);
    if (joker) { if (!this.consumeShield(t, p)) this.killPlayer(t, 'kill', p.id); return null; } // horoz kancalari (Adaptable, Phenomenon) Joker'e uygulanmaz
    if (p.kind === 'ghost' && p.invisUntil) { p.invisUntil = 0; this.sendMe(p); } // kill gorunmezligi bitirir
    if (CHAMELEON_KILL_DROPS && this.disguise.delete(p.id)) this.sendMe(p); // v0.0.8 (1) Zeyd: kill kiligi DUSURMEZ (bayrak false)
    if (!this.tryKill(t, p, 'kill')) return null; // kalkan / Adaptable
    return null;
  }

  /** v0.0.7 (2) Ninja "Coklu kill" dugmesi: en yakin gecerli hedefi + yakinindaki (multi-1) kisiyi daha oldurur (host: 2/3).
   *  Kendi bekleme suresi var (multiReadyAt = 2x kill beklemesi); normal kill'in beklemesini ne okur ne sifirlar. */
  ninjaMulti(p: Player): Fail | null {
    if (p.kind !== 'ninja' || this.phase !== 'playing' || !p.alive || p.vent >= 0) return fail(ERR.DENIED, 'Şu an öldüremezsin.');
    if (Date.now() < (p.multiReadyAt ?? 0)) return fail(ERR.DENIED, 'Bekleme süresi dolmadı.');
    const kd = KILL_DIST[this.settings.killDistance];
    const foes = [...this.players.values()].filter(o => o !== p && o.alive && o.role !== 'rooster' && o.vent < 0);
    const t = foes.filter(o => dist(p, o) <= kd).sort((a, b) => dist(p, a) - dist(p, b))[0];
    if (!t) return fail(ERR.DENIED, 'Yakında hedef yok.');
    p.x = t.x; p.y = t.y; p.inputs = [];
    p.multiReadyAt = Date.now() + this.multiCdMs(); // normal kill beklemesine DOKUNMAZ (ayri bekleme)
    p.send?.({ t: 'tp', x: p.x, y: p.y });
    this.sendMe(p);
    // N8: her kurban (ilk + yakindakiler) normal kill ile ayni kalkan / Adaptable yolundan (tryKill) gecer; kalkanli kurban hayatta kalir, digerleri olur
    const extra = foes.filter(o => o !== t && o.alive && dist(o, t) <= kd).sort((a, b) => dist(t, a) - dist(t, b)).slice(0, roleOpt(this.settings, 'ninja', 'multi') - 1);
    const firstDied = this.tryKill(t, p, 'kill');
    for (const o of extra) if (this.phase === 'playing') this.tryKill(o, p, 'kill');
    return null;
  }

  /** v0.0.7 (2) Ninja "Ileri atilma": son hareket yonune NINJA_DASH_DIST kadar atilir; duvar, kapali kapi ve kapali WC kabininde durur.
   *  Bekleme 3 sn (cd2ReadyAt). Gorunmezlik bozulmaz. */
  ninjaDash(p: Player): Fail | null {
    if (p.kind !== 'ninja' || this.phase !== 'playing' || !p.alive || p.vent >= 0) return fail(ERR.DENIED, 'Şu an atılamazsın.');
    const now = Date.now();
    if (now < p.cd2ReadyAt) return fail(ERR.DENIED, 'Bekleme süresi dolmadı.');
    let fx = p.faceX ?? 1, fy = p.faceY ?? 0;
    for (let i = p.inputs.length - 1; i >= 0; i--) { const q = p.inputs[i]; const l = Math.hypot(q.mx, q.my); if (l > 0) { fx = q.mx / l; fy = q.my / l; break; } }
    const x0 = p.x, y0 = p.y;
    const r = dashMove(MAPS[this.map], p.x, p.y, fx * NINJA_DASH_DIST, fy * NINJA_DASH_DIST, this.doorBlocks); // N9: bitis noktasi hep yurunebilir
    p.x = r.x; p.y = r.y; p.inputs = [];
    p.cd2ReadyAt = now + NINJA_DASH_CD_MS;
    p.send?.({ t: 'tp', x: p.x, y: p.y });
    // v0.0.9 (2) Ninja atil animasyonu: gorunmezse yalniz kendine + horoz takimina, degilse herkese
    const invis = p.invisUntil > now;
    const dfx: ServerMsg = { t: 'dashFx', id: p.id, x0: Math.round(x0), y0: Math.round(y0), x1: Math.round(r.x), y1: Math.round(r.y), color: p.color };
    for (const o of this.players.values()) if (!invis || o === p || o.role === 'rooster' || !o.alive) o.send?.(dfx);
    this.sendMe(p);
    return null;
  }

  /** v0.0.6 (2) Hata 1: Angel kalkani TEK kullanimlik. Kalkanliysa saldiri engellenir (saldiran + Angel bildirim alir) ve
   *  kalkan HEMEN kirilir; ikinci oldurme denemesi oldurur. true = kalkan bu saldiriyi engelledi. */
  consumeShield(t: Player, killer: Player): boolean {
    if (!(t.shieldUntil > Date.now())) return false;
    const angel = this.players.get(t.shieldBy);
    t.shieldUntil = 0; t.shieldBy = -1;
    for (const o of [killer, angel]) o?.send?.({ t: 'notice', key: 'notice.shield', p: { name: t.name } });
    return true;
  }
  /** Horoz oldurmesi (normal kill, Poisoner): kalkan -> rol kancasi (Adaptable) -> olum. true = kurban oldu. */
  tryKill(t: Player, killer: Player, cause: 'kill' | 'poison' | 'fire'): boolean {
    if (!t.alive) return false;
    if ((t.halfDeadUntil ?? 0) > Date.now()) return false;
    if (this.consumeShield(t, killer)) return false;
    if (ROLE_HOOKS.get(t.kind)?.onKilled?.(this, t, killer)) return false; // Adaptable vb.
    this.killPlayer(t, cause, killer.id);
    // v0.0.9 (1) Phenomenon oku: horozun HER oldurme yolu (normal kill, Ninja Coklu kill'in ek kurbanlari, Poisoner, Arsonist)
    if (!t.alive && killer.role === 'rooster' && killer !== t) for (const h of ROLE_HOOKS.values()) h.afterKill?.(this, t, killer);
    return !t.alive;
  }

  /** v0.0.9 (1) N1: Bomber patlamasi. Bomber'in mevcut olum davranisi (kalkan / Adaptable kontrolu yok) korunur;
   *  kurban gercekten olduyse Phenomenon oku gibi 'horoz oldurdu' kancalari calisir. */
  bombKill(v: Player, bomber: Player) {
    this.killPlayer(v, 'bomb', bomber.id);
    if (!v.alive && bomber.role === 'rooster' && bomber !== v) for (const h of ROLE_HOOKS.values()) h.afterKill?.(this, v, bomber);
  }

  /** Ortak olum: ceset birakir, kurbana bildirir, kazanma kontrolu. */
  killPlayer(t: Player, cause: 'kill' | 'shot' | 'misfire' | 'bomb' | 'poison' | 'fire', by: number) {
    if (!t.alive) return;
    if ((t.halfDeadUntil ?? 0) > Date.now()) return;
    this.trackKill(t, by, cause);
    t.alive = false; t.inputs = []; this.poison.delete(t.id); this.fires.delete(t.id); for (const s of this.matches.values()) s.delete(t.id);
    this.bodies.push({ id: t.id, x: t.x, y: t.y, bone: t.role !== 'rooster', killer: cause !== 'misfire' && by !== t.id ? by : undefined, at: Date.now() });
    this.disguise.delete(t.id); this.guardStop(t.id); this.cancelResearch(t.id);
    // v0.0.9 (2) 3 rastgele olum animasyonu (yalniz kurbana); katil kilikli Chameleon ise kopyaladigi gorunum gider (kimlik sizmaz)
    const lookBy = this.disguise.get(by)?.as ?? by;
    const anim = Math.floor(this.rand() * 5) as 0 | 1 | 2 | 3 | 4;
    t.send?.({ t: 'killed', by: lookBy, cause, anim });
    this.armSoul(t);
    this.sendMe(t);
    this.checkWin();
  }

  // ---- v0.0.6 Souler: oldukten / atildiktan sonra 'Soul' dugmesi (otomatik ele gecirme YOK) ----
  armSoul(p: Player, delayMs = 0) {
    if (p.kind !== 'souler' || p.soulUsed || p.alive) return;
    p.soulUntil = Date.now() + delayMs + SOUL_WINDOW_MS;
  }
  /** Souler hayaleti yakindaki yasayan (horoz olmayan) oyuncuya 'Soul' basar: Souler onun gorunumunu/bedenini alir,
   *  hedef Souler'in ruhuna (olu) donusur. Ceset (varsa) Souler'in eski gorunumuyle hedefe gecer. */
  soul(p: Player, targetId: unknown): Fail | null {
    targetId = this.resolveId(targetId);
    const now = Date.now();
    if (this.phase !== 'playing' || p.kind !== 'souler' || p.alive || p.soulUsed || now >= p.soulUntil) return fail(ERR.DENIED, 'Soul şu an kullanılamaz.');
    const v = typeof targetId === 'number' ? this.players.get(targetId) : undefined;
    if (!v || v === p || !v.alive || v.role === 'rooster' || v.vent >= 0) return fail(ERR.DENIED, 'Geçersiz hedef.');
    if (dist(p, v) > SOUL_RANGE) return fail(ERR.DENIED, 'Çok uzak.');
    p.soulUsed = true; p.soulUntil = 0;
    [p.name, v.name] = [v.name, p.name];
    [p.color, v.color] = [v.color, p.color];
    [p.cos, v.cos] = [v.cos, p.cos];
    const pPublic = p.publicDead;
    p.alive = true; p.publicDead = false; p.x = v.x; p.y = v.y; p.inputs = []; p.vent = -1;
    p.killReadyAt = now + this.killCdMs(); p.multiReadyAt = now + this.multiCdMs();
    v.alive = false; v.publicDead = pPublic; v.heartUntil = 0; v.inputs = []; v.carry = -1;
    for (const b of this.bodies) if (b.id === p.id) b.id = v.id; // eski govde artik 'Souler gorunumlu' kurbana ait
    v.send?.({ t: 'soulTaken' });
    p.send?.({ t: 'tp', x: p.x, y: p.y });
    this.sendMe(v); this.sendMe(p);
    this.broadcastRoom();
    this.checkWin();
    return null;
  }
  private soulPending() { const now = Date.now(); return [...this.players.values()].some(p => p.kind === 'souler' && !p.alive && !p.soulUsed && p.soulUntil > now); }

  // ---- v0.0.6 (3) guvenlik kameralari ----
  /** Kamera konsolunda izlemeyi ac (on=true) / kapat. Kosullar: oyun suruyor, ventte degil, iletisim sabotaji yok, konsola yakin (duvar arkasi degil). */
  camera(p: Player, on: unknown): Fail | null {
    if (on !== true) { this.camStop(p.id); this.guardStop(p.id); return null; }
    if (this.phase !== 'playing') return fail(ERR.DENIED, 'Şu an kameralara bakamazsın.');
    if (p.vent >= 0) return fail(ERR.DENIED, 'Ventteyken kameralara bakamazsın.');
    if (this.sab?.kind === 'comms') return fail(ERR.DENIED, 'İletişim kesik: kameralar çalışmıyor.');
    if (!canUseStation(this.pm, p, camConsoleOf(this.pm), p.alive)) return fail(ERR.DENIED, 'Kamera ekranlarına çok uzaksın.');
    this.camViewers.add(p.id); this.syncCamLight(); this.sendCamFeed(p);
    return null;
  }
  camStop(id: number, why?: string) {
    if (!this.camViewers.delete(id)) return;
    this.players.get(id)?.send?.({ t: 'camview', on: false, ...(why ? { why } : {}) });
    this.syncCamLight();
  }
  camStopAll(why: string) { for (const id of [...this.camViewers]) this.camStop(id, why); }
  /** v0.0.7 (1) N2 (Halis): olu/hayalet izleyici kirmizi isigi yakmaz (yalniz canli izleyiciler sayilir). */
  private syncCamLight() { const lit = [...this.camViewers].some(id => this.players.get(id)?.alive); if (lit !== this.camLit) { this.camLit = lit; this.broadcast({ t: 'camlight', on: lit }); } }
  /** her kameranin gordugu: yakin (CAM_VIEW_R), gorus hatti olan, gorunur oyuncular ve cesetler (sunucu yetkili) */
  camFeeds(viewer: Player): CamFeed[] {
    return this.feedsFor(viewer, camerasOf(this.pm));
  }
  /** v0.0.8 (1) ortak kamera beslemesi (sabit kameralar + Security Guard kameralari); Chameleon kiligi izleyiciye gore (look) */
  feedsFor(viewer: Player, cams: { id: string; x: number; y: number; r?: number }[]): CamFeed[] {
    const map = MAPS[this.map], now = Date.now(), seeInv = viewer.role === 'rooster';
    return cams.map(c => ({
      id: c.id, x: c.x, y: c.y,
      players: [...this.players.values()].filter(o => o.alive && o.vent < 0 && (seeInv || !(o.invisUntil > now)) && dist(o, c) <= camViewR(c) && lineOfSight(map, c, o, this.doorBlocks)).map(o => this.look(o, viewer, { id: o.id, x: o.x, y: o.y, ...(this.fires.has(o.id) ? { fire: 1 as const } : {}) })),
      bodies: this.bodies.filter(b => b.by === undefined && dist(b, c) <= camViewR(c) && lineOfSight(map, c, b, this.doorBlocks)).map(b => ({ id: b.id, x: b.x, y: b.y, bone: b.bone })),
    }));
  }
  private sendCamFeed(p: Player) { p.send?.({ t: 'camview', on: true, feeds: this.camFeeds(p) }); }

  // ---- v0.0.6 (3) toplanti yetenekleri: Judge (Hukum) ve Impatient (Oylamayi Atla) ----
  /** kalan toplanti yetenegi hakki (host ayari 1/2/3; p.count = kullanilan) */
  powerLeft(p: Player) { return roleDef(p.kind).meeting ? Math.max(0, roleOpt(this.settings, p.kind, 'uses') - p.count) : 0; }
  /** Judge: oylamada hedef sectigi oyuncu (tavuk/civciv/horoz fark etmez) ANINDA atilir, herkese 'Judge Has Spoken'.
   *  Impatient: tartisma ya da oylama sirasinda oylamayi aninda bitirir, kimse atilmaz, herkese 'Impatient Skipped The Voting'. */
  power(p: Player, target?: unknown): Fail | null {
    const m = this.meeting;
    if (!m || this.phase !== 'meeting' || !p.alive) return fail(ERR.DENIED, 'Şu an kullanamazsın.');
    if (!roleDef(p.kind).meeting) return fail(ERR.DENIED, 'Bu rolün toplantı yeteneği yok.');
    if (p.kind !== 'mirrorer' && this.powerLeft(p) <= 0) return fail(ERR.DENIED, 'Yetenek hakkın bitti.');
    if (p.kind === 'mirrorer') {
      if (m.stage !== 'voting') return fail(ERR.DENIED, 'Yansıtma sadece oylamada.');
      const t = typeof target === 'number' ? this.players.get(target) : undefined;
      if (!t || t === p || !t.alive) return fail(ERR.DENIED, 'Geçersiz hedef.');
      this.reflectTo.set(p.id, t.id);
      this.sendMe(p);
      return null;
    }
    if (p.kind === 'judge') {
      if (m.stage !== 'voting') return fail(ERR.DENIED, 'Hüküm sadece oylamada verilir.');
      const t = typeof target === 'number' ? this.players.get(target) : undefined;
      if (!t || t === p || !t.alive) return fail(ERR.DENIED, 'Geçersiz hedef.');
      if (t.kind === 'judge') return fail(ERR.DENIED, 'Judge atılamaz.');
      p.count++;
      // v0.0.7 (1) N3 (Halis): Hukum oy sayilmaz; anonim olmayan oylamada Judge'in fisi hedefin ustunde gorunup kimligini ele vermesin
      this.finishMeeting(t.id, 'banner.judge');
    } else if (p.kind === 'impatient') {
      if (m.stage !== 'voting' && m.stage !== 'discussion') return fail(ERR.DENIED, 'Şu an atlatamazsın.');
      p.count++;
      this.finishMeeting(-1, 'banner.impatient');
    } else return fail(ERR.DENIED, 'Geçersiz.');
    this.sendMe(p);
    return null;
  }
  /** toplanti yetenegiyle oylamayi bitir: mevcut oylar sonuc ekraninda gosterilir, sonra 'id' atilir (-1 = kimse) */
  private finishMeeting(id: number, banner: string) {
    const m = this.meeting!;
    const anon = this.settings.anonymousVotes;
    m.tally = tallyVotes(m.votes, this.voteWeights()).tally.map(t => ({ target: t.target, count: t.voters.length, voters: anon ? [] : t.voters }));
    m.notice = { key: banner, p: {} };
    m.stage = 'results';
    this.broadcast({ t: 'banner', key: banner });
    this.stage(this.timings.voteResultMs, () => this.eject(id, false));
  }

  ability(p: Player, target: unknown, action?: unknown): Fail | null {
    target = this.resolveId(target);
    const h = ROLE_HOOKS.get(p.kind);
    if (!h?.ability) return fail(ERR.DENIED, 'Bu rolün yeteneği yok.');
    if (this.phase !== 'playing' || !abilityUsable(p.kind, p.alive)) return fail(ERR.DENIED, 'Şu an kullanamazsın.');
    if ((p.hackUntil ?? 0) > Date.now() || (p.freezeUntil ?? 0) > Date.now()) return fail(ERR.DENIED, 'Şu an kullanamazsın.');
    if (this.possess && this.possess.target === p.id && this.possess.until > Date.now()) return fail(ERR.DENIED, 'Şu an kullanamazsın.');
    // Iletisim sabotaji tavuk/civciv rol yeteneklerini kapatir (Saboteador dahil)
    if (this.sab?.kind === 'comms' && p.role !== 'rooster' && p.kind !== 'sherlock' && !(p.kind === 'securityGuard' && action === 'unview')) return fail(ERR.DENIED, 'İletişim sabotajı sürerken yetenek kullanılamaz.');
    if (Date.now() < p.abilityReadyAt && !(p.kind === 'bomber' && action === 'explode') && p.kind !== 'gravedigger' && p.kind !== 'poisoner' && !(p.kind === 'psychopath' && action === 'slow') && !(p.kind === 'arsonist' && action === 'fire') && !(p.kind === 'ninja' && (action === 'dash' || action === 'multi')) && p.kind !== 'sherlock' && !(p.kind === 'securityGuard' && (action === 'view' || action === 'unview')) && !(p.kind === 'chameleon' && action === 'revert') && !(p.kind === 'phantom' && action === 'reveal') && !(p.kind === 'hacker' && (action === 'deaf' || action === 'reverse'))) return fail(ERR.DENIED, 'Bekleme süresi dolmadı.');
    return h.ability(this, p, target, action);
  }

  // ---- sabotaj ----
  sabotage(p: Player, kind: unknown, roomName: unknown): Fail | null {
    if (this.copsMode()) return fail(ERR.DENIED, 'Bu modda sabotaj yok.');
    p = this.actorOf(p);
    if (this.phase !== 'playing' || p.role !== 'rooster' || p.vent >= 0) return fail(ERR.DENIED, 'Şu an sabote edemezsin.');
    const now = Date.now();
    if (kind === 'door') {
      if (typeof roomName !== 'string' || !doorRooms(this.pm).includes(roomName)) return fail(ERR.BAD_MSG, 'Geçersiz kapı.');
      // v0.0.7 (1) kapi kurallari: sabotaj surerken kapi kapanmaz; ayni anda birden fazla grup kapanabilir (grup bazli bekleme)
      const why = canCloseDoor(!!this.sab, this.doors.keys(), roomName);
      if (why === 'sab') return fail(ERR.DENIED, 'Sabotaj sürerken kapı kapatılamaz.');
      if (why === 'closed') return fail(ERR.DENIED, 'Kapı zaten kapalı.');
      if (now < this.doorReadyAt || now < (this.doorCd.get(roomName) ?? 0)) return fail(ERR.DENIED, 'Kapılar henüz hazır değil.');
      this.doors.set(roomName, now + this.timings.doorMs); this.doorCd.set(roomName, now + this.timings.doorMs + Math.min(DOOR_CD_MS, this.timings.doorMs * 2));
      this.rebuildDoors(); this.sendSab();
      return null;
    }
    if (typeof kind !== 'string' || !(sabKinds(this.pm) as string[]).includes(kind)) return fail(ERR.BAD_MSG, 'Geçersiz sabotaj.');
    const block = canStartSab(!!this.sab, this.doors.size); // v0.0.7 (1): kapali sabotaj kapisi varken sabotaj verilemez
    if (block === 'sab') return fail(ERR.DENIED, 'Zaten bir sabotaj sürüyor.');
    if (block === 'doors') return fail(ERR.DENIED, 'Kapılar kapalıyken sabotaj verilemez.');
    if (now < this.sabReadyAt) return fail(ERR.DENIED, 'Sabotaj henüz hazır değil.');
    const k = kind as SabKind, crit = sabCrit(this.pm, k);
    this.sab = { kind: k, endsAt: crit ? now + (this.timings.sabCritMs ?? crit) : 0, fixed: new Set() };
    if (k === 'comms') { this.camStopAll('comms'); for (const id of [...this.guardViewers]) this.guardStop(id, 'comms'); } // iletisim kesilince kameralar kapanir
    this.sendSab();
    return null;
  }

  fix(p: Player, id: unknown): Fail | null {
    if (this.phase !== 'playing' || !p.alive || !this.sab) return fail(ERR.DENIED, 'Onarılacak bir şey yok.');
    const pt = sabFix(this.pm, this.sab.kind).find(f => f.id === id);
    if (!pt) return fail(ERR.BAD_MSG, 'Geçersiz onarım.');
    if (dist(p, pt) > FIX_DIST) return fail(ERR.DENIED, 'Onarım noktasına çok uzaksın.');
    this.sab.fixed.add(pt.id);
    if (sabFix(this.pm, this.sab.kind).every(f => this.sab!.fixed.has(f.id))) { this.sab = null; this.sabReadyAt = Date.now() + this.timings.sabCdMs; }
    this.sendSab();
    return null;
  }

  private sabTick() {
    const now = Date.now();
    if (this.sab?.endsAt && now >= this.sab.endsAt) {
      const k = this.sab.kind; this.sab = null;
      this.endGame('rooster', k === 'reactor' ? 'win.sabReactor' : k === 'toxin' ? 'win.sabToxin' : this.playMap === 'mars' ? 'win.sabO2Mars' : this.playMap === 'cargo' ? 'win.sabO2Cargo' : 'win.sabO2');
      return;
    }
    let changed = false;
    for (const [r, until] of this.doors) if (now >= until) { this.doors.delete(r); changed = true; }
    if (changed) { this.rebuildDoors(); this.sendSab(); }
  }
  rebuildDoors() {
    this.doorBlocks = [...this.doors.keys()].flatMap(r => doorRects(this.pm, r));
    for (const st of this.pm.stalls ?? []) if (this.stalls.has(st.id)) this.doorBlocks.push(st.rect); // v0.0.7 (1) kapali WC kabini engeller
  }
  sendSab(only?: Player) {
    const now = Date.now();
    for (const o of only ? [only] : this.players.values()) o.send?.({
      t: 'sab', kind: this.sab?.kind ?? null, leftMs: this.sab?.endsAt ? Math.max(0, this.sab.endsAt - now) : 0,
      fixed: this.sab ? [...this.sab.fixed] : [], doors: [...this.doors.keys()], stalls: [...this.stalls],
      ...(this.modHooks && this.modHooks.extraSabotages().length ? { extra: this.modHooks.extraSabotages() } : {}),
      ...(o.role === 'rooster' ? { doorCdMs: Object.fromEntries([...this.doorCd].filter(([, t]) => t > now).map(([r, t]) => [r, t - now])), doorsInMs: Math.max(0, this.doorReadyAt - now) } : {}),
      readyInMs: o.role === 'rooster' ? Math.max(0, this.sabReadyAt - now, this.sab ? 1 : 0) : 0,
    });
  }

  killCdMs() { return (this.timings.killCdOverrideS ?? this.settings.killCooldown) * 1000; }
  /** v0.0.6 (3) Joker kill bekleme suresi = normal kill bekleme suresi x 3 */
  jokerCdMs() { return this.killCdMs() * 3; }
  /** v0.0.7 (2) Ninja Coklu kill beklemesi: kill beklemesinin 2 kati (yeni ayar yok; kill beklemesinden turetilir) */
  multiCdMs() { return this.killCdMs() * 2; }

  report(p: Player): Fail | null {
    if (isCopsMode(this.settings)) return fail(ERR.DENIED, 'Bu modda toplantı yok.');
    if (this.phase !== 'playing' || !p.alive || p.vent >= 0) return fail(ERR.DENIED, 'Şu an bildiremezsin.');
    const b = this.bodies.find(b => b.by === undefined && b.res === undefined && canReportBody(this.pm, p, b, REPORT_DIST)); // v0.0.8 (1) arastirilan ceset raporlanamaz
    if (!b) return fail(ERR.DENIED, 'Yakında ceset yok.');
    return this.reportBody(p, b);
  }
  reportBody(p: Player, b: Room['bodies'][number]): Fail | null {
    this.startMeeting(p, b.id);
    if (b.faker !== undefined) { // Faker'in sahte cesedi: raporlayan sonraki tur %15 yavas
      p.slowRound = true; const f = this.players.get(b.faker); if (f) { f.count++; this.sendMe(f); }
      this.sendMe(p); this.checkWin();
    }
    return null;
  }

  emergency(p: Player): Fail | null {
    if (isCopsMode(this.settings)) return fail(ERR.DENIED, 'Bu modda toplantı yok.');
    if (this.phase !== 'playing' || !p.alive || p.vent >= 0) return fail(ERR.DENIED, 'Şu an çağıramazsın.');
    if (dist(p, this.emergencyPt()) > EMERGENCY_DIST) return fail(ERR.DENIED, 'Acil durum düğmesine çok uzaksın.');
    if (this.sab) return fail(ERR.DENIED, 'Sabotaj sürerken acil toplantı çağrılamaz.');
    if (p.emergencyUsed >= this.settings.emergencyMeetings) return fail(ERR.DENIED, 'Acil toplantı hakkın bitti.');
    if (Date.now() < this.lastMeetingEnd + this.settings.emergencyCooldown * 1000) return fail(ERR.DENIED, 'Acil toplantı henüz hazır değil.');
    p.emergencyUsed++;
    this.startMeeting(p, -1);
    return null;
  }

  startMeeting(caller: Player, body: number, notice?: MeetingState['notice']) {
    for (const h of ROLE_HOOKS.values()) h.onMeeting?.(this);
    for (const p of this.players.values()) { p.publicDead = !p.alive; p.inputs = []; p.taskStarted.clear(); if (p.vent >= 0) p.vent = -1; p.invisUntil = 0; p.carry = -1; p.slowRound = false; p.blindUntil = 0; p.slowUntil = 0; p.freezeUntil = 0; p.deafUntil = 0; p.hackUntil = 0; p.reverseUntil = 0; p.xrayUntil = 0; p.halfDeadUntil = 0; p.gammaUntil = 0; if (p.docOpenAt) { p.battery = this.batteryLeft(p); p.docOpenAt = 0; } }
    this.freezeHits.clear(); this.possess = null; this.reflectTo.clear();
    { const now = Date.now(); for (const z of this.poison.values()) if (z.left === undefined) z.left = Math.max(0, z.at - now); } // Timed Kill toplantida durur
    this.bombs.clear(); // rapor/toplanti bombalari siler
    this.camStopAll('meeting'); // v0.0.6 (3) toplanti kameralari kapatir
    this.roundResetV008();
    { const burning = [...this.fires.keys()]; this.fires.clear(); for (const id of burning) { const v = this.players.get(id); if (v) { v.send?.({ t: 'notice', key: 'notice.extinguished', p: {} }); this.sendMe(v); } } } // v0.0.6 (3) toplanti/rapor atesleri sondurur
    this.sick.clear(); // Symbiote hastaligi sifirlanir
    this.bodies = [];
    if (this.sab && sabCrit(this.pm, this.sab.kind)) this.sab = null;
    this.doors.clear(); this.stalls.clear(); this.doorBlocks = [];
    this.endTracks(); if (this.vtasks.size) { this.vtasks.clear(); this.broadcastVtasks(); } // v0.0.7 (1) toplanti takipleri / gorsel gorevleri bitirir
    this.sendSab();
    const disc = this.settings.discussionTime * 1000;
    // v0.0.4: once herkese ayni anda tam ekran 'DEAD BODY REPORTED' / 'EMERGENCY MEETING' (stage 'splash'), sonra tartisma/oylama
    const splash = this.timings.splashMs;
    this.meeting = { stage: splash > 0 ? 'splash' : disc > 0 ? 'discussion' : 'voting', endsAt: 0, caller: caller.id, body, votes: new Map(), notice };
    this.phase = 'meeting';
    this.broadcast({ t: 'phase', phase: 'meeting' });
    this.broadcastRoom();
    if (this.settings.taskBarUpdates === 1) this.sendTaskbar(true);
    const afterSplash = () => { if (!this.meeting) return; if (disc > 0) { this.meeting.stage = 'discussion'; this.stage(disc, () => this.beginVoting()); } else this.beginVoting(); };
    if (splash > 0) this.stage(splash, afterSplash); else afterSplash();
  }

  private stage(ms: number, fn: () => void) {
    if (this.stageTimer) { clearTimeout(this.stageTimer); this.timers.delete(this.stageTimer); }
    this.meeting!.endsAt = ms > 0 ? Date.now() + ms : 0;
    this.stageTimer = ms > 0 ? this.later(fn, ms) : null;
    this.broadcastMeeting();
  }

  skipMeeting() {
    if (!this.meeting || this.phase !== 'meeting') return;
    if (this.stageTimer) { clearTimeout(this.stageTimer); this.timers.delete(this.stageTimer); this.stageTimer = null; }
    this.eject(-1, false);
  }

  private beginVoting() {
    if (!this.meeting) return;
    this.meeting.stage = 'voting';
    const v = this.settings.votingTime * 1000;
    this.stage(v, () => this.endVoting()); // 0 = sinirsiz: herkes oy verince biter
  }

  vote(p: Player, target: unknown): Fail | null {
    const m = this.meeting;
    if (!m || m.stage !== 'voting' || !p.alive) return fail(ERR.DENIED, 'Şu an oy veremezsin.');
    if (m.votes.has(p.id)) return fail(ERR.DENIED, 'Zaten oy verdin.');
    if (target !== -1) {
      const t = typeof target === 'number' ? this.players.get(target) : undefined;
      if (!t || !t.alive) return fail(ERR.DENIED, 'Geçersiz oy.');
    }
    m.votes.set(p.id, target as number);
    this.broadcastMeeting();
    this.checkAllVoted();
    return null;
  }

  private checkAllVoted() {
    const m = this.meeting;
    if (!m || m.stage !== 'voting') return;
    for (const p of this.players.values()) if (p.alive && !p.npc && !m.votes.has(p.id)) return;
    this.endVoting();
  }

  private endVoting() {
    const m = this.meeting;
    if (!m || m.stage !== 'voting') return;
    this.applyReflect(m.votes);
    const r = tallyVotes(m.votes, this.voteWeights()); let ejected = r.ejected;
    const anon = this.settings.anonymousVotes;
    m.tally = r.tally.map(t => ({ target: t.target, count: t.voters.length, voters: anon ? [] : t.voters }));
    const jp = this.players.get(ejected);
    if (jp && jp.kind === 'judge') { ejected = -1; m.notice = { key: 'notice.judgeImmune', p: { name: jp.name } }; } // v0.0.6 (3) Judge oylamayla ASLA atilamaz
    m.stage = 'results';
    this.stage(this.timings.voteResultMs, () => this.eject(ejected, r.tie));
  }

  private eject(id: number, tie: boolean) {
    const p = this.players.get(id);
    const msg: ServerMsg = { t: 'eject', id: p ? id : -1, tie, name: p?.name, color: p?.color };
    if (p) { const survived = ROLE_HOOKS.get(p.kind)?.onEject?.(this, p) ?? false; if (!survived) { p.alive = false; p.publicDead = true; this.armSoul(p, this.timings.ejectMs); } }
    if (this.settings.confirmEjects && p) {
      msg.wasImpostor = p.role === 'rooster';
      msg.remaining = [...this.players.values()].filter(o => o.alive && o.role === 'rooster').length;
    }
    this.meeting = null;
    this.phase = 'eject';
    this.broadcast({ t: 'phase', phase: 'eject' });
    this.broadcast(msg);
    this.broadcastRoom();
    this.later(() => {
      if (this.phase !== 'eject') return;
      if (this.checkWin()) return;
      const list = [...this.players.values()];
      const now = Date.now();
      list.forEach((o, i) => {
        const sp = spawnPoint(this.playMap, i, list.length);
        o.x = sp.x; o.y = sp.y; o.inputs = [];
        if (o.role === 'rooster') { o.killReadyAt = now + this.killCdMs(); o.multiReadyAt = now + this.multiCdMs(); }
        else if (o.kind === 'joker') o.killReadyAt = now + this.jokerCdMs();
        o.send?.({ t: 'tp', x: o.x, y: o.y });
      });
      this.lastMeetingEnd = now;
      for (const o of list) if (o.soulUntil) this.armSoul(o); // toplanti/atilma suresi Soul penceresinden dusmez
      for (const [id, z] of [...this.poison]) { if (!this.players.get(id)?.alive) this.poison.delete(id); else if (z.left !== undefined) { z.at = now + z.left; z.left = undefined; } } // Timed Kill kaldigi yerden
      this.setPhase('playing');
      for (const o of list) { o.muteUntil = 0; this.sendMe(o); }
      this.sendVoice(true);
    }, this.timings.ejectMs);
  }

  /** Kazanma kosullari. true = oyun bitti. */
  copsMode() { return isCopsMode(this.settings); }

  checkWin(): boolean {
    if (!this.inGame) return false;
    if (this.test && !this.testAutoWin) return false; // TEST lobisi: oyun kendiliginden bitmez (admin 'Otomatik bitis' acabilir)
    if (this.copsMode()) {
      const w = copsWinCheck([...this.players.values()].map(p => ({ kind: p.kind, jailed: p.jailed })), Math.max(0, this.copsEndsAt - Date.now()));
      if (!w) return false;
      this.endGame(w.winner, w.reason);
      return true;
    }
    const list = [...this.players.values()];
    // Civciv: kendi kosulunu ilk tamamlayan civciv tek basina kazanir (rol kancasi chickWin).
    for (const p of list) if (p.role === 'chick' && ROLE_HOOKS.get(p.kind)?.chickWin?.(this, p)) {
      const winners = p.kind === 'zaljubljen' ? list.filter(o => o.kind === 'zaljubljen' && o.alive).map(o => o.id) : [p.id];
      this.endGame('chick', 'win.chick', winners); return true;
    }
    const roosters = list.filter(p => p.alive && p.role === 'rooster').length;
    const chicks = list.filter(p => p.alive && p.role === 'chick').length;
    const others = list.filter(p => p.alive && p.role !== 'rooster').length; // tavuk + civciv
    const { done, total } = this.taskProgress();
    let w: 'hen' | 'rooster' | null = null, reason = '';
    // v0.0.9 (1): tavuklar ancak TUM horozlar VE TUM civcivler elenince kazanir (horozlar bitip civciv yasiyorsa oyun surer)
    if (roosters === 0 && chicks === 0 && !this.soulPending()) { w = 'hen'; reason = 'win.roostersOut'; }
    else if (roosters >= others && this.phase !== 'meeting') { w = 'rooster'; reason = 'win.parity'; }
    else if (total > 0 && done >= total) { w = 'hen'; reason = 'win.tasks'; }
    if (!w) return false;
    // Chronos: oyun biterken hayattaysa ve en az 5 Rewind yaptiysa notr galibiyet takim galibiyetinin yerine gecer.
    const chronos = list.find(p => p.kind === 'chronos' && p.alive && p.count >= CHRONOS_GOAL);
    if (chronos) { this.endGame('chick', 'win.chick', [chronos.id]); return true; }
    this.endGame(w, reason);
    return true;
  }

  /** reason = dil dosyasi anahtari (win.*). winners: kazanan oyuncular (civcivde tek kisi). */
  endGame(winner: 'hen' | 'rooster' | 'chick', reason: string, winners?: number[]) {
    this.camStopAll('end'); this.poison.clear(); this.matches.clear(); this.fires.clear();
    this.sab = null; this.doors.clear(); this.doorBlocks = []; this.resetV007();
    this.clearTimers();
    this.meeting = null; this.winner = winner;
    this.phase = 'ended';
    const impostors = [...this.players.values()].filter(p => this.copsMode() ? p.kind === 'hirsiz' : p.role === 'rooster').map(p => p.id);
    this.broadcast({ t: 'phase', phase: 'ended' });
    const ws = winners ?? [...this.players.values()].filter(p => p.role === winner).map(p => p.id);
    const fx = { ...this.timings.endFx };
    const paid = new Set<string>(); // v0.0.5 (N2): bir hesap bir macta yalnizca bir kez odul alir
    for (const p of this.players.values()) {
      const once = !p.acct || !paid.has(p.acct.email); if (p.acct) paid.add(p.acct.email);
      const canReward = this.rewardFor ? this.rewardFor(p) : true;
      const eligible = once && p.connected && canReward;
      const noReason = eligible || this.training ? undefined : !p.connected ? 'disconnected' as const : (this.rewardReason ? this.rewardReason(p) ?? undefined : (!p.acct ? 'guest' as const : undefined));
      const reward = matchReward({ won: ws.includes(p.id), tasksDone: p.tasks.filter(t => t.done).length, training: this.training, connected: eligible, reason: noReason });
      if (reward.total > 0) this.onReward?.(p, reward);
      p.send?.({ t: 'end', winner, reason, impostors, winners: ws, fx, reward });
    }
    this.broadcastRoom();
    this.later(() => { if (this.phase === 'ended') this.backToLobby(); }, this.timings.endMs + fx.holdMs + fx.fadeMs + fx.inMs);
  }

  chat(p: Player, raw: unknown): Fail | null {
    if (typeof raw !== 'string') return fail(ERR.BAD_MSG, 'Geçersiz mesaj.');
    const mute = this.moderation?.findMute({ email: p.acct?.email, ip: p.ip, name: p.name });
    if (mute) return fail(ERR.DENIED, mute.until === null ? 'Sohbet yasağın kalıcı.' : `Sohbet yasağın sürüyor (${formatRemain(mute.until, Date.now(), this.lang === 'en' ? 'en' : 'tr')}).`);
    const text = raw.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, CHAT_MAX);
    if (!text) return null;
    if (!p.chatBucket.take()) return fail(ERR.RATE, 'Çok hızlı yazıyorsun.');
    const lobby = this.phase === 'lobby' || this.phase === 'countdown' || this.phase === 'ended' || this.copsMode();
    if (!lobby && p.alive && this.phase !== 'meeting') return fail(ERR.DENIED, 'Sohbet sadece toplantıda.');
    if ((p.muteUntil ?? 0) > Date.now()) return fail(ERR.DENIED, 'Susturuldun.');
    const dead = !lobby && !p.alive;
    const msg: ServerMsg = { t: 'chat', from: p.id, text, dead };
    for (const o of this.players.values()) if (!dead || !o.alive) o.send?.(msg); // hayalet mesajini sadece hayaletler gorur
    return null;
  }

  taskStart(p: Player, id: unknown): Fail | null {
    if (this.copsMode()) return fail(ERR.DENIED, 'Bu modda görev yok.');
    if (p.role === 'chick') return fail(ERR.DENIED, 'Civcivler görev yapamaz.'); // v0.0.9 (1)
    const t = this.ownTask(p, id);
    if (!t) return fail(ERR.DENIED, 'Görev bulunamadı.');
    const st = stationById(t.id)!;
    const pts = taskPoints(st, t.step ?? 0);
    if (!pts.some(q => dist(p, q) <= USE_DIST)) return fail(ERR.DENIED, 'Göreve çok uzaksın.');
    if (!pts.some(q => canUseStation(this.pm, p, q, p.alive))) return fail(ERR.DENIED, 'Duvarın arkasından görev yapılamaz.');
    p.taskStarted.set(t.id, Date.now());
    // v0.0.7 (1) gorsel gorev (Mars): canli tavuk/civciv baslatinca istasyon 'active' sprite'ina gecer (horoz sahte gorevi gostermez)
    if (st.visual && this.settings.visualTasks && p.alive && p.role !== 'rooster') { this.vtasks.set(st.id, Date.now() + taskGame(st, t.step ?? 0).minMs * this.timings.taskMinScale + 4000); this.broadcastVtasks(); }
    return null;
  }

  taskDone(p: Player, id: unknown, answer?: unknown): Fail | null {
    if (p.role === 'chick') return fail(ERR.DENIED, 'Civcivler görev yapamaz.'); // v0.0.9 (1)
    const t = this.ownTask(p, id);
    if (!t) return fail(ERR.DENIED, 'Görev bulunamadı.');
    const st = stationById(t.id)!;
    const started = p.taskStarted.get(t.id), g = taskGame(st, t.step ?? 0);
    if (started === undefined || Date.now() - started < g.minMs * this.timings.taskMinScale || !taskPoints(st, t.step ?? 0).some(q => canUseStation(this.pm, p, q, p.alive)))
      return fail(ERR.DENIED, 'Görev geçersiz.');
    if (p.role === 'rooster') return fail(ERR.DENIED, 'Sahte görev.');
    const def = taskDef(g.game);
    if (def && !def.check(answer)) return fail(ERR.DENIED, 'Görev çözümü geçersiz.'); // sunucu yetkili dogrulama
    p.taskStarted.delete(t.id);
    if (this.vtasks.delete(st.id)) this.broadcastVtasks();
    if (st.steps && (t.step ?? 0) < st.steps.length - 1) { t.step = (t.step ?? 0) + 1; this.sendMe(p); return null; } // v0.0.7 (1) cok adimli: sonraki adim (indir -> yukle)
    t.done = true;
    if (p.kind === 'doctor') { p.battery = this.batteryLeft(p) + roleOpt(this.settings, 'doctor', 'battery') * 250; if (p.docOpenAt) p.docOpenAt = Date.now(); this.sendMe(p); } // her gorev baslangicin %25'i
    this.sendMe(p);
    this.sendTaskbar(false);
    this.checkWin();
    return null;
  }
  private ownTask(p: Player, id: unknown) {
    if (this.phase !== 'playing' || typeof id !== 'string') return undefined;
    return p.tasks.find(t => t.id === id && !t.done);
  }
  taskProgress() {
    let done = 0, total = 0;
    for (const p of this.players.values()) if (p.role === 'hen') for (const t of p.tasks) { total++; if (t.done) done++; }
    return { done, total };
  }
  private sendTaskbar(force: boolean) {
    const u = this.settings.taskBarUpdates;
    if (u === 2 || (u === 1 && !force)) return;
    const { done, total } = this.taskProgress();
    this.broadcast({ t: 'taskbar', pct: total ? done / total : 0 });
  }

  vent(p: Player, action: unknown, to: unknown): Fail | null {
    if (this.copsMode()) return fail(ERR.DENIED, 'Bu modda vent yok.');
    p = this.actorOf(p);
    const roleVent = p.role !== 'rooster' && !!roleDef(p.kind).vent;
    if (this.phase !== 'playing' || (p.role !== 'rooster' && !roleVent) || !p.alive) return fail(ERR.DENIED, 'Vent kullanamazsın.');
    if (action === 'enter') {
      if (p.vent >= 0) return null;
      if (roleVent && Date.now() < p.ventReadyAt) return fail(ERR.DENIED, 'Vent bekleme süresi dolmadı.');
      p.ventAt = Date.now();
      const v = this.vents.find(v => dist(v, p) <= VENT_DIST);
      if (!v) return fail(ERR.DENIED, 'Yakında vent yok.');
      p.vent = v.id; p.x = v.x; p.y = v.y;
    } else if (action === 'exit') {
      if (p.vent < 0) return null;
      this.leaveVent(p); return null;
    } else if (action === 'move') {
      const V = this.vents, cur = V[p.vent];
      if (!cur || typeof to !== 'number' || !cur.links.includes(to) || !V[to]) return fail(ERR.DENIED, 'Bu vente gidilemez.');
      p.vent = to; p.x = V[to].x; p.y = V[to].y;
    } else return fail(ERR.BAD_MSG, 'Geçersiz.');
    p.inputs = [];
    p.send?.({ t: 'tp', x: p.x, y: p.y });
    this.sendMe(p);
    return null;
  }

  /** ventten cik (vent rolleri icin bekleme baslar); tp + me gonderir */
  leaveVent(p: Player) {
    p.vent = -1; p.inputs = [];
    for (const tr of this.tracks.values()) if (tr.target === p.id && p.kind !== 'ninja') { tr.mode = 'grey'; tr.lx = -1e9; } // v0.0.7 (1) Scout: vent/isinlanma cikisi gri iz
    if (p.role !== 'rooster' && roleDef(p.kind).vent) p.ventReadyAt = Date.now() + (p.kind === 'ventTech' ? roleOpt(this.settings, 'ventTech', 'ventCd') : 5) * 1000;
    p.send?.({ t: 'tp', x: p.x, y: p.y });
    this.sendMe(p);
  }
  /** kalan sabotaji tamamen onar (Saboteador) */
  fixAllSab() {
    if (!this.sab) return false;
    this.sab = null; this.sabReadyAt = Date.now() + this.timings.sabCdMs; 
    this.sendSab();
    return true;
  }
  // ---------- v0.0.7 (1) 4. Buyuk Guncelleme ----------
  resetV007() { this.resetV008(); this.doorCd.clear(); this.stalls.clear(); this.assassinT.clear(); this.tracks.clear(); this.photos.clear(); this.vtasks.clear(); }
  /** acil durum dugmesi: Ciftlik masasi, Mars'ta Yasam Ussu dugmesi (obstacles[0]) */
  emergencyPt() { return this.playMap === 'skeld' ? CAF_TABLE : this.pm.obstacles[0]; }
  /** Captain: oyu 2/3/4 oy sayilir (yasayan Captain'lar) */
  voteWeights() { const w = new Map<number, number>(); for (const p of this.players.values()) if (p.kind === 'captain' && p.alive) w.set(p.id, roleOpt(this.settings, 'captain', 'votes')); return w; }
  /** Mars WC kabini: canli herkes 'Kullan' ile ac/kapa (sabotaj kapisi DEGIL, zamanlayici yok; kapaliyken gecilmez) */
  stall(p: Player, id: unknown): Fail | null {
    if (this.phase !== 'playing' || !p.alive || p.vent >= 0) return fail(ERR.DENIED, 'Şu an kullanamazsın.');
    const st = (this.pm.stalls ?? []).find(s => s.id === id);
    if (!st) return fail(ERR.BAD_MSG, 'Geçersiz kabin.');
    if (dist(p, st) > st.r) return fail(ERR.DENIED, 'Kabine çok uzaksın.');
    if (this.stalls.has(st.id)) this.stalls.delete(st.id);
    else { const b = st.rect; if (this.players.size && [...this.players.values()].some(o => o.alive && o.x >= b.x0 - 4 && o.x <= b.x1 + 4 && o.y >= b.y0 - 4 && o.y <= b.y1 + 4)) return fail(ERR.DENIED, 'Kapı aralığında biri var.'); this.stalls.add(st.id); }
    this.rebuildDoors(); this.sendSab();
    return null;
  }
  /** Assassin'e rastgele yeni hedef: yasayan, bagli, Assassin olmayan (horoz da olabilir) */
  assignAssassinTarget(a: Player, notify = true) {
    const pool = [...this.players.values()].filter(o => o !== a && o.alive && o.connected !== false && o.kind !== 'assassin');
    const prev = this.assassinT.get(a.id);
    const pick = pool.length > 1 ? pool.filter(o => o.id !== prev) : pool;
    const t = pick.length ? pick[Math.floor(this.rng() * pick.length)] : undefined;
    this.assassinT.set(a.id, t ? t.id : -1);
    if (notify) { this.sendMe(a); if (t) a.send?.({ t: 'notice', key: 'notice.assassinTarget', p: { name: t.name } }); }
  }
  /** Photographer 'Take Photo': istemcinin kucuk JPEG/WebP kanvas goruntusu (data URL) sunucuda saklanir */
  photo(p: Player, data: unknown): Fail | null {
    if (this.phase !== 'playing' || p.kind !== 'photographer' || !p.alive || p.vent >= 0) return fail(ERR.DENIED, 'Şu an fotoğraf çekemezsin.');
    if (this.sab?.kind === 'comms') return fail(ERR.DENIED, 'İletişim sabotajı sürerken yetenek kullanılamaz.');
    if (typeof data !== 'string' || data.length > PHOTO_MAX_CHARS || !PHOTO_RE.test(data)) return fail(ERR.BAD_MSG, 'Geçersiz fotoğraf.');
    const list = this.photos.get(p.id) ?? [];
    if (list.length >= roleOpt(this.settings, 'photographer', 'quota')) return fail(ERR.DENIED, 'Fotoğraf hakkın bitti.');
    const now = Date.now(); if (now - (p.photoAt ?? 0) < PHOTO_GAP_MS) return fail(ERR.RATE, 'Çok hızlı.');
    p.photoAt = now; list.push({ data, shared: false }); this.photos.set(p.id, list);
    p.send?.({ t: 'notice', key: 'notice.photoTaken', p: { n: String(list.length) } });
    this.sendMe(p);
    return null;
  }
  /** toplantida fotografi sohbete paylas (her fotograf bir kez); olu Photographer da paylasabilir (hayalet sohbetine degil, herkese) */
  photoShare(p: Player, idx: unknown): Fail | null {
    if (this.phase !== 'meeting' || p.kind !== 'photographer' || !p.alive) return fail(ERR.DENIED, 'Fotoğraf sadece toplantıda paylaşılır.');
    const f = typeof idx === 'number' ? this.photos.get(p.id)?.[idx] : undefined;
    if (!f) return fail(ERR.BAD_MSG, 'Geçersiz fotoğraf.');
    if (f.shared) return fail(ERR.DENIED, 'Bu fotoğraf zaten paylaşıldı.');
    f.shared = true;
    this.broadcast({ t: 'chatPhoto', from: p.id, data: f.data });
    this.sendMe(p);
    return null;
  }
  /** Scout: takip baslat (hook'tan) */
  startTrack(scout: Player, t: Player) {
    const now = Date.now(), dur = roleOpt(this.settings, 'scout', 'dur') * 1000;
    this.tracks.set(scout.id, { target: t.id, until: now + dur, mode: 'black', lx: t.x, ly: t.y });
    scout.abilityReadyAt = now + dur + roleOpt(this.settings, 'scout', 'cd') * 1000; // bekleme takip bitince baslar
    scout.send?.({ t: 'prints', pts: [[Math.round(t.x), Math.round(t.y), 0]] });
    this.sendMe(scout);
  }
  private endTracks() { for (const id of [...this.tracks.keys()]) { this.tracks.delete(id); const s = this.players.get(id); if (s) this.sendMe(s); } }
  /** takip edilen oldurdu -> kirmizi iz (Ninja her zaman siyah) */
  private trackKill(victim: Player, by: number, cause: string) {
    if (cause === 'misfire' || by === victim.id) return;
    const k = this.players.get(by);
    for (const tr of this.tracks.values()) if (tr.target === by && k && k.kind !== 'ninja') tr.mode = 'red';
  }
  private broadcastVtasks() { this.broadcast({ t: 'vtask', on: [...this.vtasks.keys()] }); }
  /** her adim: takip izleri, takip bitisi, Assassin hedef gecerliligi, gorsel gorev zaman asimi */
  private tickV007() {
    const now = Date.now();
    for (const [sid, tr] of [...this.tracks]) {
      const s = this.players.get(sid), t = this.players.get(tr.target);
      if (!s || now >= tr.until || !t || !t.alive) { this.tracks.delete(sid); if (s) this.sendMe(s); continue; }
      if (t.vent >= 0) continue;
      if (Math.hypot(t.x - tr.lx, t.y - tr.ly) >= PRINT_STEP) {
        const a = Math.atan2(t.y - tr.ly, t.x - tr.lx); tr.lx = t.x; tr.ly = t.y;
        s.send?.({ t: 'prints', pts: [[Math.round(t.x), Math.round(t.y), Math.round(a * 100) / 100]], mode: t.kind === 'ninja' ? 'black' : tr.mode });
      }
    }
    for (const a of this.players.values()) if (a.kind === 'assassin' && a.alive) {
      const t = this.players.get(this.assassinT.get(a.id) ?? -1);
      if ((!t || !t.alive || !t.connected) && this.assassinT.get(a.id) !== -1) this.assignAssassinTarget(a);
    }
    let vch = false; for (const [id, until] of [...this.vtasks]) if (now >= until) { this.vtasks.delete(id); vch = true; }
    if (vch) this.broadcastVtasks();
  }

  // ---------- v0.0.8 (1) son 4 rol: Security Guard, Sherlock Holmes, Chameleon, Custodian ----------
  resetV008() {
    this.guardCams.clear(); this.guardViewers.clear(); this.research.clear(); this.disguise.clear(); this.trails.clear();
    this.ventList = null; this.ventsMade = 0;
  }
  /** toplanti: kiliklar biter, arastirmalar biter (cesetler zaten temizlenir), Guard paneli kapanir. Kameralar kalir. */
  private roundResetV008() {
    for (const id of [...this.disguise.keys()]) { this.disguise.delete(id); const p = this.players.get(id); if (p) this.sendMe(p); }
    for (const id of [...this.research.keys()]) { this.research.delete(id); const p = this.players.get(id); if (p) this.sendMe(p); }
    for (const id of [...this.guardViewers]) this.guardStop(id, 'meeting');
    this.trails.clear();
  }
  /** Chameleon kiligi: kendisi ve horozlar (ve hayaletler) gercek id + lk alir; canli tavuk/civcive gercek id YERINE takma id gider. */
  look<T extends { id: number }>(o: Player, viewer: Player, s: T): T & { lk?: number } {
    const d = this.disguise.get(o.id); if (!d) return s;
    if (o === viewer || viewer.role === 'rooster' || !viewer.alive || this.phase !== 'playing') return { ...s, lk: d.as };
    return { ...s, id: d.alias, lk: d.as };
  }
  /** istemciden gelen hedef id: takma id ise gercek Chameleon id'sine cevrilir */
  resolveId(id: unknown): unknown {
    if (typeof id !== 'number' || id < DISGUISE_ALIAS_BASE) return id;
    for (const [pid, d] of this.disguise) if (d.alias === id) return pid;
    return -1;
  }
  disguiseAs(p: Player, t: Player) {
    const now = Date.now(), dur = roleOpt(this.settings, 'chameleon', 'dur') * 1000, cd = roleOpt(this.settings, 'chameleon', 'cd') * 1000;
    const as = this.disguise.get(t.id)?.as ?? t.id; // kilikli birini kopyalarsa digerlerinin gordugu gorunum
    let alias = 0; do alias = DISGUISE_ALIAS_BASE + 1 + Math.floor(this.rand() * 1e8); while ([...this.disguise.values()].some(d => d.alias === alias));
    this.disguise.set(p.id, { as, until: dur ? now + dur : 0, alias });
    p.abilityReadyAt = now + dur + cd; // sinirli kilikta bekleme kilik bitince baslar; sinirsizda bekleme dolunca yeni hedefe gecebilir
    this.sendMe(p);
  }
  /** v0.0.9 (2) Chameleon erken eski haline donus: kiligi kapatir ve bekleme suresini simdi baslatir. */
  revertDisguise(p: Player): Fail | null {
    if (!this.disguise.delete(p.id)) return fail(ERR.DENIED, 'Şu an kılıkta değilsin.');
    const cd = roleOpt(this.settings, 'chameleon', 'cd') * 1000;
    p.abilityReadyAt = Date.now() + cd;
    this.sendMe(p);
    return null;
  }
  // ---- Security Guard ----
  guardPlace(p: Player): Fail | null {
    const map = MAPS[this.map];
    if (!walkable(map, p.x, p.y)) return fail(ERR.DENIED, 'Duvarın içine kamera konamaz.');
    const list = this.guardCams.get(p.id) ?? [], max = roleOpt(this.settings, 'securityGuard', 'max');
    list.push({ id: 'g' + (++this.camSeq), x: Math.round(p.x), y: Math.round(p.y) });
    while (list.length > max) list.shift(); // limit asildi: en eski kamera silinir
    this.guardCams.set(p.id, list);
    p.abilityReadyAt = Date.now() + GUARD_PLACE_CD_MS;
    p.send?.({ t: 'notice', key: 'notice.camPlaced', p: { n: String(list.length), max: String(max) } });
    this.sendMe(p);
    if (this.guardViewers.has(p.id)) this.sendGuardFeed(p);
    return null;
  }
  guardView(p: Player, on: boolean): Fail | null {
    if (!on) { this.guardStop(p.id); return null; }
    if (!(this.guardCams.get(p.id)?.length)) return fail(ERR.DENIED, 'Henüz kamera koymadın.');
    this.camStop(p.id);
    this.guardViewers.add(p.id); this.sendGuardFeed(p); this.sendMe(p);
    return null;
  }
  guardStop(id: number, why?: string) {
    if (!this.guardViewers.delete(id)) return;
    const p = this.players.get(id); p?.send?.({ t: 'camview', on: false, guard: true, ...(why ? { why } : {}) }); if (p) this.sendMe(p);
  }
  private sendGuardFeed(p: Player) { p.send?.({ t: 'camview', on: true, guard: true, feeds: this.feedsFor(p, (this.guardCams.get(p.id) ?? []).map(c => ({ ...c, r: GUARD_CAM_R }))) }); }
  // ---- Sherlock Holmes ----
  startResearch(p: Player): Fail | null {
    if (this.research.has(p.id)) return fail(ERR.DENIED, 'Zaten araştırıyorsun.');
    const b = this.bodies.find(b => b.by === undefined && b.res === undefined && canReportBody(this.pm, p, b, REPORT_DIST));
    if (!b) return fail(ERR.DENIED, 'Yakında ceset yok.');
    if (b.faker !== undefined) return this.reportBody(p, b); // Faker'in sahte cesedi: katil yok, normal rapor
    const now = Date.now(), k = this.players.get(b.killer ?? -1);
    b.res = p.id;
    const r = { body: b.id, killer: k ? k.id : -1, until: now + roleOpt(this.settings, 'sherlock', 'dur') * 1000, lx: b.x, ly: b.y, found: false, bx: b.x, by: b.y, left: false };
    if (k) { // o cinayetten bu yana katilin izleri (gecmis) + canli izler (tickV008)
      const past = (this.trails.get(k.id) ?? []).filter(q => q.at >= (b.at ?? 0));
      const pts: [number, number, number][] = [[Math.round(b.x), Math.round(b.y), 0], ...past.map(q => [Math.round(q.x), Math.round(q.y), q.a] as [number, number, number])];
      p.send?.({ t: 'prints', pts, mode: 'red' });
      const last = past.at(-1); if (last) { r.lx = last.x; r.ly = last.y; }
    }
    this.research.set(p.id, r);
    this.sendMe(p);
    return null;
  }
  /** Sherlock olurse arastirma biter ve ceset yeniden raporlanabilir */
  cancelResearch(sherlockId: number) {
    const r = this.research.get(sherlockId); if (!r) return;
    this.research.delete(sherlockId);
    for (const b of this.bodies) if (b.res === sherlockId) b.res = undefined;
  }
  private recordTrails() {
    const now = Date.now();
    for (const p of this.players.values()) {
      if (!p.alive || p.vent >= 0) continue;
      let a = this.trails.get(p.id); if (!a) { a = []; this.trails.set(p.id, a); }
      const l = a.at(-1);
      if (!l || Math.hypot(p.x - l.x, p.y - l.y) >= PRINT_STEP) a.push({ x: p.x, y: p.y, a: l ? Math.round(Math.atan2(p.y - l.y, p.x - l.x) * 100) / 100 : 0, at: now });
      while (a.length && (a.length > 400 || now - a[0].at > TRAIL_KEEP_MS)) a.shift();
    }
  }
  private tickV008() {
    const now = Date.now();
    for (const [id, d] of [...this.disguise]) if (d.until && now >= d.until) { this.disguise.delete(id); const p = this.players.get(id); if (p) this.sendMe(p); }
    for (const [sid, r] of [...this.research]) {
      const s = this.players.get(sid);
      if (!s || !s.alive) { this.cancelResearch(sid); continue; }
      if (now >= r.until) { // sure bitti: ceset Sherlock adina otomatik raporlanir
        this.research.delete(sid);
        const b = this.bodies.find(b => b.id === r.body); if (b) b.res = undefined;
        this.startMeeting(s, r.body);
        return;
      }
      const k = this.players.get(r.killer);
      if (r.found || !k || !k.alive || k.vent >= 0) continue;
      if (Math.hypot(k.x - r.lx, k.y - r.ly) >= PRINT_STEP) {
        const a = Math.atan2(k.y - r.ly, k.x - r.lx); r.lx = k.x; r.ly = k.y;
        s.send?.({ t: 'prints', pts: [[Math.round(k.x), Math.round(k.y), Math.round(a * 100) / 100]], mode: 'red' });
      }
      // v0.0.9 (1): katil oldururken kurbanin ustune isinlanir; Sherlock cesedin yaninda Research'e basinca katil hala
      // yakinda olabilir ve kimlik HEMEN gorunuyordu. Kimlik ancak Sherlock izleri takip edip cesetten uzaklastiktan
      // (en az kill menzili + 100 px) sonra, aktif arastirmada katile kill menzili kadar yaklasinca aciklanir.
      const kd = KILL_DIST[this.settings.killDistance];
      if (!r.left && Math.hypot(s.x - r.bx, s.y - r.by) > kd + 100) r.left = true;
      if (r.left && dist(s, k) <= kd) { // katile yetisti: kimligi yalniz Sherlock'a
        r.found = true;
        s.send?.({ t: 'notice', key: 'notice.sherlockFound', p: { name: k.name } });
      }
    }
  }
  // ---- Custodian ----
  addVent(p: Player): Fail | null {
    if (this.ventsMade >= CUSTODIAN_MAX_VENTS) return fail(ERR.DENIED, 'Vent hakkı bitti.');
    const map = MAPS[this.map];
    if (!walkable(map, p.x, p.y) || this.doorBlocks.some(r => p.x >= r.x0 - 40 && p.x <= r.x1 + 40 && p.y >= r.y0 - 40 && p.y <= r.y1 + 40)) return fail(ERR.DENIED, 'Buraya vent açılamaz.');
    const base = this.vents;
    if (base.some(v => dist(v, p) < CUSTODIAN_MIN_GAP)) return fail(ERR.DENIED, 'Çok yakında zaten vent var.');
    const list = this.ventList ?? base.map(v => ({ ...v, links: [...v.links] }));
    const id = list.length, near = list.slice().sort((a, b) => dist(a, p) - dist(b, p))[0];
    const v: Vent = { id, x: Math.round(p.x), y: Math.round(p.y), links: near ? [near.id] : [], room: roomAt(map, p.x, p.y)?.name ?? '' };
    if (near) near.links.push(id);
    list.push(v); this.ventList = list; this.ventsMade++;
    p.abilityReadyAt = Date.now() + roleOpt(this.settings, 'custodian', 'cd') * 1000;
    this.broadcast({ t: 'vents', list });
    for (const o of this.players.values()) if (o.kind === 'custodian') this.sendMe(o);
    p.send?.({ t: 'notice', key: 'notice.ventMade', p: {} });
    return null;
  }
  roleMsgTo(p: Player) { p.send?.(this.roleMsg(p)); }
  batteryLeft(p: Player) { return Math.max(0, p.battery - (p.docOpenAt ? Date.now() - p.docOpenAt : 0)); }
  slowed(p: Player) { return p.slowRound || p.slowUntil > Date.now(); }
  /** hiz carpani: aktif yavaslik (Psychopath %15 / Witch %15-25) veya Faker raporu (%15) */
  slowMul(p: Player) { return p.slowUntil > Date.now() ? 1 - (p.slowPct || 15) / 100 : p.slowRound ? SLOW_MUL : 1; }

  input(p: Player, seq: unknown, mx: unknown, my: unknown): boolean {
    if (typeof seq !== 'number' || !Number.isInteger(seq) || seq > p.ack + 1e6) return false;
    if (seq <= p.ack) return true;
    if (typeof mx !== 'number' || typeof my !== 'number' || !Number.isFinite(mx) || !Number.isFinite(my)) return false;
    if (!p.inputBucket.take()) return true;
    if (this.possess && this.possess.target === p.id && this.possess.until > Date.now()) { p.ack = seq; return true; }
    const host = this.possess && this.possess.by === p.id && this.possess.until > Date.now() ? this.players.get(this.possess.target) : undefined;
    const who = host?.alive ? host : p;
    if (who.inputs.length >= 30) who.inputs.shift();
    who.inputs.push({ seq: who === p ? seq : who.ack + who.inputs.length + 1, mx, my });
    if (who !== p) p.ack = seq;
    return true;
  }

  /** Sabit adim: 30 Hz. */
  step(sendSnapshot: boolean) {
    if (this.phase === 'playing') {
      if (this.copsMode()) { if (this.checkWin()) return; }
      this.sabTick();
      this.tickV007(); if (this.phase !== 'playing') return;
      this.tickV008(); if (this.phase !== 'playing') return;
      for (const id of [...this.camViewers]) { const v = this.players.get(id); if (!v || v.vent >= 0 || this.sab?.kind === 'comms' || dist(v, camConsoleOf(this.pm)) > CAM_LEAVE_DIST) this.camStop(id, !v ? undefined : this.sab?.kind === 'comms' ? 'comms' : 'left'); }
      if (this.camViewers.size || this.camLit) this.syncCamLight(); // izlerken olen izleyici isigi sondurur
      // Engineer: ventte kalma suresi siniri
      const lim = roleOpt(this.settings, 'engineer', 'ventTime') * 1000;
      if (lim > 0) for (const p of this.players.values()) if (p.vent >= 0 && p.kind === 'engineer' && Date.now() - p.ventAt >= lim) this.leaveVent(p);
      for (const p of this.players.values()) if (p.docOpenAt) { if (!p.alive || this.batteryLeft(p) <= 0 || (this.sab?.kind === 'comms')) { p.battery = this.batteryLeft(p); p.docOpenAt = 0; this.sendMe(p); } else if (this.tick % 15 === 0) this.sendMe(p); }
      { const now = Date.now(); for (const p of this.players.values()) if (p.soulUntil && !p.soulUsed && now >= p.soulUntil) { p.soulUsed = true; p.soulUntil = 0; this.sendMe(p); this.checkWin(); } }
      { // v0.0.6 (2) Poisoner: Timed Kill olumleri ve Poison Kill cesetlerinin erimesi
        const now = Date.now();
        for (const [id, z] of [...this.poison]) if (z.left === undefined && now >= z.at) {
          this.poison.delete(id);
          const v = this.players.get(id), k = this.players.get(z.by);
          if (v?.alive && k && this.phase === 'playing') { this.tryKill(v, k, 'poison'); this.sendMe(k); }
          if (this.phase !== 'playing') return;
        }
        for (const [id, f] of [...this.fires]) if (now >= f.at) { // v0.0.6 (3) Arsonist: 7,5 sn icinde toplanti/rapor olmadi -> yanan olur
          this.fires.delete(id);
          const v = this.players.get(id), k = this.players.get(f.by);
          if (v?.alive && this.phase === 'playing') { if (k) this.tryKill(v, k, 'fire'); else this.killPlayer(v, 'fire', f.by); if (k) this.sendMe(k); }
          if (this.phase !== 'playing') return;
        }
        if (this.bodies.some(b => b.dissolveAt !== undefined && now >= b.dissolveAt)) this.bodies = this.bodies.filter(b => b.dissolveAt === undefined || now < b.dissolveAt);
      }
      for (const b of this.bodies) if (b.by !== undefined) { const c = this.players.get(b.by); if (c && c.alive) { b.x = c.x; b.y = c.y; } else { b.by = undefined; } }
    }
    this.tick++;
    const canMove = this.phase === 'lobby' || this.phase === 'countdown' || this.phase === 'playing';
    const map = MAPS[this.map];
    const base = BASE_SPEED * this.settings.playerSpeed * DT;
    for (const p of this.players.values()) {
      for (let n = 0; n < 3 && p.inputs.length; n++) {
        const inp = p.inputs.shift()!;
        if (inp.seq <= p.ack) continue;
        p.ack = inp.seq;
        if (!canMove || p.vent >= 0 || (this.phase === 'playing' && p.loaded !== this.playMap)) continue;
        if (this.possess && this.possess.target === p.id && this.possess.until > Date.now()) continue;
        if ((p.freezeUntil ?? 0) > Date.now() || (p.hackUntil ?? 0) > Date.now()) continue;
        let { mx, my } = inp;
        if ((p.reverseUntil ?? 0) > Date.now()) { mx = -mx; my = -my; }
        const len = Math.hypot(mx, my);
        if (len > 1) { mx /= len; my /= len; }
        const modSpeed = this.modHooks?.speedMulFor(p) ?? 1;
        const nowMv = Date.now();
        const phantomFast = p.kind === 'phantom' && p.invisUntil > nowMv ? PHANTOM_SPEED : 1;
        const speed = base * (this.phase === 'playing' ? (p.alive ? roleDef(p.kind).speed * (p.kind === 'ghost' && p.invisUntil > nowMv ? 2 : 1) * phantomFast * this.slowMul(p) : GHOST_SPEED_MUL) : 1) * modSpeed;
        if (len > 0) { const l2 = Math.hypot(mx, my); p.faceX = mx / l2; p.faceY = my / l2; } // v0.0.7 (2) Ninja atilma yonu
        const noclip = this.modHooks?.noclipFor(p) === true || (p.halfDeadUntil ?? 0) > nowMv;
        const r = p.alive && !noclip ? moveWithCollision(map, p.x, p.y, mx * speed, my * speed, this.phase === 'playing' ? this.doorBlocks : []) : moveGhost(p.x, p.y, mx * speed, my * speed);
        p.x = r.x; p.y = r.y;
        if (this.copsMode() && p.jailed) { const c = clampToPrisonInterior(p.x, p.y); p.x = c.x; p.y = c.y; }
      }
    }
    if (this.phase === 'playing') { this.recordTrails(); this.recordPosHist(); this.tickPossess(); this.tickV012(); }
    if (sendSnapshot && canMove) for (const p of this.players.values()) if (p.send) p.send(this.snapshotFor(p));
    if (sendSnapshot && this.guardViewers.size) for (const id of this.guardViewers) { const v = this.players.get(id); if (v) this.sendGuardFeed(v); }
    if (sendSnapshot && this.camViewers.size) for (const id of this.camViewers) { const v = this.players.get(id); if (v) this.sendCamFeed(v); }
    if (sendSnapshot) this.sendVoice();
  }

  // ---- v0.0.5 (4) sesli sohbet: dinleyici kumeleri + sinyal (bkz. voice.ts) ----
  get voiceOn() { return this.settings.voiceChat === true; }
  /** sunucunun gorus kurali (snapshotFor ile ayni): viewer o'yu goruyor mu */
  sees(viewer: Player, o: Player): boolean {
    if (!o.alive || o.vent >= 0) return false;
    if ((viewer.xrayUntil ?? 0) > Date.now()) return dist(o, viewer) <= this.visionR(viewer) * 1.4;
    return dist(o, viewer) <= this.visionR(viewer) && lineOfSight(MAPS[this.map], viewer, o, this.phase === 'playing' ? this.doorBlocks : []);
  }
  visionR(viewer: Player) { const boost = (viewer.visionUntil ?? 0) > Date.now() ? 1 + (viewer.visionPct ?? 0) / 100 : 1; const lights = this.sab?.kind === 'lights' || (this.modHooks?.extraSabotages().includes('lights') ?? false); return (this.modHooks?.visionMulFor(viewer) ?? 1) * boost * ((viewer.blindUntil > Date.now() ? BLIND_VISION : 1) * BASE_VISION * (viewer.role === 'rooster' ? this.settings.impostorVision : this.settings.crewVision * (lights ? LIGHTS_VISION : 1)) * 1.15 + 120); }
  private voiceRoom() { return { phase: this.phase, voiceOn: this.voiceOn, cops: this.copsMode(), players: [...this.players.values()].filter(p => !!p.send), sees: (a: any, b: any) => this.sees(a, b), now: Date.now() }; }
  audience(p: Player) { return audienceOf(this.voiceRoom(), p); }
  /** her istemciye yalniz KENDI dinleyici kumesi (degisince) */
  sendVoice(force = false) {
    const vr = this.voiceRoom();
    for (const p of this.players.values()) {
      if (!p.send) continue;
      const a = audienceOf(vr, p), peers = this.voiceOn && p.connected ? vr.players.filter(o => o.id !== p.id && o.connected).map(o => o.id) : [];
      const msg = { t: 'voice' as const, on: this.voiceOn, peers, open: a.open, team: a.team }, key = JSON.stringify(msg);
      if (force || key !== p.voiceKey) { p.voiceKey = key; p.send(msg); }
    }
  }
  /** WebRTC sinyali: yalniz izinli ciftler arasinda (takim hatti yalniz iki horoz) */
  rtc(p: Player, to: unknown, line: unknown, d: unknown): Fail | null {
    const now = Date.now(); if (now - p.rtcAt > 1000) { p.rtcAt = now; p.rtcN = 0; } if (++p.rtcN > 120) return null; // sel korumasi
    const q = typeof to === 'number' ? this.players.get(to) : undefined; const ln: Line | null = line === 'open' || line === 'team' ? line : null;
    const s = sanitizeSignal(d);
    if (!q || !ln || !s || !q.send || !canSignal(this.voiceRoom(), p, q, ln)) return { ok: false, code: ERR.DENIED, message: 'Ses bağlantısı izni yok.' };
    q.send({ t: 'rtc', from: p.id, line: ln, d: s });
    return null;
  }

  /** Sunucu tarafi gorunurluk: yasayanlar sadece gorus yaricapindaki yasayanlari ve cesetleri alir. */
  snapshotFor(viewer: Player): ServerMsg {
    const players: PlayerState[] = [];
    const ghostView = !viewer.alive || this.phase !== 'playing' || (this.modHooks?.seesAll(viewer) === true);
    const r = this.visionR(viewer);
    const fire = (o: Player, s: PlayerState): PlayerState => (o.alive && this.fires.has(o.id) ? { ...s, fire: 1 } : s); // v0.0.6 (3) yanan oyuncu herkese gorunur
    for (const o of this.players.values()) {
      const inv = o.invisUntil > Date.now();
      const hideAll = inv && o.alive && (o.kind === 'phantom' || (o.halfDeadUntil ?? 0) > Date.now());
      const fz = (o.freezeUntil ?? 0) > Date.now() ? { fz: 1 as const } : {};
      if (o === viewer) { players.push(this.look(o, viewer, fire(o, { id: o.id, x: o.x, y: o.y, ack: o.ack, ...(inv ? { inv: 1 as const } : {}), ...(o.jailed ? { j: 1 as const } : {}), ...fz }))); continue; }
      if (hideAll && viewer.alive && this.phase === 'playing') continue;
      if (inv && o.alive && viewer.alive && viewer.role !== 'rooster' && this.phase === 'playing') continue;
      if (ghostView) { players.push(o.alive ? this.look(o, viewer, fire(o, { id: o.id, x: o.x, y: o.y, ack: 0, ...(o.jailed ? { j: 1 as const } : {}), ...fz })) : { id: o.id, x: o.x, y: o.y, ack: 0, g: 1 }); continue; }
      const xray = (viewer.xrayUntil ?? 0) > Date.now();
      if (!o.alive || o.vent >= 0 || dist(o, viewer) > (xray ? r * 1.4 : r) || (!xray && !lineOfSight(MAPS[this.map], viewer, o, this.doorBlocks))) continue;
      players.push(this.look(o, viewer, fire(o, { id: o.id, x: o.x, y: o.y, ack: 0, ...(inv ? { inv: 1 as const } : {}), ...(o.jailed ? { j: 1 as const } : {}), ...fz })));
    }
    const now = Date.now();
    const strip = (b: Room['bodies'][number]) => (b.dissolveAt !== undefined ? { id: b.id, x: b.x, y: b.y, bone: b.bone, dis: Math.max(0, b.dissolveAt - now) } : { id: b.id, x: b.x, y: b.y, bone: b.bone });
    const bodies = (ghostView ? this.bodies : this.bodies.filter(b => (b.by === undefined || b.by === viewer.id) && dist(b, viewer) <= r && lineOfSight(MAPS[this.map], viewer, b, this.doorBlocks))).map(strip);
    return { t: 'snap', tick: this.tick, players, bodies };
  }

  meetingState(): MeetingState {
    const m = this.meeting!;
    return { stage: m.stage, leftMs: m.endsAt ? Math.max(0, m.endsAt - Date.now()) : 0, caller: m.caller, body: m.body, voted: [...m.votes.keys()], tally: m.tally, notice: m.notice };
  }
  private broadcastMeeting() { if (this.meeting) this.broadcast({ t: 'meeting', m: this.meetingState() }); }

  roomMsg(): ServerMsg {
    const players: PlayerInfo[] = [...this.players.values()].map(p => ({
      id: p.id, name: p.name, color: p.color, host: p.id === this.hostId, connected: p.connected, dead: p.publicDead, cos: p.cos, ...(p.level ? { lvl: p.level } : {}), ...(p.admin ? { admin: true } : {}), ...(p.npc ? { npc: true } : {}), ...(this.copsMode() && (p.kind === 'polis' || p.kind === 'hirsiz') ? { team: p.kind as 'polis' | 'hirsiz', jailed: !!p.jailed } : {}),
    }));
    const loaded = [...this.players.values()].filter(p => p.loaded === this.map).map(p => p.id);
    return { t: 'room', code: this.code, phase: this.phase, map: this.map, players, settings: this.settings, countdown: this.countdown, loaded, ...(this.test ? { test: true, autoWin: this.testAutoWin } : {}) };
  }

  broadcastRoom() { this.broadcast(this.roomMsg()); }
  broadcast(m: ServerMsg) { for (const p of this.players.values()) p.send?.(m); }

  later(fn: () => void, ms: number) {
    const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms);
    this.timers.add(t);
    return t;
  }
  private clearTimers() { for (const t of this.timers) clearTimeout(t); this.timers.clear(); this.loadTimer = null; this.stageTimer = null; }

  arrest(p: Player, targetId: unknown): Fail | null {
    if (!this.copsMode() || this.phase !== 'playing' || p.kind !== 'polis' || p.jailed) return fail(ERR.DENIED, 'Tutuklayamazsın.');
    if (Date.now() < p.killReadyAt) return fail(ERR.DENIED, 'Bekleme süresi dolmadı.');
    const t = typeof targetId === 'number' ? this.players.get(targetId) : undefined;
    if (!t || !canArrest({ id: p.id, kind: p.kind, jailed: p.jailed, x: p.x, y: p.y, alive: p.alive }, { id: t.id, kind: t.kind, jailed: t.jailed, x: t.x, y: t.y, alive: t.alive }, ARREST_DIST))
      return fail(ERR.DENIED, 'Yakında serbest hırsız yok.');
    t.jailed = true; t.x = PRISON_IN.x; t.y = PRISON_IN.y; t.inputs = [];
    t.send?.({ t: 'tp', x: t.x, y: t.y });
    p.killReadyAt = Date.now() + ARREST_CD_MS;
    this.sendMe(p); this.sendMe(t); this.broadcastRoom();
    this.broadcast({ t: 'notice', key: 'notice.arrested', p: { name: t.name } });
    this.checkWin();
    return null;
  }

  rescue(p: Player): Fail | null {
    if (!this.copsMode() || this.phase !== 'playing' || p.kind !== 'hirsiz' || p.jailed) return fail(ERR.DENIED, 'Kurtaramazsın.');
    if (Date.now() < p.killReadyAt) return fail(ERR.DENIED, 'Bekleme süresi dolmadı.');
    const jailed = [...this.players.values()].filter(o => o.kind === 'hirsiz' && o.jailed);
    if (!canRescue({ id: p.id, kind: p.kind, jailed: p.jailed, x: p.x, y: p.y, alive: p.alive }, jailed.length))
      return fail(ERR.DENIED, 'Hapishane parmaklıklarının hemen dışında dur.');
    for (const o of jailed) {
      o.jailed = false; o.x = PRISON_OUT.x; o.y = PRISON_OUT.y; o.inputs = [];
      o.send?.({ t: 'tp', x: o.x, y: o.y }); this.sendMe(o);
    }
    p.killReadyAt = Date.now() + RESCUE_CD_MS; this.sendMe(p); this.broadcastRoom();
    this.broadcast({ t: 'notice', key: 'notice.rescued', p: { n: String(jailed.length) } });
    return null;
  }

  kickPlayer(actor: Player, targetId: unknown, reason: unknown): Fail | null {
    if (actor.id !== this.hostId && !actor.admin) return fail(ERR.DENIED, 'Sadece oda sahibi veya admin atabilir.');
    const t = typeof targetId === 'number' ? this.players.get(targetId) : undefined;
    if (!t || t.id === actor.id) return fail(ERR.BAD_MSG, 'Geçersiz hedef.');
    const why = typeof reason === 'string' ? reason.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 120) : '';
    t.send?.({ t: 'error', code: 'kicked', message: why ? `Lobiden atıldın: ${why}` : 'Lobiden atıldın.' });
    this.removePlayer(t.id);
    return null;
  }

  async mutePlayer(actor: Player, targetId: unknown, duration: unknown, reason: unknown): Promise<Fail | null> {
    if (!actor.admin && actor.id !== this.hostId) return fail(ERR.DENIED, 'Sohbet yasağı için yetkin yok.');
    if (!this.moderation) return fail(ERR.DENIED, 'Moderasyon kapalı.');
    const t = typeof targetId === 'number' ? this.players.get(targetId) : undefined;
    if (!t) return fail(ERR.BAD_MSG, 'Geçersiz hedef.');
    const rec = await this.moderation.mute({ target: muteKey({ email: t.acct?.email, ip: t.ip, name: t.name }), duration, reason, by: actor.acct?.email ?? actor.name });
    if ('err' in rec) return fail(ERR.BAD_MSG, 'Geçersiz süre.');
    t.send?.({ t: 'notice', key: 'notice.muted', p: { left: rec.until === null ? '∞' : formatRemain(rec.until) } });
    return null;
  }

  async reportPlayer(actor: Player, targetId: unknown, cat: unknown, reason: unknown): Promise<Fail | null> {
    if (!this.moderation) return fail(ERR.DENIED, 'Moderasyon kapalı.');
    const t = typeof targetId === 'number' ? this.players.get(targetId) : undefined;
    if (!t || t.id === actor.id) return fail(ERR.BAD_MSG, 'Geçersiz hedef.');
    const rec = await this.moderation.report({ from: actor.acct?.email ?? actor.name, target: t.acct?.email ?? t.name, cat, reason, room: this.code });
    if ('err' in rec) return fail(ERR.BAD_MSG, 'Rapor geçersiz.');
    actor.send?.({ t: 'notice', key: 'notice.reported', p: { name: t.name } });
    return null;
  }

  /** v0.1.2 (1) Brainrotter: ele geciren hayalet, hedef bedeni kullanir. */
  actorOf(p: Player): Player {
    if (this.possess && this.possess.by === p.id && this.possess.until > Date.now()) {
      const t = this.players.get(this.possess.target);
      if (t?.alive) return t;
    }
    return p;
  }
  hackerProgress(p: Player) {
    const others = [...this.players.values()].filter(o => o.alive && o !== p);
    const set = this.hackHits.get(p.id);
    return { n: others.filter(o => set?.has(o.id)).length, goal: others.length };
  }
  pairLovers() {
    const lovers = [...this.players.values()].filter(p => p.kind === 'zaljubljen');
    if (lovers.length === 1) {
      const extra = [...this.players.values()].find(p => p.role === 'hen' && p.kind === 'hen')
        ?? [...this.players.values()].find(p => p.role !== 'rooster' && p.kind !== 'zaljubljen');
      if (extra) { extra.role = 'chick'; extra.kind = 'zaljubljen'; extra.tasks = []; }
    }
  }
  applyReflect(votes: Map<number, number>) {
    for (const [mid, dest] of this.reflectTo) {
      if (!this.players.get(mid)?.alive || !this.players.get(dest)?.alive) continue;
      for (const [voter, target] of [...votes]) if (target === mid) votes.set(voter, dest);
    }
  }
  recordPosHist() {
    const now = Date.now();
    for (const p of this.players.values()) {
      let a = this.posHist.get(p.id); if (!a) { a = []; this.posHist.set(p.id, a); }
      a.push({ t: now, x: p.x, y: p.y });
      while (a.length && now - a[0].t > POS_HIST_MS) a.shift();
    }
  }
  rewindAll() {
    const cut = Date.now() - REWIND_MS;
    for (const p of this.players.values()) {
      const a = this.posHist.get(p.id); if (!a?.length) continue;
      let hit = a[0];
      for (const s of a) { if (s.t <= cut) hit = s; else break; }
      p.x = hit.x; p.y = hit.y; p.inputs = [];
      p.send?.({ t: 'tp', x: p.x, y: p.y });
    }
    this.broadcast({ t: 'notice', key: 'notice.rewind', p: {} });
  }
  tickPossess() {
    if (this.possess && (this.possess.until <= Date.now() || !this.players.get(this.possess.target)?.alive)) {
      const t = this.players.get(this.possess.target), b = this.players.get(this.possess.by);
      this.possess = null;
      if (t) this.sendMe(t); if (b) this.sendMe(b);
    }
  }
  tickV012() {
    const now = Date.now();
    for (const p of this.players.values()) {
      let dirty = false;
      if (p.halfDeadUntil && now >= p.halfDeadUntil) { p.halfDeadUntil = 0; p.invisUntil = 0; dirty = true; }
      if (p.freezeUntil && now >= p.freezeUntil) { p.freezeUntil = 0; dirty = true; }
      if (p.hackUntil && now >= p.hackUntil) { p.hackUntil = 0; dirty = true; }
      if (p.reverseUntil && now >= p.reverseUntil) { p.reverseUntil = 0; dirty = true; }
      if (p.deafUntil && now >= p.deafUntil) { p.deafUntil = 0; if (p.muteUntil && p.muteUntil !== Number.POSITIVE_INFINITY && now >= p.muteUntil) p.muteUntil = 0; dirty = true; this.sendVoice(true); }
      if (p.xrayUntil && now >= p.xrayUntil) { p.xrayUntil = 0; dirty = true; }
      if (p.gammaUntil && now >= p.gammaUntil) { p.gammaUntil = 0; dirty = true; }
      if (dirty) this.sendMe(p);
    }
  }

  destroy() {
    this.modHooks?.onDestroy();
    this.clearTimers();
    for (const p of this.players.values()) if (p.graceTimer) clearTimeout(p.graceTimer);
    this.players.clear();
    this.onEmpty(this);
  }
}
export { STATIONS };
