import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createInitialPlayer, normalizePlayer, simulateSeasonMatches, simulateFirstHalf, simulateSecondHalf,
  getInjuryRisk, getPlayerOverall, getStatForMinigame, pickMinigameType, clubFinalBonus, iconicShirtFor,
  getPersonaProfile, personaClasicoBonus, negotiationLeverage, autoResolveKeyMatch,
  applyInjuryChoice, injuryNeedsDecision, marketValue, marketRating, performanceIndex, formatValue,
  generateTransferOffers, parentStatueClubId,
  canWinterLoan, generateWinterLoanOffers, applyWinterLoan, generateOffseasonMarket,
} from '../career';
import { applyEffects } from '../effects';
import { computeStoreFinances, computeAnnualTaxes, evaluateSponsorPayout, sponsorFixedPay, SPONSORS } from '../../data/store';
import { finalizeSeasonState } from '../season';
import { clubRecord, nationalRecord, checkRecords, recordChase, recordStat } from '../records';
import { getCoach, coachMinutesFactor, rollCoachChange, makeCoach, coachFit } from '../coach';
import { challengeStartClub, updateChallenge, CHALLENGES, newChallenge, TOP_FIVE_LEAGUES } from '../challenges';
import { agentFee, canChangeAgent } from '../agents';
import { legacyPointsFromGlory } from '../legacy';
import { computeGlory, claimCareerLegacy, unlockLegacyItem, getLegacyState } from '../../utils/storage';
import { getClubById, getLeague, CLUBS } from '../../data/clubs';

afterEach(() => vi.unstubAllGlobals());

const base = (over = {}) => normalizePlayer({ ...createInitialPlayer({ initialClubId: 451 }), offseasonStep: null, ...over });

describe('injuries with a decision', () => {
  const season = (missed = 12, type = 'moderada') => ({
    matches: 25, missedMatches: missed, goals: 10, assists: 4, cleanSheets: 0, endEnergy: 60,
    injury: { type, name: 'x', desc: 'y', missedMatches: missed, statImpact: type === 'grave' ? { resistencia: -2 } : null },
  });

  it('only long injuries ask for a decision', () => {
    expect(injuryNeedsDecision({ missedMatches: 5 })).toBe(false);
    expect(injuryNeedsDecision({ missedMatches: 12 })).toBe(true);
    expect(injuryNeedsDecision({ missedMatches: 12, choice: 'full' })).toBe(false);
  });

  it('quick recovery without relapse gives back half the matches (and more goals)', () => {
    const r = applyInjuryChoice(season(), 'quick', () => 0.99);
    expect(r.injury.relapse).toBe(false);
    expect(r.matches).toBe(31);
    expect(r.goals).toBeGreaterThan(10);
  });

  it('a relapse costs more matches and resistance', () => {
    const r = applyInjuryChoice(season(), 'quick', () => 0);
    expect(r.injury.relapse).toBe(true);
    expect(r.matches).toBeLessThan(25);
    expect(r.injury.statImpact.resistencia).toBe(-2);
  });

  it('a full recovery keeps the matches lost but leaves no mark', () => {
    const r = applyInjuryChoice(season(20, 'grave'), 'full');
    expect(r.matches).toBe(25);
    expect(r.injury.statImpact).toBeNull();
  });
});

describe('club and national records', () => {
  it('every club has a stable legend for each position', () => {
    const boca = getClubById(451);
    expect(clubRecord(boca, 'delantero')).toEqual(clubRecord(boca, 'delantero'));
    expect(clubRecord(boca, 'delantero').stat).toBe('goals');
    expect(recordStat('arquero')).toBe('cleanSheets');
    expect(recordStat('enganche')).toBe('matches');
    expect(clubRecord(boca, 'delantero').value).toBeGreaterThan(150);
    expect(nationalRecord('ar', 'delantero').value).toBeGreaterThan(30);
  });

  it('beating the legend is announced once', () => {
    const p = base();
    const rec = clubRecord(p.currentClub, p.position);
    const scorer = { ...p, clubHistory: [{ ...p.clubHistory[0], goals: rec.value + 1 }] };
    const first = checkRecords(scorer);
    expect(first.fresh).toHaveLength(1);
    expect(first.fresh[0].text).toContain(rec.holder);
    expect(checkRecords({ ...scorer, recordsBroken: first.recordsBroken }).fresh).toHaveLength(0);
    expect(recordChase({ ...scorer, recordsBroken: first.recordsBroken })[0].broken).toBe(true);
  });

  it('the season close credits the record', () => {
    const p = base();
    const rec = clubRecord(p.currentClub, p.position);
    const prev = { ...p, clubHistory: [{ ...p.clubHistory[0], goals: rec.value - 1 }] };
    const data = { ...simulateSeasonMatches(prev), goals: 10 };
    const { next, recap } = finalizeSeasonState(prev, data, { finals: [] });
    expect(recap.records.length).toBeGreaterThan(0);
    expect(next.recordsBroken).toContain(`club:${p.currentClub.id}`);
    expect(next.moments.some(m => m.type === 'record')).toBe(true);
  });
});

