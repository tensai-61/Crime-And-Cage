// Rol cercevesi. Yeni rol = bir RoleDef + registerRole (+ gerekirse src/server/roles/ altinda davranis kancalari).
export type Side = 'hen' | 'rooster' | 'chick';
export interface SideDef { id: Side; color: string; neutral?: boolean }
/** Taraflar: Tavuk (iyi), Horoz (kotu), Civciv (tarafsiz; her civciv tek basina kazanir). Adlar dil dosyasinda: side.<id>. */
export const SIDES: Record<Side, SideDef> = {
  hen: { id: 'hen', color: '#1A00B0' },
  rooster: { id: 'rooster', color: '#8B0000' },
  chick: { id: 'chick', color: '#D4A017', neutral: true },
};
export interface RoleDef {
  id: string; side: Side;
  /** temel rol (Tavuk/Horoz): host ayari yok */
  base?: boolean;
  /** lobide secilebilir mi (davranisi yazilmis roller) */
  implemented: boolean;
  /** pasif: dugmesi yok (Phenomenon, Adaptable, Souler) */
  passive?: boolean;
  normalKill: boolean;
  /** yetenek dugmesi; ikon = manifest'te role.<id> */
  ability?: { id: string; icon: string };
  speed: number;
  /** host adet ust siniri */
  maxCount: number;
  /** role ozel host ayarlari: rs_<rol>_<ad>; secenek listesi (0 = sinirsiz), varsayilan indeks */
  settings?: { name: string; values: number[]; def: number; unit?: 's' | '%' | 'n' }[];
  /** tavuk/civciv rolu vent kullanabilir mi (Engineer, Ventilation Technician) */
  vent?: boolean;
  /** v0.0.6 (3): toplanti yetenegi (Judge 'Hukum', Impatient 'Atla'); oyun ici dugmesi yok */
  meeting?: boolean;
}
