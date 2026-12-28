// v0.1.0 (2) Texture Pack+ yoneticisi: yerlesik + ice aktarilan JSON/ZIP paketleri, localStorage, varsayilana dusus.
import { DEFAULT_PACK_ID, PACK_STORE_KEY, parsePackManifest, resolveOverride, templateJson, type PackManifest } from '../shared/texturepack.js';
import { setArtResolver } from './imgload.js';
import { t } from '../shared/i18n/index.js';

export interface StoredPack { id: string; name: string; builtin?: boolean; enabled: boolean; overrides: Record<string, string> }

const blobs = new Map<string, string>(); // packId|gamePath -> object/data URL

function loadState(): StoredPack[] {
  try {
    const raw = JSON.parse(localStorage.getItem(PACK_STORE_KEY) || '[]') as StoredPack[];
    return Array.isArray(raw) ? raw.filter(p => p && typeof p.id === 'string') : [];
  } catch { return []; }
}
function saveState(list: StoredPack[]) { localStorage.setItem(PACK_STORE_KEY, JSON.stringify(list.map(({ id, name, builtin, enabled, overrides }) => ({ id, name, builtin, enabled, overrides })))); }

export function listPacks(): StoredPack[] {
  const user = loadState();
  const def: StoredPack = { id: DEFAULT_PACK_ID, name: t('pack.default'), builtin: true, enabled: true, overrides: {} };
  return [def, ...user.filter(p => p.id !== DEFAULT_PACK_ID)];
}

function persistUser(list: StoredPack[]) { saveState(list.filter(p => p.id !== DEFAULT_PACK_ID)); }

export function setPackEnabled(id: string, on: boolean) {
  if (id === DEFAULT_PACK_ID) return;
  const list = loadState();
  const p = list.find(x => x.id === id); if (!p) return;
  p.enabled = on; persistUser(list); applyResolver();
}

export function removePack(id: string) {
  if (id === DEFAULT_PACK_ID) return;
  persistUser(loadState().filter(p => p.id !== id));
  for (const k of [...blobs.keys()]) if (k.startsWith(id + '|')) { const u = blobs.get(k); if (u?.startsWith('blob:')) URL.revokeObjectURL(u); blobs.delete(k); }
  applyResolver();
}

function applyResolver() {
  const enabled = listPacks().filter(p => p.enabled && p.id !== DEFAULT_PACK_ID);
  setArtResolver(src => {
    const hit = resolveOverride(src, enabled);
    if (!hit) return src;
    if (hit.startsWith('data:') || hit.startsWith('blob:') || hit.startsWith('/')) return hit;
    for (const p of enabled) {
      const u = blobs.get(p.id + '|' + src.split('?')[0]) ?? blobs.get(p.id + '|' + hit);
      if (u) return u;
    }
    return src; // paket dosyasi yoksa varsayilan
  });
}

export function applyPacks() { applyResolver(); }

