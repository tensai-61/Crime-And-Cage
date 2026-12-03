import type { ClientMsg, ServerMsg } from '../shared/protocol.js';

/** WebSocket + otomatik yeniden baglanma (oturum jetonu ile 'resume'). */
export class Net {
  ws: WebSocket | null = null;
  session: { code: string; token: string } | null = null;
  onMsg: (m: ServerMsg) => void = () => {};
  onStatus: (s: 'open' | 'lost' | 'gone') => void = () => {};
  private queue: ClientMsg[] = [];
  private tries = 0;
  private wanted = false;
  private retryTimer = 0;
  rtt = 0;
  /** Antrenman: sunucusuz yerel oyun (LocalGame). Doluyken tum mesajlar ona gider, oturum kaydedilmez. */
  local: { receive(m: ClientMsg): void; stop(): void } | null = null;

  constructor() {
    try { const s = sessionStorage.getItem('uu-session'); if (s) this.session = JSON.parse(s); } catch { /* yok */ }
  }
  url() { return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`; }

  connect() {
    if (this.local) return;
    this.wanted = true;
    if (this.ws && this.ws.readyState <= 1) return;
    const ws = new WebSocket(this.url());
    this.ws = ws;
    ws.onopen = () => {
      this.tries = 0;
      if (this.session) ws.send(JSON.stringify({ t: 'resume', ...this.session }));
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
      if (this.ws !== ws) return;
      this.ws = null;
      if (!this.wanted || !this.session) return;
      this.onStatus('lost');
      if (this.tries++ > 12) { this.saveSession(null); this.onStatus('gone'); return; }
      this.retryTimer = window.setTimeout(() => this.connect(), Math.min(4000, 300 * 2 ** this.tries));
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
    else if (m.t !== 'input') { this.queue.push(m); this.connect(); }
  }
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
