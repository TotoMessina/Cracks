/**
 * Pure logic for non-football tournament minigames:
 * - Ta-Te-Ti (Tic-Tac-Toe)
 * - Memotest (Memory pairs)
 * - Truco Argentino (1-hand 3-trick Spanish deck duel)
 */

export const PARTY_MINIGAMES = ['tateti', 'memotest', 'truco', 'ppt'];

// ---------------------------------------------------------------------------
// Ta-Te-Ti
// ---------------------------------------------------------------------------

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function checkTaTeTiWinner(board) {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every(Boolean)) return { winner: 'draw', line: null };
  return null;
}

function findCompletingCell(board, mark) {
  for (const [a, b, c] of WIN_LINES) {
    const vals = [board[a], board[b], board[c]];
    if (vals.filter(v => v === mark).length === 2 && vals.includes(null)) {
      return [a, b, c][vals.indexOf(null)];
    }
  }
  return -1;
}

export function pickTaTeTiMove(board, aiMark = 'O', playerMark = 'X', difficulty = 'normal', rng = Math.random) {
  const open = board.map((v, i) => (v === null ? i : -1)).filter(i => i >= 0);
  if (!open.length) return -1;

  const winChance = difficulty === 'hard' ? 0.98 : difficulty === 'medium' ? 0.85 : 0.65;
  const blockChance = difficulty === 'hard' ? 0.95 : difficulty === 'medium' ? 0.78 : 0.50;

  const winIdx = findCompletingCell(board, aiMark);
  if (winIdx >= 0 && rng() < winChance) return winIdx;

  const blockIdx = findCompletingCell(board, playerMark);
  if (blockIdx >= 0 && rng() < blockChance) return blockIdx;

  if (difficulty !== 'normal' && board[4] === null && rng() < 0.75) return 4;

  const corners = [0, 2, 6, 8].filter(i => board[i] === null);
  if (difficulty === 'hard' && corners.length && rng() < 0.7) {
    return corners[Math.floor(rng() * corners.length)];
  }
  return open[Math.floor(rng() * open.length)];
}

// ---------------------------------------------------------------------------
// Memotest
// ---------------------------------------------------------------------------

export const MEMOTEST_SYMBOLS = [
  { id: 'cup', icon: '🏆', label: 'Copa' },
  { id: 'ball', icon: '⚽', label: 'Pelota' },
  { id: 'mate', icon: '🧉', label: 'Mate' },
  { id: 'card', icon: '🃏', label: 'As' },
  { id: 'medal', icon: '🥇', label: 'Oro' },
  { id: 'fire', icon: '🔥', label: 'Fuego' },
  { id: 'crown', icon: '👑', label: 'Rey' },
  { id: 'bolt', icon: '⚡', label: 'Rayo' },
];

export function shuffle(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function createMemotestDeck(pairCount = 6, rng = Math.random) {
  const chosen = shuffle(MEMOTEST_SYMBOLS, rng).slice(0, pairCount);
  const doubled = chosen.flatMap(sym => [
    { uid: `${sym.id}_a`, symbolId: sym.id, icon: sym.icon, label: sym.label },
    { uid: `${sym.id}_b`, symbolId: sym.id, icon: sym.icon, label: sym.label },
  ]);
  return shuffle(doubled, rng);
}

// ---------------------------------------------------------------------------
// Truco Argentino (Baraja española de 40 cartas)
// ---------------------------------------------------------------------------

export const SUITS = [
  { id: 'espada', name: 'Espadas', short: 'ESP', symbol: '⚔️', color: 'text-sky-300', bg: 'bg-sky-500/15 border-sky-400/40' },
  { id: 'basto', name: 'Bastos', short: 'BAS', symbol: '🌿', color: 'text-emerald-300', bg: 'bg-emerald-500/15 border-emerald-400/40' },
  { id: 'oro', name: 'Oros', short: 'ORO', symbol: '🪙', color: 'text-amber-300', bg: 'bg-amber-500/15 border-amber-400/40' },
  { id: 'copa', name: 'Copas', short: 'COP', symbol: '🏆', color: 'text-rose-300', bg: 'bg-rose-500/15 border-rose-400/40' },
];

const SPANISH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];

export function trucoRank(card) {
  const { number, suit } = card;
  if (number === 1 && suit === 'espada') return 14;
  if (number === 1 && suit === 'basto') return 13;
  if (number === 7 && suit === 'espada') return 12;
  if (number === 7 && suit === 'oro') return 11;
  if (number === 3) return 10;
  if (number === 2) return 9;
  if (number === 1) return 8; // 1 de oro / copa
  if (number === 12) return 7;
  if (number === 11) return 6;
  if (number === 10) return 5;
  if (number === 7) return 4; // 7 de basto / copa
  if (number === 6) return 3;
  if (number === 5) return 2;
  return 1; // 4
}

export function buildSpanishDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const number of SPANISH_NUMBERS) {
      deck.push({
        id: `${number}_${suit.id}`,
        number,
        suit: suit.id,
        rank: trucoRank({ number, suit: suit.id }),
      });
    }
  }
  return deck;
}

export function dealTrucoHand(rng = Math.random) {
  const deck = shuffle(buildSpanishDeck(), rng);
  return {
    playerHand: deck.slice(0, 3),
    aiHand: deck.slice(3, 6),
  };
}

