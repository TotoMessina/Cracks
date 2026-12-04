// Scenarios (a goal for the whole career) and modifiers (house rules with a reward).
import { CLUBS, LEAGUES, getLeague } from '../data/clubs';

export const TOP_FIVE_LEAGUES = ['eng_premier', 'esp_laliga', 'ita_seriea', 'ger_bundesliga', 'fra_ligue1'];

export const CHALLENGES = {
  salvar: {
    id: 'salvar',
    title: 'Salvá a un chico',
    icon: '🛟',
    desc: 'Arrancás en el club más débil de primera. Objetivo: que no descienda en tus primeras 3 temporadas ahí.',
    seasons: 3,
    fixedClub: true,
    glory: 150,
  },
  ascenso: {
    id: 'ascenso',
    title: 'Del ascenso a la gloria',
    icon: '🚀',
    desc: 'Arrancás en un club de segunda. Objetivo: ganar la copa internacional más grande (Libertadores o Champions) con ese mismo club.',
    fixedClub: true,
    glory: 300,
  },
  gigante_caido: {
    id: 'gigante_caido',
    title: 'Despertar al gigante dormido',
    icon: '🦁',
    desc: 'Tomás al club histórico de mayor prestigio en segunda y debés ascenderlo y ganar una Liga o Copa en 5 años.',
    fixedClub: true,
    seasons: 5,
    glory: 260,
  },
  lejos_elite: {
    id: 'lejos_elite',
    title: 'Rey fuera del Top 5',
    icon: '🌎',
    desc: 'Ganar Balón de Oro o Libertadores + Intercontinental sin fichar nunca por clubes de las 5 grandes ligas europeas.',
    glory: 280,
  },
  one_club: {
    id: 'one_club',
    title: 'One Club Man',
    icon: '🏛️',
    desc: 'Conseguir la estatua en tu club de debut sin haber cambiado nunca de camiseta.',
    requiresLegacy: 'one_club',
    glory: 350,
  },
  pentacampeon: {
    id: 'pentacampeon',
    title: 'Pentacampeón',
    icon: '🏆',
    desc: 'Ganar el título de liga en las 5 grandes europeas (Premier, LaLiga, Serie A, Bundesliga y Ligue 1).',
    requiresLegacy: 'pentacampeon',
    glory: 500,
  },
  superar_padre: {
    id: 'superar_padre',
    title: 'Superar a tu Padre',
    icon: '🧬',
    desc: 'Igualar o superar la puntuación de Gloria de tu padre leyenda.',
    dynastyOnly: true,
    glory: 300,
  },
};

export const MODIFIERS = {
  glass: {
    id: 'glass',
    title: 'Piernas de cristal',
    icon: '🦴',
    desc: 'Te lesionás mucho más seguido (+60% de riesgo), pero tu gloria final vale ×1,3.',
    injuryMult: 1.6,
    gloryMult: 1.3,
  },
  bench_warmer: {
    id: 'bench_warmer',
    title: 'Eterno Suplente',
    icon: '🪑',
    desc: 'Empezás con 40 de relación DT (cuesta ganarte minutos), pero tu gloria final vale ×1,25.',
    requiresLegacy: 'bench_warmer',
    gloryMult: 1.25,
  },
  solo_agent: {
    id: 'solo_agent',
    title: 'Sin Representante',
    icon: '🤝',
    desc: '0% de comisión en sueldo y primas, pero no llegan ofertas del extranjero.',
    requiresLegacy: 'solo_agent',
    gloryMult: 1,
  },
};

export const hasModifier = (player, id) => (player?.modifiers || []).includes(id);

export function injuryMultiplier(player) {
  return (player?.modifiers || []).reduce((m, id) => m * (MODIFIERS[id]?.injuryMult || 1), 1);
}

export function modifiersGloryMult(player) {
  return (player?.modifiers || []).reduce((m, id) => m * (MODIFIERS[id]?.gloryMult || 1), 1);
}

