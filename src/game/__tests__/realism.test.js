import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createInitialPlayer,
  getNationalTeamOvr,
  getNationalCallUpThreshold,
  checkNationalTeamCallUp,
  getClubPlayingTimeHint,
  simulateSeasonMatches,
  applySeasonDevelopment,
  canWinterLoan,
  generateWinterLoanOffers,
  getLeagueTierProfile,
  getAdaptationFactor,
  generateTransferOffers,
  europeanAgentOffer,
} from '../career';
import { simulateWorldCupQualifiers, simulateNationalTournament } from '../competitions';
import { ballonLeagueProfile, computeAwards, titleParticipationFactor } from '../rivals';
import { TOP_FIVE_LEAGUES } from '../challenges';
import { findClub } from '../../data/clubs';

afterEach(() => vi.restoreAllMocks());

describe('national team realism by country and age', () => {
  it('ranks powerhouse national teams higher than smaller ones', () => {
    expect(getNationalTeamOvr('ar')).toBeGreaterThan(getNationalTeamOvr('uy'));
    expect(getNationalTeamOvr('uy')).toBeGreaterThan(getNationalTeamOvr('pe'));
    expect(getNationalCallUpThreshold('ar', { age: 16 })).toBeGreaterThan(
      getNationalCallUpThreshold('pe', { age: 16 }),
    );
    expect(getNationalCallUpThreshold('ar', { age: 16 })).toBeGreaterThan(
      getNationalCallUpThreshold('ar', { age: 23 }),
    );
  });

  it('blocks 16-year-old wonderkids (~71 OVR) from big national teams while letting them debut for smaller ones', () => {
    const kidArg = createInitialPlayer({ country: 'ar', archetype: 'pibe_maravilla' });
    const kidFra = createInitialPlayer({ country: 'fr', archetype: 'pibe_maravilla' });
    const kidCol = createInitialPlayer({ country: 'co', archetype: 'pibe_maravilla' });
    const kidPer = createInitialPlayer({ country: 'pe', archetype: 'pibe_maravilla' });
    const kidChi = createInitialPlayer({ country: 'cl', archetype: 'pibe_maravilla' });

    expect(checkNationalTeamCallUp(kidArg)).toBe(false);
    expect(checkNationalTeamCallUp(kidFra)).toBe(false);
    expect(checkNationalTeamCallUp(kidCol)).toBe(false);
    expect(checkNationalTeamCallUp(kidPer)).toBe(true);
    expect(checkNationalTeamCallUp(kidChi)).toBe(true);
  });

  it('calls up a 16-year-old generational prodigy (82 OVR) even for top nations', () => {
    const monster = createInitialPlayer({ country: 'ar' });
    monster.stats = { definicion: 84, potencia: 82, gambeta: 82, resistencia: 80 };
    expect(checkNationalTeamCallUp(monster)).toBe(true);
  });
});

describe('youth playing time realism across club tiers and coach styles', () => {
  it('benches an unproven 16-year-old at a European giant with a veterans coach, while small/youth-friendly clubs play them', () => {
    const realMadrid = findClub(5001);
    const chacarita = findClub(1001);

    const madridKid = createInitialPlayer({ initialClubId: realMadrid.id });
    madridKid.coach = { clubId: realMadrid.id, name: 'DT Veterano', style: 'veteranos', since: 0 };

    const chacaKid = createInitialPlayer({ initialClubId: chacarita.id });
    chacaKid.coach = { clubId: chacarita.id, name: 'DT Formador', style: 'pibes', since: 0 };

    const madridHint = getClubPlayingTimeHint(madridKid);
    const chacaHint = getClubPlayingTimeHint(chacaKid);

    expect(madridHint.tier).toBe('bench');
    expect(madridHint.factor).toBeLessThan(0.45);
    expect(chacaHint.tier).toBe('starter');
    expect(chacaHint.factor).toBeGreaterThanOrEqual(0.85);

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const madridSim = simulateSeasonMatches(madridKid);
    const chacaSim = simulateSeasonMatches(chacaKid);

    expect(madridSim.matches).toBeLessThan(18);
    expect(chacaSim.matches).toBeGreaterThan(28);
    expect(chacaSim.matches).toBeGreaterThan(madridSim.matches * 2);
  });

  it('gives an established 23-year-old star regular minutes at a top club', () => {
    const realMadrid = findClub(5001);
    const star = createInitialPlayer({ initialClubId: realMadrid.id });
    star.age = 23;
    star.stats = { definicion: 91, potencia: 90, gambeta: 89, resistencia: 90 };

    const hint = getClubPlayingTimeHint(star);
    expect(hint.tier).toBe('starter');
    expect(hint.factor).toBeGreaterThanOrEqual(0.9);
  });
});

