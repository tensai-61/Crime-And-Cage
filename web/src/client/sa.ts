// Internal super-admin diagnostics extension loader.
// Loads dynamically from /api/super/ext.js only for verified super-admin accounts.
import { acct, authToken, onAcct } from './account.js';

export interface ExtView {
  fog: boolean;
  zoomMul: number;
  noclip: boolean;
  visionMul: number;
  speedMul: number;
}

interface ExtInstance {
  view(): ExtView;
  onServerMsg(m: unknown): boolean;
  revoke(): void;
  destroy(): void;
}

const DEFAULT_VIEW: ExtView = { fog: true, zoomMul: 1, noclip: false, visionMul: 1, speedMul: 1 };

let sendFn: ((m: unknown) => void) | null = null;
let inst: ExtInstance | null = null;
let loading = false;
let loadedTok = '';
let pending: unknown[] = [];

export function extView(): ExtView {
  return inst && !blocked ? inst.view() : DEFAULT_VIEW;
}

let blocked = false; // TEST lobisi: burada kapali
function roomBlocked(m: unknown): boolean {
  if (!m || typeof m !== 'object') return false;
  const o = m as { t?: unknown; test?: unknown };
  if (o.t === 'joined') { blocked = false; return false; }
  if (o.t !== 'room') return false;
  const b = o.test === true;
  if (b && !blocked) { inst?.revoke(); pending = []; }
  blocked = b;
  return false;
}

export function extOnMsg(m: unknown): boolean {
  roomBlocked(m);
  if (!m || typeof m !== 'object' || (m as { t?: unknown }).t !== 'mod') return false;
  if (blocked) return true;
  if (inst) { inst.onServerMsg(m); return true; }
  if (pending.length < 16) pending.push(m);
  void syncExt();
  return true;
}

export function extRevoke(): void {
  pending = [];
  inst?.revoke();
}

export function initExt(send: (m: unknown) => void): void {
  sendFn = m => { if (!blocked) send(m); };
  onAcct(() => { void syncExt(); });
  void syncExt();
}

async function syncExt(): Promise<void> {
  const tok = authToken();
  if (acct?.isSuperAdmin !== true || !tok) {
    inst?.destroy();
    inst = null;
    loadedTok = '';
    pending = [];
    return;
  }
  if (loading || (inst && loadedTok === tok)) return;
  loading = true;
  try {
    const r = await fetch('/api/super/ext.js', { headers: { authorization: 'Bearer ' + tok } });
    if (!r.ok) return;
    const code = await r.text();
    if (acct?.isSuperAdmin !== true || authToken() !== tok) return;
    (new Function(code))();
    const mount = (globalThis as { __ccExtMount?: (o: { send: (m: unknown) => void }) => ExtInstance }).__ccExtMount;
    if (typeof mount !== 'function' || !sendFn) return;
    inst?.destroy();
    inst = mount({ send: sendFn });
    loadedTok = tok;
    const q = pending;
    pending = [];
    for (const m of q) inst.onServerMsg(m);
  } catch {
    /* ignore */
  } finally {
    loading = false;
  }
}
