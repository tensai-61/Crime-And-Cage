// Antrenman botlari: Room'a normal oyuncu gibi eklenir, ayni kurallarla (Room metodlari) oynar.
// Basit sezgiler: tavuklar gorev yapar, ceset bulunca bildirir, kritik sabotaji onarir; horozlar tanik yokken
// oldurur, sabotaj verir, vent kullanir; toplantida supheye (cesede yakin gorulen) gore oy verir.
import { DT, KILL_DIST, REPORT_DIST, USE_DIST, VENT_DIST, BASE_VISION, MAX_PLAYERS } from '../shared/constants.js';
import { COS_ITEMS, DEFAULT_COS, type Cos } from '../shared/cosmetics.js';
import { MAPS } from '../shared/map.js';
import { stationById, stationsOf, taskPoints, taskGame } from '../shared/tasks.js';
import { taskDef } from '../shared/taskdefs.js';
import { sabFix, sabKinds, FIX_DIST } from '../shared/sabotage.js';
import { roleDef } from '../shared/roles/index.js';
import { lineOfSight } from '../shared/vision.js';
import { findPath, type Pt } from '../shared/botpath.js';
import { rampInput } from '../shared/charlook.js';
import type { ServerMsg } from '../shared/protocol.js';
import type { Player, Room } from './room.js';

export const BOT_NAMES = ['Pıtırcık', 'Mısır', 'Gıdgıd', 'Tüylü', 'Kıtır', 'Nohut', 'Fındık', 'Bulgur', 'Zeytin', 'Leblebi', 'Pamuk', 'Susam'];

