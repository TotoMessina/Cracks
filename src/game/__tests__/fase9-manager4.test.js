import { describe, expect, it } from 'vitest';
import {
  applyManagerSeason,
  createManager,
  evaluateClubFinances,
  generateNationalOffers,
  leaveNationalTeam,
  loanOutProspect,
  promoteAcademyProspect,
  sellManagerPlayer,
  signNationalTeam,
  simulateManagerSeason,
} from '../manager';

describe('Fase 9: Modo DT 4.0 — Inferiores, Finanzas y Selecciones Nacionales', () => {
  it('promotes and loans out youth academy prospects with +3..+5 OVR growth on return', () => {
    const dt = createManager({ name: 'DT Pro', clubId: 451 });
    expect(dt.academyProspects).toHaveLength(3);

    const firstId = dt.academyProspects[0].id;
    const promoted = promoteAcademyProspect(dt, firstId);
    expect(promoted.ok).toBe(true);
    expect(promoted.manager.bench.some(b => b.id === firstId)).toBe(true);
    expect(promoted.manager.academyProspects).toHaveLength(2);

    const second = promoted.manager.academyProspects[0];
    const loaned = loanOutProspect(promoted.manager, second.id);
    expect(loaned.ok).toBe(true);
    expect(loaned.manager.loanedOut).toHaveLength(1);
    expect(loaned.manager.loanedOut[0].loanClub).toBeTruthy();

    const sim = simulateManagerSeason(loaned.manager);
    const nextSeason = applyManagerSeason(loaned.manager, sim);
    expect(nextSeason.loanedOut).toHaveLength(0);
    const returned = nextSeason.academyProspects.find(p => p.id === second.id);
    expect(returned).toBeTruthy();
    expect(returned.ovr).toBeGreaterThanOrEqual(second.ovr + 3);
    expect(returned.age).toBe(second.age + 1);
  });

  it('tracks club wage bill and settles 20% future resale clauses cleanly', () => {
    const dt = createManager({ name: 'DT Finanzas', clubId: 5001 });
    const finances = evaluateClubFinances(dt);
    expect(finances.wageBill).toBeGreaterThan(0);
    expect(finances.revenue).toBeGreaterThan(0);

    const offer = dt.saleOffers[0];
    expect(offer).toBeTruthy();

    const sold = sellManagerPlayer(dt, offer.id, { withResaleClause: true });
    expect(sold.ok).toBe(true);
    expect(sold.withResaleClause).toBe(true);
    expect(sold.amount).toBeLessThan(offer.amount);
    expect(sold.manager.resaleClauses).toHaveLength(1);
    expect(evaluateClubFinances(sold.manager).resaleCount).toBe(1);

    const sim = simulateManagerSeason(sold.manager);
    const after = applyManagerSeason(sold.manager, sim);
    expect(after.resaleClauses).toHaveLength(0);
  });

  it('unlocks National Team offers at high prestige and simulates international campaigns', () => {
    const dt = createManager({ name: 'DT Campeón', clubId: 5001, legacy: { fame: 95, coachingCourse: true } });
    const ntOffers = generateNationalOffers(dt, 84);
    expect(ntOffers.length).toBeGreaterThanOrEqual(1);

    const withNt = signNationalTeam(dt, ntOffers[0].countryId);
    expect(withNt.nationalTeam?.countryId).toBe(ntOffers[0].countryId);

    // Season 0 is World Cup year -> runs national tournament simulation in manager career
    const sim = simulateManagerSeason(withNt);
    expect(sim.national).toBeTruthy();
    expect(sim.national.tournamentName).toContain('Copa del Mundo');

    const resigned = leaveNationalTeam(withNt);
    expect(resigned.nationalTeam).toBeNull();
  });
});
