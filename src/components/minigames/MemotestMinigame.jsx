import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../../utils/audio';
import { createMemotestDeck } from '../../game/tournamentGames';

export default function MemotestMinigame({
  title = 'Memotest del Vestuario',
  onResult,
  bonus = 0,
  playerStat = 75,
  difficulty = 'normal',
  continueLabel = 'Continuar ➔',
}) {
  const pairCount = difficulty === 'hard' ? 8 : 6;
  const baseMistakes = difficulty === 'hard' ? 6 : difficulty === 'medium' ? 5 : 7;
  const extraMistakes = Math.floor((bonus + (playerStat - 75) * 0.4) / 10);
  const maxMistakes = Math.max(3, Math.min(10, baseMistakes + extraMistakes));

  const [cards] = useState(() => createMemotestDeck(pairCount));
  const [flipped, setFlipped] = useState([]); // indices currently face-up before check
  const [matched, setMatched] = useState([]); // matched symbolIds
  const [mistakes, setMistakes] = useState(0);
  const [locked, setLocked] = useState(false);
  const [outcome, setOutcome] = useState(null); // null | true | false
  const timers = useRef([]);
  const keyActionRef = useRef({});

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const onKey = (e) => {
      const a = keyActionRef.current;
      if (a.outcome !== null && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        a.onContinue?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleFlip = (idx) => {
    if (outcome !== null || locked) return;
    if (flipped.includes(idx) || matched.includes(cards[idx].symbolId)) return;

    sound.playClick();
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length < 2) return;

    const [a, b] = nextFlipped;
    if (cards[a].symbolId === cards[b].symbolId) {
      const nextMatched = [...matched, cards[a].symbolId];
      setMatched(nextMatched);
      setFlipped([]);
      if (nextMatched.length === pairCount) {
        setOutcome(true);
        sound.playFanfare();
        confetti({ particleCount: 80, spread: 75, origin: { y: 0.6 } });
      }
    } else {
      setLocked(true);
      const nextMistakes = mistakes + 1;
      setMistakes(nextMistakes);
      const t = setTimeout(() => {
        setFlipped([]);
        setLocked(false);
        if (nextMistakes >= maxMistakes) {
          setOutcome(false);
          sound.playBuzzer();
        }
      }, 600);
      timers.current.push(t);
    }
  };

  useEffect(() => {
    keyActionRef.current = {
      outcome,
      onContinue: () => onResult?.(outcome),
    };
  });

  return (
    <div className="mg-card">
      <div className="text-center mb-3">
        <span className="mg-badge text-sky-300 bg-sky-500/10 border-sky-400/30">Memotest</span>
        <h3 className="text-lg sm:text-xl font-black mt-2 text-white">{title}</h3>
        <p className="text-xs text-gray-400 mt-1">Encontrá los {pairCount} pares antes de cometer {maxMistakes} errores.</p>
      </div>

      <div className="flex items-center justify-center gap-3 mb-3 text-xs font-mono font-bold">
        <span className="px-2.5 py-1 rounded-lg bg-[#22E748]/10 border border-[#22E748]/30 text-[#22E748]">
          Pares: {matched.length}/{pairCount}
        </span>
        <span className={`px-2.5 py-1 rounded-lg border ${
          mistakes >= maxMistakes - 1
            ? 'bg-red-500/15 border-red-400/40 text-red-300'
            : 'bg-black/40 border-white/10 text-gray-300'
        }`}>
          Errores: {mistakes}/{maxMistakes}
        </span>
      </div>

      <div className={`grid gap-2 mx-auto ${pairCount === 8 ? 'grid-cols-4 max-w-sm' : 'grid-cols-4 max-w-sm'}`}>
        {cards.map((card, i) => {
          const isMatched = matched.includes(card.symbolId);
          const isFaceUp = isMatched || flipped.includes(i);
          return (
            <button
              key={card.uid}
              type="button"
              onClick={() => handleFlip(i)}
              disabled={outcome !== null || isFaceUp}
              aria-label={isFaceUp ? card.label : `Carta ${i + 1}`}
              className={`h-16 sm:h-[72px] rounded-xl border-2 flex items-center justify-center transition-all ${
                isMatched
                  ? 'bg-[#22E748]/15 border-[#22E748]/60 scale-[0.98]'
                  : isFaceUp
                    ? 'bg-[#15281c] border-sky-400/70'
                    : 'bg-[#0b1510] hover:bg-[#12231a] border-white/15 hover:border-white/35 cursor-pointer active:scale-95'
              }`}
            >
              {isFaceUp ? (
                <span className="text-2xl sm:text-3xl select-none animate-pop">{card.icon}</span>
              ) : (
                <span className="text-sm font-black text-emerald-500/50 select-none">?</span>
              )}
            </button>
          );
        })}
      </div>

      {outcome !== null && (
        <div className="text-center pt-4 animate-fadeIn">
          <div className={`text-2xl font-black mb-3 ${outcome ? 'text-[#22E748]' : 'text-red-400'}`}>
            {outcome ? '🧠 ¡Memoria intacta!' : '💥 Te quedaste sin intentos'}
          </div>
          <button onClick={() => onResult?.(outcome)} className="btn-primary w-full">
            {continueLabel}
          </button>
        </div>
      )}
    </div>
  );
}
