import { describe, it, expect } from 'vitest';
import {
  createInitialPlayer,
  normalizePlayer,
  getInjuryRisk,
  applySeasonDevelopment,
} from '../career';
import {
  generateClubTeammates,
  teammateProductionBonus,
  resolveTeammateAction,
  advanceTeammates,
} from '../teammates';
import { createManager } from '../manager';
import { STORE_ITEMS } from '../../data/store';
import { getClubById } from '../../data/clubs';

describe('Fase 2 gameplay: teammates and veteran endgame -> DT bridge', () => {
  it('generates the three familiar club roles and an academy prospect, and scales affinity bonuses', () => {
    const p = createInitialPlayer({ position: 'delantero', initialClubId: 451 });
    expect(p.teammates.map(t => t.kind)).toEqual(['socio', 'competidor', 'capitan', 'canterano']);

    const boosted = {
      ...p,
      teammates: p.teammates.map(t => ({ ...t, affinity: 85 })),
    };
    const prod = teammateProductionBonus(boosted);
    expect(prod.goalsDelta).toBeGreaterThan(0);
    expect(prod.assistsDelta).toBeGreaterThan(0);
    expect(prod.powerDelta).toBeGreaterThan(0);

    const act = resolveTeammateAction({ ...p, form: 0, energy: 90 }, 'paredes');
    expect(act.next.energy).toBe(86);
    expect(act.next.form).toBe(1);
    expect(act.next.seasonBoosts.teammateActionDone).toBe(true);
    expect(act.next.teammates.find(t => t.kind === 'socio').affinity).toBeGreaterThan(
      p.teammates.find(t => t.kind === 'socio').affinity
    );

    const aged = advanceTeammates(p.teammates, { wonFinal: true, goodSeason: true });
    expect(aged[0].age).toBe(p.teammates[0].age + 1);
    expect(aged[0].affinity).toBeGreaterThan(p.teammates[0].affinity);

    const otherClubList = generateClubTeammates(getClubById(1001), 'arquero', 70);
    expect(otherClubList[0].posLabel).toBe('Central');
  });

  it('adds veteran endgame store items (preparador_elite & dueno_club_ascenso) and reduces injury risk', () => {
    expect(STORE_ITEMS.some(i => i.id === 'preparador_elite')).toBe(true);
    expect(STORE_ITEMS.some(i => i.id === 'dueno_club_ascenso')).toBe(true);

    const base = normalizePlayer({
      ...createInitialPlayer({ position: 'delantero', initialClubId: 451 }),
      age: 34,
      energy: 70,
    });
    const withTrainer = { ...base, lifestyle: ['preparador_elite'] };
    expect(getInjuryRisk(withTrainer)).toBeLessThanOrEqual(getInjuryRisk(base));

    const dev = applySeasonDevelopment(withTrainer, { goals: 15, assists: 5, cleanSheets: 0, matches: 30 });
    expect(dev.stats).toBeTruthy();
  });

  it('bridges owner legacy and El Heredero directly into Modo DT', () => {
    const standard = createManager({ clubId: 1001, legacy: null });
    const ownerDt = createManager({
      clubId: 1001,
      legacy: {
        isClubOwner: true,
        personalFortuneBonus: 500000,
        heirInfo: { name: 'Mateo Jr. Rojas', ovr: 81 },
      },
    });
    expect(ownerDt.budget).toBeGreaterThan(standard.budget * 1.4);
    const heir = ownerDt.squad.find(s => s.isHeir);
    expect(heir).toBeTruthy();
    expect(heir.name).toBe('Mateo Jr. Rojas');
    expect(heir.ovr).toBe(81);
  });
});
