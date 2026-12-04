// Named rivals: a generation of fictional cracks that play their own careers next to yours.
// They compete with you for the Balón de Oro, the Golden Boot/Glove and the assists crown.
// One of them is your nemesis (same age and position, star potential).
import { CLUBS, CONTINENTAL_COMPETITIONS, getCountryById, getLeague, findClub } from '../data/clubs';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// Fictional name pools by language (combined at random: they are not real players)
const NAMES = {
  es: {
    first: ['Mateo', 'Thiago', 'Santino', 'Benjamín', 'Joaquín', 'Bautista', 'Valentín', 'Tomás', 'Ignacio', 'Facundo', 'Agustín', 'Bruno', 'Franco', 'Gonzalo', 'Nicolás', 'Felipe', 'Emiliano', 'Lisandro', 'Ramiro', 'Julián'],
    last: ['Ferreyra', 'Aguirre', 'Benítez', 'Quiroga', 'Medina', 'Olivera', 'Cabral', 'Ledesma', 'Vera', 'Ojeda', 'Barrios', 'Sosa', 'Godoy', 'Peralta', 'Arce', 'Villalba', 'Correa', 'Navarro', 'Bustos', 'Coronel'],
  },
  pt: {
    first: ['Gabriel', 'Rafael', 'Lucas', 'Matheus', 'Thiago', 'Caio', 'Diogo', 'Rodrigo', 'Igor', 'Vitor', 'Luan', 'Henrique', 'Duarte', 'Tiago', 'Rúben'],
    last: ['Souza', 'Almeida', 'Ribeiro', 'Teixeira', 'Moraes', 'Cardoso', 'Barbosa', 'Nogueira', 'Pacheco', 'Lacerda', 'Moura', 'Figueira', 'Tavares', 'Quaresma', 'Batista'],
  },
  en: {
    first: ['Jack', 'Harry', 'Oliver', 'Callum', 'Mason', 'Reece', 'Tyler', 'Lewis', 'Jordan', 'Ethan', 'Noah', 'Declan'],
    last: ['Whitmore', 'Ashworth', 'Hargreaves', 'Pemberton', 'Fletcher', 'Lowell', 'Barrett', 'Holloway', 'Carver', 'Prescott', 'Thornton', 'Bradshaw'],
  },
  fr: {
    first: ['Lucas', 'Hugo', 'Théo', 'Mathis', 'Enzo', 'Rayan', 'Kylian', 'Nolan', 'Ilyes', 'Yanis', 'Maxence', 'Sacha'],
    last: ['Lefèvre', 'Moreau', 'Garnier', 'Rousseau', 'Mercier', 'Blanchard', 'Fournier', 'Diallo', 'Camara', 'Traoré', 'Lambert', 'Chevalier'],
  },
  it: {
    first: ['Lorenzo', 'Matteo', 'Alessandro', 'Federico', 'Riccardo', 'Davide', 'Simone', 'Gabriele', 'Niccolò', 'Tommaso'],
    last: ['Bianchi', 'Ferraro', 'Colombo', 'Marchetti', 'Galli', 'Esposito', 'Santoro', 'Conti', 'Mancini', 'Fontana'],
  },
  de: {
    first: ['Leon', 'Jonas', 'Finn', 'Luca', 'Niklas', 'Felix', 'Moritz', 'Julian', 'Paul', 'Lennart'],
    last: ['Hoffmann', 'Wagner', 'Becker', 'Schreiber', 'Krüger', 'Hartmann', 'Brandt', 'Vogel', 'Lange', 'Zimmer'],
  },
  nl: {
    first: ['Daan', 'Sem', 'Bram', 'Jesse', 'Thijs', 'Milan', 'Ruben', 'Stijn'],
    last: ['de Vries', 'van Dijkstra', 'Bakker', 'Visser', 'Smit', 'Mulder', 'de Boer', 'van Leeuwen'],
  },
};
const COUNTRY_LANG = { ar: 'es', uy: 'es', co: 'es', cl: 'es', py: 'es', pe: 'es', mx: 'es', es: 'es', br: 'pt', pt: 'pt', en: 'en', fr: 'fr', it: 'it', de: 'de', nl: 'nl' };
const RIVAL_COUNTRIES = ['ar', 'br', 'fr', 'es', 'en', 'de', 'it', 'pt', 'nl', 'uy', 'co', 'br', 'fr', 'ar', 'es', 'en'];

function makeName(country, taken) {
  const pool = NAMES[COUNTRY_LANG[country] || 'es'];
  for (let i = 0; i < 30; i++) {
    const name = `${pick(pool.first)} ${pick(pool.last)}`;
    if (!taken.has(name)) { taken.add(name); return name; }
  }
  return `${pick(pool.first)} ${pick(pool.last)} Jr.`;
}

/** Overall from potential and age: grows until the peak (~27), then declines. */
export function rivalOverall(potential, age) {
  if (age <= 27) return Math.round(potential - Math.max(0, 27 - age) * 2.2);
  if (age <= 30) return potential;
  return Math.round(potential - (age - 30) * 2.4);
}

const EURO_ELITE_LEAGUES = new Set(['eng_premier', 'esp_laliga', 'ita_seriea', 'ger_bundesliga', 'fra_ligue1']);

/** A club that fits the rival's level (elite rivals gravitate to Top-5 Europe; can coincide with player's club or another rival). */
function clubFor(ovr, country, excludeId, { playerClub = null } = {}) {
  const top = CLUBS.filter(c => !getLeague(c.league).secondTier && c.id !== excludeId);
  let pool = top.filter(c => Math.abs(c.reputation - ovr) <= 5 + (ovr >= 86 ? 4 : 0));
  if (ovr >= 86) {
    const euroElite = pool.filter(c => EURO_ELITE_LEAGUES.has(c.league));
    if (euroElite.length >= 2) pool = euroElite;
  } else if (ovr < 80) {
    // Young or modest players usually stay in their own country
    const home = pool.filter(c => c.country === country);
    if (home.length) pool = home;
  }
  if (playerClub && playerClub.id !== excludeId && pool.some(c => c.id === playerClub.id) && Math.random() < 0.14) {
    return playerClub;
  }
  if (!pool.length) pool = [...top].sort((a, b) => Math.abs(a.reputation - ovr) - Math.abs(b.reputation - ovr)).slice(0, 8);
  return pick(pool);
}

