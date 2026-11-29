// Brief'teki tum roller (Docs/crime-and-cage-brief.md). implemented=false olanlar lobide gorunmez, atanmaz.
import type { RoleDef } from './types.js';
const r = (id: string, side: RoleDef['side'], o: Partial<RoleDef> = {}): RoleDef =>
  ({ id, side, implemented: false, normalKill: side === 'rooster', speed: 1, maxCount: 1, ability: o.passive ? undefined : { id, icon: `role.${id}` }, ...o });
export const BASE_ROLES: RoleDef[] = [
  { id: 'hen', side: 'hen', base: true, implemented: true, normalKill: false, speed: 1, maxCount: 0 },
  { id: 'rooster', side: 'rooster', base: true, implemented: true, normalKill: true, speed: 1, maxCount: 0 },
];
const S = (name: string, values: number[], def: number, unit: 's' | '%' = 's') => ({ name, values, def, unit });
export const HEN_ROLES: RoleDef[] = [
  r('ventTech', 'hen', { implemented: true, vent: true, settings: [S('ventCd', [5, 10, 15, 20], 0), S('cleanCd', [10, 15, 20, 30], 0)] }),
  r('engineer', 'hen', { implemented: true, passive: true, vent: true, settings: [S('ventTime', [5, 10, 15, 30, 60, 0], 2)] }),
  r('doctor', 'hen', { implemented: true, settings: [S('battery', [10, 30, 60], 1)] }), r('securityGuard', 'hen'),
  r('police', 'hen', { implemented: true }),
  r('phenomenon', 'hen', { passive: true, implemented: true, settings: [S('arrow', [3, 4, 5], 1)] }),
  r('saboteador', 'hen', { implemented: true, settings: [S('cd', [30, 45, 60], 0)] }),
  r('angel', 'hen', { implemented: true, settings: [S('shield', [15, 30, 45], 1), S('cd', [30, 45, 60], 1)] }), r('sherlock', 'hen'),
  r('adaptable', 'hen', { passive: true, implemented: true }),
];
export const ROOSTER_ROLES: RoleDef[] = [
  r('bomber', 'rooster', { normalKill: false, implemented: true, settings: [S('bombs', [1, 2, 3], 0, 'n' as 's'), S('cd', [20, 30, 45, 60], 1)] }),
  r('ghost', 'rooster', { implemented: true, settings: [S('cd', [5, 15, 30], 1), S('dur', [15, 30], 0)] }),
  r('gravedigger', 'rooster', { implemented: true }),
  r('ninja', 'rooster', { implemented: true, settings: [S('multi', [2, 3], 0, 'n' as 's')] }),
  r('chameleon', 'rooster'), r('souler', 'rooster', { passive: true, implemented: true }), r('custodian', 'rooster'),
];
export const CHICK_ROLES: RoleDef[] = [
  r('psychopath', 'chick', { implemented: true, settings: [S('blindCd', [20, 30, 45], 0), S('slowCd', [15, 20, 30], 0)] }),
  r('symbiote', 'chick', { implemented: true }),
  r('faker', 'chick', { implemented: true }),
];
