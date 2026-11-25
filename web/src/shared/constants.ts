// Ortak sabitler (istemci + sunucu ayni dosyayi kullanir).
export const COLORS = [
  { name: 'Red', hex: '#c51111' }, { name: 'Blue', hex: '#132ed1' }, { name: 'Green', hex: '#117f2d' },
  { name: 'Pink', hex: '#ed54ba' }, { name: 'Orange', hex: '#ef7d0d' }, { name: 'Yellow', hex: '#f5f557' },
  { name: 'Black', hex: '#3f474e' }, { name: 'White', hex: '#d6e0f0' }, { name: 'Purple', hex: '#6b2fbb' },
  { name: 'Brown', hex: '#71491e' }, { name: 'Cyan', hex: '#38fedc' }, { name: 'Lime', hex: '#50ef39' },
] as const;
export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 10;
export const TICK_HZ = 30;            // sunucu ve istemci simulasyon adimi
export const DT = 1 / TICK_HZ;
export const SNAPSHOT_HZ = 15;
export const BASE_SPEED = 540;        // birim/sn, oyuncu hizi 1.0x
export const BASE_VISION = 520;       // birim, gorus 1.0x
export const PLAYER_RADIUS = 32;      // carpisma yaricapi
export const COUNTDOWN_S = 5;
export const REVEAL_MS = 4500;
export const LOAD_TIMEOUT_MS = 20000;
export const ROOM_CODE_LEN = 6;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // I/O yok (karismasin)
export const NAME_MAX = 12;

export type Phase = 'lobby' | 'countdown' | 'loading' | 'reveal' | 'playing' | 'meeting' | 'eject' | 'ended';
/** Takim: Virus (eski Impostor), Anti-Virus (eski Crewmate), Bug (notr; henuz rolu yok, atanmaz). */
export type Role = 'antivirus' | 'virus' | 'bug';
export type MapId = 'lobby' | 'skeld';

/** 2019 oyun ayarlari listesi (kendi Turkce etiketlerimizle). */
export interface Settings {
  map: 'skeld';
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
  taskBarUpdates: 0 | 1 | 2;
  roleDoctor: number; roleProfessor: number; roleSouler: number; roleSheriff: number;
  doctorCooldown: number; professorCooldown: number; sheriffCooldown: number;
}

export const DEFAULT_SETTINGS: Settings = {
  map: 'skeld', impostors: 1, confirmEjects: true, emergencyMeetings: 1, emergencyCooldown: 15,
  discussionTime: 15, votingTime: 120, playerSpeed: 1, crewVision: 1, impostorVision: 1.5,
  killCooldown: 45, killDistance: 1, visualTasks: true, commonTasks: 1, longTasks: 1, shortTasks: 2,
  anonymousVotes: false, taskBarUpdates: 0,
  roleDoctor: 0, roleProfessor: 0, roleSouler: 0, roleSheriff: 0, doctorCooldown: 90, professorCooldown: 25, sheriffCooldown: 30,
};

