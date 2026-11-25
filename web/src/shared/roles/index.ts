// Rol kaydi.
import type { RoleDef, Side } from './types.js';
import { BASE_ROLES, HEN_ROLES, ROOSTER_ROLES, CHICK_ROLES } from './catalog.js';
export * from './types.js';
export const ROLE_REGISTRY = new Map<string, RoleDef>();
export function registerRole(r: RoleDef) { ROLE_REGISTRY.set(r.id, r); }
for (const r of [...BASE_ROLES, ...HEN_ROLES, ...ROOSTER_ROLES, ...CHICK_ROLES]) registerRole(r);
export const roleDef = (id: string | null | undefined) => ROLE_REGISTRY.get(id ?? '') ?? ROLE_REGISTRY.get('hen')!;
/** host ayariyla acilan (yazilmis) ozel roller */
export const specialRoles = (side: Side) => [...ROLE_REGISTRY.values()].filter(r => r.side === side && !r.base && r.implemented);
export const baseRoleOf = (side: Side) => (side === 'rooster' ? 'rooster' : 'hen');
