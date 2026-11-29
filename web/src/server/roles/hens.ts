// Tavuk rolleri (Faz B): Police, Saboteador, Ventilation Technician, Engineer (pasif, vent), Phenomenon, Adaptable.
import type { RoleHooks } from './index.js';
import { KILL_DIST, VENT_DIST, roleOpt } from '../../shared/constants.js';
import { VENTS } from '../../shared/map.js';
const fail = (message: string) => ({ ok: false as const, code: 'denied', message });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export const henHooks: Record<string, RoleHooks> = {
  /** Doctor: canli/olu paneli (ac/kapa); acikken pil azalir; her gorev pile baslangicin %25'ini ekler. */
  doctor: {
    ability(room, p, _t, action) {
      if (p.docOpenAt || action === 'close') { p.battery = room.batteryLeft(p); p.docOpenAt = 0; room.sendMe(p); return null; }
      if (room.batteryLeft(p) <= 0) return fail('Pil bitti.');
      p.docOpenAt = Date.now(); room.sendMe(p);
      return null;
    },
  },
  /** Angel: oldukten sonra yakindaki yasayan oyuncuya kalkan (15/30/45 sn, cd 30/45/60). */
  angel: {
    ability(room, p, target) {
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[2]) return fail('Çok uzak.');
      t.shieldUntil = Date.now() + roleOpt(room.settings, 'angel', 'shield') * 1000; t.shieldBy = p.id;
      p.abilityReadyAt = Date.now() + roleOpt(room.settings, 'angel', 'cd') * 1000;
      room.sendMe(p);
      p.send?.({ t: 'notice', key: 'notice.shieldGiven', p: { name: t.name } });
      return null;
    },
  },
  /** Police: bekleme yok. Horozu vurursa horoz olur; masumu vurursa vurulan olmez, polis olur + otomatik rapor + duyuru. */
  police: {
    ability(room, p, target) {
      if (p.vent >= 0) return fail('Ventteyken vuramazsın.');
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0) return fail('Geçersiz hedef.');
      if (dist(p, t) > KILL_DIST[room.settings.killDistance]) return fail('Çok uzak.');
      if (t.role === 'rooster') { room.killPlayer(t, 'shot', p.id); return null; }
      room.killPlayer(p, 'misfire', t.id);
      if (room.phase === 'playing') room.startMeeting(p, p.id, { key: 'notice.police', p: { police: p.name, target: t.name } });
      return null;
    },
  },
  /** Saboteador: suren sabotaji uzaktan onarir (Iletisim sirasinda kullanilamaz, genel kapida). */
  saboteador: {
    ability(room, p) {
      if (!room.fixAllSab()) return fail('Onarılacak sabotaj yok.');
      p.abilityReadyAt = Date.now() + roleOpt(room.settings, 'saboteador', 'cd') * 1000;
      room.sendMe(p);
      return null;
    },
  },
  /** Ventilation Technician: yakindaki (veya icinde oldugu) ventteki herkesi disari atar; vent bossa yetenek bosa gider. */
  ventTech: {
    ability(room, p) {
      const v = p.vent >= 0 ? VENTS[p.vent] : VENTS.find(v => dist(v, p) <= VENT_DIST);
      if (!v) return fail('Yakında vent yok.');
      for (const o of room.players.values()) if (o !== p && o.vent === v.id) room.leaveVent(o); // atilan Engineer ile horoz ayni gorunur
      p.abilityReadyAt = Date.now() + roleOpt(room.settings, 'ventTech', 'cleanCd') * 1000;
      room.sendMe(p);
      return null;
    },
  },
  /** Phenomenon: horozca oldurulunce horoz olmayan yasayanlar ve tum oluler oldugu yere ok gorur. */
  phenomenon: {
    afterKill(room, victim) {
      if (victim.kind !== 'phenomenon') return;
      const ms = roleOpt(room.settings, 'phenomenon', 'arrow') * 1000;
      for (const o of room.players.values()) if (o !== victim && (!o.alive || o.role !== 'rooster')) o.send?.({ t: 'arrow', x: victim.x, y: victim.y, ms });
    },
  },
  /** Adaptable: horoz oldurunce olmez, ceset birakmaz, rolsuz horoza doner; sadece horozlar ogrenir. */
  adaptable: {
    onKilled(room, victim) {
      victim.role = 'rooster'; victim.kind = 'rooster'; victim.vent = -1;
      victim.killReadyAt = Date.now() + room.settings.killCooldown * 1000;
      for (const o of room.players.values()) if (o.role === 'rooster') {
        room.roleMsgTo(o);
        o.send?.({ t: 'notice', key: o === victim ? 'notice.adaptedYou' : 'notice.adapted', p: { name: victim.name } });
        room.sendMe(o);
      }
      room.checkWin();
      return true;
    },
  },
};
