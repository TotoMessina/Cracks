import { describe, it, expect, afterEach, vi } from 'vitest';
import { resolveDilemmaOption, describeActions } from '../dilemmaEngine';
import { DILEMMAS, getRandomDilemma } from '../../data/dilemmas';
import { createInitialPlayer, normalizePlayer } from '../career';
import { finalizeSeasonState } from '../season';
import { getClubById } from '../../data/clubs';
import { mockRandom } from './helpers';

afterEach(() => vi.restoreAllMocks());

const player = () => normalizePlayer({ ...createInitialPlayer({ initialClubId: 451 }), seasonsPlayed: 5, age: 21 });
const option = (id, i) => {
  const d = DILEMMAS.find(x => x.id === id);
  return [d, d.options[i]];
};

describe('dilemma data', () => {
  it('every dilemma has two options with outcome text', () => {
    DILEMMAS.forEach(d => {
      expect(d.options.length).toBeGreaterThanOrEqual(2);
      d.options.forEach(o => expect(o.outcome || o.actions?.some(a => a.type === 'gamble')).toBeTruthy());
    });
  });

  it('every follow-up action points to an existing follow-up dilemma', () => {
    const ids = new Set(DILEMMAS.map(d => d.id));
    DILEMMAS.flatMap(d => d.options).flatMap(o => o.actions || []).filter(a => a.type === 'followUp')
      .forEach(a => expect(ids.has(a.dilemmaId)).toBe(true));
  });

  it('follow-up-only dilemmas never appear at random', () => {
    const followUps = new Set(DILEMMAS.filter(d => d.followUpOnly).map(d => d.id));
    const career = player();
    for (let i = 0; i < 500; i++) expect(followUps.has(getRandomDilemma(career, []).id)).toBe(false);
  });

  it('position-restricted dilemmas match the player position (goalkeepers never get outfield-only dilemmas)', () => {
    const gk = createInitialPlayer({ position: 'arquero', initialClubId: 451 });
    const outfieldOnly = new Set(DILEMMAS.filter(d => d.positions && !d.positions.includes('arquero')).map(d => d.id));
    for (let i = 0; i < 300; i++) {
      const d = getRandomDilemma(gk, []);
      expect(outfieldOnly.has(d.id)).toBe(false);
    }
  });

  it('contextual dilemmas only appear when context matches and clasicosLost tracks derby defeats', () => {
    const saPlayer = player();
    const loanOnly = new Set(DILEMMAS.filter(d => d.context === 'loan').map(d => d.id));
    const euOnly = new Set(DILEMMAS.filter(d => d.context === 'europe').map(d => d.id));
    for (let i = 0; i < 150; i++) {
      const id = getRandomDilemma(saPlayer, []).id;
      expect(loanOnly.has(id)).toBe(false);
      expect(euOnly.has(id)).toBe(false);
    }

    // Loan player can draw loan dilemmas; European player can draw Europe dilemmas (and never SA ones)
    const onLoan = { ...saPlayer, loan: { parentClubId: 451, parentClubName: 'Boca', parentIdolatry: 20, year: 2026 } };
    const sawLoan = Array.from({ length: 40 }, () => getRandomDilemma(onLoan, []).context).includes('loan');
    expect(sawLoan).toBe(true);

    const inEurope = { ...saPlayer, currentClub: getClubById(5001) };
    const saOnly = new Set(DILEMMAS.filter(d => d.context === 'south_america').map(d => d.id));
    let sawEu = false;
    for (let i = 0; i < 40; i++) {
      const d = getRandomDilemma(inEurope, []);
      expect(saOnly.has(d.id)).toBe(false);
      if (d.context === 'europe') sawEu = true;
    }
    expect(sawEu).toBe(true);

    // Losing two derbies increments clasicosLost and unlocks clasico_slump dilemma
    const { next } = finalizeSeasonState(saPlayer, {
      matches: 30, goals: 10, assists: 5, cleanSheets: 0, earnings: 50000,
      keyMatches: [
        { kind: 'clasico', won: false, stakes: { lose: {} } },
        { kind: 'clasico', won: false, stakes: { lose: {} } },
      ],
    }, { finals: [] });
    expect(next.clasicosLost).toBe(2);
    const sawSlump = Array.from({ length: 40 }, () => getRandomDilemma(next, []).context).includes('clasico_slump');
    expect(sawSlump).toBe(true);
  });

  it('family child dilemma fires between 24 and 28 and updates player.family', () => {
    const young = { ...player(), age: 21 };
    expect(Array.from({ length: 100 }, () => getRandomDilemma(young, []).id)).not.toContain('familia_llegada_hijo');

    const fatherAge = { ...player(), age: 26, family: { partner: 'Estable', hasChild: false, childBornAge: null, childMentored: false } };
    const [d, o] = option('familia_llegada_hijo', 0);
    const { next } = resolveDilemmaOption(fatherAge, d, o);
    expect(next.family.hasChild).toBe(true);
    expect(next.family.childBornAge).toBe(26);
    expect(Array.from({ length: 60 }, () => getRandomDilemma(next, []).id)).not.toContain('familia_llegada_hijo');
  });
});

describe('consequences', () => {
  it('accepting the petrodollars really moves you to Saudi Arabia', () => {
    const [d, o] = option('oferta_petrodolares', 1);
    const { next, result } = resolveDilemmaOption(player(), d, o);
    expect(next.currentClub.league).toBe('sau_pro');
    expect(next.contract.years).toBe(3);
    expect(result.transferredTo.id).toBe(next.currentClub.id);
    expect(next.moments.at(-1).type).toBe('transfer');
  });

  it('the referee rant costs a 2-match suspension next season', () => {
    const [d, o] = option('arbitraje_prensa', 0);
    const { next } = resolveDilemmaOption(player(), d, o);
    expect(next.nextSeasonMods.suspension).toBe(2);
  });

  it('the bribe schedules an investigation for next season', () => {
    const [d, o] = option('apuestas_clandestinas', 1);
    const { next } = resolveDilemmaOption(player(), d, o);
    expect(next.scheduledDilemmas).toEqual([{ id: 'apuestas_investigacion', dueSeason: 6 }]);
    expect(getRandomDilemma(next, []).id).not.toBe('apuestas_investigacion');
    expect(getRandomDilemma({ ...next, seasonsPlayed: 6 }, []).id).toBe('apuestas_investigacion');
  });

  it('crypto is a real gamble', () => {
    const [d, o] = option('inversion_criptos', 0);
    mockRandom(0.01);
    expect(resolveDilemmaOption(player(), d, o).next.money).toBeGreaterThan(player().money);
    vi.restoreAllMocks();
    mockRandom(0.99);
    expect(resolveDilemmaOption(player(), d, o).next.money).toBeLessThan(player().money);
  });

  it('describes lasting consequences before you choose', () => {
    const [, o] = option('cambio_representante', 0);
    expect(describeActions(o).length).toBe(1);
  });
});
