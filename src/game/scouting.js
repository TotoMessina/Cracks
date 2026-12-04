import { getLeague } from '../data/clubs';
import { getAgent } from './agents';
import { hasModifier } from './challenges';
import { getClubPlayingTimeHint, getPlayerOverall } from './career';
import { COACH_STYLES, makeCoach, getClubSchemeFit } from './coach';
import { domesticCupName, estimatedQualification } from './competitions';
import { ballonLeagueProfile, seededRandom } from './rivals';
import { getClubObjective } from './world';

const ECONOMY_TIERS = [
  { id: 'fragile', label: 'Delicada', icon: '💸', desc: 'Economía exigida o en caída: riesgo de ventas forzosas.' },
  { id: 'tight', label: 'Ajustada', icon: '⚖️', desc: 'Presupuesto medido: depende de ventas o de entrar a copas.' },
  { id: 'healthy', label: 'Saludable', icon: '💵', desc: 'Cuentas ordenadas y margen para sostener el plantel.' },
  { id: 'solid', label: 'Sólida / Potente', icon: '🤑', desc: 'Caja fuerte: sostiene sueldos altos y refuerzos de peso.' },
];

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

/** How reliably your current agent (or lack of one) scouts a given destination club. */
export function getAgentScoutingProfile(player, club) {
  const soloNoAgent = hasModifier(player, 'solo_agent');
  const agent = getAgent(player);
  const isCurrentClub = Boolean(club && player?.currentClub?.id === club.id);
  const playerCountry = player?.currentClub ? getLeague(player.currentClub.league).country : player?.country;
  const clubCountry = club ? getLeague(club.league).country : playerCountry;
  const sameCountry = Boolean(playerCountry && clubCountry && playerCountry === clubCountry);

  let accuracy = 0.58;
  let marginPct = 18;
  let note = 'Informes básicos con margen de error.';

  if (soloNoAgent) {
    accuracy = 0.44;
    marginPct = 24;
    note = 'Sin representante: evaluás el club a ojo y podés errarle fuerte a finanzas o proyección.';
  } else if (agent.id === 'super') {
    accuracy = 0.95;
    marginPct = 3;
    note = 'Red élite: acceso directo a balances, objetivos reales del DT y proyecto deportivo.';
  } else if (agent.id === 'agencia') {
    accuracy = 0.82;
    marginPct = 8;
    note = 'Agencia profesional: informes confiables con mínimo margen de error.';
  } else if (sameCountry) {
    accuracy = 0.68;
    marginPct = 14;
    note = 'Tu amigo conoce el fútbol local, aunque maneja datos parciales de economía interna.';
  } else {
    accuracy = 0.48;
    marginPct = 22;
    note = 'Tu amigo casi no tiene contactos en este país: los datos llegan de oídas y pueden fallar.';
  }

  if (isCurrentClub) {
    accuracy = Math.max(accuracy, 0.92);
    marginPct = Math.min(marginPct, 5);
    note = 'Ya conocés el vestuario y la realidad diaria del club desde adentro.';
  }

  return {
    agentId: soloNoAgent ? 'solo_agent' : agent.id,
    agentName: soloNoAgent ? 'Sin representante' : agent.short,
    agentIcon: soloNoAgent ? '🤝' : agent.icon,
    accuracy,
    confidencePct: Math.round(accuracy * 100),
    marginPct,
    sameCountry,
    isCurrentClub,
    note,
  };
}

function computeTrueEconomyIdx(club, league) {
  const base = club.baseReputation ?? club.reputation;
  const drift = club.reputation - base;
  const score = ((league.salaryMult ?? 1) - 1) * 28 + (club.reputation - 70) * 1.1 + drift * 1.4;
  if (score >= 36) return 3;
  if (score >= 14) return 2;
  if (score >= -4) return 1;
  return 0;
}

function computeTrueTrendProbs(club, league, objective, econIdx, playerOvr) {
  const base = club.baseReputation ?? club.reputation;
  const prestige = club.prestige ?? base;
  const drift = club.reputation - base;
  const gap = base - club.reputation;

  let rawGrow = 26;
  if (gap > 0) rawGrow += gap * (prestige >= 85 ? 4.4 : 2.4);
  else rawGrow -= Math.abs(gap) * 2.0;
  rawGrow += Math.max(-8, ((league.salaryMult ?? 1) - 1) * 9);
  if (club.reputation >= 85) rawGrow += 7;
  if (league.secondTier && objective?.id === 'promote') rawGrow += 10;
  rawGrow += clamp((playerOvr - club.reputation) * 1.5, -10, 18);

  let rawDecline = 20;
  if (drift > 2) rawDecline += drift * 2.8;
  if ((league.salaryMult ?? 1) < 0.9) rawDecline += 10;
  if (econIdx === 0) rawDecline += 14;
  else if (econIdx === 1) rawDecline += 6;
  if (objective?.id === 'survive') rawDecline += 18;
  if (drift <= -4) rawDecline += 8;
  rawDecline -= clamp((playerOvr - club.reputation) * 0.8, 0, 12);

  rawGrow = clamp(Math.round(rawGrow), 8, 76);
  rawDecline = clamp(Math.round(rawDecline), 6, 72);
  if (rawGrow + rawDecline > 88) {
    const scale = 88 / (rawGrow + rawDecline);
    rawGrow = Math.round(rawGrow * scale);
    rawDecline = Math.round(rawDecline * scale);
  }
  const stable = 100 - rawGrow - rawDecline;
  return { grow: rawGrow, stable, decline: rawDecline };
}

/**
 * Evaluate a club for a transfer/loan/renewal offer, combining real sporting/financial
 * outlook with deterministic scouting accuracy based on the player's agent quality.
 */
