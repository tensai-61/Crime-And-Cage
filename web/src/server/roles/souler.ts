import type { RoleHooks } from './index.js';

/**
 * Souler: ilk atilista hayatta kalir. Rastgele yasayan bir Crewmate olur (cesedi kalmaz) ve Souler
 * kalici olarak onun adini/rengini alir; kurban Souler'in eski gorunumuyle olu listesine gecer
 * (yani herkes "atilan kisi oldu" gorur, ama oyun Souler'le devam eder). Ikinci atilis = tamamen olum.
 * Serif vurursa veya baska yolla olurse yetenek kullanilmaz. Yasayan Crewmate yoksa normal olur.
 */
export const soulerHooks: RoleHooks = {
  onEject(room, p) {
    if (p.soulUsed) return false;
    const crew = [...room.players.values()].filter(o => o.alive && o.role === 'antivirus');
    if (!crew.length) return false;
    const v = crew[Math.floor(room.rand() * crew.length)];
    p.soulUsed = true;
    [p.name, v.name] = [v.name, p.name];
    [p.color, v.color] = [v.color, p.color];
    v.alive = false; v.publicDead = true; v.heartUntil = 0;
    v.send?.({ t: 'soulTaken' });
    room.sendMe(v);
    return true;
  },
};
