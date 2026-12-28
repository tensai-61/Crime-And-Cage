// Ortak sabitler (istemci + sunucu ayni dosyayi kullanir).
import { ROLE_REGISTRY } from './roles/index.js';
/** 25 renk (brief). Ad dil dosyasinda: color.<id>. pattern: rainbow (sabit cizgiler), cow (inek deseni), chrome (ayna). */
export const COLORS = [
  { id: 'red', hex: '#d42020' }, { id: 'blue', hex: '#1f4fe0' }, { id: 'green', hex: '#1f9a3a' }, { id: 'pink', hex: '#f06bc4' },
  { id: 'purple', hex: '#7a3cc8' }, { id: 'black', hex: '#2b2f36' }, { id: 'white', hex: '#eef2f7' }, { id: 'navy', hex: '#1b2a6b' },
  { id: 'darkGray', hex: '#4a4f57' }, { id: 'gray', hex: '#8d939c' }, { id: 'dorteGreen', hex: '#3e7d5a' }, { id: 'coral', hex: '#ff7f66' },
  { id: 'brown', hex: '#7a4a22' }, { id: 'turquoise', hex: '#2ec4c4' }, { id: 'maroon', hex: '#7d1530' }, { id: 'pistachio', hex: '#9bcf53' },
  { id: 'rainbow', hex: '#e8463c', pattern: 'rainbow' }, { id: 'cream', hex: '#f3e3a8' }, { id: 'yellow', hex: '#f5d400' },
  { id: 'orange', hex: '#f08a14' }, { id: 'lightBlue', hex: '#7cc6f5' }, { id: 'lilac', hex: '#c08ee8' }, { id: 'olive', hex: '#7c8a2a' },
  { id: 'cow', hex: '#f4f4f4', pattern: 'cow' }, { id: 'chrome', hex: '#c9d1d9', pattern: 'chrome' },
] as const;
export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 20;
export const TICK_HZ = 30;            // sunucu ve istemci simulasyon adimi
export const DT = 1 / TICK_HZ;
export const SNAPSHOT_HZ = 15;
export const BASE_SPEED = 540;        // birim/sn, oyuncu hizi 1.0x
export const GHOST_SPEED_MUL = 2;   // olu oyuncular 2x hizli (duvarlardan gecer)
export const BASE_VISION = 520;       // birim, gorus 1.0x
export const PLAYER_RADIUS = 32;      // carpisma yaricapi
export const COUNTDOWN_S = 5;
export const REVEAL_MS = 4500;
export const LOAD_TIMEOUT_MS = 20000;
export const ROOM_CODE_LEN = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // I/O yok (karismasin)
export const NAME_MAX = 12;

export type Phase = 'lobby' | 'countdown' | 'loading' | 'reveal' | 'playing' | 'meeting' | 'eject' | 'ended';
/** Taraf: Tavuk (hen, iyi), Horoz (rooster, kotu), Civciv (chick, tarafsiz). Ic ayar anahtarlari impostors/impostorVision = horoz. */
export type Role = 'hen' | 'rooster' | 'chick';
export type MapId = 'lobby' | 'skeld' | 'mars' | 'cargo' | 'beykoz';

/** 2019 oyun ayarlari listesi (kendi Turkce etiketlerimizle). */
export interface Settings {
  map: 'skeld';
  /** v0.0.7 (1) / v0.1.0 (1) lobide host secer: 0 = Ciftlik, 1 = Mars, 2 = Kargo Gemisi */
  gameMap: 0 | 1 | 2;
  impostors: number;
  confirmEjects: boolean;
  emergencyMeetings: number;
  emergencyCooldown: number;
  discussionTime: number;
  votingTime: number;
  playerSpeed: number;
  crewVision: number;
  impostorVision: number;
  killCooldown: number;
  killDistance: 0 | 1 | 2;
  visualTasks: boolean;
  commonTasks: number;
  longTasks: number;
  shortTasks: number;
  anonymousVotes: boolean;
  publicLobby: boolean;
  /** v0.0.5 (4): host sesli sohbeti acar */
  voiceChat: boolean;
  taskBarUpdates: 0 | 1 | 2;
  /** v0.1.1 (1) 0 = klasik Crime and Cage, 1 = Hirsiz Polis */
  gameMode: 0 | 1;
  /** v0.1.1 (1) Hirsiz Polis: polis sayisi */
  polisCount: number;
  /** v0.1.1 (1) Hirsiz Polis mac suresi */
  matchMin: number;
  matchSec: number;
  /** rol adedi rc_<rol> ve cikma sansi % rp_<rol> */
  [k: `rc_${string}` | `rp_${string}` | `rs_${string}`]: number;
}