describe('coaches with a personality', () => {
  it('a kids coach gives minutes to kids and takes them from veterans', () => {
    const coach = { ...makeCoach(getClubById(451)), style: 'pibes' };
    expect(coachMinutesFactor(coach, { age: 19 })).toBeGreaterThan(1);
    expect(coachMinutesFactor(coach, { age: 33 })).toBeLessThan(1);
    expect(coachMinutesFactor({ ...coach, style: 'veteranos' }, { age: 33 })).toBeGreaterThan(1);
    expect(coachFit(coach, { age: 19 })).toBe(1);
  });

  it('the coach is stable while you stay and changes with the club', () => {
    const p = base();
    expect(getCoach(p)).toEqual(getCoach(p));
    const other = { ...p, currentClub: getClubById(1001) };
    expect(getCoach(other).clubId).toBe(1001);
  });

  it('a failed season makes a sacking more likely', () => {
    const p = base();
    const sacked = (opts) => Array.from({ length: 400 }, (_, i) => rollCoachChange(p, { ...opts, rng: (() => { let k = i * 7919; return () => ((k = (k * 16807) % 2147483647) / 2147483647); })() }).changed).filter(Boolean).length;
    expect(sacked({ objectiveMet: false })).toBeGreaterThan(sacked({ objectiveMet: true }));
  });

  it('a new coach never repeats the style', () => {
    const p = base();
    const r = rollCoachChange(p, { rng: () => 0 });
    expect(r.changed).toBe(true);
    expect(r.coach.style).not.toBe(r.previous.style);
  });
});

describe('market value', () => {
  it('a great season raises the value and the clubs that come', () => {
    const p = base({ age: 24 });
    const poor = { ...p, seasonHistory: [{ goals: 3, matches: 30 }] };
    const great = { ...p, seasonHistory: [{ goals: 30, matches: 36, wonTitle: true }] };
    expect(performanceIndex(great)).toBeGreaterThan(performanceIndex(poor));
    expect(marketValue(great)).toBeGreaterThan(marketValue(poor));
    expect(marketRating(great)).toBeGreaterThan(getPlayerOverall(great));
    const best = (q) => Math.max(...generateTransferOffers(q).filter(o => !o.isRenewal).map(o => o.club.reputation));
    // over many tries, the top club interested is better after a great season
    let higher = 0;
    for (let i = 0; i < 40; i++) if (best(great) > best(poor)) higher += 1;
    expect(higher).toBeGreaterThan(10);
  });

  it('formats like the game', () => {
    expect(formatValue(72400000)).toBe('$72,4 M');
    expect(formatValue(850000)).toBe('$850 mil');
  });

  it('the season close records the value', () => {
    const p = base();
    const { next, recap } = finalizeSeasonState(p, simulateSeasonMatches(p), { finals: [] });
    expect(next.marketValueHistory).toHaveLength(1);
    expect(recap.marketValue.value).toBe(next.marketValueHistory[0].value);
  });
});

