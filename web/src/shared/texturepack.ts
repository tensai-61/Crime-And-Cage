// v0.1.0 (2) Texture Pack+ / Asset Packs: paket bildirimi dogrulama ve yol cozumleme (istemci + test).
export interface PackManifest {
  id: string;
  name: string;
  version?: string;
  /** oyun yolu -> paket ici dosya yolu veya data URL */
  overrides: Record<string, string>;
}

export const PACK_STORE_KEY = 'cc.packs';
export const DEFAULT_PACK_ID = 'builtin-default';

export const PACK_TEMPLATE: PackManifest = {
  id: 'my-pack',
  name: 'My Texture Pack',
  version: '1.0.0',
  overrides: {
    '/art/pets/chick-icon.png': 'pets/chick-icon.png',
    '/art/roleicon-judge.png': 'roleicon-judge.png',
  },
};

const SAFE_PATH = /^\/[A-Za-z0-9._\-\/]+$/;
const SAFE_REL = /^(?:data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+|[A-Za-z0-9._\-\/]+)$/;

export function sanitizePackId(id: unknown): string | null {
  if (typeof id !== 'string') return null;
  const s = id.trim().toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
  return s && s.length <= 40 ? s : null;
}

export function parsePackManifest(raw: unknown): PackManifest | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const id = sanitizePackId(o.id); if (!id || id === DEFAULT_PACK_ID) return null;
  const name = typeof o.name === 'string' && o.name.trim() ? o.name.trim().slice(0, 48) : id;
  const version = typeof o.version === 'string' ? o.version.slice(0, 16) : '1.0.0';
  const src = o.overrides && typeof o.overrides === 'object' ? o.overrides as Record<string, unknown> : o.files && typeof o.files === 'object' ? o.files as Record<string, unknown> : null;
  if (!src) return null;
  const overrides: Record<string, string> = {};
  for (const [k, v] of Object.entries(src)) {
    if (typeof v !== 'string' || !v) continue;
    const path = k.startsWith('/') ? k : '/' + k.replace(/^art\//, 'art/');
    const key = path.startsWith('/art/') || path.startsWith('/sfx/') || path.startsWith('/fonts/') ? path : '/art/' + path.replace(/^\//, '');
    if (!SAFE_PATH.test(key) || key.includes('..')) continue;
    if (!SAFE_REL.test(v) || v.includes('..')) continue;
    overrides[key] = v;
  }
  if (!Object.keys(overrides).length) return null;
  return { id, name, version, overrides };
}

export function resolveOverride(path: string, enabled: { id: string; overrides: Record<string, string> }[]): string | null {
  const key = path.split('?')[0];
  for (let i = enabled.length - 1; i >= 0; i--) {
    const hit = enabled[i].overrides[key] ?? enabled[i].overrides[key.replace(/^\/art\//, '')];
    if (hit) return hit;
  }
  return null;
}

export function templateJson(): string { return JSON.stringify(PACK_TEMPLATE, null, 2); }