/**
 * Evaluate who won a trick: 'player' | 'ai' | 'parda'
 */
export function compareTrucoCards(playerCard, aiCard) {
  const pr = playerCard.rank ?? trucoRank(playerCard);
  const ar = aiCard.rank ?? trucoRank(aiCard);
  if (pr > ar) return 'player';
  if (ar > pr) return 'ai';
  return 'parda';
}

/**
 * Official Argentine Truco 3-trick winner rules (including pardas).
 * tieWinner ('player' | 'ai' | null): optional Envido advantage for breaking ties.
 * Returns 'player' | 'ai' | null (hand still undecided).
 */
export function resolveTrucoTricks(tricks, playerIsMano = true, tieWinner = null) {
  if (!tricks.length) return null;
  const r0 = tricks[0];
  const r1 = tricks[1];
  const r2 = tricks[2];

  const pWins = tricks.filter(t => t === 'player').length;
  const aWins = tricks.filter(t => t === 'ai').length;

  if (pWins >= 2) return 'player';
  if (aWins >= 2) return 'ai';

  if (tricks.length >= 2) {
    // 1st was parda -> 2nd decides (unless 2nd is also parda)
    if (r0 === 'parda' && r1 !== 'parda') return r1;
    // Someone won 1st and 2nd is parda -> 1st winner takes the hand (unless Envido tiebreak overrides)
    if (r0 !== 'parda' && r1 === 'parda') return tieWinner || r0;
  }

  if (tricks.length >= 3) {
    if (r2 !== 'parda') {
      if (r0 === 'parda' && r1 === 'parda') return r2;
      return r2;
    }
    // 3rd is parda after split 1-1 -> Envido tieWinner or winner of 1st or mano
    if (tieWinner) return tieWinner;
    if (r0 !== 'parda') return r0;
    return playerIsMano ? 'player' : 'ai';
  }

  return null;
}

export function envidoCardValue(card) {
  return card.number >= 10 ? 0 : card.number;
}

export function envidoScore(hand = []) {
  if (!hand.length) return 0;
  let best = Math.max(...hand.map(envidoCardValue));
  for (let i = 0; i < hand.length; i++) {
    for (let j = i + 1; j < hand.length; j++) {
      if (hand[i].suit === hand[j].suit) {
        const pairScore = 20 + envidoCardValue(hand[i]) + envidoCardValue(hand[j]);
        if (pairScore > best) best = pairScore;
      }
    }
  }
  return best;
}

export function shouldAcceptEnvido(aiHand, difficulty = 'normal', bonus = 0, rng = Math.random) {
  const score = envidoScore(aiHand);
  const diffAdj = difficulty === 'hard' ? 0.12 : difficulty === 'medium' ? 0.04 : -0.06;
  const intimidation = bonus * 0.006;
  const strength = score >= 29 ? 0.92 : score >= 25 ? 0.68 : score >= 20 ? 0.42 : 0.20;
  const prob = Math.max(0.10, Math.min(0.95, strength + diffAdj - intimidation));
  return rng() < prob;
}

export function pickTrucoAiCard(aiHand, playerCard, trickIndex, playerWins, aiWins, difficulty = 'normal', rng = Math.random) {
  if (!aiHand.length) return null;
  const sortedAsc = [...aiHand].sort((a, b) => a.rank - b.rank);
  if (!playerCard) {
    // AI plays first (mano or leading trick): medium/hard leads strong card in 2nd or low/mid in 1st
    if (difficulty === 'normal') return aiHand[Math.floor(rng() * aiHand.length)];
    return sortedAsc[Math.floor(sortedAsc.length / 2)];
  }
  const pRank = playerCard.rank;
  const winners = sortedAsc.filter(c => c.rank > pRank);
  const ties = sortedAsc.filter(c => c.rank === pRank);

  // On normal difficulty, sometimes sub-optimal play
  if (difficulty === 'normal' && rng() < 0.30) {
    return aiHand[Math.floor(rng() * aiHand.length)];
  }
  // Win as cheaply as possible
  if (winners.length) {
    // Unless trick 1 and winning costs an anchor while behind? Usually taking trick 1 cheaply is good.
    return winners[0];
  }
  // If parda helps AI (AI already won 1st trick, or trick 1 parda), take parda
  if (ties.length && (aiWins > playerWins || trickIndex === 0)) {
    return ties[0];
  }
  // Otherwise dump lowest card
  return sortedAsc[0];
}

export function shouldAcceptTruco(aiHand, difficulty = 'normal', bonus = 0, rng = Math.random) {
  const bestRank = Math.max(...aiHand.map(c => c.rank), 0);
  const avgRank = aiHand.reduce((s, c) => s + c.rank, 0) / Math.max(1, aiHand.length);
  const diffAdj = difficulty === 'hard' ? 0.14 : difficulty === 'medium' ? 0.06 : -0.06;
  const intimidation = bonus * 0.008;
  // Strong hand almost always accepts; weak hand sometimes folds to the bluff
  const strength = bestRank >= 10 ? 0.88 : bestRank >= 7 ? 0.62 : avgRank >= 5 ? 0.42 : 0.22;
  const acceptProb = Math.max(0.10, Math.min(0.95, strength + diffAdj - intimidation));
  return rng() < acceptProb;
}
