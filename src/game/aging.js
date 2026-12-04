const AGING_PROFILES = {
  delantero: {
    reviewAge: 35, lastAge: 42, injuryAge: 31, marketDelay: 0, fitnessStat: 'potencia',
    wear: { potencia: 29, gambeta: 31, resistencia: 32 }, craft: { definicion: 38 }, veteranSkill: 'definicion',
  },
  enganche: {
    reviewAge: 36, lastAge: 43, injuryAge: 32, marketDelay: 1, fitnessStat: 'gambeta',
    wear: { gambeta: 30, resistencia: 32 }, craft: { pegada: 38, liderazgo: 41 }, veteranSkill: 'liderazgo',
  },
  defensor: {
    reviewAge: 36, lastAge: 44, injuryAge: 32, marketDelay: 1, fitnessStat: 'cruce',
    wear: { cruce: 30, resistencia: 32, juego_aereo: 33 }, craft: { marca: 38, liderazgo: 41 }, veteranSkill: 'marca',
  },
  arquero: {
    reviewAge: 38, lastAge: 46, injuryAge: 35, marketDelay: 4, fitnessStat: 'agilidad',
    wear: { agilidad: 33, reflejos: 35, resistencia: 36 }, craft: { salida: 41, mando: 43 }, veteranSkill: 'mando',
  },
};

export function getAgingProfile(position) {
  return AGING_PROFILES[position] || AGING_PROFILES.delantero;
}

export function careerLimitReason(player) {
  if (player.gameMode === 'ultra') return player.seasonsPlayed >= 2 ? 'ultra' : null;
  return player.age >= getAgingProfile(player.position).lastAge ? 'age' : null;
}

export function seasonParticipation(season) {
  if (!season) return 0;
  const schedule = (season.firstHalfCondition?.load.schedule.league || 0) + (season.condition?.load.schedule.league || 0);
  const scheduled = season.scheduledMatches || schedule || 38;
  const minutes = season.minutes ?? (season.matches || 0) * 75;
  return Math.min(1, minutes / (scheduled * 90));
}

export function veteranFitness(player) {
  const { fitnessStat } = getAgingProfile(player.position);
  const stamina = player.stats?.resistencia ?? 65;
  const mobility = player.stats?.[fitnessStat] ?? stamina;
  return stamina * 0.65 + mobility * 0.35 - (player.chronicInjury ? 4 : 0) - (player.recovery?.out || 0) * 0.8;
}

export function veteranAttributeChange(profile, stat, { age, active, support, rng = Math.random }) {
  const onset = profile.wear[stat];
  if (onset !== undefined) {
    const years = age - onset;
    if (years < 0) return 0;
    if (years < 2) return rng() < (support ? 0.3 : 0.65) ? -1 : 0;
    return years >= 4 && !support ? -2 : -1;
  }
  const decline = profile.craft[stat];
  if (decline === undefined) return 0;
  if (age >= decline) return rng() < (active ? 0.25 : 0.55) ? -1 : 0;
  return active && rng() < 0.35 ? 1 : 0;
}

export const RETIREMENT_TEXT = {
  ultra: 'Completaste las dos temporadas del Modo Ultra.',
  age: 'Llegaste al final de tu etapa profesional después de una carrera larga para tu puesto.',
  fitness: 'El desgaste y la falta de rodaje de las últimas temporadas llevaron al cierre de tu carrera.',
  market: 'Venció tu contrato y el mercado se cerró sin una oferta para seguir jugando.',
  voluntary: 'Elegiste cerrar tu carrera profesional.',
};
