import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../../utils/audio';

const CHOICES = [
  { id: 'piedra', label: 'Piedra', icon: '🪨', beats: 'tijera' },
  { id: 'papel', label: 'Papel', icon: '📄', beats: 'piedra' },
  { id: 'tijera', label: 'Tijera', icon: '✂️', beats: 'papel' },
];

function computeHint(bonus, playerStat) {
  const hintChance = Math.max(0.2, Math.min(0.65, 0.3 + bonus * 0.01 + (playerStat - 75) * 0.008));
  if (Math.random() > hintChance) return null;
  return CHOICES[Math.floor(Math.random() * CHOICES.length)];
}

export default function PptMinigame({
  title = 'Piedra, Papel o Tijera',
  onResult,
  bonus = 0,
  playerStat = 75,
  difficulty = 'normal',
  continueLabel = 'Continuar ➔',
}) {
  const [score, setScore] = useState({ player: 0, ai: 0 });
  const [lastClash, setLastClash] = useState(null); // { playerChoice, aiChoice, outcome }
  const [hint, setHint] = useState(() => computeHint(bonus, playerStat));
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState(null);
  const timers = useRef([]);
  const keyActionRef = useRef({});

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const onKey = (e) => {
      const a = keyActionRef.current;
      if (a.won !== null && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        a.onContinue?.();
        return;
      }
      if (['1', '2', '3'].includes(e.key)) {
        a.pick?.(CHOICES[Number(e.key) - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handlePick = (choice) => {
    if (won !== null || busy) return;
    sound.playClick();
    setBusy(true);

    // If we gave a hint, AI leans toward the hinted move ~70% of the time (or counters slightly less on easier modes)
    let aiChoice;
    if (hint && Math.random() < 0.72) {
      aiChoice = hint;
    } else if (difficulty === 'hard' && Math.random() < 0.12) {
      aiChoice = CHOICES.find(c => c.beats === choice.id) || CHOICES[0];
    } else {
      aiChoice = CHOICES[Math.floor(Math.random() * CHOICES.length)];
    }

    let outcome = 'draw';
    if (choice.beats === aiChoice.id) outcome = 'win';
    else if (aiChoice.beats === choice.id) outcome = 'lose';

    const nextScore = {
      player: score.player + (outcome === 'win' ? 1 : 0),
      ai: score.ai + (outcome === 'lose' ? 1 : 0),
    };
    setScore(nextScore);
    setLastClash({ playerChoice: choice, aiChoice, outcome });

    const t = setTimeout(() => {
      setBusy(false);
      if (nextScore.player >= 2) {
        setWon(true);
        sound.playFanfare();
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
      } else if (nextScore.ai >= 2) {
        setWon(false);
        sound.playBuzzer();
      } else {
        setHint(computeHint(bonus, playerStat));
      }
    }, 520);
    timers.current.push(t);
  };

  useEffect(() => {
    keyActionRef.current = {
      won,
      pick: handlePick,
      onContinue: () => onResult?.(won),
    };
  });

  return (
    <div className="mg-card">
      <div className="text-center mb-4">
        <span className="mg-badge text-purple-300 bg-purple-500/10 border-purple-400/30">Clásico · Al mejor de 3</span>
        <h3 className="text-lg sm:text-xl font-black mt-2 text-white">{title}</h3>
        <p className="text-xs text-gray-400 mt-1">El primero en sumar 2 puntos gana la mano.</p>
      </div>

      <div className="flex items-center justify-center gap-6 mb-4 text-center">
        <div className="px-4 py-2 rounded-xl bg-[#22E748]/10 border border-[#22E748]/30">
          <span className="text-[10px] font-bold uppercase text-gray-400 block">Vos</span>
          <span className="text-2xl font-black font-mono text-[#22E748]">{score.player}</span>
        </div>
        <span className="text-sm font-black text-gray-500">VS</span>
        <div className="px-4 py-2 rounded-xl bg-red-500/10 border border-red-400/30">
          <span className="text-[10px] font-bold uppercase text-gray-400 block">Rival</span>
          <span className="text-2xl font-black font-mono text-red-400">{score.ai}</span>
        </div>
      </div>

      {lastClash && (
        <div className="flex items-center justify-center gap-4 py-3 mb-3 rounded-2xl bg-black/35 border border-white/10 animate-pop">
          <div className="text-center">
            <span className="text-4xl block">{lastClash.playerChoice.icon}</span>
            <span className="text-[10px] text-gray-400 font-bold">Vos</span>
          </div>
          <span className={`text-xs font-black px-2.5 py-1 rounded-full ${
            lastClash.outcome === 'win'
              ? 'bg-[#22E748]/20 text-[#22E748]'
              : lastClash.outcome === 'lose'
                ? 'bg-red-500/20 text-red-300'
                : 'bg-amber-500/20 text-amber-300'
          }`}>
            {lastClash.outcome === 'win' ? '¡Punto!' : lastClash.outcome === 'lose' ? 'Rival' : 'Empate'}
          </span>
          <div className="text-center">
            <span className="text-4xl block">{lastClash.aiChoice.icon}</span>
            <span className="text-[10px] text-gray-400 font-bold">Rival</span>
          </div>
        </div>
      )}

      {won === null && (
        <>
          {hint && (
            <p className="text-center text-xs font-bold text-amber-300 mb-3">
              👀 Intuición: el rival parece amagar con {hint.icon} {hint.label}...
            </p>
          )}
          <div className="grid grid-cols-3 gap-2.5 max-w-sm mx-auto">
            {CHOICES.map(c => (
              <button
                key={c.id}
                type="button"
                onClick={() => handlePick(c)}
                disabled={busy}
                className="p-4 rounded-2xl bg-[#0c1a12] hover:bg-[#142c1d] border-2 border-white/15 hover:border-[#22E748]/60 flex flex-col items-center gap-1.5 cursor-pointer transition-all active:scale-95 disabled:opacity-60"
              >
                <span className="text-3xl">{c.icon}</span>
                <span className="text-xs font-black text-white">{c.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {won !== null && (
        <div className="text-center pt-3 animate-fadeIn">
          <div className={`text-2xl font-black mb-3 ${won ? 'text-[#22E748]' : 'text-red-400'}`}>
            {won ? '✌️ ¡Ganaste el duelo!' : '❌ Te ganó el rival'}
          </div>
          <button onClick={() => onResult?.(won)} className="btn-primary w-full">
            {continueLabel}
          </button>
        </div>
      )}
    </div>
  );
}
