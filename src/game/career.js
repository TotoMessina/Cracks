// Career Engine & Season Simulator for El Ídolo
import { CLUBS, COUNTRIES, getClubById, getCountryById, getLeague, refreshClub, setWorld } from '../data/clubs';
import { getClubObjective } from './world';
import { computeClubBudget } from './clubFinances';
import { advanceMedicalPlan, medicalPlan, roundCondition } from './conditioning';
import { careerLimitReason, getAgingProfile, seasonParticipation, veteranAttributeChange, veteranFitness } from './aging';
import { compareLeagueRows, makeLeagueFixtures, scoreForWinner, simulateLeagueFixtures, simulateScore } from './matchEngine';
import { generateRivals, getNemesis } from './rivals';
import { getCoach, coachMinutesFactor, getTacticalRole, tacticalFit, getClubSchemeFit, TACTICAL_STYLES } from './coach';
import { injuryMultiplier, newChallenge, challengeStartClub, hasModifier, TOP_FIVE_LEAGUES } from './challenges';
import {
  getAgent, clauseBuyerMult, CLAUSE_OPTIONS, DEFAULT_TERMS, DEFAULT_AGENT, AGENT_DIRECTIVES, DEFAULT_DIRECTIVE,
  agentSearchLabel, getAgentSearch, matchesAgentDestination, normalizeAgentSearch,
} from './agents';
import {
  getContinentalEntry, simulateContinental, simulateDomesticCup, simulateNationalTournament,
  simulateQualifyingWindow, leagueOutcome, buildFinals, pickContinentalOpponent, estimatedQualification, qualificationForPosition,
  clubCompetitionMatches, continentalGroupMatchCount,
  NATIONAL_TEAM_OVR, getNationalTeamOvr,
} from './competitions';
export { NATIONAL_TEAM_OVR, getNationalTeamOvr };
import { PARTY_MINIGAMES, shuffle } from './tournamentGames';
import { traitFinalBonus, traitClasicoBonus, traitTeamPowerBonus, traitNegotiationBonus } from './traits';
import {
  changeClubLockerRoom, generateClubTeammates, getClubLockerRoom, getPositionCompetitor,
  normalizeTeammates, scoutPositionCompetitor, teammateProductionBonus,
} from './teammates';
import { getLocalAdaptation, heirDevelopmentBonus, movePersonalLife, personalLifeState } from './personalLife';

export const START_YEAR = 2026;
export const VOLUNTARY_RETIREMENT_AGE = 32;
export const TRAINING_REWARDS_PER_SEASON = 3;

/** Short display name of a league id (e.g. "Premier League"). */
export function leagueName(id) {
  return getLeague(id).short;
}

/**
 * Minutes plan chosen before each season.
 * matchesFactor: share of matches you play · energyCost: extra wear · injury: risk delta (%) · dt: coach reaction
 */
export const WORKLOADS = {
  rotacion: {
    id: 'rotacion', label: 'Rotar', icon: '🔄',
    desc: 'Cedés partidos para recuperar energía y bajar el riesgo de lesión, sobre todo si hay copas en juego.',
    matchesFactor: 0.8, injury: -5, dt: -2,
  },
  normal: {
    id: 'normal', label: 'Normal', icon: '⚖️',
    desc: 'La carga habitual de un titular.',
    matchesFactor: 1, injury: 0, dt: 0,
  },
  total: {
    id: 'total', label: 'Jugar todo', icon: '🔥',
    desc: 'Buscás jugar más. Las fechas seguidas acumulan fatiga y suben el riesgo de lesión.',
    matchesFactor: 1.12, injury: 5, dt: 3,
  },
};

export function getWorkload(player) {
  return WORKLOADS[player?.workload] || WORKLOADS.normal;
}

/** Performance multiplier from energy at the start of the season (fresh = 1, exhausted = 0.85). */
export function energyPerformance(energy) {
  const e = energy ?? 100;
  if (e >= 70) return 1;
  return Math.max(0.85, 0.85 + ((e - 20) / 50) * 0.15);
}

/**
 * Bonus (in %) for the decisive minigames from form and end-of-season energy.
 * Returns { total, form, energy } so the UI can explain it.
 */
export function getConditionBonus(form = 0, energy = 100) {
  const formPart = Math.round((form || 0) * 4);
  const e = energy ?? 100;
  const energyPart = e >= 80 ? 3 : e >= 60 ? 0 : -Math.min(10, Math.round((60 - e) / 4));
  return { total: formPart + energyPart, form: formPart, energy: energyPart };
}

/**
 * Difficulty levels (chosen when the career starts).
 * powerAdj: team strength in the table · cupAdj: luck in cup ties · minigameBonus: % in decisive minigames · tierShift: makes tournaments harder
 * injury: risk delta · idolatryMult: how fast fans love you · keyAuto: simulated key matches · gloryMult: Hall of Fame score
 */
export const DIFFICULTIES = {
  facil: {
    id: 'facil', label: 'Fácil', icon: '🌱',
    desc: 'Tu equipo rinde más en la tabla y en las copas, minijuegos más amables, menos lesiones y la hinchada te quiere rápido. La gloria vale ×0,8.',
    powerAdj: 1.5, cupAdj: 0.04, rivalAdj: -2, minigameBonus: 8, tierShift: 0, injury: -3, idolatryMult: 1.2, keyAuto: 0.06, gloryMult: 0.8,
  },
  normal: {
    id: 'normal', label: 'Normal', icon: '⚽',
    desc: 'La experiencia pensada: los títulos cuestan y cada decisión pesa.',
    powerAdj: -1.5, cupAdj: -0.03, rivalAdj: 0, minigameBonus: 0, tierShift: 0, injury: 0, idolatryMult: 1, keyAuto: 0, gloryMult: 1,
  },
  leyenda: {
    id: 'leyenda', label: 'Leyenda', icon: '👑',
    desc: 'Tu equipo rinde menos en la tabla y en las copas, minijuegos un nivel más difíciles, más lesiones y una hinchada exigente. La gloria vale ×1,3.',
    powerAdj: -4, cupAdj: -0.08, rivalAdj: 2, minigameBonus: -5, tierShift: 1, injury: 3, idolatryMult: 0.8, keyAuto: -0.06, gloryMult: 1.3,
  },
};

export function getDifficulty(player) {
  return DIFFICULTIES[player?.difficulty] || DIFFICULTIES.normal;
}

const TIERS = ['normal', 'medium', 'hard'];
/** Minigame difficulty and bonus adjusted to the career difficulty. */
export function adjustMinigame(player, difficulty = 'normal', bonus = 0) {
  const d = getDifficulty(player);
  const idx = Math.min(TIERS.length - 1, Math.max(0, TIERS.indexOf(difficulty) + d.tierShift));
  return { difficulty: TIERS[idx] || difficulty, bonus: bonus + d.minigameBonus };
}

export function getKeyStat(position) {
  if (position === 'enganche') return 'pegada';
  if (position === 'arquero') return 'reflejos';
  if (position === 'defensor') return 'marca';
  return 'definicion';
}

/** Specific attribute that governs each minigame (header -> potencia, freekick -> pegada, etc.). */
export function getStatForMinigame(player, minigameType) {
  const stats = player?.stats || {};
  const fallback = stats[getKeyStat(player?.position)] || 75;
  switch (minigameType) {
    case 'header':
      return stats.juego_aereo ?? stats.potencia ?? fallback;
    case 'tackle':
      if (stats.cruce !== undefined && stats.marca !== undefined) {
        return Math.round(stats.cruce * 0.55 + stats.marca * 0.45);
      }
      return stats.cruce ?? stats.marca ?? fallback;
    case 'freekick':
      if (stats.pegada !== undefined) return stats.pegada;
      if (stats.definicion !== undefined && stats.potencia !== undefined) {
        return Math.round(stats.definicion * 0.65 + stats.potencia * 0.35);
      }
      return fallback;
    case 'penalty':
      return stats.definicion ?? stats.pegada ?? stats.marca ?? fallback;
    case 'goalkeeper':
      if (stats.reflejos !== undefined && stats.agilidad !== undefined) {
        return Math.round(stats.reflejos * 0.6 + stats.agilidad * 0.4);
      }
      return fallback;
    case 'dribble':
      return stats.gambeta ?? stats.definicion ?? fallback;
    case 'throughball':
      if (stats.pegada !== undefined && stats.gambeta !== undefined) {
        return Math.round(stats.pegada * 0.6 + stats.gambeta * 0.4);
      }
      return stats.pegada ?? stats.gambeta ?? fallback;
    case 'crossclaim':
      if (stats.salida !== undefined && stats.agilidad !== undefined) {
        return Math.round(stats.salida * 0.65 + stats.agilidad * 0.35);
      }
      return stats.salida ?? stats.reflejos ?? fallback;
    case 'truco':
      return Math.round(((stats.liderazgo ?? stats.mando ?? fallback) * 0.6) + ((stats.gambeta ?? stats.agilidad ?? fallback) * 0.4));
    case 'tateti':
      return stats.liderazgo ?? stats.mando ?? fallback;
    case 'memotest':
      return Math.round(((stats.resistencia ?? stats.reflejos ?? fallback) * 0.5) + ((stats.liderazgo ?? stats.mando ?? fallback) * 0.5));
    case 'ppt':
      return stats.gambeta ?? stats.reflejos ?? fallback;
    default:
      return fallback;
  }
}

export const SHIRT_OPTIONS = {
  delantero: [9, 7, 11, 19, 27],
  enganche: [10, 8, 20, 21, 18],
  arquero: [1, 12, 23, 25],
  defensor: [2, 6, 4, 3, 14],
};

export function iconicShirtFor(position) {
  return position === 'arquero' ? 1 : position === 'enganche' ? 10 : position === 'defensor' ? 2 : 9;
}

export function defaultShirtNumber(position, isWonderkid = false) {
  if (isWonderkid) return iconicShirtFor(position);
  return position === 'arquero' ? 12 : position === 'enganche' ? 20 : position === 'defensor' ? 15 : 19;
}

export function clubFinalBonus(player) {
  return (player?.bonusFinal || 0) + (player?.isClubCaptain ? 3 : 0) + traitFinalBonus(player);
}

/** Public persona axis: -100 (Polémico / Picante) to +100 (Caballero Ejemplar). */
export function getPersonaProfile(persona = 0) {
  const p = persona || 0;
  if (p <= -50) {
    return {
      id: 'villano', label: 'Villano Picante', icon: '😈', color: 'text-red-400',
      desc: 'Te agrandás en los clásicos (+4% en minijuegos y +2 fama/año), pero ligás más tarjetas y los clubes conservadores exigen más.',
    };
  }
  if (p <= -20) {
    return {
      id: 'picante', label: 'Polémico', icon: '🌶️', color: 'text-orange-300',
      desc: 'Generás ruido mediático (+2% en clásicos y +1 fama/año).',
    };
  }
  if (p >= 50) {
    return {
      id: 'caballero', label: 'Caballero Ejemplar', icon: '🕊️', color: 'text-sky-300',
      desc: 'Perfil respetado: +8% de peso al negociar contratos y mayor chance de capitanía en la Selección.',
    };
  }
  if (p >= 20) {
    return {
      id: 'profesional', label: 'Profesional', icon: '🤝', color: 'text-emerald-300',
      desc: 'Perfil serio: +4% de peso al negociar contratos y mejor imagen en Europa.',
    };
  }
  return {
    id: 'equilibrado', label: 'Equilibrado', icon: '⚖️', color: 'text-gray-300',
    desc: 'Tus declaraciones y actos todavía no te encasillaron entre polémico o ejemplar.',
  };
}

export function personaClasicoBonus(player) {
  const p = player?.persona || 0;
  const base = p <= -50 ? 4 : p <= -20 ? 2 : 0;
  return base + traitClasicoBonus(player);
}

export function getPositionStats(position, bonus = 0) {
  if (position === 'enganche') {
    return { pegada: 65 + bonus, gambeta: 63 + bonus, liderazgo: 60 + bonus, resistencia: 62 + bonus };
  }
  if (position === 'arquero') {
    return { reflejos: 66 + bonus, agilidad: 62 + bonus, salida: 60 + bonus, mando: 58 + bonus, resistencia: 68 + bonus };
  }
  if (position === 'defensor') {
    return { marca: 66 + bonus, cruce: 64 + bonus, juego_aereo: 63 + bonus, liderazgo: 62 + bonus, resistencia: 64 + bonus };
  }
  return { definicion: 64 + bonus, potencia: 62 + bonus, gambeta: 60 + bonus, resistencia: 65 + bonus };
}

export function computeSalary(club, overall) {
  const rep = club?.reputation || 65;
  const skill = Math.max(0, overall - 55);
  const base = rep * rep * 12 + skill * skill * 250;
  const mult = getLeague(club?.league).salaryMult ?? 1;
  return Math.max(15000, Math.round((base * mult) / 1000) * 1000);
}

export function parentStatueClubId(parent) {
  if (!parent) return null;
  const statueEntry = (parent.clubHistory || [])
    .filter(h => (h.maxIdolatry || 0) >= 95)
    .sort((a, b) => (b.titles || 0) - (a.titles || 0) || (b.seasons || 0) - (a.seasons || 0))[0];
  return statueEntry?.clubId || parent.currentClub?.id || null;
}

export function createInitialPlayer({
  name = "Pibe de Barrio",
  position = "delantero", // 'delantero', 'enganche', 'arquero'
  playstyle = "habilidoso", // 'habilidoso', 'cabulero', 'mixto'
  archetype = "normal", // 'normal', 'pibe_maravilla'
  country = "ar",
  initialClubId = 1001,
  gameMode = "standard", // 'standard', 'ultra', 'sin_reglas'
  difficulty = 'normal', // 'facil', 'normal', 'leyenda'
  challenge = null, // 'salvar' | 'ascenso'
  modifiers = [], // ['glass']
  dynasty = null, // { parentName, parentGlory, parentClubId, parentClubName, childMentored, generation }
}) {
  const isWonderkid = archetype === 'pibe_maravilla';
  const isHeir = archetype === 'el_heredero';
  const modList = Array.isArray(modifiers) ? [...modifiers] : [];
  const stats = getPositionStats(position, isWonderkid ? 8 : 0);
  if (archetype === 'pelota_parada') {
    if (stats.pegada !== undefined) stats.pegada += 8;
    else if (stats.definicion !== undefined) { stats.definicion += 5; stats.potencia += 3; }
  } else if (archetype === 'portero_libero' && position === 'arquero') {
    stats.salida += 8;
    stats.reflejos += 2;
  }
  const heirBonus = heirDevelopmentBonus(dynasty);
  if (heirBonus) {
    Object.keys(stats).forEach(k => { stats[k] += heirBonus; });
  }
  setWorld({}); // a new career starts with every club in its original league
  const chosenClub = getClubById(dynasty?.parentClubId || initialClubId);
  // A challenge decides where you start (dynasty starts at the parent's statue club)
  const initialClub = dynasty
    ? chosenClub
    : (challenge && challengeStartClub(challenge, chosenClub.league)) || chosenClub;

  const player = {
    id: 'career_' + Date.now(),
    name,
    age: 16,
    position,
    playstyle,
    tacticalRole: getTacticalRole({ position }).id,
    archetype,
    country,
    stats,
    form: 0, // -2 to +2
    energy: 100,
    fatigue: 0,
    recovery: null,
    fame: (isWonderkid ? 15 : isHeir ? 12 : 2) + (dynasty ? 10 : 0),
    money: isWonderkid ? 25000 : isHeir ? 55000 : 5000,
    coins: 20,
    currentClub: initialClub,
    salary: 0,
    idolatry: dynasty ? 20 : 15,
    hasStatue: false,
    seasonsPlayed: 0,
    totalGoals: 0,
    totalAssists: 0,
    totalMatches: 0,
    totalCleanSheets: 0,
    managerRelationship: modList.includes('bench_warmer') ? 40 : 65,
    lockerRoomChemistry: 70,
    bonusFinal: 0,
    nationalTeamStats: { calledUp: false, matches: 0, goals: 0, assists: 0, cleanSheets: 0, titles: 0 },
    trophies: [],
    awards: [],
    clubHistory: [
      {
        clubId: initialClub.id,
        clubName: initialClub.name,
        seasons: 0,
        goals: 0,
        matches: 0,
        cleanSheets: 0,
        titles: 0,
        maxIdolatry: dynasty ? 20 : 15,
        leftAsRival: false,
      }
    ],
    lifestyle: [],
    seasonHistory: [],
    world: {},
    agent: DEFAULT_AGENT,
    agentDirective: DEFAULT_DIRECTIVE,
    precontract: null,
    sponsor: null,
    sponsors: [],
    sponsorClauses: {},
    family: { partner: null, hasChild: false, childBornAge: null, childMentored: false },
    dynasty: dynasty ? {
      parentName: dynasty.parentName,
      parentGlory: dynasty.parentGlory || 0,
      parentClubId: initialClub.id,
      parentClubName: initialClub.name,
      generation: dynasty.generation || 2,
    } : null,
    pressFeed: [],
    moments: [{
      year: START_YEAR,
      age: 16,
      type: 'debut',
      icon: dynasty ? '🧬' : '🌱',
      text: dynasty ? `Debut como heredero de ${dynasty.parentName} en ${initialClub.name}` : `Debut profesional en ${initialClub.name}`,
    }],
    seenDilemmas: [],
    gameMode,
    difficulty: DIFFICULTIES[difficulty] ? difficulty : 'normal',
    isRetired: false,
    // Off-season flow persisted in the save so a reload never skips a step
    offseasonStep: 'cards', // null | 'dilemma' | 'transfers' | 'cards'
    pendingCards: null,
    pendingDilemmaId: null,
    pendingOffers: null,
    seasonBoosts: { finalBonus: false, specialConcentration: false, recoveryPhysio: false, secondCard: false, clubDonation: false, attributeTraining: false, campUsed: 0, teammateActionDone: false },
    trainingRewardsLeft: TRAINING_REWARDS_PER_SEASON,
    shirtNumber: defaultShirtNumber(position, isWonderkid),
    isClubCaptain: false,
    persona: 0,
    chronicInjury: null,
    finalsRecord: { won: 0, lost: 0 },
    traits: [],
    clasicosWon: 0,
    teammates: generateClubTeammates(initialClub, position, 65),
  };

  if (gameMode === 'sin_reglas') {
    Object.keys(player.stats).forEach(k => { player.stats[k] = 99; });
    player.money = 50000000;
    player.fame = 90;
    player.coins = 999;
  }

  player.salary = computeSalary(initialClub, getPlayerOverall(player));
  player.contract = makeContract(player.salary, 3); // first professional contract
  player.rivals = generateRivals(player); // your generation (and your nemesis)
  player.nemesisDuel = { wins: 0, losses: 0 };
  player.challenge = dynasty
    ? { ...newChallenge('superar_padre', initialClub), targetGlory: dynasty.parentGlory || 0, parentName: dynasty.parentName }
    : (challenge ? newChallenge(challenge, initialClub) : null);
  player.modifiers = Array.isArray(modifiers) ? [...modifiers] : [];
  player.marketValueHistory = [];
  return { ...player, ...personalLifeState(player) };
}

