// Ortak test yardimcilari: oyun kur, BFS ile yuru.
import { Bot } from './bot.js';
import { MAPS, walkable } from '../src/shared/map.js';
export const bots: Bot[] = [];
let url = '';
export const setUrl = (u: string) => { url = u; };
export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
export async function game(n: number, prefix: string, settings: Record<string, number | boolean>, lobbyOnly = false) {
  const host = new Bot(url, prefix + 0); bots.push(host); await host.open();
  host.send({ t: 'create', name: host.name }); await host.wait(m => m.t === 'joined');
  const list = [host];
  for (let i = 1; i < n; i++) {
    const b = new Bot(url, prefix + i); bots.push(b); await b.open();
    b.send({ t: 'join', name: b.name, code: host.code }); await b.wait(m => m.t === 'joined'); list.push(b);
  }
  if (lobbyOnly) return { host, list, imp: [] as Bot[], crew: [] as Bot[] };
  for (const [key, value] of Object.entries({ playerSpeed: 2, discussionTime: 0, votingTime: 0, emergencyCooldown: 0, ...settings })) host.send({ t: 'setting', key, value });
  await sleep(150);
  host.send({ t: 'start' });
  await Promise.all(list.map(b => b.wait(m => m.t === 'phase' && m.phase === 'playing', 5000, 'playing')));
  for (const b of list) b.snaps.length = 0;
  await Promise.all(list.map(b => b.wait(m => m.t === 'snap')));
  const imp = list.filter(b => b.role!.role === 'rooster'), crew = list.filter(b => b.role!.role === 'hen');
  return { host, list, imp, crew };
}
export const lastMsg = <T extends string>(b: Bot, t: T) => [...b.msgs].reverse().find(m => m.t === t) as any;
export function pos(b: Bot) { const s = b.snaps.at(-1)!.players.find(p => p.id === b.id)!; return { x: s.x, y: s.y }; }
/** 50 birimlik izgarada BFS ile yol bul, adim adim yuru (sunucu yetkili). */
export function path(from: { x: number; y: number }, to: { x: number; y: number }) {
  const G = 50, m = MAPS.skeld, k = (x: number, y: number) => `${x},${y}`;
  // sinirda duran hucreler (yuvarlama ile sikisma) yerine payli hucreler
  const okc = (x: number, y: number) => walkable(m, x, y) && walkable(m, x + 3, y) && walkable(m, x - 3, y) && walkable(m, x, y + 3) && walkable(m, x, y - 3);
  const snap = (p: { x: number; y: number }) => { const x = Math.round(p.x / G) * G, y = Math.round(p.y / G) * G;
    for (let r = 0; r < 6; r++) for (const [dx, dy] of [[0, 0], [G, 0], [-G, 0], [0, G], [0, -G], [G, G], [-G, -G], [G, -G], [-G, G]]) if (okc(x + dx * r, y + dy * r)) return [x + dx * r, y + dy * r];
    return [x, y]; };
  const [sx, sy] = snap(from), [gx, gy] = snap(to);
  const prev = new Map<string, string | null>([[k(sx, sy), null]]); const q = [[sx, sy]];
  for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; if (x === gx && y === gy) break;
    for (const [dx, dy] of [[G, 0], [-G, 0], [0, G], [0, -G]]) { const nx = x + dx, ny = y + dy, nk = k(nx, ny);
      if (!prev.has(nk) && okc(nx, ny)) { prev.set(nk, k(x, y)); q.push([nx, ny]); } } }
  const out: { x: number; y: number }[] = []; let c: string | null | undefined = k(gx, gy);
  while (c) { const [x, y] = c.split(',').map(Number); out.unshift({ x, y }); c = prev.get(c); }
  out.push(to);
  return out;
}
export async function walkTo(b: Bot, to: { x: number; y: number }, within = 30, ghost = false) {
  const pts = ghost ? [to] : path(pos(b), to);
  const t0 = Date.now();
  for (const wp of pts) {
    const tol = wp === to ? within : 40;
    for (;;) {
      if (Date.now() - t0 > 40000) throw new Error(`${b.name} yuruyemedi ${JSON.stringify(pos(b))} -> ${JSON.stringify(wp)} hedef ${JSON.stringify(to)} snaps=${b.snaps.length} ack=${b.snaps.at(-1)?.players.find(p => p.id === b.id)?.ack} seq=${b.seq}`);
      const p = pos(b), dx = wp.x - p.x, dy = wp.y - p.y, d = Math.hypot(dx, dy);
      if (d <= tol) break;
      // her taze anlik goruntude 2 girdi (sunucu 2 tikte bir gonderir) -> eski konumla salinim olmaz
      const s = Math.min(1, d / 2 / 54);
      for (let i = 0; i < 2; i++) b.send({ t: 'input', seq: ++b.seq, mx: dx / d * s, my: dy / d * s });
      const want = b.seq;
      await b.wait(m => m.t === 'snap' && (m.players.find(p => p.id === b.id)?.ack ?? 0) >= want, 2000, 'snap');
    }
  }
  await sleep(150);
}
export const err = (b: Bot) => b.wait<any>(m => m.t === 'error', 2000, 'hata');