function remember(packId: string, gamePath: string, url: string) { blobs.set(packId + '|' + gamePath, url); }

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new Error('zip');
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([data.slice()]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Minimal ZIP okuyucu: stored + deflate. Bozuk pakette bos harita doner. */
export async function unzipPack(buf: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const u = new Uint8Array(buf), view = new DataView(buf), out = new Map<string, Uint8Array>();
  let eocd = -1;
  for (let i = u.length - 22; i >= 0 && i >= u.length - 22 - 0xffff; i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return out;
  const count = view.getUint16(eocd + 10, true), cdOff = view.getUint32(eocd + 16, true);
  let p = cdOff;
  for (let n = 0; n < count && p + 46 <= u.length; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) break;
    const method = view.getUint16(p + 10, true), comp = view.getUint32(p + 20, true), uncomp = view.getUint32(p + 24, true);
    const namelen = view.getUint16(p + 28, true), extralen = view.getUint16(p + 30, true), commentlen = view.getUint16(p + 32, true);
    const local = view.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + namelen)).replace(/\\/g, '/');
    p += 46 + namelen + extralen + commentlen;
    if (!name || name.endsWith('/') || name.includes('..')) continue;
    if (local + 30 > u.length || view.getUint32(local, true) !== 0x04034b50) continue;
    const lName = view.getUint16(local + 26, true), lExtra = view.getUint16(local + 28, true);
    const start = local + 30 + lName + lExtra, slice = u.subarray(start, start + comp);
    try {
      const data = method === 0 ? slice : method === 8 ? await inflateRaw(slice) : null;
      if (data && (uncomp === 0 || data.length === uncomp || method === 0)) out.set(name.replace(/^\.\//, ''), data);
    } catch { /* bozuk girdi atlanir */ }
  }
  return out;
}

function mimeOf(name: string) {
  if (name.endsWith('.png')) return 'image/png';
  if (name.endsWith('.webp')) return 'image/webp';
  if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg';
  if (name.endsWith('.gif')) return 'image/gif';
  if (name.endsWith('.json')) return 'application/json';
  return 'application/octet-stream';
}

function bytesToDataUrl(bytes: Uint8Array, mime: string) {
  let s = ''; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return `data:${mime};base64,${btoa(s)}`;
}

async function registerManifest(man: PackManifest, files: Map<string, Uint8Array> | null) {
  const overrides: Record<string, string> = {};
  for (const [gamePath, target] of Object.entries(man.overrides)) {
    if (target.startsWith('data:')) { overrides[gamePath] = target; remember(man.id, gamePath, target); continue; }
    const bytes = files?.get(target) ?? files?.get(target.replace(/^\.\//, ''));
    if (bytes) {
      const url = bytesToDataUrl(bytes, mimeOf(target));
      overrides[gamePath] = url; remember(man.id, gamePath, url);
    } else if (target.startsWith('/')) {
      overrides[gamePath] = target;
    }
  }
  if (!Object.keys(overrides).length) return false;
  const list = loadState().filter(p => p.id !== man.id);
  list.push({ id: man.id, name: man.name, enabled: true, overrides });
  try { persistUser(list); } catch { return false; }
  applyResolver();
  return true;
}

export async function importPackFile(file: File): Promise<{ ok: boolean; err?: string }> {
  try {
    const name = file.name.toLowerCase();
    if (name.endsWith('.json')) {
      const man = parsePackManifest(JSON.parse(await file.text()));
      if (!man) return { ok: false, err: 'invalid' };
      return (await registerManifest(man, null)) ? { ok: true } : { ok: false, err: 'invalid' };
    }
    if (name.endsWith('.zip')) {
      const files = await unzipPack(await file.arrayBuffer());
      const manFile = [...files.keys()].find(k => /(^|\/)(pack|manifest|texturepack)\.json$/i.test(k));
      if (!manFile) return { ok: false, err: 'invalid' };
      const man = parsePackManifest(JSON.parse(new TextDecoder().decode(files.get(manFile)!)));
      if (!man) return { ok: false, err: 'invalid' };
      return (await registerManifest(man, files)) ? { ok: true } : { ok: false, err: 'invalid' };
    }
    return { ok: false, err: 'invalid' };
  } catch { return { ok: false, err: 'invalid' }; }
}

export function downloadTemplate() {
  const blob = new Blob([templateJson()], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'crime-and-cage-pack.json'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function renderPackSettings(host: HTMLElement) {
  host.innerHTML = '';
  for (const p of listPacks()) {
    const row = document.createElement('div'); row.className = 'packrow';
    const lab = document.createElement('span'); lab.textContent = p.name + (p.builtin ? ` (${t('pack.builtin')})` : '');
    row.append(lab);
    if (!p.builtin) {
      const tog = document.createElement('input'); tog.type = 'checkbox'; tog.className = 'tgl'; tog.checked = p.enabled;
      tog.onchange = () => { setPackEnabled(p.id, tog.checked); };
      const del = document.createElement('button'); del.className = 'wbtn sm'; del.textContent = t('pack.remove');
      del.onclick = () => { removePack(p.id); renderPackSettings(host); };
      row.append(tog, del);
    } else {
      const on = document.createElement('span'); on.className = 'packon'; on.textContent = t('pack.on');
      row.append(on);
    }
    host.append(row);
  }
}