describe('Ballon dOr realism outside Europe', () => {
  const euroStar = [
    {
      rivalId: 'euro',
      name: 'Estrella Europea',
      position: 'delantero',
      ovr: 90,
      goals: 34,
      assists: 8,
      cleanSheets: 0,
      titleWeight: 30,
      clubId: 5001,
      clubName: 'Real Madrid',
      country: 'fr',
    },
  ];

  it('penalizes non-European leagues vs European Top-5 unless backed by historic global titles', () => {
    const euro = ballonLeagueProfile('esp_laliga');
    const argNormal = ballonLeagueProfile('arg_primera');
    const argWc = ballonLeagueProfile('arg_primera', { wonWorldCup: true });
    const argLibInter = ballonLeagueProfile('arg_primera', {
      wonContinentalMain: true,
      wonIntercontinental: true,
    });

    expect(euro.mediaBonus).toBeGreaterThan(argNormal.mediaBonus);
    expect(euro.statsMult).toBeGreaterThan(argNormal.statsMult);
    expect(argWc.mediaBonus).toBeGreaterThan(argNormal.mediaBonus);
    expect(argLibInter.mediaBonus).toBeGreaterThan(argNormal.mediaBonus);
  });

  it('makes winning Balón de Oro outside Europe virtually impossible in normal seasons, yet possible with a World Cup or Libertadores + Intercontinental', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    const argNormalAwards = computeAwards(
      {
        name: 'Yo',
        position: 'delantero',
        ovr: 92,
        goals: 40,
        assists: 10,
        cleanSheets: 0,
        titleWeight: 32,
        nationalBonus: 0,
        rep: 88,
        country: 'ar',
        leagueId: 'arg_primera',
        wonContinentalMain: true,
      },
      euroStar,
    );
    expect(argNormalAwards.ballon.playerPos).toBeGreaterThan(1);

    const argLibInterAwards = computeAwards(
      {
        name: 'Yo',
        position: 'delantero',
        ovr: 92,
        goals: 40,
        assists: 10,
        cleanSheets: 0,
        titleWeight: 55,
        nationalBonus: 0,
        rep: 88,
        country: 'ar',
        leagueId: 'arg_primera',
        wonContinentalMain: true,
        wonIntercontinental: true,
      },
      euroStar,
    );
    expect(argLibInterAwards.ballon.playerPos).toBe(1);

    const argWcAwards = computeAwards(
      {
        name: 'Yo',
        position: 'delantero',
        ovr: 91,
        goals: 35,
        assists: 10,
        cleanSheets: 0,
        titleWeight: 25,
        nationalBonus: 25,
        rep: 88,
        country: 'ar',
        leagueId: 'arg_primera',
        wonWorldCup: true,
      },
      euroStar,
    );
    expect(argWcAwards.ballon.playerPos).toBe(1);
  });

  it('penalizes Ballon dOr credit for squad players with very few matches compared to full-season stars', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);

    expect(titleParticipationFactor(8)).toBeLessThan(0.3);
    expect(titleParticipationFactor(34)).toBe(1);

    const euroRival = [
      {
        rivalId: 'euro',
        name: 'Figura Titular',
        position: 'delantero',
        ovr: 90,
        goals: 32,
        assists: 8,
        cleanSheets: 0,
        titleWeight: 30,
        clubId: 5001,
        clubName: 'Real Madrid',
        country: 'fr',
      },
    ];

    const benchChamp = computeAwards(
      {
        name: 'Suplente Campeón',
        position: 'delantero',
        ovr: 88,
        goals: 6,
        assists: 1,
        cleanSheets: 0,
        matches: 8,
        titleWeight: 55,
        nationalBonus: 0,
        rep: 95,
        country: 'es',
        leagueId: 'esp_laliga',
        wonContinentalMain: true,
      },
      euroRival,
    );
    expect(benchChamp.ballon.playerPos).toBeGreaterThan(1);
  });
});

