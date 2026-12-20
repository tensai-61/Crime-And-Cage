// v0.0.5 hesap deposu: basit anahtar/deger (ns + key -> JSON). Uretimde Turso (libSQL), CC_TURSO_URL + CC_TURSO_TOKEN
// (bu servise ozel adlar; baska projenin veritabanina asla baglanmasin diye). Yoksa: CC_ACCOUNTS_FILE (gelistirme) ya da bellek (test).
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export interface KV {
  get<T>(ns: string, key: string): Promise<T | null>;
  put<T>(ns: string, key: string, val: T): Promise<void>;
  del(ns: string, key: string): Promise<void>;
  readonly kind: 'memory' | 'file' | 'turso';
  /** sema gocu (baslangicta): CREATE TABLE IF NOT EXISTS */
  init?(): Promise<void>;
  /** v0.0.9 (1) Terfi paneli: bir ad alanindaki tum degerler (yalniz sunucu icinde kullanilir) */
  list?<T>(ns: string): Promise<T[]>;
}

export class MemoryKV implements KV {
  kind: 'memory' | 'file' = 'memory';
  protected m = new Map<string, string>();
  async get<T>(ns: string, key: string): Promise<T | null> { const v = this.m.get(`${ns}\u0000${key}`); return v === undefined ? null : JSON.parse(v) as T; }
  async put<T>(ns: string, key: string, val: T) { this.m.set(`${ns}\u0000${key}`, JSON.stringify(val)); this.flush(); }
  async del(ns: string, key: string) { this.m.delete(`${ns}\u0000${key}`); this.flush(); }
  async list<T>(ns: string): Promise<T[]> { const pre = `${ns}\u0000`; return [...this.m].filter(([k]) => k.startsWith(pre)).map(([, v]) => JSON.parse(v) as T); }
  protected flush() {}
}

/** Gelistirme icin JSON dosyasi (Render ucretsiz diski gecicidir: uretimde KULLANMA). */
export class FileKV extends MemoryKV {
  kind = 'file' as const;
  constructor(private file: string) {
    super();
    try { this.m = new Map(Object.entries(JSON.parse(readFileSync(file, 'utf8')) as Record<string, string>)); } catch { /* yeni dosya */ }
  }
  protected flush() {
    mkdirSync(dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp'; writeFileSync(tmp, JSON.stringify(Object.fromEntries(this.m)), { mode: 0o600 }); renameSync(tmp, this.file);
  }
}

interface LibsqlClient { execute(q: { sql: string; args: unknown[] } | string): Promise<{ rows: Record<string, unknown>[] }> }
export class TursoKV implements KV {
  kind = 'turso' as const;
  private ready: Promise<void>;
  constructor(private db: LibsqlClient) {
    this.ready = db.execute('CREATE TABLE IF NOT EXISTS cc_kv (ns TEXT NOT NULL, k TEXT NOT NULL, v TEXT NOT NULL, PRIMARY KEY (ns, k))').then(() => {});
  }
  init() { return this.ready; }
  async get<T>(ns: string, key: string): Promise<T | null> {
    await this.ready; const r = await this.db.execute({ sql: 'SELECT v FROM cc_kv WHERE ns = ? AND k = ?', args: [ns, key] });
    return r.rows.length ? JSON.parse(String(r.rows[0].v)) as T : null;
  }
  async put<T>(ns: string, key: string, val: T) {
    await this.ready; await this.db.execute({ sql: 'INSERT INTO cc_kv (ns, k, v) VALUES (?, ?, ?) ON CONFLICT (ns, k) DO UPDATE SET v = excluded.v', args: [ns, key, JSON.stringify(val)] });
  }
  async del(ns: string, key: string) { await this.ready; await this.db.execute({ sql: 'DELETE FROM cc_kv WHERE ns = ? AND k = ?', args: [ns, key] }); }
  async list<T>(ns: string): Promise<T[]> { await this.ready; const r = await this.db.execute({ sql: 'SELECT v FROM cc_kv WHERE ns = ?', args: [ns] }); return r.rows.map(row => JSON.parse(String(row.v)) as T); }
}

/** Ortama gore depo: CC_TURSO_URL varsa Turso, CC_ACCOUNTS_FILE varsa dosya, yoksa bellek. Degerler asla loglanmaz. */
export async function storeFromEnv(env: NodeJS.ProcessEnv = process.env): Promise<KV> {
  if (env.CC_TURSO_URL) {
    const { createClient } = await import('@libsql/client');
    return new TursoKV(createClient({ url: env.CC_TURSO_URL, authToken: env.CC_TURSO_TOKEN }) as unknown as LibsqlClient);
  }
  if (env.CC_ACCOUNTS_FILE) return new FileKV(env.CC_ACCOUNTS_FILE);
  return new MemoryKV();
}
