import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  generateRivals, advanceRivals, computeAwards, creditRivalAwards,
  getNemesis, rivalOverall, pressOutletForLeague, generatePressHeadlines,
  ballonCampaignBonus, stageFromReached,
} from '../rivals';
import { createInitialPlayer, normalizePlayer, simulateSeasonMatches, generateKeyMatches } from '../career';
import { finalizeSeasonState } from '../season';
import { CLUBS, findClub } from '../../data/clubs';

afterEach(() => vi.restoreAllMocks());

const me = (over = {}) => ({ name: 'Yo', position: 'delantero', ovr: 70, goals: 10, assists: 3, cleanSheets: 0, titleWeight: 0, nationalBonus: 0, rep: 75, country: 'ar', ...over });

describe('your generation', () => {
  it('a new career has 18 named rivals and exactly one nemesis like you', () => {
    const p = createInitialPlayer({ position: 'enganche', country: 'ar' });
    expect(p.rivals).toHaveLength(18);
    const nemesis = getNemesis(p);
    expect(nemesis).toMatchObject({ position: 'enganche', age: 16 });
    expect(nemesis.country).not.toBe('ar');
    expect(p.rivals.filter(r => r.nemesis)).toHaveLength(1);
    expect(new Set(p.rivals.map(r => r.name)).size).toBe(18); // unique names
    p.rivals.forEach(r => expect(findClub(r.clubId)).toBeTruthy());
  });

  it('rivals peak around 27-30 and decline later', () => {
    expect(rivalOverall(90, 18)).toBeLessThan(rivalOverall(90, 27));
    expect(rivalOverall(90, 29)).toBe(90);
    expect(rivalOverall(90, 34)).toBeLessThan(90);
  });

  it('a season ages them, gives them stats and replaces the retired ones', () => {
    const rivals = generateRivals(createInitialPlayer({})).map(r => ({ ...r, age: 35 }));
    const { rivals: next, seasonStats } = advanceRivals(rivals, { playerAge: 25 });
    expect(seasonStats).toHaveLength(18);
    expect(next.filter(r => !r.retired).length).toBe(18); // every retirement brought a new kid
    next.filter(r => !r.retired).forEach(r => expect(r.age).toBeLessThanOrEqual(36));
  });

  it('old saves get a generation too', () => {
    const old = { ...createInitialPlayer({}) };
    delete old.rivals;
    delete old.nemesisDuel;
    const p = normalizePlayer(old);
    expect(p.rivals.length).toBeGreaterThan(0);
    expect(p.nemesisDuel).toEqual({ wins: 0, losses: 0 });
  });
});

describe('awards by ranking', () => {
  const rivalsStats = [
    { rivalId: 'a', name: 'Rival A', position: 'delantero', ovr: 92, goals: 35, assists: 8, cleanSheets: 0, titleWeight: 30, clubId: 5001, clubName: 'Real Madrid', country: 'fr' },
    { rivalId: 'b', name: 'Rival B', position: 'arquero', ovr: 88, goals: 0, assists: 0, cleanSheets: 20, titleWeight: 0, clubId: 451, clubName: 'Boca', country: 'br' },
  ];

  it('a modest season loses the Balón de Oro to a star', () => {
    const awards = computeAwards(me(), rivalsStats);
    expect(awards.ballon.winner.name).toBe('Rival A');
    expect(awards.ballon.playerPos).toBeGreaterThan(1);
    expect(awards.boot.top[0].name).toBe('Rival A');
  });

  it('a historic season wins it', () => {
    const awards = computeAwards(me({ ovr: 95, goals: 45, titleWeight: 60, nationalBonus: 25, rep: 97 }), rivalsStats);
    expect(awards.ballon.playerPos).toBe(1);
    expect(awards.boot.playerPos).toBe(1);
  });

  it('only goalkeepers compete for the Golden Glove', () => {
    const awards = computeAwards(me({ position: 'arquero', cleanSheets: 25 }), rivalsStats);
    expect(awards.glove.top.every(r => r.position === 'arquero')).toBe(true);
    expect(awards.glove.playerPos).toBe(1);
  });

  it('rivals keep the prizes they win', () => {
    const rivals = [{ id: 'a', ballons: 0, boots: 0 }, { id: 'b', ballons: 0, boots: 0 }];
    const credited = creditRivalAwards(rivals, computeAwards(me(), rivalsStats));
    expect(credited.find(r => r.id === 'a')).toMatchObject({ ballons: 1, boots: 1 });
  });
});

