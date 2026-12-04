import { describe, expect, it } from 'vitest';
import {
  SPONSORS,
  SPONSOR_SECTORS,
  STORE_ITEMS,
  evaluateSponsorPayout,
  getSponsorAffinity,
  canSignSponsor,
  sponsorFixedPay,
  sponsorGoalBonusPay,
} from '../../data/store';
import { createInitialPlayer, generateTransferOffers, getInjuryRisk, simulateSeasonMatches } from '../career';
import { finalizeSeasonState } from '../season';

describe('Tiered sponsors, double-edged store items, and OVR-scaled club offers', () => {
  it('unlocks escalating sponsors with OVR/fame and applies breach penalties on missed high-tier goals', () => {
    expect(SPONSORS.length).toBeGreaterThanOrEqual(7);
    const crypto = SPONSORS.find(s => s.id === 'cripto_exchange');
    expect(crypto.minOvr).toBe(82);

    const p = createInitialPlayer({ name: 'Cracks', position: 'delantero' });
    const failedYear = evaluateSponsorPayout({ ...p, sponsor: 'cripto_exchange', fame: 70 }, {
      goals: 12, assists: 2, cleanSheets: 0, matches: 24, reachedFinal: false,
      leagueStanding: { position: 8 },
    }, { titles: [] });

    expect(failedYear.met).toBe(false);
    expect(failedYear.penalty).toBe(250000);
    expect(failedYear.famePenalty).toBe(-4);
    expect(failedYear.idolatryPenalty).toBe(-3);

    const metYear = evaluateSponsorPayout({ ...p, sponsor: 'gigante_tecnologico', fame: 90 }, {
      goals: 28, assists: 6, cleanSheets: 0, matches: 36, reachedFinal: true,
      leagueStanding: { position: 1 },
    }, { titles: [{ kind: 'continental', tier: 'main' }] });
    expect(metYear.met).toBe(true);
    expect(metYear.penalty).toBe(0);
    expect(metYear.total).toBeGreaterThan(2500000);

    const withCrypto = { ...p, fame: 70, sponsor: 'cripto_exchange' };
    const sim = { ...simulateSeasonMatches(withCrypto), finals: [], reachedFinal: false };
    const { next, recap } = finalizeSeasonState(withCrypto, sim, { finals: [] });
    expect(recap.sponsorPayout.id).toBe('cripto_exchange');
    expect(next.sponsor).toBeNull();
  });

  it('includes double-edged store items that worsen injury risk or team/persona metrics', () => {
    const base = createInitialPlayer({ position: 'delantero' });
    const risky = STORE_ITEMS.find(i => i.id === 'suplemento_dudoso');
    expect(risky.warning).toBeTruthy();
    expect(risky.downsideEffects.resistencia).toBeLessThan(0);

    const normalRisk = getInjuryRisk(base);
    const dopedRisk = getInjuryRisk({ ...base, lifestyle: ['suplemento_dudoso', 'palco_vip_nocturno'] });
    expect(dopedRisk).toBeGreaterThan(normalRisk);
  });

  it('scales transfer club opportunities up at elite OVR and tags golden cage / turbulent offers', () => {
    const rookie = createInitialPlayer({ initialClubId: 1001, age: 18 });
    const elite = {
      ...rookie,
      age: 25,
      fame: 92,
      stats: { definicion: 91, potencia: 90, gambeta: 91, resistencia: 88, pegada: 89, liderazgo: 88 },
    };
    const rookieCount = generateTransferOffers(rookie).filter(o => !o.isRenewal && !o.isRival).length;
    const eliteOffers = generateTransferOffers(elite).filter(o => !o.isRenewal && !o.isRival);
    expect(eliteOffers.length).toBeGreaterThanOrEqual(rookieCount);

    const moneyDriven = generateTransferOffers({ ...elite, agentDirective: 'money' });
    const golden = moneyDriven.find(o => o.tradeoff?.type === 'golden_cage');
    expect(golden).toBeTruthy();
  });

  it('supports multiple sponsors in distinct sectors and scales unlock + payout by public image', () => {
    const base = createInitialPlayer({ name: 'Crack', position: 'delantero' });
    const familyStar = {
      ...base,
      fame: 40,
      persona: 65,
      personalLife: { ...base.personalLife, partner: 'Estable', child: true, roots: true },
      stats: { ...base.stats, definicion: 82, potencia: 80, gambeta: 82, resistencia: 80, pegada: 81, liderazgo: 82 },
    };
    const homeBrand = SPONSORS.find(s => s.id === 'supermercado_hogar');
    const neutralFamily = { ...familyStar, persona: 0, personalLife: { ...base.personalLife, partner: null, child: false } };
    const homeAff = getSponsorAffinity(homeBrand, familyStar);
    expect(homeAff.payMult).toBeGreaterThan(1.3);
    expect(homeAff.fameDiscount).toBeGreaterThanOrEqual(8);
    expect(homeAff.requiredFame).toBeLessThan(homeBrand.minFame);
    expect(sponsorFixedPay(homeBrand, 40, familyStar)).toBeGreaterThan(sponsorFixedPay(homeBrand, 40, neutralFamily));
    expect(canSignSponsor(homeBrand, familyStar).ok).toBe(true);
    // Neutral profile cannot sign at fame 40 (needs 50), whereas familyStar unlocked it via affinity discount
    expect(canSignSponsor(homeBrand, neutralFamily).ok).toBe(false);

    const fitnessLab = SPONSORS.find(s => s.id === 'suplementacion_fitness');
    const crProfile = {
      ...base,
      fame: 42,
      persona: 18,
      lifestyle: ['preparador_elite'],
      stats: { ...base.stats, definicion: 85, potencia: 86, gambeta: 80, resistencia: 88, pegada: 84, liderazgo: 80 },
    };
    const crAff = getSponsorAffinity(fitnessLab, crProfile);
    expect(crAff.payMult).toBeGreaterThan(1.25);
    expect(crAff.fameDiscount).toBeGreaterThanOrEqual(8);
    expect(sponsorFixedPay(fitnessLab, 42, crProfile)).toBeGreaterThan(sponsorFixedPay(fitnessLab, 42, neutralFamily));
    expect(canSignSponsor(fitnessLab, crProfile).ok).toBe(true);

    const villain = { ...base, fame: 55, persona: -55 };
    expect(canSignSponsor(homeBrand, villain).ok).toBe(false);
    const betBrand = SPONSORS.find(s => s.id === 'casa_apuestas');
    expect(getSponsorAffinity(betBrand, villain).payMult).toBeGreaterThan(1.2);

    // One sponsor per sector allowed; signing two in same sector blocked
    const withSport = { ...familyStar, fame: 50, sponsors: ['marca_deportiva'], sponsor: 'marca_deportiva' };
    expect(canSignSponsor(fitnessLab, withSport).ok).toBe(false);
    expect(canSignSponsor(homeBrand, withSport).ok).toBe(true);

    const withTwo = { ...familyStar, fame: 50, sponsors: ['marca_deportiva', 'supermercado_hogar'], sponsor: 'marca_deportiva' };
    const multiPayout = evaluateSponsorPayout(withTwo, {
      goals: 16, assists: 10, cleanSheets: 0, matches: 30, reachedFinal: false,
      leagueStanding: { position: 2 },
    });
    expect(multiPayout.items.length).toBe(2);
    expect(multiPayout.total).toBeGreaterThan(multiPayout.items[0].total);

    const sim = { ...simulateSeasonMatches(withTwo), finals: [], reachedFinal: false };
    const { next, recap } = finalizeSeasonState(withTwo, sim, { finals: [] });
    expect(recap.sponsorPayout.items.length).toBe(2);
    expect(next.sponsors).toEqual([]);
    expect(next.sponsor).toBeNull();
  });

  it('provides 4 options per sponsor sector and supports contract negotiation clauses', () => {
    Object.keys(SPONSOR_SECTORS).forEach(sectorId => {
      expect(SPONSORS.filter(s => s.sector === sectorId).length).toBe(4);
    });
    const base = createInitialPlayer({ name: 'Negociador', position: 'delantero' });
    const sp = SPONSORS.find(s => s.id === 'botines_signature');
    expect(sp).toBeTruthy();

    const safeFixed = sponsorFixedPay(sp, 80, base, 'fijo_seguro');
    const stdFixed = sponsorFixedPay(sp, 80, base, 'balanceado');
    const riskyFixed = sponsorFixedPay(sp, 80, base, 'todo_o_nada');
    expect(safeFixed).toBeGreaterThan(stdFixed);
    expect(riskyFixed).toBeLessThan(stdFixed);

    const safeBonus = sponsorGoalBonusPay(sp, base, 'fijo_seguro');
    const stdBonus = sponsorGoalBonusPay(sp, base, 'balanceado');
    const riskyBonus = sponsorGoalBonusPay(sp, base, 'todo_o_nada');
    expect(safeBonus).toBeLessThan(stdBonus);
    expect(riskyBonus).toBeGreaterThan(stdBonus);
  });
});