/** Fill in fields missing from older saves so the game never crashes on load. */
export function normalizePlayer(saved) {
  if (!saved || !saved.name || !saved.currentClub || typeof saved.seasonsPlayed !== 'number') return null;
  const p = { ...saved };
  p.stats = { ...(p.stats || getPositionStats(p.position)) };
  // Old "sin reglas" saves had every stat of every position: keep only this position's
  const valid = Object.keys(getPositionStats(p.position));
  Object.keys(p.stats).forEach(k => { if (!valid.includes(k)) delete p.stats[k]; });
  valid.forEach(k => {
    const v = Number(p.stats[k]);
    p.stats[k] = Number.isFinite(v) ? v : 60;
  });
  p.energy ??= 100;
  p.fatigue ??= 0;
  p.recovery ??= null;
  p.managerRelationship ??= 65;
  p.lockerRoomChemistry ??= 70;
  p.form ??= 0;
  p.workload ??= 'normal';
  p.difficulty ??= 'normal';
  p.moments ??= [];
  p.pendingSupercups ??= [];
  if (!Array.isArray(p.rivals) || !p.rivals.length) p.rivals = generateRivals(p);
  p.nemesisDuel ??= { wins: 0, losses: 0 };
  if (p.qualifiedFor === undefined) {
    const q = estimatedQualification(p.currentClub);
    p.qualifiedFor = { clubId: p.currentClub.id, tier: q?.tier || null, name: q?.name || null };
  }
  p.coins ??= 0;
  p.money = Number.isFinite(p.money) ? p.money : 0;
  p.bonusFinal ??= 0;
  p.trophies ??= [];
  p.awards ??= [];
  p.lifestyle ??= [];
  p.seasonHistory ??= [];
  p.seenDilemmas ??= [];
  p.clubHistory ??= [];
  p.nationalTeamStats ??= { calledUp: false, matches: 0, goals: 0, assists: 0, cleanSheets: 0, titles: 0 };
  p.nationalTeam = getNationalCareer(p);
  p.qualifiersCampaign ??= null;
  p.coach = getCoach(p);
  p.tacticalRole = getTacticalRole(p).id;
  if (p.nationalTeamStats.matches > 0 && p.nationalTeam.status === 'none') {
    p.nationalTeam = { ...p.nationalTeam, status: p.nationalTeamStats.matches >= 12 ? 'regular' : 'called', shirt: p.nationalTeamStats.matches >= 12 ? (p.position === 'arquero' ? 1 : p.position === 'enganche' ? 10 : 9) : 20 };
  }
  p.seasonBoosts ??= { finalBonus: false, specialConcentration: false, recoveryPhysio: false, secondCard: false, clubDonation: false, attributeTraining: false, campUsed: 0, teammateActionDone: false };
  p.seasonBoosts.campUsed ??= 0;
  p.seasonBoosts.teammateActionDone ??= false;
  p.trainingRewardsLeft ??= TRAINING_REWARDS_PER_SEASON;
  p.shirtNumber ??= defaultShirtNumber(p.position, p.archetype === 'pibe_maravilla');
  p.isClubCaptain ??= false;
  p.persona ??= 0;
  p.chronicInjury ??= null;
  p.finalsRecord ??= { won: 0, lost: 0 };
  p.traits ??= [];
  p.clasicosWon ??= 0;
  p.offseasonStep ??= null;
  p.pendingCards ??= null;
  p.pendingDilemmaId ??= null;
  p.pendingOffers ??= null;
  p.world ??= {};
  p.agent ??= DEFAULT_AGENT;
  p.agentDirective = AGENT_DIRECTIVES[p.agentDirective] ? p.agentDirective : DEFAULT_DIRECTIVE;
  p.agentSearch = normalizeAgentSearch(p.agentSearch);
  p.precontract ??= null;
  const rawSponsors = Array.isArray(p.sponsors) ? p.sponsors.filter(Boolean) : [];
  p.sponsors = rawSponsors.length ? [...new Set(rawSponsors)] : (p.sponsor ? [p.sponsor] : []);
  p.sponsor = p.sponsors[0] ?? null;
  p.sponsorClauses = p.sponsorClauses && typeof p.sponsorClauses === 'object' ? p.sponsorClauses : {};
  setWorld(p.world);
  p.currentClub = refreshClub(p.currentClub);
  p.teammates = normalizeTeammates(p.teammates, p.currentClub, p.position, getPlayerOverall(p), p.seasonsPlayed);
  if (p.precontract?.club) p.precontract = { ...p.precontract, club: refreshClub(p.precontract.club) };
  if (Array.isArray(p.pendingOffers)) p.pendingOffers = p.pendingOffers.map(o => ({ ...o, club: refreshClub(o.club) }));
  p.seasonInProgress ??= null;
  p.flags ??= {};
  p.scheduledDilemmas ??= [];
  p.nextSeasonMods ??= null;
  p.pendingDilemmaResult ??= null;
  p.clasicosWon ??= 0;
  p.clasicosLost ??= 0;
  p.pressFeed ??= [];
  Object.assign(p, personalLifeState(p));
  p.dynasty ??= null;
  if (!p.salary) p.salary = computeSalary(p.currentClub, getPlayerOverall(p));
  if (!p.contract) p.contract = { ...makeContract(p.salary, 1), yearsLeft: ['dilemma', 'transfers'].includes(p.offseasonStep) ? 0 : 1 };
  return p;
}

export function getIdolatryRank(score) {
  if (score >= 95) return { label: "Leyenda (Estatua)", color: "text-[#F6B40E]", icon: "🗽" };
  if (score >= 71) return { label: "Ídolo del Club", color: "text-[#22E748]", icon: "⭐" };
  if (score >= 46) return { label: "Referente", color: "text-blue-400", icon: "🛡️" };
  if (score >= 21) return { label: "Querido", color: "text-emerald-300", icon: "👏" };
  return { label: "Uno más del Plantel", color: "text-gray-400", icon: "👤" };
}

export function getPlayerOverall(player) {
  const vals = Object.values(player?.stats || {}).filter(v => Number.isFinite(v));
  if (vals.length === 0) return 60;
  return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
}

export function getNationalCallUpThreshold(countryId, { age = 22, fame = 0, archetype = 'normal', overall = 75 } = {}) {
  const teamOvr = getNationalTeamOvr(countryId);
  const baseReq = teamOvr - 4;
  // Teenagers (<=17) almost never make senior squads unless they are generational monsters
  const agePenalty = age <= 17
    ? (archetype === 'pibe_maravilla' ? 1 : 2)
    : age <= 19 && teamOvr >= 80
      ? 1
      : 0;
  const fameDiscount = fame >= 45 && overall >= teamOvr - 6 ? 2 : 0;
  return baseReq + agePenalty - fameDiscount;
}

export function checkNationalTeamCallUp(player) {
  const overall = getPlayerOverall(player);
  const threshold = getNationalCallUpThreshold(player.country, {
    age: player.age ?? 20,
    fame: player.fame || 0,
    archetype: player.archetype,
    overall,
  });
  return overall >= threshold;
}

export function getInternationalTournamentInfo(seasonsPlayed, countryCode) {
  const year = START_YEAR + seasonsPlayed;
  const country = getCountryById(countryCode);

  if (seasonsPlayed % 4 === 0) {
    return { type: 'world_cup', name: `Copa del Mundo ${year}`, shortName: 'Mundial', isMajor: true, isWorldCup: true, icon: '🌍' };
  }
  if (seasonsPlayed % 4 === 2) {
    let continentalName = `Copa América ${year}`;
    if (country.continent === 'eu') continentalName = `Eurocopa ${year}`;
    else if (country.continent === 'na') continentalName = `Copa Oro ${year}`;
    return { type: 'continental', name: continentalName, shortName: 'Copa Continental', isMajor: true, isWorldCup: false, icon: '🏆' };
  }
  return { type: 'qualifiers', name: `Eliminatorias ${year}`, shortName: 'Eliminatorias', isMajor: false, isWorldCup: false, icon: '⚽' };
}

export function getInjuryRisk(player, { condition = null } = {}) {
  const resistencia = player.stats?.resistencia || 65;
  const energy = condition ? (condition.startEnergy + condition.endEnergy) / 2 : player.energy ?? 100;
  const fatigue = condition?.fatigue ?? player.fatigue ?? 0;
  let risk = 13;
  risk -= (resistencia - 60) * 0.25;
  if (player.lifestyle?.includes('fisio_personal')) risk -= 4;
  if (player.lifestyle?.includes('nutricionista_elite')) risk -= 3;
  if (player.lifestyle?.includes('kinesiologo_veterano')) risk -= 2;
  if (player.lifestyle?.includes('preparador_elite')) risk -= 2;
  if (player.lifestyle?.includes('suplemento_dudoso')) risk += 4;
  if (player.lifestyle?.includes('palco_vip_nocturno')) risk += 3;
  if (player.seasonBoosts?.recoveryPhysio) risk -= 3;
  const ageRisk = player.age - getAgingProfile(player.position).injuryAge;
  if (ageRisk > 0) risk += ageRisk * 1.2;
  if (energy < 75) risk += (75 - energy) * 0.35;
  risk += fatigue * 0.31;
  risk += getWorkload(player).injury;
  risk += getDifficulty(player).injury;
  if (!condition && player.seasonInProgress?.ntDecision === 'go') risk += 3;
  if (player.chronicInjury && !player.lifestyle?.includes('kinesiologo_veterano')) risk += 2;
  risk += player.nextSeasonMods?.injuryRisk || 0; // consequences of last season's decisions
  risk *= injuryMultiplier(player); // "Piernas de cristal"
  return Math.max(2, Math.min(45, Math.round(risk)));
}

export function calculateInjury(player, { halfSeason = false, condition } = {}) {
  const fullRisk = getInjuryRisk(player, { condition });
  const risk = halfSeason
    ? Math.max(1, (1 - Math.sqrt(Math.max(0, 1 - fullRisk / 100))) * 100)
    : fullRisk;
  if (Math.random() * 100 >= risk) return null;

  const severityRoll = Math.random() * 100;
  if (severityRoll < 55) {
    return {
      type: 'leve',
      name: 'Contractura muscular / Esguince leve',
      desc: 'Molestia física que te obligó a perderte algunas fechas.',
      missedMatches: 4 + Math.floor(Math.random() * 4),
      formImpact: 0,
      statImpact: null
    };
  }
  if (severityRoll < 90) {
    return {
      type: 'moderada',
      name: 'Desgarro en el isquiotibial',
      desc: 'Pinchazo en pleno sprint. Te demandó más de un mes de kinesiología.',
      missedMatches: 9 + Math.floor(Math.random() * 7),
      formImpact: -1,
      statImpact: null
    };
  }
  return {
    type: 'grave',
    name: 'Rotura de ligamentos cruzados',
    desc: 'Giro en falso sobre el césped. Quirófano y largo tiempo sin tocar la pelota.',
    missedMatches: 18 + Math.floor(Math.random() * 10),
    formImpact: -1,
    statImpact: { resistencia: -2 }
  };
}

// ---------------------------------------------------------------------------
// Shared season simulation helpers (used by full-season and two-half flows)
// ---------------------------------------------------------------------------
const TOP_FIVE_SET = new Set(TOP_FIVE_LEAGUES);
const SECOND_TIER_EURO = new Set(['por_primeira', 'ned_eredivisie', 'sco_premiership', 'tur_superlig']);
const VETERAN_DEST_LEAGUES = new Set(['sau_pro', 'usa_mls', 'mex_ligamx', 'tur_superlig']);

export function getLeagueTierProfile(club) {
  const leagueId = club?.league;
  const lg = leagueId ? getLeague(leagueId) : null;
  if (lg?.secondTier) return { productionMult: 1.08, growthEdge: 0, fameDelta: 0, tierLabel: '2ª división' };
  if (TOP_FIVE_SET.has(leagueId)) return { productionMult: 0.88, growthEdge: 1, fameDelta: 2, tierLabel: 'Top-5 Europa' };
  if (SECOND_TIER_EURO.has(leagueId)) return { productionMult: 0.96, growthEdge: 0, fameDelta: 1, tierLabel: 'Europa' };
  return { productionMult: 1.0, growthEdge: 0, fameDelta: 0, tierLabel: 'Primera' };
}

export function getAdaptationFactor(player) {
  if (!player?.currentClub) return 1;
  const { score } = getLocalAdaptation(player);
  let friction = 0.21;
  if ((player.persona || 0) >= 20) friction -= 0.045;
  if ((player.lockerRoomChemistry ?? 70) >= 75) friction -= 0.045;
  if ((player.stats?.liderazgo ?? player.stats?.mando ?? 60) >= 75) friction -= 0.025;
  return 1 - (1 - score / 100) * friction;
}

function getEffectiveForm(player) {
  const hasMansion = player.lifestyle?.includes('mansion_nordelta') || player.lifestyle?.includes('mansion_cancha');
  let effectiveForm = hasMansion && (player.form || 0) < 0 ? 0 : (player.form || 0);
  // High leadership softens bad-form slumps
  if (effectiveForm < 0 && (player.stats?.liderazgo || 0) >= 78) {
    effectiveForm = Math.min(0, effectiveForm + 1);
  }
  return effectiveForm;
}

export function getClubPlayingTimeHint(player, clubOverride = null) {
  const club = clubOverride || player?.currentClub;
  if (!club) return { factor: 1, tier: 'starter', label: 'Titular esperado' };
  const overall = getPlayerOverall(player);
  const age = player?.age ?? 20;
  const gap = (club.reputation || 70) - overall;
  const coach = getCoach({ ...player, currentClub: club });
  const managerRel = player?.managerRelationship ?? 65;

  let factor = 1;
  if (age <= 20) {
    if (coach?.style === 'pibes') {
      factor = gap <= 11 ? 1.0 : gap <= 17 ? 0.78 : 0.56;
    } else if (coach?.style === 'veteranos' || coach?.style === 'exigente') {
      factor = gap <= 2 ? 0.92 : gap <= 8 ? 0.66 : Math.max(0.26, 0.62 - (gap - 8) * 0.03);
    } else {
      factor = gap <= 8 ? 0.92 : gap <= 14 ? 0.72 : Math.max(0.30, 0.68 - (gap - 14) * 0.03);
    }
    if (player?.archetype === 'pibe_maravilla') factor += 0.12;
    if (managerRel >= 80) factor += 0.10;
    factor = Math.max(0.25, Math.min(1.05, factor));
  } else if (gap > 10) {
    factor = Math.max(0.55, 1 - (gap - 10) * 0.025);
  }

  if (factor >= 0.85) return { factor, tier: 'starter', label: 'Club ideal para jugar seguido' };
  if (factor >= 0.60) return { factor, tier: 'rotation', label: 'Vas a alternar entre titular y banco' };
  return { factor, tier: 'bench', label: 'Club muy por encima de tu nivel: pocos minutos de pibe' };
}

const SQUAD_ROLES = {
  starter: { label: 'Titular', minutes: 85 },
  rotation: { label: 'Rotación', minutes: 65 },
  bench: { label: 'Suplente', minutes: 35 },
};

function performanceForRole(position, review) {
  if ((review?.matches ?? 0) < 4) return 0;
  const startsEquivalent = (review.minutes ?? review.matches * 75) / 90;
  if (startsEquivalent < 2) return 0;
  const { goals = 0, assists = 0, cleanSheets = 0 } = review;
  const index = position === 'delantero' ? (goals + assists * 0.45) / (startsEquivalent * 0.55)
    : position === 'enganche' ? (assists + goals * 0.65) / (startsEquivalent * 0.55)
    : cleanSheets / (startsEquivalent * 0.33) + (goals + assists) / startsEquivalent;
  return Math.max(-0.24, Math.min(0.37, (index - 1) * 0.27)) * Math.min(1, startsEquivalent / 6);
}