/** Top flight and second tier of the country of a league. */
function countryLeagues(leagueId) {
  const base = getLeague(leagueId);
  const same = LEAGUES.filter(l => l.countryName === base.countryName);
  return { top: same.find(l => !l.secondTier), second: same.find(l => l.secondTier) };
}

/** The club where a challenge starts (from the league you picked), or null if it doesn't apply. */
export function challengeStartClub(challengeId, leagueId) {
  const { top, second } = countryLeagues(leagueId);
  if (challengeId === 'salvar' && top) {
    return [...CLUBS].filter(c => c.league === top.id).sort((a, b) => a.reputation - b.reputation)[0] || null;
  }
  if (challengeId === 'ascenso' && second) {
    const clubs = [...CLUBS].filter(c => c.league === second.id).sort((a, b) => a.reputation - b.reputation);
    return clubs[Math.floor(clubs.length / 2)] || null;
  }
  if (challengeId === 'gigante_caido' && second) {
    return [...CLUBS].filter(c => c.league === second.id).sort((a, b) => (b.prestige ?? b.reputation) - (a.prestige ?? a.reputation))[0] || null;
  }
  return null;
}

/** Deterministic weekly challenge preset shared across sessions in the same ISO week. */
export function weeklyChallengePreset(date = new Date()) {
  const startOfYear = new Date(date.getFullYear(), 0, 1);
  const days = Math.floor((date - startOfYear) / 86400000);
  const week = Math.floor(days / 7) + 1;
  const seedNum = date.getFullYear() * 100 + week;
  const positions = ['delantero', 'enganche', 'defensor', 'arquero'];
  const challenges = ['salvar', 'ascenso', 'gigante_caido', 'lejos_elite'];
  const leagues = ['arg_primera', 'arg_ascenso', 'eng_championship', 'esp_laliga'];
  const countries = ['ar', 'br', 'uy', 'es'];
  const challengeId = challenges[seedNum % challenges.length];
  const leagueId = challengeId === 'ascenso' || challengeId === 'gigante_caido' ? 'arg_ascenso' : leagues[seedNum % leagues.length];
  const club = challengeStartClub(challengeId, leagueId) || CLUBS.find(c => c.league === leagueId) || CLUBS[0];
  return {
    code: `SEM-${date.getFullYear()}-W${String(week).padStart(2, '0')}`,
    position: positions[seedNum % positions.length],
    country: countries[(seedNum + 1) % countries.length],
    leagueId: club.league,
    clubId: club.id,
    clubName: club.name,
    challengeId,
    difficulty: 'normal',
  };
}

export function newChallenge(challengeId, club) {
  if (!CHALLENGES[challengeId] || !club) return null;
  return {
    id: challengeId,
    clubId: club.id,
    clubName: club.name,
    status: 'active',
    seasonsDone: 0,
    ...(challengeId === 'pentacampeon' ? { leaguesDone: [] } : {}),
  };
}

/**
 * Check the challenge at the end of a season.
 * `prev` is the player before the season, `ctx` = { titles, relegated, hasStatue }.
 * Returns { challenge, event } where event = { status, text } when it was decided.
 */
