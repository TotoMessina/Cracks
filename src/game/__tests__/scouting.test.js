import { describe, it, expect } from 'vitest';
import { createInitialPlayer } from '../career';
import { evaluateClubOffer, getAgentScoutingProfile } from '../scouting';
import { findClub } from '../../data/clubs';

describe('transfer offer scouting and agent accuracy', () => {
  it('ranks agent accuracy tiers cleanly (super > agencia > local friend > foreign friend > solo)', () => {
    const madrid = findClub(5001);
    const boca = findClub(451);
    const base = createInitialPlayer({ initialClubId: 1001 }); // Argentina

    const solo = getAgentScoutingProfile({ ...base, modifiers: ['solo_agent'] }, madrid);
    const amigoForeign = getAgentScoutingProfile({ ...base, agent: 'amigo' }, madrid);
    const amigoLocal = getAgentScoutingProfile({ ...base, agent: 'amigo' }, boca);
    const agencia = getAgentScoutingProfile({ ...base, agent: 'agencia' }, madrid);
    const superAgent = getAgentScoutingProfile({ ...base, agent: 'super' }, madrid);

    expect(superAgent.confidencePct).toBeGreaterThan(agencia.confidencePct);
    expect(agencia.confidencePct).toBeGreaterThan(amigoLocal.confidencePct);
    expect(amigoLocal.confidencePct).toBeGreaterThan(amigoForeign.confidencePct);
    expect(amigoForeign.confidencePct).toBeGreaterThan(solo.confidencePct);
    expect(superAgent.marginPct).toBeLessThan(solo.marginPct);
  });

  it('evaluates club titles, economy, growth/decline outlook, and generational clubmates', () => {
    const madrid = findClub(5001);
    const smallBottom = findClub(1001);
    const p = createInitialPlayer({ initialClubId: 451, position: 'delantero' });
    p.agent = 'super';
    Object.keys(p.stats).forEach(k => { p.stats[k] = 85; });
    p.rivals[0] = { ...p.rivals[0], clubId: madrid.id, retired: false, ovr: 89 };

    const madridReport = evaluateClubOffer(p, { club: madrid, salary: 5000000 });
    expect(madridReport.titles.continentalCup).toBe('UEFA Champions League');
    expect(madridReport.titles.domesticCup).toBe('Copa del Rey');
    expect(madridReport.economy.id).toBe('solid');
    expect(madridReport.projection.grow + madridReport.projection.stable + madridReport.projection.decline).toBe(100);
    expect(madridReport.sporting.rivalsAtClub.some(r => r.id === p.rivals[0].id)).toBe(true);

    const smallReport = evaluateClubOffer(p, { club: smallBottom, salary: 120000 });
    expect(madridReport.economy.id).not.toBe(smallReport.economy.id);
    expect(smallReport.projection.grow + smallReport.projection.stable + smallReport.projection.decline).toBe(100);
  });

  it('makes projections strictly match truth under Superagente while noisy under low-tier agents', () => {
    const city = findClub(5004);
    const playerBase = createInitialPlayer({ initialClubId: 451 });

    const superReport = evaluateClubOffer({ ...playerBase, agent: 'super' }, { club: city });
    const diffSuper = Math.abs(superReport.projection.grow - superReport.truth.trend.grow);
    expect(diffSuper).toBeLessThanOrEqual(2);

    const soloReport = evaluateClubOffer({ ...playerBase, modifiers: ['solo_agent'] }, { club: city });
    expect(soloReport.agentProfile.marginPct).toBeGreaterThanOrEqual(20);
    expect(soloReport.projection.grow + soloReport.projection.stable + soloReport.projection.decline).toBe(100);
  });
});