export function getSquadRole(player, { club = player.currentClub, round = player.seasonInProgress?.firstHalf } = {}) {
  const atClub = club.id === player.currentClub.id;
  const context = atClub ? player : { ...player, currentClub: club, managerRelationship: 65, form: 0 };
  const overall = getPlayerOverall(player);
  const competitor = getPositionCompetitor(getClubLockerRoom(player, club, overall) || []) || scoutPositionCompetitor(club, player.position);
  const gap = overall - competitor.ovr;
  const coach = getCoach(context);
  const trust = (context.managerRelationship ?? 65) - 65;
  const depthEffect = Math.max(-0.24, Math.min(0.14, gap * 0.023));
  const provisional = getClubPlayingTimeHint(context).factor + depthEffect + trust * 0.004;
  const plan = atClub && player.recruitmentPlan?.clubId === club.id
    && player.recruitmentPlan.season === player.seasonsPlayed ? player.recruitmentPlan : null;
  const review = atClub && (round?.clubId === club.id || (round && !round.clubId && !round.winterTransferredTo))
    ? round : atClub && !plan && player.lastSquadReview?.clubId === club.id ? player.lastSquadReview : null;
  const form = performanceForRole(player.position, review);
  const baseline = provisional * coachMinutesFactor(coach, context);
  const initial = plan ? baseline * 0.45 + plan.factor * 0.55 : baseline;
  const factor = Math.max(0.20, Math.min(1.08, initial + form));
  const tier = factor >= 0.85 ? 'starter' : factor >= 0.56 ? 'rotation' : 'bench';
  return {
    tier, factor, label: SQUAD_ROLES[tier].label, competitor: competitor.name ?? null,
    competitorOverall: competitor.ovr, competitorAge: competitor.age,
    minutesPerAppearance: player.position === 'arquero' ? 90 : SQUAD_ROLES[tier].minutes,
    review: form >= 0.07 ? 'Tu rendimiento te ganó más lugar' : form <= -0.07 ? 'Tu rendimiento te costó lugar' : null,
  };
}

function computeBaseMatches(player, scheduledMatches, role) {
  const managerRel = player.managerRelationship ?? 65;
  let baseMatches = Math.round(scheduledMatches * (0.88 + Math.random() * 0.16));
  if (managerRel < 40) baseMatches = Math.round(baseMatches * 0.8);
  else if (managerRel > 80) baseMatches += Math.round(scheduledMatches * 0.08);

  baseMatches = Math.round(baseMatches * role.factor);
  // Minutes plan (rotate / normal / play everything)
  const workload = getWorkload(player);
  baseMatches = Math.round(baseMatches * workload.matchesFactor);
  // Decisions from the last off-season (rotation, suspensions...)
  const mods = player.nextSeasonMods || {};
  if (mods.matchesFactor && mods.matchesFactor !== 1) baseMatches = Math.round(baseMatches * mods.matchesFactor);
  return Math.max(0, Math.min(scheduledMatches, baseMatches));
}

function computeSeasonProduction(player, { overall, club, effectiveForm, perf, matchesRatio, share = 1 }) {
  const s = player.stats || {};
  const isGk = player.position === 'arquero';
  let goals = 0;
  let assists = 0;
  let cleanSheets = 0;

  if (isGk) {
    const gkAbility = ((s.reflejos ?? overall) * 0.45 + (s.agilidad ?? overall) * 0.35 + (s.salida ?? overall) * 0.20);
    const baseCleanSheets = Math.round((gkAbility / 100) * 16) + (effectiveForm > 0 ? 3 : 0) + Math.round((club.reputation - 75) / 6);
    const unadjusted = Math.max(5, Math.min(26, (baseCleanSheets + Math.floor(Math.random() * 5 - 2)) * perf));
    cleanSheets = Math.max(share < 1 ? 1 : 2, Math.round(unadjusted * matchesRatio * share));
  } else if (player.position === 'delantero') {
    const physicalBonus = ((s.potencia ?? 65) - 65) * 0.14;
    const dribbleBonus = ((s.gambeta ?? 65) - 65) * 0.10;
    const baseGoals = Math.round((s.definicion / 100) * 26 + physicalBonus + dribbleBonus) + (effectiveForm * 3) + Math.round((club.reputation - 75) / 8);
    const unadjusted = Math.max(4, Math.min(48, (baseGoals + Math.floor(Math.random() * 8 - 4)) * perf));
    goals = Math.max(share < 1 ? 1 : 2, Math.round(unadjusted * matchesRatio * share));
    const dribbleAssists = Math.max(0, (s.gambeta ?? 60) - 55) * 0.18 * share;
    assists = Math.max(share < 1 ? 0 : 1, Math.floor(goals * 0.28 + dribbleAssists + Math.random() * (4 * share)));
  } else if (player.position === 'defensor') {
    const defAbility = ((s.marca ?? overall) * 0.45 + (s.cruce ?? overall) * 0.35 + (s.juego_aereo ?? overall) * 0.20);
    const baseCleanSheets = Math.round((defAbility / 100) * 15) + (effectiveForm > 0 ? 3 : 0) + Math.round((club.reputation - 75) / 6);
    const unadjusted = Math.max(4, Math.min(24, (baseCleanSheets + Math.floor(Math.random() * 5 - 2)) * perf));
    cleanSheets = Math.max(share < 1 ? 1 : 2, Math.round(unadjusted * matchesRatio * share));
    goals = Math.max(0, Math.round((((s.juego_aereo ?? 60) - 55) * 0.14 + Math.random() * 3) * matchesRatio * share));
    assists = Math.max(0, Math.floor(Math.random() * (3 * share)));
  } else {
    const creativeBonus = ((s.gambeta ?? 65) - 65) * 0.12;
    const baseAssists = Math.round((s.pegada / 100) * 20 + creativeBonus) + (effectiveForm * 2) + Math.round((club.reputation - 75) / 9);
    const unadjusted = Math.max(5, Math.min(32, (baseAssists + Math.floor(Math.random() * 6 - 3)) * perf));
    assists = Math.max(share < 1 ? 1 : 3, Math.round(unadjusted * matchesRatio * share));
    const dribbleGoals = Math.max(0, (s.gambeta ?? 60) - 55) * 0.22 * share;
    goals = Math.max(share < 1 ? 0 : 1, Math.floor(assists * 0.35 + dribbleGoals + Math.random() * (5 * share)));
  }

  const tmBonus = teammateProductionBonus(player);
  const tactic = tacticalFit(getCoach(player), player);
  const role = tactic.role;
  const scaleFactor = getLeagueTierProfile(club).productionMult * getAdaptationFactor(player) * tactic.prodMult;
  const scaleProd = (val, mult = 1) => (val > 0 ? Math.max(share < 1 ? 0 : 1, Math.round(val * scaleFactor * mult)) : 0);
  const styleBias = TACTICAL_STYLES[tactic.tacticalStyle.id] || { goalBias: 1, assistBias: 1 };

  goals = Math.max(0, scaleProd(goals, (role.goalsMult || 1) * styleBias.goalBias) + (share < 1 ? Math.round(tmBonus.goalsDelta * 0.5) : tmBonus.goalsDelta));
  assists = Math.max(0, scaleProd(assists, (role.assistsMult || 1) * styleBias.assistBias) + (share < 1 ? Math.round(tmBonus.assistsDelta * 0.5) : tmBonus.assistsDelta));
  cleanSheets = Math.max(0, scaleProd(cleanSheets, role.cleanMult || 1) + (share < 1 ? Math.round(tmBonus.cleanSheetsDelta * 0.5) : tmBonus.cleanSheetsDelta));

  return { goals, assists, cleanSheets };
}

function computeTeamPower(player, overall, effectiveForm, appearances, scheduledMatches) {
  const club = player.currentClub;
  const s = player.stats || {};
  const chemistry = player.lockerRoomChemistry ?? 70;
  const chemBonus = (chemistry - 70) * 0.2;
  const difficulty = getDifficulty(player);
  const tactic = tacticalFit(getCoach(player), player);

  // Secondary attributes influence team strength meaningfully per position
  let roleImpact = 0;
  if (player.position === 'delantero') {
    roleImpact = ((s.potencia ?? 65) - 65) * 0.08 + ((s.gambeta ?? 65) - 65) * 0.08;
  } else if (player.position === 'enganche') {
    roleImpact = ((s.liderazgo ?? 65) - 65) * 0.18 + ((s.gambeta ?? 65) - 65) * 0.06;
  } else if (player.position === 'arquero') {
    roleImpact = ((s.mando ?? 65) - 65) * 0.16 + ((s.salida ?? 65) - 65) * 0.10;
  } else if (player.position === 'defensor') {
    roleImpact = ((s.marca ?? 65) - 65) * 0.16 + ((s.juego_aereo ?? 65) - 65) * 0.10 + ((s.liderazgo ?? 65) - 65) * 0.12;
  }

  const captainImpact = player.isClubCaptain ? 2 : 0;
  const { powerDelta } = teammateProductionBonus(player);
  const clubRivalSynergy = Math.min(2, (player.rivals || []).filter(r => !r.retired && r.clubId === club.id && r.ovr >= 78).length);
  const minutesShare = Math.min(1, appearances / Math.max(1, scheduledMatches));
  const impact = (overall - club.reputation) * 0.4 + chemBonus + roleImpact + captainImpact
    + tactic.teamBonus + traitTeamPowerBonus(player) + powerDelta + clubRivalSynergy + effectiveForm * 1.5 - (1 - getAdaptationFactor(player)) * 12;
  return club.reputation + impact * minutesShare + difficulty.powerAdj;
}

function computeNationalActivity(player, overall, keyMatches) {
  const isCalledUp = playsForNationalTeam(player);
  const intlTournament = isCalledUp ? getInternationalTournamentInfo(player.seasonsPlayed, player.country) : null;
  if (!isCalledUp || !intlTournament) return null;

  const isGk = player.position === 'arquero';
  const country = getCountryById(player.country);
  const isCaptain = getNationalCareer(player).status === 'captain';
  const ntKeyMatch = keyMatches.find(r => r.kind === 'seleccion');

  let tournamentDetail = null;
  let qualWindow = null;
  let intlMatches;
  if (intlTournament.isMajor) {
    tournamentDetail = simulateNationalTournament({
      countryId: player.country,
      overall,
      isCaptain,
      isWorldCup: Boolean(intlTournament.isWorldCup),
      adj: getDifficulty(player).cupAdj,
      featuredMatch: ntKeyMatch,
      checkQualifiers: true,
      prevCampaign: player.qualifiersCampaign || null,
      seasonsPlayed: player.seasonsPlayed || 0,
    });
    intlMatches = tournamentDetail.matches;
  } else {
    qualWindow = simulateQualifyingWindow({
      countryId: player.country,
      overall,
      isCaptain,
      seasonsPlayed: player.seasonsPlayed || 1,
      prevCampaign: player.qualifiersCampaign || null,
      adj: getDifficulty(player).cupAdj,
    });
    intlMatches = qualWindow.seasonMatches;
  }
  const clubContinent = getLeague(player.currentClub?.league)?.continent;
  const travelWear = clubContinent && country.continent && clubContinent !== country.continent
    ? (intlTournament.isMajor ? 2 : 3)
    : 0;

  let intlGoals = 0;
  let intlAssists = 0;
  let intlCleanSheets = 0;

  if (isGk || player.position === 'defensor') {
    intlCleanSheets = Math.max(1, Math.floor(intlMatches * 0.45 + (overall > 80 ? 1 : 0)));
    if (player.position === 'defensor') intlGoals = Math.random() < 0.35 ? 1 : 0;
  } else if (player.position === 'delantero') {
    intlGoals = Math.max(1, Math.floor(intlMatches * 0.6 + Math.random() * 2));
    intlAssists = Math.floor(intlGoals * 0.3);
  } else {
    intlAssists = Math.max(1, Math.floor(intlMatches * 0.5 + Math.random() * 2));
    intlGoals = Math.floor(intlAssists * 0.4);
  }

  if (ntKeyMatch) {
    const ratio = (intlMatches - 1) / Math.max(1, intlMatches);
    intlGoals = Math.round(intlGoals * ratio) + (ntKeyMatch.contribution?.goals || 0);
    intlAssists = Math.round(intlAssists * ratio) + (ntKeyMatch.contribution?.assists || 0);
    intlCleanSheets = Math.round(intlCleanSheets * ratio) + (ntKeyMatch.contribution?.cleanSheets || 0);
  }

  const reachedNationalFinal = Boolean(tournamentDetail?.reachedFinal);
  const opponent = tournamentDetail?.finalOpponent || null;

  return {
    calledUp: true,
    tournament: intlTournament,
    countryName: country.name,
    countryFlag: country.flag,
    nationalTeamName: country.nationalTeam,
    matches: intlMatches,
    goals: intlGoals,
    assists: intlAssists,
    cleanSheets: intlCleanSheets,
    reachedFinal: reachedNationalFinal,
    finalTournament: reachedNationalFinal ? intlTournament.name : null,
    opponentCountry: opponent?.id || null,
    opponentName: opponent?.name || null,
    groupTable: tournamentDetail?.groupTable || null,
    groupPosition: tournamentDetail?.groupPosition || null,
    groupPoints: tournamentDetail?.groupPoints ?? null,
    knockoutLog: tournamentDetail?.knockoutLog || null,
    reached: tournamentDetail?.reached || qualWindow?.statusLabel || null,
    eliminatedBy: tournamentDetail?.eliminatedBy || null,
    qualified: tournamentDetail?.qualified ?? qualWindow?.qualified ?? true,
    qualifiersCampaign: qualWindow || tournamentDetail?.qualifiersCampaign || null,
    travelWear,
  };
}

function buildTableRows(scoredClubs, club) {
  const sorted = [...scoredClubs].sort(compareLeagueRows);
  const playerPosition = sorted.findIndex(c => c.clubId === club.id) + 1;
  const playerPoints = sorted[playerPosition - 1].points;
  const total = sorted.length;
  const league = getLeague(club.league);
  const fullTable = sorted.map((team, idx) => ({
    ...team,
    pos: idx + 1,
    name: team.shortName,
    isPlayerTeam: team.clubId === club.id,
    zone: idx === 0 ? 'campeon'
      : qualificationForPosition(club.league, idx + 1) ? 'copa'
      : league.relegations && idx >= total - league.relegations ? 'descenso' : 'medio',
  }));
  const miniTable = fullTable.slice(0, 5);
  if (playerPosition > 5) miniTable.push(fullTable[playerPosition - 1]);
  return { sorted, fullTable, miniTable, playerPosition, playerPoints, total };
}

function leagueStanding(rows, club) {
  const { fullTable, miniTable, playerPosition, playerPoints, total } = buildTableRows(rows, club);
  return {
    fullTable,
    miniTable,
    position: playerPosition,
    points: playerPoints,
    leaderPoints: fullTable[0].points,
    totalTeams: total,
    league: club.league,
  };
}

function clubsInLeague(club) {
  return [...CLUBS.filter(c => c.league === club.league && c.id !== club.id), club];
}

const PRODUCTION_FIELDS = ['goals', 'assists', 'cleanSheets'];

function playerMatchScore(match, clubId) {
  return match.home === clubId ? { gf: match.gf, ga: match.ga } : { gf: match.ga, ga: match.gf };
}

function isLeagueKeyMatch(result) {
  return result.kind === 'clasico' || result.kind === 'decisivo';
}

export function resolveKeyMatchResult(player, event, won, auto) {
  const club = player.currentClub;
  const opponent = CLUBS.find(c => c.id === event.opponentClubId || c.name === event.opponentName);
  const score = scoreForWinner(simulateScore(event.kind === 'seleccion' ? getNationalTeamOvr(player.country) : club.reputation,
    event.kind === 'seleccion' ? getNationalTeamOvr(event.opponentCountry) : event.opponentRep ?? opponent?.reputation ?? 78), won);
  const contribution = {};
  if (won) {
    if (event.minigame === 'throughball') contribution.assists = 1;
    else if (['penalty', 'freekick', 'header', 'dribble'].includes(event.minigame)) contribution.goals = 1;
  }
  if (score.ga === 0 && ['arquero', 'defensor'].includes(player.position)) contribution.cleanSheets = 1;
  return { ...event, clubId: club.id, opponentClubId: event.opponentClubId ?? opponent?.id, won, auto, score, contribution };
}

