import type { ClientMsg, ServerMsg } from '../shared/protocol.js';

/** v0.0.6: baglanti denemesi bekleme suresi (ms). Render ucretsiz sunucu uykudan ~30-60 sn'de uyanir: o sure boyunca
 *  "Sunucu uyanıyor / Bağlanıyor..." gosterilir ve sessizce tekrar denenir; sonunda gercek hata. Saf: testli. */
import { WAKE_BUDGET_MS, retryDelay } from '../shared/netretry.js';
export { WAKE_BUDGET_MS, retryDelay };
export type NetStatus = 'connecting' | 'open' | 'lost' | 'gone' | 'failed';

/** WebSocket + otomatik yeniden baglanma (oturum jetonu ile 'resume'). */
export class Net {
  ws: WebSocket | null = null;
  session: { code: string; token: string } | null = null;
  onMsg: (m: ServerMsg) => void = () => {};
  onStatus: (s: NetStatus) => void = () => {};
  getAuth: () => string = () => '';
  private queue: ClientMsg[] = [];
  private tries = 0;
  private wanted = false;
  private retryTimer = 0;
  private openTimer = 0;
  /** ilk baglanti (lobi kur/katil) icin denemelerin basladigi an; 0 = deneme yok */
  private firstAt = 0;
  rtt = 0;
  /** Antrenman: sunucusuz yerel oyun (LocalGame). Doluyken tum mesajlar ona gider, oturum kaydedilmez. */
  local: { receive(m: ClientMsg): void; stop(): void } | null = null;

  constructor() {
    try { const s = sessionStorage.getItem('uu-session'); if (s) this.session = JSON.parse(s); } catch { /* yok */ }
  }
  url() { return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`; }
  /** Sunucuyu uyandir (Render cold start): menude acilista ve lobi kur/katil oncesi. */
  wake() { try { void fetch('/healthz', { cache: 'no-store' }).catch(() => {}); } catch { /* yok */ } }

  connect() {
    if (this.local) return;
    this.wanted = true;
    if (this.ws && this.ws.readyState <= 1) return;
    clearTimeout(this.retryTimer);
    const ws = new WebSocket(this.url());
    this.ws = ws;
    if (!this.session && this.queue.length) { if (!this.firstAt) { this.firstAt = performance.now(); this.wake(); } this.onStatus('connecting'); }
    // uyuyan sunucuda soket asili kalabilir: 9 sn'de acilmazsa kapat ve yeniden dene
    clearTimeout(this.openTimer);
    this.openTimer = window.setTimeout(() => { if (this.ws === ws && ws.readyState === 0) ws.close(); }, 9000);
    ws.onopen = () => {
      clearTimeout(this.openTimer);
      this.tries = 0; this.firstAt = 0;
      if (this.session) { const auth = this.getAuth(); ws.send(JSON.stringify({ t: 'resume', ...this.session, ...(auth ? { auth } : {}) })); }
      for (const m of this.queue) ws.send(JSON.stringify(m));
      this.queue = [];
      this.onStatus('open');
    };
    ws.onmessage = e => {
      if (this.local) return;
      let m: ServerMsg; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'joined') this.saveSession({ code: m.code, token: m.token });
      if (m.t === 'pong') { this.rtt = performance.now() - m.at; return; }
      if (m.t === 'error' && m.code === 'bad_token') { this.saveSession(null); this.onStatus('gone'); }
      this.onMsg(m);
    };
    ws.onclose = () => {
      clearTimeout(this.openTimer);
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.wanted) return;
      if (!this.session) {
        // v0.0.6: lobi kur/katil bekliyor -> sunucu uyanana kadar tekrar dene, sonra gercek hata
        if (!this.queue.length) return;
        if (performance.now() - this.firstAt > WAKE_BUDGET_MS) { this.queue = []; this.firstAt = 0; this.tries = 0; this.onStatus('failed'); return; }
        this.onStatus('connecting');
        this.retryTimer = window.setTimeout(() => this.connect(), retryDelay(this.tries++));
        return;
      }
      this.onStatus('lost');
      if (this.tries++ > 12) { this.saveSession(null); this.onStatus('gone'); return; }
      this.retryTimer = window.setTimeout(() => this.connect(), retryDelay(this.tries));
    };
  }
  /** Yerel oyundan gelen mesaj (JSON kopyasi). */
  deliverLocal(m: ServerMsg) {
    if (!this.local) return;
    if (m.t === 'pong') { this.rtt = performance.now() - m.at; return; }
    this.onMsg(m);
  }
  send(m: ClientMsg) {
    if (this.local) { this.local.receive(m); if (m.t === 'leave') { this.local.stop(); this.local = null; } return; }
    if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(m));
    else if (m.t !== 'input') { if (m.t === 'create' || m.t === 'join' || m.t === 'local') this.queue = this.queue.filter(q => q.t !== 'create' && q.t !== 'join' && q.t !== 'local'); this.queue.push(m); this.connect(); }
  }
  /** Bekleyen baglanma denemesini iptal et (kullanici vazgecti). */
  cancel() { this.queue = []; this.firstAt = 0; this.tries = 0; clearTimeout(this.retryTimer); if (this.ws && this.ws.readyState === 0 && !this.session) { const w = this.ws; this.ws = null; w.close(); } }
  saveSession(s: { code: string; token: string } | null) {
    this.session = s;
    try { if (s) sessionStorage.setItem('uu-session', JSON.stringify(s)); else sessionStorage.removeItem('uu-session'); } catch { /* yok */ }
  }
  leave() {
    this.send({ t: 'leave' });
    this.saveSession(null);
    clearTimeout(this.retryTimer);
  }
}
