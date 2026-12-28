// v0.1.1 (1) Moderasyon kurallari (saf fonksiyonlar; sunucu deposu bunlari kullanir).
export const REPORT_CATS = ['cheat', 'harass', 'spam', 'other'] as const;
export type ReportCat = typeof REPORT_CATS[number];
export const BAN_PRESETS_MS = { '1h': 3600_000, '24h': 86400_000, '7d': 7 * 86400_000 } as const;

export interface BanRecord {
  id: string; kind: 'account' | 'ip'; target: string; reason: string;
  until: number | null; created: number; by: string; lifted?: boolean;
}
export interface MuteRecord {
  id: string; target: string; reason: string; until: number | null; created: number; by: string; lifted?: boolean;
}
export interface ReportRecord {
  id: string; at: number; from: string; target: string; cat: ReportCat; reason: string; room: string;
}

export function remainingMs(until: number | null, now = Date.now()): number | null {
  if (until === null) return null; // kalici
  return Math.max(0, until - now);
}

export function banActive(b: BanRecord | null | undefined, now = Date.now()): boolean {
  if (!b || b.lifted) return false;
  if (b.until === null) return true;
  return b.until > now;
}

export function muteActive(m: MuteRecord | null | undefined, now = Date.now()): boolean {
  if (!m || m.lifted) return false;
  if (m.until === null) return true;
  return m.until > now;
}

export function parseDurationMs(raw: unknown): number | null | undefined {
  if (raw === 'perm' || raw === 'permanent' || raw === 0 || raw === '0') return null;
  if (typeof raw === 'string' && raw in BAN_PRESETS_MS) return BAN_PRESETS_MS[raw as keyof typeof BAN_PRESETS_MS];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return Math.min(raw, 365 * 86400_000);
  if (typeof raw === 'string' && /^\d+$/.test(raw)) { const n = Number(raw); if (n > 0) return Math.min(n, 365 * 86400_000); }
  return undefined;
}

export function formatRemain(until: number | null, now = Date.now(), lang: 'tr' | 'en' = 'tr'): string {
  if (until === null) return lang === 'en' ? 'permanent' : 'kalıcı';
  const ms = Math.max(0, until - now);
  const s = Math.ceil(ms / 1000);
  if (s < 60) return lang === 'en' ? `${s}s` : `${s} sn`;
  const m = Math.ceil(s / 60);
  if (m < 60) return lang === 'en' ? `${m} min` : `${m} dk`;
  const h = Math.ceil(m / 60);
  if (h < 48) return lang === 'en' ? `${h} h` : `${h} sa`;
  const d = Math.ceil(h / 24);
  return lang === 'en' ? `${d} d` : `${d} g`;
}

export function sanitizeReason(raw: unknown, max = 160): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, max);
}

export function validReportCat(raw: unknown): raw is ReportCat {
  return typeof raw === 'string' && (REPORT_CATS as readonly string[]).includes(raw);
}

export function muteKey(opts: { email?: string | null; ip?: string | null; name?: string | null }): string {
  if (opts.email) return 'acct:' + opts.email.toLowerCase();
  if (opts.ip) return 'ip:' + opts.ip;
  return 'name:' + (opts.name ?? 'anon').toLowerCase();
}
