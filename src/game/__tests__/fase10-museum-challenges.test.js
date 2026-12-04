import { describe, expect, it } from 'vitest';
import { createInitialPlayer } from '../career';
import { buildCareerMuseum } from '../records';
import { challengeStartClub, newChallenge, updateChallenge, weeklyChallengePreset } from '../challenges';
import { getClubById } from '../../data/clubs';

describe('Fase 10: Museo Histórico, Escenarios de Reto y Semilla Semanal', () => {
  it('computes career museum metrics, retired jerseys, best season and clasico/final rates', () => {
    const base = createInitialPlayer({ name: 'Riquelme Jr', position: 'enganche', initialClubId: 451 });
    const p = {
      ...base,
      totalMatches: 220,
      totalGoals: 78,
      totalAssists: 102,
      clasicosWon: 9,
      clasicosLost: 3,
      finalsRecord: { won: 4, lost: 1 },
      shirtNumber: 10,
      hasStatue: true,
      statueClubId: 451,
      recordsBroken: ['club:451'],
      clubHistory: [
        { clubId: 451, clubName: 'Boca Juniors', seasons: 7, matches: 220, goals: 78, titles: 5, maxIdolatry: 98, leftAsRival: false },
      ],
      seasonHistory: [
        { year: 2028, age: 18, clubName: 'Boca Juniors', clubLeague: 'arg_primera', matches: 35, goals: 12, assists: 15 },
        { year: 2031, age: 21, clubName: 'Boca Juniors', clubLeague: 'arg_primera', matches: 38, goals: 21, assists: 19 },
      ],
    };

    const museum = buildCareerMuseum(p);
    expect(museum.perMatch).toBe(0.82);
    expect(museum.clasicosRate).toBe(75);
    expect(museum.finalsRate).toBe(80);
    expect(museum.bestSeason.year).toBe(2031);
    expect(museum.retiredJerseys).toHaveLength(1);
    expect(museum.retiredJerseys[0]).toMatchObject({ clubId: 451, shirt: 10 });
    expect(museum.brokenCount).toBe(1);
    expect(museum.leaguesPlayed).toContain('Liga Profesional');
  });

  it('supports lejos_elite and gigante_caido challenge progression + deterministic weekly preset', () => {
    const startClub = challengeStartClub('gigante_caido', 'arg_ascenso');
    expect(startClub).toBeTruthy();

    const awayBase = createInitialPlayer({ initialClubId: 451 });
    const withLejos = { ...awayBase, challenge: newChallenge('lejos_elite', awayBase.currentClub) };
    const won = updateChallenge(withLejos, { wonBallon: true });
    expect(won.challenge.status).toBe('done');

    const top5Club = getClubById(5001);
    const failed = updateChallenge({ ...withLejos, currentClub: top5Club }, { titles: [] });
    expect(failed.challenge.status).toBe('failed');

    const gigBase = createInitialPlayer({ initialClubId: startClub.id });
    const promotedClub = { ...startClub, league: 'arg_primera' };
    const gigWin = updateChallenge(
      { ...gigBase, currentClub: promotedClub, challenge: newChallenge('gigante_caido', startClub) },
      { titles: [{ kind: 'league', title: 'Liga Profesional' }] },
    );
    expect(gigWin.challenge.status).toBe('done');

    const d = new Date('2026-12-04T12:00:00Z');
    expect(weeklyChallengePreset(d)).toEqual(weeklyChallengePreset(d));
    expect(weeklyChallengePreset(d).code).toMatch(/^SEM-2026-W\d{2}$/);
  });
});
