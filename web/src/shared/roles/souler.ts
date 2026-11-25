import type { RoleDef } from './types.js';
/** Impostor: ilk atilista rastgele bir Crewmate'in ruhunu alir, onun gorunumuyle devam eder. */
export const SOULER: RoleDef = {
  id: 'souler', team: 'impostor', name: 'Souler', desc: 'İlk atılışında bir Crewmate’in yerine geçersin.', countKey: 'roleSouler', normalKill: true, speed: 1,
};