function simulateRivalSeasonNumbers({ position, ovr, rep, matchScale = 1, form = 0 }) {
  const matches = clamp(Math.round((31 + (ovr - 72) * 0.32 + rnd(-3, 3)) * matchScale), 14, 44);
  let goals = 0; let assists = 0; let cleanSheets = 0;
  if (position === 'delantero') {
    goals = Math.max(0, Math.round(((ovr - 58) * 0.94 + (rep - 75) / 6 + form) * matchScale));
    assists = Math.max(0, Math.round((goals * 0.29 + rnd(0, 4)) * matchScale));
  } else if (position === 'enganche') {
    assists = Math.max(0, Math.round(((ovr - 59) * 0.80 + (rep - 75) / 7 + form) * matchScale));
    goals = Math.max(0, Math.round((assists * 0.48 + rnd(0, 4)) * matchScale));
  } else if (position === 'defensor') {
    cleanSheets = Math.max(0, Math.round(((ovr - 61) * 0.62 + (rep - 75) / 5 + form / 2) * matchScale));
    goals = Math.max(0, Math.round(((ovr - 64) * 0.16 + rnd(0, 3)) * matchScale));
    assists = Math.max(0, Math.round(rnd(0, 3) * matchScale));
  } else {
    cleanSheets = Math.max(0, Math.round(((ovr - 61) * 0.66 + (rep - 75) / 5 + form / 2) * matchScale));
  }
  return { matches, goals, assists, cleanSheets };
}

/** Seed realistic prior-career statistics for rivals older than rookie age (17+). */
function seedRivalHistory({ position, age, potential, clubRep = 80 }) {
  let totalMatches = 0;
  let totalGoals = 0;
  let totalAssists = 0;
  let totalCleanSheets = 0;
  let titles = 0;
  let ballons = 0;
  let boots = 0;
  let peakOvr = rivalOverall(potential, age);

  for (let pastAge = 17; pastAge < age; pastAge += 1) {
    const pastOvr = rivalOverall(potential, pastAge);
    peakOvr = Math.max(peakOvr, pastOvr);
    const rep = clamp(Math.round((clubRep + pastOvr) / 2), 68, 95);
    const prod = simulateRivalSeasonNumbers({ position, ovr: pastOvr, rep, matchScale: rnd(0.85, 1.05), form: rnd(-2, 2.5) });
    totalMatches += prod.matches;
    totalGoals += prod.goals;
    totalAssists += prod.assists;
    totalCleanSheets += prod.cleanSheets;
    if (pastOvr >= 76 && Math.random() < clamp((rep - 72) / 48, 0.08, 0.45)) titles += 1;
    if (pastOvr >= 89 && pastAge >= 23 && Math.random() < (pastOvr >= 92 ? 0.22 : 0.08)) ballons += 1;
    if (position === 'delantero' && prod.goals >= 33 && Math.random() < 0.25) boots += 1;
  }
  return { totalMatches, totalGoals, totalAssists, totalCleanSheets, titles, ballons, boots, peakOvr };
}

let nextRivalId = 1;
function makeRival({ position, age, potential, country, taken, nemesis = false, playerClub = null, playerAge = 16 }) {
  const ovr = rivalOverall(potential, age);
  const club = clubFor(ovr, country, null, { playerClub });
  // Only rivals strictly older than a 17yo debutant (and older than the player at career start) carry pre-existing pro totals
  const history = age > Math.max(17, playerAge)
    ? seedRivalHistory({ position, age, potential, clubRep: club?.reputation ?? 80 })
    : { totalMatches: 0, totalGoals: 0, totalAssists: 0, totalCleanSheets: 0, titles: 0, ballons: 0, boots: 0, peakOvr: ovr };
  return {
    id: `r${Date.now().toString(36)}${(nextRivalId++).toString(36)}`,
    name: makeName(country, taken),
    position, age, potential, country,
    ovr, peakOvr: history.peakOvr, clubId: club?.id ?? null,
    nemesis,
    ballons: history.ballons,
    boots: history.boots,
    totalMatches: history.totalMatches,
    totalGoals: history.totalGoals,
    totalAssists: history.totalAssists,
    totalCleanSheets: history.totalCleanSheets,
    titles: history.titles,
    lastSeason: null,
    retired: false,
  };
}

/** The generation you'll fight with during the whole career (balanced across positions & competitive age waves). */
export function generateRivals(player) {
  const taken = new Set([player.name]);
  const baseAge = player.age || 16;
  const playerClub = player.currentClub || null;
  const rivals = [];
  // Your nemesis: same position, same age, elite superstar potential
  rivals.push(makeRival({
    position: player.position, age: baseAge, potential: Math.round(rnd(90, 95)),
    country: pick(RIVAL_COUNTRIES.filter(c => c !== player.country)), taken, nemesis: true, playerClub, playerAge: baseAge,
  }));
  const positions = [
    'delantero', 'delantero', 'delantero', 'delantero', 'delantero',
    'enganche', 'enganche', 'enganche', 'enganche',
    'defensor', 'defensor', 'defensor', 'defensor',
    'arquero', 'arquero', 'arquero', 'arquero',
  ];
  // Structured age waves so there are prime stars (~24-29), rising challengers (~19-23), and peers (~16-18) from day 1
  const ageOffsets = [0, 2, 5, 8, 11, 1, 4, 7, 10, 2, 6, 9, 13, 3, 7, 10, 14];
  const minPots = [92, 91, 90, 89, 86, 91, 89, 86, 85, 90, 88, 86, 85, 91, 88, 86, 85];
  positions.forEach((position, i) => {
    const minP = minPots[i] || 85;
    rivals.push(makeRival({
      position,
      age: clamp(baseAge + (ageOffsets[i] ?? Math.round(rnd(0, 12))), 16, 33),
      potential: Math.round(rnd(minP, Math.min(95, minP + 4))),
      country: RIVAL_COUNTRIES[i % RIVAL_COUNTRIES.length],
      taken,
      playerClub,
      playerAge: baseAge,
    }));
  });
  return rivals;
}

export function getNemesis(player) {
  return (player?.rivals || []).find(r => r.nemesis && !r.retired) || null;
}

const MAJOR_NATIONS_WEIGHTED = ['ar', 'fr', 'br', 'es', 'en', 'de', 'pt', 'it', 'nl', 'uy', 'co'];
const CONTINENT_CHAMPION_COUNTRIES = {
  eu: ['fr', 'es', 'en', 'de', 'it', 'pt', 'nl'],
  sa: ['ar', 'br', 'uy', 'co', 'cl'],
};
const NATIONAL_STAGE_PTS = {
  wc: { champion: 30, final: 20, semi: 13, quarter: 6, r16: 1, groups: -7, missed_qualifiers: -10, not_selected: -6 },
  cont: { champion: 18, final: 11, semi: 6, quarter: 1, r16: 0, groups: -4, missed_qualifiers: -6, not_selected: -3 },
};
const CONT_STAGE_PTS = { champion: 20, final: 13, semi: 8, quarter: 3, r16: 0, r32: -3, groups: -7 };

