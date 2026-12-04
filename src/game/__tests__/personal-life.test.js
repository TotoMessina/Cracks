import { describe, expect, it } from 'vitest';
import { CLUBS, getClubById } from '../../data/clubs';
import { DILEMMAS } from '../../data/dilemmas';
import { changeResidence, getResidenceCosts } from '../../data/store';
import { applyWinterLoan, createInitialPlayer, getAdaptationFactor, normalizePlayer, simulateSeasonMatches } from '../career';
import { resolveDilemmaOption } from '../dilemmaEngine';
import { createManager, getPrestige } from '../manager';
import {
  advancePersonalLife,
  applyPersonalLifeChoice,
  buildPersonalEpilogue,
  getLocalAdaptation,
  getPersonalHeir,
  getRetirementProjectEffects,
  heirDevelopmentBonus,
  movePersonalLife,
} from '../personalLife';
import { finalizeSeasonState } from '../season';

function move(player, club) {
  return { ...player, ...movePersonalLife(player, club), currentClub: club };
}

function choose(player, id, index = 0) {
  const dilemma = DILEMMAS.find(item => item.id === id);
  return resolveDilemmaOption(player, dilemma, dilemma.options[index]).next;
}

describe('personal life and adaptation', () => {
  it('migrates an old family into stable named relationships and preserves mentoring on reload', () => {
    const base = createInitialPlayer({ name: 'Mateo Rojas' });
    const migrated = normalizePlayer({ ...base, personalLife: undefined, age: 34,
      family: { partner: 'Estable', hasChild: true, childBornAge: 26, childMentored: true },
    });
    expect(migrated.personalLife.partner).toMatchObject({ name: expect.any(String), status: 'Estable', sinceAge: 26 });
    expect(migrated.personalLife.children[0]).toMatchObject({ name: expect.stringContaining('Rojas'), bornAtAge: 26, mentored: true });
    expect(migrated.personalLife.circle).toHaveLength(3);
    expect(normalizePlayer(JSON.parse(JSON.stringify(migrated))).personalLife).toEqual(migrated.personalLife);
  });

  it('uses the existing dilemmas to create a partner and a child, and turns their affinity into a dynasty benefit', () => {
    let p = { ...createInitialPlayer({ name: 'Mateo Rojas' }), age: 24 };
    p = choose(p, 'familia_romance_boda');
    const partner = p.personalLife.partner;
    expect(p.personalLife.wellbeing).toBeGreaterThan(72);
    p = choose({ ...p, age: 26 }, 'familia_llegada_hijo');
    const child = getPersonalHeir(p);
    expect(p.personalLife.partner.name).toBe(partner.name);
    p = choose({ ...p, age: 31 }, 'familia_inferiores_hijo');
    const heir = getPersonalHeir(p);
    expect(heir).toMatchObject({ id: child.id, name: child.name, mentored: true, bornAtAge: 26 });
    expect(heir.affinity).toBeGreaterThan(child.affinity);
    expect(heirDevelopmentBonus({ childMentored: heir.mentored, childAffinity: heir.affinity })).toBeGreaterThan(3);
    expect(p.family.childMentored).toBe(true);
  });

  it('distinguishes a shared language from a new one and remembers progress on return', () => {
    const p = createInitialPlayer({ country: 'ar', initialClubId: 1001 });
    const spain = move(p, getClubById(5001));
    const england = move(p, getClubById(5004));
    const brazil = move(p, CLUBS.find(club => club.league === 'br_primera'));
    expect(getLocalAdaptation(spain)).toMatchObject({ country: 'es', language: 'es' });
    expect(getLocalAdaptation(spain).score).toBeGreaterThan(getLocalAdaptation(england).score);
    expect(getLocalAdaptation(brazil).score).toBeLessThan(100);
    expect(getAdaptationFactor(england)).toBeLessThan(getAdaptationFactor(spain));
    const integrated = { ...england, ...advancePersonalLife(england, {}) };
    expect(getAdaptationFactor(integrated)).toBeGreaterThan(getAdaptationFactor(england));
    const home = move(integrated, p.currentClub);
    expect(getLocalAdaptation(home).score).toBe(100);
    expect(getLocalAdaptation(move(home, england.currentClub)).score).toBe(getLocalAdaptation(integrated).score);
  });

  it('keeps the family on a winter loan and allocates learning to both countries', () => {
    const from = createInitialPlayer({ initialClubId: 5004 });
    const player = { ...from, managerRelationship: 35, seasonInProgress: { stage: 'midseason', firstHalf: { matches: 4 } } };
    const loan = applyWinterLoan(player, getClubById(5001));
    const outcome = advancePersonalLife(loan, { previousRound: { clubId: from.currentClub.id } });
    expect(loan.personalLife.circle).toEqual(from.personalLife.circle);
    expect(outcome.personalLife.adaptation.countries.en - from.personalLife.adaptation.countries.en).toBe(13);
    expect(outcome.personalLife.adaptation.countries.es - loan.personalLife.adaptation.countries.es).toBe(13);
  });

  it('makes low wellbeing under sustained load hurt form and energy recovery at season close', () => {
    const base = createInitialPlayer({});
    const worn = { ...base, personalLife: { ...base.personalLife, wellbeing: 23 }, form: 0 };
    const filled = simulateSeasonMatches(worn);
    const season = { ...filled, condition: { ...filled.condition, fatigue: 63 }, workload: 'total', nextEnergy: 75 };
    expect(advancePersonalLife(worn, season, { rng: () => 0 })).toMatchObject({ burnout: true, formEffect: -2 });
    const { next, recap } = finalizeSeasonState(worn, season);
    expect(next.form).toBeLessThan(0);
    expect(next.energy).toBeLessThan(75);
    expect(recap.personalLife.wellbeing).toBe(next.personalLife.wellbeing);
  });

  it('supports residence upgrades, family upkeep scaling, personal retirement epilogue, and Manager Mode project bonuses', () => {
    const base = {
      ...createInitialPlayer({ name: 'Julián Navarro', initialClubId: 1001, country: 'ar' }),
      age: 35,
      money: 5000000,
      residenceLevel: 'departamento',
      lifestyle: ['campo_vinedo', 'academia_juvenil'],
    };
    const withFam = {
      ...base,
      ...applyPersonalLifeChoice({ ...base, age: 35 }, { partner: 'Estable', hasChild: true, childMentored: true, roots: true, coachingCourse: { completedAtAge: 31 } }),
    };
    // Give child school age (born at 25 when player is 35)
    withFam.personalLife.children[0].bornAtAge = 25;

    const deptCosts = getResidenceCosts(withFam);
    const moved = changeResidence(withFam, 'barrio_privado');
    expect(moved.residenceLevel).toBe('barrio_privado');
    expect(moved.money).toBe(withFam.money - 30000);
    expect(getResidenceCosts(moved).schooling).toBeGreaterThan(deptCosts.schooling);

    const epilogue = buildPersonalEpilogue(moved);
    expect(epilogue.residence.id).toBe('barrio_privado');
    expect(epilogue.projects.map(p => p.id)).toEqual(['academia_juvenil', 'campo_vinedo']);
    expect(epilogue.budgetBonus).toBe(150000);
    expect(epilogue.prestigeBonus).toBe(2);
    expect(epilogue.summaryLines.some(line => line.includes('viñedo'))).toBe(true);
    expect(epilogue.summaryLines.some(line => line.includes('Director Técnico'))).toBe(true);

    const effects = getRetirementProjectEffects(moved);
    const baseDt = createManager({ name: 'DT', clubId: 1001 });
    const boostedDt = createManager({
      name: 'DT',
      clubId: 1001,
      legacy: { fame: 70, projectBudget: effects.budgetBonus, projectPrestige: effects.prestigeBonus, youthAcademy: true },
    });
    expect(boostedDt.budget).toBe(baseDt.budget + 150000);
    expect(getPrestige(boostedDt)).toBeGreaterThanOrEqual(getPrestige(baseDt) + 2);
  });
});
