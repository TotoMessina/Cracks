import { describe, expect, it, vi } from 'vitest';
import { getClubById } from '../../data/clubs';
import { createInitialPlayer, getAdaptationFactor, normalizePlayer, simulateFirstHalf, simulateSecondHalf } from '../career';
import { applyFreeTimeAction, getFreeTimeActivities, getFreeTimeOptions, getFreeTimeWindow } from '../freeTime';
import { createManager, getPrestige } from '../manager';
import { getLocalAdaptation, getPersonalHeir, movePersonalLife } from '../personalLife';
import { finalizeSeasonState } from '../season';

const emptyCalendar = { cup: null, continental: null, national: null };
const reload = player => normalizePlayer(JSON.parse(JSON.stringify(player)));
const startSeason = (config = {}) => ({ ...createInitialPlayer(config), offseasonStep: null });

function midseason(player, firstHalf = { midEnergy: 65 }) {
  return { ...player, seasonInProgress: { stage: 'midseason', firstHalf } };
}

describe('semester free time', () => {
  it('allows one activity before each round and resets it each season', () => {
    const player = startSeason();
    const first = reload(applyFreeTimeAction(player, 'rest').next);
    expect(getFreeTimeWindow(first)).toMatchObject({ half: 1, activity: { id: 'rest' } });
    expect(applyFreeTimeAction(first, 'therapy')).toBeNull();
    expect(applyFreeTimeAction({ ...player, seasonInProgress: { stage: 'half1_matches', results: [] } }, 'rest')).toBeNull();

    const second = reload(applyFreeTimeAction(midseason(first), 'therapy').next);
    expect(getFreeTimeActivities(second).map(activity => activity.id)).toEqual(['rest', 'therapy']);
    expect(applyFreeTimeAction(second, 'rest')).toBeNull();
    for (const stage of ['half2_matches', 'finals']) {
      expect(getFreeTimeWindow({ ...second, seasonInProgress: { stage } })).toBeNull();
    }
    expect(getFreeTimeWindow({ ...player, isRetired: true })).toBeNull();
    expect(getFreeTimeWindow({ ...player, offseasonStep: 'cards' })).toBeNull();
    const nextSeason = { ...second, seasonsPlayed: second.seasonsPlayed + 1, seasonInProgress: null };
    expect(getFreeTimeActivities(nextSeason)).toEqual([]);
    expect(getFreeTimeWindow(nextSeason)).toEqual({ half: 1, activity: null });
  });

  it('checks family, age and budget before charging and carries mentoring into the heir', () => {
    const player = startSeason();
    expect(applyFreeTimeAction(player, 'family')).toBeNull();
    expect(applyFreeTimeAction(player, 'coaching')).toBeNull();
    expect(applyFreeTimeAction({ ...player, money: 0 }, 'therapy')).toBeNull();
    const parent = normalizePlayer({ ...player, age: 32, personalLife: undefined,
      family: { partner: 'Estable', hasChild: true, childBornAge: 25 },
    });
    const vacation = applyFreeTimeAction(parent, 'family').next;
    expect(vacation.money).toBe(parent.money - 3000);
    expect(vacation.personalLife.wellbeing).toBe(parent.personalLife.wellbeing + 9);
    expect(vacation.personalLife.partner.happiness).toBe(parent.personalLife.partner.happiness + 8);
    const mentoring = applyFreeTimeAction(midseason(vacation), 'youth').next;
    expect(getPersonalHeir(mentoring)).toMatchObject({ mentored: true, affinity: 94 });
    expect(getPersonalHeir(mentoring).ovr).toBeGreaterThan(getPersonalHeir(parent).ovr);
  });

  it('teaches the actual local language and retains progress when moving away and returning', () => {
    const england = getClubById(5004);
    const home = startSeason({ country: 'ar', initialClubId: 1001 });
    expect(getFreeTimeOptions(home).find(option => option.id === 'language').reason).toBeTruthy();
    const abroad = { ...home, ...movePersonalLife(home, england), currentClub: england };
    const classes = applyFreeTimeAction(abroad, 'language');
    expect(classes.activity.label).toBe('Clases de inglés');
    expect(getLocalAdaptation(classes.next).languageSkill).toBe(getLocalAdaptation(abroad).languageSkill + 22);
    expect(getAdaptationFactor(classes.next)).toBeGreaterThan(getAdaptationFactor(abroad));
    const returned = { ...classes.next, ...movePersonalLife(classes.next, home.currentClub), currentClub: home.currentClub };
    const reassigned = reload({ ...returned, ...movePersonalLife(returned, england), currentClub: england });
    expect(getLocalAdaptation(reassigned)).toEqual(getLocalAdaptation(classes.next));
    expect(applyFreeTimeAction(reassigned, 'language')).toBeNull();
  });

  it('applies a halftime rest to the actual second round while preserving first-round results', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.35);
    try {
      const player = startSeason({ initialClubId: 1001 });
      const simulated = simulateFirstHalf(player, { injury: null });
      const firstHalf = { ...simulated, midEnergy: 60, condition: { ...simulated.condition, fatigue: 34 } };
      const checkpoint = midseason(player, firstHalf);
      const rested = applyFreeTimeAction(checkpoint, 'rest').next;
      expect(rested.seasonInProgress.firstHalf).toMatchObject({ midEnergy: 75, midFatigue: 28 });
      expect(rested.seasonInProgress.firstHalf.condition).toBe(firstHalf.condition);
      const options = { injury: null, competitionResults: emptyCalendar };
      const baseline = simulateSecondHalf(checkpoint, firstHalf, options);
      const result = simulateSecondHalf(rested, rested.seasonInProgress.firstHalf, options);
      expect(result.condition.startEnergy).toBe(75);
      expect(result.condition.fatigue).toBeLessThan(baseline.condition.fatigue);
    } finally {
      random.mockRestore();
    }
  });

  it('records the asado leak and preserves the course benefit in DT and Presidente-DT', () => {
    const player = { ...startSeason(), age: 30, money: 40000 };
    const social = applyFreeTimeAction(player, 'social', { rng: () => 0 });
    expect(social.activity.note).toContain('Se filtró una foto');
    expect(social.next.fame).toBe(player.fame + 2);
    expect(social.next.persona).toBe(player.persona - 5);
    const course = reload(applyFreeTimeAction(midseason(social.next), 'coaching').next);
    expect(course.personalLife.coachingCourse.completedAtAge).toBe(30);
    expect(getFreeTimeOptions(course).find(option => option.id === 'coaching').reason).toBe('Ya completaste el curso.');
    for (const isClubOwner of [false, true]) {
      const base = createManager({ clubId: 1001, legacy: { isClubOwner } });
      const trained = createManager({ clubId: 1001, legacy: { isClubOwner, coachingCourse: true } });
      expect(getPrestige(trained) - getPrestige(base)).toBe(3);
      expect(getPrestige({ ...trained, seasons: 1 }) - getPrestige({ ...base, seasons: 1 })).toBe(3);
      expect(getPrestige({ ...trained, seasons: 2 })).toBe(getPrestige({ ...base, seasons: 2 }));
    }
  });

  it('applies therapy to loss of form due to stress and files the choice in the recap', () => {
    const base = startSeason({ name: 'Mateo Rojas', initialClubId: 1001 });
    const player = { ...base, personalLife: { ...base.personalLife, wellbeing: 17 } };
    const therapy = applyFreeTimeAction(player, 'therapy').next;
    expect(therapy.personalLife.wellbeing).toBe(27);
    const firstHalf = simulateFirstHalf(player, { injury: null });
    const result = simulateSecondHalf(player, firstHalf, { injury: null, competitionResults: emptyCalendar });
    const baseline = finalizeSeasonState({ ...therapy, freeTime: undefined }, result);
    const treated = finalizeSeasonState(therapy, result);
    expect(treated.next.form).toBe(baseline.next.form + 1);
    expect(treated.recap.personalLife.therapyProtection).toBe(true);
    expect(treated.recap.freeTimeActivities).toMatchObject([{ id: 'therapy', half: 1 }]);
  });
});
