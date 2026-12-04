// Roguelike meta-progression ("Legado de Potrero"): persistent unlockables earned across retired careers.

export const LEGACY_UNLOCKS = {
  // Archetypes
  el_heredero: {
    id: 'el_heredero',
    kind: 'archetype',
    title: 'El Heredero',
    icon: '👑',
    cost: 30,
    desc: 'Arrancás tu carrera con +$50.000 en caja y +10 de fama inicial.',
  },
  pelota_parada: {
    id: 'pelota_parada',
    kind: 'archetype',
    title: 'Especialista en Pelota Parada',
    icon: '🎯',
    cost: 45,
    desc: 'Debutás con +8 de pegada (enganche) o +5 definición / +3 potencia (delantero).',
  },
  portero_libero: {
    id: 'portero_libero',
    kind: 'archetype',
    title: 'Portero Líbero',
    icon: '🧤',
    cost: 45,
    desc: 'Exclusivo arquero: empezás con +8 de salida y +2 de reflejos.',
  },
  // Challenges
  one_club: {
    id: 'one_club',
    kind: 'challenge',
    title: 'One Club Man',
    icon: '🏛️',
    cost: 60,
    desc: 'Desbloquea el desafío de conseguir tu estatua sin cambiar nunca de club (+350 Gloria).',
  },
  pentacampeon: {
    id: 'pentacampeon',
    kind: 'challenge',
    title: 'Pentacampeón',
    icon: '🏆',
    cost: 90,
    desc: 'Desbloquea el desafío de ganar las 5 grandes ligas europeas en una carrera (+500 Gloria).',
  },
  // Modifiers
  bench_warmer: {
    id: 'bench_warmer',
    kind: 'modifier',
    title: 'Eterno Suplente',
    icon: '🪑',
    cost: 35,
    desc: 'Arrancás con 40 de relación DT (cuesta jugar), pero tu gloria final vale ×1,25.',
  },
  solo_agent: {
    id: 'solo_agent',
    kind: 'modifier',
    title: 'Sin Representante',
    icon: '🤝',
    cost: 50,
    desc: '0% de comisión en tus contratos, pero sin ofertas de ligas extranjeras.',
  },
};

export const LEGACY_LIST = Object.values(LEGACY_UNLOCKS);

/** Legacy Points granted upon retiring a career based on its Glory score. */
export function legacyPointsFromGlory(gloryTotal = 0) {
  return Math.max(10, Math.round(Math.max(0, gloryTotal || 0) / 10));
}

export function isLegacyUnlocked(legacyState, unlockId) {
  return Boolean(unlockId && legacyState?.unlocked?.includes(unlockId));
}
