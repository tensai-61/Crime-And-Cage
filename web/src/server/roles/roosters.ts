// Horoz rolleri (Faz C): Ghost, Ninja, Gravedigger, Bomber.
import type { RoleHooks } from './index.js';
import { KILL_DIST, REPORT_DIST, roleOpt } from '../../shared/constants.js';
const fail = (message: string) => ({ ok: false as const, code: 'denied', message });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const BOMB_DELAY_MS = 1500;
export const NINJA_INVIS_MS = 5000, NINJA_CD_MS = 20000;

export const WITCH_SLOW_MS = 10000, WITCH_VISION_MS = 20000;

export const roosterHooks: Record<string, RoleHooks> = {
  /** v0.0.6 (2) Poisoner: normal kill yok, iki dugme (ortak kill bekleme suresi).
   *  'timed' = Timed Kill: hedef gizlice zehirlenir (yalniz Poisoner gorur), 5/10/15 sn sonra aniden olur; ceset KALIR.
   *  'poison' = Poison Kill: aninda olur; ceset 5/10/15/20 sn sonra eriyip kaybolur (sonra raporlanamaz).
   *  Toplantida Timed Kill sayaci durur, oyun donunce kalan sureden devam eder (Room.startMeeting / eject). */
  poisoner: {
    ability(room, p, target, action) {
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      if (action !== 'timed' && action !== 'poison') return fail('Geçersiz.');
      if (Date.now() < p.killReadyAt) return fail('Bekleme süresi dolmadı.');
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.role === 'rooster' || t.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      if (room.poison.has(t.id)) return fail('Zaten zehirli.');
      p.killReadyAt = Date.now() + room.killCdMs();
      if (action === 'timed') {
        if (!room.consumeShield(t, p)) room.poison.set(t.id, { by: p.id, at: Date.now() + roleOpt(room.settings, 'poisoner', 'timed') * 1000 });
        room.sendMe(p);
        return null;
      }
      p.x = t.x; p.y = t.y; p.inputs = []; p.send?.({ t: 'tp', x: p.x, y: p.y });
      if (room.tryKill(t, p, 'poison')) {
        const b = room.bodies.find(b => b.id === t.id && b.dissolveAt === undefined && b.faker === undefined);
        if (b) b.dissolveAt = Date.now() + roleOpt(room.settings, 'poisoner', 'dissolve') * 1000;
      }
      room.sendMe(p);
      return null;
    },
  },
  /** v0.0.6 (2) Witch: Scientist benzeri uzaktan panel (cd 10/20/30). 'blind' korluk (5/10 sn) ve 'slow' yavaslik (%15/20/25,
   *  10 sn) tavuk/civciv hedefe; 'vision' gorus artisi (%15/20/25, 20 sn) horoz arkadasina (kendine ve baska Witch'e degil). */
  witch: {
    ability(room, p, target, action) {
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive) return fail('Geçersiz hedef.');
      const now = Date.now();
      if (action === 'vision') {
        if (t.role !== 'rooster' || t.kind === 'witch') return fail('Görüş sadece Witch olmayan horoz arkadaşına verilir.');
        t.visionUntil = now + WITCH_VISION_MS; t.visionPct = roleOpt(room.settings, 'witch', 'vision');
      } else if (action === 'blind' || action === 'slow') {
        if (t.role === 'rooster') return fail('Horoz arkadaşına olmaz.');
        if (action === 'blind') t.blindUntil = now + roleOpt(room.settings, 'witch', 'blind') * 1000;
        else { t.slowUntil = now + WITCH_SLOW_MS; t.slowPct = roleOpt(room.settings, 'witch', 'slow'); }
      } else return fail('Geçersiz.');
      p.abilityReadyAt = now + roleOpt(room.settings, 'witch', 'cd') * 1000;
      room.sendMe(t); room.sendMe(p);
      return null;
    },
  },
  /** Ghost: gorunmezlik (sure 15/30, cd 5/15/30); gorunmezken 2x hiz, vent + kill; kill gorunmezligi bitirir. */
  ghost: {
    ability(room, p) {
      const dur = roleOpt(room.settings, 'ghost', 'dur') * 1000;
      p.invisUntil = Date.now() + dur;
      p.abilityReadyAt = Date.now() + dur + roleOpt(room.settings, 'ghost', 'cd') * 1000;
      room.sendMe(p);
      return null;
    },
  },
  /** Ninja: 5 sn gorunmezlik (cd 20 sn); kill coklu (2/3 kisi, room.kill icinde). Ileri atilma henuz yok. */
  ninja: {
    ability(room, p) {
      p.invisUntil = Date.now() + NINJA_INVIS_MS;
      p.abilityReadyAt = Date.now() + NINJA_CD_MS;
      room.sendMe(p);
      return null;
    },
  },
  /** Gravedigger: kill + "Yok Et" (ceset kaybolur) + "Tasi" (ceset onu izler, baskalarina gorunmez; tekrar = birak). Ortak cd. */
  gravedigger: {
    ability(room, p, _t, action) {
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      if (action === 'drop' || (action === 'carry' && p.carry >= 0)) {
        const b = room.bodies.find(b => b.by === p.id); if (b) b.by = undefined;
        p.carry = -1; room.sendMe(p); return null;
      }
      if (Date.now() < p.killReadyAt) return fail('Bekleme süresi dolmadı.');
      const b = room.bodies.find(b => b.by === undefined && dist(b, p) <= REPORT_DIST);
      if (!b) return fail('Yakında ceset yok.');
      if (action === 'destroy') room.bodies = room.bodies.filter(x => x !== b);
      else if (action === 'carry') { b.by = p.id; p.carry = b.id; }
      else return fail('Geçersiz.');
      p.killReadyAt = Date.now() + room.killCdMs();
      room.sendMe(p);
      return null;
    },
  },
  /** Bomber: normal kill yok. Tavuk/civcive gizli bomba (aktif 1-3, cd 20/30/45/60); Explosion -> 1,5 sn sonra bombalilar olur. */
  bomber: {
    ability(room, p, target, action) {
      const set = room.bombs.get(p.id) ?? new Set<number>(); room.bombs.set(p.id, set);
      if (action === 'explode') {
        if (!set.size) return fail('Bomba yok.');
        const ids = [...set]; set.clear(); room.sendMe(p);
        room.later(() => {
          if (room.phase !== 'playing') return;
          for (const id of ids) { const v = room.players.get(id); if (v?.alive) room.killPlayer(v, 'bomb', p.id); }
        }, BOMB_DELAY_MS);
        return null;
      }
      if (Date.now() < p.abilityReadyAt) return fail('Bekleme süresi dolmadı.');
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || !t.alive || t.role === 'rooster' || t.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      if (set.size >= roleOpt(room.settings, 'bomber', 'bombs')) return fail('Aktif bomba sınırı dolu.');
      set.add(t.id);
      p.abilityReadyAt = Date.now() + roleOpt(room.settings, 'bomber', 'cd') * 1000;
      room.sendMe(p);
      return null;
    },
  },
};
