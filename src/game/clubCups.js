import { simulateLeagueFixtures } from './matchEngine';
import { shuffle } from './tournamentGames';

const roundsBySize = {
  2: 'Final', 4: 'Semifinal', 8: 'Cuartos de final', 16: 'Octavos de final',
  32: 'Dieciseisavos de final', 64: 'Treintaidosavos de final',
};

const opponentInfo = (opponent) => ({
  opponent: opponent.name, opponentClubId: opponent.id, opponentRep: opponent.reputation,
});

function tieChance(aPower, bPower, adjustment, domestic) {
  const spread = domestic ? 60 : 50;
  return Math.max(0.15, Math.min(domestic ? 0.8 : 0.85, 0.5 + (aPower - bPower) / spread + adjustment));
}

export function clubCupWinner(a, b, { domestic = false, rng = Math.random } = {}) {
  return rng() < tieChance(a.reputation, b.reputation, 0, domestic) ? a.id : b.id;
}

function playBracket(entrants, result, { club, power, adj = 0, deferSemis = false, kind, rng = Math.random }) {
  let teams = shuffle(entrants, rng);
  const domestic = kind === 'cup';
  const size = 2 ** Math.ceil(Math.log2(teams.length));
  teams = [...teams, ...Array(size - teams.length).fill(null)];
  result.rounds = [];
  while (teams.length >= 2) {
    const name = roundsBySize[teams.length] || 'Primera ronda';
    const round = { name, ties: [] };
    result.rounds.push(round);
    const winners = [];
    let pendingSemi = null;
    const half = teams.length / 2;
    for (let index = 0; index < half; index += 1) {
      const first = teams[index];
      const second = teams[index + half];
      const bothPlaying = first && second;
      if (!bothPlaying) {
        winners.push(first || second);
        continue;
      }
      const involved = first.id === club?.id || second.id === club?.id;
      const [a, b] = second.id === club?.id ? [second, first] : [first, second];
      const chance = tieChance(involved ? power : a.reputation, b.reputation, involved ? adj : 0, domestic);
      const tie = { clubIds: [a.id, b.id] };
      round.ties.push(tie);
      if (involved) {
        result.reached = name;
        if (teams.length === 2) {
          result.final = opponentInfo(b);
          return result;
        }
        if (teams.length === 4 && deferSemis) {
          pendingSemi = {
            kind, tier: result.tier, tournament: result.name, ...opponentInfo(b),
            difficulty: domestic ? (b.reputation >= 85 ? 'medium' : 'normal')
              : (result.tier === 'main' ? 'hard' : result.tier === 'second' ? 'medium' : 'normal'),
            baseWinProb: chance,
          };
          continue;
        }
      }
      const winner = rng() < chance ? a : b;
      tie.winnerId = winner.id;
      winners.push(winner);
      if (involved && winner.id !== club.id) {
        result.eliminatedBy = b.name;
        if (domestic && b.reputation < power - 10) result.upset = `Batacazo de ${b.name}`;
      } else if (involved && domestic && b.reputation > power + 8 && !result.upset) {
        result.upset = `Le ganaste a ${b.name}`;
      }
    }
    if (pendingSemi) {
      result.pendingSemifinal = { ...pendingSemi, finalOpp: opponentInfo(winners[0]) };
      return result;
    }
    teams = winners;
  }
  result.championId = teams[0]?.id ?? null;
  return result;
}

export function playDomesticCup(entrants, name, options = {}) {
  if (entrants.length < 4) return null;
  const result = { name, reached: null, eliminatedBy: null, final: null, upset: null };
  return playBracket(entrants, result, { ...options, kind: 'cup' });
}

export function playContinentalCup(entrants, entry, { club, power, adj = 0, deferSemis = false, featuredMatch, rng = Math.random } = {}) {
  if (entrants.length < 2) return null;
  const result = { ...entry, group: null, reached: 'Fase de grupos', eliminatedBy: null, final: null };
  const featured = club && entrants.find(c => c.id === featuredMatch?.opponentClubId && c.id !== club.id);
  const shuffled = shuffle(entrants.filter(c => c.id !== featured?.id && c.id !== club?.id), rng);
  const groupCount = Math.ceil(entrants.length / 4);
  const groups = Array.from({ length: groupCount }, () => []);
  if (club) groups[0].push(club);
  if (featured) groups[0].push(featured);
  for (const team of shuffled) {
    groups.reduce((smallest, group) => group.length < smallest.length ? group : smallest).push(team);
  }
  const advancing = [];
  for (const group of groups) {
    const fixtures = [];
    for (let i = 0; i < group.length; i += 1) {
      for (let j = i + 1; j < group.length; j += 1) {
        fixtures.push({ home: group[i].id, away: group[j].id }, { home: group[j].id, away: group[i].id });
      }
    }
    const overrides = group.includes(featured) ? { [`${club.id}:${featured.id}`]: featuredMatch.score } : {};
    const { rows, matches } = simulateLeagueFixtures(group, fixtures, {
      powerByClub: club ? { [club.id]: power + adj * 50 } : {},
      overrides, rng,
    });
    if (club && group.some(c => c.id === club.id)) {
      const position = rows.findIndex(row => row.clubId === club.id) + 1;
      result.group = {
        points: rows[position - 1].points, position, advanced: position <= 2,
        opponents: group.filter(c => c.id !== club.id).map(c => c.id), matches,
      };
    }
    advancing.push(...rows.slice(0, 2).map(row => group.find(c => c.id === row.clubId)));
  }
  return playBracket(advancing, result, { club, power, adj, deferSemis, kind: 'continental', rng });
}