function simulateCareerLeagueHalf(player, { clubs, available, effectiveForm, keyMatches, previous = [], away = false, allowDecider = false }) {
  const club = player.currentClub;
  const power = computeTeamPower(player, getPlayerOverall(player), effectiveForm, available.minutes / 90, clubs.length - 1);
  const powerByClub = { [club.id]: power };
  const fixtures = makeLeagueFixtures(clubs, away);
  const overrides = {};
  for (const key of keyMatches.filter(isLeagueKeyMatch)) {
    if (key.clubId !== club.id) continue;
    const fixture = fixtures.find(f => (f.home === club.id && f.away === key.opponentClubId)
      || (f.away === club.id && f.home === key.opponentClubId));
    if (!fixture) continue;
    const { gf, ga } = key.score;
    overrides[`${fixture.home}:${fixture.away}`] = fixture.home === club.id ? { gf, ga } : { gf: ga, ga: gf };
  }

  const candidate = allowDecider && previous.find(r => r.clubId !== club.id);
  const pending = candidate && fixtures.find(f => (f.home === club.id && f.away === candidate.clubId)
    || (f.away === club.id && f.home === candidate.clubId));
  const pendingKey = pending && `${pending.home}:${pending.away}`;
  const lastFixture = pending && !overrides[pendingKey] ? pending : null;
  const half = simulateLeagueFixtures(clubs, fixtures.filter(f => f !== lastFixture), { previous, powerByClub, overrides });
  if (!lastFixture) return { ...half, power };

  const opponent = clubs.find(c => c.id === candidate.clubId);
  const home = lastFixture.home === club.id;
  const score = simulateScore(power, opponent.reputation, { home });
  const finish = (result) => {
    const { gf, ga } = result;
    return simulateLeagueFixtures(clubs, [lastFixture], {
      previous: half.rows,
      overrides: { [pendingKey]: home ? { gf, ga } : { gf: ga, ga: gf } },
    });
  };
  const win = finish(scoreForWinner(score, true));
  const lose = finish(scoreForWinner(score, false));
  const finished = finish(score);
  if (win.rows[0].clubId === club.id && lose.rows[0].clubId === opponent.id) {
    return {
      ...half,
      power,
      decider: {
        opponent: opponent.name, opponentClubId: opponent.id, leading: half.rows[0].clubId === club.id,
        standings: {
          win: leagueStanding(win.rows, club),
          lose: leagueStanding(lose.rows, club),
          simulated: leagueStanding(finished.rows, club),
        },
        scores: { win: playerMatchScore(win.matches[0], club.id), lose: playerMatchScore(lose.matches[0], club.id), simulated: score },
      },
    };
  }
  return { rows: finished.rows, matches: [...half.matches, ...finished.matches], power };
}

function getHalfAvailability(position, scheduledMatches, baseMatches, suspension, squadRole, plan) {
  const medicallyMissed = Math.min(scheduledMatches, plan?.out || 0);
  const missedMatches = Math.min(scheduledMatches, medicallyMissed + suspension);
  const medicalAvailability = 1 - medicallyMissed / Math.max(1, scheduledMatches);
  const appearances = Math.max(0, Math.round(baseMatches * medicalAvailability) - suspension);
  const recovery = advanceMedicalPlan(plan, scheduledMatches, appearances, squadRole.minutesPerAppearance, position);
  return { baseMatches, missedMatches, medicallyMissed, ...recovery };
}

function preparePhysicalRound(player, { schedule, squadRole, suspension, startEnergy, startFatigue, incoming, injury }) {
  const baseMatches = computeBaseMatches(player, schedule.league, squadRole);
  const availability = plan => getHalfAvailability(player.position, schedule.league, baseMatches, suspension, squadRole, plan);
  const projected = availability(incoming);
  const projectedCondition = roundCondition(player, { schedule, available: projected, startEnergy, startFatigue });
  const roundInjury = injury !== undefined ? injury : incoming?.out ? null
    : calculateInjury(player, { halfSeason: true, condition: projectedCondition });
  const available = roundInjury ? availability(medicalPlan(incoming, roundInjury)) : projected;
  const inputs = { schedule, available, startEnergy, startFatigue, quickReturn: roundInjury?.choice === 'quick' };
  return { injury: roundInjury, available, inputs, condition: roundCondition(player, inputs) };
}

function performanceUnderLoad(condition) {
  return energyPerformance((condition.startEnergy + condition.endEnergy) / 2 - condition.fatigue / 3);
}

function normalizeKeyResults(player, results) {
  return results.map(result => result.score ? result : resolveKeyMatchResult(player, result, result.won, result.auto));
}

function getHalfProduction(player, { matches, minutes }, scheduledMatches, effectiveForm, perf, keyMatches, leagueMatches, decider = null) {
  const club = player.currentClub;
  const clubKeys = keyMatches.filter(k => k.kind !== 'seleccion' && k.clubId === club.id);
  const appearances = clubKeys.slice(0, matches);
  const playedDecider = Boolean(decider && matches > appearances.length);
  const regularMatches = matches - appearances.length - Number(playedDecider);
  const keyOpponents = new Set(clubKeys.filter(isLeagueKeyMatch).map(k => k.opponentClubId));
  const scores = leagueMatches.filter(m => (m.home === club.id && !keyOpponents.has(m.away))
    || (m.away === club.id && !keyOpponents.has(m.home))).slice(0, regularMatches).map(m => playerMatchScore(m, club.id));
  const teamGoals = scores.reduce((sum, score) => sum + score.gf, 0);
  const reference = computeSeasonProduction(player, {
    overall: getPlayerOverall(player), club, effectiveForm, perf, matchesRatio: 1, share: 0.5,
  });
  const averageMinutes = matches ? minutes / matches : 0;
  const ratio = (scores.length / Math.max(1, scheduledMatches)) * Math.min(1, averageMinutes / 85);
  const goals = Math.min(teamGoals, Math.round(reference.goals * ratio));
  const assists = Math.min(teamGoals - goals, Math.round(reference.assists * ratio));
  const cleanSheets = ['arquero', 'defensor'].includes(player.position) ? scores.filter(score => score.ga === 0).length : 0;
  const key = Object.fromEntries(PRODUCTION_FIELDS.map(stat => [stat, appearances.reduce((sum, match) => sum + (match.contribution?.[stat] || 0), 0)]));
  return {
    goals: goals + key.goals, assists: assists + key.assists, cleanSheets: cleanSheets + key.cleanSheets,
    playedDecider,
  };
}

function computeClubRelationships(player, { seasonGoals, seasonAssists, seasonCleanSheets, missedMatches, reachedFinal, workload }) {
  const isGk = player.position === 'arquero';
  const s = player.stats || {};
  let newManagerRel = player.managerRelationship ?? 65;
  let newChemistry = player.lockerRoomChemistry ?? 70;
  if (reachedFinal || (player.position === 'delantero' && seasonGoals >= 18) || (player.position === 'enganche' && seasonAssists >= 15) || ((isGk || player.position === 'defensor') && seasonCleanSheets >= 12)) {
    newManagerRel = Math.min(100, newManagerRel + 4);
    newChemistry = Math.min(100, newChemistry + 3);
  } else if (missedMatches > 12) {
    newManagerRel = Math.max(25, newManagerRel - 2);
  }
  const leaderStat = (player.position === 'enganche' || player.position === 'defensor') ? (s.liderazgo || 0) : player.position === 'arquero' ? (s.mando || 0) : 0;
  if (leaderStat >= 85) newChemistry = Math.min(100, newChemistry + 2);
  else if (leaderStat >= 75) newChemistry = Math.min(100, newChemistry + 1);
  newManagerRel = Math.max(0, Math.min(100, newManagerRel + workload.dt));
  return { newManagerRel, newChemistry };
}

function computeEnergyRecovery(player, endEnergy) {
  const recovery = 30
    + (player.lifestyle?.includes('kinesiologo_veterano') ? 8 : 0)
    + (player.lifestyle?.includes('fisio_personal') ? 6 : 0)
    + (player.lifestyle?.includes('mansion_nordelta') ? 4 : 0);
  return Math.max(20, Math.min(100, endEnergy + recovery));
}

function rollCardSuspension(player, half = false) {
  const p = player?.persona || 0;
  if (p > -45) return 0;
  const baseChance = p <= -75 ? 0.55 : 0.35;
  const chance = half ? baseChance * 0.55 : baseChance;
  if (Math.random() >= chance) return 0;
  return half ? 1 : 1 + Math.floor(Math.random() * 2);
}

export function simulateSeasonMatches(player, options = {}) {
  const results = player.seasonInProgress?.results || [];
  const firstKey = results.findIndex(result => !result.isTitle);
  const splitAt = firstKey >= 0 ? firstKey + 1 : results.length;
  const firstHalf = simulateFirstHalf({
    ...player, seasonInProgress: { ...player.seasonInProgress, results: results.slice(0, splitAt) },
  }, options.injuryRound === 1 ? { injury: options.injury } : undefined);
  return simulateSecondHalf(player, firstHalf, { ...options, injury: options.injuryRound === 1 ? undefined : options.injury });
}

/** Simulate the first half up to the mid-season checkpoint. */
export function simulateFirstHalf(player, { injury: prescribedInjury } = {}) {
  const club = player.currentClub;
  const clubs = clubsInLeague(club);
  const scheduledMatches = clubs.length - 1;
  const effectiveForm = getEffectiveForm(player);
  const workload = getWorkload(player);
  const cardSuspension = rollCardSuspension(player, true);
  const suspension = Math.ceil((player.nextSeasonMods?.suspension || 0) / 2) + cardSuspension;
  const squadRole = getSquadRole(player, { round: null });
  const keyMatches = normalizeKeyResults(player, player.seasonInProgress?.results || []);
  const schedule = {
    league: scheduledMatches,
    continental: Math.floor(continentalGroupMatchCount(player) / 2),
    cup: 0, national: 0, supercups: keyMatches.filter(result => result.isTitle).length,
  };
  const { injury, available, condition } = preparePhysicalRound(player, {
    schedule, squadRole, suspension, startEnergy: player.energy ?? 100, startFatigue: player.fatigue ?? 0,
    incoming: player.recovery, injury: prescribedInjury,
  });
  const half = simulateCareerLeagueHalf(player, { clubs, available, effectiveForm, keyMatches });
  const production = getHalfProduction(player, available, scheduledMatches, effectiveForm, performanceUnderLoad(condition), keyMatches, half.matches);

  const recentForm = half.matches.filter(m => m.home === club.id || m.away === club.id).slice(-5).map(match => {
    const { gf, ga } = playerMatchScore(match, club.id);
    return gf > ga ? 'G' : gf === ga ? 'E' : 'P';
  });
  const recentWins = recentForm.filter(x => x === 'G').length;
  const recentLosses = recentForm.filter(x => x === 'P').length;
  const streakLabel = recentLosses === 0
    ? (recentWins >= 4 ? '🔥 Racha arrolladora' : '🛡️ Invicto')
    : recentWins >= 3 ? '📈 Buen envión'
    : recentWins === 0 ? '🚨 Urgido de victorias'
    : '⚖️ Racha irregular';
  return {
    ...available,
    squadRole,
    goals: production.goals,
    assists: production.assists,
    cleanSheets: production.cleanSheets,
    workload: workload.id,
    startEnergy: player.energy ?? 100,
    midEnergy: condition.endEnergy,
    condition,
    injury,
    cardSuspension,
    keyMatches,
    keyResultCount: keyMatches.length,
    scheduledMatches,
    clubId: club.id,
    leagueId: club.league,
    leagueRows: half.rows,
    halfPointsByClub: Object.fromEntries(half.rows.map(c => [c.clubId, c.points])),
    roundProduction: { ...production, ...available },
    streak: { recentForm, label: streakLabel },
    standing: leagueStanding(half.rows, club),
  };
}

function withNationalAvailability(activity, minutes) {
  if (!activity) return null;
  const matches = Math.min(activity.matches, Math.round(minutes / 90));
  if (matches === activity.matches) return activity;
  const share = matches / activity.matches;
  return {
    ...activity, matches,
    goals: Math.round((activity.goals || 0) * share),
    assists: Math.round((activity.assists || 0) * share),
    cleanSheets: Math.round((activity.cleanSheets || 0) * share),
    reachedFinal: matches > 0 && activity.reachedFinal,
  };
}

function secondHalfSchedule(league, competitions, clubId, national, firstGroupMatches) {
  const continental = clubCompetitionMatches(competitions.continental, clubId);
  return {
    league,
    cup: clubCompetitionMatches(competitions.cup, clubId).rounds,
    continental: continental.rounds + Math.max(0, continental.group - firstGroupMatches),
    national, supercups: 0,
  };
}

export function refreshSeasonCondition(player, seasonResult, { restedMinutes = 0 } = {}) {
  const inputs = seasonResult.conditionInputs;
  if (!inputs) return seasonResult;
  const { league, national } = inputs.schedule;
  const schedule = secondHalfSchedule(league, seasonResult.competitions, player.currentClub.id, national, inputs.firstGroupMatches);
  const available = restedMinutes ? { ...inputs.available, minutes: Math.max(0, inputs.available.minutes - restedMinutes) } : inputs.available;
  const revised = { ...inputs, schedule, available };
  const condition = roundCondition(player, revised);
  return {
    ...seasonResult,
    conditionInputs: revised,
    condition,
    endEnergy: condition.endEnergy,
    nextEnergy: computeEnergyRecovery(player, condition.endEnergy),
  };
}

export function simulateSecondHalf(player, firstHalf, { interactiveSemis = false, injury, competitionResults = null } = {}) {
  const club = player.currentClub;
  const clubs = clubsInLeague(club);
  const scheduledMatches = clubs.length - 1;
  const overall = getPlayerOverall(player);
  const effectiveForm = getEffectiveForm(player);
  const workload = getWorkload(player);
  const startSecondEnergy = firstHalf.midEnergy ?? player.energy ?? 100;
  const startFatigue = firstHalf.midFatigue ?? firstHalf.condition?.fatigue ?? player.fatigue ?? 0;
  const previousMedical = medicalPlan(null, firstHalf.injury);
  const incoming = firstHalf.condition ? firstHalf.recovery
    : advanceMedicalPlan(previousMedical, firstHalf.scheduledMatches ?? scheduledMatches, firstHalf.matches ?? 0, 0, player.position).recovery;
  const cardSusp2 = rollCardSuspension(player, true);
  const suspension = Math.floor((player.nextSeasonMods?.suspension || 0) / 2) + cardSusp2;
  const squadRole = getSquadRole(player, { round: firstHalf });
  const oldResults = player.seasonInProgress?.results || [];
  const playedAtMidseason = firstHalf.keyMatches || oldResults.filter(result => !result.isTitle).slice(0, firstHalf.keyWinsCount || 0);
  const completed = firstHalf.keyResultCount ?? (oldResults.filter(result => result.isTitle).length + playedAtMidseason.length);
  const storedKeys = firstHalf.keyMatches || oldResults.slice(0, completed);
  const newResults = normalizeKeyResults(player, oldResults.slice(completed));
  const keyMatches = [...storedKeys, ...newResults];
  const difficulty = getDifficulty(player);
  const scheduledMinutes = Math.max(0, scheduledMatches - (incoming?.out || 0)) * squadRole.factor * squadRole.minutesPerAppearance;
  const cupPower = computeTeamPower(player, overall, effectiveForm, scheduledMinutes / 90, scheduledMatches);
  const cups = {
    cup: competitionResults && 'cup' in competitionResults
      ? competitionResults.cup
      : simulateDomesticCup(club, cupPower, difficulty.cupAdj, { deferSemis: interactiveSemis }),
    continental: competitionResults && 'continental' in competitionResults
      ? competitionResults.continental
      : simulateContinental(getContinentalEntry(player), club, cupPower, difficulty.cupAdj, {
          deferSemis: interactiveSemis,
          qualifications: player.competitionWorld?.qualifications,
          featuredMatch: keyMatches.find(k => k.kind === 'copa' && k.clubId === club.id),
        }),
    national: competitionResults && 'national' in competitionResults
      ? competitionResults.national
      : computeNationalActivity(player, overall, keyMatches),
  };
  const firstGroupMatches = firstHalf.clubId === club.id && firstHalf.condition
    ? firstHalf.condition.load.schedule.continental : Math.floor(clubCompetitionMatches(cups.continental, club.id).group / 2);
  const schedule = secondHalfSchedule(scheduledMatches, cups, club.id, cups.national?.matches ?? 0, firstGroupMatches);
  const { injury: secondInjury, available, inputs, condition } = preparePhysicalRound(player, {
    schedule, squadRole, suspension, startEnergy: startSecondEnergy, startFatigue, incoming, injury,
  });

  const currentLeague = firstHalf.leagueId ?? firstHalf.standing?.league ?? (firstHalf.winterTransferredTo ? player.loan && getClubById(player.loan.parentClubId)?.league : club.league);
  const changedLeague = currentLeague && club.league !== currentLeague;
  const previous = changedLeague
    ? simulateLeagueFixtures(clubs, makeLeagueFixtures(clubs)).rows
    : firstHalf.leagueRows ?? Object.entries(firstHalf.halfPointsByClub || {}).map(([clubId, points]) => ({ clubId: Number(clubId), points }));
  const half = simulateCareerLeagueHalf(player, {
    clubs, available, effectiveForm, keyMatches: newResults, previous, away: true,
    allowDecider: interactiveSemis && available.matches > 0 && !getLeague(club.league).secondTier,
  });
  const standing = leagueStanding(half.rows, club);
  const production = getHalfProduction(player, available, scheduledMatches, effectiveForm, performanceUnderLoad(condition), newResults, half.matches, half.decider);
  const previousLeagueClubs = changedLeague ? CLUBS.filter(c => c.league === currentLeague) : [];
  const worldTables = changedLeague && firstHalf.leagueRows ? {
    [currentLeague]: simulateLeagueFixtures(previousLeagueClubs, makeLeagueFixtures(previousLeagueClubs, true), { previous: firstHalf.leagueRows }).rows,
  } : {};
  const nationalActivity = withNationalAvailability(cups.national, condition.load.byCompetition.national);
  const competitions = {
    league: leagueOutcome(club, half.rows, standing.position, { played: true, decider: half.decider }),
    cup: cups.cup,
    continental: cups.continental,
  };
  const pendingSemis = [competitions.cup?.pendingSemifinal, competitions.continental?.pendingSemifinal].filter(Boolean);
  const finals = buildFinals(club, competitions);
  const reachedFinal = finals.length > 0;
  const prior = firstHalf.roundProduction || firstHalf;
  const seasonGoals = firstHalf.goals + production.goals;
  const seasonAssists = firstHalf.assists + production.assists;
  const seasonCleanSheets = firstHalf.cleanSheets + production.cleanSheets;
  const missedMatches = firstHalf.missedMatches + available.missedMatches;
  const endEnergy = condition.endEnergy;
  const { newManagerRel, newChemistry } = computeClubRelationships(player, {
    seasonGoals, seasonAssists, seasonCleanSheets, missedMatches, reachedFinal, workload,
  });

  return {
    workload: workload.id,
    startEnergy: firstHalf.startEnergy,
    firstHalfCondition: firstHalf.condition,
    conditionInputs: { ...inputs, firstGroupMatches, nationalCompetition: cups.national },
    condition,
    recovery: available.recovery,
    endEnergy,
    keyMatches,
    matches: firstHalf.matches + available.matches,
    minutes: (firstHalf.minutes ?? firstHalf.matches * 75) + available.minutes,
    squadRole,
    baseMatches: firstHalf.baseMatches + available.baseMatches,
    missedMatches,
    cardSuspension: (firstHalf.cardSuspension || 0) + cardSusp2,
    goals: seasonGoals,
    assists: seasonAssists,
    cleanSheets: seasonCleanSheets,
    earnings: Math.round(player.salary || computeSalary(club, overall)),
    reachedFinal,
    finalTournament: finals[0]?.tournament || null,
    finals,
    pendingSemis,
    competitions,
    injury: secondInjury || firstHalf.injury,
    injuryRound: secondInjury ? 2 : 1,
    playedDecider: production.playedDecider,
    roundProduction: { ...production, ...available },
    previousRound: { clubId: firstHalf.clubId ?? player.loan?.parentClubId ?? club.id, ...prior },
    nextEnergy: computeEnergyRecovery(player, endEnergy),
    newManagerRel,
    newChemistry,
    nationalTeam: nationalActivity,
    objective: getClubObjective(club),
    leagueStanding: standing,
    worldTables,
  };
}