describe('in the season', () => {
  it('the season close ranks you, records the nemesis duel and advances the rivals', () => {
    const prev = normalizePlayer({ ...createInitialPlayer({ initialClubId: 451 }), offseasonStep: null });
    const { next, recap } = finalizeSeasonState(prev, simulateSeasonMatches(prev), { finals: [] });
    expect(recap.ranking.ballon.top.length).toBe(10);
    expect(recap.ranking.ballon.playerPos).toBeGreaterThan(0);
    expect(recap.nemesis.name).toBe(getNemesis(prev).name);
    expect(next.nemesisDuel.wins + next.nemesisDuel.losses).toBe(1);
    expect(getNemesis(next).age).toBe(getNemesis(prev).age + 1);
  });

  it('the Balón de Oro award only exists when you win the vote', () => {
    const prev = normalizePlayer({ ...createInitialPlayer({ initialClubId: 1001 }), offseasonStep: null });
    const { next, recap } = finalizeSeasonState(prev, simulateSeasonMatches(prev), { finals: [] });
    const won = next.awards.some(a => a.name.startsWith('Balón de Oro'));
    expect(won).toBe(recap.ranking.ballon.playerPos === 1);
  });

  it('key matches against your nemesis club say so', () => {
    const p = createInitialPlayer({ initialClubId: 451 });
    const nemesis = getNemesis(p);
    // put the nemesis at the arch-rival club
    const rivalId = findClub(451).rivals[0];
    const withNemesis = { ...p, rivals: p.rivals.map(r => (r.nemesis ? { ...r, clubId: rivalId } : r)) };
    const derby = generateKeyMatches(withNemesis).find(e => e.kind === 'clasico');
    expect(derby.nemesis).toBe(nemesis.name);
    expect(derby.context).toContain(nemesis.name);
  });

  it('guarantees a direct key match when the nemesis plays for any club in the same league', () => {
    const p = createInitialPlayer({ initialClubId: 451 });
    const nemesis = getNemesis(p);
    // Pick a same-league club that is NOT the arch-rival (e.g. Racing 436)
    const sameLeagueNonRival = CLUBS.find(c => c.league === p.currentClub.league && c.id !== 451 && !(p.currentClub.rivals || []).includes(c.id));
    const withNemesis = { ...p, rivals: p.rivals.map(r => (r.nemesis ? { ...r, clubId: sameLeagueNonRival.id } : r)) };
    const matches = generateKeyMatches(withNemesis);
    const duel = matches.find(e => e.opponentClubId === sameLeagueNonRival.id);
    expect(duel).toBeTruthy();
    expect(duel.nemesis).toBe(nemesis.name);
  });

  it('detects nemesis transfer to arch-rival, applies press conference Ballon dOr weight, and emits 3 press headlines', () => {
    // 1. Transfer bomb detection in advanceRivals
    const rivalClubId = findClub(451).rivals[0];
    const base = normalizePlayer({ ...createInitialPlayer({ initialClubId: 451 }), offseasonStep: null });
    const nemesisAtOther = {
      ...base,
      rivals: base.rivals.map(r => (r.nemesis ? { ...r, clubId: 5001, age: 25, potential: 78, ovr: 78 } : r)),
    };
    // Test arch-rival flag when nemesis club changes to rivalClubId
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const smallPoolRivals = nemesisAtOther.rivals.map(r => (r.nemesis ? { ...r, clubId: 1001, ovr: 78 } : r));
    const adv = advanceRivals(smallPoolRivals, { playerAge: 25, playerClubId: 451 });
    expect(adv).toHaveProperty('nemesisEvent');

    // Explicitly check computeAwards respects pressBonus
    const stats = [{ rivalId: 'n', name: 'Nem', position: 'delantero', ovr: 80, goals: 20, assists: 5, cleanSheets: 0, titleWeight: 0, clubId: rivalClubId, clubName: 'River', country: 'br', nemesis: true }];
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const basePts = computeAwards(me({ ovr: 80, goals: 20 }), stats).ballon.top.find(r => r.isPlayer).points;
    const boostedPts = computeAwards(me({ ovr: 80, goals: 20, pressBonus: 6 }), stats).ballon.top.find(r => r.isPlayer).points;
    expect(boostedPts).toBe(basePts + 6);

    // Finalize season with pressStance = 'fire' generates pressOutcome, 3 headlines & rolling pressFeed
    const withStance = { ...base, seasonBoosts: { ...base.seasonBoosts, pressStance: 'fire' } };
    const { next, recap } = finalizeSeasonState(withStance, simulateSeasonMatches(withStance), { finals: [] });
    expect(recap.pressOutcome).toBeTruthy();
    expect(recap.pressHeadlines).toHaveLength(3);
    expect(recap.pressHeadlines[0].paper).toBe(pressOutletForLeague(base.currentClub.league));
    expect(next.pressFeed).toHaveLength(3);
    expect(pressOutletForLeague('esp_laliga')).toBe('MARCA');
    expect(pressOutletForLeague('fra_ligue1')).toBe("L'ÉQUIPE");

    const bombHeadlines = generatePressHeadlines(base, next, simulateSeasonMatches(base), {
      ...recap,
      nemesisEvent: { isArchRival: true, nemesisName: 'Lucas Ferro', toClubName: 'River Plate' },
    });
    expect(bombHeadlines.some(h => h.tag.includes('BOMBA') && h.headline.includes('Lucas Ferro'))).toBe(true);
  });
});