/** Maps Spanish tournament/bracket `reached` strings into canonical stage keys. */
export function stageFromReached(reached, won = false) {
  if (won) return 'champion';
  if (!reached) return null;
  const text = String(reached).toLowerCase();
  if (text.includes('no clasific') || text.includes('eliminatoria')) return 'missed_qualifiers';
  if (text === 'final') return 'final';
  if (text.includes('semifinal')) return 'semi';
  if (text.includes('cuartos')) return 'quarter';
  if (text.includes('octavos')) return 'r16';
  if (text.includes('dieciseisavos') || text.includes('treintaidosavos') || text.includes('playoff')) return 'r32';
  if (text.includes('grupo') || text.includes('liga') || text.includes('fase')) return 'groups';
  return null;
}

/**
 * Placement-aware Ballon d'Or campaign score covering league finish, continental round,
 * national tournament round, and domestic/intercontinental trophies.
 */
export function ballonCampaignBonus({
  leagueId = null,
  leaguePos = null,
  leagueTotal = null,
  relegated = false,
  continentalStage = null,
  continentalTier = 'main',
  nationalStage = null,
  isWorldCup = false,
  isContinental = false,
  otherTitlesWeight = 0,
  roleFactor = 1,
} = {}) {
  let score = 0;
  const lg = leagueId ? getLeague(leagueId) : null;
  const isEuroTop5 = Boolean(leagueId && TOP_FIVE_EURO_LEAGUES.has(leagueId));
  const isEuro2nd = Boolean(leagueId && SECOND_TIER_EURO_TOP.has(leagueId));

  if (Number.isFinite(leaguePos) && leaguePos >= 1) {
    if (lg?.secondTier) {
      if (leaguePos === 1) score += 1 * roleFactor;
      else if (leagueTotal && leaguePos > Math.ceil(leagueTotal * 0.5)) score -= 3;
    } else {
      const tierMult = !leagueId || isEuroTop5 ? 1.0 : isEuro2nd ? 0.85 : 0.78;
      const isRel = Boolean(relegated || (lg?.relegations && leagueTotal && leaguePos > leagueTotal - lg.relegations));
      let raw = -1;
      if (leaguePos === 1) raw = 15;
      else if (leaguePos === 2) raw = 10;
      else if (leaguePos === 3) raw = 6;
      else if (leaguePos === 4) raw = 4;
      else if (leaguePos <= 6) raw = 1;
      else if (isRel) raw = -10;
      else if (leagueTotal && leaguePos > Math.ceil(leagueTotal * 0.6)) raw = -4;
      score += raw > 0 ? raw * tierMult * roleFactor : raw;
    }
  }

  if (continentalStage && continentalStage in CONT_STAGE_PTS) {
    const raw = CONT_STAGE_PTS[continentalStage];
    const inEuro = !lg || lg.continent === 'eu';
    const contMult = continentalTier === 'third' ? 0.35 : continentalTier === 'second' ? 0.55 : (inEuro ? 1.0 : 0.8);
    score += raw > 0 ? raw * contMult * roleFactor : raw * (continentalTier === 'main' ? 1 : 0.6);
  }

  if (nationalStage && (isWorldCup || isContinental)) {
    const table = isWorldCup ? NATIONAL_STAGE_PTS.wc : NATIONAL_STAGE_PTS.cont;
    const raw = table[nationalStage] ?? 0;
    score += raw > 0 ? raw * Math.max(0.55, roleFactor) : raw;
  }

  score += otherTitlesWeight * 0.55 * roleFactor;
  return score;
}

/** Compact campaign highlight string for Ballon d'Or UI rows. */
export function buildBallonMeritTag({
  leaguePos = null,
  relegated = false,
  continentalStage = null,
  continentalTier = 'main',
  nationalStage = null,
  isWorldCup = false,
  wonIntercontinental = false,
} = {}) {
  const parts = [];
  if (isWorldCup && nationalStage === 'champion') parts.push('🌍 Mundial');
  else if (isWorldCup && nationalStage === 'final') parts.push('🌍 Final');
  else if (isWorldCup && nationalStage === 'semi') parts.push('🌍 Semi');
  else if (!isWorldCup && nationalStage === 'champion') parts.push('🏆 Sel.');
  else if (!isWorldCup && nationalStage === 'final') parts.push('🥈 Final Sel.');

  if (wonIntercontinental) parts.push('🌍 Interc.');
  if (continentalStage === 'champion') parts.push(continentalTier === 'main' ? '⭐ Champ.' : '⭐ Cont.');
  else if (continentalStage === 'final') parts.push('⭐ Final');
  else if (continentalStage === 'semi') parts.push('⭐ Semi');

  if (leaguePos === 1) parts.push('🏆 1°');
  else if (leaguePos === 2 && parts.length < 2) parts.push('🥈 2°');

  if (!parts.length) {
    if (relegated) parts.push('⬇️ Desc.');
    else if (continentalStage === 'groups') parts.push('📉 Grp.');
    else if (nationalStage === 'missed_qualifiers') parts.push('🚫 Sin Sel.');
    else if (Number.isFinite(leaguePos)) parts.push(`${leaguePos}° Liga`);
  }
  return parts.slice(0, 2).join(' · ') || null;
}

