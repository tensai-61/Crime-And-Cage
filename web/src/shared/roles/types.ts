// Rol tanimi: yeni rol = bu tipte bir dosya + roles/index.ts'de registerRole (+ gerekirse server/roles/ altinda davranis).
export type Team = 'antivirus' | 'virus' | 'bug';
export interface TeamDef { id: Team; name: string; color: string; neutral?: boolean }
/** Takim kaydi. Bug notr takimdir: kazanma kontrolleri onu hicbir tarafa saymaz; su an rolu yok ve atanmaz. */
export const TEAMS: Record<Team, TeamDef> = {
  virus: { id: 'virus', name: 'Virüs', color: '#ff3b3b' },
  antivirus: { id: 'antivirus', name: 'Anti-Virüs', color: '#6ff7ff' },
  bug: { id: 'bug', name: 'Bug', color: '#ffd34d', neutral: true },
};
export interface RoleDef {
  id: string; team: Team; name: string; desc: string;
  /** host ayari (0/1 adet); temel roller icin yok */
  countKey?: string;
  /** normal Impostor oldurme dugmesi */
  normalKill: boolean;
  /** ozel yetenek dugmesi */
  ability?: { id: string; icon: string; label: string };
  /** yasarken hiz carpani */
  speed: number;
}
