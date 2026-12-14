// v0.0.8 (1) son 4 rol: Security Guard + Sherlock Holmes (tavuk), Chameleon + Custodian (horoz). Durum ve kurallar room.ts'te (v0.0.8 bolumu).
import type { RoleHooks } from './index.js';
import { KILL_DIST } from '../../shared/constants.js';
const fail = (message: string) => ({ ok: false as const, code: 'denied', message });
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

export const v008Hooks: Record<string, RoleHooks> = {
  /** Security Guard: 'place' = bulundugu yere kamera (cd sabit 10 sn, host 2-6 limit, fazlasi en eskiyi siler); 'view'/'unview' = panel (sure siniri yok) */
  securityGuard: {
    ability(room, p, _t, action) {
      if (action === 'view') return room.guardView(p, true);
      if (action === 'unview') return room.guardView(p, false);
      if (p.vent >= 0) return fail('Ventteyken kamera koyamazsın.');
      if (Date.now() < p.abilityReadyAt) return fail('Bekleme süresi dolmadı.');
      return room.guardPlace(p);
    },
  },
  /** Sherlock Holmes: cesette Report yerine Research (bekleme yok) */
  sherlock: {
    ability(room, p) {
      if (p.vent >= 0) return fail('Şu an kullanamazsın.');
      return room.startResearch(p);
    },
  },
  /** Chameleon: yakindaki bir oyuncunun gorunumunu al (sure / bekleme host ayari) */
  chameleon: {
    ability(room, p, target) {
      const t = typeof target === 'number' ? room.players.get(target) : undefined;
      if (!t || t === p || !t.alive || t.vent >= 0) return fail('Geçersiz hedef.');
      if (p.vent >= 0) return fail('Ventteyken kılık değiştiremezsin.');
      if (dist(p, t) > KILL_DIST[2]) return fail('Çok uzak.');
      room.disguiseAs(p, t);
      return null;
    },
  },
  /** Custodian: bulundugu yurunebilir noktada yeni vent acar (en yakin vente baglanir) */
  custodian: {
    ability(room, p) {
      if (p.vent >= 0) return fail('Ventteyken vent açamazsın.');
      return room.addVent(p);
    },
  },
};
