import { describe, expect, it, vi } from 'vitest';
import { CLUBS, getClubById } from '../../data/clubs';
import { normalizeAgentSearch } from '../agents';
import { getClubSchemeFit } from '../coach';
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

  it('blocks or penalizes transfers when the target club scheme excludes the player position/role across all positions', () => {
    // Check all 4 positions find incompatible schemes deterministically
    const cases = [
      { position: 'delantero', role: 'nueve_area', compatibleRole: 'falso_nueve' },
      { position: 'enganche', role: 'enganche_clasico', compatibleRole: 'organizador' },
      { position: 'defensor', role: 'libero_salida', compatibleRole: 'central_clasico' },
      { position: 'arquero', role: 'arquero_atajador', compatibleRole: 'arquero_libero' },
    ];

    cases.forEach(({ position, role, compatibleRole }) => {
      const base = createInitialPlayer({ initialClubId: 451, position });
      const player = {
        ...base,
        age: 24,
        fame: 55,
        tacticalRole: role,
        stats: Object.fromEntries(Object.keys(base.stats).map(key => [key, 78])),
      };
      const mismatchedClub = CLUBS.find(c =>
        c.id !== player.currentClub.id
        && !(player.currentClub.rivals || []).includes(c.id)
        && c.reputation >= 76
        && c.reputation <= 82
        && getClubSchemeFit(player, c).fit === -1,
      );
      expect(mismatchedClub).toBeTruthy();

      const targeted = { ...player, agentSearch: { clubId: mismatchedClub.id } };
      const offers = generateTransferOffers(targeted).filter(o => !o.isRenewal && !o.isRival);
      expect(offers.some(o => o.club.id === mismatchedClub.id)).toBe(false);
      const report = getAgentSearchReport(targeted, { free: true, offers });
      expect(report.matched).toBe(0);
      expect(report.text).toContain(getClubSchemeFit(player, mismatchedClub).scheme);

      // Adapting tactical role into what the scheme wants unlocks the club immediately
      const adaptedOffers = generateTransferOffers({ ...targeted, tacticalRole: compatibleRole }).filter(o => !o.isRenewal && !o.isRival);
      expect(adaptedOffers.some(o => o.club.id === mismatchedClub.id)).toBe(true);

      // Or being a clear superstar (+5 above club reputation) overcomes the scheme lock with warning
      const superstar = {
        ...targeted,
        fame: 85,
        stats: Object.fromEntries(Object.keys(base.stats).map(key => [key, mismatchedClub.reputation + 8])),
      };
      const starOffers = generateTransferOffers(superstar).filter(o => !o.isRenewal && !o.isRival);
      const starOffer = starOffers.find(o => o.club.id === mismatchedClub.id);
      expect(starOffer).toBeTruthy();
      expect(starOffer.schemeFit.fit).toBe(-1);
    });
  });
});
