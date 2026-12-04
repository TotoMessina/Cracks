import { describe, expect, it, vi } from 'vitest';
import { CLUBS, getClubById, setWorld } from '../../data/clubs';
import { createInitialPlayer, resolveKeyMatchResult, simulateFirstHalf, simulateSeasonMatches } from '../career';
import { completeCupFinal, getContinentalEntry, simulateContinental, simulateDomesticCup, resolveSemifinalOutcome } from '../competitions';
import { makeLeagueFixtures, simulateLeagueFixtures } from '../matchEngine';
import { finalizeSeasonState } from '../season';
import { OBJECTIVES } from '../world';

function playerAtBoca(position = 'enganche') {
  const player = createInitialPlayer({ position, initialClubId: 451 });
  return { ...player, age: 26, stats: Object.fromEntries(Object.keys(player.stats).map(stat => [stat, 86])) };
}

describe('career match results', () => {
  it('plays a balanced schedule for an odd number of clubs and records both sides of the same result', () => {
    const clubs = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, reputation: 75 }));
    const first = makeLeagueFixtures(clubs);
    const second = makeLeagueFixtures(clubs, true);
    expect(first).toHaveLength(10);
    expect(second).toEqual(first.map(({ home, away }) => ({ home: away, away: home })));
    const { rows } = simulateLeagueFixtures(clubs, [...first, ...second], { rng: () => 0.01 });
    for (const row of rows) {
      expect(row.w + row.d + row.l).toBe(8);
      expect(row.points).toBe(row.w * 3 + row.d);
    }
  });

  it('counts the played clásico in both league rows and credits a through ball as an assist', () => {
    const p = playerAtBoca();
    const rival = getClubById(p.currentClub.rivals[0]);
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const baseline = simulateFirstHalf(p);
    const event = { id: 'fixture', kind: 'clasico', opponentClubId: rival.id, minigame: 'throughball' };
    const key = resolveKeyMatchResult(p, event, true, false);
    const played = simulateFirstHalf({ ...p, seasonInProgress: { results: [key] } });
    const row = (round, id) => round.leagueRows.find(club => club.clubId === id);
    expect(row(played, p.currentClub.id).points).toBe(row(baseline, p.currentClub.id).points + 2);
    expect(row(played, rival.id).points).toBe(row(baseline, rival.id).points - 1);
    expect(key.contribution).toEqual({ assists: 1 });
    expect(played.assists).toBe(1);
    expect(played.goals).toBe(0);
  });

  it('gives zero appearances, production and influence for a fully sidelined player', () => {
    const player = playerAtBoca('delantero');
    const injury = { type: 'grave', missedMatches: 100 };
    vi.spyOn(Math, 'random').mockReturnValue(0.35);
    const strong = simulateFirstHalf(player, { injury });
    const weak = simulateFirstHalf({ ...player, stats: { ...player.stats, definicion: 50 } }, { injury });
    expect(strong).toMatchObject({ matches: 0, goals: 0, assists: 0, cleanSheets: 0 });
    expect(strong.leagueRows).toEqual(weak.leagueRows);
  });
});

describe('season continuity', () => {
  it('keeps cup winners eligible for the next round exactly once', () => {
    const p = playerAtBoca();
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const cup = simulateDomesticCup(p.currentClub, 96, 0, { deferSemis: true });
    const semi = cup.pendingSemifinal;
    expect(semi).toBeTruthy();
    const progressed = resolveSemifinalOutcome(p.currentClub, { competitions: { cup } }, semi, true);
    const decided = completeCupFinal(progressed.competitions.cup, p.currentClub, false);
    const beaten = new Set();
    for (const round of decided.rounds) {
      const roundIds = round.ties.flatMap(tie => tie.clubIds);
      expect(new Set(roundIds).size).toBe(roundIds.length);
      for (const tie of round.ties) {
        expect(tie.clubIds.some(id => beaten.has(id))).toBe(false);
        expect(tie.clubIds).toContain(tie.winnerId);
        beaten.add(tie.clubIds.find(id => id !== tie.winnerId));
      }
    }
    expect(decided.championId).toBe(semi.finalOpp.opponentClubId);
  });

  it('draws continental opponents from the saved qualifications and uses the key match score in the group', () => {
    const p = playerAtBoca();
    const opponents = CLUBS.filter(c => c.league === 'br_primera').slice(0, 4);
    const entrants = [p.currentClub, ...opponents];
    const qualifications = Object.fromEntries(entrants.map(club => [club.id, { tier: 'main' }]));
    const featured = { opponentClubId: opponents[0].id, score: { gf: 2, ga: 1 } };
    const result = simulateContinental({ name: 'Libertadores', tier: 'main' }, p.currentClub, 85, 0, {
      qualifications, featuredMatch: featured, rng: () => 0.01,
    });
    expect(result.group.opponents).toContain(featured.opponentClubId);
    expect(result.group.matches).toContainEqual({ home: p.currentClub.id, away: featured.opponentClubId, ...featured.score });
    expect(result.group.opponents.every(id => qualifications[id])).toBe(true);
    expect(result.rounds.flatMap(round => round.ties.flatMap(tie => tie.clubIds)).every(id => qualifications[id])).toBe(true);
  });

  it('uses the recorded champion for the Recopa and a transferred club’s recorded qualification', () => {
    const p = playerAtBoca();
    const season = simulateSeasonMatches(p);
    const { next } = finalizeSeasonState(p, season, {
      finals: [{ stage: 'club', kind: 'continental', tier: 'main', tournament: 'Libertadores', won: true, weight: 30 }],
    });
    const champ = next.competitionWorld.continentalChampions['sa:second'];
    expect(champ).toBeTruthy();
    expect(next.pendingSupercups.find(cup => cup.kind === 'continental_supercup')?.opponent.id).toBe(champ);
    const other = CLUBS.find(c => c.id !== p.currentClub.id && !next.competitionWorld.qualifications[c.id]?.tier);
    expect(getContinentalEntry({ ...next, currentClub: other })).toBeNull();
  });

  it('values meeting the club objective even when a player finishes outside the podium', () => {
    const p = { ...playerAtBoca(), idolatry: 30 };
    const season = {
      ...simulateSeasonMatches(p), competitions: null,
      matches: 30, baseMatches: 35, goals: 0, assists: 0, cleanSheets: 0,
      leagueStanding: { position: 15, totalTeams: 22 },
    };
    const survival = finalizeSeasonState(p, { ...season, objective: OBJECTIVES.survive });
    setWorld(p.world);
    const failedTitle = finalizeSeasonState(p, { ...season, objective: OBJECTIVES.title });
    expect(survival.recap.objective.met).toBe(true);
    expect(survival.recap.idolatryGain).toBeGreaterThan(failedTitle.recap.idolatryGain);
  });
});