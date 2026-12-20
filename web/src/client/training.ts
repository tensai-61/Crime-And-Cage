// Antrenman (Oyna > Antrenman): tek oyuncu + botlar, internet gerekmez. Sunucunun Room/kurallari tarayicida
// calisir (src/server/local.ts); web ve exe ayni kodu kullanir.
import { LocalGame } from '../server/local.js';
import type { Net } from './net.js';
import type { ClientMsg } from '../shared/protocol.js';
import { acct } from './account.js';

export function startTraining(net: Net, join: ClientMsg) {
  if (net.local) { net.local.receive({ t: 'leave' } as ClientMsg); net.local.stop(); net.local = null; }
  net.saveSession(null);
  const bots = (join as unknown as { bots?: unknown }).bots; // v0.0.5 (3): Ayarlar > Antrenman oyuncu sayisi (LocalGame sinirlar)
  const g = new LocalGame(m => { const c = JSON.parse(JSON.stringify(m)); setTimeout(() => net.deliverLocal(c), 0); }, { bots: typeof bots === 'number' ? bots : undefined, admin: acct?.admin === true || acct?.isAdmin === true, superAdmin: acct?.isSuperAdmin === true });
  net.local = g;
  net.send(join);
  return g;
}