describe('benching consequences: slower youth growth and winter loan escape', () => {
  it('slows down youth stat growth when playing fewer than 14 matches', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.6);

    const kid = createInitialPlayer({ initialClubId: 5001 });
    kid.age = 17;

    const benchDev = applySeasonDevelopment(kid, { matches: 8, goals: 2, assists: 0, cleanSheets: 0 });
    const starterDev = applySeasonDevelopment(kid, { matches: 34, goals: 12, assists: 4, cleanSheets: 0 });

    const sumChanges = (c) => Object.values(c).reduce((a, b) => a + b, 0);
    expect(sumChanges(benchDev.changes)).toBe(0);
    expect(sumChanges(starterDev.changes)).toBeGreaterThan(sumChanges(benchDev.changes));
  });

  it('unlocks winter loan offers for benched youngsters even without a DT fallout', () => {
    const realMadrid = findClub(5001);
    const benchedKid = createInitialPlayer({ initialClubId: realMadrid.id });
    benchedKid.age = 17;
    benchedKid.managerRelationship = 65;
    benchedKid.seasonInProgress = {
      stage: 'midseason',
      firstHalf: { matches: 6, injury: null },
      results: [],
    };

    expect(canWinterLoan(benchedKid)).toBe(true);
    expect(generateWinterLoanOffers(benchedKid).length).toBeGreaterThan(0);

    // Regular starter with good DT relationship does not trigger emergency winter loan
    benchedKid.seasonInProgress.firstHalf.matches = 17;
    expect(canWinterLoan(benchedKid)).toBe(false);
  });
});

describe('league hierarchy, adaptation, World Cup qualifiers, and veteran market', () => {
  it('makes Top-5 European production tighter than second tier while rewarding elite growth and fame', () => {
    const madrid = findClub(5001);
    const chaca = findClub(1001);

    const topProfile = getLeagueTierProfile(madrid);
    const ascProfile = getLeagueTierProfile(chaca);

    expect(topProfile.productionMult).toBeLessThan(ascProfile.productionMult);
    expect(topProfile.growthEdge).toBeGreaterThan(ascProfile.growthEdge);
    expect(topProfile.fameDelta).toBeGreaterThan(ascProfile.fameDelta);
  });

  it('applies a first-year adaptation factor abroad that eases with professionalism and chemistry', () => {
    const p = createInitialPlayer({ initialClubId: 5001 }); // Real Madrid (eu)
    p.seasonHistory = [{ clubName: 'Boca Juniors', clubLeague: 'arg_primera' }]; // sa -> eu
    p.persona = 0;
    p.lockerRoomChemistry = 60;
    const rawAdapt = getAdaptationFactor(p);

    p.persona = 35;
    p.lockerRoomChemistry = 80;
    const easyAdapt = getAdaptationFactor(p);

    expect(rawAdapt).toBeLessThan(1);
    expect(easyAdapt).toBeGreaterThan(rawAdapt);
    expect(easyAdapt).toBeLessThan(1);

    const local = createInitialPlayer({ country: 'es', initialClubId: 5001 });
    expect(getAdaptationFactor(local)).toBe(1);
  });

  it('requires real World Cup qualifiers and lets small nations miss the World Cup', () => {
    const arg = simulateWorldCupQualifiers({ countryId: 'ar', overall: 84, rng: () => 0.5 });
    const peruLow = simulateWorldCupQualifiers({ countryId: 'pe', overall: 71, rng: () => 0.5 });
    const peruCarried = simulateWorldCupQualifiers({ countryId: 'pe', overall: 90, rng: () => 0.5 });

    expect(arg.chance).toBeGreaterThan(peruLow.chance);
    expect(peruCarried.chance).toBeGreaterThan(peruLow.chance);

    const missed = simulateNationalTournament({
      countryId: 'pe',
      overall: 71,
      isWorldCup: true,
      checkQualifiers: true,
      rng: () => 0.99,
    });
    expect(missed.qualified).toBe(false);
    expect(missed.reached).toBe('Eliminatorias (no clasificó)');
    expect(missed.matches).toBe(4);
    expect(missed.reachedFinal).toBe(false);
  });

  it('stops non-homecoming Top-5/giant clubs from signing 33+ players below elite OVR', () => {
    const topFiveSet = new Set(TOP_FIVE_LEAGUES);
    const vet = createInitialPlayer({ initialClubId: 451 }); // Boca
    vet.age = 33;
    vet.fame = 65;
    vet.stats = { definicion: 79, potencia: 78, gambeta: 79, resistencia: 76 };

    for (let i = 0; i < 6; i++) {
      const external = generateTransferOffers(vet).filter(o => !o.isRenewal && !o.isHomecoming);
      external.forEach(o => {
        expect(topFiveSet.has(o.club.league) || o.club.reputation >= 84).toBe(false);
      });
    }

    const agentPick = europeanAgentOffer(vet);
    if (agentPick) {
      expect(topFiveSet.has(agentPick.club.league) || agentPick.club.reputation >= 84).toBe(false);
    }
  });
});


