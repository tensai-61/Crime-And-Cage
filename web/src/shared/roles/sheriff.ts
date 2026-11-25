import type { RoleDef } from './types.js';
/** Crewmate: Impostor'u vurursa Impostor olur; masumu vurursa kendisi olur. */
export const SHERIFF: RoleDef = {
  id: 'sheriff', team: 'crewmate', name: 'Şerif', desc: 'Impostor’u vur. Masumu vurursan sen ölürsün.', countKey: 'roleSheriff',
  normalKill: false, ability: { id: 'shoot', icon: 'shoot', label: 'Vur' }, speed: 1,
};
