import { describe, it, expect } from 'vitest';
import {
  PARTY_MINIGAMES,
  checkTaTeTiWinner,
  pickTaTeTiMove,
  createMemotestDeck,
  trucoRank,
  dealTrucoHand,
  resolveTrucoTricks,
  pickTrucoAiCard,
  envidoScore,
  shouldAcceptEnvido,
} from '../tournamentGames';
import {
  createInitialPlayer,
  pickTournamentMinigames,
  pickKeyMatchMinigame,
  getStatForMinigame,
  MINIGAME_LABEL,
} from '../career';

describe('tournament non-football minigames', () => {
  it('enforces real Argentine Truco card hierarchy and deals 6 unique cards', () => {
    const order = [
      { number: 1, suit: 'espada' },
      { number: 1, suit: 'basto' },
      { number: 7, suit: 'espada' },
      { number: 7, suit: 'oro' },
      { number: 3, suit: 'copa' },
      { number: 2, suit: 'espada' },
      { number: 1, suit: 'oro' },
      { number: 12, suit: 'basto' },
      { number: 11, suit: 'espada' },
      { number: 10, suit: 'oro' },
      { number: 7, suit: 'basto' },
      { number: 6, suit: 'copa' },
      { number: 5, suit: 'espada' },
      { number: 4, suit: 'oro' },
    ].map(trucoRank);

    for (let i = 0; i < order.length - 1; i++) {
      expect(order[i]).toBeGreaterThan(order[i + 1]);
    }

    const { playerHand, aiHand } = dealTrucoHand();
    expect(playerHand).toHaveLength(3);
    expect(aiHand).toHaveLength(3);
    const ids = new Set([...playerHand, ...aiHand].map(c => c.id));
    expect(ids.size).toBe(6);
  });

  it('resolves Truco 3-trick parda rules accurately', () => {
    expect(resolveTrucoTricks(['player', 'player'])).toBe('player');
    expect(resolveTrucoTricks(['ai', 'ai'])).toBe('ai');
    expect(resolveTrucoTricks(['parda', 'ai'])).toBe('ai');
    expect(resolveTrucoTricks(['player', 'parda'])).toBe('player');
    expect(resolveTrucoTricks(['player', 'ai', 'parda'])).toBe('player');
    expect(resolveTrucoTricks(['parda', 'parda', 'parda'], true)).toBe('player');
    expect(resolveTrucoTricks(['player'])).toBeNull();

    const aiCard = pickTrucoAiCard(
      [
        { id: '4_oro', number: 4, suit: 'oro', rank: 1 },
        { id: '3_copa', number: 3, suit: 'copa', rank: 10 },
      ],
      { id: '12_oro', number: 12, suit: 'oro', rank: 7 },
      0,
      0,
      0,
      'hard',
      () => 0.1
    );
    expect(aiCard.id).toBe('3_copa');
  });

  it('detects Ta-Te-Ti winners and blocks/finishes on hard difficulty', () => {
    expect(checkTaTeTiWinner(['X', 'X', 'X', null, 'O', null, 'O', null, null])?.winner).toBe('X');
    expect(checkTaTeTiWinner(['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'])?.winner).toBe('draw');

    // AI takes immediate winning move at index 2
    const winMove = pickTaTeTiMove(['O', 'O', null, 'X', 'X', null, null, null, null], 'O', 'X', 'hard', () => 0.01);
    expect(winMove).toBe(2);

    // AI blocks player threat at index 5
    const blockMove = pickTaTeTiMove(['O', null, null, 'X', 'X', null, null, null, null], 'O', 'X', 'hard', () => 0.01);
    expect(blockMove).toBe(5);
  });

  it('builds balanced Memotest decks with exact pairs', () => {
    const deck = createMemotestDeck(6);
    expect(deck).toHaveLength(12);
    const counts = deck.reduce((acc, c) => {
      acc[c.symbolId] = (acc[c.symbolId] || 0) + 1;
      return acc;
    }, {});
    expect(Object.keys(counts)).toHaveLength(6);
    expect(Object.values(counts).every(v => v === 2)).toBe(true);
  });

  it('selects 3 distinct tournament minigames mixing party games and football, and exposes stats/labels', () => {
    const player = createInitialPlayer({ position: 'delantero' });
    const roundSet = pickTournamentMinigames(player);
    expect(roundSet).toHaveLength(3);
    expect(new Set(roundSet).size).toBe(3);
    const partyCount = roundSet.filter(t => PARTY_MINIGAMES.includes(t)).length;
    expect(partyCount).toBe(2);

    PARTY_MINIGAMES.forEach(type => {
      expect(MINIGAME_LABEL[type]).toBeTruthy();
      expect(getStatForMinigame(player, type)).toBeGreaterThan(0);
    });

    const copaPicks = new Set(Array.from({ length: 60 }, (_, i) => pickKeyMatchMinigame(player, 'copa', () => (i % 10) / 10)));
    expect(PARTY_MINIGAMES.some(t => copaPicks.has(t))).toBe(true);

    const classicOnly = pickTournamentMinigames(player, Math.random, 'clasicos');
    expect(classicOnly).toHaveLength(3);
    expect(classicOnly.every(t => PARTY_MINIGAMES.includes(t))).toBe(true);

    const futbolOnly = pickTournamentMinigames(player, Math.random, 'futbol');
    expect(futbolOnly).toHaveLength(3);
    expect(futbolOnly.every(t => !PARTY_MINIGAMES.includes(t))).toBe(true);
  });

  it('computes Envido scores accurately and applies tie-break advantage', () => {
    expect(envidoScore([
      { number: 7, suit: 'espada' },
      { number: 6, suit: 'espada' },
      { number: 1, suit: 'basto' },
    ])).toBe(33);

    expect(envidoScore([
      { number: 12, suit: 'oro' },
      { number: 5, suit: 'oro' },
      { number: 4, suit: 'copa' },
    ])).toBe(25);

    expect(envidoScore([
      { number: 7, suit: 'espada' },
      { number: 5, suit: 'basto' },
      { number: 11, suit: 'oro' },
    ])).toBe(7);

    expect(shouldAcceptEnvido([
      { number: 7, suit: 'oro' },
      { number: 6, suit: 'oro' },
      { number: 1, suit: 'copa' },
    ], 'normal', 0, () => 0.5)).toBe(true);

    // Envido winner breaks 1-1 + 3rd parda tie
    expect(resolveTrucoTricks(['ai', 'player', 'parda'], true, 'player')).toBe('player');
  });
});
