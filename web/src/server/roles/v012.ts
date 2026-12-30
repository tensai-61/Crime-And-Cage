// v0.1.2 (1) 13 yeni rol: Meerkat, Patrick Jane, Mirrorer, Sheriff, Phantom, Half Dead,
// Icemaker, Brainrotter, Der Schalldämpfer, Anti-Sheriff, Hacker, Zaljubljen, Chronos.
import type { RoleHooks } from './index.js';
import { KILL_DIST, roleOpt } from '../../shared/constants.js';
import { lineOfSight } from '../../shared/vision.js';
import {
  FREEZE_CD_MS, FREEZE_MS, GAMMA_CD_MS, GAMMA_MS, GAMMA_RANGE, HACK_CD_MS, HACK_MS,
  HALFDEAD_CD_MS, HALFDEAD_MS, OBSERVE_CD_MS, PHANTOM_CD_MS, PHANTOM_MS, POSSESS_MS,
  REWIND_CD_MS, SILENCE_CD_MS, XRAY_CD_MS, XRAY_MS,
} from '../../shared/v012.js';

const fail = (message: string) => ({ ok: false as const, code: 'denied', message });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
const opt = (room: { settings: any }, role: string, name: string, fallback: number) => {
  const v = roleOpt(room.settings, role, name);
  return (v > 0 ? v : fallback / 1000) * 1000;
};

