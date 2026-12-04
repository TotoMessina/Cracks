import { CLUBS, COUNTRIES, getCountryById, getLeague } from '../data/clubs';
import {
  continentalEntrants,
  getContinentalEntry,
  getNationalTeamOvr,
  simulateWorldCupQualifiers,
} from './competitions';
import {
  getDifficulty,
  getInternationalTournamentInfo,
  getNationalCareer,
  getPlayerOverall,
} from './career';
import { shuffle } from './tournamentGames';

export const ROUND_LABELS = {
  group: 'Fase de grupos',
  waiting_half2: 'Clasificado a llaves (2ª rueda)',
  r32: 'Dieciseisavos de final',
  r16: 'Octavos de final',
  quarter: 'Cuartos de final',
  semi: 'Semifinal',
  final_ready: 'Final',
  eliminated: 'Eliminado',
  eliminated_qualifiers: 'Eliminatorias (no clasificó)',
};

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function sortGroup(teams) {
  return [...teams].sort(
    (a, b) =>
      (b.pts - a.pts)
      || ((b.gf - b.ga) - (a.gf - a.ga))
      || (b.gf - a.gf)
      || ((a.isUser ? -1 : 0) - (b.isUser ? -1 : 0))
      || (b.rep - a.rep),
  );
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

function simSingleMatch(repA, repB, rng = Math.random, edgeA = 0) {
  const diff = (repA - repB) * 0.04 + edgeA;
  const gA = clamp(Math.round(1.2 + diff + (rng() * 2.2 - 0.9)), 0, 5);
  const gB = clamp(Math.round(1.1 - diff * 0.6 + (rng() * 2.1 - 0.9)), 0, 5);
  return [gA, gB];
}

function pickBracketOpponents(rounds, pool, rng = Math.random) {
  const ordered = [...pool].sort((a, b) => b.rep - a.rep);
  const out = {};
  const used = new Set();

  rounds.forEach((round, idx) => {
    const progress = (idx + 1) / (rounds.length + 1);
    const bandSize = Math.max(3, Math.round(ordered.length * (1 - progress * 0.45)));
    const candidates = ordered.slice(0, bandSize).filter(t => !used.has(String(t.id)));
    const fallback = ordered.filter(t => !used.has(String(t.id)));
    const poolPick = candidates.length ? candidates : fallback.length ? fallback : ordered;
    const chosen = poolPick[Math.floor(rng() * poolPick.length)];
    if (chosen) {
      used.add(String(chosen.id));
      out[round] = chosen;
    }
  });

  const topFinal = ordered.slice(0, Math.min(6, ordered.length)).filter(t => !used.has(String(t.id)));
  const fallbackFinal = ordered.filter(t => !used.has(String(t.id)));
  const finalPool = topFinal.length ? topFinal : fallbackFinal.length ? fallbackFinal : ordered;
  if (finalPool.length) {
    out.final = finalPool[Math.floor(rng() * finalPool.length)];
  }
  return out;
}

function toClubTeam(c, isUser = false, overrideRep = null) {
  return {
    id: String(c.id),
    clubId: c.id,
    name: c.name,
    shortName: c.shortName || c.name,
    rep: overrideRep ?? c.reputation,
    country: getLeague(c.league).country,
    club: c,
    isUser,
    pj: 0, g: 0, e: 0, p: 0, gf: 0, ga: 0, pts: 0,
  };
}

function buildEuropeanLeaguePool(club, entry, qualifications, userTeam, rng) {
  const baseEntrants = continentalEntrants('eu', entry.tier, qualifications).filter(c => c.id !== club.id);
  const pickedIds = new Set([club.id, ...baseEntrants.map(c => c.id)]);

  // Top up to 35 other top-division European clubs (36 total including userTeam)
  const euTop = CLUBS
    .filter(c => !pickedIds.has(c.id) && getLeague(c.league).continent === 'eu' && !getLeague(c.league).secondTier)
    .sort((a, b) => (entry.tier === 'third' ? a.reputation - b.reputation : b.reputation - a.reputation));

  const needed = Math.max(0, 35 - baseEntrants.length);
  const fillers = entry.tier === 'second'
    ? euTop.slice(12, 12 + needed)
    : euTop.slice(0, needed);

  const othersRaw = [...baseEntrants, ...fillers].slice(0, 35);
  const others = shuffle(othersRaw, rng).map(c => toClubTeam(c));
  return [userTeam, ...others];
}

function buildSwissSchedule(userId, allTeams, rng = Math.random) {
  const others = [...allTeams.filter(t => String(t.id) !== String(userId))].sort((a, b) => b.rep - a.rep);
  const potSize = Math.max(1, Math.ceil(others.length / 4));
  const picks = [];
  for (let p = 0; p < 4; p += 1) {
    const pot = shuffle(others.slice(p * potSize, (p + 1) * potSize), rng);
    picks.push(...pot.slice(0, 2));
  }
  // Ensure 8 opponents if pool was slightly small
  const used = new Set(picks.map(t => String(t.id)));
  const rem = shuffle(others.filter(t => !used.has(String(t.id))), rng);
  while (picks.length < Math.min(8, others.length) && rem.length) {
    picks.push(rem.shift());
  }
  return shuffle(picks, rng).map((opp, idx) => ({ opponent: opp, isHome: idx % 2 === 0 }));
}

function buildDoubleGroupSchedule(opponents) {
  const firstLeg = opponents.map((opp, idx) => ({ opponent: opp, isHome: idx % 2 === 0 }));
  const secondLeg = opponents.map((opp, idx) => ({ opponent: opp, isHome: idx % 2 !== 0 }));
  return [...firstLeg, ...secondLeg];
}

/** Build interactive Continental Cup state: EU 36-club 8-match Swiss League or SA/etc. 4-club 6-match H/A groups. */
export function createCareerContinentalTournament(player, rng = Math.random) {
  const entry = getContinentalEntry(player);
  const club = player?.currentClub;
  if (!entry || !club) return null;

  const continent = getLeague(club.league).continent;
  const overall = getPlayerOverall(player);
  const teamPower = clamp(Math.round(club.reputation * 0.72 + overall * 0.28), 60, 96);
  const userTeam = toClubTeam(club, true, teamPower);
  const icon = entry.tier === 'main' ? (continent === 'eu' ? '⭐' : '🏆') : '🏅';

  if (continent === 'eu') {
    const groupTeams = buildEuropeanLeaguePool(club, entry, player.competitionWorld?.qualifications, userTeam, rng);
    if (groupTeams.length < 8) return null;
    const groupSchedule = buildSwissSchedule(userTeam.id, groupTeams, rng);
    const knockoutRounds = ['r16', 'quarter', 'semi'];
    const others = groupTeams.filter(t => !t.isUser);
    const knockoutOpponents = pickBracketOpponents(knockoutRounds, others, rng);

    return {
      id: `cont_${club.id}_${player.seasonsPlayed || 0}`,
      kind: 'continental',
      format: 'swiss_36',
      tier: entry.tier,
      tournamentName: entry.name,
      icon,
      isNational: false,
      isWorldCup: false,
      qualified: true,
      clubId: club.id,
      userTeam,
      difficulty: entry.tier === 'main' ? 'hard' : entry.tier === 'second' ? 'medium' : 'normal',
      stage: 'group',
      matchday: 0,
      groupTeams,
      groupOpponents: groupSchedule.map(s => s.opponent),
      groupSchedule,
      groupMatches: [],
      knockoutRounds,
      knockoutOpponents,
      knockoutLog: [],
      playoffAdvantage: null,
      qualZone: null,
      currentOpponent: groupSchedule[0]?.opponent || null,
      currentIsHome: groupSchedule[0]?.isHome ?? true,
      groupPosition: null,
      groupPoints: 0,
      matchesPlayed: 0,
      reached: 'Fase de liga',
      eliminatedBy: null,
      final: null,
      lastMatchLog: null,
      log: [],
      statsDelta: { goals: 0, assists: 0, cleanSheets: 0 },
    };
  }

  // South America & other continents: 4 teams per group, double round-robin (home + away = 6 matches)
  const allEntrants = continentalEntrants(continent, entry.tier, player.competitionWorld?.qualifications);
  const othersRaw = allEntrants.filter(c => c.id !== club.id);
  if (othersRaw.length === 0) return null;

  const shuffledOthers = shuffle(othersRaw, rng).map(c => toClubTeam(c));
  const groupOpponents = shuffledOthers.slice(0, Math.min(3, shuffledOthers.length));
  const groupTeams = [userTeam, ...groupOpponents];
  const groupSchedule = buildDoubleGroupSchedule(groupOpponents);

  const totalGroups = Math.max(2, Math.ceil((1 + shuffledOthers.length) / 4));
  const advancingTotal = totalGroups * 2;
  const knockoutRounds = advancingTotal >= 16
    ? ['r16', 'quarter', 'semi']
    : advancingTotal >= 8
      ? ['quarter', 'semi']
      : advancingTotal >= 4
        ? ['semi']
        : [];

  const nonGroup = shuffledOthers.slice(groupOpponents.length);
  const koPool = nonGroup.length >= knockoutRounds.length + 1 ? nonGroup : shuffledOthers;
  const knockoutOpponents = pickBracketOpponents(knockoutRounds, koPool, rng);

  return {
    id: `cont_${club.id}_${player.seasonsPlayed || 0}`,
    kind: 'continental',
    format: 'double_group_4',
    tier: entry.tier,
    tournamentName: entry.name,
    icon,
    isNational: false,
    isWorldCup: false,
    qualified: true,
    clubId: club.id,
    userTeam,
    difficulty: entry.tier === 'main' ? 'hard' : entry.tier === 'second' ? 'medium' : 'normal',
    stage: 'group',
    matchday: 0,
    groupTeams,
    groupOpponents,
    groupSchedule,
    groupMatches: [],
    knockoutRounds,
    knockoutOpponents,
    knockoutLog: [],
    playoffAdvantage: null,
    qualZone: null,
    currentOpponent: groupSchedule[0]?.opponent || null,
    currentIsHome: groupSchedule[0]?.isHome ?? true,
    groupPosition: null,
    groupPoints: 0,
    matchesPlayed: 0,
    reached: 'Fase de grupos',
    eliminatedBy: null,
    final: null,
    lastMatchLog: null,
    log: [],
    statsDelta: { goals: 0, assists: 0, cleanSheets: 0 },
  };
}

/** Build interactive National Major Tournament state (Mundial, Copa América, Eurocopa) for 2nd half. */
export function createCareerNationalTournament(player, rng = Math.random) {
  const info = getInternationalTournamentInfo(player?.seasonsPlayed || 0, player?.country);
  if (!info?.isMajor) return null;

  const overall = getPlayerOverall(player);
  const country = getCountryById(player.country);
  const isWorldCup = Boolean(info.isWorldCup);
  const isCaptain = getNationalCareer(player).status === 'captain';

  if (isWorldCup) {
    const qual = simulateWorldCupQualifiers({
      countryId: country.id,
      overall,
      adj: getDifficulty(player).cupAdj,
      prevCampaign: player?.qualifiersCampaign || null,
      seasonsPlayed: player?.seasonsPlayed || 0,
      rng,
    });
    if (!qual.qualified) {
      const campNote = qual.fromCampaign
        ? `Eliminatorias: ${country.nationalTeam} terminó ${qual.campaign.position}° (${qual.campaign.points} pts) y no clasificó a ${info.name}.`
        : `Eliminatorias: ${country.nationalTeam} quedó afuera de ${info.name}.`;
      return {
        id: `nt_${country.id}_${player.seasonsPlayed || 0}`,
        kind: 'national',
        format: 'group_4',
        tournamentName: info.name,
        shortName: info.shortName,
        icon: info.icon,
        isNational: true,
        isWorldCup: true,
        qualified: false,
        qualifierChance: qual.chance,
        qualifiersCampaign: qual.campaign || null,
        tournament: info,
        countryId: country.id,
        countryName: country.name,
        countryFlag: country.flag,
        nationalTeamName: country.nationalTeam,
        userTeam: {
          id: country.id,
          name: country.name,
          shortName: country.name,
          rep: getNationalTeamOvr(country.id),
          country: country.id,
          flag: country.flag,
          isUser: true,
        },
        stage: 'eliminated_qualifiers',
        matchday: 0,
        groupTeams: [],
        groupOpponents: [],
        groupSchedule: [],
        groupMatches: [],
        knockoutRounds: [],
        knockoutOpponents: {},
        knockoutLog: [],
        currentOpponent: null,
        matchesPlayed: 4,
        reached: 'Eliminatorias (no clasificó)',
        eliminatedBy: null,
        final: null,
        lastMatchLog: campNote,
        log: [campNote],
        statsDelta: { goals: 0, assists: 0, cleanSheets: 0 },
      };
    }
  }

  const teamPower = clamp(
    Math.round(getNationalTeamOvr(country.id) * 0.68 + overall * 0.32 + (isCaptain ? 2 : 0)),
    62,
    95,
  );
  const userTeam = {
    id: country.id,
    name: country.name,
    shortName: country.name,
    rep: teamPower,
    country: country.id,
    flag: country.flag,
    isUser: true,
    pj: 0, g: 0, e: 0, p: 0, gf: 0, ga: 0, pts: 0,
  };

  const toCountryTeam = (c) => ({
    id: c.id,
    name: c.name,
    shortName: c.name,
    rep: getNationalTeamOvr(c.id),
    country: c.id,
    flag: c.flag,
    isUser: false,
    pj: 0, g: 0, e: 0, p: 0, gf: 0, ga: 0, pts: 0,
  });

  const others = COUNTRIES.filter(c => c.id !== country.id);
  const sameContinent = others.filter(c => c.continent === country.continent);
  const pool = isWorldCup
    ? shuffle(others, rng)
    : [
        ...shuffle(sameContinent, rng),
        ...shuffle(others.filter(c => c.continent !== country.continent), rng),
      ];

  const groupOpponents = pool.slice(0, 3).map(toCountryTeam);
  const groupTeams = [userTeam, ...groupOpponents];
  const groupSchedule = groupOpponents.map((opp, idx) => ({ opponent: opp, isHome: idx % 2 === 0 }));
  const groupIds = new Set(groupOpponents.map(o => o.id));
  const knockoutPoolRaw = isWorldCup
    ? others
    : sameContinent.length >= 4
      ? sameContinent
      : others;
  const koCandidates = knockoutPoolRaw.filter(c => !groupIds.has(c.id)).map(toCountryTeam);
  const knockoutRounds = isWorldCup ? ['r16', 'quarter', 'semi'] : ['quarter', 'semi'];
  const knockoutOpponents = pickBracketOpponents(
    knockoutRounds,
    koCandidates.length >= knockoutRounds.length + 1 ? koCandidates : knockoutPoolRaw.map(toCountryTeam),
    rng,
  );

  return {
    id: `nt_${country.id}_${player.seasonsPlayed || 0}`,
    kind: 'national',
    format: 'group_4',
    tournamentName: info.name,
    shortName: info.shortName,
    icon: info.icon,
    isNational: true,
    isWorldCup,
    qualified: true,
    tournament: info,
    countryId: country.id,
    countryName: country.name,
    countryFlag: country.flag,
    nationalTeamName: country.nationalTeam,
    userTeam,
    difficulty: isWorldCup ? 'hard' : 'medium',
    stage: 'group',
    matchday: 0,
    groupTeams,
    groupOpponents,
    groupSchedule,
    groupMatches: [],
    knockoutRounds,
    knockoutOpponents,
    knockoutLog: [],
    currentOpponent: groupOpponents[0] || null,
    currentIsHome: true,
    groupPosition: null,
    groupPoints: 0,
    matchesPlayed: 0,
    reached: 'Fase de grupos',
    eliminatedBy: null,
    final: null,
    lastMatchLog: null,
    log: [],
    statsDelta: { goals: 0, assists: 0, cleanSheets: 0 },
  };
}

function addPersonalContribution(statsDelta, player, gf, ga, wonKeyPlay) {
  const pos = player?.position || 'delantero';
  const next = { ...statsDelta };
  if (pos === 'arquero') {
    if (ga === 0 || wonKeyPlay) next.cleanSheets += 1;
  } else if (pos === 'defensor') {
    if (ga === 0 || wonKeyPlay) next.cleanSheets += 1;
    if (wonKeyPlay && gf > 0) next.goals += 1;
  } else if (pos === 'enganche') {
    if (gf > 0 || wonKeyPlay) next.assists += 1;
    if (wonKeyPlay && gf >= 2) next.goals += 1;
  } else {
    if (gf > 0 || wonKeyPlay) next.goals += wonKeyPlay && gf >= 2 ? 2 : 1;
    if (gf >= 2) next.assists += 1;
  }
  return next;
}

/** Play or simulate 1 matchday of the League Phase (EU 36 teams, 8 dates) or Group Stage (4 teams, 6 or 3 dates). */
export function playCareerTournamentGroupMatch(
  state,
  player,
  { playedKeyPlay = false, wonKeyPlay = false } = {},
  rng = Math.random,
) {
  const schedule = state?.groupSchedule?.length
    ? state.groupSchedule
    : (state?.groupOpponents || []).map((opp, idx) => ({ opponent: opp, isHome: idx % 2 === 0 }));

  if (!state || state.stage !== 'group' || state.matchday >= schedule.length) return state;

  const fixture = schedule[state.matchday];
  const opp = fixture.opponent;
  const isHome = Boolean(fixture.isHome);
  const cupAdj = (getDifficulty(player).cupAdj || 0) * 6;
  const venueEdge = isHome ? 0.16 : -0.10;
  const keyEdge = playedKeyPlay ? (wonKeyPlay ? 0.9 : -0.45) : 0;

  let [gf, ga] = simSingleMatch(state.userTeam.rep, opp.rep, rng, cupAdj + venueEdge + keyEdge);
  if (playedKeyPlay && wonKeyPlay && gf <= ga) gf = ga + 1;

  // Pair up every remaining team in the table for this matchday
  const others = shuffle(state.groupTeams.filter(t => !t.isUser && String(t.id) !== String(opp.id)), rng);
  const pairResults = new Map();
  for (let i = 0; i + 1 < others.length; i += 2) {
    const tA = others[i];
    const tB = others[i + 1];
    const [g1, g2] = simSingleMatch(tA.rep, tB.rep, rng, 0.12);
    pairResults.set(String(tA.id), [g1, g2]);
    pairResults.set(String(tB.id), [g2, g1]);
  }

  const updated = state.groupTeams.map(row => {
    if (row.isUser) return applyRowScore(row, gf, ga);
    if (String(row.id) === String(opp.id)) return applyRowScore(row, ga, gf);
    const pair = pairResults.get(String(row.id));
    if (pair) return applyRowScore(row, pair[0], pair[1]);
    return row;
  });

  const sorted = sortGroup(updated);
  const nextDay = state.matchday + 1;
  const venueTag = isHome ? 'L' : 'V';
  const line = `Fecha ${nextDay} (${venueTag}): ${state.userTeam.shortName} ${gf}-${ga} ${opp.shortName}`;
  const groupMatches = [
    ...(state.groupMatches || []),
    {
      home: isHome ? (state.isNational ? state.userTeam.id : Number(state.userTeam.id)) : (state.isNational ? opp.id : Number(opp.id)),
      away: isHome ? (state.isNational ? opp.id : Number(opp.id)) : (state.isNational ? state.userTeam.id : Number(state.userTeam.id)),
      hg: isHome ? gf : ga,
      ag: isHome ? ga : gf,
    },
  ];
  const statsDelta = addPersonalContribution(state.statsDelta, player, gf, ga, playedKeyPlay && wonKeyPlay);

  if (nextDay < schedule.length) {
    const nextFix = schedule[nextDay];
    return {
      ...state,
      groupTeams: sorted,
      matchday: nextDay,
      groupMatches,
      matchesPlayed: (state.matchesPlayed || 0) + 1,
      statsDelta,
      currentOpponent: nextFix.opponent,
      currentIsHome: nextFix.isHome,
      lastMatchLog: line,
      log: [...state.log, line],
    };
  }

  // Group / League phase completed!
  const pos = sorted.findIndex(r => r.isUser) + 1;
  const pts = sorted[pos - 1]?.pts ?? 0;

  if (state.format === 'swiss_36') {
    if (pos <= 8) {
      const r16Opp = sorted[8 + Math.floor(rng() * 8)] || state.knockoutOpponents?.r16;
      return {
        ...state,
        groupTeams: sorted,
        matchday: nextDay,
        groupMatches,
        matchesPlayed: (state.matchesPlayed || 0) + 1,
        statsDelta,
        groupPosition: pos,
        groupPoints: pts,
        knockoutRounds: ['r16', 'quarter', 'semi'],
        knockoutOpponents: { ...state.knockoutOpponents, r16: r16Opp },
        playoffAdvantage: null,
        qualZone: 'direct_r16',
        stage: 'waiting_half2',
        reached: 'Octavos de final',
        currentOpponent: null,
        lastMatchLog: `${line} · ¡Top 8 (${pos}° con ${pts} pts): pasaste directo a Octavos!`,
        log: [...state.log, `${line} (${pos}° · Octavos directo)`],
      };
    }

    if (pos <= 24) {
      const isHomePlayoff = pos <= 16;
      const foeBand = isHomePlayoff ? sorted.slice(16, 24) : sorted.slice(8, 16);
      const r32Opp = foeBand.length
        ? foeBand[Math.floor(rng() * foeBand.length)]
        : sorted.find(t => !t.isUser);
      const nextRounds = ['r32', 'r16', 'quarter', 'semi'];
      return {
        ...state,
        groupTeams: sorted,
        matchday: nextDay,
        groupMatches,
        matchesPlayed: (state.matchesPlayed || 0) + 1,
        statsDelta,
        groupPosition: pos,
        groupPoints: pts,
        knockoutRounds: nextRounds,
        knockoutOpponents: { ...state.knockoutOpponents, r32: r32Opp },
        playoffAdvantage: isHomePlayoff ? 'home' : 'away',
        qualZone: isHomePlayoff ? 'playoff_home' : 'playoff_away',
        stage: 'waiting_half2',
        reached: isHomePlayoff ? 'Dieciseisavos (Local)' : 'Dieciseisavos (Visitante)',
        currentOpponent: null,
        lastMatchLog: isHomePlayoff
          ? `${line} · Terminaste ${pos}° (${pts} pts): jugás 16avos como LOCAL.`
          : `${line} · Terminaste ${pos}° (${pts} pts): jugás 16avos como VISITANTE.`,
        log: [...state.log, `${line} (${pos}° · 16avos ${isHomePlayoff ? 'Local' : 'Visitante'})`],
      };
    }

    return {
      ...state,
      groupTeams: sorted,
      matchday: nextDay,
      groupMatches,
      matchesPlayed: (state.matchesPlayed || 0) + 1,
      statsDelta,
      groupPosition: pos,
      groupPoints: pts,
      qualZone: 'eliminated',
      stage: 'eliminated',
      reached: 'Fase de liga',
      eliminatedBy: null,
      currentOpponent: null,
      lastMatchLog: `${line} · Terminaste ${pos}° de 36 (${pts} pts): quedaste afuera del torneo.`,
      log: [...state.log, `${line} (${pos}° · Eliminado)`],
    };
  }

  // Standard 4-team group qualification (top 2 advance)
  if (pos <= 2) {
    if (state.kind === 'continental') {
      const nextLabel = ROUND_LABELS[state.knockoutRounds[0]] || 'Llaves';
      return {
        ...state,
        groupTeams: sorted,
        matchday: nextDay,
        groupMatches,
        matchesPlayed: (state.matchesPlayed || 0) + 1,
        statsDelta,
        groupPosition: pos,
        groupPoints: pts,
        stage: 'waiting_half2',
        reached: nextLabel,
        currentOpponent: null,
        lastMatchLog: `${line} · ¡Clasificaste ${pos}° a ${nextLabel} (2ª rueda)!`,
        log: [...state.log, `${line} (Clasificado ${pos}°)`],
      };
    }

    const firstRound = state.knockoutRounds[0];
    if (!firstRound) {
      const finalOpp = state.knockoutOpponents.final || state.groupOpponents[0];
      return {
        ...state,
        groupTeams: sorted,
        matchday: nextDay,
        groupMatches,
        matchesPlayed: (state.matchesPlayed || 0) + 1,
        statsDelta,
        groupPosition: pos,
        groupPoints: pts,
        stage: 'final_ready',
        reached: 'Final',
        currentOpponent: finalOpp,
        final: {
          opponent: finalOpp?.name || 'Rival',
          opponentClubId: finalOpp?.clubId || null,
          opponentCountry: finalOpp?.country || null,
          opponentRep: finalOpp?.rep || 82,
        },
        lastMatchLog: `${line} · ¡Clasificaste ${pos}° a la Final!`,
        log: [...state.log, `${line} (A la Final)`],
      };
    }

    const nextOpp = state.knockoutOpponents[firstRound] || state.groupOpponents[1];
    return {
      ...state,
      groupTeams: sorted,
      matchday: nextDay,
      groupMatches,
      matchesPlayed: (state.matchesPlayed || 0) + 1,
      statsDelta,
      groupPosition: pos,
      groupPoints: pts,
      stage: firstRound,
      reached: ROUND_LABELS[firstRound],
      currentOpponent: nextOpp,
      lastMatchLog: `${line} · ¡Clasificaste ${pos}° a ${ROUND_LABELS[firstRound]}!`,
      log: [...state.log, `${line} (Clasificado ${pos}°)`],
    };
  }

  return {
    ...state,
    groupTeams: sorted,
    matchday: nextDay,
    groupMatches,
    matchesPlayed: (state.matchesPlayed || 0) + 1,
    statsDelta,
    groupPosition: pos,
    groupPoints: pts,
    stage: 'eliminated',
    reached: 'Fase de grupos',
    eliminatedBy: null,
    currentOpponent: null,
    lastMatchLog: `${line} · Afuera en grupos (${pos}° con ${pts} pts).`,
    log: [...state.log, `${line} (Eliminado ${pos}°)`],
  };
}

/** Transition Continental Cup from 1st-half standby into 2nd-half knockout bracket. */
export function startContinentalSecondHalf(state) {
  if (!state || state.stage !== 'waiting_half2') return state;
  const firstRound = state.knockoutRounds?.[0];
  if (!firstRound) {
    const finalOpp = state.knockoutOpponents?.final || state.groupOpponents?.[0];
    return {
      ...state,
      stage: 'final_ready',
      reached: 'Final',
      currentOpponent: finalOpp,
      final: finalOpp ? {
        opponent: finalOpp.name,
        opponentClubId: finalOpp.clubId || Number(finalOpp.id),
        opponentCountry: finalOpp.country || null,
        opponentRep: finalOpp.rep,
      } : null,
      lastMatchLog: `¡Arranca la definición de ${state.tournamentName}!`,
    };
  }
  const opp = state.knockoutOpponents?.[firstRound] || state.groupOpponents?.[0] || null;
  const venueInfo = firstRound === 'r32' && state.playoffAdvantage
    ? ` (${state.playoffAdvantage === 'home' ? 'de Local' : 'de Visitante'})`
    : '';
  return {
    ...state,
    stage: firstRound,
    reached: ROUND_LABELS[firstRound],
    currentOpponent: opp,
    lastMatchLog: `2ª mitad del año · Arrancan los ${ROUND_LABELS[firstRound]}${venueInfo} de ${state.tournamentName}.`,
  };
}

/** Resolve whether a simulated knockout tie is won based on team rep, venue advantage, and career difficulty. */
export function rollCareerKnockoutWin(state, player, rng = Math.random) {
  const oppRep = state?.currentOpponent?.rep || 80;
  const userRep = state?.userTeam?.rep || 78;
  const diffAdj = getDifficulty(player).cupAdj || 0;
  const formAdj = (player?.form || 0) * 0.025;
  const venueAdj = state?.stage === 'r32'
    ? (state.playoffAdvantage === 'home' ? 0.07 : state.playoffAdvantage === 'away' ? -0.06 : 0)
    : 0;
  const prob = clamp(0.5 + (userRep - oppRep) / 48 + diffAdj + formAdj + venueAdj, 0.18, 0.85);
  return rng() < prob;
}

/** Advance or eliminate after playing/simulating a knockout round (r32, r16, quarter, semi). */
export function advanceCareerTournamentKnockout(state, player, wonRound, rng = Math.random) {
  if (!state || !['r32', 'r16', 'quarter', 'semi'].includes(state.stage)) return state;
  const opp = state.currentOpponent;
  const round = state.stage;
  const roundLabel = ROUND_LABELS[round];
  const winG = 1 + Math.floor(rng() * 2);
  const loseG = Math.floor(rng() * winG);
  const gf = wonRound ? winG : loseG;
  const ga = wonRound ? loseG : winG;
  const score = `${gf}-${ga}`;

  const logEntry = {
    round: roundLabel,
    roundKey: round,
    opponentId: opp?.id,
    opponentName: opp?.name || 'Rival',
    opponentFlag: opp?.flag || null,
    opponentRep: opp?.rep || 80,
    won: wonRound,
    score,
  };
  const statsDelta = addPersonalContribution(state.statsDelta, player, gf, ga, wonRound);
  const textLine = `${roundLabel} vs ${opp?.shortName || opp?.name}: ${wonRound ? 'Victoria' : 'Derrota'} (${score})`;

  if (!wonRound) {
    return {
      ...state,
      stage: 'eliminated',
      reached: roundLabel,
      eliminatedBy: opp?.name || 'Rival',
      matchesPlayed: (state.matchesPlayed || 0) + 1,
      statsDelta,
      knockoutLog: [...(state.knockoutLog || []), logEntry],
      lastMatchLog: `Eliminados en ${roundLabel} ante ${opp?.name || 'el rival'} (${score}).`,
      log: [...state.log, textLine],
    };
  }

  const idx = (state.knockoutRounds || []).indexOf(round);
  const nextRound = idx >= 0 && idx + 1 < state.knockoutRounds.length ? state.knockoutRounds[idx + 1] : null;
  if (nextRound) {
    const nextOpp = state.knockoutOpponents?.[nextRound] || opp;
    return {
      ...state,
      stage: nextRound,
      reached: ROUND_LABELS[nextRound],
      currentOpponent: nextOpp,
      matchesPlayed: (state.matchesPlayed || 0) + 1,
      statsDelta,
      knockoutLog: [...(state.knockoutLog || []), logEntry],
      lastMatchLog: `¡Pasaste a ${ROUND_LABELS[nextRound]} (${score})!`,
      log: [...state.log, textLine],
    };
  }

  const finalOpp = state.knockoutOpponents?.final || opp;
  return {
    ...state,
    stage: 'final_ready',
    reached: 'Final',
    currentOpponent: finalOpp,
    matchesPlayed: (state.matchesPlayed || 0) + 1,
    statsDelta,
    knockoutLog: [...(state.knockoutLog || []), logEntry],
    final: finalOpp ? {
      opponent: finalOpp.name,
      opponentClubId: finalOpp.clubId || Number(finalOpp.id) || null,
      opponentCountry: finalOpp.country || null,
      opponentRep: finalOpp.rep,
    } : null,
    lastMatchLog: `¡A la Final de ${state.tournamentName} (${score})!`,
    log: [...state.log, textLine],
  };
}

/** Fast-forward remaining matches in the active phase (league/groups, or also knockouts if allowed). */
export function autoSimulateCareerTournamentPhase(state, player, { allowKnockout = false } = {}, rng = Math.random) {
  let cur = state;
  let guard = 0;
  while (cur && cur.stage === 'group' && guard < 12) {
    cur = playCareerTournamentGroupMatch(cur, player, { playedKeyPlay: false }, rng);
    guard += 1;
  }
  if (allowKnockout) {
    while (cur && ['r32', 'r16', 'quarter', 'semi'].includes(cur.stage) && guard < 20) {
      const won = rollCareerKnockoutWin(cur, player, rng);
      cur = advanceCareerTournamentKnockout(cur, player, won, rng);
      guard += 1;
    }
  }
  return cur;
}

/** Adapt a completed Career Continental state to the competitions.continental shape expected by SeasonRecap & season.js. */
export function toContinentalCompetitionResult(state, club) {
  if (!state || !club || state.clubId !== club.id) return null;
  const userRow = (state.groupTeams || []).find(t => t.isUser);
  const pos = state.groupPosition ?? ((state.groupTeams || []).findIndex(t => t.isUser) + 1 || 1);
  const pts = state.groupPoints ?? userRow?.pts ?? 0;
  const losingEntry = (state.knockoutLog || []).find(k => !k.won);
  const maxPos = state.format === 'swiss_36' ? 24 : 2;

  return {
    name: state.tournamentName,
    tier: state.tier,
    format: state.format,
    leagueSize: state.groupTeams?.length || 4,
    group: {
      points: pts,
      position: pos,
      advanced: pos <= maxPos,
      opponents: (state.groupOpponents || []).map(o => Number(o.id)),
      matches: state.groupMatches || [],
    },
    rounds: (state.knockoutLog || []).map(k => ({
      name: k.round,
      ties: [{
        clubIds: [club.id, Number(k.opponentId)],
        winnerId: k.won ? club.id : Number(k.opponentId),
      }],
    })),
    reached: state.reached || (state.format === 'swiss_36' ? 'Fase de liga' : 'Fase de grupos'),
    eliminatedBy: state.eliminatedBy || null,
    final: state.stage === 'final_ready' && state.final ? {
      opponent: state.final.opponent,
      opponentClubId: Number(state.final.opponentClubId),
      opponentRep: state.final.opponentRep,
    } : null,
    championId: losingEntry ? Number(losingEntry.opponentId) : null,
  };
}

/** Adapt a completed Career National Major Tournament state to the nationalActivity shape expected by career/season/recap. */
export function toNationalActivityResult(state, player) {
  if (!state) return null;
  const isGk = player?.position === 'arquero';
  const isDef = player?.position === 'defensor';

  if (state.qualified === false) {
    return {
      calledUp: true,
      tournament: state.tournament,
      countryName: state.countryName,
      countryFlag: state.countryFlag,
      nationalTeamName: state.nationalTeamName,
      matches: state.matchesPlayed || 4,
      goals: isGk || isDef ? 0 : 1,
      assists: player?.position === 'enganche' ? 1 : 0,
      cleanSheets: isGk || isDef ? 1 : 0,
      reachedFinal: false,
      finalTournament: null,
      opponentCountry: null,
      opponentName: null,
      groupTable: null,
      groupPosition: null,
      groupPoints: null,
      knockoutLog: [],
      reached: 'Eliminatorias (no clasificó)',
      eliminatedBy: null,
      qualified: false,
      qualifiersCampaign: state.qualifiersCampaign || null,
    };
  }

  const groupTable = (state.groupTeams || []).map((t, idx) => ({
    pos: idx + 1,
    id: t.id,
    name: t.name,
    flag: t.flag,
    pts: t.pts,
    gd: (t.gf || 0) - (t.ga || 0),
    isPlayer: Boolean(t.isUser),
  }));

  const matches = Math.max(3, (state.matchesPlayed || 0) + (state.stage === 'final_ready' ? 1 : 0));
  const sd = state.statsDelta || { goals: 0, assists: 0, cleanSheets: 0 };

  return {
    calledUp: true,
    tournament: state.tournament,
    countryName: state.countryName,
    countryFlag: state.countryFlag,
    nationalTeamName: state.nationalTeamName,
    matches,
    goals: Math.max(isGk ? 0 : 1, sd.goals || 0),
    assists: player?.position === 'enganche' ? Math.max(1, sd.assists || 0) : (sd.assists || 0),
    cleanSheets: isGk || isDef ? Math.max(1, sd.cleanSheets || 0) : 0,
    reachedFinal: state.stage === 'final_ready',
    finalTournament: state.stage === 'final_ready' ? state.tournamentName : null,
    opponentCountry: state.final?.opponentCountry || null,
    opponentName: state.final?.opponent || null,
    groupTable,
    groupPosition: state.groupPosition || 1,
    groupPoints: state.groupPoints ?? groupTable.find(r => r.isPlayer)?.pts ?? 0,
    knockoutLog: state.knockoutLog || [],
    reached: state.reached || 'Fase de grupos',
    eliminatedBy: state.eliminatedBy || null,
    qualified: true,
  };
}