/** Assigns one coherent world/continental champion + knockout bracket per tournament without country conflicts. */
function buildRivalNationStages(rivals, {
  isWorldCupYear = false,
  isContinentalYear = false,
  playerCountry = null,
  playerNationalTeam = null,
  playerWonNationalFinal = false,
} = {}) {
  const map = new Map();
  if (!isWorldCupYear && !isContinentalYear) return map;

  const rivalCountries = [...new Set(
    rivals
      .filter(r => r.country && MAJOR_NATIONS_WEIGHTED.includes(r.country))
      .sort((a, b) => (b.ovr || 0) - (a.ovr || 0))
      .map(r => r.country),
  )];
  const countries = [...new Set([...rivalCountries, ...rivals.map(r => r.country).filter(Boolean), ...MAJOR_NATIONS_WEIGHTED])];
  if (isWorldCupYear) {
    const pStage = playerCountry
      ? (playerWonNationalFinal ? 'champion' : stageFromReached(playerNationalTeam?.reached, false))
      : null;
    if (playerCountry && pStage) map.set(playerCountry, { stage: pStage, isWorldCup: true, isContinental: false });
    if (playerWonNationalFinal && playerNationalTeam?.opponentId && !map.has(playerNationalTeam.opponentId)) {
      map.set(playerNationalTeam.opponentId, { stage: 'final', isWorldCup: true, isContinental: false });
    }

    const pool = countries.filter(c => !map.has(c) && getCountryById(c).continent !== 'other');
    const activePool = rivalCountries.filter(c => !map.has(c));
    const weighted = activePool.length ? activePool : pool.filter(c => MAJOR_NATIONS_WEIGHTED.includes(c));
    const takeWeighted = (used) => {
      const avail = weighted.filter(c => !used.has(c));
      const fallback = pool.filter(c => !used.has(c));
      const src = avail.length ? avail : fallback;
      return src.length ? pick(src.slice(0, Math.min(5, src.length))) : null;
    };
    const needChamp = !playerWonNationalFinal;
    if (needChamp) {
      const champ = takeWeighted(map);
      if (champ) map.set(champ, { stage: 'champion', isWorldCup: true, isContinental: false });
    }
    if (![...map.values()].some(v => v.stage === 'final')) {
      const runner = takeWeighted(map);
      if (runner) map.set(runner, { stage: 'final', isWorldCup: true, isContinental: false });
    }
    for (let i = 0; i < 2; i += 1) {
      const semi = takeWeighted(map);
      if (semi) map.set(semi, { stage: 'semi', isWorldCup: true, isContinental: false });
    }
    pool.filter(c => !map.has(c)).forEach(c => {
      const tier = MAJOR_NATIONS_WEIGHTED.indexOf(c);
      const roll = Math.random();
      const stage = tier >= 0 && tier <= 7
        ? (roll < 0.35 ? 'quarter' : roll < 0.7 ? 'r16' : 'groups')
        : (roll < 0.2 ? 'r16' : roll < 0.65 ? 'groups' : 'missed_qualifiers');
      map.set(c, { stage, isWorldCup: true, isContinental: false });
    });
    return map;
  }

  // Continental year: each continent (Europe / South America) crowns 1 champion & runner-up independently
  for (const cont of ['eu', 'sa']) {
    const pInCont = playerCountry && getCountryById(playerCountry).continent === cont;
    const pStage = pInCont ? (playerWonNationalFinal ? 'champion' : stageFromReached(playerNationalTeam?.reached, false)) : null;
    if (pInCont && pStage) map.set(playerCountry, { stage: pStage, isWorldCup: false, isContinental: true });
    if (pInCont && playerWonNationalFinal && playerNationalTeam?.opponentId && !map.has(playerNationalTeam.opponentId)) {
      map.set(playerNationalTeam.opponentId, { stage: 'final', isWorldCup: false, isContinental: true });
    }
    const pool = countries.filter(c => getCountryById(c).continent === cont && !map.has(c));
    const major = (CONTINENT_CHAMPION_COUNTRIES[cont] || []).filter(c => pool.includes(c));
    if (!pInCont || !playerWonNationalFinal) {
      const cPick = pick(major.length ? major : pool);
      if (cPick) map.set(cPick, { stage: 'champion', isWorldCup: false, isContinental: true });
    }
    if (![...map.entries()].some(([k, v]) => getCountryById(k).continent === cont && v.stage === 'final')) {
      const fPool = (major.length ? major : pool).filter(c => !map.has(c));
      if (fPool.length) map.set(pick(fPool), { stage: 'final', isWorldCup: false, isContinental: true });
    }
    const sPool = pool.filter(c => !map.has(c));
    if (sPool.length) map.set(pick(sPool), { stage: 'semi', isWorldCup: false, isContinental: true });
    pool.filter(c => !map.has(c)).forEach(c => {
      const stage = Math.random() < 0.45 ? 'quarter' : Math.random() < 0.75 ? 'groups' : 'missed_qualifiers';
      map.set(c, { stage, isWorldCup: false, isContinental: true });
    });
  }
  return map;
}

/** Derives rival club league rank & coherent continental stage from world tables and cup brackets. */
function resolveClubCampaign(club, {
  tables = null,
  competitionWorld = null,
  playerClubId = null,
  playerContinental = null,
  fallbackChampId = null,
  finalistByKey = null,
  semiCountByKey = null,
} = {}) {
  if (!club) return { leaguePos: null, leagueTotal: null, relegated: false, continentalStage: null, continentalTier: 'main' };
  const lg = getLeague(club.league);
  const rows = tables?.[club.league];
  let leaguePos = null;
  let leagueTotal = null;
  let relegated = false;
  if (rows?.length) {
    const idx = rows.findIndex(row => row.clubId === club.id);
    if (idx >= 0) {
      leaguePos = idx + 1;
      leagueTotal = rows.length;
      relegated = Boolean(lg.relegations && leaguePos > leagueTotal - lg.relegations);
    }
  } else {
    leagueTotal = lg.secondTier ? 16 : 20;
    const est = clamp(Math.round(11 - (club.reputation - 78) * 0.45 + rnd(-3, 3)), 1, leagueTotal);
    leaguePos = est;
    relegated = Boolean(lg.relegations && leaguePos > leagueTotal - lg.relegations);
  }

  let continentalTier = null;
  let continentalStage = null;
  const contNames = CONTINENTAL_COMPETITIONS[lg.continent] || [];
  if (!lg.secondTier && contNames.length) {
    if (competitionWorld?.qualifications?.[club.id]?.continental) {
      continentalTier = competitionWorld.qualifications[club.id].continental;
    } else if (leaguePos <= 4) continentalTier = 'main';
    else if (leaguePos <= 6 && contNames.length > 1) continentalTier = 'second';
    else if (leaguePos === 7 && contNames.length > 2) continentalTier = 'third';
  }

  if (continentalTier) {
    const key = `${lg.continent}:${continentalTier}`;
    const champId = competitionWorld?.continentalChampions?.[key] || (continentalTier === 'main' && lg.continent === 'eu' ? fallbackChampId : null);
    if (champId === club.id) {
      continentalStage = 'champion';
    } else if (playerContinental && lg.continent === getLeague(findClub(playerClubId)?.league || club.league).continent && (playerContinental.tier || 'main') === continentalTier) {
      if (playerContinental.final?.opponentClubId === club.id) continentalStage = 'final';
      else if (playerContinental.rounds?.length) {
        for (let i = playerContinental.rounds.length - 1; i >= 0; i -= 1) {
          const r = playerContinental.rounds[i];
          if (r.ties?.some(t => t.clubIds?.includes(club.id))) {
            continentalStage = stageFromReached(r.name, false);
            break;
          }
        }
      }
      if (!continentalStage && playerContinental.group?.opponents?.includes(club.id)) continentalStage = 'groups';
    }
    if (!continentalStage) {
      const takenFinal = finalistByKey.get(key);
      const semis = semiCountByKey.get(key) || 0;
      const roll = Math.random();
      if (!takenFinal && club.reputation >= 84 && leaguePos <= 4 && roll < 0.22) {
        continentalStage = 'final';
        finalistByKey.set(key, club.id);
      } else if (semis < 2 && club.reputation >= 82 && leaguePos <= 5 && roll < 0.35) {
        continentalStage = 'semi';
        semiCountByKey.set(key, semis + 1);
      } else if (club.reputation >= 80 && roll < 0.55) {
        continentalStage = 'quarter';
      } else if (club.reputation >= 76 && roll < 0.78) {
        continentalStage = 'r16';
      } else {
        continentalStage = 'groups';
      }
    }
  }
  return { leaguePos, leagueTotal, relegated, continentalStage, continentalTier: continentalTier || 'main' };
}