export function updateChallenge(prev, { titles = [], relegated = false, hasStatue = false, gloryTotal = 0, wonBallon = false } = {}) {
  const ch = prev.challenge;
  if (!ch || ch.status !== 'active') return { challenge: ch, event: null };
  const def = CHALLENGES[ch.id];
  const atClub = prev.currentClub?.id === ch.clubId;
  const fail = (text) => ({ challenge: { ...ch, status: 'failed' }, event: { status: 'failed', text } });
  const done = (text) => ({ challenge: { ...ch, status: 'done' }, event: { status: 'done', text } });

  if (ch.id === 'superar_padre') {
    const target = ch.targetGlory ?? prev.dynasty?.parentGlory ?? 0;
    if (gloryTotal > target) {
      return done(`¡Desafío cumplido! Superaste los ${target} pts de Gloria de ${ch.parentName || prev.dynasty?.parentName || 'tu padre'}.`);
    }
    return { challenge: { ...ch, seasonsDone: (ch.seasonsDone || 0) + 1 }, event: null };
  }

  if (ch.id === 'pentacampeon') {
    const wonLeague = titles.some(t => t.kind === 'league');
    const lg = prev.currentClub?.league;
    const leaguesDone = new Set(ch.leaguesDone || []);
    if (wonLeague && TOP_FIVE_LEAGUES.includes(lg)) leaguesDone.add(lg);
    const updated = [...leaguesDone];
    if (updated.length >= 5) {
      return {
        challenge: { ...ch, leaguesDone: updated, status: 'done' },
        event: { status: 'done', text: '¡Desafío cumplido! Ganaste las 5 grandes ligas europeas (Pentacampeón).' },
      };
    }
    return { challenge: { ...ch, leaguesDone: updated, seasonsDone: (ch.seasonsDone || 0) + 1 }, event: null };
  }

  if (ch.id === 'lejos_elite') {
    if (TOP_FIVE_LEAGUES.includes(prev.currentClub?.league)) {
      return fail(`Fichaste por un club del Top 5 europeo: el desafío "${def.title}" quedó anulado.`);
    }
    const wonWorld = titles.some(t => t.kind === 'intercontinental') && titles.some(t => t.kind === 'continental' && t.tier === 'main');
    if (wonBallon || wonWorld) {
      return done(`¡Desafío cumplido! Conquistaste la élite del mundo jugando fuera de las 5 grandes ligas.`);
    }
    return { challenge: { ...ch, seasonsDone: (ch.seasonsDone || 0) + 1 }, event: null };
  }

  if (!atClub) return fail(`Te fuiste de ${ch.clubName}: el desafío "${def.title}" quedó sin cumplir.`);

  if (ch.id === 'gigante_caido') {
    const seasonsDone = (ch.seasonsDone || 0) + 1;
    const wonMajor = titles.some(t => t.kind === 'league' || (t.kind === 'continental' && t.tier === 'main'));
    if (wonMajor && !getLeague(prev.currentClub?.league)?.secondTier) {
      return done(`¡Desafío cumplido! Despertaste a ${ch.clubName} con un título en la élite.`);
    }
    if (seasonsDone >= def.seasons) {
      return fail(`Pasaron ${def.seasons} temporadas sin devolverle un título grande a ${ch.clubName}.`);
    }
    return { challenge: { ...ch, seasonsDone }, event: null };
  }

  if (ch.id === 'salvar') {
    if (relegated) return fail(`${ch.clubName} descendió. El desafío "${def.title}" no se pudo cumplir.`);
    const seasonsDone = (ch.seasonsDone || 0) + 1;
    if (seasonsDone >= def.seasons) return done(`¡Desafío cumplido! Mantuviste a ${ch.clubName} en primera ${def.seasons} temporadas.`);
    return { challenge: { ...ch, seasonsDone }, event: null };
  }

  if (ch.id === 'ascenso') {
    const won = titles.some(t => t.kind === 'continental' && t.tier === 'main');
    if (won) return done(`¡Desafío cumplido! Llevaste a ${ch.clubName} del ascenso a ganar ${titles.find(t => t.kind === 'continental').title}.`);
    return { challenge: { ...ch, seasonsDone: (ch.seasonsDone || 0) + 1 }, event: null };
  }

  if (ch.id === 'one_club') {
    if (hasStatue || prev.hasStatue) {
      return done(`¡Desafío cumplido! Levantaste tu estatua en ${ch.clubName} sin cambiar nunca de club.`);
    }
    return { challenge: { ...ch, seasonsDone: (ch.seasonsDone || 0) + 1 }, event: null };
  }
  return { challenge: ch, event: null };
}

/** Glory points from a completed challenge. */
export function challengeGlory(player) {
  const ch = player?.challenge;
  return ch?.status === 'done' ? CHALLENGES[ch.id]?.glory || 0 : 0;
}
