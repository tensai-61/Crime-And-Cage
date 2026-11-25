import type { RoleDef } from './types.js';
/** Crewmate: kriz uyarisini sadece o gorur; 10 sn icinde kurbana ulasip kurtarir. %25 yavas. */
export const PROFESSOR: RoleDef = {
  id: 'professor', team: 'antivirus', name: 'Profesör', desc: 'Kriz geçireni 10 sn içinde bul ve kurtar. Biraz yavaşsın.', countKey: 'roleProfessor',
  normalKill: false, ability: { id: 'save', icon: 'save', label: 'Kurtar' }, speed: 0.75,
};