type NumSpec = { kind: 'num'; min: number; max: number; step: number; label: string; unit?: string };
type BoolSpec = { kind: 'bool'; label: string };
type EnumSpec = { kind: 'enum'; values: string[]; label: string };
export const SETTING_SPECS: Record<Exclude<keyof Settings, 'map'>, NumSpec | BoolSpec | EnumSpec> = {
  impostors: { kind: 'num', min: 1, max: 2, step: 1, label: 'Virüs sayısı' },
  confirmEjects: { kind: 'bool', label: 'Atılanı onayla' },
  emergencyMeetings: { kind: 'num', min: 0, max: 9, step: 1, label: 'Acil toplantı hakkı' },
  emergencyCooldown: { kind: 'num', min: 0, max: 60, step: 5, label: 'Acil toplantı bekleme', unit: ' sn' },
  discussionTime: { kind: 'num', min: 0, max: 120, step: 15, label: 'Tartışma süresi', unit: ' sn' },
  votingTime: { kind: 'num', min: 0, max: 300, step: 15, label: 'Oylama süresi', unit: ' sn' },
  playerSpeed: { kind: 'num', min: 0.5, max: 3, step: 0.25, label: 'Oyuncu hızı', unit: 'x' },
  crewVision: { kind: 'num', min: 0.25, max: 5, step: 0.25, label: 'Anti-Virüs görüşü', unit: 'x' },
  impostorVision: { kind: 'num', min: 0.25, max: 5, step: 0.25, label: 'Virüs görüşü', unit: 'x' },
  killCooldown: { kind: 'num', min: 10, max: 60, step: 2.5, label: 'Öldürme bekleme', unit: ' sn' },
  killDistance: { kind: 'enum', values: ['Kısa', 'Normal', 'Uzun'], label: 'Öldürme mesafesi' },
  visualTasks: { kind: 'bool', label: 'Görsel görevler' },
  commonTasks: { kind: 'num', min: 0, max: 2, step: 1, label: 'Ortak görev' },
  longTasks: { kind: 'num', min: 0, max: 3, step: 1, label: 'Uzun görev' },
  shortTasks: { kind: 'num', min: 0, max: 5, step: 1, label: 'Kısa görev' },
  anonymousVotes: { kind: 'bool', label: 'Gizli oylar' },
  taskBarUpdates: { kind: 'enum', values: ['Her zaman', 'Toplantılarda', 'Asla'], label: 'Görev çubuğu güncellemesi' },
  roleDoctor: { kind: 'num', min: 0, max: 1, step: 1, label: 'Doktor (Virüs)' },
  doctorCooldown: { kind: 'num', min: 20, max: 180, step: 5, label: 'Doktor bekleme (en az 2× öldürme)', unit: ' sn' },
  roleSouler: { kind: 'num', min: 0, max: 1, step: 1, label: 'Souler (Virüs)' },
  roleProfessor: { kind: 'num', min: 0, max: 1, step: 1, label: 'Profesör (Anti-Virüs)' },
  professorCooldown: { kind: 'num', min: 20, max: 60, step: 5, label: 'Profesör kurtarma bekleme', unit: ' sn' },
  roleSheriff: { kind: 'num', min: 0, max: 1, step: 1, label: 'Şerif (Anti-Virüs)' },
  sheriffCooldown: { kind: 'num', min: 10, max: 60, step: 2.5, label: 'Şerif bekleme', unit: ' sn' },
};

/** Ayar degisikligini dogrular; gecersizse null. */
export function validateSetting(key: string, value: unknown): Settings[keyof Settings] | null {
  if (!Object.prototype.hasOwnProperty.call(SETTING_SPECS, key)) return null;
  const spec = (SETTING_SPECS as Record<string, NumSpec | BoolSpec | EnumSpec>)[key];
  if (spec.kind === 'bool') return typeof value === 'boolean' ? value : null;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (spec.kind === 'enum') return Number.isInteger(value) && value >= 0 && value < spec.values.length ? (value as 0 | 1 | 2) : null;
  if (value < spec.min - 1e-9 || value > spec.max + 1e-9) return null;
  const k = (value - spec.min) / spec.step;
  if (Math.abs(k - Math.round(k)) > 1e-6) return null;
  return value;
}

/** 2019 kurali (bizde ust sinir 2): 7+ oyuncuda 2 Impostor, altinda 1. */
export function maxImpostorsFor(players: number): number {
  return players >= 7 ? 2 : 1;
}
export function effectiveImpostors(setting: number, players: number): number {
  return Math.max(1, Math.min(setting, maxImpostorsFor(players)));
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
export const CHAT_MAX = 100;
export const HEART_MS = 10000;
export const SAVE_DIST = 320;
/** Doktor bekleme suresi: ayar, ama en az 2x lobi oldurme beklemesi. */
export const doctorCooldownS = (s: Settings) => Math.max(s.doctorCooldown, 2 * s.killCooldown);
export const professorCooldownS = (s: Settings) => Math.max(20, s.professorCooldown);