/** One season of every rival (stats, balanced titles, international glory & generational pyramid). */
export function advanceRivals(rivals = [], {
  difficultyAdj = 0,
  playerAge = 20,
  playerOvr = 75,
  playerClubId = null,
  playerCountry = null,
  isWorldCupYear = false,
  isContinentalYear = false,
  playerWonNationalFinal = false,
  playerWonEuroChampions = false,
  tables = null,
  competitionWorld = null,
  playerContinental = null,
  playerNationalTeam = null,
} = {}) {
  const taken = new Set(rivals.map(r => r.name));
  const seasonStats = [];
  let nemesisEvent = null;
  let joinedPlayerClub = null;
  const playerClub = playerClubId ? findClub(playerClubId) : null;

  const activeRivals = rivals.filter(r => !r.retired);
  const nationStages = buildRivalNationStages(activeRivals, {
    isWorldCupYear, isContinentalYear, playerCountry, playerNationalTeam, playerWonNationalFinal,
  });

  // Fallback European champion when caller omits full competitionWorld (e.g. unit tests)
  const euroTopClubs = [...new Set(
    activeRivals
      .map(r => ({ id: r.clubId, club: findClub(r.clubId) }))
      .filter(x => x.club && EURO_ELITE_LEAGUES.has(x.club.league) && x.club.reputation >= 84)
      .sort((a, b) => b.club.reputation - a.club.reputation)
      .map(x => x.id),
  )];
  const championsClubId = !competitionWorld && !playerWonEuroChampions && euroTopClubs.length
    ? pick(euroTopClubs.slice(0, Math.min(6, euroTopClubs.length)))
    : null;
  const finalistByKey = new Map();
  const semiCountByKey = new Map();
  const clubCampaignCache = new Map();

  const next = rivals.map(r => {
    if (r.retired) return r;
    const ovr = clamp(r.ovr + difficultyAdj, 50, 97);
    const club = findClub(r.clubId);
    const rep = club?.reputation ?? 75;

    // Competitive season variance: peak surge vs slight injury dip so the top 5 rotates organically
    const roll = Math.random();
    const matchScale = roll < 0.10 ? rnd(0.76, 0.88) : roll > 0.88 ? rnd(1.08, 1.18) : 1.0;
    const form = rnd(-3.5, 4.5);

    const { matches, goals, assists, cleanSheets } = simulateRivalSeasonNumbers({
      position: r.position, ovr, rep, matchScale, form,
    });

    let camp = r.clubId ? clubCampaignCache.get(r.clubId) : null;
    if (!camp) {
      camp = resolveClubCampaign(club, {
        tables, competitionWorld, playerClubId, playerContinental,
        fallbackChampId: championsClubId, finalistByKey, semiCountByKey,
      });
      if (r.clubId) clubCampaignCache.set(r.clubId, camp);
    }

    const cupChampId = competitionWorld?.cupChampions?.[club?.league];
    const wonCup = cupChampId ? cupChampId === r.clubId : (camp.leaguePos <= 4 && Math.random() < 0.14);
    const wonContinentalMain = camp.continentalStage === 'champion' && camp.continentalTier === 'main';
    const wonIntercontinental = Boolean(wonContinentalMain && club && getLeague(club.league).continent !== 'eu' && Math.random() < 0.35);
    const otherTitlesWeight = (wonCup ? 15 : 0) + (wonIntercontinental ? 30 : 0);

    const contWeight = camp.continentalStage === 'champion'
      ? (camp.continentalTier === 'main' ? 30 : camp.continentalTier === 'second' ? 18 : 12)
      : 0;
    const titleWeight = (camp.leaguePos === 1 && !getLeague(club?.league || '')?.secondTier ? 25 : 0) + contWeight + otherTitlesWeight;

    const ntInfo = nationStages.get(r.country);
    // Rising or fading rivals can fail to make their senior national squad in major tournaments
    const ntSelected = ntInfo ? (ovr >= 78 || (MAJOR_NATIONS_WEIGHTED.indexOf(r.country) > 7 && ovr >= 74)) : false;
    const nationalStage = ntInfo ? (ntSelected ? ntInfo.stage : 'not_selected') : null;
    const wonWorldCup = Boolean(ntInfo?.isWorldCup && nationalStage === 'champion');
    const nationalBonus = wonWorldCup ? 25 : (ntInfo?.isContinental && nationalStage === 'champion') ? 15 : (wonContinentalMain ? 6 : 0);

    seasonStats.push({
      rivalId: r.id, name: r.name, position: r.position, country: r.country,
      clubId: r.clubId, clubName: club?.name || '', leagueId: club?.league || null,
      ovr, matches, goals, assists, cleanSheets,
      titleWeight, otherTitlesWeight, nationalBonus, wonWorldCup, wonContinentalMain, wonIntercontinental,
      leaguePos: camp.leaguePos, leagueTotal: camp.leagueTotal, relegated: camp.relegated,
      continentalStage: camp.continentalStage, continentalTier: camp.continentalTier,
      nationalStage, isWorldCup: Boolean(ntInfo?.isWorldCup), isContinental: Boolean(ntInfo?.isContinental),
      nemesis: r.nemesis,
    });

    // Dynamic nemesis scaling so your career rival keeps pace if you become a generational monster
    let potential = r.potential;
    if (r.nemesis && playerOvr > potential - 1) {
      potential = clamp(Math.max(potential, playerOvr + 1), 89, 96);
    }

    // Development, career moves and retirement
    const age = r.age + 1;
    const newOvr = rivalOverall(potential, age);
    let clubId = r.clubId;
    if (Math.abs(newOvr - rep) > 6 || Math.random() < 0.15) {
      clubId = clubFor(newOvr, r.country, r.clubId, { playerClub })?.id ?? r.clubId;
    }
    const retired = age >= 36 || (age >= 33 && newOvr < 72 && Math.random() < 0.5);
    if (r.nemesis && !retired && clubId !== r.clubId) {
      const toClub = findClub(clubId);
      const isArchRival = Boolean(playerClub?.rivals?.includes(clubId));
      const sameLeague = Boolean(playerClub && toClub && toClub.league === playerClub.league && toClub.id !== playerClub.id);
      const joinedPlayerClub = Boolean(playerClub && clubId === playerClub.id);
      nemesisEvent = {
        type: joinedPlayerClub ? 'joined_player' : isArchRival ? 'rival_club' : sameLeague ? 'same_league' : 'transfer',
        nemesisName: r.name,
        fromClubId: r.clubId,
        fromClubName: club?.name || '',
        toClubId: clubId,
        toClubName: toClub?.name || '',
        isArchRival,
        sameLeague,
        joinedPlayerClub,
      };
    }
    if (!retired && clubId !== r.clubId && playerClub && clubId === playerClub.id && !r.nemesis && !joinedPlayerClub) {
      joinedPlayerClub = { name: r.name, ovr: newOvr, position: r.position, clubName: playerClub.name };
    }
    return {
      ...r, age, potential, ovr: newOvr, peakOvr: Math.max(r.peakOvr || r.ovr, newOvr), clubId, retired,
      totalMatches: (r.totalMatches || 0) + matches,
      totalGoals: r.totalGoals + goals, totalAssists: r.totalAssists + assists, totalCleanSheets: r.totalCleanSheets + cleanSheets,
      titles: r.titles + (titleWeight > 0 ? 1 : 0),
      lastSeason: { matches, goals, assists, cleanSheets, titleWeight, ovr },
    };
  });

  // Maintain balanced competition across prime (24-30) and rising stars when veterans retire
  const retiredNow = next.filter((r, i) => r.retired && !rivals[i].retired).length;
  let primeContenders = next.filter(r => !r.retired && r.age >= 24 && r.age <= 30 && r.ovr >= 86).length;
  const posPool = ['delantero', 'delantero', 'enganche', 'defensor', 'arquero'];
  for (let i = 0; i < retiredNow; i++) {
    const needPrime = primeContenders < 5;
    const spawnAge = needPrime
      ? Math.round(rnd(25, 28))
      : clamp(playerAge - Math.round(rnd(4, 10)), 17, 22);
    const spawnPotential = needPrime ? Math.round(rnd(90, 95)) : Math.round(rnd(85, 94));
    const newbie = makeRival({
      position: pick(posPool),
      age: spawnAge,
      potential: spawnPotential,
      country: pick(RIVAL_COUNTRIES),
      taken,
      playerClub,
    });
    if (newbie.age >= 24 && newbie.ovr >= 86) primeContenders += 1;
    next.push(newbie);
  }
  // Keep the save small: drop long-retired rivals that never won anything
  const trimmed = next.filter(r => !r.retired || r.ballons > 0 || r.nemesis || r.boots > 0);
  return { rivals: trimmed, seasonStats, nemesisEvent, joinedPlayerClub };
}

