import type { RoleHooks } from './index.js';

/**
 * Souler (v0.0.6 yeniden duzen, Zeyd): olunce ya da atilinca ARTIK otomatik olarak kimsenin yerine gecmez.
 * Hayalet olunca ekranda "Soul" dugmesi cikar (SOUL_WINDOW_MS boyunca). Souler yakindaki (SOUL_RANGE) yasayan,
 * horoz olmayan bir oyuncunun yanina gidip dugmeye basarsa onun adini/rengini/kostumunu ve bedenini alir; hedef
 * Souler'in ruhuna (olu, Souler'in eski gorunumu) donusur. Dugmeye basilmazsa hicbir sey olmaz. Tek kullanim.
 * Mantik: Room.soul / Room.armSoul (server/room.ts), kurallar: shared/rules.ts.
 */
export const soulerHooks: RoleHooks = {};