/**
 * Natural development: young players grow, veterans decline.
 * Returns { stats, changes } where changes = { stat: delta }.
 */
export function applySeasonDevelopment(player, seasonData) {
  const stats = { ...player.stats };
  const changes = {};
  const age = player.age; // age AFTER the season was played
  const isWonderkid = player.archetype === 'pibe_maravilla';
  const keyStat = getKeyStat(player.position);
  const profile = getAgingProfile(player.position);
  const support = player.lifestyle?.includes('kinesiologo_veterano') || player.lifestyle?.includes('preparador_elite');
  const active = seasonParticipation(seasonData) >= 0.34;
  const bump = (k, d) => {
    if (stats[k] === undefined || d === 0) return;
    const before = stats[k];
    stats[k] = Math.max(45, Math.min(99, stats[k] + d));
    const real = stats[k] - before;
    if (real !== 0) changes[k] = (changes[k] || 0) + real;
  };

  const matches = seasonData?.matches;
  const veryLowMinutes = typeof matches === 'number' && age <= 24 && matches < 14;
  const limitedMinutes = typeof matches === 'number' && age <= 24 && matches >= 14 && matches < 22;

  Object.keys(stats).forEach(k => {
    let d = 0;
    if (age <= 21) {
      if (veryLowMinutes) d = Math.random() < (isWonderkid ? 0.45 : 0.25) ? 1 : 0;
      else if (limitedMinutes) d = Math.floor(Math.random() * (isWonderkid ? 3 : 2));
      else d = Math.floor(Math.random() * (isWonderkid ? 4 : 3)); // 0..+2 (0..+3 wonderkid)
    }
    else if (age <= 25) d = Math.random() < (veryLowMinutes ? 0.15 : 0.5) ? 1 : 0;
    else if (age <= 28) d = Math.random() < 0.25 ? 1 : 0;
    else d = veteranAttributeChange(profile, k, { age, active, support });
    bump(k, d);
  });

  // Great seasons sharpen your main weapon
  const greatSeason = (player.position === 'delantero' && seasonData.goals >= 20)
    || (player.position === 'enganche' && seasonData.assists >= 16)
    || ((player.position === 'arquero' || player.position === 'defensor') && seasonData.cleanSheets >= 14);
  const adaptedSkill = age < 30 ? keyStat : profile.veteranSkill;
  if (greatSeason && (age < 30 || (age < profile.craft[adaptedSkill] && !(changes[adaptedSkill] > 0)))) bump(adaptedSkill, 1);
  // Kids who play every week grow faster (the point of a loan)
  if (age <= 22 && seasonData.matches >= 30) bump(keyStat, 1);
  // Competing in a Top-5 European league sharpens top prospects
  if (getLeagueTierProfile(player.currentClub).growthEdge > 0 && age <= 24 && (seasonData?.matches ?? 0) >= 20) {
    bump(keyStat, 1);
  }

  // Serious injuries leave a mark
  if (seasonData.injury?.statImpact) {
    Object.entries(seasonData.injury.statImpact).forEach(([k, v]) => bump(k, v));
  }

  return { stats, changes };
}

// ---------------------------------------------------------------------------
// Injuries with a decision: rush back (risk of relapse) or a full recovery
// ---------------------------------------------------------------------------
export const RELAPSE_CHANCE = { leve: 0.2, moderada: 0.3, grave: 0.45 };

/** Only injuries that cost a real chunk of the season ask you to decide. */
export const injuryNeedsDecision = (injury) => Boolean(injury) && injury.missedMatches >= 8 && !injury.choice;

/**
 * Apply the recovery choice to a simulated season.
 * - 'full': you miss every match, but no lasting damage.
 * - 'quick': you're back in about half the time; with a relapse you miss even more and it leaves a mark.
 */
export function applyInjuryChoice(result, choice, rng = Math.random) {
  const injury = result.injury;
  if (!injury || injury.choice) return result;
  const missed = injury.missedMatches;
  let delta = 0;
  let next = { ...injury, choice };
  if (choice === 'quick') {
    const relapse = rng() < (RELAPSE_CHANCE[injury.type] ?? 0.3);
    if (relapse) {
      delta = -Math.round(missed * 0.35);
      next = {
        ...next,
        relapse: true,
        missedMatches: missed - delta,
        statImpact: { ...(injury.statImpact || {}), resistencia: (injury.statImpact?.resistencia || 0) - 2 },
        outcome: `Volviste antes y recaíste: otras ${-delta} fechas afuera y la lesión te dejó secuelas.`,
      };
    } else {
      delta = Math.round(missed * 0.5);
      next = { ...next, relapse: false, missedMatches: missed - delta, outcome: `Te apuraste y salió bien: volviste ${delta} fechas antes.` };
    }
  } else {
    next = { ...next, statImpact: null, outcome: 'Respetaste los plazos de recuperación. Si la lesión fue importante, volvés de a poco.' };
  }
  const matches = Math.max(0, Math.min(result.baseMatches ?? Infinity, result.matches + delta));
  const ratio = result.matches > 0 ? matches / result.matches : 1;
  const scale = (v) => Math.max(0, Math.round((v || 0) * ratio));
  return {
    ...result,
    injury: next,
    matches,
    missedMatches: Math.max(0, (result.missedMatches || 0) - delta),
    goals: scale(result.goals),
    assists: scale(result.assists),
    cleanSheets: scale(result.cleanSheets),
    endEnergy: choice === 'quick' && result.endEnergy !== undefined ? Math.max(10, result.endEnergy - 6) : result.endEnergy,
    ...(result.midEnergy !== undefined ? { midEnergy: choice === 'quick' ? Math.max(15, result.midEnergy - 6) : result.midEnergy } : {}),
  };
}

// ---------------------------------------------------------------------------
// Market value: level + last season + age + fame. It decides who comes for you.
// ---------------------------------------------------------------------------
const POSITION_NORM = { delantero: ['goals', 18], enganche: ['assists', 13], arquero: ['cleanSheets', 12], defensor: ['cleanSheets', 12] };

/** How your last season went compared with what's expected for your position (≈0.75..1.3). */
export function performanceIndex(player) {
  const last = player.seasonHistory?.[player.seasonHistory.length - 1];
  if (!last) return 1;
  const [stat, norm] = POSITION_NORM[player.position] || POSITION_NORM.delantero;
  const value = last[stat] ?? (stat === 'assists' ? Math.round((last.goals || 0) * 1.6) : 0);
  let idx = 0.75 + 0.3 * Math.min(1.7, value / norm);
  if (last.wonTitle) idx += 0.05;
  if ((last.matches || 0) < 20) idx -= 0.08;
  idx += (player.form || 0) * 0.02;
  return Math.max(0.75, Math.min(1.3, idx));
}

/** The level clubs see in you (it can be above or below your real level). */
export function marketRating(player) {
  const age = player.age < 30 ? player.age : Math.max(25, player.age - getAgingProfile(player.position).marketDelay);
  const ageAdj = age <= 21 ? 3 : age <= 24 ? 1 : age >= 35 ? -6 : age >= 33 ? -4 : age >= 30 ? -2 : 0;
  return Math.round(getPlayerOverall(player) + (performanceIndex(player) - 1) * 20 + ageAdj);
}

/** Market value in dollars. */
export function marketValue(player) {
  const rating = marketRating(player);
  const raw = 500000 * Math.pow(1.18, rating - 60) * (1 + (player.fame || 0) / 300);
  const step = raw >= 10000000 ? 100000 : 10000;
  return Math.max(50000, Math.round(raw / step) * step);
}

/** "$72,4 M" / "$850 mil" */
export function formatValue(v) {
  if (v >= 1000000) return `$${(v / 1000000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M`;
  return `$${Math.round(v / 1000).toLocaleString('es-AR')} mil`;
}

export function canRequestTransfer(player) {
  return Boolean(
    player
    && !player.isRetired
    && !player.loan
    && (player.contract?.yearsLeft ?? 0) > 0
    && !player.flags?.transferRequested
    && !player.precontract
    && !player.seasonInProgress?.results?.length
  );
}

export function discountedClause(contract) {
  return Math.max(50000, Math.round(((contract?.releaseClause || 0) * 0.5) / 10000) * 10000);
}

/** Demand a transfer while under contract: hits DT rel & idolatry, unlocks discounted clause offers. */
export function requestTransfer(player) {
  if (!canRequestTransfer(player)) return player;
  return {
    ...player,
    managerRelationship: Math.max(0, (player.managerRelationship ?? 65) - 15),
    idolatry: Math.max(0, (player.idolatry ?? 0) - 8),
    flags: { ...(player.flags || {}), transferRequested: true },
  };
}

const ROLE_SALARY = { starter: 1.05, rotation: 0.96, bench: 0.80 };
const RECRUITING_NEEDS = {
  position: 'Busca reforzar tu puesto',
  competition: 'Busca competencia por el puesto',
  depth: 'Busca alternativas para el plantel',
};

export function getRecruitmentPlan(player, club) {
  const { factor, tier, label, competitorOverall, competitorAge } = getSquadRole(player, { club, round: null });
  const schemeFit = getClubSchemeFit(player, club);
  const need = schemeFit.fit === -1
    ? 'mismatch'
    : competitorOverall <= club.reputation - 2 || competitorAge >= 32
      ? 'position'
      : tier === 'bench'
        ? 'depth'
        : 'competition';
  const description = schemeFit.fit === -1
    ? `${schemeFit.scheme}: ${schemeFit.reason}`
    : RECRUITING_NEEDS[need];
  return { clubId: club.id, factor, tier, label, need, description, schemeFit };
}

function wageCeiling(club, role) {
  const level = Math.min(96, club.reputation + (role.tier === 'starter' ? 11 : 8));
  return Math.round(computeSalary(club, level) * 1.28);
}

function canRecruit(player, club, role, transferFee, { ignoreScheme = false } = {}) {
  if (transferFee > computeClubBudget(club)) return false;
  const overall = getPlayerOverall(player);
  const schemeFit = role?.schemeFit || getClubSchemeFit(player, club);
  if (!ignoreScheme && schemeFit.fit === -1 && overall < club.reputation + 5) {
    return false;
  }
  const veteran = player.age >= getAgingProfile(player.position).reviewAge;
  if (veteran && (veteranFitness(player) < 53 || (role.tier === 'bench' && overall < 86))) return false;
  const depthFit = role.tier !== 'bench' || (player.age <= 22 && overall >= club.reputation - 12)
    || (club.reputation >= 85 && overall >= 80);
  const wageFactor = veteran ? 0.42 : player.flags?.transferRequested ? 0.52 : 0.65;
  const wageFloor = (player.salary || 0) * wageFactor;
  return depthFit && wageFloor <= wageCeiling(club, role);
}

function offerWage(club, role, salary) {
  return Math.round(Math.min(wageCeiling(club, role), salary * ROLE_SALARY[role.tier]) / 100) * 100;
}

function allowsVeteranSigning(player, club, overall, isHome = false) {
  if (isHome || (!TOP_FIVE_SET.has(club.league) && club.reputation < 84)) return true;
  const marketAge = player.age - getAgingProfile(player.position).marketDelay;
  return overall >= (marketAge >= 34 ? 87 : marketAge >= 32 ? 84 : 0);
}

function canRenewVeteran(player, role) {
  if (player.age < getAgingProfile(player.position).reviewAge) return true;
  const played = seasonParticipation(player.seasonHistory?.at(-1));
  return veteranFitness(player) >= 53 && (role.tier !== 'bench' || played >= 0.30 || (player.managerRelationship ?? 65) >= 78);
}

function rankByAgentSearch(player, clubs, roleFor, search) {
  if (!search) return clubs;
  const projectedWage = club => offerWage(club, roleFor(club), computeSalary(club, marketRating(player)) * 1.12);
  const qualifies = club => player.competitionWorld?.qualifications
    ? player.competitionWorld.qualifications[club.id]?.tier : estimatedQualification(club)?.tier;
  const scores = new Map(clubs.map(club => {
    const priority = search.priority === 'minutes' ? roleFor(club).factor
      : search.priority === 'salary' ? projectedWage(club)
      : search.priority === 'continental' ? Number(Boolean(qualifies(club))) : 0;
    return [club.id, priority];
  }));
  return [...clubs].sort((a, b) => Number(matchesAgentDestination(search, b)) - Number(matchesAgentDestination(search, a))
    || scores.get(b.id) - scores.get(a.id));
}

