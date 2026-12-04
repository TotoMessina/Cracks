import { describe, expect, it, vi } from 'vitest';
import { applySeasonDevelopment, createInitialPlayer, generateOffseasonMarket, marketRating, makeContract, reviewCareerAtSeasonEnd, simulateSeasonMatches } from '../career';
import { finalizeSeasonState } from '../season';

const fullSeason = { matches: 32, minutes: 2600, scheduledMatches: 38, goals: 22, assists: 8, cleanSheets: 16 };
const littleFootball = { matches: 4, minutes: 180, scheduledMatches: 38, goals: 0, assists: 0, cleanSheets: 0 };

function veteran(position, age, level) {
  const p = createInitialPlayer({ position, initialClubId: 451 });
  return { ...p, age, stats: Object.fromEntries(Object.keys(p.stats).map(stat => [stat, level])) };
}

describe('positional aging', () => {
  it('lets a veteran scorer improve finishing as power drops and preserves a keeper’s reflexes longer', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const striker = applySeasonDevelopment(veteran('delantero', 33, 78), fullSeason);
    const defender = applySeasonDevelopment(veteran('defensor', 33, 78), fullSeason);
    const keeper = applySeasonDevelopment(veteran('arquero', 33, 78), fullSeason);
    expect(striker.changes).toMatchObject({ potencia: -2, definicion: 1 });
    expect(defender.changes).toMatchObject({ cruce: -1, marca: 1 });
    expect(keeper.stats.reflejos).toBe(78);
    expect(keeper.changes.mando).toBe(1);
    expect(marketRating(veteran('arquero', 37, 78))).toBeGreaterThan(marketRating(veteran('delantero', 37, 78)));
  });

  it('keeps an active keeper with a contract past age 38', () => {
    const p = { ...veteran('arquero', 38, 86), contract: makeContract(160000, 3) };
    const season = { ...simulateSeasonMatches(p), ...fullSeason };
    const { next, recap } = finalizeSeasonState(p, season);
    expect(next).toMatchObject({ age: 39, isRetired: false });
    expect(recap.veteranOutlook).toMatchObject({ status: 'contract' });
  });

  it('retires after persistent low fitness and little playing time despite a live contract', () => {
    const p = {
      ...veteran('delantero', 37, 50), chronicInjury: 'Rodilla delicada',
      contract: makeContract(160000, 2), seasonHistory: [littleFootball, littleFootball],
    };
    expect(reviewCareerAtSeasonEnd(p).reason).toBe('fitness');
    expect(reviewCareerAtSeasonEnd({ ...p, seasonHistory: [fullSeason, littleFootball] }).reason).toBeUndefined();
  });

  it('keeps an actual veteran market on the save and retires a free player if nothing comes in', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.62);
    const p = { ...veteran('arquero', 39, 86), contract: makeContract(160000, 1) };
    const playing = finalizeSeasonState(p, { ...simulateSeasonMatches(p), ...fullSeason }).next;
    expect(playing.veteranOutlook).toMatchObject({ status: 'offers' });
    expect(generateOffseasonMarket(playing).offers).toBe(playing.pendingOffers);

    const free = {
      ...veteran('delantero', 39, 61), contract: { yearsLeft: 0 }, salary: 900000000,
      managerRelationship: 40, seasonHistory: [littleFootball],
    };
    expect(reviewCareerAtSeasonEnd(free).reason).toBe('market');
  });
});