const TOP_FIVE_EURO_LEAGUES = new Set(['eng_premier', 'esp_laliga', 'ita_seriea', 'ger_bundesliga', 'fra_ligue1']);
const SECOND_TIER_EURO_TOP = new Set(['por_primeira', 'ned_eredivisie', 'sco_premiership', 'tur_superlig']);

export function ballonLeagueProfile(leagueId, { wonWorldCup = false, wonContinentalMain = false, wonIntercontinental = false, titleWeight = 0, nationalBonus = 0 } = {}) {
  if (!leagueId) return { mediaBonus: 0, statsMult: 1.0, historicFeat: null };
  const lg = getLeague(leagueId);
  if (lg.secondTier) return { mediaBonus: -22, statsMult: 0.55, historicFeat: null };
  if (TOP_FIVE_EURO_LEAGUES.has(leagueId)) return { mediaBonus: 14, statsMult: 1.0, historicFeat: null };
  if (SECOND_TIER_EURO_TOP.has(leagueId)) return { mediaBonus: 4, statsMult: 0.88, historicFeat: null };

  // Non-European top leagues face heavy media bias unless achieving historic global feats
  let mediaBonus = -11;
  let statsMult = 0.72;
  let historicFeat = null;

  const wcWin = wonWorldCup || nationalBonus >= 25;
  const libInter = wonIntercontinental && (wonContinentalMain || titleWeight >= 30);

  if (wcWin) {
    mediaBonus += 24;
    statsMult = 0.96;
    historicFeat = 'Mundial histórico fuera de Europa';
  }
  if (libInter) {
    mediaBonus += 25;
    statsMult = Math.max(statsMult, 0.96);
    historicFeat = historicFeat ? `${historicFeat} + Libertadores & Intercontinental` : 'Libertadores + Intercontinental';
  } else if (wonIntercontinental) {
    mediaBonus += 18;
    statsMult = Math.max(statsMult, 0.90);
    historicFeat = historicFeat || 'Campeón Intercontinental desde fuera de Europa';
  } else if (wonContinentalMain || titleWeight >= 30) {
    mediaBonus += 7;
    statsMult = Math.max(statsMult, 0.82);
  }

  return { mediaBonus, statsMult, historicFeat };
}

export function titleParticipationFactor(matches) {
  if (!Number.isFinite(matches)) return 1;
  if (matches >= 28) return 1;
  if (matches >= 18) return 0.55 + ((matches - 18) / 10) * 0.45;
  return Math.max(0.15, (matches / 18) * 0.55);
}

/** Ballon d'Or points: level + league spotlight + numbers + placement/stage results + national team + historic feats. */
function ballonScore({
  ovr, goals = 0, assists = 0, cleanSheets = 0, titleWeight = 0, otherTitlesWeight = 0, nationalBonus = 0, rep = 75,
  position, leagueId = null, leaguePos = null, leagueTotal = null, relegated = false,
  continentalStage = null, continentalTier = 'main', nationalStage = null, isWorldCup = false, isContinental = false,
  wonWorldCup = false, wonContinentalMain = false, wonIntercontinental = false, matches = null,
}) {
  const roleFactor = titleParticipationFactor(matches);
  const fullStarter = !Number.isFinite(matches) || matches >= 18;
  const effectiveWonWC = wonWorldCup || Boolean(isWorldCup && nationalStage === 'champion');
  const effectiveWonContMain = wonContinentalMain || Boolean(continentalStage === 'champion' && continentalTier === 'main');
  const effectiveNationalBonus = nationalBonus || (effectiveWonWC ? 25 : (isContinental && nationalStage === 'champion') ? 15 : 0);
  const { mediaBonus, statsMult } = ballonLeagueProfile(leagueId, {
    wonWorldCup: effectiveWonWC,
    wonContinentalMain: fullStarter && effectiveWonContMain,
    wonIntercontinental: fullStarter && wonIntercontinental,
    titleWeight: titleWeight * roleFactor,
    nationalBonus: effectiveNationalBonus,
  });
  const numbersRaw = position === 'arquero'
    ? cleanSheets * 1.36
    : position === 'defensor'
      ? cleanSheets * 1.25 + goals * 0.7 + assists * 0.35
      : position === 'enganche'
        ? assists * 0.85 + goals * 0.55
        : goals * 0.78 + assists * 0.3;

  const hasCampaign = leaguePos != null || continentalStage != null || nationalStage != null;
  const campaignPts = hasCampaign
    ? ballonCampaignBonus({
      leagueId, leaguePos, leagueTotal, relegated,
      continentalStage, continentalTier,
      nationalStage, isWorldCup, isContinental,
      otherTitlesWeight, roleFactor,
    })
    : titleWeight * 0.6 * roleFactor + effectiveNationalBonus;

  return Math.round(ovr * 1.0 + numbersRaw * statsMult + mediaBonus + campaignPts + (rep - 75) * 0.15 + rnd(-3, 3));
}

