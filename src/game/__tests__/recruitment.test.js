import { describe, expect, it, vi } from 'vitest';
import { createInitialPlayer, generateOffseasonMarket, generateTransferOffers, getSquadRole, makeContract, simulateFirstHalf, simulateSecondHalf } from '../career';

function playerWithLevel(level, initialClubId = 451) {
  const player = createInitialPlayer({ initialClubId, position: 'delantero' });
  return {
    ...player, age: 26, fame: 60,
    stats: Object.fromEntries(Object.keys(player.stats).map(stat => [stat, level])),
  };
}

describe('playing time and recruitment', () => {
  it('can win a starting spot and play more minutes after a strong first round', () => {
    const p = playerWithLevel(77);
    const player = { ...p, teammates: p.teammates.map(t => t.kind === 'competidor' ? { ...t, ovr: 86 } : t) };
    vi.spyOn(Math, 'random').mockReturnValue(0.35);
    const first = simulateFirstHalf(player, { injury: null });
    expect(first.squadRole.tier).toBe('rotation');
    const productive = { ...first, matches: 10, minutes: 650, goals: 9, assists: 3 };
    const quiet = { ...productive, goals: 0, assists: 0 };
    const good = simulateSecondHalf(player, productive, { injury: null });
    const bad = simulateSecondHalf(player, quiet, { injury: null });
    expect(good.squadRole.tier).toBe('starter');
    expect(good.roundProduction.minutes).toBeGreaterThan(bad.roundProduction.minutes);
  });

  it('uses the actual positional competitor and skips judgments on effectively absent players', () => {
    const p = playerWithLevel(77);
    const competitor = p.teammates.find(t => t.kind === 'competidor');
    const withOvr = ovr => ({ ...p, teammates: [{ ...competitor, ovr }] });
    const first = getSquadRole(withOvr(86));
    const afterInjury = getSquadRole(withOvr(86), { round: { clubId: p.currentClub.id, matches: 0, minutes: 0, injury: {} } });
    expect(afterInjury.factor).toBe(first.factor);
    expect(getSquadRole(withOvr(73)).factor).toBeGreaterThan(first.factor);
  });

  it('screens out an unaffordable transfer fee but still offers affordable free moves with roles', () => {
    const player = playerWithLevel(88, 1001);
    player.contract = { ...makeContract(player.salary, 3), yearsLeft: 1, releaseClause: 10 ** 10 };
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const market = generateOffseasonMarket(player);
    expect(market.offers.some(offer => offer.paysClause)).toBe(false);
    const freeMoves = market.offers.filter(offer => offer.isPrecontract);
    expect(freeMoves.length).toBeGreaterThan(0);
    expect(freeMoves.every(offer => offer.role.clubId === offer.club.id && offer.role.description)).toBe(true);
  });

  it('only gets a derby rival offer when the negotiation opens and the player fits', () => {
    const player = playerWithLevel(92);
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const rival = generateTransferOffers(player).find(offer => offer.isRival);
    expect(rival?.role.tier).toBe('starter');
    random.mockReturnValue(0.99);
    expect(generateTransferOffers(player).some(offer => offer.isRival)).toBe(false);
  });
});