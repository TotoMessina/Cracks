import { describe, it, expect } from 'vitest';
import {
  createInitialPlayer,
  getKeyStat,
  iconicShirtFor,
  getStatForMinigame,
  pickMinigameType,
  simulateSeasonMatches,
} from '../career';
import {
  createManager,
  normalizeManager,
  sellManagerPlayer,
  swapBenchPlayer,
  simulateManagerSeason,
  applyManagerSeason,
} from '../manager';
import { evaluateTraitUnlocks } from '../traits';

describe('Fase 3 gameplay: Modo DT 3.0 and Defensor position', () => {
  it('supports bench depth, squad rotation, and selling starters in Modo DT 3.0', () => {
    const m = createManager({ clubId: 451 });
    expect(m.squad).toHaveLength(11);
    expect(m.bench).toHaveLength(3);
    expect(m.saleOffers.length).toBeGreaterThan(0);

    const offer = m.saleOffers[0];
    const prevBudget = m.budget;
    const soldRes = sellManagerPlayer(m, offer.id);
    expect(soldRes.ok).toBe(true);
    expect(soldRes.manager.squad).toHaveLength(11);
    expect(soldRes.manager.bench).toHaveLength(3);
    expect(soldRes.manager.budget).toBe(prevBudget + offer.amount);
    expect(soldRes.manager.squad.some(p => p.id === offer.playerId)).toBe(false);

    const swapped = swapBenchPlayer(soldRes.manager, soldRes.manager.squad[0].id, soldRes.manager.bench[0].id);
    expect(swapped.ok).toBe(true);
    expect(swapped.manager.squad).toHaveLength(11);
    expect(swapped.manager.bench).toHaveLength(3);

    const normalized = normalizeManager({ ...swapped.manager, bench: undefined });
    expect(normalized.bench).toHaveLength(3);

    const sim = simulateManagerSeason(swapped.manager);
    const next = applyManagerSeason(swapped.manager, sim);
    expect(next.bench).toHaveLength(3);
    expect(next.saleOffers.length).toBeGreaterThan(0);
  });

  it('supports 4th playable position defensor with tackle minigame and muralla trait', () => {
    const def = createInitialPlayer({ position: 'defensor', initialClubId: 451, archetype: 'pibe_maravilla' });
    expect(def.shirtNumber).toBe(2);
    expect(iconicShirtFor('defensor')).toBe(2);
    expect(getKeyStat('defensor')).toBe('marca');
    expect(def.stats).toHaveProperty('marca');
    expect(def.stats).toHaveProperty('cruce');
    expect(def.stats).toHaveProperty('juego_aereo');

    const stat = getStatForMinigame({ ...def, stats: { ...def.stats, cruce: 90, marca: 80 } }, 'tackle');
    expect(stat).toBe(Math.round(90 * 0.55 + 80 * 0.45));

    const types = new Set(Array.from({ length: 80 }, () => pickMinigameType({ ...def, playstyle: 'habilidoso' })));
    expect(types.has('tackle')).toBe(true);
    expect(types.has('header')).toBe(true);

    const season = simulateSeasonMatches(def);
    expect(season.cleanSheets).toBeGreaterThan(0);

    const traitRes = evaluateTraitUnlocks({ ...def, totalCleanSheets: 46 });
    expect(traitRes.traits).toContain('muralla');
  });
});
