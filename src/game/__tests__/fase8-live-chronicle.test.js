import { describe, expect, it } from 'vitest';
import { applyLiveMomentChoice, buildLiveMatchMoments, createLiveChronicle } from '../matchEngine';

describe('Fase 8: Crónica en vivo minuto a minuto', () => {
  it('adapts 3 tactical moments by match kind and position', () => {
    const clasicoFw = buildLiveMatchMoments({ kind: 'clasico', position: 'delantero', opponentName: 'River Plate' });
    expect(clasicoFw).toHaveLength(3);
    expect(clasicoFw[0].minute).toBe(23);
    expect(clasicoFw[0].headline).toContain('River Plate');

    const cupGk = buildLiveMatchMoments({ kind: 'copa', position: 'arquero', opponentName: 'Flamengo' });
    expect(cupGk).toHaveLength(3);
    expect(cupGk[0].text).toContain('Flamengo');
    expect(cupGk[0].options[0].label).toContain('cortar');
  });

  it('steps through all 3 minutes, updates live score & tactical momentum, and locks on done', () => {
    let c = createLiveChronicle({ kind: 'clasico', position: 'enganche', opponentName: 'Racing' });
    expect(c.done).toBe(false);
    expect(c.bonus).toBe(0);

    // Sequence [0.1, 0.9] triggers goal for us and keeps rival at 0
    const rolls = [0.1, 0.9];
    c = applyLiveMomentChoice(c, 0, () => rolls.shift());
    expect(c.index).toBe(1);
    expect(c.gf).toBe(1);
    expect(c.ga).toBe(0);
    expect(c.bonus).toBe(4);
    expect(c.log).toHaveLength(1);

    c = applyLiveMomentChoice(c, 1, () => 0.99);
    expect(c.index).toBe(2);
    expect(c.bonus).toBe(6);

    c = applyLiveMomentChoice(c, 0, () => 0.5);
    expect(c.done).toBe(true);
    expect(c.bonus).toBe(10);
    expect(c.log).toHaveLength(3);

    // Extra call after completion is a safe no-op
    const locked = applyLiveMomentChoice(c, 0);
    expect(locked).toBe(c);
  });
});
