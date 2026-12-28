// v0.1.1 (1) kalici moderasyon deposu: sohbet yasagi, raporlar, hesap/IP banlari.
import type { KV } from './accounts/store.js';
import {
  banActive, muteActive, parseDurationMs, sanitizeReason, validReportCat, muteKey,
  type BanRecord, type MuteRecord, type ReportRecord, type ReportCat,
} from '../shared/modrules.js';

const NS = 'mod';

export class ModerationStore {
  bans: BanRecord[] = [];
  mutes: MuteRecord[] = [];
  reports: ReportRecord[] = [];
  private seq = 1;
  constructor(private kv: KV | null = null) {}

  async load() {
    if (!this.kv) return;
    const saved = await this.kv.get<{ bans: BanRecord[]; mutes: MuteRecord[]; reports: ReportRecord[]; seq: number }>(NS, 'state');
    if (!saved) return;
    this.bans = saved.bans ?? []; this.mutes = saved.mutes ?? []; this.reports = saved.reports ?? []; this.seq = saved.seq ?? 1;
  }
  private async persist() {
    if (!this.kv) return;
    await this.kv.put(NS, 'state', { bans: this.bans, mutes: this.mutes, reports: this.reports, seq: this.seq });
  }
  private nid(p: string) { return p + (this.seq++); }

  findBan(opts: { email?: string | null; ip?: string | null }, now = Date.now()): BanRecord | null {
    const email = opts.email?.toLowerCase() ?? '';
    const ip = opts.ip ?? '';
    for (const b of this.bans) {
      if (!banActive(b, now)) continue;
      if (b.kind === 'account' && email && b.target === email) return b;
      if (b.kind === 'ip' && ip && b.target === ip) return b;
    }
    return null;
  }

  findMute(opts: { email?: string | null; ip?: string | null; name?: string | null }, now = Date.now()): MuteRecord | null {
    const keys = new Set<string>([muteKey(opts)]);
    if (opts.email) keys.add('acct:' + opts.email.toLowerCase());
    if (opts.ip) keys.add('ip:' + opts.ip);
    for (const m of this.mutes) if (muteActive(m, now) && keys.has(m.target)) return m;
    return null;
  }

  async ban(opts: { kind: 'account' | 'ip'; target: string; duration: unknown; reason?: unknown; by: string }): Promise<BanRecord | { err: string }> {
    const target = opts.kind === 'account' ? opts.target.trim().toLowerCase() : opts.target.trim();
    if (!target) return { err: 'bad_target' };
    const dur = parseDurationMs(opts.duration);
    if (dur === undefined) return { err: 'bad_duration' };
    const rec: BanRecord = { id: this.nid('b'), kind: opts.kind, target, reason: sanitizeReason(opts.reason) || '—', until: dur === null ? null : Date.now() + dur, created: Date.now(), by: opts.by };
    this.bans = this.bans.filter(b => !(b.kind === rec.kind && b.target === rec.target && banActive(b)));
    this.bans.push(rec);
    await this.persist();
    return rec;
  }

  async liftBan(id: string): Promise<boolean> {
    const b = this.bans.find(x => x.id === id);
    if (!b || b.lifted) return false;
    b.lifted = true; await this.persist(); return true;
  }

  async mute(opts: { target: string; duration: unknown; reason?: unknown; by: string }): Promise<MuteRecord | { err: string }> {
    const target = opts.target.trim();
    if (!target) return { err: 'bad_target' };
    const dur = parseDurationMs(opts.duration);
    if (dur === undefined) return { err: 'bad_duration' };
    const rec: MuteRecord = { id: this.nid('m'), target, reason: sanitizeReason(opts.reason) || '—', until: dur === null ? null : Date.now() + dur, created: Date.now(), by: opts.by };
    this.mutes = this.mutes.filter(m => !(m.target === rec.target && muteActive(m)));
    this.mutes.push(rec);
    await this.persist();
    return rec;
  }

  async liftMute(id: string): Promise<boolean> {
    const m = this.mutes.find(x => x.id === id);
    if (!m || m.lifted) return false;
    m.lifted = true; await this.persist(); return true;
  }

  async report(opts: { from: string; target: string; cat: unknown; reason: unknown; room: string }): Promise<ReportRecord | { err: string }> {
    if (!opts.from || !opts.target || opts.from === opts.target) return { err: 'bad_target' };
    if (!validReportCat(opts.cat)) return { err: 'bad_cat' };
    const reason = sanitizeReason(opts.reason, 200);
    if (!reason) return { err: 'bad_reason' };
    const rec: ReportRecord = { id: this.nid('r'), at: Date.now(), from: opts.from, target: opts.target, cat: opts.cat as ReportCat, reason, room: opts.room };
    this.reports.unshift(rec);
    if (this.reports.length > 500) this.reports.length = 500;
    await this.persist();
    return rec;
  }

  snapshot() {
    const now = Date.now();
    return {
      bans: this.bans.filter(b => banActive(b, now)),
      mutes: this.mutes.filter(m => muteActive(m, now)),
      reports: this.reports.slice(0, 100),
    };
  }
}

export function banMessage(b: BanRecord, lang: 'tr' | 'en' = 'tr'): string {
  const left = b.until === null ? (lang === 'en' ? 'permanent' : 'kalıcı') : (lang === 'en' ? `remaining ${Math.ceil((b.until - Date.now()) / 60000)} min` : `kalan ${Math.ceil((b.until - Date.now()) / 60000)} dk`);
  return lang === 'en' ? `You are banned (${left}).` : `Hesabın yasaklı (${left}).`;
}
