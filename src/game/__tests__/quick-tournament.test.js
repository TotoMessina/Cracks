import { describe, it, expect } from 'vitest';
import {
  QUICK_TOURNAMENTS,
  getTeamsForQuickTournament,
  createQuickTournament,
  playQuickGroupMatch,
  advanceQuickKnockout,
} from '../quickTournament';

describe('Fase 4 gameplay: Modo Torneo Rápido', () => {
  it('lists valid teams for Mundial, Libertadores, and Champions', () => {
    expect(QUICK_TOURNAMENTS).toHaveLength(3);
    const wcTeams = getTeamsForQuickTournament('mundial');
    const libTeams = getTeamsForQuickTournament('libertadores');
    const uclTeams = getTeamsForQuickTournament('champions');

    expect(wcTeams.some(t => t.id === 'ar')).toBe(true);
    expect(libTeams.length).toBeGreaterThanOrEqual(8);
    expect(uclTeams.length).toBeGreaterThanOrEqual(8);
  });

  it('plays 3 group matches, advances top 2 to quarterfinals, and crowns champion through knockouts', () => {
    let t = createQuickTournament({ kind: 'libertadores', teamId: 451, position: 'defensor', difficulty: 'normal' });
    expect(t.stage).toBe('group');
    expect(t.groupTeams).toHaveLength(4);
    expect(t.player.position).toBe('defensor');

    for (let i = 0; i < 3; i++) {
      t = playQuickGroupMatch(t, { playedKeyPlay: true, wonKeyPlay: true }, () => 0.5);
    }
    expect(t.stage).toBe('quarter');
    expect(t.log).toHaveLength(3);

    t = advanceQuickKnockout(t, true);
    expect(t.stage).toBe('semi');
    t = advanceQuickKnockout(t, true);
    expect(t.stage).toBe('final');
    t = advanceQuickKnockout(t, true);
    expect(t.stage).toBe('champion');

    const lostSemi = advanceQuickKnockout(
      { ...createQuickTournament({ kind: 'mundial', teamId: 'ar' }), stage: 'semi', currentOpponent: { shortName: 'Brasil' } },
      false
    );
    expect(lostSemi.stage).toBe('eliminated');
  });
});
