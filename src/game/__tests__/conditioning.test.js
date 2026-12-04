import { describe, expect, it, vi } from 'vitest';
import { createInitialPlayer, getInjuryRisk, refreshSeasonCondition, simulateFirstHalf, simulateSecondHalf } from '../career';
import { advanceMedicalPlan } from '../conditioning';
import { finalizeSeasonState } from '../season';

const emptyCalendar = { cup: null, continental: null, national: null };

function starter(initialClubId = 451) {
  const p = createInitialPlayer({ initialClubId });
  return { ...p, age: 26, stats: Object.fromEntries(Object.keys(p.stats).map(stat => [stat, 86])) };
}

function cupsFor(player) {
  const id = player.currentClub.id;
  const tie = { clubIds: [id, id + 1], winnerId: id };
  return {
    cup: { name: 'Copa local', rounds: [{ name: 'Cuartos', ties: [tie] }, { name: 'Semifinal', ties: [tie] }] },
    continental: {
      name: 'Copa internacional', tier: 'main',
      group: { matches: Array.from({ length: 6 }, () => ({ home: id, away: id + 1 })) },
      rounds: [{ name: 'Octavos', ties: [tie] }, { name: 'Cuartos', ties: [tie] }],
    },
    national: { matches: 6, goals: 2, assists: 1, cleanSheets: 0 },
  };
}

describe('physical load', () => {
  it('adds cup and national minutes to the same league schedule and raises fatigue and injury risk', () => {
    const p = starter();
    vi.spyOn(Math, 'random').mockReturnValue(0.35);
    const first = simulateFirstHalf(p, { injury: null });
    const league = simulateSecondHalf(p, first, { injury: null, competitionResults: emptyCalendar });
    const loaded = simulateSecondHalf(p, first, { injury: null, competitionResults: cupsFor(p) });
    expect(loaded.condition.load.byCompetition.league).toBe(league.condition.load.byCompetition.league);
    expect(loaded.condition.load.schedule.cup).toBe(2);
    expect(loaded.condition.load.schedule.continental + first.condition.load.schedule.continental).toBe(8);
    expect(loaded.condition.load.byCompetition.national).toBe(540);
    expect(loaded.condition.fatigue).toBeGreaterThan(league.condition.fatigue);
    expect(loaded.endEnergy).toBeLessThan(league.endEnergy);
    expect(getInjuryRisk(p, { condition: loaded.condition })).toBeGreaterThan(getInjuryRisk(p, { condition: league.condition }));
  });

  it('trades playing time for energy when the player rotates in the second round', () => {
    const p = starter();
    vi.spyOn(Math, 'random').mockReturnValue(0.35);
    const first = simulateFirstHalf(p, { injury: null });
    const options = { injury: null, competitionResults: cupsFor(p) };
    const resting = simulateSecondHalf({ ...p, workload: 'rotacion' }, first, options);
    const pressing = simulateSecondHalf({ ...p, workload: 'total' }, first, options);
    expect(resting.condition.load.totalMinutes).toBeLessThan(pressing.condition.load.totalMinutes);
    expect(resting.endEnergy).toBeGreaterThan(pressing.endEnergy);
    expect(resting.condition.fatigue).toBeLessThan(pressing.condition.fatigue);
  });

  it('counts a newly reached final once, even if conditioning is refreshed again', () => {
    const p = starter();
    vi.spyOn(Math, 'random').mockReturnValue(0.35);
    const first = simulateFirstHalf(p, { injury: null });
    const result = simulateSecondHalf(p, first, { injury: null, competitionResults: cupsFor(p) });
    const cup = result.competitions.cup;
    const advanced = { ...result, competitions: { ...result.competitions, cup: {
      ...cup, rounds: [...cup.rounds, { name: 'Final', ties: [{ clubIds: [p.currentClub.id, 5004] }] }],
    } } };
    const updated = refreshSeasonCondition(p, advanced);
    expect(updated.condition.load.schedule.cup).toBe(3);
    expect(updated.condition.load.byCompetition.cup).toBeGreaterThan(result.condition.load.byCompetition.cup);
    expect(refreshSeasonCondition(p, updated).condition).toEqual(updated.condition);
  });
});

describe('return to play', () => {
  it('continues a serious injury across the break before giving an outfielder limited minutes', () => {
    const p = starter(5001);
    vi.spyOn(Math, 'random').mockReturnValue(0.35);
    const healthy = simulateFirstHalf(p, { injury: null });
    const injury = { type: 'grave', missedMatches: healthy.scheduledMatches + 3 };
    const injured = simulateFirstHalf(p, { injury });
    expect(injured.matches).toBe(0);
    expect(injured.recovery).toEqual({ out: 3, ramp: 6 });
    const returning = simulateSecondHalf(p, injured, { competitionResults: emptyCalendar });
    const { roundProduction: round } = returning;
    expect(round.medicallyMissed).toBe(3);
    expect(round.limitedAppearances).toBe(6);
    expect(round.minutes).toBeLessThan(round.matches * returning.squadRole.minutesPerAppearance);
    expect(returning.recovery).toBeNull();
  });

  it('rotates a recovering goalkeeper between games and keeps a late injury in the next save', () => {
    expect(advanceMedicalPlan({ out: 0, ramp: 6 }, 19, 6, 90, 'arquero')).toMatchObject({
      matches: 3, minutes: 270, recovery: null,
    });
    const p = starter(5001);
    vi.spyOn(Math, 'random').mockReturnValue(0.35);
    const first = simulateFirstHalf(p, { injury: null });
    const injury = { type: 'grave', missedMatches: first.scheduledMatches + 8 };
    const second = simulateSecondHalf(p, first, { injury, competitionResults: emptyCalendar });
    const { next } = finalizeSeasonState(p, second);
    expect(next.recovery).toEqual({ out: 5, ramp: 6 });
    expect(next.fatigue).toBeLessThanOrEqual(second.condition.fatigue);
  });
});