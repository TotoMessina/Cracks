import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  createInitialPlayer,
  normalizePlayer,
  clubFinalBonus,
  nationalFinalBonus,
  personaClasicoBonus,
  negotiationLeverage,
  applyTrainingCampResult,
  simulateSeasonMatches,
} from '../career';
import {
  MAX_TRAITS,
  TRAITS,
  evaluateTraitUnlocks,
  traitTeamPowerBonus,
  traitMinigameBonus,
} from '../traits';
import { simulateContinental, simulateDomesticCup, resolveSemifinalOutcome } from '../competitions';
import { finalizeSeasonState } from '../season';
import { getClubById } from '../../data/clubs';

afterEach(() => vi.restoreAllMocks());

describe('Fase 1 gameplay: traits, concentration nights, and interactive semifinals', () => {
  it('unlocks career traits cleanly, enforces MAX_TRAITS = 3, and applies mechanical bonuses', () => {
    const p = normalizePlayer({
      ...createInitialPlayer({ position: 'delantero', initialClubId: 451 }),
      clasicosWon: 3,
      finalsRecord: { won: 3, lost: 0 },
      totalGoals: 80,
      isClubCaptain: true,
    });

    const res = evaluateTraitUnlocks(p);
    expect(res.traits).toHaveLength(MAX_TRAITS);
    expect(res.unlocked.map(u => u.id)).toEqual(['rey_clasico', 'animal_finales', 'francotirador']);

    const withTraits = { ...p, traits: res.traits, bonusFinal: 0, isClubCaptain: false, persona: 0 };
    expect(clubFinalBonus(withTraits)).toBe(5);
    expect(nationalFinalBonus(withTraits)).toBe(5);
    expect(personaClasicoBonus(withTraits)).toBe(5);
    expect(traitMinigameBonus(withTraits, 'penalty')).toBe(4);
    expect(traitTeamPowerBonus({ traits: ['caudillo', 'francotirador'] })).toBe(5);

    const trotamundos = { ...p, traits: ['trotamundos'] };
    const offer = { club: { ...p.currentClub, reputation: 65 } };
    expect(negotiationLeverage(trotamundos, offer)).toBeGreaterThan(
      negotiationLeverage({ ...p, traits: [] }, offer)
    );
    expect(Object.keys(TRAITS).length).toBeGreaterThanOrEqual(6);
  });

  it('persists newly unlocked traits and clasicosWon across finalizeSeasonState', () => {
    const prev = normalizePlayer({
      ...createInitialPlayer({ position: 'arquero', initialClubId: 451 }),
      clasicosWon: 2,
      totalCleanSheets: 44,
      finalsRecord: { won: 2, lost: 0 },
    });
    const season = {
      ...simulateSeasonMatches(prev),
      matches: 30,
      cleanSheets: 10,
      goals: 0,
      assists: 0,
      keyMatches: [{ kind: 'clasico', title: 'Superclásico', won: true, stakes: { win: {}, lose: {} } }],
    };
    const { next, recap } = finalizeSeasonState(prev, season, {
      finals: [{ stage: 'club', kind: 'cup', tournament: 'Copa Argentina', won: true, weight: 15, opponent: 'River Plate' }],
    });
    expect(next.clasicosWon).toBe(3);
    expect(next.traits).toContain('rey_clasico');
    expect(next.traits).toContain('animal_finales');
    expect(next.traits).toContain('manos_acero');
    expect(recap.unlockedTraits.length).toBe(3);
    expect(next.seasonBoosts.campUsed).toBe(0);
  });

  it('applies Noche de Concentración rewards when won and consumes attempt either way', () => {
    const p = createInitialPlayer({ position: 'enganche' });
    const startChem = p.lockerRoomChemistry;
    const startDt = p.managerRelationship;

    const won = applyTrainingCampResult({ ...p, form: 0, coins: 4 }, true);
    expect(won.next.lockerRoomChemistry).toBe(Math.min(100, startChem + 4));
    expect(won.next.managerRelationship).toBe(Math.min(100, startDt + 2));
    expect(won.next.form).toBe(1);
    expect(won.next.seasonBoosts.campUsed).toBe(1);

    const wonHighForm = applyTrainingCampResult({ ...won.next, form: 2, coins: 4 }, true);
    expect(wonHighForm.next.coins).toBe(5);
    expect(wonHighForm.next.seasonBoosts.campUsed).toBe(2);

    const lost = applyTrainingCampResult({ ...p, form: 0 }, false);
    expect(lost.next.lockerRoomChemistry).toBe(startChem);
    expect(lost.next.seasonBoosts.campUsed).toBe(1);
  });

  it('defers cup and continental semifinals when { deferSemis: true } and promotes winners cleanly', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const boca = getClubById(451);

    const cup = simulateDomesticCup(boca, 85, 0, { deferSemis: true });
    expect(cup.reached).toBe('Semifinal');
    expect(cup.pendingSemifinal).toBeTruthy();
    expect(cup.final).toBeNull();

    const cont = simulateContinental({ tier: 'main', name: 'Copa Libertadores de América' }, boca, 85, 0, { deferSemis: true });
    expect(cont.reached).toBe('Semifinal');
    expect(cont.pendingSemifinal).toBeTruthy();

    const baseSeason = {
      competitions: { league: { champion: false }, cup, continental: cont },
      finals: [],
      reachedFinal: false,
      finalTournament: null,
    };

    const afterWin = resolveSemifinalOutcome(boca, baseSeason, cont.pendingSemifinal, true);
    expect(afterWin.competitions.continental.reached).toBe('Final');
    expect(afterWin.competitions.continental.final).toBeTruthy();
    expect(afterWin.finals.some(f => f.kind === 'continental')).toBe(true);
    expect(afterWin.reachedFinal).toBe(true);

    const afterLoss = resolveSemifinalOutcome(boca, afterWin, cup.pendingSemifinal, false);
    expect(afterLoss.competitions.cup.eliminatedBy).toBe(cup.pendingSemifinal.opponent);
    expect(afterLoss.finals.some(f => f.kind === 'cup')).toBe(false);
  });
});
