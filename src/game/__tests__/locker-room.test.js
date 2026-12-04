import { describe, expect, it } from 'vitest';
import { getClubById } from '../../data/clubs';
import { createInitialPlayer, getSquadRole, normalizePlayer, simulateSeasonMatches } from '../career';
import { finalizeSeasonState } from '../season';
import { changeClubLockerRoom, evolveLockerRoom, getPositionCompetitor, resolveTeammateAction, teammateProductionBonus } from '../teammates';

const teammateIn = (teammates, kind) => teammates.find(teammate => teammate.kind === kind);

function setTeammates(player, updates) {
  return player.teammates.map(teammate => ({ ...teammate, ...updates[teammate.kind] }));
}

function evolve(player, rng) {
  return evolveLockerRoom({
    teammates: player.teammates, club: player.currentClub, position: player.position,
    overall: 75, season: player.seasonsPlayed + 1, rng,
  });
}

describe('living locker room', () => {
  it('sells a successful partner, resets the new partnership and keeps the other bonds', () => {
    const p = createInitialPlayer({ initialClubId: 1001 });
    const level = p.currentClub.reputation;
    const player = { ...p, teammates: setTeammates(p, {
      socio: { age: 24, ovr: level + 6, affinity: 88, yearsLeft: 3 },
      competidor: { age: 27, ovr: level, affinity: 76, yearsLeft: 4 },
      capitan: { age: 31, ovr: level, yearsLeft: 4 },
    }) };
    const previous = teammateIn(player.teammates, 'socio');
    const result = evolve(player, () => 0);
    const newcomer = teammateIn(result.teammates, 'socio');
    expect(result.changes).toContainEqual(expect.objectContaining({ type: 'sold', name: previous.name, incoming: newcomer.name }));
    expect(newcomer.id).not.toBe(previous.id);
    expect(result.chemistryLoss).toBe(4);
    expect(teammateIn(result.teammates, 'competidor')).toMatchObject({ age: 28, affinity: 76 });
    expect(teammateProductionBonus({ ...player, teammates: result.teammates }).goalsDelta)
      .toBeLessThan(teammateProductionBonus(player).goalsDelta);
    expect(previous.affinity).toBe(88);
  });

  it('replaces an old captain on retirement and records it in the season recap', () => {
    const p = createInitialPlayer({ initialClubId: 451 });
    const player = { ...p, teammates: setTeammates(p, { capitan: { age: 38, affinity: 88 } }) };
    const captain = teammateIn(player.teammates, 'capitan');
    const { next, recap } = finalizeSeasonState(player, simulateSeasonMatches(player));
    const replacement = teammateIn(next.teammates, 'capitan');
    expect(recap.lockerRoomChanges).toContainEqual(expect.objectContaining({ type: 'retired', name: captain.name, incoming: replacement.name }));
    expect(replacement.id).not.toBe(captain.id);
    expect(next.lastRecap.lockerRoomChanges).toEqual(recap.lockerRoomChanges);
  });

  it('lets a promoted prospect become the same rival used for minutes and training', () => {
    const p = createInitialPlayer({ initialClubId: 451 });
    const player = { ...p, age: 26, stats: Object.fromEntries(Object.keys(p.stats).map(stat => [stat, 77])), teammates: setTeammates(p, {
      competidor: { age: 26, ovr: 76, affinity: 72, yearsLeft: 4 },
      canterano: { age: 19, ovr: 75, potential: 89, affinity: 56, yearsLeft: 4 },
    }) };
    const result = evolve(player, () => 0.99);
    const youth = teammateIn(result.teammates, 'canterano');
    const progressed = { ...player, teammates: result.teammates };
    expect(youth).toMatchObject({ age: 20, ovr: 80, firstTeam: true });
    expect(result.changes).toContainEqual(expect.objectContaining({ type: 'promoted', name: youth.name }));
    expect(getPositionCompetitor(progressed.teammates).id).toBe(youth.id);
    expect(getSquadRole(progressed)).toMatchObject({ competitor: youth.name, competitorOverall: youth.ovr });
    expect(getSquadRole(progressed).factor).toBeLessThan(getSquadRole(player).factor);
    expect(getPositionCompetitor(resolveTeammateAction(progressed, 'competir').next.teammates).affinity).toBe(51);
  });

  it('adds a youth prospect to an old save and remembers the competition when returning from a loan', () => {
    const p = createInitialPlayer({ initialClubId: 451 });
    const home = p.currentClub;
    const loan = getClubById(1001);
    const player = normalizePlayer({ ...p, teammates: p.teammates.slice(0, 3).map(teammate => ({
      ...teammate, age: teammate.kind === 'capitan' ? 30 : 24, ovr: home.reputation - 5, affinity: 78, yearsLeft: 4,
    })) });
    const incumbent = teammateIn(player.teammates, 'competidor');
    expect(player.teammates).toHaveLength(4);
    const away = normalizePlayer(JSON.parse(JSON.stringify({
      ...player, ...changeClubLockerRoom(player, loan, 75), currentClub: loan, seasonsPlayed: player.seasonsPlayed + 1,
    })));
    const projected = getSquadRole(away, { club: home });
    const returning = changeClubLockerRoom(away, home, 75);
    expect(teammateIn(returning.teammates, 'competidor')).toMatchObject({ id: incumbent.id, age: 25, affinity: 78, name: incumbent.name });
    expect(projected.competitor).toBe(getPositionCompetitor(returning.teammates).name);
    expect(away.lockerRooms[home.id].teammates).toEqual(player.teammates);
  });
});