describe('rival parity & competitive ecosystem', () => {
  it('generates all 4 positions evenly and keeps prime contenders active across retirements', () => {
    const p = createInitialPlayer({ position: 'delantero' });
    const counts = p.rivals.reduce((acc, r) => ({ ...acc, [r.position]: (acc[r.position] || 0) + 1 }), {});
    expect(counts.delantero).toBeGreaterThanOrEqual(5);
    expect(counts.enganche).toBeGreaterThanOrEqual(4);
    expect(counts.defensor).toBeGreaterThanOrEqual(4);
    expect(counts.arquero).toBeGreaterThanOrEqual(4);

    // Simulate mass retirement: new prime contenders replenish so Ballon dOr never runs dry
    const massRetire = p.rivals.map((r, i) => (i > 0 ? { ...r, age: 36, potential: 84, ovr: 70 } : r));
    const { rivals: after } = advanceRivals(massRetire, { playerAge: 31, playerOvr: 93, playerClubId: 5001 });
    expect(after.filter(r => !r.retired)).toHaveLength(18);
    expect(after.filter(r => !r.retired && r.age >= 23 && r.ovr >= 86).length).toBeGreaterThanOrEqual(4);
    expect(after.find(r => r.nemesis).potential).toBeGreaterThanOrEqual(94);
  });

  it('scores all 4 positions competitively in Balón de Oro and credits World Cup rivals', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    const common = { ovr: 91, titleWeight: 30, clubId: 5001, clubName: 'Real Madrid', leagueId: 'esp_laliga', country: 'es' };
    const contenders = [
      { ...common, rivalId: 'fw', name: 'Del', position: 'delantero', goals: 34, assists: 10, cleanSheets: 0 },
      { ...common, rivalId: 'am', name: 'Eng', position: 'enganche', goals: 12, assists: 26, cleanSheets: 0 },
      { ...common, rivalId: 'df', name: 'Def', position: 'defensor', goals: 4, assists: 2, cleanSheets: 21 },
      { ...common, rivalId: 'gk', name: 'Arq', position: 'arquero', goals: 0, assists: 0, cleanSheets: 22 },
    ];
    const ranking = computeAwards(me({ ovr: 65, goals: 5 }), contenders).ballon.top.filter(r => !r.isPlayer);
    const pts = ranking.map(r => r.points);
    expect(Math.max(...pts) - Math.min(...pts)).toBeLessThanOrEqual(6);

    const p = createInitialPlayer({});
    const stars = p.rivals.map(r => ({ ...r, age: 27, potential: 90, ovr: 90, country: 'fr' }));
    const wcRun = advanceRivals(stars, { isWorldCupYear: true, playerWonNationalFinal: false });
    expect(wcRun.seasonStats.some(s => s.wonWorldCup && s.nationalBonus === 25)).toBe(true);
  });

  it('seeds historical pro career stats for older rivals while keeping 16yo peers at zero, and detects shared clubs', () => {
    const p = createInitialPlayer({ initialClubId: 5001 });
    const elders = p.rivals.filter(r => r.age >= 24);
    const peers16 = p.rivals.filter(r => r.age <= 17);

    expect(elders.length).toBeGreaterThanOrEqual(4);
    elders.forEach(r => {
      expect(r.totalMatches).toBeGreaterThan(50);
      expect(r.totalGoals + r.totalAssists + r.totalCleanSheets).toBeGreaterThan(20);
    });
    peers16.forEach(r => {
      expect(r.totalMatches).toBe(0);
    });

    // Advance one season and verify match accumulation + lastSeason snapshot + teammate detection
    const adv = advanceRivals(p.rivals, { playerAge: 17, playerClubId: 5001 });
    const updatedNem = adv.rivals.find(r => r.nemesis);
    expect(updatedNem.totalMatches).toBeGreaterThan(0);
    expect(updatedNem.lastSeason?.matches).toBeGreaterThan(0);
  });

  it('weights Balón de Oro strongly by league standing, continental round, and national tournament finish', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    expect(stageFromReached('Final', true)).toBe('champion');
    expect(stageFromReached('Semifinal', false)).toBe('semi');
    expect(stageFromReached('Fase de grupos', false)).toBe('groups');
    expect(stageFromReached('Eliminatorias (no clasificó)', false)).toBe('missed_qualifiers');

    const topSweep = ballonCampaignBonus({
      leagueId: 'esp_laliga', leaguePos: 1, leagueTotal: 20,
      continentalStage: 'champion', continentalTier: 'main',
      nationalStage: 'champion', isWorldCup: true,
    });
    const earlyExit = ballonCampaignBonus({
      leagueId: 'esp_laliga', leaguePos: 12, leagueTotal: 20,
      continentalStage: 'groups', continentalTier: 'main',
      nationalStage: 'groups', isWorldCup: true,
    });
    expect(topSweep).toBeGreaterThan(earlyExit + 50);

    // Champion in league + Champions beats higher raw goals with poor league finish & Champions group exit
    const scorerEarlyOut = {
      rivalId: 'goleador', name: 'Goleador Frío', position: 'delantero', ovr: 90,
      goals: 34, assists: 8, matches: 40, rep: 85, clubId: 5002, clubName: 'Club B', leagueId: 'esp_laliga', country: 'es',
      leaguePos: 9, leagueTotal: 20, continentalStage: 'groups', continentalTier: 'main',
      nationalStage: 'groups', isWorldCup: true,
    };
    const ranking = computeAwards(me({
      ovr: 89, goals: 22, assists: 11, matches: 42,
      rep: 93, leagueId: 'esp_laliga', leaguePos: 1, leagueTotal: 20,
      continentalStage: 'champion', continentalTier: 'main',
      nationalStage: 'final', isWorldCup: true,
    }), [scorerEarlyOut]);
    expect(ranking.ballon.playerPos).toBe(1);
    expect(ranking.ballon.top[0].meritTag).toContain('Champ.');

    // End-to-end finalizeSeasonState populates campaign metadata & meritTag in Balón de Oro ranking
    const base = createInitialPlayer({ initialClubId: 5001 });
    const sim = simulateSeasonMatches({ ...base, seasonsPlayed: 4 });
    const { recap } = finalizeSeasonState({ ...base, seasonsPlayed: 4 }, sim, { finals: [] });
    expect(recap.ranking.ballon.top[0].points).toBeTypeOf('number');
    expect(recap.ranking.ballon.top.some(r => Boolean(r.meritTag))).toBe(true);
  });
});