/**
 * Season awards against the rivals.
 * me: { name, position, ovr, goals, assists, cleanSheets, titleWeight, nationalBonus, rep, clubName, leagueId }
 */
export function computeAwards(me, seasonStats) {
  const meRow = { ...me, isPlayer: true, meritTag: buildBallonMeritTag(me) };
  const candidates = [
    { ...meRow, points: ballonScore(meRow) + (meRow.pressBonus || 0) },
    ...seasonStats.map(s => {
      const club = findClub(s.clubId);
      const rep = club?.reputation ?? 75;
      const leagueId = s.leagueId || club?.league || null;
      const row = {
        ...s,
        rep,
        leagueId,
        nationalBonus: s.nationalBonus ?? (s.titleWeight >= 30 ? 6 : 0),
        wonWorldCup: Boolean(s.wonWorldCup),
        wonContinentalMain: s.wonContinentalMain ?? (s.titleWeight >= 30),
        meritTag: buildBallonMeritTag(s),
      };
      return {
        ...row,
        points: ballonScore(row),
      };
    }),
  ].sort((a, b) => b.points - a.points);
  const ballon = candidates.slice(0, 10).map((c, i) => ({ pos: i + 1, ...c }));
  const ballonPos = candidates.findIndex(c => c.isPlayer) + 1;

  const ranking = (filterFn, statKey) => {
    const list = [meRow, ...seasonStats].filter(filterFn).sort((a, b) => (b[statKey] || 0) - (a[statKey] || 0));
    return { top: list.slice(0, 5).map((c, i) => ({ pos: i + 1, ...c })), playerPos: list.findIndex(c => c.isPlayer) + 1, stat: statKey };
  };
  return {
    ballon: { top: ballon, playerPos: ballonPos, winner: candidates[0] },
    boot: ranking(c => c.position !== 'arquero', 'goals'),
    assists: ranking(c => c.position === 'enganche' || c.isPlayer && me.position === 'enganche', 'assists'),
    glove: ranking(c => c.position === 'arquero', 'cleanSheets'),
  };
}

/** Adds the prizes won by rivals to their record. */
export function creditRivalAwards(rivals, awards) {
  const winner = (rank) => rank.top[0] && !rank.top[0].isPlayer ? rank.top[0].rivalId : null;
  const ballonId = winner(awards.ballon);
  const bootId = winner(awards.boot);
  return rivals.map(r => ({
    ...r,
    ballons: r.ballons + (r.id === ballonId ? 1 : 0),
    boots: r.boots + (r.id === bootId ? 1 : 0),
  }));
}

