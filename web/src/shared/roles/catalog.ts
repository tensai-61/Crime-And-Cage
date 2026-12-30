// Brief'teki tum roller (Docs/crime-and-cage-brief.md). implemented=false olanlar lobide gorunmez, atanmaz.
import type { RoleDef } from './types.js';
/** v0.0.6 (2) Hata 5: host her ozel rolun ADEDINI artirabilir (eskiden hepsi 1'de kilitliydi). Taraf slotundan fazlasi
 *  secilirse assignKinds havuzdan rastgele dagitir (fazlalik sorun cikarmaz). */
export const ROLE_MAX: Record<RoleDef['side'], number> = { hen: 10, rooster: 4, chick: 3 };
const r = (id: string, side: RoleDef['side'], o: Partial<RoleDef> = {}): RoleDef =>
  ({ id, side, implemented: false, normalKill: side === 'rooster', speed: 1, maxCount: ROLE_MAX[side], ability: o.passive ? undefined : { id, icon: `role.${id}` }, ...o });
export const BASE_ROLES: RoleDef[] = [
  { id: 'hen', side: 'hen', base: true, implemented: true, normalKill: false, speed: 1, maxCount: 0 },
  { id: 'rooster', side: 'rooster', base: true, implemented: true, normalKill: true, speed: 1, maxCount: 0 },
  { id: 'polis', side: 'hen', implemented: false, normalKill: false, speed: 1, maxCount: 0 },
  { id: 'hirsiz', side: 'rooster', implemented: false, normalKill: false, speed: 1, maxCount: 0 },
];
const S = (name: string, values: number[], def: number, unit: 's' | '%' = 's') => ({ name, values, def, unit });
export const HEN_ROLES: RoleDef[] = [
  r('ventTech', 'hen', { implemented: true, vent: true, settings: [S('ventCd', [5, 10, 15, 20], 0), S('cleanCd', [10, 15, 20, 30], 0)] }),
  r('engineer', 'hen', { implemented: true, passive: true, vent: true, settings: [S('ventTime', [5, 10, 15, 30, 60, 0], 2)] }),
  r('doctor', 'hen', { implemented: true, settings: [S('battery', [10, 30, 60], 1)] }), // v0.0.8 (1): Security Guard (haritaya kamera koyar, panelden izler; kamera limiti 2-6, cd sabit 10 sn)
  r('securityGuard', 'hen', { implemented: true, settings: [S('max', [2, 3, 4, 5, 6], 2, 'n' as 's')] }),
  r('police', 'hen', { implemented: true }),
  r('phenomenon', 'hen', { passive: true, implemented: true, settings: [S('arrow', [3, 4, 5], 1)] }),
  r('saboteador', 'hen', { implemented: true, settings: [S('cd', [30, 45, 60], 0)] }),
  r('angel', 'hen', { implemented: true, settings: [S('shield', [15, 30, 45], 1), S('cd', [30, 45, 60], 1)] }), // v0.0.8 (1): Sherlock Holmes (cesette Research: katilin izleri 15/20/45 sn, yetisirse katili ogrenir, sure bitince otomatik rapor)
  r('sherlock', 'hen', { implemented: true, settings: [S('dur', [15, 20, 45], 1)] }),
  r('adaptable', 'hen', { passive: true, implemented: true }),
  // v0.0.6 (3) 2. Guncelleme: Judge (oylamada 'Hukum' ile oy verdigi kisiyi tarafi ne olursa olsun atar; kendisi oylamayla atilamaz)
  r('judge', 'hen', { implemented: true, passive: true, meeting: true, settings: [S('uses', [1, 2, 3], 0, 'n' as 's')] }),
  // v0.0.7 (1) 4. Buyuk Guncelleme: Photographer ('Take Photo' oyun ici fotograf; toplantida sohbete paylasir; kota 1/2/3)
  r('photographer', 'hen', { implemented: true, settings: [S('quota', [1, 2, 3], 0, 'n' as 's')] }),
  // Scout ('Scout' ile fark ettirmeden takip cihazi; takip 10/15/30/45 sn, bekleme 5/10/15/30 sn; ayak izleri yalniz Scout'a)
  r('scout', 'hen', { implemented: true, settings: [S('dur', [10, 15, 30, 45], 1), S('cd', [5, 10, 15, 30], 1)] }),
  // Captain (pasif: oylamada oyu 2/3/4 oy sayilir)
  r('captain', 'hen', { implemented: true, passive: true, settings: [S('votes', [2, 3, 4], 0, 'n' as 's')] }),
  // v0.1.2 (1): 13 yeni rol
  r('meerkat', 'hen', { implemented: true, passive: true }),
  r('patrickJane', 'hen', { implemented: true, settings: [S('cd', [15, 20, 30], 1)] }),
  r('mirrorer', 'hen', { implemented: true, meeting: true }),
  r('sheriff', 'hen', { implemented: true, settings: [S('dur', [3, 5, 8], 1), S('cd', [15, 20, 30], 1)] }),
  r('phantom', 'hen', { implemented: true, settings: [S('dur', [5, 8, 10], 0), S('cd', [15, 20, 30], 1)] }),
  r('halfDead', 'hen', { implemented: true, settings: [S('dur', [3, 5, 8], 1), S('cd', [20, 25, 30], 1)] }),
];
export const ROOSTER_ROLES: RoleDef[] = [
  r('bomber', 'rooster', { normalKill: false, implemented: true, settings: [S('bombs', [1, 2, 3], 0, 'n' as 's'), S('cd', [20, 30, 45, 60], 1)] }),
  r('ghost', 'rooster', { implemented: true, settings: [S('cd', [5, 15, 30], 1), S('dur', [15, 30], 0)] }),
  r('gravedigger', 'rooster', { implemented: true }),
  r('ninja', 'rooster', { implemented: true, settings: [S('multi', [2, 3], 0, 'n' as 's')] }),
  // v0.0.8 (1): Chameleon (Disguise: baskasinin gorunumu 5/10/15/30/60 sn ya da sinirsiz, bekleme 5/10/15/30 sn) ve Custodian (yeni vent; oyun basi 15, bekleme 15/30/45 sn)
  r('chameleon', 'rooster', { implemented: true, settings: [S('dur', [5, 10, 15, 30, 60, 0], 2), S('cd', [5, 10, 15, 30], 2)] }), r('souler', 'rooster', { passive: true, implemented: true }),
  r('custodian', 'rooster', { implemented: true, settings: [S('cd', [15, 30, 45], 1)] }),
  // v0.0.6 (2) 1. Guncelleme: Poisoner (iki ayri oldurme dugmesi: Timed Kill gecikmeli, ceset kalir; Poison Kill aninda, ceset erir)
  r('poisoner', 'rooster', { normalKill: false, implemented: true, settings: [S('timed', [5, 10, 15], 1), S('dissolve', [5, 10, 15, 20], 1)] }),
  // Witch: Scientist benzeri panel (uzaktan): korluk + yavaslik (tavuk/civcive), gorus artisi (horoz arkadasina; kendine/Witch'e degil)
  r('witch', 'rooster', { implemented: true, settings: [S('cd', [10, 20, 30], 0), S('blind', [5, 10], 0), S('slow', [15, 20, 25], 0, '%'), S('vision', [15, 20, 25], 0, '%')] }),
  // v0.0.6 (3) 2. Guncelleme: Impatient (toplantida oylamayi aninda atlatir; 'Impatient Skipped The Voting')
  r('impatient', 'rooster', { implemented: true, passive: true, meeting: true, settings: [S('uses', [1, 2, 3], 0, 'n' as 's')] }),
  // v0.0.6 (3) 3. Guncelleme: Arsonist (Place: gizli kibrit, cd 15 sn, tur basi 1/2; Fire: kibritlileri yakar, cd 30 sn; 7,5 sn icinde toplanti/rapor yoksa olurler)
  r('arsonist', 'rooster', { normalKill: false, implemented: true, settings: [S('matches', [1, 2], 0, 'n' as 's')] }),
  r('icemaker', 'rooster', { implemented: true, settings: [S('dur', [3, 5, 8], 1), S('cd', [10, 15, 20], 1)] }),
  r('brainrotter', 'rooster', { implemented: true, settings: [S('dur', [8, 10, 15], 1)] }),
  r('derSchalldampfer', 'rooster', { implemented: true, settings: [S('cd', [15, 20, 30], 1)] }),
  r('antiSheriff', 'rooster', { implemented: true, settings: [S('dur', [3, 5, 8], 1), S('cd', [15, 20, 30], 1)] }),
];
export const CHICK_ROLES: RoleDef[] = [
  r('psychopath', 'chick', { implemented: true, settings: [S('blindCd', [20, 30, 45], 0), S('slowCd', [15, 20, 30], 0)] }),
  r('symbiote', 'chick', { implemented: true }),
  r('faker', 'chick', { implemented: true }),
  // v0.0.6 (2) 1. Guncelleme: Cannibal (Eat ile yerdeki cesedi yer; ceset kaybolur, raporlanamaz; hedef sayida yerse kazanir)
  r('cannibal', 'chick', { implemented: true, settings: [S('cd', [15, 20, 25, 30, 35, 40, 45], 0), S('goal', [3, 4, 5], 0, 'n' as 's')] }),
  // v0.0.6 (3) 3. Guncelleme: Joker (vent + kill, kill bekleme = normal x3; oylamada atilirsa kazanir)
  r('joker', 'chick', { implemented: true, passive: true, vent: true, normalKill: true }),
  // v0.0.7 (1) 4. Buyuk Guncelleme: Assassin (oyun rastgele hedef verir; 3 dogru hedefi oldurunce kazanir; kill bekleme yok;
  // yanlis hedef = kendisi olur; tur basina en fazla 1 kill, ayni turda 2. kill denemesi = kendisi olur)
  r('assassin', 'chick', { implemented: true }),
  r('hacker', 'chick', { implemented: true, settings: [S('dur', [5, 8, 10], 1), S('cd', [15, 20, 30], 1)] }),
  r('zaljubljen', 'chick', { implemented: true, passive: true }),
  r('chronos', 'chick', { implemented: true, settings: [S('cd', [20, 30, 45], 1)] }),
];