export function generateTransferOffers(player, { transferFee = 0, allowRival = true } = {}) {
  // Clubs look at your market value (level + how you played + age), not only your level
  const overall = marketRating(player);
  const currentClub = player.currentClub;
  const offers = [];
  const roleByClub = new Map();
  const roleFor = club => {
    if (!roleByClub.has(club.id)) roleByClub.set(club.id, getRecruitmentPlan(player, club));
    return roleByClub.get(club.id);
  };
  const lawyerMultiplier = player.lifestyle?.includes('abogado_deportivo_top') ? 1.15 : 1.0;
  const fameBoost = (player.fame || 0) / 10;
  const directive = player.agentDirective || DEFAULT_DIRECTIVE;
  const search = getAgentSearch(player);
  const age = player.age ?? 22;
  const profile = getAgingProfile(player.position);
  const marketAge = age - profile.marketDelay;
  const realOvr = getPlayerOverall(player);
  const fame = player.fame || 0;

  // 1. Renewal: small raise over the market value
  const boardAngry = Boolean(player.flags?.boardAngry);
  const renewalSalary = Math.round(Math.max(player.salary || 0, computeSalary(currentClub, overall)) * (boardAngry ? 0.85 : 1.08) * lawyerMultiplier);
  const currentRole = roleFor(currentClub);
  if (canRenewVeteran(player, currentRole)) {
    offers.push({
      club: currentClub,
      isRenewal: true,
      isRival: false,
      salary: renewalSalary,
      role: currentRole,
      message: boardAngry
        ? `La dirigencia de ${currentClub.name} no te perdona la protesta: te ofrece renovar, pero por menos de lo que valés.`
        : `Renovación en ${currentClub.name}: aumento de sueldo y +5 de idolatría por quedarte.`
    });
  }

  // A derby rival only approaches a proven player who can fill a need.
  const targetRival = currentClub.rivals?.includes(search?.clubId) ? search.clubId : null;
  if ((allowRival || targetRival) && currentClub.rivals?.length && overall >= 74) {
    const rival = getClubById(targetRival || currentClub.rivals[0]);
    const role = roleFor(rival);
    const needed = role.tier === 'starter' && (role.need === 'position' || fame >= 55);
    const chance = Math.min(0.3, 0.08 + fame / 1000 + (player.flags?.transferRequested ? 0.08 : 0) + (targetRival ? 0.05 : 0));
    if (rival.id !== currentClub.id && needed && allowsVeteranSigning(player, rival, realOvr)
      && canRecruit(player, rival, role, transferFee) && Math.random() < chance) {
      offers.push({
        club: rival,
        role,
        isRenewal: false,
        isRival: true,
        agentTarget: matchesAgentDestination(search, rival),
        salary: offerWage(rival, role, computeSalary(rival, overall) * 1.45 * lawyerMultiplier),
        message: `Ofertón del clásico rival. ${rival.name} te quiere para reforzar el puesto.`,
      });
    }
  }

  // 3. Clubs that match your level (a bit above or below).
  // Going abroad needs a decent level; the richest leagues want proven players, and elites pass on 32+ veterans.
  const homeLeague = getLeague(currentClub.league);
  const homeContinent = homeLeague.continent;
  const soloNoAgent = hasModifier(player, 'solo_agent');
  // Former clubs you left on good terms
  const homecomingIds = new Set(
    (player.clubHistory || [])
      .filter(h => h.clubId !== currentClub.id && !h.leftAsRival && !(currentClub.rivals || []).includes(h.clubId))
      .map(h => h.clubId)
  );
  // Your agent decides how far the offers can come from
  const agent = getAgent(player);
  const personaPenalty = (player.persona || 0) <= -50 ? 2 : 0;
  const isVeteranDest = (c) => VETERAN_DEST_LEAGUES.has(c.league);
  const canMoveTo = (c) => {
    const lg = getLeague(c.league);
    const isHome = homecomingIds.has(c.id);
    if (!allowsVeteranSigning(player, c, realOvr, isHome)) return false;
    if (soloNoAgent && lg.country !== homeLeague.country) return false;
    if (marketAge >= 32 && isVeteranDest(c) && (realOvr >= 72 || fame >= 40)) return true;
    if (lg.salaryMult >= 1.8 && overall < agent.richLevel + personaPenalty) return false;
    if (lg.continent !== homeContinent && overall < agent.abroadLevel + personaPenalty) return false;
    return true;
  };
  const maxRep = overall + 10 + fameBoost + agent.reach;
  const minRep = Math.min(currentClub.reputation - 6, overall - (age >= profile.reviewAge ? 12 : 8));
  let candidates = CLUBS.filter(c => {
    if (c.id === currentClub.id || (currentClub.rivals || []).includes(c.id)) return false;
    if (!canMoveTo(c) || !canRecruit(player, c, roleFor(c), transferFee)) return false;
    const veteranEscape = marketAge >= 32 && isVeteranDest(c) && (realOvr >= 72 || fame >= 40) && c.reputation <= maxRep + 4;
    return veteranEscape || (c.reputation <= maxRep && (c.reputation >= minRep || matchesAgentDestination(search, c)));
  });
  if (candidates.length === 0) {
    candidates = CLUBS.filter(c => {
      const lg = getLeague(c.league);
      const sameRegion = soloNoAgent ? lg.country === homeLeague.country : lg.continent === homeContinent;
      return c.id !== currentClub.id && !(currentClub.rivals || []).includes(c.id)
        && sameRegion && c.reputation <= currentClub.reputation + 4 && canMoveTo(c)
        && canRecruit(player, c, roleFor(c), transferFee, { ignoreScheme: true });
    });
  }

  if ((directive === 'homecoming' || marketAge >= 32) && homecomingIds.size > 0) {
    homecomingIds.forEach(id => {
      const exClub = getClubById(id);
      if (exClub && canMoveTo(exClub) && canRecruit(player, exClub, roleFor(exClub), transferFee)
        && exClub.reputation >= overall - 20 && !candidates.some(c => c.id === id)) {
        candidates.push(exClub);
      }
    });
  }

  // Prefer scheme-fitting clubs and high positional need, then directive order
  const priority = { position: 2, competition: 1, depth: 0, mismatch: -1 };
  const shuffled = shuffle(candidates).sort((a, b) => {
    const fitDiff = (roleFor(b).schemeFit?.fit ?? 0) - (roleFor(a).schemeFit?.fit ?? 0);
    return fitDiff || (priority[roleFor(b).need] ?? 0) - (priority[roleFor(a).need] ?? 0);
  });
  let picks = shuffled;
  if (directive === 'europe') {
    const eu = shuffled.filter(c => getLeague(c.league).continent === 'eu');
    const rest = shuffled.filter(c => getLeague(c.league).continent !== 'eu');
    const stepUpEu = Math.random() < 0.6 ? eu.find(c => c.reputation > currentClub.reputation) : null;
    const orderedEu = stepUpEu ? [stepUpEu, ...eu.filter(c => c.id !== stepUpEu.id)] : eu;
    picks = [...orderedEu, ...rest];
  } else if (directive === 'money') {
    picks = [...shuffled].sort((a, b) => (getLeague(b.league).salaryMult >= 1.5 ? 1 : 0) - (getLeague(a.league).salaryMult >= 1.5 ? 1 : 0) || getLeague(b.league).salaryMult - getLeague(a.league).salaryMult);
  } else if (directive === 'homecoming' && homecomingIds.size > 0) {
    const home = shuffled.filter(c => homecomingIds.has(c.id));
    const rest = shuffled.filter(c => !homecomingIds.has(c.id));
    picks = [...home, ...rest];
  } else if (marketAge >= 32) {
    const lastDance = shuffled.filter(c => homecomingIds.has(c.id) || isVeteranDest(c));
    const rest = shuffled.filter(c => !homecomingIds.has(c.id) && !isVeteranDest(c));
    picks = [...lastDance, ...rest];
  } else {
    const stepUp = Math.random() < 0.6 ? shuffled.find(c => c.reputation > currentClub.reputation) : null;
    picks = stepUp ? [stepUp, ...shuffled.filter(c => c.id !== stepUp.id)] : shuffled;
  }

  const hasYacht = player.lifestyle?.includes('yate_mediterraneo') || player.lifestyle?.includes('yate_lujo');
  const hasClubShare = player.lifestyle?.includes('accionista_club');
  const levelBonusOffers = overall >= 89 ? 2 : overall >= 82 ? 1 : 0;
  const maxClubs = (hasYacht ? 3 : 2) + (hasClubShare ? 1 : 0) + agent.extraOffers + levelBonusOffers;
  const picked = [];
  for (const club of rankByAgentSearch(player, picks, roleFor, search)) {
    if (picked.length >= maxClubs) break;
    if (!offers.some(o => o.club.id === club.id) && !picked.some(c => c.id === club.id)) picked.push(club);
  }
  picked.forEach((club, idx) => {
    const isHome = homecomingIds.has(club.id);
    const role = roleFor(club);
    const schemeFit = role.schemeFit || getClubSchemeFit(player, club);
    const schemeSalaryMult = schemeFit.fit === -1 ? 0.9 : 1;
    const isGoldenCage = VETERAN_DEST_LEAGUES.has(club.league) && marketAge < 31 && overall >= 79 && !isHome;
    const isTurbulent = !isGoldenCage && !isHome && overall >= 78 && idx > 0 && Math.random() < 0.25;
    const salaryBoost = isGoldenCage ? 1.42 : isTurbulent ? 1.2 : 1;
    const tradeoff = isGoldenCage
      ? { type: 'golden_cage', label: 'Salario récord · Liga menos exigente (−1 forma y −4 perfil al firmar)' }
      : isTurbulent
        ? { type: 'turbulent', label: '+20% sueldo · Vestuario dividido (−8 vestuario y −5 DT al llegar)' }
        : schemeFit.fit === -1
          ? { type: 'scheme_mismatch', label: `Esquema ${schemeFit.scheme}: ${schemeFit.reason} (−10% oferta)` }
          : null;
    offers.push({
      club,
      role,
      schemeFit,
      isRenewal: false,
      isRival: false,
      isHomecoming: isHome,
      tradeoff,
      agentTarget: matchesAgentDestination(search, club),
      salary: offerWage(club, role, computeSalary(club, overall) * (1.05 + Math.random() * 0.15) * salaryBoost * schemeSalaryMult * lawyerMultiplier),
      message: isHome && directive === 'homecoming'
        ? `${club.name} (${leagueName(club.league)}) te abre las puertas para pegar la vuelta a casa.`
        : `${club.name} (${leagueName(club.league)}) te quiere como refuerzo. ${club.profile || ''}`.trim()
    });
  });

  // The European super-agent delivers what he promised (not applicable without an agent)
  if (player.flags?.europeanAgent && !soloNoAgent) {
    const agentOffer = europeanAgentOffer(player, { transferFee });
    if (agentOffer && !offers.some(o => o.club.id === agentOffer.club.id)) offers.push(agentOffer);
  }

  return offers;
}

export function getAgentSearchReport(player, market) {
  if (market?.searchReport !== undefined) return market.searchReport;
  const search = getAgentSearch(player);
  if (!search || market?.precontractArrival || player.loan) return null;
  const label = agentSearchLabel(search);
  const offers = (market?.offers || []).filter(offer => !offer.isRenewal && !offer.isStay && !offer.withdrawn);
  const specific = search.clubId || search.leagueId;
  const matched = specific ? offers.filter(offer => matchesAgentDestination(search, offer.club)) : offers;
  if (matched.length) return { label, matched: matched.length, text: specific
    ? `${matched.length === 1 ? 'Llegó una propuesta' : 'Llegaron propuestas'} del destino que pediste.`
    : 'Ordené la búsqueda según la prioridad que me marcaste.' };

  const club = search.clubId ? CLUBS.find(candidate => candidate.id === search.clubId) : null;
  const fee = player.flags?.transferRequested ? discountedClause(player.contract) : player.contract?.releaseClause || 0;
  const overBudget = club && player.contract?.yearsLeft > 0 && !market?.free && fee > computeClubBudget(club);
  const schemeFit = club ? getClubSchemeFit(player, club) : null;
  const schemeMismatch = club && schemeFit?.fit === -1 && getPlayerOverall(player) < club.reputation + 5;
  return { label, matched: 0, text: overBudget
    ? 'La cláusula supera el presupuesto estimado del club y esta vez no llegó una propuesta.'
    : schemeMismatch
      ? `El DT de ${club.shortName} juega ${schemeFit.scheme} (${schemeFit.reason}) y no buscó un ${schemeFit.role.label}.`
      : specific ? 'No llegó una propuesta de ese destino en esta ventana.' : 'No llegaron nuevas propuestas en esta ventana.' };
}

export const MINIGAME_LABEL = {
  penalty: 'Penal',
  freekick: 'Tiro libre',
  header: 'Cabezazo',
  trile: 'Cábala',
  goalkeeper: 'Atajada',
  dribble: 'Gambeta 1v1',
  throughball: 'Pase filtrado',
  crossclaim: 'Salida aérea',
  tackle: 'Cruce 1v1',
  tateti: 'Ta-Te-Ti',
  memotest: 'Memotest',
  truco: 'Mano de Truco',
  ppt: 'Piedra, Papel o Tijera',
};

/** Pick the minigame for a given round, based on position + playstyle. */
export function pickMinigameType(player) {
  const r = Math.random();
  if (player?.playstyle === 'cabulero') return 'trile';
  if (player?.position === 'arquero') {
    if (player?.playstyle === 'mixto' && r < 0.25) return 'trile';
    return Math.random() < 0.55 ? 'goalkeeper' : 'crossclaim';
  }
  if (player?.position === 'defensor') {
    if (player?.playstyle === 'mixto' && r < 0.2) return 'trile';
    const rDef = Math.random();
    if (rDef < 0.55) return 'tackle';
    if (rDef < 0.85) return 'header';
    return 'penalty';
  }
  if (player?.playstyle === 'mixto' && r < 0.2) return 'trile';
  const r2 = Math.random();
  if (player?.position === 'enganche') {
    if (r2 < 0.35) return 'throughball';
    if (r2 < 0.70) return 'freekick';
    if (r2 < 0.90) return 'dribble';
    return 'penalty';
  }
  if (r2 < 0.30) return 'penalty';
  if (r2 < 0.60) return 'dribble';
  if (r2 < 0.85) return 'header';
  return 'freekick';
}

export const FINAL_MODES = ['mixto', 'clasicos', 'futbol'];

export function getFinalMode() {
  try {
    const saved = localStorage.getItem('el_idolo_final_mode');
    return FINAL_MODES.includes(saved) ? saved : 'mixto';
  } catch {
    return 'mixto';
  }
}

export function setFinalMode(mode) {
  const valid = FINAL_MODES.includes(mode) ? mode : 'mixto';
  try { localStorage.setItem('el_idolo_final_mode', valid); } catch {}
  return valid;
}

/** Pick 3 distinct minigames for a best-of-3 tournament final based on the user's mode preference. */
export function pickTournamentMinigames(player, rng = Math.random, mode = getFinalMode()) {
  if (mode === 'clasicos') {
    return shuffle(PARTY_MINIGAMES, rng).slice(0, 3);
  }
  if (mode === 'futbol') {
    const pool = player?.position === 'arquero'
      ? ['goalkeeper', 'crossclaim', 'trile']
      : player?.position === 'defensor'
        ? ['tackle', 'header', 'penalty', 'trile']
        : player?.position === 'enganche'
          ? ['throughball', 'freekick', 'dribble', 'penalty', 'trile']
          : ['penalty', 'dribble', 'header', 'freekick', 'trile'];
    const first = pickMinigameType(player);
    const rest = shuffle(pool.filter(t => t !== first), rng);
    return [first, ...rest].slice(0, 3);
  }
  const partyPicks = shuffle(PARTY_MINIGAMES, rng).slice(0, 2);
  let footballPick = pickMinigameType(player);
  if (partyPicks.includes(footballPick)) footballPick = 'penalty';
  return shuffle([...partyPicks, footballPick], rng);
}

/** Key tournament matches (copa/seleccion/supercups) can roll tabletop tournament minigames too. */
export function pickKeyMatchMinigame(player, kind, rng = Math.random) {
  const tournamentKinds = ['copa', 'seleccion', 'supercup', 'continental_supercup', 'intercontinental'];
  if (tournamentKinds.includes(kind) && rng() < 0.5) {
    return PARTY_MINIGAMES[Math.floor(rng() * PARTY_MINIGAMES.length)];
  }
  return pickMinigameType(player);
}


// ---------------------------------------------------------------------------
// Key matches: 1-2 big games per season that the player actually plays
// ---------------------------------------------------------------------------

const KEY_CONTEXTS = [
  'Minuto 88. La última pelota del partido pasa por vos.',
  'Quedan cinco minutos. La tribuna empuja.',
  'Minuto 90+3. Una jugada puede definir el partido.',
  'Arranque del segundo tiempo. El partido está trabado.',
  'Minuto 80. El rival aprieta y deja espacios.',
];
const GK_CONTEXTS = [
  'Minuto 90+2, ganan 1-0. Penal para el rival: todo depende de vos.',
  'Empate 1-1 en el descuento y el rival tiene un mano a mano.',
  'Minuto 85, 0-0. Les cobran un penal en contra.',
];

const difficultyForRep = (rep) => (rep >= 90 ? 'hard' : rep >= 80 ? 'medium' : 'normal');
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function makeKeyEvent(player, kind, opponent) {
  const isGk = player.position === 'arquero';
  const stakes = {
    clasico: { win: { idolatria: 6, dt: 3, forma: 1 }, lose: { idolatria: -4, dt: -2 } },
    decisivo: { win: { idolatria: 3, dt: 3 }, lose: { idolatria: -1, dt: -2 } },
    copa: { win: { idolatria: 4, fama: 3, dt: 2 }, lose: { idolatria: -2, dt: -1 } },
    seleccion: { win: { fama: 5, idolatria: 2 }, lose: { fama: -2 } },
  }[kind];
  const label = {
    clasico: 'Clásico',
    decisivo: 'Partido decisivo',
    copa: 'Noche de copa',
    seleccion: 'Selección',
  }[kind];
  return {
    id: `${kind}_${opponent.id}_${Math.random().toString(36).slice(2, 7)}`,
    kind,
    label,
    title: `${label} vs ${opponent.name}`,
    opponentName: opponent.name,
    opponentClubId: opponent.clubId || null,
    opponentCountry: opponent.country || null,
    context: pick(isGk ? GK_CONTEXTS : KEY_CONTEXTS),
    difficulty: difficultyForRep(opponent.rep),
    minigame: pickKeyMatchMinigame(player, kind),
    stakes,
  };
}

/** One-off title match (supercup, Recopa, Intercontinental) earned last season, played as a key match. */
export function makeSupercupEvent(player, sc) {
  const isGk = player.position === 'arquero';
  return {
    id: `${sc.kind}_${sc.opponent.id}_${Math.random().toString(36).slice(2, 7)}`,
    kind: sc.kind,
    isTitle: true,
    titleKind: sc.kind,
    tournament: sc.tournament,
    weight: sc.weight,
    label: sc.label,
    title: `${sc.tournament} vs ${sc.opponent.name}`,
    opponentName: sc.opponent.name,
    opponentClubId: sc.opponent.id,
    context: pick(isGk ? GK_CONTEXTS : KEY_CONTEXTS),
    difficulty: sc.difficulty,
    minigame: pickKeyMatchMinigame(player, sc.kind),
    stakes: { win: { fama: sc.kind === 'intercontinental' ? 8 : 3 }, lose: {} },
  };
}

/** The title matches that open this season (only if you still play for the club that earned them). */
export function seasonOpeners(player) {
  return (player.pendingSupercups || [])
    .filter(sc => sc.clubId === player.currentClub?.id && sc.opponent)
    .map(sc => makeSupercupEvent(player, sc));
}

