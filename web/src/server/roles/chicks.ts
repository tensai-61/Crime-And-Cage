// Civciv rolleri (Faz D): Psychopath, Symbiote, Faker. Her civciv kendi kosulunu tamamlarsa tek basina kazanir (chickWin).
import type { RoleHooks } from './index.js';
import { KILL_DIST, REPORT_DIST, roleOpt } from '../../shared/constants.js';
import { MAPS } from '../../shared/map.js';
import { canReportBody } from '../../shared/rules.js';
const fail = (message: string) => ({ ok: false as const, code: 'denied', message });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const SLOW_MUL = 0.85, BLIND_VISION = 0.2, BLIND_MS = 5000, SLOW_MS = 10000, FAKER_GOAL = 10, FAKE_BODY_CD_MS = 30000, SICK_CD_MS = 5000;

export const chickHooks: Record<string, RoleHooks> = {
  /** v0.0.6 (3) Joker: vent + kill (Room.kill / Room.vent; kill bekleme = normal x3). Oylamada atilirsa aninda tek basina kazanir. */
  joker: {
    onEject(_room, p) { p.ejectWin = true; return false; },
    chickWin(_room, p) { return p.ejectWin; },
  },
  /** Psychopath: korluk (cd 20/30/45) ve %15 yavaslatma (cd 15/20/30); oylamayla atilirsa kazanir. */
  psychopath: {
    ability(room, p, target, action) {
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0 || p.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      if (action === 'slow') {
        if (Date.now() < p.cd2ReadyAt) return fail('Bekleme süresi dolmadı.');
        t.slowUntil = Date.now() + SLOW_MS; t.slowPct = 15; p.cd2ReadyAt = Date.now() + roleOpt(room.settings, 'psychopath', 'slowCd') * 1000;
      } else {
        t.blindUntil = Date.now() + BLIND_MS; p.abilityReadyAt = Date.now() + roleOpt(room.settings, 'psychopath', 'blindCd') * 1000;
      }
      room.sendMe(t); room.sendMe(p);
      return null;
    },
    onEject(_room, p) { p.ejectWin = true; return false; },
    chickWin(_room, p) { return p.ejectWin; },
  },
  /** Symbiote: "Hastala" (cd 5 sn), fark edilmez; ayni turda yasayan herkes hastaysa kazanir; toplanti sifirlar; atilirsa kaybeder. */
  symbiote: {
    ability(room, p, target) {
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0 || p.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      const set = room.sick.get(p.id) ?? new Set<number>(); room.sick.set(p.id, set); set.add(t.id);
      p.abilityReadyAt = Date.now() + SICK_CD_MS;
      room.sendMe(p);
      room.checkWin();
      return null;
    },
    chickWin(room, p) {
      if (!p.alive) return false;
      const set = room.sick.get(p.id); if (!set) return false;
      const others = [...room.players.values()].filter(o => o.alive && o !== p);
      return others.length > 0 && others.every(o => set.has(o.id));
    },
  },
  /** v0.0.6 (2) Cannibal: 'Eat' (cd 15-45 sn) yakindaki yerdeki cesedi yer: ceset kaybolur, artik raporlanamaz.
   *  Host'un hedefi kadar (3/4/5) ceset yerse aninda tek basina kazanir. */
  cannibal: {
    ability(room, p) {
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      const b = room.bodies.find(b => b.by === undefined && canReportBody(MAPS.skeld, p, b, REPORT_DIST));
      if (!b) return fail('Yakında ceset yok.');
      room.bodies = room.bodies.filter(x => x !== b);
      p.count++;
      p.abilityReadyAt = Date.now() + roleOpt(room.settings, 'cannibal', 'cd') * 1000;
      room.sendMe(p);
      room.checkWin();
      return null;
    },
    chickWin(room, p) { return p.count >= roleOpt(room.settings, 'cannibal', 'goal'); },
  },
  /** Faker: sahte ceset (cd 30 sn, yakinda bir oyuncunun gorunumunde); raporlayan sonraki tur %15 yavas; 10 yavaslatma = kazanir. */
  faker: {
    ability(room, p) {
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      const looks = [...room.players.values()].filter(o => o !== p && o.alive);
      if (!looks.length) return fail('Olmaz.');
      const look = looks[Math.floor(room.rand() * looks.length)];
      if (room.bodies.some(b => dist(b, p) < REPORT_DIST / 2)) return fail('Burada zaten ceset var.');
      room.bodies.push({ id: look.id, x: p.x, y: p.y, bone: true, faker: p.id });
      p.abilityReadyAt = Date.now() + FAKE_BODY_CD_MS;
      room.sendMe(p);
      return null;
    },
    chickWin(_room, p) { return p.count >= FAKER_GOAL; },
  },
};