/** Stable pseudo-random number in [0, 1) from any string (same input, same output). */
export function seededRandom(key) {
  let h = 2166136261;
  const s = String(key);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

/** A stable fictional name for a country (club legends, coaches...). */
export function seededName(country, key) {
  const pool = NAMES[COUNTRY_LANG[country] || 'es'];
  const a = Math.floor(seededRandom(`${key}:first`) * pool.first.length);
  const b = Math.floor(seededRandom(`${key}:last`) * pool.last.length);
  return `${pool.first[a]} ${pool.last[b]}`;
}

/** Newspaper masthead styled after the player's league/region (Olé, Marca, L'Équipe...). */
export function pressOutletForLeague(leagueId) {
  const lg = getLeague(leagueId);
  if (leagueId === 'esp_laliga') return 'MARCA';
  if (leagueId === 'fra_ligue1') return "L'ÉQUIPE";
  if (leagueId === 'br_primera') return 'Lance!';
  if (leagueId === 'ita_seriea') return 'La Gazzetta';
  if (leagueId === 'ger_bundesliga') return 'Kicker';
  if (leagueId?.startsWith('eng_') || leagueId === 'sco_premiership') return 'FourFourTwo';
  if (lg.continent === 'sa') return 'Diario Olé';
  return 'ESPN FC';
}

export function recordPersonalPress(player, story, { id, year }) {
  const entry = {
    storyId: id, year,
    paper: pressOutletForLeague(player.currentClub?.league),
    tag: story.tag || '🏠 VIDA PERSONAL',
    headline: `${player.name || 'El futbolista'} · ${story.headline}`,
    sub: story.sub,
  };
  const prev = player.pressFeed || [];
  return {
    entry,
    pressFeed: prev.some(item => item.storyId === id && item.year === year) ? prev : [...prev, entry].slice(-9),
  };
}

/** Generate 3 newspaper headlines summarizing the player's season, nemesis rivalry, and surrounding drama. */
export function generatePressHeadlines(prev, next, seasonData, recap) {
  const paper = pressOutletForLeague(prev.currentClub?.league);
  const club = prev.currentClub?.shortName || prev.currentClub?.name || 'su club';
  const name = prev.name || 'El crack';
  const lg = getLeague(prev.currentClub?.league);
  const titles = recap.titles || [];
  const topTitle = titles[0]?.title;
  const headlines = [];

  // 1. Main sports storyline (Balón de Oro, title, promotion/relegation, or standout stats)
  if (recap.ranking?.ballon?.playerPos === 1) {
    headlines.push({
      paper,
      tag: '🌕 BALÓN DE ORO',
      headline: `EL REY DEL MUNDO: ${name} arrasó y levantó el Balón de Oro`,
      sub: `Con la camiseta de ${club} (${recap.goals}G/${recap.assists}A) se quedó con el máximo premio individual.`,
    });
  } else if (recap.relegated) {
    headlines.push({
      paper,
      tag: '⬇️ DESCENSO',
      headline: `GOLPE DURO: ${club} perdió la categoría pese al esfuerzo de ${name}`,
      sub: `El equipo bajó a segunda división y se abre un mercado caliente para el futuro del jugador.`,
    });
  } else if (recap.promotedToPrimera) {
    headlines.push({
      paper,
      tag: '🎉 ASCENSO',
      headline: `¡DE PRIMERA! ${name} devolvió a ${club} a la máxima categoría`,
      sub: `Campaña inolvidable para celebrar el ascenso con toda la hinchada.`,
    });
  } else if (topTitle) {
    headlines.push({
      paper,
      tag: '🏆 CAMPEÓN',
      headline: `¡LOCURA TOTAL! ${name} alzó ${topTitle} con ${club}`,
      sub: `${titles.length > 1 ? `Doblete dorado (${titles.length} títulos) en una temporada consagratoria.` : 'La figura fue determinante en las noches decisivas del año.'}`,
    });
  } else if ((prev.position === 'arquero' || prev.position === 'defensor') && seasonData.cleanSheets >= 16) {
    headlines.push({
      paper,
      tag: prev.position === 'defensor' ? '🧱 IMPASABLE' : '🧤 MURALLA',
      headline: `ARCO CERRADO: ${name} sumó ${seasonData.cleanSheets} vallas invictas en ${club}`,
      sub: `Uno de los ${prev.position === 'defensor' ? 'defensores' : 'arqueros'} más seguros de ${lg.short} esta temporada.`,
    });
  } else if (seasonData.goals >= 24) {
    headlines.push({
      paper,
      tag: '⚽ GOLEADOR',
      headline: `INTRATABLE: ${name} firmó ${seasonData.goals} goles y rompió redes en ${lg.short}`,
      sub: `Números de élite mundial en ${seasonData.matches} partidos jugados.`,
    });
  } else if ((seasonData.missedMatches || 0) >= 10) {
    headlines.push({
      paper,
      tag: '🚑 ENFERMERÍA',
      headline: `SUSTO Y REGRESO: ${name} se perdió ${seasonData.missedMatches} fechas por lesión`,
      sub: `La falta de continuidad frenó el ritmo de ${club} en la tabla (${seasonData.leagueStanding?.position || '—'}°).`,
    });
  } else {
    const pos = seasonData.leagueStanding?.position;
    headlines.push({
      paper,
      tag: '⚽ CAMPAÑA',
      headline: `${club} cerró ${pos ? `${pos}°` : 'la campaña'} en ${lg.short} con ${name} como estandarte`,
      sub: `${seasonData.matches} PJ · ${prev.position === 'arquero' ? `${seasonData.cleanSheets} vallas invictas` : `${seasonData.goals} goles y ${seasonData.assists} asistencias`}.`,
    });
  }

  // 2. Nemesis storyline (rival transfer bomb, direct league clash, press duel, or Ballon vote)
  const nem = recap.nemesis;
  const nemKey = (seasonData.keyMatches || []).find(k => k.nemesis);
  if (recap.nemesisEvent?.isArchRival) {
    headlines.push({
      paper,
      tag: '💣 ¡BOMBA!',
      headline: `¡BOMBA DE MERCADO! ${recap.nemesisEvent.nemesisName} fichó por ${recap.nemesisEvent.toClubName}`,
      sub: `Tu némesis cruzó la vereda directo al clásico rival de ${club}. La próxima temporada arde.`,
    });
  } else if (nemKey) {
    headlines.push({
      paper,
      tag: '😤 CARA A CARA',
      headline: `${nemKey.won ? `${name} le ganó el pulso a ${nemKey.nemesis}` : `${nemKey.nemesis} festejó frente a ${name}`} en la cancha`,
      sub: `Choque directo de alto voltaje frente a ${nemKey.opponentName}.`,
    });
  } else if (recap.pressOutcome) {
    headlines.push({
      paper,
      tag: '🎙️ CONFERENCIA',
      headline: recap.pressOutcome.headline,
      sub: recap.pressOutcome.sub,
    });
  } else if (nem) {
    headlines.push({
      paper,
      tag: '📊 RIVALIDAD',
      headline: `${nem.youAhead ? `${name} aventajó a ${nem.name}` : `${nem.name} superó a ${name}`} en la carrera del Balón de Oro`,
      sub: `${nem.name} brilló en ${nem.clubName || 'su club'} · Historial del duelo: ${nem.duel.wins}-${nem.duel.losses}.`,
    });
  } else {
    headlines.push({
      paper,
      tag: '🔥 EN LA LIGA',
      headline: `${lg.short} ya palpita el próximo mercado con varios clubes tras ${name}`,
      sub: `Su cotización sigue llamando la atención en el continente.`,
    });
  }

  // 3. Surrounding career spotlight (National team, record, drama/persona, or sponsor/market)
  if (recap.nationalTeam) {
    const nt = recap.nationalTeam;
    headlines.push({
      paper,
      tag: '🌍 SELECCIÓN',
      headline: recap.wonNationalFinal
        ? `¡ETERNOS! ${name} y ${nt.nationalTeamName} alzaron ${nt.tournament.shortName}`
        : `${nt.nationalTeamName} se despidió de ${nt.tournament.shortName}: ${nt.reached || `${nt.matches} PJ`}`,
      sub: nt.opponentName ? `Cruce ante ${nt.opponentName} · ${nt.goals} goles en el torneo.` : `${nt.matches} partidos defendiendo la camiseta nacional.`,
    });
  } else if (recap.records?.length) {
    headlines.push({
      paper,
      tag: '📜 RÉCORD',
      headline: `HISTORIA PURA: ${recap.records[0].text}`,
      sub: `${name} dejó su huella grabada para siempre con la camiseta de ${club}.`,
    });
  } else if (recap.agentDrama || recap.cardSuspension > 0 || (next.persona || 0) <= -50) {
    headlines.push({
      paper,
      tag: '🔥 POLÉMICA',
      headline: recap.agentDrama
        ? `RUIDO DE PASILLOS: El agente de ${name} agitó el mercado en ${club}`
        : `${name}, en el ojo de la tormenta por su estilo picante y sin filtro`,
      sub: recap.cardSuspension ? `Además sufrió ${recap.cardSuspension} fechas de suspensión por tarjetas.` : 'Dividió a los programas deportivos durante toda la semana.',
    });
  } else {
    const mv = recap.marketValue?.value || 0;
    const mvLabel = mv >= 1000000 ? `$${(mv / 1000000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M` : `$${Math.round(mv / 1000).toLocaleString('es-AR')} mil`;
    headlines.push({
      paper,
      tag: '📈 MERCADO',
      headline: `COTIZACIÓN EN ALZA: El pase de ${name} ya se valúa en ${mvLabel}`,
      sub: `${recap.sponsorPayout ? `Respaldo comercial de ${recap.sponsorPayout.name} (+$${recap.sponsorPayout.total.toLocaleString('es-AR')}).` : `Contrato vigente con ${recap.contractYearsLeft} ${recap.contractYearsLeft === 1 ? 'año' : 'años'} por delante.`}`,
    });
  }

  const personal = [...(prev.pressFeed || [])].reverse().find(item => item.storyId && item.year === recap.year);
  return personal ? [...headlines.slice(0, 2), personal] : headlines.slice(0, 3);
}