/** 1 or 2 key matches for the season: the derby (or a decisive league game) plus maybe a cup night or a national team game. */
export function generateKeyMatches(player, { includeContinental = true, includeMajorNational = true } = {}) {
  const club = player.currentClub;
  const events = [];
  const rival = (club.rivals || []).map(id => CLUBS.find(c => c.id === id)).find(c => c?.league === club.league && c.id !== club.id);
  if (rival) {
    events.push(makeKeyEvent(player, 'clasico', { id: rival.id, clubId: rival.id, name: rival.name, rep: rival.reputation }));
  } else {
    const strong = CLUBS.filter(c => c.league === club.league && c.id !== club.id).sort((a, b) => b.reputation - a.reputation).slice(0, 3);
    const opp = pick(strong);
    if (opp) events.push(makeKeyEvent(player, 'decisivo', { id: opp.id, clubId: opp.id, name: opp.name, rep: opp.reputation }));
  }

  const extras = [];
  const continentalEntry = includeContinental ? getContinentalEntry(player) : null;
  const ntPlaying = playsForNationalTeam(player);
  const majorIntl = ntPlaying ? getInternationalTournamentInfo(player.seasonsPlayed, player.country) : null;
  const allowNtKey = ntPlaying && (includeMajorNational || !majorIntl?.isMajor);
  if (continentalEntry) extras.push('copa');
  if (allowNtKey) extras.push('seleccion');
  if (extras.length && ((includeMajorNational && majorIntl?.isMajor) || Math.random() < 0.75)) {
    const kind = (includeMajorNational && majorIntl?.isMajor) ? 'seleccion' : pick(extras);
    if (kind === 'copa') {
      const opp = pickContinentalOpponent(player, continentalEntry);
      if (opp) {
        const ev = makeKeyEvent(player, 'copa', { id: opp.id, clubId: opp.id, name: opp.name, rep: opp.reputation });
        ev.title = `${continentalEntry.name} vs ${opp.name}`;
        events.push(ev);
      }
    } else {
      const country = pick(COUNTRIES.filter(c => c.id !== player.country));
      const ev = makeKeyEvent(player, 'seleccion', { id: country.id, country: country.id, name: country.name, rep: 85 });
      if (majorIntl?.isMajor) ev.title = `${majorIntl.shortName} vs ${country.name}`;
      events.push(ev);
    }
  }
  // Your nemesis plays for that club? Everybody talks about the duel (and guarantee a same-league clash)
  const nemesis = getNemesis(player);
  if (nemesis) {
    events.forEach(ev => {
      if (ev.opponentClubId && ev.opponentClubId === nemesis.clubId) {
        ev.nemesis = nemesis.name;
        ev.context = `Enfrente está ${nemesis.name}, tu némesis. ${ev.context}`;
      }
    });
    const nemClub = CLUBS.find(c => c.id === nemesis.clubId);
    if (nemClub && nemClub.id !== club.id && nemClub.league === club.league && !events.some(ev => ev.opponentClubId === nemClub.id)) {
      const duelEv = makeKeyEvent(player, 'decisivo', { id: nemClub.id, clubId: nemClub.id, name: nemClub.name, rep: nemClub.reputation });
      duelEv.title = `Duelo directo vs ${nemesis.name} (${nemClub.shortName || nemClub.name})`;
      duelEv.nemesis = nemesis.name;
      duelEv.nemesisDuel = true;
      duelEv.context = `¡Choque directo por la liga ante ${nemesis.name}, tu némesis! ${duelEv.context}`;
      events.push(duelEv);
    }
  }
  return events;
}

/** Auto-resolve a key match (for players who prefer not to play the minigame). */
export function autoResolveKeyMatch(player, event) {
  const stat = getStatForMinigame(player, event.minigame);
  const s = player.stats || {};
  const secondary = s.gambeta ?? s.liderazgo ?? s.mando ?? 65;
  const secondaryAdj = (secondary - 65) * 0.002;
  const clasicoEdge = event.kind === 'clasico' ? personaClasicoBonus(player) / 100 : 0;
  const penalty = event.difficulty === 'hard' ? 0.1 : event.difficulty === 'medium' ? 0.05 : 0;
  const energyAdj = ((player.energy ?? 100) - 70) * 0.003;
  const chance = Math.max(0.15, Math.min(0.8, 0.42 + (stat - 70) * 0.012 + secondaryAdj + clasicoEdge + (player.form || 0) * 0.04 + energyAdj - penalty + getDifficulty(player).keyAuto));
  return Math.random() < chance;
}

// ---------------------------------------------------------------------------
// Contracts: fixed salary for 1-5 years + release clause
// ---------------------------------------------------------------------------
/** Contract lengths a club offers depending on age (young players get long deals). */
export function contractYearsRange(age, position = 'delantero') {
  const profile = getAgingProfile(position);
  const contractAge = age - profile.marketDelay;
  const usualMax = age <= 23 ? 5 : contractAge <= 29 ? 4 : contractAge <= 32 ? 3 : 2;
  const max = Math.max(1, Math.min(usualMax, profile.lastAge - age));
  return { min: 1, max, suggested: Math.min(max, age <= 23 ? 4 : 3) };
}

/** One-off signing bonus: 10% of the yearly salary for each year signed. */
export function signingBonus(salary, years) {
  return Math.round((salary * 0.1 * years) / 1000) * 1000;
}

export function makeContract(salary, years, terms = DEFAULT_TERMS) {
  const y = Math.max(1, Math.round(years));
  const t = { ...DEFAULT_TERMS, ...(terms || {}) };
  const clauseMult = CLAUSE_OPTIONS.release.options[t.release]?.clauseMult ?? 1;
  return {
    salary: Math.round(salary),
    years: y,
    yearsLeft: y,
    releaseClause: Math.round((salary * (3 + y) * clauseMult) / 10000) * 10000,
    terms: t,
  };
}

/**
 * Off-season market.
 * - Contract expired: full market (renewal, other clubs, maybe the rival).
 * - Under contract: you stay, unless a bigger club pays your release clause
 *   or your club offers to renegotiate because you're underpaid.
 * Returns { free, offers } or null when there is nothing to decide.
 */
export function generateOffseasonMarket(player) {
  if (player.isRetired) return null;
  if (player.veteranOutlook?.status === 'offers' && player.veteranOutlook.season === player.seasonsPlayed && player.pendingOffers?.length) {
    return {
      free: Boolean(player.pendingMarketFree), offers: player.pendingOffers,
      released: Boolean(player.pendingMarketReleased), precontractArrival: Boolean(player.pendingMarketPrecontract),
      searchReport: player.lastAgentSearchReport,
    };
  }
  if (player.loan) return withContractTerms(player, loanEndMarket(player));
  return withContractTerms(player, buildOffseasonMarket(player));
}

export function reviewCareerAtSeasonEnd(player) {
  const limitReason = careerLimitReason(player);
  if (limitReason) return { reason: limitReason };
  if (player.gameMode === 'ultra') return {};
  const profile = getAgingProfile(player.position);
  if (player.age < profile.reviewAge) return {};

  const [previous, latest] = (player.seasonHistory || []).slice(-2);
  const played = seasonParticipation(latest || previous);
  const fitness = veteranFitness(player);
  if (previous && latest && played < 0.23 && seasonParticipation(previous) < 0.23 && fitness < 50) {
    return { reason: 'fitness' };
  }

  const season = player.seasonsPlayed;
  if (player.contract?.yearsLeft > 0 || player.precontract) {
    const text = played >= 0.34 ? 'Tus minutos y tu contrato sostienen la continuidad.'
      : 'Seguís con contrato. Venís con poco rodaje y el próximo año puede cambiar tu lugar en el plantel.';
    return { outlook: { status: 'contract', season, text } };
  }

  const market = generateOffseasonMarket(player);
  if (!market?.offers.length) return { reason: 'market' };
  const text = 'Venció tu contrato y tenés propuestas para seguir jugando.';
  return { market, outlook: { status: 'offers', season, text } };
}

function buildOffseasonMarket(player) {
  const contract = player.contract;
  // Executing an already-signed precontract once the final year ends
  if (player.precontract && !player.loan && (!contract || contract.yearsLeft <= 0)) {
    const pc = player.precontract;
    return {
      free: false,
      precontractArrival: true,
      offers: [{
        club: pc.club,
        isPrecontractArrival: true,
        isRenewal: false,
        isRival: false,
        keepsContract: true,
        salary: pc.salary,
        years: pc.years,
        terms: pc.terms || DEFAULT_TERMS,
        shirtNumber: pc.shirtNumber || player.shirtNumber,
        role: pc.role,
        message: `Se terminó tu contrato en ${player.currentClub.name}. Hoy arrancás en ${pc.club.name} según el precontrato firmado ($${pc.salary.toLocaleString('es-AR')}/año por ${pc.years} ${pc.years === 1 ? 'año' : 'años'}).`,
      }],
    };
  }

  const released = player.relegationRelease && player.relegationRelease === player.currentClub?.id;
  if (!contract || contract.yearsLeft <= 0 || released) {
    const offers = generateTransferOffers(player);
    if (released) {
      offers.forEach(o => {
        if (o.isRenewal) {
          o.loyalRelegation = true;
          o.message = `${player.currentClub.name} descendió. Si te quedás para devolverlo a primera, la hinchada no lo va a olvidar nunca.`;
        }
      });
    }
    return offers.length ? { free: true, offers, released: Boolean(released) } : null;
  }

  const overall = getPlayerOverall(player);
  const club = player.currentClub;
  const lawyer = player.lifestyle?.includes('abogado_deportivo_top') ? 1.15 : 1.0;
  const transferRequested = Boolean(player.flags?.transferRequested);
  const hasPrecontract = Boolean(player.precontract);
  const search = getAgentSearch(player);
  const offers = [{
    club,
    isStay: true,
    isRenewal: false,
    isRival: false,
    salary: contract.salary,
    years: contract.yearsLeft,
    message: `Seguís con tu contrato: ${contract.yearsLeft} ${contract.yearsLeft === 1 ? 'año' : 'años'} más a $${contract.salary.toLocaleString('es-AR')} por año.`,
  }];

  // Underpaid? The club offers a new, longer deal (if the coach backs you and you didn't force an exit)
  const market = computeSalary(club, overall);
  if (!transferRequested && !hasPrecontract && market > contract.salary * 1.25 && (player.managerRelationship ?? 65) >= 50) {
    offers.push({
      club,
      isRenewal: true,
      isRenegotiation: true,
      isRival: false,
      salary: Math.round(market * lawyer),
      message: `Estás cobrando por debajo de tu nivel: ${club.shortName} te ofrece un contrato nuevo y mejor pago.`,
    });
  }

  const externalOffers = (fee = 0) => generateTransferOffers(player, { transferFee: fee, allowRival: false })
    .filter(o => !o.isRenewal);
  const releaseClause = contract.releaseClause || 0;

  // A bigger club pays the release clause (more likely if you outgrew your club)
  // A low clause makes it easy; a high one scares buyers away
  if (!hasPrecontract) {
    const chance = Math.max(0.03, Math.min(0.75, (0.15 + (marketRating(player) - club.reputation) * 0.03 + (player.fame || 0) / 400) * clauseBuyerMult(contract)));
    // A super-agent pushes clubs to pay it (he earns from every move)
    const lucky = Math.random() < Math.min(0.80, chance + (search?.clubId || search?.leagueId ? 0.12 : 0));
    const forced = !lucky && Math.random() < getAgent(player).forceExit;
    if (lucky || forced) {
      const buyers = externalOffers(releaseClause)
        .filter(o => o.agentTarget || o.club.reputation > club.reputation || (o.role?.tier === 'starter' && o.role.need === 'position'))
        .slice(0, forced ? 1 : 2);
      buyers.forEach(o => offers.push({
        ...o,
        paysClause: true,
        forcedByAgent: forced,
        clausePaid: releaseClause,
        message: forced
          ? `Tu representante movió todo: ${o.club.name} pagó tu cláusula ($${contract.releaseClause.toLocaleString('es-AR')}). Si te quedás, se va a armar lío en los medios.`
          : `${o.club.name} pagó tu cláusula de rescisión ($${contract.releaseClause.toLocaleString('es-AR')}) y te quiere ya. ${o.club.profile || ''}`.trim(),
      }));
    }
  }

  // Player requested a transfer: club lowers the asking price and real offers arrive
  if (transferRequested && !hasPrecontract) {
    const cutClause = discountedClause(contract);
    const pool = externalOffers(cutClause).filter(o => !offers.some(ex => ex.club.id === o.club.id));
    const preferred = pool.filter(o => o.agentTarget || o.club.reputation >= club.reputation - 5);
    const picks = (preferred.length ? preferred : pool).slice(0, 3);
    picks.forEach(o => offers.push({
      ...o,
      paysClause: true,
      transferListed: true,
      clausePaid: cutClause,
      message: `Pediste el pase y ${club.shortName || club.name} bajó la cláusula a $${cutClause.toLocaleString('es-AR')}. ${o.club.name} (${leagueName(o.club.league)}) oferta para llevarte.`,
    }));
  }

  // Final year of contract (Bosman window): elite/ambitious clubs tempt you with a precontract
  if (contract.yearsLeft === 1 && !hasPrecontract && player.age + 1 < getAgingProfile(player.position).lastAge
    && (marketRating(player) >= 74 || (player.fame || 0) >= 35)) {
    const preSuitors = externalOffers()
      .filter(o => !offers.some(ex => ex.club.id === o.club.id) && (o.agentTarget || o.club.reputation >= 82 || o.club.reputation >= club.reputation + 2))
      .sort((a, b) => Number(Boolean(b.agentTarget)) - Number(Boolean(a.agentTarget)) || (search ? 0 : b.club.reputation - a.club.reputation))
      .slice(0, 2);
    preSuitors.forEach(o => offers.push({
      ...o,
      isPrecontract: true,
      paysClause: false,
      salary: Math.min(wageCeiling(o.club, o.role), Math.round((o.salary * 1.05) / 100) * 100),
      message: `Te queda 1 año de contrato: ${o.club.name} te ofrece un precontrato para sumarte libre la próxima temporada (con prima anticipada hoy).`,
    }));
  }

  // The European super-agent can get you out even with a contract
  if (!hasPrecontract && player.flags?.europeanAgent && !offers.some(o => o.fromAgent)) {
    const agentOffer = europeanAgentOffer(player, { transferFee: releaseClause });
    if (agentOffer && !offers.some(o => o.club.id === agentOffer.club.id)) offers.push(agentOffer);
  }

  // A kid without minutes: your club offers to loan you out for a year
  if (!hasPrecontract && canGoOnLoan(player)) offers.push(...generateLoanOffers(player));

  return offers.length > 1 ? { free: false, offers } : null;
}

// ---------------------------------------------------------------------------
// Loans: a kid with no minutes at a big club goes to a smaller one for a year
// ---------------------------------------------------------------------------
export const LOAN_MAX_AGE = 21;

/** A kid too far below his club's level (the same gap that costs him minutes). */
export function canGoOnLoan(player, parentClub = player.currentClub) {
  if (!parentClub || player.age > LOAN_MAX_AGE) return false;
  return parentClub.reputation - getPlayerOverall(player) > 10;
}

/** Smaller clubs (same continent, ideally same country) where the kid would play every week. */
export function generateLoanOffers(player, parentClub = player.currentClub, count = 2) {
  const overall = getPlayerOverall(player);
  const home = getLeague(parentClub.league);
  const fits = (c) => c.id !== parentClub.id
    && c.id !== player.currentClub?.id
    && !(parentClub.rivals || []).includes(c.id)
    && c.reputation <= parentClub.reputation - 8
    && c.reputation >= overall - 8
    && c.reputation <= overall + 6;
  const sameCountry = CLUBS.filter(c => fits(c) && getLeague(c.league).countryName === home.countryName);
  const sameContinent = CLUBS.filter(c => fits(c) && getLeague(c.league).continent === home.continent);
  const pool = sameCountry.length >= count ? sameCountry : sameContinent;
  return loanDestinations(player, pool, count).map(({ club, role }) => ({
    club,
    role,
    isLoan: true,
    keepsContract: true,
    isRenewal: false,
    isRival: false,
    salary: player.contract?.salary || player.salary || 0,
    message: `${parentClub.shortName || parentClub.name} te cede un año a ${club.name} (${leagueName(club.league)}) para que sumes minutos. Seguís cobrando tu contrato y después elegís si volver.`,
  }));
}

/** Mid-season winter loan market: available when sidelined by the DT (<40) or a benched youngster (<=20). */
export function canWinterLoan(player) {
  if (!player || player.isRetired || player.loan) return false;
  const sip = player.seasonInProgress;
  if (sip?.stage !== 'midseason' || sip?.firstHalf?.winterTransferredTo) return false;
  if ((player.managerRelationship ?? 65) < 40) return true;
  const matches = sip.firstHalf?.matches ?? 99;
  const firstHalf = sip.firstHalf;
  const originalYouthCase = (player.age ?? 22) <= 20 && getClubPlayingTimeHint(player).tier === 'bench' && matches <= 12;
  const blockedByCompetition = player.age <= LOAN_MAX_AGE && !firstHalf?.injury && Number.isFinite(firstHalf?.baseMatches)
    && firstHalf.baseMatches <= (firstHalf.scheduledMatches ?? 19) * 0.46 && getSquadRole(player).tier === 'bench';
  return originalYouthCase || blockedByCompetition;
}

function loanDestinations(player, clubs, count) {
  return shuffle(clubs).map(club => ({ club, role: getRecruitmentPlan(player, club) }))
    .filter(({ role }) => role.tier !== 'bench')
    .sort((a, b) => b.role.factor - a.role.factor)
    .slice(0, count);
}

