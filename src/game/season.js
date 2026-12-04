// Pure season wrap-up logic: takes the previous player and returns a brand-new one.
// Never mutates its inputs (safe under React StrictMode double-invocation).
import {
  START_YEAR,
  TRAINING_REWARDS_PER_SEASON,
  getPlayerOverall,
  getDifficulty,
  updateNationalCareer,
  applySeasonDevelopment,
  computeSalary,
  marketValue,
  getLeagueTierProfile,
  refreshSeasonCondition,
  reviewCareerAtSeasonEnd,
  getAgentSearchReport,
} from './career';
import { careerLimitReason } from './aging';
import { restMedicalPlan } from './conditioning';
import { checkRecords } from './records';
import { rollCoachChange, coachFit, tacticalFit } from './coach';
import { updateChallenge, CHALLENGES } from './challenges';
import { getAgent, agentFee, contractPayouts } from './agents';
import { getLeague, setWorld, findClub, LEAGUES } from '../data/clubs';
import { updateWorld, evaluateObjective, evolveClubs, relevantNews, worldLeagueTables } from './world';
import { generateRivals, advanceRivals, computeAwards, creditRivalAwards, generatePressHeadlines, stageFromReached } from './rivals';
import { addIdolatry, withStatueCheck, applyEffects, seasonsAtCurrentClub } from './effects';
import { addMoment } from './moments';
import { TITLE_WEIGHT, completeCupFinal, computeQualification, buildSupercups, recordSeasonCompetitions } from './competitions';
import { computeStoreFinances, computeAnnualTaxes, evaluateSponsorPayout } from '../data/store';
import { computeGlory } from '../utils/storage';
import { evaluateTraitUnlocks, hasTrait } from './traits';
import { evolveLockerRoom } from './teammates';
import { advancePersonalLife, getLocalAdaptation } from './personalLife';
import { getFreeTimeActivities } from './freeTime';

const KIND_ICON = { continental: '⭐', league: '🏆', cup: '🥇', promotion: '🎖️', supercup: '🏅', continental_supercup: '🏅', intercontinental: '🌍' };

/** Old call style ({ wonFinal, tournamentName }) -> list of club finals. */
function legacyClubFinals(prev, tournamentName, wonFinal) {
  if (!tournamentName) return [];
  const league = getLeague(prev.currentClub.league);
  let kind = 'cup';
  if (tournamentName === league.promotionFinal) kind = 'promotion';
  else if (/Libertadores|Sudamericana|Champions|Europa League|Conference|Concacaf|AFC/.test(tournamentName)) kind = 'continental';
  else if (tournamentName === league.short) kind = 'league';
  const weight = kind === 'continental' ? TITLE_WEIGHT.continental_main : TITLE_WEIGHT[kind];
  return [{ stage: 'club', kind, tournament: tournamentName, won: wonFinal, weight }];
}

function settleLegacyLeagueFinal(standing, final, clubId) {
  if (!standing || !final) return null;
  const oldRows = standing.fullTable?.length
    ? standing.fullTable.map((row, index) => {
      const saved = standing.miniTable?.find(item => item.clubId === row.clubId || item.pos === index + 1);
      return { name: findClub(row.clubId)?.shortName, pos: index + 1, ...saved, ...row };
    })
    : standing.miniTable;
  const me = oldRows?.find(r => r.clubId === clubId || r.isPlayerTeam);
  const rival = oldRows?.find(r => r !== me && r.name === final.opponent) || oldRows?.find(r => r !== me);
  if (!me || !rival) return null;
  const winner = final.won ? me : rival;
  const rows = oldRows.map(row => ({ ...row, points: row.points + (row === winner ? 3 : 0), isPlayerTeam: row === me }))
    .sort((a, b) => b.points - a.points || (a.isPlayerTeam !== b.isPlayerTeam ? (a.isPlayerTeam === final.won ? -1 : 1) : (a.pos ?? 0) - (b.pos ?? 0)))
    .map((row, index) => ({ ...row, pos: index + 1 }));
  const own = rows.find(row => row.isPlayerTeam);
  const miniTable = rows.slice(0, 5);
  if (own.pos > 5) miniTable.push(own);
  return { ...standing, miniTable, position: own.pos, points: own.points, ...(standing.fullTable ? { fullTable: rows } : {}) };
}