export const DEFAULT_SETTINGS: Settings = {
  // Zeyd kurali 1 (v0.0.3): lobi kurulunca tum sureler (ve rol adetleri) 0'dan baslar; host tek tek ayarlar.
  map: 'skeld', gameMap: 0, impostors: 1, confirmEjects: true, emergencyMeetings: 1, emergencyCooldown: 0,
  discussionTime: 0, votingTime: 0, playerSpeed: 1, crewVision: 1, impostorVision: 1.5,
  killCooldown: 0, killDistance: 1, visualTasks: true, commonTasks: 1, longTasks: 1, shortTasks: 2,
  anonymousVotes: false, publicLobby: false, taskBarUpdates: 0, voiceChat: false,
  gameMode: 0, polisCount: 1, matchMin: 0, matchSec: 0,
};
for (const r of ROLE_REGISTRY.values()) if (!r.base) { DEFAULT_SETTINGS[`rc_${r.id}`] = 0; DEFAULT_SETTINGS[`rp_${r.id}`] = 100; for (const o of r.settings ?? []) DEFAULT_SETTINGS[`rs_${r.id}_${o.name}`] = o.def; }

type NumSpec = { kind: 'num'; min: number; max: number; step: number; label: string; unit?: string };
type BoolSpec = { kind: 'bool'; label: string };
type EnumSpec = { kind: 'enum'; values: string[]; label: string };
/** secenek listesi: deger = indeks; 0 secenegi 'sinirsiz' gosterilir */
type OptsSpec = { kind: 'opts'; values: number[]; label: string; unit?: string };
export type SettingSpec = (NumSpec | BoolSpec | EnumSpec | OptsSpec) & { role?: string };
/** label = dil dosyasi anahtari (set.<anahtar>); unit: 's' saniye, 'x' carpan, '%' yuzde. */
export const SETTING_SPECS: Record<string, SettingSpec> = {
  gameMap: { kind: 'enum', values: ['map.skeld', 'map.mars', 'map.cargo'], label: 'set.map' }, // v0.1.0 (1) harita secici
  impostors: { kind: 'num', min: 1, max: 4, step: 1, label: 'set.impostors' },
  confirmEjects: { kind: 'bool', label: 'set.confirmEjects' },
  emergencyMeetings: { kind: 'num', min: 0, max: 9, step: 1, label: 'set.emergencyMeetings' },
  emergencyCooldown: { kind: 'num', min: 0, max: 60, step: 5, label: 'set.emergencyCooldown', unit: 's' },
  discussionTime: { kind: 'num', min: 0, max: 120, step: 15, label: 'set.discussionTime', unit: 's' },
  votingTime: { kind: 'num', min: 0, max: 300, step: 15, label: 'set.votingTime', unit: 's' },
  playerSpeed: { kind: 'num', min: 0.5, max: 2, step: 0.25, label: 'set.playerSpeed', unit: 'x' },
  crewVision: { kind: 'num', min: 0.25, max: 3, step: 0.25, label: 'set.crewVision', unit: 'x' },
  impostorVision: { kind: 'num', min: 0.25, max: 3, step: 0.25, label: 'set.impostorVision', unit: 'x' },
  killCooldown: { kind: 'num', min: 0, max: 45, step: 5, label: 'set.killCooldown', unit: 's' },
  killDistance: { kind: 'enum', values: ['dist.short', 'dist.normal', 'dist.long'], label: 'set.killDistance' },
  visualTasks: { kind: 'bool', label: 'set.visualTasks' },
  commonTasks: { kind: 'num', min: 0, max: 2, step: 1, label: 'set.commonTasks' },
  longTasks: { kind: 'num', min: 0, max: 3, step: 1, label: 'set.longTasks' },
  shortTasks: { kind: 'num', min: 0, max: 5, step: 1, label: 'set.shortTasks' },
  anonymousVotes: { kind: 'bool', label: 'set.anonymousVotes' },
  publicLobby: { kind: 'bool', label: 'set.publicLobby' },
  voiceChat: { kind: 'bool', label: 'set.voiceChat' },
  taskBarUpdates: { kind: 'enum', values: ['bar.always', 'bar.meetings', 'bar.never'], label: 'set.taskBarUpdates' },
  gameMode: { kind: 'enum', values: ['mode.classic', 'mode.cops'], label: 'set.gameMode' },
  polisCount: { kind: 'num', min: 1, max: 4, step: 1, label: 'set.polisCount' },
  matchMin: { kind: 'num', min: 0, max: 15, step: 1, label: 'set.matchMin', unit: 'm' },
  matchSec: { kind: 'num', min: 0, max: 45, step: 15, label: 'set.matchSec', unit: 's' },
};
for (const r of ROLE_REGISTRY.values()) if (!r.base && r.implemented) {
  SETTING_SPECS[`rc_${r.id}`] = { kind: 'num', min: 0, max: r.maxCount, step: 1, label: `role.${r.id}.name`, role: r.id };
  SETTING_SPECS[`rp_${r.id}`] = { kind: 'num', min: 0, max: 100, step: 10, label: 'set.roleChance', unit: '%', role: r.id };
  for (const o of r.settings ?? []) SETTING_SPECS[`rs_${r.id}_${o.name}`] = { kind: 'opts', values: o.values, label: `rs.${r.id}.${o.name}`, unit: o.unit, role: r.id };
}
/** rol ayarinin gercek degeri (saniye vb.; 0 = sinirsiz) */
export function roleOpt(s: Settings, role: string, name: string): number {
  const spec = SETTING_SPECS[`rs_${role}_${name}`];
  if (!spec || spec.kind !== 'opts') return 0;
  return spec.values[s[`rs_${role}_${name}`] ?? 0] ?? spec.values[0];
}

