import { CLUBS, COUNTRIES, getLeague } from '../data/clubs';
import { getPositionStats } from './career';
import { shuffle } from './tournamentGames';

export const QUICK_TOURNAMENTS = [
  {
    id: 'mundial',
    name: 'Copa del Mundo',
    icon: '🌍',
    subtitle: 'Selecciones nacionales · Fase de grupos + llaves',
    isNational: true,
    defaultDiff: 'medium',
  },
  {
    id: 'libertadores',
    name: 'Copa Libertadores',
    icon: '🏆',
    subtitle: 'Clubes de Sudamérica · De grupos a la gloria eterna',
    isNational: false,
    continent: 'sa',
    defaultDiff: 'medium',
  },
  {
    id: 'champions',
    name: 'UEFA Champions League',
    icon: '⭐',
    subtitle: 'Gigantes de Europa · Máxima exigencia',
    isNational: false,
    continent: 'eu',
    defaultDiff: 'hard',
  },
];

const COUNTRY_POWER = {
  ar: 90, br: 89, fr: 90, es: 88, en: 87, de: 86, it: 84, pt: 85, nl: 84, uy: 82, co: 81, cl: 76, py: 75, pe: 74, mx: 78, us: 77,
};

export function getTeamsForQuickTournament(kind = 'mundial') {
  const meta = QUICK_TOURNAMENTS.find(t => t.id === kind) || QUICK_TOURNAMENTS[0];
  if (meta.isNational) {
    return COUNTRIES.map(c => ({
      id: c.id,
      name: c.name,
      shortName: c.name,
      rep: COUNTRY_POWER[c.id] || 76,
      country: c.id,
      flag: c.flag,
      club: null,
    })).sort((a, b) => b.rep - a.rep);
  }

  return CLUBS
    .filter(c => getLeague(c.league).continent === meta.continent && !getLeague(c.league).secondTier)
    .sort((a, b) => b.reputation - a.reputation)
    .slice(0, 24)
    .map(c => ({
      id: String(c.id),
      name: c.name,
      shortName: c.shortName,
      rep: c.reputation,
      country: getLeague(c.league).country,
      club: c,
    }));
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function makeQuickPlayer(team, position = 'delantero') {
  const baseStat = clamp((team?.rep || 76) - 4, 66, 88);
  const stats = getPositionStats(position, baseStat - 64);
  return {
    name: team?.shortName || 'Crack',
    position,
    country: team?.country || 'ar',
    currentClub: team?.club || { id: 0, name: team?.name || 'Selección', shortName: team?.shortName || 'SEL', reputation: team?.rep || 80 },
    stats,
    playstyle: 'habilidoso',
    difficulty: 'normal',
    traits: [],
  };
}

function sortGroup(teams) {
  return [...teams].sort((a, b) => (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf) || (a.isUser ? -1 : 1));
}

function simSingleMatch(repA, repB, rng = Math.random, edgeA = 0) {
  const diff = (repA - repB) * 0.04 + edgeA;
  const gA = Math.max(0, Math.min(5, Math.round(1.2 + diff + (rng() * 2.2 - 0.9))));
  const gB = Math.max(0, Math.min(5, Math.round(1.1 - diff * 0.6 + (rng() * 2.1 - 0.9))));
  return [gA, gB];
}

export function createQuickTournament({ kind = 'mundial', teamId, position = 'delantero', difficulty = 'normal' }, rng = Math.random) {
  const meta = QUICK_TOURNAMENTS.find(t => t.id === kind) || QUICK_TOURNAMENTS[0];
  const pool = getTeamsForQuickTournament(kind);
  const userTeam = pool.find(t => String(t.id) === String(teamId)) || pool[0];
  const others = shuffle(pool.filter(t => t.id !== userTeam.id), rng);
  const groupOpponents = others.slice(0, 3);
  const knockoutPool = others.slice(3);

  const groupTeams = [userTeam, ...groupOpponents].map(t => ({
    ...t,
    isUser: t.id === userTeam.id,
    pj: 0, g: 0, e: 0, p: 0, gf: 0, ga: 0, pts: 0,
  }));

  return {
    id: `qt_${Date.now().toString(36)}`,
    kind: meta.id,
    tournamentName: meta.name,
    icon: meta.icon,
    isNational: meta.isNational,
    difficulty,
    userTeam,
    player: makeQuickPlayer(userTeam, position),
    stage: 'group', // 'group' | 'quarter' | 'semi' | 'final' | 'champion' | 'eliminated'
    matchday: 0, // 0, 1, 2
    groupTeams,
    groupOpponents,
    knockoutPool,
    currentOpponent: groupOpponents[0],
    lastMatchLog: null,
    log: [],
  };
}

function applyRowScore(row, gf, ga) {
  const pts = gf > ga ? 3 : gf === ga ? 1 : 0;
  return {
    ...row,
    pj: row.pj + 1,
    g: row.g + (gf > ga ? 1 : 0),
    e: row.e + (gf === ga ? 1 : 0),
    p: row.p + (gf < ga ? 1 : 0),
    gf: row.gf + gf,
    ga: row.ga + ga,
    pts: row.pts + pts,
  };
}

export function playQuickGroupMatch(state, { playedKeyPlay = false, wonKeyPlay = false } = {}, rng = Math.random) {
  if (!state || state.stage !== 'group' || state.matchday >= 3) return state;
  const opp = state.groupOpponents[state.matchday];
  const diffAdj = state.difficulty === 'leyenda' ? -0.35 : state.difficulty === 'facil' ? 0.35 : 0;
  const keyEdge = playedKeyPlay ? (wonKeyPlay ? 0.85 : -0.45) : 0;

  let [gf, ga] = simSingleMatch(state.userTeam.rep, opp.rep, rng, diffAdj + keyEdge);
  if (playedKeyPlay && wonKeyPlay && gf <= ga) gf = ga + 1;

  // Simulate the other match in the group
  const otherTwo = state.groupTeams.filter(t => !t.isUser && t.id !== opp.id);
  const [o1, o2] = otherTwo.length >= 2
    ? simSingleMatch(otherTwo[0].rep, otherTwo[1].rep, rng)
    : [1, 1];

  const updated = state.groupTeams.map(row => {
    if (row.isUser) return applyRowScore(row, gf, ga);
    if (row.id === opp.id) return applyRowScore(row, ga, gf);
    if (otherTwo[0] && row.id === otherTwo[0].id) return applyRowScore(row, o1, o2);
    if (otherTwo[1] && row.id === otherTwo[1].id) return applyRowScore(row, o2, o1);
    return row;
  });

  const sorted = sortGroup(updated);
  const nextDay = state.matchday + 1;
  const line = `Fecha ${nextDay}: ${state.userTeam.shortName} ${gf}-${ga} ${opp.shortName}`;

  if (nextDay < 3) {
    return {
      ...state,
      groupTeams: sorted,
      matchday: nextDay,
      currentOpponent: state.groupOpponents[nextDay],
      lastMatchLog: line,
      log: [...state.log, line],
    };
  }

  const pos = sorted.findIndex(r => r.isUser) + 1;
  if (pos <= 2) {
    const qOpp = state.knockoutPool[0] || state.groupOpponents[1];
    return {
      ...state,
      groupTeams: sorted,
      matchday: 3,
      stage: 'quarter',
      currentOpponent: qOpp,
      lastMatchLog: `${line} · ¡Clasificaste ${pos}° a Cuartos!`,
      log: [...state.log, `${line} (Clasificado ${pos}°)`],
    };
  }

  return {
    ...state,
    groupTeams: sorted,
    matchday: 3,
    stage: 'eliminated',
    lastMatchLog: `${line} · Afuera en grupos (${pos}°).`,
    log: [...state.log, `${line} (Eliminado ${pos}°)`],
  };
}

export function advanceQuickKnockout(state, wonRound) {
  if (!state) return state;
  const opp = state.currentOpponent;
  const stageName = state.stage === 'quarter' ? 'Cuartos' : state.stage === 'semi' ? 'Semifinal' : 'Final';
  const entry = `${stageName} vs ${opp?.shortName || 'Rival'}: ${wonRound ? 'Victoria' : 'Derrota'}`;

  if (!wonRound) {
    return {
      ...state,
      stage: 'eliminated',
      lastMatchLog: `Eliminado en ${stageName} ante ${opp?.shortName || 'el rival'}.`,
      log: [...state.log, entry],
    };
  }

  if (state.stage === 'quarter') {
    const nextOpp = state.knockoutPool[1] || state.knockoutPool[0] || state.groupOpponents[0];
    return {
      ...state,
      stage: 'semi',
      currentOpponent: nextOpp,
      lastMatchLog: `¡Pasaste a Semifinales!`,
      log: [...state.log, entry],
    };
  }

  if (state.stage === 'semi') {
    const nextOpp = state.knockoutPool[2] || state.knockoutPool[0] || state.groupOpponents[0];
    return {
      ...state,
      stage: 'final',
      currentOpponent: nextOpp,
      lastMatchLog: `¡A la Final de ${state.tournamentName}!`,
      log: [...state.log, entry],
    };
  }

  if (state.stage === 'final') {
    return {
      ...state,
      stage: 'champion',
      lastMatchLog: `🏆 ¡CAMPEÓN de ${state.tournamentName} con ${state.userTeam.name}!`,
      log: [...state.log, entry],
    };
  }

  return state;
}

const STORAGE_KEY = 'el_idolo_quick_cups_v1';

export function getQuickCupStats() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"played":0,"won":0,"trophies":[]}');
  } catch {
    return { played: 0, won: 0, trophies: [] };
  }
}

export function recordQuickCupResult(state) {
  const prev = getQuickCupStats();
  const won = state.stage === 'champion';
  const next = {
    played: (prev.played || 0) + 1,
    won: (prev.won || 0) + (won ? 1 : 0),
    trophies: won
      ? [`${state.icon} ${state.tournamentName} (${state.userTeam.shortName})`, ...(prev.trophies || [])].slice(0, 10)
      : (prev.trophies || []),
  };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch {}
  return next;
}
