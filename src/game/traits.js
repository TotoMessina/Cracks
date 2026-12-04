/**
 * Unlockable career traits ("ADN de jugador").
 * A player can earn up to 3 active traits based on career milestones.
 */

export const MAX_TRAITS = 3;

export const TRAITS = {
  rey_clasico: {
    id: 'rey_clasico',
    name: 'Rey del Clásico',
    icon: '👑',
    desc: '+5% en minijuegos de clásicos y mayor peso en el Balón de Oro.',
    condition: 'Ganar 3 clásicos en partidos clave',
  },
  animal_finales: {
    id: 'animal_finales',
    name: 'Animal de Finales',
    icon: '🏆',
    desc: '+5% en todas las finales de club y Selección.',
    condition: 'Ganar 3 finales jugadas',
  },
  francotirador: {
    id: 'francotirador',
    name: 'Francotirador',
    icon: '🎯',
    desc: '+2 poder ofensivo en temporada y +4% en penales y tiros libres.',
    condition: 'Superar 75 goles o alcanzar 90+ en Definición/Pegada',
  },
  manos_acero: {
    id: 'manos_acero',
    name: 'Manos de Acero',
    icon: '🧤',
    desc: '+3 poder de equipo para arqueros y +4% en atajadas y salidas.',
    condition: 'Superar 45 vallas invictas o alcanzar 90+ en Reflejos/Salida',
  },
  muralla: {
    id: 'muralla',
    name: 'Muralla',
    icon: '🧱',
    desc: '+3 poder defensivo y +4% en cruces 1v1 y cabezazos.',
    condition: 'Exclusivo defensor: superar 45 vallas invictas o 90+ en Marca/Cruce',
  },
  caudillo: {
    id: 'caudillo',
    name: 'Caudillo',
    icon: '🔥',
    desc: '+3 poder de equipo en liga/copas y vestuario más estable.',
    condition: 'Alcanzar 85+ vestuario y 80+ liderazgo/mando (o ser Capitán)',
  },
  trotamundos: {
    id: 'trotamundos',
    name: 'Trotamundos',
    icon: '🌎',
    desc: '+15% de éxito al negociar contratos y +2 de fama anual.',
    condition: 'Jugar en al menos 3 países/ligas distintas',
  },
};

export const hasTrait = (player, traitId) => (player?.traits || []).includes(traitId);

export function traitFinalBonus(player) {
  return hasTrait(player, 'animal_finales') ? 5 : 0;
}

export function traitClasicoBonus(player) {
  return hasTrait(player, 'rey_clasico') ? 5 : 0;
}

export function traitMinigameBonus(player, minigameType) {
  if (hasTrait(player, 'francotirador') && (minigameType === 'penalty' || minigameType === 'freekick')) {
    return 4;
  }
  if (hasTrait(player, 'manos_acero') && (minigameType === 'goalkeeper' || minigameType === 'crossclaim')) {
    return 4;
  }
  if (hasTrait(player, 'muralla') && (minigameType === 'tackle' || minigameType === 'header')) {
    return 4;
  }
  return 0;
}

export function traitTeamPowerBonus(player) {
  let bonus = 0;
  if (hasTrait(player, 'caudillo')) bonus += 3;
  if (hasTrait(player, 'francotirador')) bonus += 2;
  if (hasTrait(player, 'manos_acero')) bonus += 3;
  if (hasTrait(player, 'muralla')) bonus += 3;
  return bonus;
}

export function traitNegotiationBonus(player) {
  return hasTrait(player, 'trotamundos') ? 0.15 : 0;
}

/** Check which new traits qualify right now without exceeding MAX_TRAITS. */
export function evaluateTraitUnlocks(player) {
  const current = [...(player?.traits || [])];
  if (current.length >= MAX_TRAITS) return { traits: current, unlocked: [] };

  const stats = player?.stats || {};
  const isGk = player?.position === 'arquero';
  const isDef = player?.position === 'defensor';
  const distinctClubs = new Set((player?.clubHistory || []).map(h => h.clubId));
  if (player?.currentClub?.id) distinctClubs.add(player.currentClub.id);

  const checks = [
    ['rey_clasico', (player?.clasicosWon || 0) >= 3],
    ['animal_finales', (player?.finalsRecord?.won || 0) >= 3],
    ['francotirador', !isGk && !isDef && ((player?.totalGoals || 0) >= 75 || (stats.definicion || 0) >= 90 || (stats.pegada || 0) >= 90)],
    ['manos_acero', isGk && ((player?.totalCleanSheets || 0) >= 45 || (stats.reflejos || 0) >= 90 || (stats.salida || 0) >= 90)],
    ['muralla', isDef && ((player?.totalCleanSheets || 0) >= 45 || (stats.marca || 0) >= 90 || (stats.cruce || 0) >= 90)],
    ['caudillo', Boolean(player?.isClubCaptain) || ((player?.lockerRoomChemistry || 0) >= 85 && ((stats.liderazgo || 0) >= 80 || (stats.mando || 0) >= 80))],
    ['trotamundos', distinctClubs.size >= 3],
  ];

  const unlocked = [];
  for (const [id, met] of checks) {
    if (current.length >= MAX_TRAITS) break;
    if (met && !current.includes(id)) {
      current.push(id);
      unlocked.push(TRAITS[id]);
    }
  }
  return { traits: current, unlocked };
}
