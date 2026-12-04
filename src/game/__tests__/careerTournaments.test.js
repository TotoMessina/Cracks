import { describe, it, expect } from 'vitest';
import {
  createInitialPlayer,
  simulateFirstHalf,
  simulateSecondHalf,
} from '../career';
import {
  advanceCareerTournamentKnockout,
  createCareerContinentalTournament,
  createCareerNationalTournament,
  playCareerTournamentGroupMatch,
  startContinentalSecondHalf,
  toContinentalCompetitionResult,
  toNationalActivityResult,
} from '../careerTournaments';

describe('career tournaments phased gameplay (half 1 & half 2)', () => {
  it('runs European 36-club Swiss League over 8 matches (top 8 direct R16, 9-16 home R32, 17-24 away R32, 25-36 out)', () => {
    const madrid = createInitialPlayer({ initialClubId: 5001, position: 'delantero' });
    Object.keys(madrid.stats).forEach(k => { madrid.stats[k] = 88; });

    let tourney = createCareerContinentalTournament(madrid, () => 0.2);
    expect(tourney).toBeTruthy();
    expect(tourney.tournamentName).toBe('UEFA Champions League');
    expect(tourney.format).toBe('swiss_36');
    expect(tourney.stage).toBe('group');
    expect(tourney.groupTeams).toHaveLength(36);
    expect(tourney.groupSchedule).toHaveLength(8);
    expect(tourney.groupSchedule.filter(f => f.isHome)).toHaveLength(4);

    // 1st half: 8 Swiss League matchdays
    for (let i = 0; i < 8; i++) {
      tourney = playCareerTournamentGroupMatch(
        tourney,
        madrid,
        { playedKeyPlay: true, wonKeyPlay: true },
        () => 0.3,
      );
    }
    expect(tourney.stage).toBe('waiting_half2');
    expect(tourney.groupPosition).toBeLessThanOrEqual(8);
    expect(tourney.groupTeams.every(t => t.pj === 8)).toBe(true);

    const firstHalf = simulateFirstHalf(madrid);

    // 2nd half: direct R16 for top 8 -> Quarter -> Semi -> Final
    tourney = startContinentalSecondHalf(tourney);
    expect(tourney.stage).toBe('r16');

    while (['r32', 'r16', 'quarter', 'semi'].includes(tourney.stage)) {
      tourney = advanceCareerTournamentKnockout(tourney, madrid, true, () => 0.3);
    }
    expect(tourney.stage).toBe('final_ready');
    expect(tourney.final?.opponent).toBeTruthy();

    const contResult = toContinentalCompetitionResult(tourney, madrid.currentClub);
    expect(contResult.group.advanced).toBe(true);
    expect(contResult.final?.opponent).toBe(tourney.final.opponent);

    const secondHalf = simulateSecondHalf(madrid, firstHalf, {
      interactiveSemis: true,
      competitionResults: { continental: contResult },
    });
    expect(secondHalf.finals.some(f => f.kind === 'continental')).toBe(true);
  });

  it('handles EU 9-16 (home R32), 17-24 (away R32), and 25-36 (eliminated) placement brackets cleanly', () => {
    const city = createInitialPlayer({ initialClubId: 5004 });
    const base = createCareerContinentalTournament(city, () => 0.25);

    const buildAtRank = (targetPos) => {
      const sorted = base.groupTeams.map((t, idx) => ({
        ...t,
        isUser: idx === targetPos - 1,
        pj: 7,
        pts: 40 - idx,
        gf: 12,
        ga: 5,
      }));
      const me = sorted[targetPos - 1];
      const opp = sorted.find(t => !t.isUser);
      const state = {
        ...base,
        userTeam: me,
        groupTeams: sorted,
        matchday: 7,
        groupSchedule: base.groupSchedule.slice(0, 7).concat([{ opponent: opp, isHome: true }]),
      };
      // Force tiebreak / position near target cleanly by giving desired outcome
      return { state, sorted };
    };

    // Place 11th -> home R32; place 20th -> away R32; place 32nd -> eliminated
    const { state: s11 } = buildAtRank(11);
    const fin11 = playCareerTournamentGroupMatch(s11, city, { playedKeyPlay: false }, () => 0.5);
    expect(fin11.stage).toBe('waiting_half2');
    expect(fin11.playoffAdvantage).toBe('home');
    expect(startContinentalSecondHalf(fin11).stage).toBe('r32');

    const { state: s20 } = buildAtRank(20);
    const fin20 = playCareerTournamentGroupMatch(s20, city, { playedKeyPlay: false }, () => 0.5);
    expect(fin20.stage).toBe('waiting_half2');
    expect(fin20.playoffAdvantage).toBe('away');
    expect(startContinentalSecondHalf(fin20).stage).toBe('r32');

    const { state: s32 } = buildAtRank(32);
    const fin32 = playCareerTournamentGroupMatch(s32, city, { playedKeyPlay: true, wonKeyPlay: false }, () => 0.99);
    expect(fin32.stage).toBe('eliminated');
    expect(toContinentalCompetitionResult(fin32, city.currentClub).group.advanced).toBe(false);
  });

  it('plays South American Copa Libertadores in 4-club home-and-away groups (6 matches) across 1st and 2nd half', () => {
    const boca = createInitialPlayer({ initialClubId: 451 });
    let tourney = createCareerContinentalTournament(boca, () => 0.4);
    expect(tourney.tournamentName).toBe('Copa Libertadores de América');
    expect(tourney.format).toBe('double_group_4');
    expect(tourney.groupTeams).toHaveLength(4);
    expect(tourney.groupSchedule).toHaveLength(6);

    for (let i = 0; i < 6; i++) {
      tourney = playCareerTournamentGroupMatch(
        tourney,
        boca,
        { playedKeyPlay: true, wonKeyPlay: true },
        () => 0.3,
      );
    }
    expect(tourney.stage).toBe('waiting_half2');
    expect(tourney.groupTeams.every(t => t.pj === 6)).toBe(true);
    const startedKo = startContinentalSecondHalf(tourney);
    expect(['r16', 'quarter', 'semi']).toContain(startedKo.stage);
  });

  it('plays Mundial step-by-step (qualifiers -> groups -> Octavos -> Cuartos -> Semifinal -> Final)', () => {
    const star = createInitialPlayer({ country: 'ar', seasonsPlayed: 0 });
    Object.keys(star.stats).forEach(k => { star.stats[k] = 86; });

    let wc = createCareerNationalTournament(star, () => 0.1);
    expect(wc).toBeTruthy();
    expect(wc.qualified).toBe(true);
    expect(wc.stage).toBe('group');
    expect(wc.knockoutRounds).toEqual(['r16', 'quarter', 'semi']);

    for (let i = 0; i < 3; i++) {
      wc = playCareerTournamentGroupMatch(wc, star, { playedKeyPlay: true, wonKeyPlay: true }, () => 0.2);
    }
    expect(wc.stage).toBe('r16');

    wc = advanceCareerTournamentKnockout(wc, star, true, () => 0.2);
    expect(wc.stage).toBe('quarter');

    wc = advanceCareerTournamentKnockout(wc, star, true, () => 0.2);
    expect(wc.stage).toBe('semi');

    wc = advanceCareerTournamentKnockout(wc, star, true, () => 0.2);
    expect(wc.stage).toBe('final_ready');

    const ntActivity = toNationalActivityResult(wc, star);
    expect(ntActivity.qualified).toBe(true);
    expect(ntActivity.reachedFinal).toBe(true);
    expect(ntActivity.knockoutLog).toHaveLength(3);
    expect(ntActivity.groupTable).toHaveLength(4);
  });

  it('respects failed World Cup qualifiers and supports Copa América / Eurocopa format', () => {
    const peru = createInitialPlayer({ country: 'pe' });
    const missedWc = createCareerNationalTournament(peru, () => 0.99);
    expect(missedWc.stage).toBe('eliminated_qualifiers');
    expect(missedWc.qualified).toBe(false);
    const missedActivity = toNationalActivityResult(missedWc, peru);
    expect(missedActivity.qualified).toBe(false);
    expect(missedActivity.reachedFinal).toBe(false);
    expect(missedActivity.reached).toBe('Eliminatorias (no clasificó)');

    const argCopa = { ...createInitialPlayer({ country: 'ar' }), seasonsPlayed: 2 };
    Object.keys(argCopa.stats).forEach(k => { argCopa.stats[k] = 85; });
    let copa = createCareerNationalTournament(argCopa, () => 0.15);
    expect(copa.isWorldCup).toBe(false);
    expect(copa.knockoutRounds).toEqual(['quarter', 'semi']);
    for (let i = 0; i < 3; i++) {
      copa = playCareerTournamentGroupMatch(copa, argCopa, { playedKeyPlay: true, wonKeyPlay: true }, () => 0.2);
    }
    expect(copa.stage).toBe('quarter');
  });
});
