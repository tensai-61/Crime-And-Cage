import WebSocket from 'ws';
import type { ServerMsg, ClientMsg } from '../src/shared/protocol.js';

/** Basliksiz test istemcisi. */
export class Bot {
  ws: WebSocket; msgs: ServerMsg[] = []; id = -1; token = ''; code = '';
  room: Extract<ServerMsg, { t: 'room' }> | null = null;
  role: Extract<ServerMsg, { t: 'role' }> | null = null;
  roleMsgs = 0; snaps: Extract<ServerMsg, { t: 'snap' }>[] = []; errors: Extract<ServerMsg, { t: 'error' }>[] = [];
  loadMaps: Extract<ServerMsg, { t: 'loadMap' }>[] = [];
  autoLoad = true; seq = 0;
  private waiters: { pred: (m: ServerMsg) => boolean; ok: (m: ServerMsg) => void }[] = [];
  constructor(public url: string, public name: string, headers?: Record<string, string>) {
    this.ws = new WebSocket(url, headers ? { headers } : undefined);
    this.ws.on('message', d => this.onMsg(JSON.parse(d.toString())));
  }
  open() { return new Promise<void>((ok, no) => { if (this.ws.readyState === 1) ok(); this.ws.once('open', () => ok()); this.ws.once('error', no); }); }
  send(m: ClientMsg | Record<string, unknown>) { this.ws.send(JSON.stringify(m)); }
  private onMsg(m: ServerMsg) {
    this.msgs.push(m);
    if (m.t === 'joined') { this.id = m.you; this.token = m.token; this.code = m.code; }
    if (m.t === 'room') this.room = m;
    if (m.t === 'role') { this.role = m; this.roleMsgs++; }
    if (m.t === 'snap') { this.snaps.push(m); if (this.snaps.length > 50) this.snaps.shift(); }
    if (m.t === 'error') this.errors.push(m);
    if (m.t === 'loadMap') { this.loadMaps.push(m); if (this.autoLoad) this.send({ t: 'loaded', map: m.map }); }
    this.waiters = this.waiters.filter(w => { if (w.pred(m)) { w.ok(m); return false; } return true; });
  }
  wait<T extends ServerMsg = ServerMsg>(pred: (m: ServerMsg) => boolean, ms = 4000, what = 'mesaj'): Promise<T> {
    return new Promise((ok, no) => {
      const err = new Error(`${this.name}: zaman asimi (${what})`);
      const t = setTimeout(() => no(err), ms);
      this.waiters.push({ pred, ok: m => { clearTimeout(t); ok(m as T); } });
    });
  }
  waitRoom(pred: (r: Extract<ServerMsg, { t: 'room' }>) => boolean, ms = 4000, what = 'room') {
    if (this.room && pred(this.room)) return Promise.resolve(this.room);
    return this.wait<Extract<ServerMsg, { t: 'room' }>>(m => m.t === 'room' && pred(m), ms, what);
  }
  me() { return this.room?.players.find(p => p.id === this.id); }
  close() { this.ws.close(); }
}
