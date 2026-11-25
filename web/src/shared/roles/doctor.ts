import type { RoleDef } from './types.js';
/** Impostor: normal oldurme yok; uzaktan kalp krizi (10 sn sonra olum, Profesor kurtarabilir). */
export const DOCTOR: RoleDef = {
  id: 'doctor', team: 'impostor', name: 'Doktor', desc: 'Uzaktan kalp krizi geçirt. Normal öldüremezsin.', countKey: 'roleDoctor',
  normalKill: false, ability: { id: 'heart', icon: 'heart', label: 'Kriz' }, speed: 1,
};