export function evaluateClubOffer(player, offer) {
  const club = offer?.club;
  if (!club) return null;

  const league = getLeague(club.league);
  const playerOvr = getPlayerOverall(player);
  const profile = getAgentScoutingProfile(player, club);
  const season = player?.seasonsPlayed || 0;
  const seedKey = (salt) => seededRandom(`scout:${season}:${profile.agentId}:${club.id}:${salt}`);

  // 1. Real competitions & board target
  const storedQ = player?.competitionWorld?.qualifications?.[club.id];
  const intlQ = league.secondTier ? null : (storedQ !== undefined ? storedQ : estimatedQualification(club));
  const trueContinental = intlQ?.name || null;
  const domesticCup = domesticCupName(club.league);
  const trueObjective = getClubObjective(club);

  // 2. Real economy & club growth/decline probabilities
  const trueEconIdx = computeTrueEconomyIdx(club, league);
  const trueTrend = computeTrueTrendProbs(club, league, trueObjective, trueEconIdx, playerOvr);

  // 3. Apply agent scouting noise (deterministically per season/agent/club)
  const noiseScale = 1 - profile.accuracy;

  const shiftEcon = noiseScale > 0.12 && seedKey('econ') < noiseScale * 0.80;
  const reportedEconIdx = shiftEcon
    ? clamp(trueEconIdx + (seedKey('econ_dir') < 0.5 ? 1 : -1), 0, ECONOMY_TIERS.length - 1)
    : trueEconIdx;

  const errGrow = Math.round((seedKey('grow') - 0.5) * 2 * noiseScale * 38);
  const errDecline = Math.round((seedKey('dec') - 0.5) * 2 * noiseScale * 34);
  let grow = clamp(trueTrend.grow + errGrow, 5, 82);
  let decline = clamp(trueTrend.decline + errDecline, 5, 78);
  if (grow + decline > 92) {
    const k = 92 / (grow + decline);
    grow = Math.round(grow * k);
    decline = Math.round(decline * k);
  }
  const stable = 100 - grow - decline;

  const blurCups = profile.accuracy < 0.65 && seedKey('cup') < noiseScale * 0.70;
  const blurCoach = profile.accuracy < 0.60 && seedKey('dt') < noiseScale * 0.65;

  // 4. Extra sporting variables
  const coach = makeCoach(club, season);
  const coachStyle = COACH_STYLES[coach?.style];
  const schemeFit = offer.schemeFit || getClubSchemeFit(player, club, coach);
  const playingTime = offer.role || getClubPlayingTimeHint(player, club);
  const ballonSpot = ballonLeagueProfile(club.league);
  const prestige = club.prestige ?? club.reputation;
  const rivalsAtClub = (player?.rivals || []).filter(r => !r.retired && r.clubId === club.id);

  const pressureLabel = prestige >= 88 || club.reputation >= 86
    ? 'Máxima (obligado a ganar ya)'
    : prestige >= 78 || club.reputation >= 78
      ? 'Alta (exigen copas/pelea)'
      : 'Moderada (más paciencia)';

  const spotlightLabel = league.secondTier
    ? 'Baja (2ª división · difícil Selección/Balón)'
    : ballonSpot.mediaBonus >= 10
      ? 'Élite mundial (vidriera máxima Balón de Oro)'
      : ballonSpot.mediaBonus >= 0
        ? 'Buena vidriera continental'
        : 'Media (fuera de Europa cuesta el Balón de Oro)';

  const reasons = [];
  const drift = club.reputation - (club.baseReputation ?? club.reputation);
  if (prestige >= 85 && club.reputation < prestige - 3) reasons.push('peso histórico que empuja recuperación');
  if ((league.salaryMult ?? 1) >= 1.8) reasons.push('liga rica con alto poder de fichajes');
  if (drift >= 3) reasons.push('viene en racha de crecimiento reciente');
  if (drift <= -3) reasons.push('viene en retroceso deportivo/institucional');
  if (playerOvr >= club.reputation + 5) reasons.push('tu llegada eleva el techo del plantel');
  if (trueObjective?.id === 'survive') reasons.push('riesgo latente de pelear el descenso');

  const trendLabel = grow >= decline + 12
    ? 'En alza'
    : decline >= grow + 10
      ? 'Riesgo de caída'
      : 'Proyecto estable';

  const econ = ECONOMY_TIERS[reportedEconIdx];

  return {
    clubId: club.id,
    agentProfile: profile,
    titles: {
      leagueName: league.short,
      secondTier: Boolean(league.secondTier),
      domesticCup,
      continentalCup: blurCups
        ? (league.secondTier ? 'Sin copa salvo título' : 'Posible copa internacional (?)')
        : (trueContinental || 'Sin copa internacional'),
      continentalCertain: !blurCups,
      objective: blurCups ? `${trueObjective.label} (aprox.)` : trueObjective.label,
      objectiveIcon: trueObjective.icon,
    },
    economy: {
      ...econ,
      salaryPower: `${Math.round((league.salaryMult ?? 1) * 100)}% base salarial`,
      uncertain: shiftEcon,
    },
    projection: {
      grow,
      stable,
      decline,
      trendLabel,
      reasons: reasons.slice(0, 3),
    },
    sporting: {
      coachLabel: blurCoach ? 'Estilo sin confirmar (?)' : `${coachStyle?.icon || '📋'} ${coachStyle?.label || 'Equilibrado'}`,
      schemeFit,
      playingTime,
      pressureLabel,
      spotlightLabel,
      rivalsAtClub,
    },
    truth: {
      econIdx: trueEconIdx,
      trend: trueTrend,
      continentalCup: trueContinental,
      objectiveId: trueObjective.id,
    },
  };
}
