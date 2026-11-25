// Rol kaydi.
import type { RoleDef } from './types.js';
import { CREWMATE } from './crewmate.js';
import { IMPOSTOR } from './impostor.js';
import { DOCTOR } from './doctor.js';
import { PROFESSOR } from './professor.js';
import { SOULER } from './souler.js';
import { SHERIFF } from './sheriff.js';
export * from './types.js';
export const ROLE_REGISTRY = new Map<string, RoleDef>();
export function registerRole(r: RoleDef) { ROLE_REGISTRY.set(r.id, r); }
for (const r of [CREWMATE, IMPOSTOR, DOCTOR, PROFESSOR, SOULER, SHERIFF]) registerRole(r);
export const roleDef = (id: string | null | undefined) => ROLE_REGISTRY.get(id ?? '') ?? CREWMATE;
/** host ayariyla acilan ozel roller */
export const specialRoles = (team: 'crewmate' | 'impostor') => [...ROLE_REGISTRY.values()].filter(r => r.team === team && r.countKey);