describe('challenges and modifiers', () => {
  it('"Salvá a un chico" starts at the weakest top-flight club', () => {
    const club = challengeStartClub('salvar', 'arg_ascenso');
    expect(getLeague(club.league).secondTier).toBe(false);
    const p = createInitialPlayer({ initialClubId: 1001, challenge: 'salvar' });
    expect(p.currentClub.id).toBe(club.id);
    expect(p.challenge).toMatchObject({ id: 'salvar', status: 'active', clubId: club.id });
  });

  it('"Del ascenso a la gloria" starts in the second tier', () => {
    const p = createInitialPlayer({ initialClubId: 451, challenge: 'ascenso' });
    expect(getLeague(p.currentClub.league).secondTier).toBe(true);
  });

  it('the save challenge is won after 3 seasons and lost with a relegation or leaving', () => {
    const p = createInitialPlayer({ challenge: 'salvar' });
    let ch = p.challenge;
    for (let i = 0; i < 2; i++) ch = updateChallenge({ ...p, challenge: ch }).challenge;
    const done = updateChallenge({ ...p, challenge: ch });
    expect(done.event.status).toBe('done');
    expect(updateChallenge(p, { relegated: true }).event.status).toBe('failed');
    expect(updateChallenge({ ...p, currentClub: getClubById(451) }).event.status).toBe('failed');
  });

  it('winning the big continental cup completes the promotion challenge and adds glory', () => {
    const p = createInitialPlayer({ challenge: 'ascenso' });
    const r = updateChallenge(p, { titles: [{ kind: 'continental', tier: 'main', title: 'Copa Libertadores de América' }] });
    expect(r.event.status).toBe('done');
    const glory = (q) => computeGlory(q).total;
    expect(glory({ ...p, challenge: r.challenge })).toBe(glory(p) + CHALLENGES.ascenso.glory);
  });

  it('glass legs: more injuries, more glory', () => {
    const normal = createInitialPlayer({});
    const glass = { ...normal, modifiers: ['glass'] };
    expect(getInjuryRisk(glass)).toBeGreaterThan(getInjuryRisk(normal));
    const withTitles = (q) => ({ ...q, trophies: [{ weight: 25 }, { weight: 30 }] });
    expect(computeGlory(withTitles(glass)).total).toBeGreaterThan(computeGlory(withTitles(normal)).total);
  });
});