/** Ayar degisikligini dogrular; gecersizse null. */
export function validateSetting(key: string, value: unknown): Settings[keyof Settings] | null {
  if (!Object.prototype.hasOwnProperty.call(SETTING_SPECS, key)) return null;
  const spec = SETTING_SPECS[key];
  if (spec.kind === 'bool') return typeof value === 'boolean' ? value : null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (spec.kind === 'enum') return Number.isInteger(value) && value >= 0 && value < spec.values.length ? (value as 0 | 1 | 2) : null;
  if (spec.kind === 'opts') return Number.isInteger(value) && value >= 0 && value < spec.values.length ? value : null;
  if (value < spec.min - 1e-9 || value > spec.max + 1e-9) return null;
  const k = (value - spec.min) / spec.step;
  if (Math.abs(k - Math.round(k)) > 1e-6) return null;
  return value;
}

/** Horoz sayisi kurali (Muammer 25 Kasim): 1 horoz >=5, 2 >=7, 3 >=12, 4 >=17 oyuncu; en fazla 4. */
export function maxImpostorsFor(players: number): number {
  return players >= 17 ? 4 : players >= 12 ? 3 : players >= 7 ? 2 : 1;
}
/** Horoz sayisini acmak icin gereken oyuncu */
export const PLAYERS_FOR_ROOSTERS = [0, 4, 7, 12, 17];
export function effectiveImpostors(setting: number, players: number): number {
  return Math.max(1, Math.min(setting, maxImpostorsFor(players)));
}
/** Civciv limiti = max(1, floor(horoz/2)); host asamaz. */
/** Civciv limiti = max(1, ceil(horoz/2)); 4 kisilik maclarda chickLimitFor 0 doner. */
export const chickLimit = (roosters: number) => Math.max(1, Math.ceil(roosters / 2));
/** v0.0.9 (2): 4 kisilik maclarda civciv atanmaz (0); 5+ oyuncuda chickLimit(horoz). */
export const chickLimitFor = (roosters: number, players: number) => (players <= 4 ? 0 : chickLimit(roosters));
/** Rol adedi toplami taraf limitini asmasin: horoz rolleri <= horoz sayisi, civciv rolleri <= civciv limiti. */
export function sideRoleSum(s: Settings, side: 'hen' | 'rooster' | 'chick'): number {
  let n = 0; for (const r of ROLE_REGISTRY.values()) if (!r.base && r.implemented && r.side === side) n += s[`rc_${r.id}`] ?? 0; return n;
}
export function sideRoleCap(s: Settings, side: 'hen' | 'rooster' | 'chick', players = MAX_PLAYERS): number {
  const roo = side === 'hen' ? effectiveImpostors(s.impostors, players) : s.impostors;
  if (side === 'rooster') return roo;
  if (side === 'chick') return chickLimitFor(roo, players);
  return Math.max(0, players - roo - chickLimitFor(roo, players));
}
/** Horoz sayisi dusunce fazla rol adetlerini kirp. */
export function clampRoleCounts(s: Settings) {
  for (const side of ['rooster', 'chick'] as const) {
    let over = sideRoleSum(s, side) - sideRoleCap(s, side);
    for (const r of [...ROLE_REGISTRY.values()].reverse()) if (over > 0 && !r.base && r.side === side && (s[`rc_${r.id}`] ?? 0) > 0) { const k = Math.min(over, s[`rc_${r.id}`]); s[`rc_${r.id}`] -= k; over -= k; }
  }
}

export function sanitizeName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, NAME_MAX);
  return s.length ? s : null;
}

/** Oldurme mesafesi (birim): Kisa / Normal / Uzun. */
export const KILL_DIST = [170, 250, 350];
export const REPORT_DIST = 320;
export const USE_DIST = 220;
export const EMERGENCY_DIST = 300;
export const VENT_DIST = 140;
export const FIRST_KILL_CD_S = 10;
export const VOTE_RESULT_MS = 5000;
export const EJECT_MS = 7000;
export const END_MS = 9000;
/** v0.0.5 oyun sonu gecisi (sunucu zamanli, herkes ayni anda): son olaydan sonra bekle -> yavas karart -> Kazandin/Kaybettin yavas belirir. */
export const END_FX = { holdMs: 500, fadeMs: 1000, inMs: 800 } as const;
export const CHAT_MAX = 100;