/** Winter loan destinations (more flexible than youth loans so benched stars can escape mid-season). */
export function generateWinterLoanOffers(player, count = 2) {
  const parentClub = player?.currentClub;
  if (!parentClub) return [];
  const overall = getPlayerOverall(player);
  const home = getLeague(parentClub.league);
  const fits = (c) => c.id !== parentClub.id
    && !(parentClub.rivals || []).includes(c.id)
    && c.reputation >= overall - 10
    && c.reputation <= Math.min(parentClub.reputation - 2, overall + 6);
  const sameCountry = CLUBS.filter(c => fits(c) && getLeague(c.league).countryName === home.countryName);
  const sameContinent = CLUBS.filter(c => fits(c) && getLeague(c.league).continent === home.continent);
  const fallback = CLUBS.filter(c => c.id !== parentClub.id && !(parentClub.rivals || []).includes(c.id) && c.reputation <= overall + 6);
  const pool = sameCountry.length >= count ? sameCountry : sameContinent.length ? sameContinent : fallback;
  return loanDestinations(player, pool, count).map(({ club, role }) => ({
    club,
    role,
    isLoan: true,
    isWinterLoan: true,
    keepsContract: true,
    salary: player.contract?.salary || player.salary || 0,
    message: `Préstamo de invierno a ${club.name} (${leagueName(club.league)}) para sumar minutos en la 2ª rueda.`,
  }));
}

/** Move mid-season on a winter loan: saves parent club info and restores playing time (DT = 75). */
export function applyWinterLoan(player, loanClub, role) {
  if (!player || !loanClub || !canWinterLoan(player)) return player;
  const oldClub = player.currentClub;
  const history = (player.clubHistory || []).map(h => ({ ...h }));
  const existing = history.find(h => h.clubId === loanClub.id);
  const nextIdolatry = existing ? Math.round((existing.maxIdolatry || 15) * 0.6) : 15;
  if (!existing) {
    history.push({
      clubId: loanClub.id,
      clubName: loanClub.name,
      seasons: 0,
      goals: 0,
      matches: 0,
      cleanSheets: 0,
      titles: 0,
      maxIdolatry: nextIdolatry,
      leftAsRival: false,
      loan: true,
    });
  }
  const sip = player.seasonInProgress || {};
  return {
    ...player,
    loan: {
      parentClubId: oldClub.id,
      parentClubName: oldClub.name,
      parentIdolatry: player.idolatry,
      year: START_YEAR + (player.seasonsPlayed || 0),
      isWinterLoan: true,
    },
    currentClub: loanClub,
    ...movePersonalLife(player, loanClub),
    recruitmentPlan: { ...(role || getRecruitmentPlan(player, loanClub)), season: player.seasonsPlayed },
    idolatry: nextIdolatry,
    managerRelationship: 75,
    lockerRoomChemistry: 65,
    isClubCaptain: false,
    ...changeClubLockerRoom(player, loanClub, getPlayerOverall(player)),
    clubHistory: history,
    seasonInProgress: {
      ...sip,
      firstHalf: sip.firstHalf ? { ...sip.firstHalf, winterTransferredTo: loanClub.name } : sip.firstHalf,
    },
  };
}

/** End of a loan: go back to your club, stay for good, or (if you're still a kid) another loan. */
export function loanEndMarket(player) {
  const loan = player.loan;
  const parent = getClubById(loan.parentClubId) || player.currentClub;
  const loanClub = player.currentClub;
  const overall = getPlayerOverall(player);
  const yearsLeft = player.contract?.yearsLeft ?? 0;
  const lawyer = player.lifestyle?.includes('abogado_deportivo_top') ? 1.15 : 1.0;
  const offers = [];

  if (yearsLeft > 0 || canRenewVeteran(player, getRecruitmentPlan(player, parent))) offers.push(yearsLeft > 0
    ? {
      club: parent,
      isLoanReturn: true,
      keepsContract: true,
      isRenewal: false,
      isRival: false,
      salary: player.contract.salary,
      message: `Volvés a ${parent.name} con más rodaje. Te ${yearsLeft === 1 ? 'queda 1 año' : `quedan ${yearsLeft} años`} de contrato.`,
    }
    : {
      club: parent,
      isLoanReturn: true,
      isRenewal: false,
      isRival: false,
      salary: Math.round(Math.max(player.salary || 0, computeSalary(parent, overall)) * 1.05 * lawyer),
      message: `Se terminó tu contrato, pero ${parent.name} te quiere de vuelta con un contrato nuevo.`,
    });

  // The loan club wants to keep you (if you were important there)
  const role = getRecruitmentPlan(player, loanClub);
  if (overall >= loanClub.reputation - 6 && canRecruit(player, loanClub, role, 0)) {
    offers.push({
      club: loanClub,
      role,
      isLoanBuy: true,
      isRenewal: false,
      isRival: false,
      salary: offerWage(loanClub, role, computeSalary(loanClub, overall) * 1.1 * lawyer),
      message: `${loanClub.name} quiere comprarte y ${parent.shortName || parent.name} acepta venderte. Te quedás donde jugás todos los domingos.`,
    });
  }

  // Still a kid without a place: another loan
  if (yearsLeft > 0 && canGoOnLoan(player, parent)) {
    offers.push(...generateLoanOffers(player, parent, 1));
  }

  return { free: yearsLeft <= 0, offers, loanEnd: true };
}

// ---------------------------------------------------------------------------
// Contract negotiation: ask for more money or more years, the club may walk away
// ---------------------------------------------------------------------------
/** Does accepting this offer mean signing a new contract? */
export function offerSignsContract(offer) {
  return Boolean(offer) && !offer.isStay && !offer.keepsContract;
}

/** Longest deal this club puts on the table (old players get shorter offers). */
export function offerMaxYears(player, offer) {
  const range = contractYearsRange(player.age + Number(Boolean(offer.isPrecontract)), player.position);
  if (offer.isRenewal || offer.isLoanReturn) return range.max;
  return Math.max(1, range.max - (player.age >= 28 ? 1 : 0));
}

export const NEGOTIATION_ASKS = {
  money: { id: 'money', label: '+15% de sueldo', salary: 0.15, years: 0, risk: 0.15 },
  bigMoney: { id: 'bigMoney', label: '+30% de sueldo', salary: 0.30, years: 0, risk: 0.35 },
  years: { id: 'years', label: '+1 año de contrato', salary: 0, years: 1, risk: 0.12 },
};

/** How strong your position is in front of this club (0 = none, ~1 = a lot). */
export function negotiationLeverage(player, offer) {
  const overall = getPlayerOverall(player);
  let lev = 0.5 + (overall - offer.club.reputation) * 0.03 + (player.fame || 0) / 250;
  if (player.lifestyle?.includes('abogado_deportivo_top')) lev += 0.1;
  lev += getAgent(player).leverage; // a good agent squeezes clubs
  if (offer.isRival || offer.fromAgent) lev += 0.15; // they came for you
  if (!offer.isRenewal && offer.role?.need === 'position') lev += 0.08;
  if (offer.isRenewal && (player.idolatry || 0) >= 70) lev += 0.1; // the fans want you to stay
  if (offer.isRenewal && player.flags?.boardAngry) lev -= 0.2;
  const p = player.persona || 0;
  if (p >= 50) lev += 0.08;
  else if (p >= 20) lev += 0.04;
  else if (p <= -50) lev -= 0.05;
  lev += traitNegotiationBonus(player);
  return Math.max(0, Math.min(1.2, lev));
}

/** Chance the club says yes to an ask. */
export function negotiationOdds(player, offer, askId) {
  const ask = NEGOTIATION_ASKS[askId];
  const ceiling = offer.role && !offer.isRenewal ? wageCeiling(offer.club, offer.role) : Infinity;
  const fits = !ask.salary || offer.salary * (1 + ask.salary) <= ceiling;
  const accept = fits ? Math.max(0.1, Math.min(0.9, 0.5 + negotiationLeverage(player, offer) * 0.45 - ask.risk)) : 0;
  // If they don't accept, most of the time they counter; sometimes they walk away
  return { accept, counter: (1 - accept) * 0.6, withdraw: (1 - accept) * 0.4 };
}

/**
 * Ask the club for better terms. One try per offer.
 * Returns { outcome: 'accepted' | 'countered' | 'withdrawn', offer }.
 * `canWithdraw` is false when this is your only option (the club then counters).
 */
export function negotiateOffer(player, offer, askId, { rng = Math.random, canWithdraw = true } = {}) {
  const ask = NEGOTIATION_ASKS[askId];
  if (!ask || !offerSignsContract(offer) || offer.negotiated) return { outcome: null, offer };
  const odds = negotiationOdds(player, offer, askId);
  const roll = rng();
  const baseMax = offer.maxYears ?? offerMaxYears(player, offer);
  const club = offer.club.shortName || offer.club.name;
  let outcome = roll < odds.accept ? 'accepted' : roll < odds.accept + odds.counter || !canWithdraw ? 'countered' : 'withdrawn';

  if (outcome === 'withdrawn') {
    return {
      outcome,
      offer: { ...offer, negotiated: true, withdrawn: true, negotiation: { outcome, text: `${club} se ofendió y retiró la oferta.` } },
    };
  }
  const share = outcome === 'accepted' ? 1 : 0.5;
  const ceiling = offer.role && !offer.isRenewal ? wageCeiling(offer.club, offer.role) : Infinity;
  const adjustedSalary = Math.round((offer.salary * (1 + ask.salary * share)) / 100) * 100;
  const salary = ask.salary ? Math.min(Math.max(offer.salary, ceiling), adjustedSalary) : offer.salary;
  const yearsRemaining = Math.max(1, getAgingProfile(player.position).lastAge - player.age - Number(Boolean(offer.isPrecontract)));
  const maxYears = outcome === 'accepted' ? Math.min(6, yearsRemaining, baseMax + ask.years) : baseMax;
  const text = outcome === 'accepted'
    ? `${club} aceptó: ${ask.salary ? `sueldo de $${salary.toLocaleString('es-AR')}` : `hasta ${maxYears} años de contrato`}.`
    : ask.salary
      ? salary > offer.salary
        ? `${club} no llega a tanto, pero sube a $${salary.toLocaleString('es-AR')}. Lo tomás o lo dejás.`
        : `${club} llegó a su tope de sueldo y mantiene la oferta.`
      : `${club} no da más años, pero mantiene la oferta.`;
  return {
    outcome,
    offer: { ...offer, salary, maxYears, negotiated: true, negotiation: { outcome, text } },
  };
}

/** Every market offer that signs a contract says how many years the club offers. */
function withContractTerms(player, market) {
  if (!market?.offers.length) return null;
  return {
    ...market,
    offers: market.offers.map(offer => ({
      ...offer,
      role: offer.role || getRecruitmentPlan(player, offer.club),
      ...(offerSignsContract(offer) && offer.maxYears === undefined ? { maxYears: offerMaxYears(player, offer) } : {}),
    })),
  };
}

/** Offer from the "European super-agent" (flag europeanAgent): a club from Europe near your level. */
export function europeanAgentOffer(player, { transferFee = player.contract?.yearsLeft > 0 ? (player.contract.releaseClause || 0) : 0 } = {}) {
  const overall = getPlayerOverall(player);
  const pool = CLUBS.filter(c => {
    const lg = getLeague(c.league);
    if (lg.continent !== 'eu' || c.id === player.currentClub.id || lg.secondTier || (player.currentClub.rivals || []).includes(c.id)) return false;
    if (!allowsVeteranSigning(player, c, overall)) return false;
    return canRecruit(player, c, getRecruitmentPlan(player, c), transferFee);
  });
  const near = pool.filter(c => c.reputation <= overall + 6 && c.reputation >= overall - 10);
  const club = pick(near.length ? near : [...pool].sort((a, b) => a.reputation - b.reputation).slice(0, 8));
  if (!club) return null;
  const role = getRecruitmentPlan(player, club);
  return {
    club,
    role,
    isRenewal: false,
    isRival: false,
    agentTarget: matchesAgentDestination(getAgentSearch(player), club),
    paysClause: transferFee > 0,
    ...(transferFee > 0 ? { clausePaid: transferFee } : {}),
    fromAgent: true,
    salary: offerWage(club, role, computeSalary(club, overall) * 1.1),
    message: `Tu representante cumplió su promesa: ${club.name} (${getLeague(club.league).short}) te quiere en Europa.`,
  };
}


// ---------------------------------------------------------------------------
// National team career: call-ups, the decision to go, shirt number and status
// ---------------------------------------------------------------------------
export const NT_STATUS_LABEL = { none: 'Sin convocar', called: 'Convocado', regular: 'Titular', captain: 'Capitán' };

const DEFAULT_NT = { status: 'none', shirt: null, declined: 0, skipNext: false };

export function getNationalCareer(player) {
  return { ...DEFAULT_NT, ...(player?.nationalTeam || {}) };
}

/** Tournament you are called up for this season, or null. */
export function getNationalCallUp(player) {
  const nt = getNationalCareer(player);
  if (nt.skipNext) return null;
  const called = checkNationalTeamCallUp(player) || Boolean(player.nextSeasonMods?.forceCallUp);
  return called ? getInternationalTournamentInfo(player.seasonsPlayed, player.country) : null;
}

/** Will you actually play with the national team this season? */
export function playsForNationalTeam(player) {
  return Boolean(getNationalCallUp(player)) && player.seasonInProgress?.ntDecision !== 'decline';
}

function mainShirt(position) {
  return position === 'arquero' ? 1 : position === 'enganche' ? 10 : position === 'defensor' ? 2 : 9;
}

function benchShirt(position) {
  const pool = position === 'arquero' ? [12, 23] : [14, 16, 18, 19, 20, 21, 22, 24, 25, 26];
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Bonus (%) in national-team finals: the captain carries the team. */
export function nationalFinalBonus(player) {
  return (getNationalCareer(player).status === 'captain' ? 5 : 0) + traitFinalBonus(player);
}

/** Apply result of Noche de Concentración (1 free tabletop activity per half-season). */
export function applyTrainingCampResult(player, won) {
  const prevUsed = player?.seasonBoosts?.campUsed || 0;
  const nextBoosts = { ...(player?.seasonBoosts || {}), campUsed: prevUsed + 1 };
  if (!won) {
    return { next: { ...player, seasonBoosts: nextBoosts }, summary: 'Buena partida en el hotel, ya habrá revancha.' };
  }
  const nextChem = Math.min(100, (player.lockerRoomChemistry ?? 70) + 4);
  const nextDt = Math.min(100, (player.managerRelationship ?? 65) + 2);
  const giveForm = (player.form || 0) < 1;
  const nextForm = giveForm ? (player.form || 0) + 1 : (player.form || 0);
  const nextCoins = giveForm ? (player.coins || 0) : (player.coins || 0) + 1;
  return {
    next: {
      ...player,
      lockerRoomChemistry: nextChem,
      managerRelationship: nextDt,
      form: nextForm,
      coins: nextCoins,
      seasonBoosts: nextBoosts,
    },
    summary: giveForm
      ? '+4 vestuario, +2 DT y +1 forma por ganar la concentración.'
      : '+4 vestuario, +2 DT y +1 🪙 por ganar la concentración.',
  };
}

/**
 * Updates status/shirt after a season. Returns { nationalTeam, messages }.
 * played: participated with the national team this season. declined: said no to a major tournament.
 */
export function updateNationalCareer(player, { played, declined, overall }) {
  const nt = getNationalCareer(player);
  const messages = [];
  const caps = player.nationalTeamStats?.matches || 0;
  const teamName = getCountryById(player.country).nationalTeam;

  if (declined) {
    nt.declined += 1;
    nt.skipNext = overall < 85;
    messages.push(nt.skipNext
      ? `El DT de ${teamName} no te perdonó el faltazo: la próxima temporada no te convoca.`
      : `Sos indiscutido: aunque faltaste, ${teamName} te va a seguir llamando.`);
  } else if (nt.skipNext) {
    nt.skipNext = false; // the punishment was served
  }

  if (played) {
    if (nt.status === 'none' || !nt.shirt) {
      nt.status = 'called';
      nt.shirt = benchShirt(player.position);
      messages.push(`Debutaste en ${teamName} con la camiseta número ${nt.shirt}.`);
    }
    if (player.flags?.nationalShirt10 && nt.shirt !== 10) {
      nt.shirt = 10;
      messages.push('Ganaste la pulseada: ahora usás la 10 de la Selección.');
    }
    if (nt.status === 'called' && caps >= 12 && overall >= 77) {
      nt.status = 'regular';
      const s = mainShirt(player.position);
      if (nt.shirt !== 10 || player.position === 'enganche') nt.shirt = s;
      messages.push(`Te ganaste la titularidad en ${teamName}: ahora sos el ${nt.shirt}.`);
    } else if (
      nt.status === 'regular'
      && caps >= 28
      && player.age >= 26
      && overall >= 83
      && ((player.fame || 0) >= 70 || (player.stats?.liderazgo || 0) >= 78 || player.isClubCaptain)
      && Math.random() < ((player.persona || 0) >= 35 || player.isClubCaptain ? 0.65 : 0.40)
    ) {
      nt.status = 'captain';
      messages.push(`¡Te dieron la cinta de capitán de ${teamName}!`);
    }
  }
  return { nationalTeam: nt, messages };
}