describe('structural improvements', () => {
  it('routes minigames to their specific position attribute (header uses potencia, not definicion)', () => {
    const striker = createInitialPlayer({ position: 'delantero' });
    striker.stats.definicion = 92;
    striker.stats.potencia = 61;
    expect(getStatForMinigame(striker, 'header')).toBe(61);
    expect(getStatForMinigame(striker, 'penalty')).toBe(92);

    const gk = createInitialPlayer({ position: 'arquero' });
    gk.stats.reflejos = 90;
    gk.stats.agilidad = 70;
    expect(getStatForMinigame(gk, 'goalkeeper')).toBe(82);
  });

  it('secondary attributes change season production (gambeta boosts striker assists)', () => {
    const low = createInitialPlayer({ position: 'delantero', initialClubId: 451 });
    const high = createInitialPlayer({ position: 'delantero', initialClubId: 451 });
    low.stats = { definicion: 75, potencia: 65, gambeta: 50, resistencia: 70 };
    high.stats = { definicion: 75, potencia: 65, gambeta: 95, resistencia: 70 };
    const avgAssists = (p) => {
      let sum = 0;
      for (let i = 0; i < 80; i++) sum += simulateSeasonMatches(p).assists;
      return sum / 80;
    };
    expect(avgAssists(high)).toBeGreaterThan(avgAssists(low));
  });

  it('store finances compute passive income vs luxury upkeep and legacy complex adds glory', () => {
    const p = createInitialPlayer({});
    const wealthy = { ...p, lifestyle: ['jet_privado', 'accionista_club', 'complejo_leyenda'] };
    const fin = computeStoreFinances(wealthy);
    expect(fin.passiveIncome).toBe(950000);
    expect(fin.upkeep).toBe(220000);
    expect(fin.net).toBe(730000);
    expect(computeGlory(wealthy).total).toBeGreaterThan(computeGlory(p).total);
  });

  it('two-half season simulation integrates cleanly with finalizeSeasonState', () => {
    const p = base();
    const half1 = simulateFirstHalf(p);
    expect(half1.matches).toBeGreaterThan(0);
    expect(half1.standing.miniTable.some(r => r.isPlayerTeam)).toBe(true);
    const full = simulateSecondHalf({ ...p, workload: 'total', seasonInProgress: { stage: 'half2_matches', results: [] } }, half1);
    expect(full.matches).toBeGreaterThanOrEqual(half1.matches);
    expect(full.leagueStanding.miniTable.some(r => r.isPlayerTeam)).toBe(true);
    const { next, recap } = finalizeSeasonState(p, full, { finals: [] });
    expect(next.seasonsPlayed).toBe(1);
    expect(recap.upkeep).toBe(0);
  });

  it('grants club captaincy after tenure + leadership/idolatry and adds final bonus + injury sequela tracking', () => {
    const p = normalizePlayer({ ...createInitialPlayer({ position: 'enganche', initialClubId: 451 }), offseasonStep: null });
    expect(p.shirtNumber).toBe(20);
    expect(iconicShirtFor('enganche')).toBe(10);
    p.clubHistory[0].seasons = 1;
    p.stats.liderazgo = 80;
    p.idolatry = 75;
    p.managerRelationship = 75;
    const season = {
      ...simulateSeasonMatches(p),
      injury: { type: 'grave', name: 'Cruzados', desc: 'x', missedMatches: 18, formImpact: -1, statImpact: { resistencia: -2 } },
    };
    const { next, recap } = finalizeSeasonState(p, season, { finals: [{ stage: 'club', kind: 'cup', tournament: 'Copa', won: true, weight: 15 }] });
    expect(next.isClubCaptain).toBe(true);
    expect(recap.earnedClubCaptaincy).toBe(true);
    expect(clubFinalBonus(next)).toBeGreaterThanOrEqual(3);
    expect(next.chronicInjury).toBeTruthy();
    expect(next.finalsRecord).toEqual({ won: 1, lost: 0 });
  });

  it('dual persona axis affects clasicos, leverage, card suspensions, and clamps to [-100, 100]', () => {
    const p = base();
    const villain = applyEffects(p, { persona: -200 });
    expect(villain.persona).toBe(-100);
    expect(getPersonaProfile(villain.persona).id).toBe('villano');
    expect(personaClasicoBonus(villain)).toBe(4);

    const gentleman = applyEffects(p, { persona: 200 });
    expect(gentleman.persona).toBe(100);
    expect(getPersonaProfile(gentleman.persona).id).toBe('caballero');
    expect(personaClasicoBonus(gentleman)).toBe(0);

    const offer = { club: getClubById(1001), isRenewal: false };
    expect(negotiationLeverage(gentleman, offer)).toBeGreaterThan(negotiationLeverage(villain, offer));

    const clasico = { kind: 'clasico', difficulty: 'normal', minigame: 'penalty' };
    let vWins = 0;
    let gWins = 0;
    for (let i = 0; i < 400; i++) {
      if (autoResolveKeyMatch(villain, clasico)) vWins += 1;
      if (autoResolveKeyMatch(gentleman, clasico)) gWins += 1;
    }
    expect(vWins).toBeGreaterThan(gWins - 20); // +4% edge on average
  });

  it('sponsors pay fixed + goal bonus and reset after season, variable ventures fluctuate, and progressive taxes apply', () => {
    const p = base({ fame: 40, sponsor: 'marca_deportiva', money: 100000 });
    const spDef = SPONSORS.find(s => s.id === 'marca_deportiva');
    expect(sponsorFixedPay(spDef, 40)).toBe(80000 + 3000 * 40);

    const season = { ...simulateSeasonMatches(p), goals: 18, matches: 30, earnings: 200000 };
    const payMet = evaluateSponsorPayout(p, season, { titles: [] });
    expect(payMet.met).toBe(true);
    expect(payMet.bonus).toBe(spDef.goalBonus);

    const payMissed = evaluateSponsorPayout(p, { ...season, goals: 4 }, { titles: [] });
    expect(payMissed.met).toBe(false);
    expect(payMissed.bonus).toBe(0);

    const { next, recap } = finalizeSeasonState(p, season, { finals: [] });
    expect(recap.sponsorPayout.total).toBe(payMet.total);
    expect(next.sponsor).toBeNull(); // 1-season sponsor expires

    // Variable ventures: low rng hits negative return, high rng hits profit
    const risky = base({ lifestyle: ['restaurante_tematico', 'desarrollo_inmobiliario'] });
    expect(computeStoreFinances(risky, () => 0).variableIncome).toBe(-330000);
    expect(computeStoreFinances(risky, () => 1).variableIncome).toBe(1470000);

    // Progressive taxes: 0 under thresholds, progressive above $1M income & $5M cash
    expect(computeAnnualTaxes({ money: 500000 }, 500000)).toBe(0);
    expect(computeAnnualTaxes({ money: 10000000 }, 3000000)).toBe(160000 + 100000);
  });

  it('legacy points persist across careers and unlock roguelike archetypes, challenges, and modifiers', () => {
    const store = new Map();
    vi.stubGlobal('localStorage', {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    });

    const retired = { ...base({ fame: 80, totalGoals: 250 }), id: 'leg_1', hasStatue: true };
    const expectedPts = legacyPointsFromGlory(computeGlory(retired).total);
    const firstClaim = claimCareerLegacy(retired);
    expect(firstClaim.pointsAdded).toBe(expectedPts);
    expect(claimCareerLegacy(retired).pointsAdded).toBe(0); // idempotent for same career id
    expect(getLegacyState().points).toBe(expectedPts);

    const buy = unlockLegacyItem('el_heredero');
    expect(buy.ok).toBe(true);
    expect(buy.state.unlocked).toContain('el_heredero');
    expect(buy.state.points).toBe(expectedPts - 30);

    // Archetypes
    const heir = createInitialPlayer({ archetype: 'el_heredero' });
    expect(heir.money).toBe(55000);
    expect(heir.fame).toBe(12);
    const fk = createInitialPlayer({ position: 'enganche', archetype: 'pelota_parada' });
    expect(fk.stats.pegada).toBe(73);
    const gk = createInitialPlayer({ position: 'arquero', archetype: 'portero_libero' });
    expect(gk.stats.salida).toBe(68);

    // Modifiers: bench_warmer & solo_agent
    const bench = createInitialPlayer({ modifiers: ['bench_warmer'] });
    expect(bench.managerRelationship).toBe(40);
    expect(computeGlory({ ...base({ fame: 50 }), modifiers: ['bench_warmer'] }).mult).toBeCloseTo(1.25);

    const solo = createInitialPlayer({ initialClubId: 451, modifiers: ['solo_agent'], agent: 'super' });
    Object.keys(solo.stats).forEach(k => { solo.stats[k] = 90; });
    expect(agentFee(solo, 1000000)).toBe(0);
    expect(canChangeAgent(solo)).toBe(false);
    const homeCountry = getLeague(solo.currentClub.league).country;
    generateTransferOffers(solo).filter(o => !o.isRenewal).forEach(o => {
      expect(getLeague(o.club.league).country).toBe(homeCountry);
    });

    // Challenges: one_club & pentacampeon
    const boca = getClubById(451);
    const oneClubPlayer = { ...base({ currentClub: boca }), challenge: newChallenge('one_club', boca) };
    const oneDone = updateChallenge(oneClubPlayer, { hasStatue: true });
    expect(oneDone.challenge.status).toBe('done');
    expect(updateChallenge({ ...oneClubPlayer, currentClub: getClubById(1001) }).challenge.status).toBe('failed');

    let penta = { ...base(), challenge: newChallenge('pentacampeon', boca) };
    TOP_FIVE_LEAGUES.forEach(lg => {
      const club = CLUBS.find(c => c.league === lg);
      const res = updateChallenge({ ...penta, currentClub: club }, { titles: [{ kind: 'league', title: lg }] });
      penta = { ...penta, challenge: res.challenge };
    });
    expect(penta.challenge.status).toBe('done');
    expect(penta.challenge.leaguesDone).toHaveLength(5);
  });

  it('private life child dilemma and dynasty heir career start at statue club with +10 fame, media pressure, and surpass-parent challenge', () => {
    const boca = getClubById(451);
    const parent = base({
      name: 'Diego Leyenda',
      currentClub: getClubById(5001),
      clubHistory: [
        { clubId: boca.id, clubName: boca.name, seasons: 5, goals: 120, matches: 160, cleanSheets: 0, titles: 4, maxIdolatry: 98, leftAsRival: false },
        { clubId: 5001, clubName: 'Real Madrid', seasons: 2, goals: 30, matches: 60, cleanSheets: 0, titles: 1, maxIdolatry: 65, leftAsRival: false },
      ],
      hasStatue: true,
      family: { partner: 'Estable', hasChild: true, childBornAge: 26, childMentored: true },
      trophies: [{ title: 'Liga', kind: 'league', weight: 25 }],
      fame: 80,
    });
    const statueClubId = parentStatueClubId(parent);
    expect(statueClubId).toBe(boca.id);

    const parentGlory = computeGlory(parent).total;
    const heir = createInitialPlayer({
      name: 'Diego Jr.',
      position: 'delantero',
      dynasty: {
        parentName: parent.name,
        parentGlory,
        parentClubId: statueClubId,
        parentClubName: boca.name,
        childMentored: true,
        generation: 2,
      },
    });
    expect(heir.currentClub.id).toBe(boca.id);
    expect(heir.fame).toBe(12); // base 2 + 10 dynasty
    expect(heir.stats.definicion).toBe(67); // base 64 + 3 mentored
    expect(heir.challenge.id).toBe('superar_padre');
    expect(heir.challenge.targetGlory).toBe(parentGlory);

    // Quiet season triggers dynasty media pressure
    const quiet = finalizeSeasonState(heir, { matches: 20, goals: 2, assists: 1, cleanSheets: 0, earnings: 20000 }, { finals: [] });
    expect(quiet.recap.dynastyPressure).toBeTruthy();

    // Surpassing parent glory completes the dynasty challenge
    const done = updateChallenge(heir, { gloryTotal: parentGlory + 10 });
    expect(done.challenge.status).toBe('done');
  });

  it('supports new position-specific minigames (dribble, throughball, crossclaim) with attribute scaling', () => {
    const fwd = createInitialPlayer({ position: 'delantero', playstyle: 'habilidoso' });
    fwd.stats.gambeta = 91;
    expect(getStatForMinigame(fwd, 'dribble')).toBe(91);

    const eng = createInitialPlayer({ position: 'enganche', playstyle: 'habilidoso' });
    eng.stats.pegada = 88;
    eng.stats.gambeta = 78;
    expect(getStatForMinigame(eng, 'throughball')).toBe(Math.round(88 * 0.6 + 78 * 0.4));

    const gk = createInitialPlayer({ position: 'arquero', playstyle: 'habilidoso' });
    gk.stats.salida = 90;
    gk.stats.agilidad = 70;
    expect(getStatForMinigame(gk, 'crossclaim')).toBe(Math.round(90 * 0.65 + 70 * 0.35));

    const fwdTypes = new Set(Array.from({ length: 80 }, () => pickMinigameType(fwd)));
    const engTypes = new Set(Array.from({ length: 80 }, () => pickMinigameType(eng)));
    const gkTypes = new Set(Array.from({ length: 80 }, () => pickMinigameType(gk)));
    expect(fwdTypes.has('dribble')).toBe(true);
    expect(fwdTypes.has('throughball')).toBe(false);
    expect(engTypes.has('throughball')).toBe(true);
    expect(engTypes.has('dribble')).toBe(true);
    expect(gkTypes).toEqual(new Set(['goalkeeper', 'crossclaim']));
  });

  it('first half tracks 5-match streak and winter loan unlocks when sidelined at midseason', () => {
    const p = base({ managerRelationship: 32, age: 22 });
    const half1 = simulateFirstHalf(p);
    expect(half1.streak.recentForm).toHaveLength(5);
    expect(half1.streak.recentForm.every(r => ['G', 'E', 'P'].includes(r))).toBe(true);
    expect(half1.streak.label).toBeTruthy();

    expect(canWinterLoan(p)).toBe(false); // not at midseason yet
    const midPlayer = { ...p, seasonInProgress: { stage: 'midseason', firstHalf: half1, results: [] } };
    expect(canWinterLoan(midPlayer)).toBe(true);
    expect(canWinterLoan({ ...midPlayer, managerRelationship: 65 })).toBe(false);

    const winterOffers = generateWinterLoanOffers(midPlayer);
    expect(winterOffers.length).toBeGreaterThan(0);
    expect(winterOffers[0].isWinterLoan).toBe(true);

    const loaned = applyWinterLoan(midPlayer, winterOffers[0].club);
    expect(loaned.currentClub.id).toBe(winterOffers[0].club.id);
    expect(loaned.managerRelationship).toBe(75);
    expect(loaned.loan.parentClubId).toBe(p.currentClub.id);
    expect(loaned.loan.isWinterLoan).toBe(true);
    expect(canWinterLoan(loaned)).toBe(false);

    const full = simulateSecondHalf(loaned, half1);
    expect(full.matches).toBeGreaterThanOrEqual(half1.matches);
    const { next } = finalizeSeasonState(loaned, full, { finals: [] });
    const endMarket = generateOffseasonMarket(next);
    expect(endMarket.loanEnd).toBe(true);
  });
});