export function finalizeSeasonState(prev, seasonData, {
  finals = null, // [{ stage: 'club'|'national', kind, tournament, won, weight, opponent }]
  wonFinal: legacyWonFinal = false,
  tournamentName: legacyTournament = null,
  wonNationalFinal: legacyWonNational = false,
  nationalTournamentName: legacyNational = null,
} = {}) {
  const year = START_YEAR + prev.seasonsPlayed;
  const clubLeague = getLeague(prev.currentClub.league);
  // ---- What was won this season ----
  const clubFinals = finals ? finals.filter(f => f.stage !== 'national') : legacyClubFinals(prev, legacyTournament, legacyWonFinal);
  const ntFinal = finals
    ? finals.find(f => f.stage === 'national') || null
    : (legacyNational ? { tournament: legacyNational, won: legacyWonNational } : null);
  const leagueDecider = seasonData.competitions?.league?.decider;
  const leagueFinal = clubFinals.find(f => f.kind === 'league');
  const legacyStanding = !leagueDecider?.standings && settleLegacyLeagueFinal(seasonData.leagueStanding, leagueFinal, prev.currentClub.id);
  if (legacyStanding) {
    seasonData = {
      ...seasonData, leagueStanding: legacyStanding,
      competitions: { ...seasonData.competitions, league: {
        ...seasonData.competitions?.league, decider: null, champion: legacyStanding.position === 1,
        name: leagueFinal.tournament, position: legacyStanding.position, points: legacyStanding.points,
      } },
    };
  }
  if (leagueDecider?.standings) {
    const outcome = leagueFinal ? (leagueFinal.won ? 'win' : 'lose') : 'simulated';
    const leagueStanding = leagueDecider.standings[outcome];
    const score = leagueDecider.scores[outcome];
    const league = {
      ...seasonData.competitions.league, decider: null, champion: leagueStanding.position === 1,
      position: leagueStanding.position, points: leagueStanding.points,
      lastMatch: { won: score.gf > score.ga, opponent: leagueDecider.opponent, score },
    };
    const played = seasonData.playedDecider && !leagueFinal?.rested;
    const cleanSheet = Number(Boolean(played && league.lastMatch.score.ga === 0 && ['arquero', 'defensor'].includes(prev.position)));
    const appearanceLost = Number(Boolean(seasonData.playedDecider && !played));
    const minutesLost = appearanceLost * (seasonData.squadRole?.minutesPerAppearance || 0);
    const round = seasonData.roundProduction;
    seasonData = {
      ...seasonData, leagueStanding, competitions: { ...seasonData.competitions, league },
      matches: seasonData.matches - appearanceLost,
      minutes: (seasonData.minutes ?? 0) - minutesLost,
      cleanSheets: seasonData.cleanSheets + cleanSheet,
      ...(round ? { roundProduction: { ...round, matches: round.matches - appearanceLost, minutes: round.minutes - minutesLost, cleanSheets: round.cleanSheets + cleanSheet } } : {}),
    };
    if (minutesLost) seasonData = refreshSeasonCondition(prev, seasonData, { restedMinutes: minutesLost });
  }
  if (seasonData.competitions) {
    const { cup, continental } = seasonData.competitions;
    const won = (kind) => clubFinals.find(f => f.kind === kind)?.won ?? false;
    const completed = {
      ...seasonData.competitions,
      cup: completeCupFinal(cup, prev.currentClub, won('cup'), { domestic: true }),
      continental: completeCupFinal(continental, prev.currentClub, won('continental')),
    };
    seasonData = { ...seasonData, competitions: completed };
  }
  const comps = seasonData.competitions || null;
  const titles = clubFinals.filter(f => f.won && (f.kind !== 'league' || (!leagueDecider?.standings && !legacyStanding)))
    .map(f => ({ title: f.tournament, kind: f.kind, tier: f.tier, weight: f.weight || 15, viaFinal: true }));
  // Supercups / Recopa / Intercontinental played at the start of the season
  const titleMatches = (seasonData.keyMatches || []).filter(k => k.isTitle);
  titleMatches.filter(k => k.won).forEach(k => titles.push({ title: k.tournament, kind: k.titleKind, weight: k.weight || 8, viaFinal: true }));
  if (comps?.league?.champion && !titles.some(t => t.kind === 'league')) titles.push({ title: comps.league.name, kind: 'league', weight: TITLE_WEIGHT.league, viaFinal: Boolean(leagueDecider?.standings || legacyStanding) });
  if (comps?.league?.directPromotion) titles.push({ title: `Ascenso: campeón de ${clubLeague.short}`, kind: 'promotion', weight: TITLE_WEIGHT.promotion, viaFinal: false });
  const wonFinal = titles.length > 0;
  const tournamentName = titles[0]?.title || legacyTournament || null;
  const wonNationalFinal = Boolean(ntFinal?.won);
  const nationalTournamentName = ntFinal?.tournament || null;
  const titleWeight = titles.reduce((sum, t) => sum + t.weight, 0);
  const promotedToPrimera = Boolean(clubLeague.secondTier && clubLeague.promotesTo && titles.some(t => t.kind === 'promotion'));
  const wonCup = titles.some(t => t.kind === 'cup');
  const relegated = Boolean(comps?.league?.relegated);
  const position = seasonData.leagueStanding?.position;
  const qualifiedFor = computeQualification(prev.currentClub, position, wonCup);
  const objectiveMet = evaluateObjective(seasonData.objective, {
    position: position ?? 99,
    total: seasonData.leagueStanding?.totalTeams ?? 20,
    titles,
    promoted: promotedToPrimera,
    relegated,
    qualified: Boolean(qualifiedFor.tier),
    playoff: Boolean(comps?.league?.playoff),
  });
  const previousClubRound = seasonData.previousRound?.clubId !== prev.currentClub.id ? seasonData.previousRound : null;
  const clubMatches = seasonData.matches - (previousClubRound?.matches || 0);
  const next = {
    ...prev,
    stats: { ...prev.stats },
    trophies: [...(prev.trophies || [])],
    awards: [...(prev.awards || [])],
    clubHistory: (prev.clubHistory || []).map(h => ({ ...h })),
    currentClub: { ...prev.currentClub },
  };

  next.seasonsPlayed += 1;
  next.age += 1;
  next.totalMatches += seasonData.matches;
  next.totalGoals += seasonData.goals;
  next.totalAssists += seasonData.assists;
  next.totalCleanSheets += seasonData.cleanSheets;

  const life = advancePersonalLife(prev, seasonData);
  const freeTimeActivities = getFreeTimeActivities(prev);
  next.personalLife = life.personalLife;
  next.family = life.family;
  next.energy = Math.max(20, Math.min(100, (seasonData.nextEnergy ?? 100) + life.recoveryEffect));
  if (seasonData.condition) {
    const travelFatigue = seasonData.nationalTeam?.travelWear || 0;
    next.fatigue = Math.min(100, Math.round(seasonData.condition.fatigue * 0.32) + travelFatigue);
    next.recovery = restMedicalPlan(seasonData.recovery);
  }
  if (seasonData.nationalTeam?.tournament?.isWorldCup) {
    next.qualifiersCampaign = null;
  } else if (seasonData.nationalTeam?.qualifiersCampaign) {
    next.qualifiersCampaign = seasonData.nationalTeam.qualifiersCampaign;
  }
  if (seasonData.roundProduction) next.lastSquadReview = { ...seasonData.roundProduction, clubId: prev.currentClub.id };
  next.recruitmentPlan = null;
  next.managerRelationship = seasonData.newManagerRel ?? 65;
  next.lockerRoomChemistry = seasonData.newChemistry ?? 70;

  // Form drifts back toward 0 every season, injuries push it down
  let form = prev.form || 0;
  form = form > 0 ? form - 1 : form < 0 ? form + 1 : 0;
  if (seasonData.injury?.formImpact) form += seasonData.injury.formImpact;
  const therapyProtection = life.formEffect < 0 && freeTimeActivities.some(activity => activity.id === 'therapy');
  next.form = Math.max(-2, Math.min(2, form + life.formEffect + Number(therapyProtection)));

  // Money (salary + prize + investments + sponsor - luxury upkeep - taxes)
  const { passiveIncome, variableIncome, upkeep, residence } = computeStoreFinances(prev);
  // Prize money grows with the importance of the titles won
  const titleBonus = Math.round(seasonData.earnings * Math.min(0.6, titleWeight / 100)) + (wonNationalFinal ? 150000 : 0);
  const sponsorPayout = evaluateSponsorPayout(prev, { ...seasonData, wonNationalFinal }, { titles });
  const grossIncome = (seasonData.earnings || 0) + passiveIncome + variableIncome + titleBonus + (sponsorPayout?.total || 0);
  const taxes = computeAnnualTaxes(prev, grossIncome);
  next.money = Math.max(0, (prev.money || 0) + grossIncome - upkeep - taxes);
  if (sponsorPayout?.famePenalty) next.fame = Math.max(0, (next.fame || 0) + sponsorPayout.famePenalty);
  next.sponsor = null;
  next.sponsors = [];
  next.sponsorClauses = {};

  // Coins: base + performance
  let coinsEarned = 5;
  coinsEarned += Math.min(10, Math.round(titleWeight / 8));
  if (wonNationalFinal) coinsEarned += 4;
  if (seasonData.leagueStanding?.position === 1) coinsEarned += 2;
  next.coins = (prev.coins || 0) + coinsEarned;

  // The fans judge the season against their club's objective and the player's share of it.
  const goalContribution = seasonData.goals - (previousClubRound?.goals || 0);
  const assistContribution = seasonData.assists - (previousClubRound?.assists || 0);
  const cleanSheetContribution = seasonData.cleanSheets - (previousClubRound?.cleanSheets || 0);
  const standout = goalContribution >= 20 || assistContribution >= 16 || cleanSheetContribution >= 14
    || (clubMatches >= 10 && (goalContribution >= clubMatches * 0.55
      || assistContribution >= clubMatches * 0.45 || cleanSheetContribution >= clubMatches * 0.55));
  const wasRegular = clubMatches >= Math.min(20, Math.max(8, (seasonData.baseMatches ?? 30) * 0.65));
  let idolatryGain = wasRegular ? 3 : clubMatches ? 0 : -2;
  idolatryGain += Math.round(titleWeight * (wasRegular ? 0.45 : clubMatches ? 0.25 : 0.10));
  if (wonNationalFinal) idolatryGain += 6;
  if (standout) idolatryGain += 6;
  if (seasonData.objective) {
    if (objectiveMet) idolatryGain += wasRegular ? (seasonData.objective.id === 'survive' ? 7 : 4) : 1;
    else idolatryGain -= wasRegular ? 4 : 2;
  }
  if (relegated) idolatryGain -= 6;
  if (sponsorPayout?.idolatryPenalty) idolatryGain += sponsorPayout.idolatryPenalty;
  if (promotedToPrimera) {
    idolatryGain += 6;
    next.currentClub = {
      ...next.currentClub,
      league: clubLeague.promotesTo,
      reputation: Math.min(82, (next.currentClub.reputation || 65) + 5),
    };
  }

  // Difficulty: how fast the fans fall in love with you
  if (idolatryGain > 0) idolatryGain = Math.round(idolatryGain * getDifficulty(prev).idolatryMult);
  next.idolatry = addIdolatry(prev.idolatry, idolatryGain);
  idolatryGain = next.idolatry - (prev.idolatry || 0);

  // Club trophies (each with its weight for the glory score)
  titles.forEach(t => {
    next.trophies.push({ title: t.title, year, clubName: prev.currentClub.name, icon: KIND_ICON[t.kind] || '🥇', kind: t.kind, weight: t.weight });
  });

  // National team
  if (seasonData.nationalTeam) {
    const nt = seasonData.nationalTeam;
    const prevNt = prev.nationalTeamStats || { matches: 0, goals: 0, assists: 0, cleanSheets: 0, titles: 0 };
    next.nationalTeamStats = {
      calledUp: true,
      matches: prevNt.matches + nt.matches,
      goals: prevNt.goals + nt.goals,
      assists: prevNt.assists + nt.assists,
      cleanSheets: prevNt.cleanSheets + nt.cleanSheets,
      titles: prevNt.titles + (wonNationalFinal ? 1 : 0),
    };

    if (wonNationalFinal && nationalTournamentName) {
      const isWc = nationalTournamentName.includes('Mundo');
      next.trophies.push({ title: nationalTournamentName, year, clubName: nt.nationalTeamName, icon: isWc ? '🌍' : '🏆' });
      next.fame = Math.min(100, (next.fame || 0) + (isWc ? 35 : 20));
      next.awards.push({
        name: isWc ? `Campeón del Mundo (${year})` : `Campeón Continental (${year})`,
        year,
        description: `Consagración histórica vistiendo los colores de ${nt.nationalTeamName}.`,
        icon: isWc ? '🌍' : '🏆',
      });
    }
  }

  // Fame grows a bit with every good season (controversial figures stay in the headlines; Top-5 Europe boosts spotlight)
  const personaFame = (prev.persona || 0) <= -50 ? 2 : (prev.persona || 0) <= -20 ? 1 : 0;
  const traitFame = hasTrait(prev, 'trotamundos') ? 2 : 0;
  const leagueFame = getLeagueTierProfile(prev.currentClub).fameDelta || 0;
  next.fame = Math.min(100, (next.fame || 0) + (wonFinal ? 6 : 2) + (seasonData.goals >= 20 ? 3 : 0) + personaFame + traitFame + leagueFame);

  if (promotedToPrimera) {
    next.awards.push({
      name: `Héroe del Ascenso (${year})`,
      year,
      description: `Llevaste a ${next.currentClub.name} a la máxima categoría.`,
      icon: '🎖️',
    });
  }

  // Natural development (growth / decline) — computed after aging
  const { stats, changes } = applySeasonDevelopment(next, seasonData);
  next.stats = stats;
  const overall = getPlayerOverall(next);

  if (next.age <= 21 && overall >= 74 && Math.random() < 0.7) {
    next.awards.push({ name: 'Pibe Revelación del Año', year, description: 'Elegido la mayor promesa juvenil del continente.', icon: '⭐' });
  }
  const finalWon = titles.find(t => t.viaFinal);
  if (finalWon && Math.random() < 0.75) {
    next.awards.push({ name: `Figura de la Final (${finalWon.title})`, year, description: 'Determinante en la noche más importante.', icon: '🎖️' });
  }
  const wonWorldCup = Boolean(wonNationalFinal && nationalTournamentName?.includes('Mundo'));
  const wonContinentalMain = titles.some(t => t.kind === 'continental' && t.tier === 'main');
  const wonIntercontinental = titles.some(t => t.kind === 'intercontinental');
  const recentContMain = wonContinentalMain || (prev.trophies || []).some(t => t.kind === 'continental' && t.tier === 'main' && t.year >= year - 1);
  const isWorldCupYear = prev.seasonsPlayed % 4 === 0;
  const isContinentalYear = prev.seasonsPlayed % 4 === 2;
  const tables = worldLeagueTables({
    ...seasonData.worldTables,
    [prev.currentClub.league]: seasonData.leagueStanding?.fullTable,
  });
  const competitionWorld = recordSeasonCompetitions(prev, tables, comps, titles);
  competitionWorld.qualifications[prev.currentClub.id] = qualifiedFor;

  // ---- Individual awards: a real ranking against your generation of rivals ----
  const rivalsBefore = prev.rivals?.length ? prev.rivals : generateRivals(prev);
  const { rivals: advancedRivals, seasonStats, nemesisEvent, joinedPlayerClub } = advanceRivals(rivalsBefore, {
    difficultyAdj: getDifficulty(prev).rivalAdj || 0,
    playerAge: next.age,
    playerOvr: overall,
    playerClubId: prev.currentClub.id,
    playerCountry: prev.country,
    isWorldCupYear,
    isContinentalYear,
    playerWonNationalFinal: wonNationalFinal,
    playerWonEuroChampions: Boolean(wonContinentalMain && clubLeague.continent === 'eu'),
    tables,
    competitionWorld,
    playerContinental: comps?.continental || null,
    playerNationalTeam: seasonData.nationalTeam || null,
  });
  const nationalBonus = wonNationalFinal ? (nationalTournamentName?.includes('Mundo') ? 25 : 15) : 0;
  const pressStance = prev.seasonBoosts?.pressStance || null;
  const nemesisKeyWin = (seasonData.keyMatches || []).some(k => k.nemesis && k.won);
  const nemesisKeyLoss = (seasonData.keyMatches || []).some(k => k.nemesis && !k.won);
  const pressBonus = (pressStance === 'fire' ? 6 : pressStance === 'calm' ? 2 : 0) + (nemesisKeyWin ? 3 : nemesisKeyLoss ? -2 : 0) + (hasTrait(prev, 'rey_clasico') ? 2 : 0);

  const playerCont = comps?.continental;
  const wonAnyContinental = titles.some(t => t.kind === 'continental');
  const playerContinentalStage = playerCont ? stageFromReached(playerCont.reached, wonAnyContinental) : null;
  const playerContinentalTier = playerCont?.tier || 'main';
  const playerNt = seasonData.nationalTeam;
  const playerNationalStage = (isWorldCupYear || isContinentalYear)
    ? (playerNt ? stageFromReached(playerNt.reached, wonNationalFinal) : 'not_selected')
    : null;
  const otherTitlesWeight = titles
    .filter(t => t.kind !== 'league' && t.kind !== 'continental')
    .reduce((sum, t) => sum + (t.weight || 0), 0);

  const ranking = computeAwards({
    name: prev.name, position: prev.position, ovr: overall,
    goals: seasonData.goals, assists: seasonData.assists, cleanSheets: seasonData.cleanSheets,
    matches: seasonData.matches,
    titleWeight, otherTitlesWeight, nationalBonus, rep: prev.currentClub.reputation || 75, clubName: prev.currentClub.name, country: prev.country,
    leagueId: prev.currentClub.league,
    leaguePos: position ?? null,
    leagueTotal: seasonData.leagueStanding?.totalTeams ?? null,
    relegated,
    continentalStage: playerContinentalStage,
    continentalTier: playerContinentalTier,
    nationalStage: playerNationalStage,
    isWorldCup: isWorldCupYear,
    isContinental: isContinentalYear,
    wonWorldCup,
    wonContinentalMain: recentContMain,
    wonIntercontinental,
    pressBonus,
  }, seasonStats);
  next.rivals = creditRivalAwards(advancedRivals, ranking);
  const runnerUp = (rank) => rank.top.find(r => !r.isPlayer);
  if (ranking.ballon.playerPos === 1) {
    next.awards.push({ name: `Balón de Oro (${year})`, year, description: `Votado el mejor jugador del mundo, por delante de ${runnerUp(ranking.ballon)?.name || 'todos'}.`, icon: '🌕' });
  }
  if (ranking.boot.playerPos === 1 && seasonData.goals > 0) {
    next.awards.push({ name: `Botín de Oro (${year})`, year, description: `Máximo goleador con ${seasonData.goals} goles (2°: ${runnerUp(ranking.boot)?.name}, ${runnerUp(ranking.boot)?.goals}).`, icon: '👟' });
  }
  if (prev.position === 'enganche' && ranking.assists.playerPos === 1) {
    next.awards.push({ name: `Rey de las Asistencias (${year})`, year, description: `${seasonData.assists} asistencias, nadie dio más.`, icon: '🎯' });
  }
  if (prev.position === 'arquero' && ranking.glove.playerPos === 1) {
    next.awards.push({ name: `Guante de Oro (${year})`, year, description: `${seasonData.cleanSheets} vallas invictas, el mejor arquero del mundo.`, icon: '🧤' });
  }
  // The duel with your nemesis (who finished higher in the Ballon d'Or vote)
  const nemesisStats = seasonStats.find(s => s.nemesis);
  let nemesisInfo = null;
  let pressOutcome = null;
  if (nemesisStats) {
    const allVotes = [{ isPlayer: true }, ...seasonStats].length; // for "out of"
    const nemesisPos = ranking.ballon.top.find(r => r.rivalId === nemesisStats.rivalId)?.pos ?? null;
    const youAhead = nemesisPos === null || ranking.ballon.playerPos < nemesisPos;
    const duel = prev.nemesisDuel || { wins: 0, losses: 0 };
    next.nemesisDuel = youAhead ? { ...duel, wins: duel.wins + 1 } : { ...duel, losses: duel.losses + 1 };
    nemesisInfo = { ...nemesisStats, ballonPos: nemesisPos, youAhead, duel: next.nemesisDuel, total: allVotes };

    if (pressStance === 'fire') {
      if (youAhead) {
        next.fame = Math.min(100, (next.fame || 0) + 3);
        pressOutcome = {
          stance: pressStance, won: true,
          headline: `${prev.name} cumplió su apuesta en conferencia y dejó atrás a ${nemesisStats.name}`,
          sub: 'Tu cruce picante inclinó votos en el Balón de Oro (+6 pts y +3 fama).',
        };
      } else {
        next.idolatry = addIdolatry(next.idolatry, -4);
        next.fame = Math.max(0, (next.fame || 0) - 3);
        pressOutcome = {
          stance: pressStance, won: false,
          headline: `La prensa liquidó a ${prev.name} tras picantear y terminar detrás de ${nemesisStats.name}`,
          sub: 'Promesa incumplida ante los micrófonos (−4 idolatría, −3 fama).',
        };
      }
    } else if (pressStance === 'calm') {
      pressOutcome = {
        stance: pressStance, won: true,
        headline: `Mesura de crack: ${prev.name} evitó entrar en la chicana con ${nemesisStats.name}`,
        sub: 'Buen respaldo de la prensa internacional en el Balón de Oro (+2 pts).',
      };
    }
  }
  if (next.totalGoals >= 100 && !next.awards.some(a => a.name === 'Club de los 100 Goles')) {
    next.awards.push({ name: 'Club de los 100 Goles', year, description: `Hito histórico: ${next.totalGoals} goles oficiales.`, icon: '⚽' });
  }
  if (next.totalCleanSheets >= 50 && !next.awards.some(a => a.name === 'Muro Imbatible (50 Vallas Invictas)')) {
    next.awards.push({ name: 'Muro Imbatible (50 Vallas Invictas)', year, description: `${next.totalCleanSheets} partidos con el arco en cero.`, icon: '🛡️' });
  }

  // Club history
  let entry = next.clubHistory.find(h => h.clubId === next.currentClub.id);
  if (!entry) {
    entry = { clubId: next.currentClub.id, clubName: next.currentClub.name, seasons: 0, goals: 0, matches: 0, cleanSheets: 0, titles: 0, maxIdolatry: 0, leftAsRival: false };
    next.clubHistory.push(entry);
  }
  entry.seasons += 1;
  entry.matches += clubMatches;
  entry.goals += goalContribution;
  entry.cleanSheets += cleanSheetContribution;
  const parentEntry = next.clubHistory.find(h => h.clubId === previousClubRound?.clubId);
  if (parentEntry) {
    parentEntry.matches += previousClubRound.matches;
    parentEntry.goals += previousClubRound.goals;
    parentEntry.cleanSheets += previousClubRound.cleanSheets;
  }
  entry.titles += titles.length;
  entry.maxIdolatry = Math.max(entry.maxIdolatry, next.idolatry);

  // Retirement
  if (careerLimitReason(next)) {
    next.isRetired = true;
  }

  // Finals record & chronic injury sequelae
  const allFinals = finals || [...clubFinals, ...(ntFinal ? [ntFinal] : [])];
  const prevFr = prev.finalsRecord || { won: 0, lost: 0 };
  next.finalsRecord = {
    won: prevFr.won + allFinals.filter(f => f.won).length,
    lost: prevFr.lost + allFinals.filter(f => !f.won).length,
  };
  const clasicoWinsNow = (seasonData.keyMatches || []).filter(k => k.kind === 'clasico' && k.won).length;
  next.clasicosWon = (prev.clasicosWon || 0) + clasicoWinsNow;
  if (seasonData.injury?.type === 'grave' || seasonData.injury?.relapse) {
    next.chronicInjury = seasonData.injury.type === 'grave' ? 'Rodilla delicada' : 'Isquiotibial delicado';
  }

  next.bonusFinal = 0;
  next.nextSeasonMods = null; // last off-season's consequences are now served
  next.seasonBoosts = { finalBonus: false, specialConcentration: false, recoveryPhysio: false, secondCard: false, clubDonation: false, attributeTraining: false, campUsed: 0, teammateActionDone: false, tacticalTalk: false };
  next.trainingRewardsLeft = TRAINING_REWARDS_PER_SEASON;

  // Keep salary realistic after a promotion (promotion bonus in the contract)
  if (promotedToPrimera) {
    next.salary = Math.max(next.salary || 0, computeSalary(next.currentClub, overall));
  }

  // One more year of the contract is gone
  if (prev.contract) {
    next.contract = {
      ...prev.contract,
      salary: next.salary || prev.contract.salary,
      yearsLeft: Math.max(0, (prev.contract.yearsLeft ?? 1) - 1),
    };
  }

  next.seasonHistory = [...(prev.seasonHistory || []), {
    seasonNumber: next.seasonsPlayed,
    year,
    age: next.age,
    clubName: next.currentClub.name,
    clubLeague: next.currentClub.league,
    ovr: overall,
    matches: seasonData.matches,
    minutes: seasonData.minutes,
    scheduledMatches: (seasonData.firstHalfCondition?.load.schedule.league || 0) + (seasonData.condition?.load.schedule.league || 0),
    goals: seasonData.goals,
    assists: seasonData.assists,
    cleanSheets: seasonData.cleanSheets,
    trophiesCount: next.trophies.length,
    wonTitle: wonFinal || wonNationalFinal,
  }];

  const recap = {
    ...seasonData,
    freeTimeActivities,
    personalLife: {
      wellbeing: life.personalLife.wellbeing,
      adaptation: getLocalAdaptation(next, life.personalLife).score,
      burnout: life.burnout,
      recoveryEffect: life.recoveryEffect,
      therapyProtection,
    },
    year,
    passiveIncome,
    variableIncome,
    upkeep,
    residence: { name: residence.level.name, housing: residence.housing, familyCost: residence.familyCost, schooling: residence.schooling, total: residence.total },
    taxes,
    sponsorPayout,
    titleBonus,
    coinsEarned,
    idolatryGain,
    statChanges: changes,
    wonFinal,
    tournamentName,
    wonNationalFinal,
    nationalTournamentName,
    promotedToPrimera,
    titles,
    finalsPlayed: clubFinals,
    contractYearsLeft: next.contract?.yearsLeft ?? 0,
    servedMods: prev.nextSeasonMods?.labels || [],
    newAwards: next.awards.slice((prev.awards || []).length),
    ranking,
    nemesis: nemesisInfo,
    nemesisEvent,
    pressOutcome,
  };

  // Consequences of the key matches (derby, cup night, national team)
  let withKeys = next;
  (seasonData.keyMatches || []).forEach(r => {
    if (!r.clubId || r.clubId === prev.currentClub.id || r.kind === 'seleccion') {
      withKeys = applyEffects(withKeys, r.won ? r.stakes?.win : r.stakes?.lose);
    }
  });
  withKeys.seasonInProgress = null;
  withKeys.clasicosWon = (prev.clasicosWon || 0) + (seasonData.keyMatches || []).filter(r => r.kind === 'clasico' && r.won).length;
  withKeys.clasicosLost = (prev.clasicosLost || 0) + (seasonData.keyMatches || []).filter(r => r.kind === 'clasico' && !r.won).length;
  recap.idolatryAfterKeys = withKeys.idolatry;

  // National team career (status, shirt, punishment for skipping a tournament)
  const ntUpdate = updateNationalCareer(withKeys, {
    played: Boolean(seasonData.nationalTeam),
    declined: prev.seasonInProgress?.ntDecision === 'decline',
    overall,
  });
  withKeys.nationalTeam = ntUpdate.nationalTeam;
  if (withKeys.flags?.nationalShirt10 && seasonData.nationalTeam) withKeys.flags = { ...withKeys.flags, nationalShirt10: false };
  recap.ntMessages = ntUpdate.messages;

  let checked = withStatueCheck(withKeys);
  recap.earnedStatue = checked.hasStatue && !prev.hasStatue;

  // Club captaincy earned through tenure, leadership/command or idolatry
  const clubSeasonsNow = seasonsAtCurrentClub(checked);
  const canLead = (checked.stats?.liderazgo ?? 0) >= 75 || (checked.stats?.mando ?? 0) >= 75 || (checked.idolatry || 0) >= 70;
  if (!checked.isRetired && !checked.isClubCaptain && clubSeasonsNow >= 2 && canLead && (checked.managerRelationship ?? 65) >= 65) {
    checked = { ...checked, isClubCaptain: true };
    recap.earnedClubCaptaincy = true;
  }

  // ---- Career highlights of this season ----
  const at = { year, age: next.age };
  const clubName = checked.currentClub.name;
  (ntUpdate.messages || []).forEach(msg => {
    if (/Debutaste/.test(msg)) checked = addMoment(checked, { ...at, type: 'nt_debut', icon: '🎽', text: msg });
    if (/capitán/.test(msg)) checked = addMoment(checked, { ...at, type: 'captain', icon: '©️', text: msg.replace('¡', '').replace('!', '') });
  });
  const clubAtTitle = prev.currentClub.name;
  titles.forEach(t => {
    const type = t.kind === 'intercontinental' ? 'intercontinental' : t.kind === 'continental' ? 'continental' : t.kind === 'promotion' ? 'promotion' : 'title';
    if (t.kind === 'promotion') return; // promotion has its own moment below
    checked = addMoment(checked, { ...at, type, icon: KIND_ICON[t.kind] || '🏆', text: `Campeón de ${t.title} con ${clubAtTitle}` });
  });
  titleMatches.filter(k => !k.won && k.titleKind === 'intercontinental').forEach(k => {
    checked = addMoment(checked, { ...at, type: 'final_lost', icon: '🥈', text: `Perdiste la ${k.tournament} ante ${k.opponentName}` });
  });
  clubFinals.filter(f => !f.won).forEach(f => {
    checked = addMoment(checked, { ...at, type: 'final_lost', icon: '🥈', text: f.kind === 'league' ? `Se te escapó ${f.tournament} en la última fecha` : `Perdiste la final de ${f.tournament}${f.opponent ? ` ante ${f.opponent}` : ''}` });
  });
  if (nationalTournamentName && seasonData.nationalTeam) {
    const isWc = nationalTournamentName.includes('Mundo');
    const vsOpp = seasonData.nationalTeam.opponentName ? ` ante ${seasonData.nationalTeam.opponentName}` : '';
    checked = wonNationalFinal
      ? addMoment(checked, { ...at, type: isWc ? 'world_cup' : 'national_title', icon: isWc ? '🌍' : '🏆', text: `¡Campeón de ${nationalTournamentName} con ${seasonData.nationalTeam.nationalTeamName}${vsOpp}!` })
      : addMoment(checked, { ...at, type: 'final_lost', icon: '🥈', text: `Subcampeón de ${nationalTournamentName} con la Selección${vsOpp}` });
  }
  if (promotedToPrimera) checked = addMoment(checked, { ...at, type: 'promotion', icon: '🎖️', text: `Ascenso histórico con ${clubName}` });
  if (recap.earnedStatue) checked = addMoment(checked, { ...at, type: 'statue', icon: '🗽', text: `Inauguraron tu estatua en ${clubName}` });
  if (recap.earnedClubCaptaincy) checked = addMoment(checked, { ...at, type: 'captain', icon: '©️', text: `Te dieron la cinta de capitán en ${clubName}` });
  recap.newAwards.forEach(a => {
    if (/Balón de Oro/.test(a.name)) checked = addMoment(checked, { ...at, type: 'ballon', icon: '🌕', text: `Ganaste el ${a.name}` });
    else if (/Botín de Oro|Guante de Oro|Rey de las Asistencias/.test(a.name)) checked = addMoment(checked, { ...at, type: 'award', icon: a.icon, text: `${a.name}: ${a.description}` });
  });
  if (ranking.ballon.playerPos === 2 || ranking.ballon.playerPos === 3) {
    checked = addMoment(checked, { ...at, type: 'award', icon: '🌕', text: `Quedaste ${ranking.ballon.playerPos}° en el Balón de Oro, detrás de ${ranking.ballon.top[0].name}` });
  }
  if (nemesisEvent?.joinedPlayerClub) {
    checked = addMoment(checked, { ...at, type: 'nemesis', icon: '🤝', text: `¡Bombazo! Tu némesis ${nemesisEvent.nemesisName} fichó por ${nemesisEvent.toClubName} para jugar con vos` });
  } else if (nemesisEvent?.isArchRival) {
    checked = addMoment(checked, { ...at, type: 'nemesis', icon: '💣', text: `¡BOMBA! Tu némesis ${nemesisEvent.nemesisName} fichó por ${nemesisEvent.toClubName}` });
  }
  if (joinedPlayerClub) {
    checked = addMoment(checked, { ...at, type: 'teammate', icon: '🤝', text: `${joinedPlayerClub.name} (${joinedPlayerClub.ovr} OVR) se sumó a ${joinedPlayerClub.clubName}` });
  }
  if (nemesisInfo && ranking.ballon.top[0]?.rivalId === nemesisInfo.rivalId) {
    checked = addMoment(checked, { ...at, type: 'nemesis', icon: '😤', text: `Tu némesis ${nemesisInfo.name} ganó el Balón de Oro` });
  }
  const isGkPos = prev.position === 'arquero';
  if ((!isGkPos && seasonData.goals >= 30) || (isGkPos && seasonData.cleanSheets >= 20) || seasonData.assists >= 22) {
    const what = isGkPos ? `${seasonData.cleanSheets} vallas invictas` : seasonData.goals >= 30 ? `${seasonData.goals} goles` : `${seasonData.assists} asistencias`;
    checked = addMoment(checked, { ...at, type: 'record', icon: '🔥', text: `Temporada récord en ${clubName}: ${what}` });
  }
  (seasonData.keyMatches || []).filter(k => k.kind === 'clasico' && k.won).slice(0, 1).forEach(k => {
    if ((checked.clasicosWon || 0) === 1 || (checked.clasicosWon || 0) % 5 === 0) {
      checked = addMoment(checked, { ...at, type: 'clasico', icon: '🔥', text: `${k.title}: ganado (${checked.clasicosWon} en tu carrera)` });
    }
  });

  // ---- Promotions and relegations for every club (the world changes) ----
  const promoFinal = clubFinals.find(f => f.kind === 'promotion');
  checked.competitionWorld = competitionWorld;
  const { world, moves } = updateWorld(prev.world || {}, {
    playerLeague: prev.currentClub.league,
    playerTable: seasonData.leagueStanding?.fullTable || null,
    playerClubId: prev.currentClub.id,
    playerPromotion: promoFinal ? promoFinal.won : null,
    tables,
  });
  // Clubs grow and shrink: results, money, the board, history
  const evolved = evolveClubs(world, {
    playerTable: seasonData.leagueStanding?.fullTable || null,
    playerClubId: prev.currentClub.id,
    playerTitles: titles,
    moves,
  });
  setWorld(evolved.world);
  checked.world = evolved.world;
  recap.worldMoves = moves.map(mv => ({ ...mv, name: findClub(mv.clubId)?.name || '' }));
  recap.worldNews = relevantNews(evolved.news, { clubId: prev.currentClub.id, leagueId: prev.currentClub.league });
  if (relegated) {
    const secondTier = LEAGUES.find(l => l.secondTier && l.promotesTo === prev.currentClub.league);
    if (secondTier) {
      checked.currentClub = { ...checked.currentClub, league: secondTier.id };
      checked.relegationRelease = prev.currentClub.id; // you can leave for free this off-season
      checked = addMoment(checked, { ...at, type: 'relegation', icon: '⬇️', text: `Descenso con ${prev.currentClub.name} a ${secondTier.short}` });
    }
  } else if (checked.relegationRelease) {
    checked.relegationRelease = null;
  }
  // Your club's new level (it may have grown or shrunk this year)
  const freshClub = findClub(prev.currentClub.id);
  if (freshClub) {
    checked.currentClub = { ...checked.currentClub, reputation: freshClub.reputation, tier: freshClub.tier };
    recap.clubLevel = { from: prev.currentClub.reputation, to: freshClub.reputation };
  }
  const lockerRoom = evolveLockerRoom({
    teammates: prev.teammates, club: checked.currentClub, position: checked.position,
    overall: getPlayerOverall(checked), season: checked.seasonsPlayed, wonFinal: wonFinal || wonNationalFinal, relegated,
    goodSeason: (seasonData.leagueStanding?.position || 99) <= 4,
  });
  checked.teammates = lockerRoom.teammates;
  checked.lockerRoomChemistry = Math.max(0, checked.lockerRoomChemistry - lockerRoom.chemistryLoss);
  recap.lockerRoomChanges = lockerRoom.changes;
  recap.relegated = relegated;

  // Next season's international competition (table position or winning the cup)
  checked.qualifiedFor = qualifiedFor;
  recap.qualifiedFor = checked.qualifiedFor;

  // Title matches earned for next season (league + cup winners, continental champions...)
  checked.pendingSupercups = checked.isRetired ? [] : buildSupercups(prev.currentClub, titles, tables[prev.currentClub.league], checked.competitionWorld);
  recap.nextSupercups = checked.pendingSupercups;
  recap.titleMatches = titleMatches;

  // ---- Board objective ----
  if (seasonData.objective) {
    const effects = { dt: objectiveMet ? 8 : relegated ? -15 : -8 };
    checked = applyEffects(checked, effects);
    if (objectiveMet) checked.coins = (checked.coins || 0) + 3;
    recap.objective = { ...seasonData.objective, met: objectiveMet, effects };
  }

  // ---- Club and national-team records: beating the legends ----
  const records = checkRecords(checked);
  checked.recordsBroken = records.recordsBroken;
  records.fresh.forEach(r => {
    checked = addMoment(checked, { ...at, type: 'record', icon: '📜', text: r.text });
    if (r.scope === 'club') checked.idolatry = addIdolatry(checked.idolatry, 5);
    else checked.fame = Math.min(100, (checked.fame || 0) + 5);
  });
  recap.records = records.fresh.map(r => ({ text: r.text, scope: r.scope }));

  const veteran = reviewCareerAtSeasonEnd(checked);
  checked.veteranOutlook = veteran.outlook || null;
  recap.veteranOutlook = checked.veteranOutlook;
  if (veteran.reason) {
    checked.isRetired = true;
    checked.retirementReason = veteran.reason;
    checked.pendingSupercups = [];
    recap.nextSupercups = [];
  } else if (veteran.market) {
    checked.pendingOffers = veteran.market.offers;
    checked.pendingMarketFree = veteran.market.free;
    checked.pendingMarketReleased = Boolean(veteran.market.released);
    checked.pendingMarketPrecontract = Boolean(veteran.market.precontractArrival);
    checked.lastAgentSearchReport = getAgentSearchReport(checked, veteran.market);
  }

  // ---- The coach: the board may change him ----
  if (!checked.isRetired) {
    const roll = rollCoachChange(prev, { objectiveMet: recap.objective ? recap.objective.met : true, relegated });
    checked.coach = roll.coach;
    if (roll.changed) {
      const fit = coachFit(roll.coach, checked);
      const tFit = tacticalFit(roll.coach, checked);
      checked.managerRelationship = 60 + fit * 8 + tFit.fit * 4;
      recap.coachChange = {
        from: roll.previous.name,
        to: roll.coach.name,
        style: roll.coach.style,
        scheme: roll.coach.scheme,
        tacticalStyle: roll.coach.tacticalStyle,
        fit,
        tacticalFit: tFit.fit,
      };
    }
    recap.tactics = tacticalFit(checked.coach, checked);
  }

  // ---- Career challenge & Dynasty media pressure ----
  const currentGlory = computeGlory(checked).total;
  const ch = updateChallenge(prev, {
    titles,
    relegated,
    hasStatue: checked.hasStatue,
    gloryTotal: currentGlory,
    wonBallon: ranking.ballon.playerPos === 1,
  });
  checked.challenge = ch.challenge ?? checked.challenge ?? null;
  if (ch.event) {
    recap.challengeEvent = ch.event;
    if (ch.event.status === 'done') {
      const def = CHALLENGES[ch.challenge.id];
      checked.awards = [...(checked.awards || []), { name: `Desafío cumplido: ${def.title}`, year, description: ch.event.text, icon: def.icon }];
      checked = addMoment(checked, { ...at, type: 'challenge', icon: def.icon, text: ch.event.text });
    }
  }
  if (checked.dynasty && !checked.isRetired) {
    const quietSeason = seasonData.matches >= 12 && !wonFinal && !wonNationalFinal
      && (prev.position === 'arquero' ? seasonData.cleanSheets < 6 : seasonData.goals < 8 && seasonData.assists < 6);
    const strongSeason = wonFinal || wonNationalFinal
      || (prev.position === 'arquero' ? seasonData.cleanSheets >= 14 : seasonData.goals >= 20 || seasonData.assists >= 15);
    if (quietSeason) {
      checked = applyEffects(checked, { idolatria: -3, dt: -3 });
      recap.dynastyPressure = `La prensa compara cada error tuyo con la sombra de ${checked.dynasty.parentName}: la presión del apellido pesa (−3 idolatría, −3 DT).`;
    } else if (strongSeason) {
      checked = applyEffects(checked, { fama: 2 });
    }
  }

  // ---- Contract clauses (bonuses) and your agent's cut ----
  const payouts = contractPayouts(prev, seasonData, { qualified: Boolean(checked.qualifiedFor?.tier) });
  const agent = getAgent(prev);
  const fee = agentFee(prev, (seasonData.earnings || 0) + payouts.total);
  checked.money = Math.max(0, (checked.money || 0) + payouts.total - fee);
  recap.contractBonus = payouts;
  recap.agentFee = fee;
  recap.agentName = agent.short;
  // A media-hungry agent stirs things up
  if (!checked.isRetired && agent.drama && Math.random() < agent.drama) {
    checked.idolatry = Math.max(0, (checked.idolatry || 0) - 4);
    checked.fame = Math.min(100, (checked.fame || 0) + 3);
    recap.agentDrama = `${agent.name} filtró a la prensa que te querés ir de ${prev.currentClub.name}: la hinchada se enojó (−4 idolatría), pero tu nombre está en todos lados (+3 fama).`;
  }

  // ---- Market value (it moves with how you played) ----
  const value = marketValue(checked);
  const history = prev.marketValueHistory || [];
  const before = history.length ? history[history.length - 1].value : marketValue(prev);
  checked.marketValueHistory = [...history, { year, value }].slice(-40);
  recap.marketValue = { value, before };

  // ---- Unlockable career traits ----
  const traitEval = evaluateTraitUnlocks(checked);
  checked.traits = traitEval.traits;
  traitEval.unlocked.forEach(tr => {
    checked = addMoment(checked, { ...at, type: 'trait', icon: tr.icon, text: `Rasgo desbloqueado: ${tr.name}` });
  });
  recap.unlockedTraits = traitEval.unlocked;

  if (checked.isRetired) {
    checked = addMoment(checked, { ...at, type: 'retire', icon: '👋', text: `Colgaste los botines a los ${checked.age} años en ${clubName}` });
  }

  // ---- Press feed: 3 newspaper headlines per season ----
  recap.pressHeadlines = generatePressHeadlines(prev, checked, seasonData, recap);
  const newHeadlines = recap.pressHeadlines.filter(headline => !headline.storyId);
  checked.pressFeed = [...(prev.pressFeed || []), ...newHeadlines.map(h => ({ ...h, year }))].slice(-9);

  checked.lastRecap = recap;
  return { next: checked, recap };
}
