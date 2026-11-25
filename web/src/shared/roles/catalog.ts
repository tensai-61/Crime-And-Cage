// Brief'teki tum roller (Docs/crime-and-cage-brief.md). implemented=false olanlar lobide gorunmez, atanmaz.
import type { RoleDef } from './types.js';
const r = (id: string, side: RoleDef['side'], o: Partial<RoleDef> = {}): RoleDef =>
  ({ id, side, implemented: false, normalKill: side === 'rooster', speed: 1, maxCount: 1, ability: o.passive ? undefined : { id, icon: `role.${id}` }, ...o });
export const BASE_ROLES: RoleDef[] = [
  { id: 'hen', side: 'hen', base: true, implemented: true, normalKill: false, speed: 1, maxCount: 0 },
  { id: 'rooster', side: 'rooster', base: true, implemented: true, normalKill: true, speed: 1, maxCount: 0 },
];
export const HEN_ROLES: RoleDef[] = [
  r('ventTech', 'hen'), r('engineer', 'hen'), r('doctor', 'hen'), r('securityGuard', 'hen'), r('police', 'hen'), r('phenomenon', 'hen', { passive: true }),
  r('saboteador', 'hen'), r('angel', 'hen'), r('sherlock', 'hen'), r('adaptable', 'hen', { passive: true }),
];
export const ROOSTER_ROLES: RoleDef[] = [
  r('bomber', 'rooster', { normalKill: false }), r('ghost', 'rooster'), r('gravedigger', 'rooster'), r('ninja', 'rooster'),
  r('chameleon', 'rooster'), r('souler', 'rooster', { passive: true, implemented: true }), r('custodian', 'rooster'),
];
export const CHICK_ROLES: RoleDef[] = [r('psychopath', 'chick'), r('symbiote', 'chick'), r('faker', 'chick')];