interface Mind {
  id: number; seq: number; path: Pt[]; goal: string; goalAt: number;
  taskId: string | null; taskAt: number; idleUntil: number;
  pendingLoad: string | null; voteAt: number; ventOut: number;
  sus: Map<number, number>; seenBodies: Set<number>;
  lastX: number; lastY: number; stuck: number; v?: { x: number; y: number };
}
const d2 = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export class BotDriver {
  minds = new Map<number, Mind>();
  private pathAt = -1;
  /** test/hata ayiklama sayaclari */
  stats = { kills: 0, reports: 0, tasks: 0, votes: 0, sabotages: 0, vents: 0, fixes: 0 };
  constructor(public room: Room, private rng: () => number = Math.random) {}

  add(name: string, cos?: Cos): Player | null {
    let id = -1;
    const pick = (a: readonly string[]) => Math.floor(this.rng() * a.length);
    const c: Cos = cos ?? { ...DEFAULT_COS, hat: this.rng() < 0.5 ? pick(COS_ITEMS.hat) : 0, glasses: this.rng() < 0.3 ? pick(COS_ITEMS.glasses) : 0 };
    const res = this.room.addPlayer(name, m => this.onMsg(id, m), c);
    if (!res.ok) return null;
    id = res.player.id;
    this.minds.set(id, { id, seq: 0, path: [], goal: '', goalAt: 0, taskId: null, taskAt: 0, idleUntil: 0, pendingLoad: 'lobby', voteAt: 0, ventOut: 0,
      sus: new Map(), seenBodies: new Set(), lastX: res.player.x, lastY: res.player.y, stuck: 0 });
    return res.player;
  }
  isBot(id: number) { return this.minds.has(id); }
  /** Lobi bos kalmasin: hedef sayiya kadar bot ekle. */
  fill(total: number) {
    let i = 0;
    while (this.room.size < Math.min(total, MAX_PLAYERS) && i < 40) { const n = BOT_NAMES[i++ % BOT_NAMES.length]; this.add(n + (i > BOT_NAMES.length ? ` ${i}` : '')); }
  }

  private onMsg(id: number, m: ServerMsg) {
    const b = this.minds.get(id); if (!b) return;
    if (m.t === 'loadMap') { b.pendingLoad = m.map; b.path = []; b.goal = ''; b.taskId = null; b.seenBodies.clear(); }
    else if (m.t === 'tp') { b.path = []; }
    else if (m.t === 'phase') { b.voteAt = 0; b.path = []; b.goal = ''; b.taskId = null; b.idleUntil = 0; if (m.phase === 'playing') b.seenBodies = new Set(this.room.bodies.map(x => x.id)); }
  }

  /** Her sunucu adimindan once cagrilir. */
  step(now = Date.now()) {
    const r = this.room;
    for (const b of this.minds.values()) {
      const p = r.players.get(b.id); if (!p) { this.minds.delete(b.id); continue; }
      if (b.pendingLoad) { const mp = b.pendingLoad; b.pendingLoad = null; r.markLoaded(p, mp); }
      if (r.phase === 'meeting') { this.meeting(p, b, now); continue; }
      if (r.phase !== 'playing' || p.loaded !== 'skeld') continue;
      this.observe(p, b, now);
      if (p.role === 'rooster') this.rooster(p, b, now); else this.hen(p, b, now);
      this.move(p, b);
    }
  }

  private visible(p: Player, q: Pt) {
    const R = BASE_VISION * (p.role === 'rooster' ? this.room.settings.impostorVision : this.room.settings.crewVision);
    return d2(p, q) <= R && (!p.alive || lineOfSight(this.room.pm, p, q));
  }
  /** Yeni ceset gorulunce yanindakiler suphe alir (horoz gorulduyse cok). */
  private observe(p: Player, b: Mind, _now: number) {
    for (const body of this.room.bodies) {
      if (b.seenBodies.has(body.id) || !this.visible(p, body)) continue;
      b.seenBodies.add(body.id);
      if (p.role === 'rooster') continue;
      for (const o of this.room.players.values()) {
        if (o.id === p.id || !o.alive || o.id === body.id || !this.visible(p, o)) continue;
        const dd = d2(o, body); if (dd < 420) b.sus.set(o.id, (b.sus.get(o.id) ?? 0) + (dd < 200 ? 6 : 3));
      }
    }
  }
  private goTo(p: Player, b: Mind, goal: string, to: Pt, now: number, ttl = 4000) {
    if (b.goal === goal && b.path.length && now - b.goalAt < ttl) return;
    // v0.0.5 (2) P1: tikte (oda basina) en fazla BIR A* hesabi; digerleri bir sonraki tike kalir (eski yolda yurumeye devam)
    if (p.alive && this.pathAt === now) return;
    if (p.alive) this.pathAt = now;
    b.goal = goal; b.goalAt = now;
    b.path = p.alive ? findPath(this.room.pm, p, to) : [to];
  }
  private wander(p: Player, b: Mind, now: number) {
    if (b.goal.startsWith('w:')) {
      if (b.path.length) return;
      if (!b.idleUntil) { b.idleUntil = now + 1500 + this.rng() * 2500; return; } // varinca biraz oyalan (sahte gorev)
      if (now < b.idleUntil) return;
    }
    b.idleUntil = 0;
    const SS = stationsOf(this.room.playMap), s = SS[Math.floor(this.rng() * SS.length)];
    this.goTo(p, b, 'w:' + s.id, s, now);
  }

  private hen(p: Player, b: Mind, now: number) {
    const r = this.room;
    // 1) kritik/onarilabilir sabotaj: en yakin onarilmamis noktaya git
    if (p.alive && r.sab) {
      const pts = sabFix(r.pm, r.sab.kind).filter(f => !r.sab!.fixed.has(f.id));
      const f = pts.sort((a, c) => d2(p, a) - d2(p, c))[0];
      if (f) {
        if (d2(p, f) <= FIX_DIST - 30) { if (!r.fix(p, f.id)) this.stats.fixes++; b.path = []; return; }
        this.goTo(p, b, 'fix:' + f.id, f, now); return;
      }
    }
    // 2) gorulen ceset: yanina git ve bildir
    if (p.alive) {
      const body = r.bodies.find(x => x.by === undefined && this.visible(p, x));
      if (body) {
        if (d2(p, body) <= REPORT_DIST - 60) { if (!r.report(p)) this.stats.reports++; b.path = []; return; }
        this.goTo(p, b, 'body:' + body.id, body, now); return;
      }
    }
    // 3) gorevler (olu tavuklar da gorev yapar)
    if (b.taskId) {
      const st = stationById(b.taskId)!, tk = p.tasks.find(t => t.id === b.taskId);
      if (now >= b.taskAt) {
        const def = taskDef(taskGame(st, tk?.step ?? 0).game);
        if (!r.taskDone(p, b.taskId, def ? def.solve() : undefined)) this.stats.tasks++;
        b.taskId = null; b.idleUntil = now + 400;
      } else if (!taskPoints(st, tk?.step ?? 0).some(q => d2(p, q) <= USE_DIST)) b.taskId = null;
      return;
    }
    if (now < b.idleUntil) return;
    // v0.0.7 (1): cok adimli gorevlerde gecerli adimin en yakin noktasi (Mars Veri Aktarimi)
    const next = p.tasks.filter(t => !t.done).map(t => { const st = stationById(t.id); if (!st) return null; const pt = taskPoints(st, t.step ?? 0).sort((a, c) => d2(p, a) - d2(p, c))[0]; return pt ? { id: st.id, x: pt.x, y: pt.y, minMs: taskGame(st, t.step ?? 0).minMs } : null; }).filter((x): x is NonNullable<typeof x> => !!x).sort((a, c) => d2(p, a) - d2(p, c))[0];
    if (!next) { this.wander(p, b, now); return; }
    if (d2(p, next) <= USE_DIST - 50) {
      b.path = [];
      if (!r.taskStart(p, next.id)) { b.taskId = next.id; b.taskAt = now + next.minMs * r.timings.taskMinScale + 300 + this.rng() * 900; }
      else b.idleUntil = now + 500;
      return;
    }
    this.goTo(p, b, 't:' + next.id, next, now);
  }

  private rooster(p: Player, b: Mind, now: number) {
    const r = this.room, s = r.settings;
    if (!p.alive) { this.wander(p, b, now); return; }
    if (p.vent >= 0) {
      if (now >= b.ventOut) { r.vent(p, 'exit', null); b.path = []; b.goal = ''; }
      else if (this.rng() < 0.03) { const cur = this.room.pm.vents[p.vent]; const to = cur?.links[Math.floor(this.rng() * cur.links.length)]; if (to !== undefined) r.vent(p, 'move', to); }
      return;
    }
    // sabotaj: hazirsa ara sira
    if (!r.sab && now >= r.sabReadyAt && this.rng() < 0.0025) {
      const KS = sabKinds(r.pm), k = KS[Math.floor(this.rng() * KS.length)];
      if (!r.sabotage(p, k, null)) this.stats.sabotages++;
    }
    const canKill = roleDef(p.kind).normalKill && now >= p.killReadyAt;
    if (canKill) {
      const R = KILL_DIST[s.killDistance];
      const alive = [...r.players.values()].filter(o => o.alive && o.role !== 'rooster' && o.vent < 0);
      const witnesses = (t: Player) => alive.filter(o => o.id !== t.id && d2(o, t) < 520 && lineOfSight(this.room.pm, o, t)).length;
      const inRange = alive.filter(t => d2(p, t) <= R - 20 && lineOfSight(this.room.pm, p, t));
      const victim = inRange.find(t => witnesses(t) === 0);
      if (victim) {
        if (!r.kill(p, victim.id)) {
          this.stats.kills++;
          const v = this.room.pm.vents.find(v => d2(v, p) <= VENT_DIST + 120);
          if (v && d2(v, p) <= VENT_DIST && !r.vent(p, 'enter', null)) { this.stats.vents++; b.ventOut = now + 1200 + this.rng() * 1500; }
          else { b.goal = ''; b.path = []; b.idleUntil = 0; this.wander(p, b, now); }
        }
        return;
      }
      // yalniz bir hedef goruyorsa pesine dus
      const prey = alive.filter(t => this.visible(p, t) && witnesses(t) === 0).sort((a, c) => d2(p, a) - d2(p, c))[0];
      if (prey) { this.goTo(p, b, 'hunt:' + prey.id, prey, now, 600); return; }
    }
    // ara sira yakindaki vente gir
    const v = this.room.pm.vents.find(v => d2(v, p) <= VENT_DIST - 10);
    if (v && this.rng() < 0.004 && !r.vent(p, 'enter', null)) { this.stats.vents++; b.ventOut = now + 1500 + this.rng() * 2000; return; }
    this.wander(p, b, now);
  }

  private meeting(p: Player, b: Mind, now: number) {
    const m = this.room.meeting;
    if (!m || m.stage !== 'voting' || !p.alive || m.votes.has(p.id)) return;
    if (!b.voteAt) { b.voteAt = now + 900 + this.rng() * 3200; return; }
    if (now < b.voteAt) return;
    if (!this.room.vote(p, this.choose(p, b))) this.stats.votes++;
  }
  /** Oy sezgisi: tavuk = en suphelisi (esik ustu) yoksa gec; horoz = kalabaligi takip et / ara sira tavuga at. */
  choose(p: Player, b: Mind): number {
    const r = this.room, m = r.meeting!;
    const alive = [...r.players.values()].filter(o => o.alive && o.id !== p.id);
    const count = new Map<number, number>(); for (const t of m.votes.values()) if (t >= 0) count.set(t, (count.get(t) ?? 0) + 1);
    if (p.role === 'rooster') {
      const crowd = alive.filter(o => o.role !== 'rooster' && (count.get(o.id) ?? 0) > 0).sort((a, c) => (count.get(c.id) ?? 0) - (count.get(a.id) ?? 0))[0];
      if (crowd) return crowd.id;
      const hens = alive.filter(o => o.role !== 'rooster');
      return hens.length && this.rng() < 0.3 ? hens[Math.floor(this.rng() * hens.length)].id : -1;
    }
    let best = -1, bs = 0;
    for (const o of alive) { const sc = (b.sus.get(o.id) ?? 0) + (count.get(o.id) ?? 0) * 1.5; if (sc > bs) { bs = sc; best = o.id; } }
    return bs >= 3 ? best : -1;
  }

  private move(p: Player, b: Mind) {
    let mx = 0, my = 0;
    while (b.path.length) {
      const wp = b.path[0], dd = d2(p, wp);
      if (dd < (b.path.length === 1 ? 20 : 10)) { b.path.shift(); continue; } // v0.0.5: ara noktaya yakin gec (dar gecitler)
      const sc = Math.min(1, dd / 40); mx = (wp.x - p.x) / dd * sc; my = (wp.y - p.y) / dd * sc; break;
    }
    // v0.0.4: botlar da ayni hizlanma/yavaslama rampasini kullanir
    const v = rampInput(b.v ?? { x: 0, y: 0 }, { x: mx, y: my }, DT); b.v = Math.hypot(v.x, v.y) < 0.02 && !mx && !my ? { x: 0, y: 0 } : v; mx = b.v.x; my = b.v.y;
    if (mx || my) {
      const moved = Math.hypot(p.x - b.lastX, p.y - b.lastY);
      b.stuck = moved < 0.5 ? b.stuck + 1 : 0;
      if (b.stuck > 45) { b.stuck = 0; b.path = []; b.goal = ''; b.idleUntil = 0; } // takildi: yeniden planla
      b.seq = Math.max(b.seq, p.ack) + 1; this.room.input(p, b.seq, mx, my);
    }
    b.lastX = p.x; b.lastY = p.y;
    void DT;
  }
}