export const v012Hooks: Record<string, RoleHooks> = {
  /** Meerkat: oldurulunce katil otomatik raporlamis sayilir (toplanti, katil cagiran). */
  meerkat: {
    afterKill(room, victim, killer) {
      if (victim.kind !== 'meerkat' || room.phase !== 'playing' || !killer.alive) return;
      room.startMeeting(killer, victim.id, { key: 'notice.meerkat', p: { name: killer.name } });
    },
  },
  /** Patrick Jane: yakindaki oyuncunun rolunu gorur. */
  patrickJane: {
    ability(room, p, target) {
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      p.abilityReadyAt = Date.now() + opt(room, 'patrickJane', 'cd', OBSERVE_CD_MS);
      p.send?.({ t: 'notice', key: 'notice.observe', p: { name: t.name, role: t.kind } });
      room.sendMe(p);
      return null;
    },
  },
  /** Mirrorer: oylamada kendisine gelen oylari sectigi oyuncuya yansitir (room.power). */
  mirrorer: {},
  /** Sheriff: kisa sure duvar/kapi/esya arkasini gorur. Silah yok. */
  sheriff: {
    ability(room, p) {
      const dur = opt(room, 'sheriff', 'dur', XRAY_MS);
      p.xrayUntil = Date.now() + dur;
      p.abilityReadyAt = Date.now() + dur + opt(room, 'sheriff', 'cd', XRAY_CD_MS);
      room.sendMe(p);
      return null;
    },
  },
  /** Phantom: Hide = hizlan + herkese gorunmez; Reveal = erken gorunur ol. */
  phantom: {
    ability(room, p, _t, action) {
      const now = Date.now();
      if (action === 'reveal') {
        if (!(p.invisUntil > now)) return fail('Gizli değilsin.');
        p.invisUntil = 0;
        p.abilityReadyAt = now + opt(room, 'phantom', 'cd', PHANTOM_CD_MS);
        room.sendMe(p);
        return null;
      }
      if (action !== undefined && action !== 'hide') return fail('Geçersiz.');
      const dur = opt(room, 'phantom', 'dur', PHANTOM_MS);
      p.invisUntil = now + dur;
      p.abilityReadyAt = now + dur + opt(room, 'phantom', 'cd', PHANTOM_CD_MS);
      room.sendMe(p);
      return null;
    },
  },
  /** Half Dead: kisa sure oldurulemez, gorunmez, duvardan gecer; sure bitince geri doner. */
  halfDead: {
    ability(room, p) {
      const dur = opt(room, 'halfDead', 'dur', HALFDEAD_MS);
      p.halfDeadUntil = Date.now() + dur;
      p.invisUntil = p.halfDeadUntil;
      p.abilityReadyAt = Date.now() + dur + opt(room, 'halfDead', 'cd', HALFDEAD_CD_MS);
      room.sendMe(p);
      return null;
    },
    onKilled(_room, victim) {
      return (victim.halfDeadUntil ?? 0) > Date.now();
    },
  },
  /** Icemaker: dondur (hareket yok, acik mavi). Ayni turda ayni hedefi ikinci kez dondurmek oldurur. */
  icemaker: {
    ability(room, p, target) {
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.role === 'rooster' || t.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      const n = (room.freezeHits.get(t.id) ?? 0) + 1;
      room.freezeHits.set(t.id, n);
      p.abilityReadyAt = Date.now() + opt(room, 'icemaker', 'cd', FREEZE_CD_MS);
      if (n >= 2) {
        t.freezeUntil = 0;
        p.x = t.x; p.y = t.y; p.inputs = []; p.send?.({ t: 'tp', x: p.x, y: p.y });
        room.tryKill(t, p, 'kill');
        room.sendMe(p); room.sendMe(t);
        return null;
      }
      t.freezeUntil = Date.now() + opt(room, 'icemaker', 'dur', FREEZE_MS);
      t.inputs = [];
      t.send?.({ t: 'notice', key: 'notice.frozen', p: {} });
      room.sendMe(p); room.sendMe(t);
      return null;
    },
    onMeeting(room) { room.freezeHits.clear(); },
  },
  /** Brainrotter: oldukten/atildiktan sonra bir oyuncunun zihnine girer; hareket, sabotaj, vent. */
  brainrotter: {
    ability(room, p, target) {
      if (p.alive) return fail('Sadece öldükten sonra.');
      if (room.possess && room.possess.by === p.id && room.possess.until > Date.now()) return fail('Zaten birinin zihnindesin.');
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive) return fail('Geçersiz hedef.');
      room.possess = { by: p.id, target: t.id, until: Date.now() + opt(room, 'brainrotter', 'dur', POSSESS_MS) };
      t.send?.({ t: 'notice', key: 'notice.possessed', p: {} });
      p.send?.({ t: 'notice', key: 'notice.possessing', p: { name: t.name } });
      room.sendMe(p); room.sendMe(t);
      return null;
    },
  },
  /** Der Schalldämpfer: hedefi bir tur ses + yazi sohbetinde susturur. */
  derSchalldampfer: {
    ability(room, p, target) {
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      t.muteUntil = Number.POSITIVE_INFINITY; // tur = sonraki toplantiya kadar
      p.abilityReadyAt = Date.now() + opt(room, 'derSchalldampfer', 'cd', SILENCE_CD_MS);
      t.send?.({ t: 'notice', key: 'notice.silenced', p: {} });
      room.sendMe(p); room.sendMe(t); room.sendVoice(true);
      return null;
    },
  },
  /** Anti-Sheriff: yakinda duvar arkasinda oyuncu var mi bakar. Silah yok. */
  antiSheriff: {
    ability(room, p) {
      const now = Date.now();
      const near = [...room.players.values()].filter(o => o !== p && o.alive && o.vent < 0 && dist(p, o) <= GAMMA_RANGE);
      const hidden = near.filter(o => !lineOfSight(room.pm, p, o, room.doorBlocks));
      p.gammaUntil = now + opt(room, 'antiSheriff', 'dur', GAMMA_MS);
      p.abilityReadyAt = now + opt(room, 'antiSheriff', 'dur', GAMMA_MS) + opt(room, 'antiSheriff', 'cd', GAMMA_CD_MS);
      p.send?.({ t: 'notice', key: hidden.length ? 'notice.gammaYes' : 'notice.gammaNo', p: { n: String(hidden.length) } });
      room.sendMe(p);
      return null;
    },
  },
  /** Hacker: Hack (ekran yesil + kilit), Deaf (sagir + dilsiz), Reverse (WASD ters). */
  hacker: {
    ability(room, p, target, action) {
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0 || p.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      const now = Date.now(), dur = opt(room, 'hacker', 'dur', HACK_MS), cd = opt(room, 'hacker', 'cd', HACK_CD_MS);
      if (action === 'deaf') {
        if (now < p.cd2ReadyAt) return fail('Bekleme süresi dolmadı.');
        t.deafUntil = now + dur; t.muteUntil = Math.max(t.muteUntil ?? 0, now + dur);
        p.cd2ReadyAt = now + cd;
        t.send?.({ t: 'notice', key: 'notice.deaf', p: {} });
      } else if (action === 'reverse') {
        if (now < (p.cd3ReadyAt ?? 0)) return fail('Bekleme süresi dolmadı.');
        t.reverseUntil = now + dur;
        p.cd3ReadyAt = now + cd;
        t.send?.({ t: 'notice', key: 'notice.reversed', p: {} });
      } else if (action === undefined || action === 'hack') {
        if (now < p.abilityReadyAt) return fail('Bekleme süresi dolmadı.');
        t.hackUntil = now + dur; t.inputs = [];
        p.abilityReadyAt = now + cd;
        t.send?.({ t: 'notice', key: 'notice.hacked', p: {} });
      } else return fail('Geçersiz.');
      const set = room.hackHits.get(p.id) ?? new Set<number>(); room.hackHits.set(p.id, set); set.add(t.id);
      room.sendMe(p); room.sendMe(t); room.sendVoice(true);
      room.checkWin();
      return null;
    },
    chickWin(room, p) {
      if (!p.alive) return false;
      const set = room.hackHits.get(p.id); if (!set) return false;
      const others = [...room.players.values()].filter(o => o.alive && o !== p);
      return others.length > 0 && others.every(o => set.has(o.id));
    },
  },
  /** Zaljubljen: iki kisilik cift; kalan oyuncu sayisi cift sayisina (2) esitse kazanir. */
  zaljubljen: {
    chickWin(room, p) {
      if (!p.alive) return false;
      const pair = [...room.players.values()].filter(o => o.kind === 'zaljubljen' && o.alive);
      if (pair.length !== 2) return false;
      const left = [...room.players.values()].filter(o => o.alive).length;
      return left === pair.length;
    },
  },
  /** Chronos: haritadaki herkesi 3 sn onceki konumuna geri sarar. */
  chronos: {
    ability(room, p) {
      if (p.vent >= 0) return fail('Ventteyken olmaz.');
      room.rewindAll();
      p.count++;
      p.abilityReadyAt = Date.now() + opt(room, 'chronos', 'cd', REWIND_CD_MS);
      room.sendMe(p);
      return null;
    },
  },
};
