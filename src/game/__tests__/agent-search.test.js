import { describe, expect, it, vi } from 'vitest';
import { getClubById } from '../../data/clubs';
import { normalizeAgentSearch } from '../agents';
import { createInitialPlayer, generateOffseasonMarket, generateTransferOffers, getAgentSearchReport, makeContract, normalizePlayer } from '../career';

function establishedPlayer() {
  const p = createInitialPlayer({ initialClubId: 451 });
  return { ...p, age: 25, fame: 48, stats: Object.fromEntries(Object.keys(p.stats).map(key => [key, 85])) };
}

describe('targeted agent searches', () => {
  it('prioritizes a valid exact club even when the player is willing to step down', () => {
    const club = getClubById(1001);
    const player = normalizePlayer({ ...establishedPlayer(), agentSearch: { clubId: String(club.id), priority: 'minutes' } });
    const eligible = generateTransferOffers(player).filter(offer => !offer.isRenewal && !offer.isRival);
    expect(player.agentSearch).toEqual({ clubId: club.id, leagueId: null, priority: 'minutes' });
    expect(eligible[0]).toMatchObject({ club: { id: club.id }, agentTarget: true });
    expect(getAgentSearchReport(player, { offers: eligible })).toMatchObject({ matched: 1 });
  });

  it('combines a league with the playing-time priority', () => {
    const club = getClubById(1001);
    const player = { ...establishedPlayer(), agentSearch: { leagueId: club.league, priority: 'minutes' } };
    const eligible = generateTransferOffers(player).filter(offer => !offer.isRenewal && !offer.isRival);
    expect(eligible.length).toBeGreaterThan(1);
    expect(eligible.every(offer => offer.club.league === club.league && offer.agentTarget)).toBe(true);
    expect(eligible[0].role.factor).toBeGreaterThanOrEqual(eligible[1].role.factor);
  });

  it('reports an unaffordable target and preserves the contract budget gate', () => {
    const club = getClubById(1001);
    const player = {
      ...establishedPlayer(), agentSearch: { clubId: club.id },
      contract: { ...makeContract(800000, 3), releaseClause: 10000000000 },
    };
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const market = generateOffseasonMarket(player);
    expect(market?.offers.some(offer => offer.agentTarget) || false).toBe(false);
    expect(getAgentSearchReport(player, market)).toMatchObject({ matched: 0, text: expect.stringContaining('presupuesto') });
  });

  it('keeps the scope valid and respects the no-agent challenge', () => {
    const p = establishedPlayer();
    const club = getClubById(1001);
    expect(normalizeAgentSearch({ clubId: -20, leagueId: 'a_missing_league', priority: 'unknown' })).toBeNull();
    const solo = { ...p, modifiers: ['solo_agent'], agentSearch: { clubId: club.id } };
    expect(generateTransferOffers(solo).every(offer => !offer.agentTarget)).toBe(true);
    expect(getAgentSearchReport(solo, null)).toBeNull();
  });
});
