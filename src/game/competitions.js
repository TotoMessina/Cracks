// Real season structure: league decided by the table, national cup (open to second divisions),
// international cups by tier (Champions / Europa / Conference, Libertadores / Sudamericana, ...)
// and qualification for next season from the final league position or winning the cup.
import { CLUBS, COUNTRIES, CONTINENTAL_COMPETITIONS, CONTINENTAL_SUPERCUP, INTERCONTINENTAL, LEAGUES, findClub, getLeague, getCountryById } from '../data/clubs';

import { clubCupWinner, playContinentalCup, playDomesticCup } from './clubCups';

const TIER_INDEX = { main: 0, second: 1, third: 2 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** How much each title is worth (glory points, idolatry, prize money). */


export const TITLE_WEIGHT = {
  continental_main: 30, continental_second: 18, continental_third: 12,
  league: 25, cup: 15, promotion: 15,
  supercup: 8, continental_supercup: 12, intercontinental: 30,
};

export function competitionName(continent, tier) {
  const list = CONTINENTAL_COMPETITIONS[continent] || [];
  return list[TIER_INDEX[tier]] || null;
}

export function domesticCupName(leagueId) {
  const league = getLeague(leagueId);
  return league.secondTier && league.promotesTo ? getLeague(league.promotesTo).cup : league.cup;
}

/** Which competition a final league position gives access to. */
export function qualificationForPosition(leagueId, position) {
  const league = getLeague(leagueId);
  if (league.secondTier) return null;
  const { main = 0, second = 0, third = 0 } = league.slots || {};
  let tier = null;
  if (position <= main) tier = 'main';
  else if (position <= main + second) tier = 'second';
  else if (position <= main + second + third) tier = 'third';
  if (!tier) return null;
  const name = competitionName(league.continent, tier);
  return name ? { tier, name } : null;
}

/** Qualification for a club we have no previous table for: estimated from its reputation rank in its league. */
export function estimatedQualification(club) {
  if (!club) return null;
  const leagueClubs = CLUBS.filter(c => c.league === club.league).sort((a, b) => b.reputation - a.reputation);
  const rank = leagueClubs.findIndex(c => c.id === club.id) + 1 || leagueClubs.length;
  return qualificationForPosition(club.league, rank);
}

/** The international competition the player's club plays this season (or null). */
export function getContinentalEntry(player) {
  const club = player?.currentClub;
  if (!club) return null;
  const q = player.qualifiedFor;
  // Qualified last season with this same club (table position or winning the cup)
  if (q && q.clubId === club.id) return q.tier ? { tier: q.tier, name: q.name } : null;
  const qualifications = player.competitionWorld?.qualifications;
  if (qualifications) {
    const entry = qualifications[club.id];
    return entry?.tier ? { tier: entry.tier, name: entry.name } : null;
  }
  // New career / old save: estimate from the club's standing in its league
  if (getLeague(club.league).secondTier) return null;
  return estimatedQualification(club);
}

/** Next season's qualification after the table and the cup. */
export function computeQualification(club, leaguePosition, wonCup) {
  const league = getLeague(club.league);
  let q = leaguePosition ? qualificationForPosition(club.league, leaguePosition) : null;
  if (wonCup) {
    // The cup belongs to the top division (Copa Argentina, FA Cup...): its rules apply even to second-division winners
    const cupLeague = league.secondTier && league.promotesTo ? getLeague(league.promotesTo) : league;
    const cupTier = cupLeague.cupTo || 'second';
    const cupQ = competitionName(cupLeague.continent, cupTier) ? { tier: cupTier, name: competitionName(cupLeague.continent, cupTier) } : null;
    if (cupQ && (!q || TIER_INDEX[cupQ.tier] < TIER_INDEX[q.tier])) q = { ...cupQ, viaCup: true };
  }
  return { clubId: club.id, tier: q?.tier || null, name: q?.name || null, viaCup: Boolean(q?.viaCup) };
}

export function continentalEntrants(continent, tier, qualifications = null) {
  if (qualifications) {
    return CLUBS.filter(c => getLeague(c.league).continent === continent && qualifications[c.id]?.tier === tier);
  }
  return LEAGUES.filter(league => league.continent === continent && !league.secondTier).flatMap(league =>
    CLUBS.filter(c => c.league === league.id).sort((a, b) => b.reputation - a.reputation)
      .filter((club, index) => qualificationForPosition(league.id, index + 1)?.tier === tier),
  );
}

export function continentalGroupMatchCount(player) {
  const entry = getContinentalEntry(player);
  if (!entry) return 0;
  const club = player.currentClub;
  const continent = getLeague(club.league).continent;
  const entrants = continentalEntrants(continent, entry.tier, player.competitionWorld?.qualifications);
  const count = 1 + entrants.filter(team => team.id !== club.id).length;
  return (Math.ceil(count / Math.ceil(count / 4)) - 1) * 2;
}

export function clubCompetitionMatches(competition, clubId) {
  const group = competition?.group?.matches?.filter(match => match.home === clubId || match.away === clubId).length || 0;
  const rounds = competition?.rounds?.filter(round => round.ties.some(tie => tie.clubIds.includes(clubId))).length || 0;
  return { group, rounds };
}

export function pickContinentalOpponent(player, entry) {
  const club = player.currentClub;
  const entrants = continentalEntrants(getLeague(club.league).continent, entry.tier, player.competitionWorld?.qualifications);
  const opponents = entrants.filter(c => c.id !== club.id);
  const foreign = opponents.filter(c => c.league !== club.league);
  return pick(foreign.length ? foreign : opponents);
}

function domesticEntrants(country) {
  return CLUBS.filter(c => getLeague(c.league).country === country);
}

export function simulateContinental(entry, club, power, adj = 0, { qualifications = null, ...options } = {}) {
  if (!entry) return null;
  const continent = getLeague(club.league).continent;
  const entrants = continentalEntrants(continent, entry.tier, qualifications).filter(c => c.id !== club.id);
  return playContinentalCup([club, ...entrants], entry, { club, power, adj, ...options });
}

export function simulateDomesticCup(club, power, adj = 0, options = {}) {
  const entrants = domesticEntrants(getLeague(club.league).country).filter(c => c.id !== club.id);
  return playDomesticCup([club, ...entrants], domesticCupName(club.league), { club, power, adj, ...options });
}

export function completeCupFinal(competition, club, won, { domestic = false } = {}) {
  if (!competition?.final?.opponentClubId) return competition;
  const opponentId = competition.final.opponentClubId;
  const championId = won === undefined
    ? clubCupWinner(club, findClub(opponentId), { domestic })
    : won ? club.id : opponentId;
  const rounds = competition.rounds?.map(round => ({
    ...round,
    ties: round.ties.map(tie => round.name === 'Final' && tie.clubIds.includes(club.id) ? { ...tie, winnerId: championId } : tie),
  }));
  return { ...competition, championId, rounds };
}

export function recordSeasonCompetitions(player, tables, competitions, titles) {
  const club = player.currentClub;
  const home = getLeague(club.league);
  const leagueChampions = {};
  const cupChampions = {};
  const continentalChampions = {};
  const qualifications = {};
  for (const league of LEAGUES.filter(item => !item.secondTier)) {
    const table = tables[league.id] || [];
    if (table.length) leagueChampions[league.id] = table[0].clubId;
    cupChampions[league.country] = home.country === league.country
      ? (titles.some(t => t.kind === 'cup') ? club.id : competitions?.cup?.championId)
      : null;
    if (!cupChampions[league.country]) {
      cupChampions[league.country] = playDomesticCup(domesticEntrants(league.country), league.cup)?.championId;
    }
  }
  for (const league of LEAGUES) {
    (tables[league.id] || []).forEach((row, index) => {
      const team = findClub(row.clubId);
      if (team) qualifications[team.id] = computeQualification(team, index + 1, cupChampions[league.country] === team.id);
    });
  }
  for (const [continent, names] of Object.entries(CONTINENTAL_COMPETITIONS)) {
    for (const [tier, index] of Object.entries(TIER_INDEX)) {
      if (!names[index]) continue;
      const key = `${continent}:${tier}`;
      if (home.continent === continent && titles.some(t => t.kind === 'continental' && (t.tier || 'main') === tier)) {
        continentalChampions[key] = club.id;
      } else if (home.continent === continent && competitions?.continental?.tier === tier && competitions.continental.championId) {
        continentalChampions[key] = competitions.continental.championId;
      } else {
        const entrants = continentalEntrants(continent, tier, player.competitionWorld?.qualifications);
        continentalChampions[key] = playContinentalCup(entrants, { name: names[index], tier })?.championId;
      }
    }
  }
  return { qualifications, leagueChampions, cupChampions, continentalChampions };
}

/** Apply the outcome of an interactive cup/continental semifinal to a seasonResult. */
export function resolveSemifinalOutcome(club, seasonResult, semi, won) {
  const comps = { ...(seasonResult?.competitions || {}) };
  const targetKey = semi.kind === 'continental' ? 'continental' : 'cup';
  const prevComp = comps[targetKey];
  if (prevComp) {
    const updated = { ...prevComp };
    delete updated.pendingSemifinal;
    const opponentId = semi.opponentClubId;
    if (updated.rounds) {
      updated.rounds = updated.rounds.map(round => ({
        ...round,
        ties: round.ties.map(tie => round.name === 'Semifinal' && tie.clubIds.includes(club.id)
          ? { ...tie, winnerId: won ? club.id : opponentId } : tie),
      }));
      const promptFinal = { name: 'Final', ties: [{ clubIds: [won ? club.id : opponentId, semi.finalOpp.opponentClubId] }] };
      if (!won) {
        updated.championId = clubCupWinner(findClub(opponentId), findClub(semi.finalOpp.opponentClubId), { domestic: semi.kind === 'cup' });
        promptFinal.ties[0].winnerId = updated.championId;
      }
      updated.rounds.push(promptFinal);
    }
    if (won) {
      updated.reached = 'Final';
      updated.final = semi.finalOpp;
      updated.eliminatedBy = null;
    } else {
      updated.reached = 'Semifinal';
      updated.eliminatedBy = semi.opponent;
      updated.final = null;
    }
    comps[targetKey] = updated;
  }
  const finals = buildFinals(club, comps);
  return {
    ...seasonResult,
    competitions: comps,
    finals,
    reachedFinal: finals.length > 0,
    finalTournament: finals[0]?.tournament || null,
  };
}

/**
 * League outcome from the final table.
 * - Top division: 1st = champion; if the gap with 2nd is ≤ 4 points (or you are 2nd at ≤ 3) the title is decided on the last match day.
 * - Second division: 1st = direct promotion; 2nd–5th play the promotion final.
 */
export function leagueOutcome(club, table, position, { played = false, decider = null } = {}) {
  const league = getLeague(club.league);
  const me = table[position - 1];
  const out = { name: league.short, position, total: table.length, points: me?.points ?? 0, champion: false, decider: null, directPromotion: false, playoff: false, relegated: false };
  if (league.secondTier) {
    const direct = league.directUp || 1;
    if (position <= direct) out.directPromotion = true;
    else if (position <= direct + 4) {
      out.playoff = true;
      const opp = table.slice(direct, direct + 4).find(r => r.clubId !== club.id);
      if (opp) out.playoffOpponent = opp.name;
    }
    return out;
  }
  if (league.relegations && position > table.length - league.relegations) out.relegated = true;
  if (played) return { ...out, decider, champion: !decider && position === 1 };
  if (position === 1) {
    const second = table[1];
    if (second && me.points - second.points <= 4) out.decider = { opponent: second.name, leading: true };
    else out.champion = true;
  } else if (position === 2 && table[0].points - me.points <= 3) {
    out.decider = { opponent: table[0].name, leading: false };
  }
  return out;
}

/** Finals to play this season, in calendar order. */
export function buildFinals(club, competitions) {
  const league = getLeague(club.league);
  const finals = [];
  const { cup, continental, league: lg } = competitions;
  if (cup?.final) {
    finals.push({
      kind: 'cup', tournament: cup.name, opponent: cup.final.opponent, weight: TITLE_WEIGHT.cup,
      difficulty: cup.final.opponentRep >= 85 ? 'medium' : 'normal', title: `Final de ${cup.name} vs ${cup.final.opponent}`,
    });
  }
  if (continental?.final) {
    finals.push({
      kind: 'continental', tier: continental.tier, tournament: continental.name, opponent: continental.final.opponent,
      weight: TITLE_WEIGHT[`continental_${continental.tier}`],
      difficulty: continental.tier === 'main' ? 'hard' : continental.tier === 'second' ? 'medium' : 'normal',
      title: `Final de ${continental.name} vs ${continental.final.opponent}`,
    });
  }
  if (lg?.decider) {
    finals.push({
      kind: 'league', tournament: league.short, opponent: lg.decider.opponent, weight: TITLE_WEIGHT.league, difficulty: 'medium',
      title: `Última fecha: ${league.short} en juego vs ${lg.decider.opponent}`,
    });
  }
  if (lg?.playoff && league.promotionFinal) {
    finals.push({
      kind: 'promotion', tournament: league.promotionFinal, opponent: lg.playoffOpponent || null, weight: TITLE_WEIGHT.promotion, difficulty: 'normal',
      title: lg.playoffOpponent ? `${league.promotionFinal} vs ${lg.playoffOpponent}` : league.promotionFinal,
    });
  }
  return finals;
}

// ---------------------------------------------------------------------------
// Phase 2: one-off title matches at the start of next season
// ---------------------------------------------------------------------------
const clubByName = (name) => CLUBS.find(c => c.shortName === name || c.name === name) || null;
const asOpponent = (c) => (c ? { id: c.id, name: c.name, rep: c.reputation } : null);

/**
 * Which title matches your club earned for next season.
 * titles: [{ kind: 'league'|'cup'|'continental'|..., tier }] won this season.
 * table: final league table (to find the league runner-up / champion).
 */
export function buildSupercups(club, titles, table = [], record = null) {
  const league = getLeague(club.league);
  const topLeague = league.secondTier && league.promotesTo ? getLeague(league.promotesTo) : league;
  const out = [];
  const wonLeague = titles.some(t => t.kind === 'league');
  const wonCup = titles.some(t => t.kind === 'cup');

  // National supercup: league champion vs cup champion
  if (topLeague.supercup && (wonLeague || wonCup)) {
    let opp = null;
    if (wonLeague && wonCup) opp = findClub(table[1]?.clubId) || clubByName(table[1]?.name);
    else if (record) opp = findClub(wonLeague ? record.cupChampions[topLeague.country] : record.leagueChampions[topLeague.id]);
    else if (wonLeague) {
      const contenders = CLUBS.filter(c => getLeague(c.league).country === topLeague.country && c.id !== club.id)
        .sort((a, b) => b.reputation - a.reputation).slice(0, 12);
      opp = pick(contenders); // whoever won the cup
    } else if (!league.secondTier && table[0] && clubByName(table[0].name)?.id !== club.id) {
      opp = clubByName(table[0].name); // the league champion
    } else {
      opp = pick(CLUBS.filter(c => c.league === topLeague.id && c.id !== club.id).sort((a, b) => b.reputation - a.reputation).slice(0, 5));
    }
    if (opp && opp.id !== club.id) {
      out.push({
        kind: 'supercup', tournament: topLeague.supercup, opponent: asOpponent(opp), weight: TITLE_WEIGHT.supercup,
        difficulty: opp.reputation >= 85 ? 'medium' : 'normal', label: 'Supercopa',
      });
    }
  }

  const continent = topLeague.continent;
  const wonMain = titles.some(t => t.kind === 'continental' && t.tier === 'main');
  const wonSecond = titles.some(t => t.kind === 'continental' && t.tier === 'second');
  // Recopa / UEFA Super Cup: main cup winner vs second cup winner
  if (CONTINENTAL_SUPERCUP[continent] && (wonMain || wonSecond)) {
    const tier = wonMain ? 'second' : 'main';
    const opp = record
      ? findClub(record.continentalChampions[`${continent}:${tier}`])
      : pick(continentalEntrants(continent, tier).filter(c => c.id !== club.id));
    if (opp && opp.id !== club.id) out.push({
      kind: 'continental_supercup', tournament: CONTINENTAL_SUPERCUP[continent], opponent: asOpponent(opp),
      weight: TITLE_WEIGHT.continental_supercup, difficulty: 'medium', label: 'Recopa',
    });
  }
  // Intercontinental: champion of South America vs champion of Europe (and the rest vs Europe)
  if (wonMain) {
    const rivalContinent = INTERCONTINENTAL.rival[continent] || 'eu';
    const opp = record
      ? findClub(record.continentalChampions[`${rivalContinent}:main`])
      : pick(continentalEntrants(rivalContinent, 'main'));
    if (opp) out.push({
      kind: 'intercontinental', tournament: INTERCONTINENTAL.name, opponent: asOpponent(opp),
      weight: TITLE_WEIGHT.intercontinental, difficulty: 'hard', label: 'Intercontinental',
    });
  }
  return out.filter(sc => sc.opponent).map(sc => ({ ...sc, clubId: club.id }));
}

// ---------------------------------------------------------------------------
// National team major tournament: real 4-team group + knockout bracket
// ---------------------------------------------------------------------------
export const NATIONAL_TEAM_OVR = {
  ar: 84, fr: 84, br: 84, es: 83, en: 83, de: 82, pt: 82, it: 81, nl: 81,
  uy: 78, co: 77, mx: 75, us: 74, cl: 73, py: 72, pe: 71,
};

export function getNationalTeamOvr(countryId) {
  return NATIONAL_TEAM_OVR[countryId] ?? 75;
}

function nationPower(countryId) {
  return getNationalTeamOvr(countryId);
}

function qualifyingPoolFor(continent) {
  const same = COUNTRIES.filter(c => c.continent === continent);
  if (same.length >= 6) return same;
  const extras = COUNTRIES.filter(c => c.continent !== continent && ['na', 'other'].includes(c.continent));
  const padded = [...same, ...extras];
  return padded.length >= 4 ? padded : [...same, ...COUNTRIES.filter(c => !same.includes(c)).slice(0, 6 - same.length)];
}

/**
 * Simulates one odd-year World Cup Qualifying window (4 matches) against real confederation rivals
 * and accumulates points toward the next World Cup cycle (`seasonsPlayed % 4 === 1` -> `3` -> `4`).
 */
export function simulateQualifyingWindow({
  countryId,
  overall = 75,
  isCaptain = false,
  seasonsPlayed = 1,
  prevCampaign = null,
  adj = 0,
  rng = Math.random,
}) {
  const me = getCountryById(countryId);
  const continent = me.continent || 'sa';
  const cycleWorldCupSeason = Math.ceil((seasonsPlayed + 0.1) / 4) * 4;
  const isClosingWindow = seasonsPlayed % 4 === 3;
  const myPower = clamp(nationPower(me.id) * 0.68 + overall * 0.32 + (isCaptain ? 2 : 0), 62, 95);

  const pool = qualifyingPoolFor(continent);
  const directSlots = continent === 'eu' ? Math.min(5, Math.max(2, pool.length - 3)) : Math.min(4, Math.max(2, Math.floor(pool.length * 0.55)));
  const playoffSlot = directSlots + 1;

  const baseTable = prevCampaign?.cycleWorldCupSeason === cycleWorldCupSeason && prevCampaign.table?.length
    ? prevCampaign.table.map(r => ({ ...r }))
    : pool.map(c => ({
      id: c.id,
      name: c.name,
      flag: c.flag,
      power: c.id === me.id ? myPower : nationPower(c.id),
      pj: 0, g: 0, e: 0, p: 0, gf: 0, ga: 0, pts: 0,
      isPlayer: c.id === me.id,
    }));

  // Ensure player's updated OVR power applies in this window
  const meRow = baseTable.find(r => r.id === me.id);
  if (meRow) meRow.power = myPower;

  // Simulate 4 qualifying matchdays: ensure the player's nation always plays all 4 dates even with odd confederation sizes
  const seasonMatches = 4;
  const awardWin = (win, lose) => {
    const gf = 1 + Math.floor(rng() * 2);
    const ga = Math.floor(rng() * gf);
    win.g += 1; lose.p += 1; win.pts += 3;
    win.gf += gf; win.ga += ga; lose.gf += ga; lose.ga += gf;
  };
  const playQualFixture = (a, b) => {
    const extra = a.isPlayer ? adj : b.isPlayer ? -adj : 0;
    const pWin = clamp(0.37 + (a.power - b.power) / 38 + extra, 0.10, 0.82);
    const roll = rng();
    a.pj += 1;
    b.pj += 1;
    if (roll < pWin) {
      awardWin(a, b);
    } else if (roll < pWin + 0.25) {
      const g = Math.floor(rng() * 2);
      a.e += 1; b.e += 1; a.pts += 1; b.pts += 1;
      a.gf += g; a.ga += g; b.gf += g; b.ga += g;
    } else {
      awardWin(b, a);
    }
  };

  const rivalsOnly = baseTable.filter(r => r.id !== me.id);
  for (let round = 0; round < seasonMatches; round += 1) {
    const shift = Math.floor(rng() * rivalsOnly.length);
    const rotated = [...rivalsOnly.slice(shift), ...rivalsOnly.slice(0, shift)];
    const opp = rotated[(round + 1) % rotated.length];
    if (meRow && opp) playQualFixture(meRow, opp);
    const rest = rotated.filter(r => r.id !== opp?.id);
    for (let i = 0; i + 1 < rest.length; i += 2) {
      playQualFixture(rest[i], rest[i + 1]);
    }
  }

  const sorted = [...baseTable].sort((a, b) => (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf) || (b.power - a.power));
  const position = Math.max(1, sorted.findIndex(r => r.id === me.id) + 1);
  const myRowSorted = sorted[position - 1];

  let status = position <= directSlots ? 'in_zone' : position === playoffSlot ? 'playoff_zone' : 'behind';
  let qualified = null;
  let playoffResult = null;

  if (isClosingWindow) {
    if (position <= directSlots) {
      status = 'qualified';
      qualified = true;
    } else if (position === playoffSlot) {
      const playoffOpp = COUNTRIES.find(c => c.continent !== continent && c.id !== me.id) || sorted[Math.min(sorted.length - 1, position)];
      const oppPower = nationPower(playoffOpp.id);
      const wonPlayoff = rng() < clamp(0.54 + (myPower - oppPower) / 42 + adj, 0.22, 0.84);
      const winGoals = 1 + Math.floor(rng() * 2);
      const loseGoals = Math.floor(rng() * winGoals);
      playoffResult = {
        opponentId: playoffOpp.id,
        opponentName: playoffOpp.name,
        opponentFlag: playoffOpp.flag,
        won: wonPlayoff,
        score: wonPlayoff ? `${winGoals}-${loseGoals}` : `${loseGoals}-${winGoals}`,
      };
      status = wonPlayoff ? 'qualified' : 'eliminated';
      qualified = wonPlayoff;
    } else {
      status = 'eliminated';
      qualified = false;
    }
  }

  const statusLabel = status === 'qualified'
    ? (playoffResult ? `Repechaje ganado ante ${playoffResult.opponentName} · Clasificados (${position}°)` : `Clasificados al Mundial (${position}° con ${myRowSorted?.pts ?? 0} pts)`)
    : status === 'eliminated'
      ? (playoffResult ? `Afuera en repechaje ante ${playoffResult.opponentName}` : `Eliminados (${position}° con ${myRowSorted?.pts ?? 0} pts)`)
      : `${position}° con ${myRowSorted?.pts ?? 0} pts (${status === 'in_zone' ? 'en clasificación' : status === 'playoff_zone' ? 'en repechaje' : 'afuera parcial'})`;

  return {
    cycleWorldCupSeason,
    continent,
    seasonMatches,
    points: myRowSorted?.pts ?? 0,
    position,
    totalTeams: sorted.length,
    directSlots,
    playoffSlot,
    status,
    qualified,
    playoffResult,
    statusLabel,
    table: sorted.map((r, idx) => ({
      pos: idx + 1,
      id: r.id,
      name: r.name,
      flag: r.flag,
      pj: r.pj,
      pts: r.pts,
      gd: r.gf - r.ga,
      isPlayer: Boolean(r.isPlayer),
      zone: idx + 1 <= directSlots ? 'direct' : idx + 1 === playoffSlot ? 'playoff' : 'out',
    })),
  };
}

/**
 * Simulate World Cup qualifiers for a country. Uses accumulated qualifying campaign
 * when available; otherwise uses team OVR vs player OVR probability.
 */
export function simulateWorldCupQualifiers({ countryId, overall = 75, adj = 0, prevCampaign = null, seasonsPlayed = 0, rng = Math.random }) {
  if (prevCampaign && prevCampaign.cycleWorldCupSeason === seasonsPlayed && typeof prevCampaign.qualified === 'boolean') {
    return {
      qualified: prevCampaign.qualified,
      chance: prevCampaign.qualified ? 1 : 0,
      teamOvr: getNationalTeamOvr(countryId),
      fromCampaign: true,
      campaign: prevCampaign,
    };
  }
  const teamOvr = getNationalTeamOvr(countryId);
  const base = teamOvr >= 82
    ? 0.90 + (teamOvr - 82) * 0.02
    : teamOvr >= 77
      ? 0.68 + (teamOvr - 77) * 0.04
      : 0.36 + Math.max(0, teamOvr - 71) * 0.04;
  const starAdj = clamp((overall - teamOvr) * 0.025, -0.08, 0.45);
  const chance = clamp(base + starAdj + adj, 0.20, 0.97);
  return { qualified: rng() < chance, chance, teamOvr };
}

/**
 * Simulate a major national team tournament (World Cup or Continental Cup):
 * - Optional World Cup qualifier gate (`checkQualifiers`)
 * - 4-country single-round-robin group stage (top 2 advance)
 * - Knockout rounds (Octavos/Cuartos/Semifinal) against real countries
 * - Returns { qualified, matches, groupTable, groupPosition, groupPoints, advanced, knockoutLog, reached, eliminatedBy, reachedFinal, finalOpponent }
 */
export function simulateNationalTournament({
  countryId,
  overall = 75,
  isCaptain = false,
  isWorldCup = true,
  adj = 0,
  knockoutBoost = 0,
  featuredMatch = null,
  checkQualifiers = false,
  prevCampaign = null,
  seasonsPlayed = 0,
  rng = Math.random,
}) {
  if (isWorldCup && checkQualifiers) {
    const qual = simulateWorldCupQualifiers({ countryId, overall, adj, prevCampaign, seasonsPlayed, rng });
    if (!qual.qualified) {
      return {
        qualified: false,
        qualifierChance: qual.chance,
        qualifiersCampaign: qual.campaign || null,
        matches: 4,
        groupTable: null,
        groupPosition: null,
        groupPoints: null,
        advanced: false,
        knockoutLog: [],
        reached: 'Eliminatorias (no clasificó)',
        eliminatedBy: null,
        reachedFinal: false,
        finalOpponent: null,
      };
    }
  }
  const me = getCountryById(countryId);
  const myPower = clamp(nationPower(me.id) * 0.68 + overall * 0.32 + (isCaptain ? 2 : 0), 62, 95);

  const others = COUNTRIES.filter(c => c.id !== me.id);
  const sameContinent = others.filter(c => c.continent === me.continent);
  const pool = isWorldCup
    ? [...others].sort(() => Math.random() - 0.5)
    : [...sameContinent, ...others.filter(c => c.continent !== me.continent)].sort((a, b) => {
      const aSame = a.continent === me.continent ? 0 : 1;
      const bSame = b.continent === me.continent ? 0 : 1;
      return aSame - bSame || (Math.random() - 0.5);
    });

  const featured = featuredMatch && COUNTRIES.find(country => country.id === featuredMatch.opponentCountry && country.id !== countryId);
  const groupRivals = featured ? [featured, ...pool.filter(c => c.id !== featured.id).slice(0, 2)] : pool.slice(0, 3);
  const groupTeams = [
    { id: me.id, name: me.name, flag: me.flag, power: myPower, pts: 0, gf: 0, gc: 0, isPlayer: true },
    ...groupRivals.map(c => ({ id: c.id, name: c.name, flag: c.flag, power: nationPower(c.id), pts: 0, gf: 0, gc: 0, isPlayer: false })),
  ];

  for (let i = 0; i < groupTeams.length; i++) {
    for (let j = i + 1; j < groupTeams.length; j++) {
      const a = groupTeams[i];
      const b = groupTeams[j];
      if (a.isPlayer && b.id === featured?.id && featuredMatch.score) {
        const { gf, ga } = featuredMatch.score;
        a.gf += gf; a.gc += ga; b.gf += ga; b.gc += gf;
        a.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
        b.pts += ga > gf ? 3 : gf === ga ? 1 : 0;
        continue;
      }
      const extra = a.isPlayer ? adj : b.isPlayer ? -adj : 0;
      const pWin = clamp(0.36 + (a.power - b.power) / 38 + extra, 0.08, 0.82);
      const r = Math.random();
      if (r < pWin) {
        const gA = 1 + Math.floor(Math.random() * 2);
        const gB = Math.floor(Math.random() * gA);
        a.pts += 3; a.gf += gA; a.gc += gB; b.gf += gB; b.gc += gA;
      } else if (r < pWin + 0.24) {
        const g = Math.floor(Math.random() * 2);
        a.pts += 1; b.pts += 1; a.gf += g; a.gc += g; b.gf += g; b.gc += g;
      } else {
        const gB = 1 + Math.floor(Math.random() * 2);
        const gA = Math.floor(Math.random() * gB);
        b.pts += 3; b.gf += gB; b.gc += gA; a.gf += gA; a.gc += gB;
      }
    }
  }

  const sortedGroup = [...groupTeams].sort((x, y) => y.pts - x.pts || (y.gf - y.gc) - (x.gf - x.gc) || (x.isPlayer ? -1 : 1));
  const groupPosition = sortedGroup.findIndex(t => t.isPlayer) + 1;
  const meRow = sortedGroup[groupPosition - 1];
  const advanced = groupPosition <= 2;

  const groupTable = sortedGroup.map((t, idx) => ({
    pos: idx + 1,
    id: t.id,
    name: t.name,
    flag: t.flag,
    pts: t.pts,
    gd: t.gf - t.gc,
    isPlayer: t.isPlayer,
  }));

  if (!advanced) {
    return {
      qualified: true,
      matches: 3,
      groupTable,
      groupPosition,
      groupPoints: meRow.pts,
      advanced: false,
      knockoutLog: [],
      reached: 'Fase de grupos',
      eliminatedBy: null,
      reachedFinal: false,
      finalOpponent: null,
    };
  }

  const knockoutPool = isWorldCup
    ? [...others].sort((a, b) => nationPower(b.id) - nationPower(a.id))
    : [...(sameContinent.length >= 4 ? sameContinent : others)].sort((a, b) => nationPower(b.id) - nationPower(a.id));

  const rounds = isWorldCup ? ['Octavos de final', 'Cuartos de final', 'Semifinal'] : ['Cuartos de final', 'Semifinal'];
  const usedIds = new Set(groupRivals.map(r => r.id));
  const knockoutLog = [];
  let reached = rounds[0];
  let eliminatedBy = null;

  for (let i = 0; i < rounds.length; i++) {
    const round = rounds[i];
    reached = round;
    const bandLimit = Math.max(4, Math.round(knockoutPool.length * (1 - i * 0.28)));
    const candidates = knockoutPool.slice(0, bandLimit).filter(c => !usedIds.has(c.id));
    const opp = pick(candidates.length ? candidates : knockoutPool);
    usedIds.add(opp.id);

    const tieProb = clamp(0.5 + (myPower - nationPower(opp.id)) / 48 + adj + knockoutBoost, 0.18, 0.85);
    const won = Math.random() < tieProb;
    const winGoals = 1 + Math.floor(Math.random() * 2);
    const loseGoals = Math.floor(Math.random() * winGoals);
    const score = won ? `${winGoals}-${loseGoals}` : `${loseGoals}-${winGoals}`;
    knockoutLog.push({
      round,
      opponentId: opp.id,
      opponentName: opp.name,
      opponentFlag: opp.flag,
      score,
      won,
    });
    if (!won) {
      eliminatedBy = opp.name;
      return {
        qualified: true,
        matches: 3 + knockoutLog.length,
        groupTable,
        groupPosition,
        groupPoints: meRow.pts,
        advanced: true,
        knockoutLog,
        reached,
        eliminatedBy,
        reachedFinal: false,
        finalOpponent: null,
      };
    }
  }

  const topFinalists = knockoutPool.slice(0, 6).filter(c => !usedIds.has(c.id));
  const finalOpponent = pick(topFinalists.length ? topFinalists : knockoutPool);
  return {
    qualified: true,
    matches: 3 + knockoutLog.length + 1,
    groupTable,
    groupPosition,
    groupPoints: meRow.pts,
    advanced: true,
    knockoutLog,
    reached: 'Final',
    eliminatedBy: null,
    reachedFinal: true,
    finalOpponent,
  };
}
