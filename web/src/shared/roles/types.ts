// Rol tanimi: yeni rol = bu tipte bir dosya + roles/index.ts'de registerRole (+ gerekirse server/roles/ altinda davranis).
export type Team = 'crewmate' | 'impostor';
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
