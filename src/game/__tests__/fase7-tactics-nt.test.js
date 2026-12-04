import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  COACH_SCHEMES,
  TACTICAL_STYLES,
  getCoach,
  getTacticalRole,
  getAvailableTacticalRoles,
  changeTacticalRole,
  tacticalFit,
  requestTacticalTalk,
} from '../coach';
import { createInitialPlayer, normalizePlayer, simulateSeasonMatches, updateNationalCareer } from '../career';
import { simulateQualifyingWindow, simulateWorldCupQualifiers } from '../competitions';
import { finalizeSeasonState } from '../season';

afterEach(() => vi.restoreAllMocks());

describe('Fase 7: Táctica de DT, reconversión de rol y Eliminatorias reales', () => {
  it('assigns scheme + tactical philosophy to coaches and supports role conversion + tactical talks', () => {
    const p = createInitialPlayer({ position: 'enganche', name: 'Tomás Paz', initialClubId: 5001 });
    const norm = normalizePlayer(p);
    const coach = getCoach(norm);

    expect(COACH_SCHEMES).toContain(coach.scheme);
    expect(TACTICAL_STYLES[coach.tacticalStyle]).toBeTruthy();

    const fit = tacticalFit(coach, norm);
    expect(fit.prodMult).toBeGreaterThanOrEqual(0.9);
    expect(fit.prodMult).toBeLessThanOrEqual(1.13);

    // Organizador unlocks by age (>= 26) or high liderazgo
    const youngRoles = getAvailableTacticalRoles(norm);
    const youngOrg = youngRoles.find(r => r.id === 'organizador');
    expect(youngOrg.available).toBe(false);

    const vet = { ...norm, age: 30, offseasonStep: null, stats: { ...norm.stats, liderazgo: 82 } };
    const vetOrg = getAvailableTacticalRoles(vet).find(r => r.id === 'organizador');
    expect(vetOrg.available).toBe(true);

    const converted = changeTacticalRole(vet, 'organizador');
    expect(getTacticalRole(converted).id).toBe('organizador');

    const talk = requestTacticalTalk(vet, 'adapt');
    expect(talk.ok).toBe(true);
    expect(talk.next.seasonBoosts.tacticalTalk).toBe('adapt');
    expect(talk.next.managerRelationship).toBeGreaterThan(vet.managerRelationship);
    // Cannot repeat tactical talk in same season
    expect(requestTacticalTalk(talk.next, 'freedom')).toBeNull();
  });

  it('accumulates real World Cup qualifying windows and feeds World Cup entry + captaincy', () => {
    // Window 1 (season 1) accumulates 4 matches without finalizing World Cup ticket yet
    const w1 = simulateQualifyingWindow({
      countryId: 'ar',
      overall: 86,
      seasonsPlayed: 1,
      rng: () => 0.12,
    });
    expect(w1.cycleWorldCupSeason).toBe(4);
    expect(w1.qualified).toBeNull();
    expect(w1.table.find(r => r.isPlayer).pj).toBe(4);

    // Window 2 (season 3) closes the cycle cleanly
    const w2 = simulateQualifyingWindow({
      countryId: 'ar',
      overall: 88,
      seasonsPlayed: 3,
      prevCampaign: w1,
      rng: () => 0.12,
    });
    expect(w2.cycleWorldCupSeason).toBe(4);
    expect(w2.qualified).toBe(true);
    expect(w2.status).toBe('qualified');
    expect(w2.table.find(r => r.isPlayer).pj).toBe(8);

    // World Cup qualifier check honors accumulated qualifying campaign directly
    const wcCheck = simulateWorldCupQualifiers({
      countryId: 'ar',
      overall: 88,
      prevCampaign: w2,
      seasonsPlayed: 4,
    });
    expect(wcCheck.fromCampaign).toBe(true);
    expect(wcCheck.qualified).toBe(true);

    // Captaincy unlocks realistically for established leaders without a hard age-33 cutoff
    vi.spyOn(Math, 'random').mockReturnValue(0.2);
    const baseStar = createInitialPlayer({ country: 'ar', position: 'delantero', initialClubId: 5001 });
    const ntReady = {
      ...baseStar,
      age: 34,
      fame: 82,
      isClubCaptain: true,
      stats: { ...baseStar.stats, definicion: 90, potencia: 86, gambeta: 88, resistencia: 85, pegada: 84, liderazgo: 86 },
      nationalTeamStats: { calledUp: true, matches: 35, goals: 18, assists: 5, cleanSheets: 0, titles: 0 },
      nationalTeam: { status: 'regular', shirt: 9, declined: 0, skipNext: false },
    };
    const ntRes = updateNationalCareer(ntReady, { played: true, declined: false, overall: 87 });
    expect(ntRes.nationalTeam.status).toBe('captain');
  });

  it('persists qualifiersCampaign during odd seasons and shows FIFA travel fatigue for overseas players', () => {
    const base = {
      ...createInitialPlayer({ country: 'ar', position: 'delantero', initialClubId: 5001 }), // Argentina in LaLiga (EU)
      age: 24,
      seasonsPlayed: 1,
      fame: 70,
    };
    base.stats = { definicion: 88, potencia: 85, gambeta: 86, resistencia: 84, pegada: 83, liderazgo: 82 };
    const sim = simulateSeasonMatches(base);
    expect(sim.nationalTeam?.qualifiersCampaign).toBeTruthy();
    expect(sim.nationalTeam.travelWear).toBe(3);

    const { next, recap } = finalizeSeasonState(base, sim, { finals: [] });
    expect(next.qualifiersCampaign?.cycleWorldCupSeason).toBe(4);
    expect(recap.tactics).toBeTruthy();
  });
});
