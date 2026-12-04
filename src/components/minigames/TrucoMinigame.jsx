import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../../utils/audio';
import {
  SUITS,
  dealTrucoHand,
  compareTrucoCards,
  resolveTrucoTricks,
  pickTrucoAiCard,
  shouldAcceptTruco,
  envidoScore,
  shouldAcceptEnvido,
} from '../../game/tournamentGames';

function SpanishCard({ card, onClick, disabled, hidden = false, highlight = false, small = false }) {
  if (hidden) {
    return (
      <div className={`${small ? 'w-14 h-20' : 'w-20 h-28'} rounded-xl border-2 border-amber-400/30 bg-gradient-to-br from-[#1b2d22] to-[#0b130e] flex items-center justify-center shadow-inner`}>
        <span className="text-lg opacity-50">🃏</span>
      </div>
    );
  }
  const suitMeta = SUITS.find(s => s.id === card.suit) || SUITS[0];
  const baseCls = `${small ? 'w-14 h-20 p-1.5' : 'w-20 h-28 p-2'} rounded-xl border-2 flex flex-col justify-between shadow-lg transition-all ${suitMeta.bg} ${
    highlight ? 'ring-2 ring-[#22E748] scale-105' : ''
  }`;
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className={`${baseCls} ${disabled ? 'opacity-60 cursor-not-allowed' : 'hover:-translate-y-1.5 hover:border-white/60 cursor-pointer active:scale-95'}`}
      >
        <div className="flex items-center justify-between w-full leading-none">
          <span className={`font-black font-mono ${small ? 'text-sm' : 'text-lg'} text-white`}>{card.number}</span>
          <span className="text-xs">{suitMeta.symbol}</span>
        </div>
        <div className={`text-center font-black ${small ? 'text-[9px]' : 'text-[10px]'} uppercase ${suitMeta.color}`}>
          {suitMeta.name}
        </div>
        <div className="flex items-center justify-end w-full leading-none">
          <span className={`font-black font-mono text-[10px] ${suitMeta.color}`}>{suitMeta.short}</span>
        </div>
      </button>
    );
  }
  return (
    <div className={baseCls}>
      <div className="flex items-center justify-between w-full leading-none">
        <span className={`font-black font-mono ${small ? 'text-sm' : 'text-lg'} text-white`}>{card.number}</span>
        <span className="text-xs">{suitMeta.symbol}</span>
      </div>
      <div className={`text-center font-black ${small ? 'text-[9px]' : 'text-[10px]'} uppercase ${suitMeta.color}`}>
        {suitMeta.short}
      </div>
    </div>
  );
}

export default function TrucoMinigame({
  title = 'Mano de Truco',
  onResult,
  bonus = 0,
  difficulty = 'normal',
  continueLabel = 'Continuar ➔',
}) {
  const [deal] = useState(() => dealTrucoHand());
  const [playerHand, setPlayerHand] = useState(() => deal.playerHand);
  const [aiHand, setAiHand] = useState(() => deal.aiHand);
  const [played, setPlayed] = useState([]); // [{ playerCard, aiCard, outcome }]
  const [trucoState, setTrucoState] = useState('none'); // 'none' | 'wanted' | 'folded'
  const [envidoWinner, setEnvidoWinner] = useState(null); // null | 'player' | 'ai'
  const [envidoCalled, setEnvidoCalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [winner, setWinner] = useState(null); // null | 'player' | 'ai'
  const [commentary, setCommentary] = useState('Elegí una carta para Primera (1-3), cantá Envido (E) o Truco (T).');
  const timers = useRef([]);
  const keyActionRef = useRef({});

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const onKey = (e) => {
      const a = keyActionRef.current;
      if (a.winner && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        a.onContinue?.();
        return;
      }
      if (['1', '2', '3'].includes(e.key)) {
        const card = a.playerHand?.[Number(e.key) - 1];
        if (card) a.playCard?.(card);
      } else if (e.key === 't' || e.key === 'T') {
        a.cantarTruco?.();
      } else if (e.key === 'e' || e.key === 'E') {
        a.cantarEnvido?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const trickIdx = played.length;
  const playerWins = played.filter(p => p.outcome === 'player').length;
  const aiWins = played.filter(p => p.outcome === 'ai').length;

  const finishHand = (who, msg) => {
    setWinner(who);
    setCommentary(msg);
    if (who === 'player') {
      sound.playFanfare();
      confetti({ particleCount: 85, spread: 75, origin: { y: 0.6 } });
    } else {
      sound.playBuzzer();
    }
  };

  const handlePlayCard = (card) => {
    if (winner || busy) return;
    sound.playClick();
    setBusy(true);

    const remainingPlayer = playerHand.filter(c => c.id !== card.id);
    setPlayerHand(remainingPlayer);

    const t = setTimeout(() => {
      const aiCard = pickTrucoAiCard(aiHand, card, trickIdx, playerWins, aiWins, difficulty);
      const remainingAi = aiHand.filter(c => c.id !== aiCard.id);
      setAiHand(remainingAi);

      const outcome = compareTrucoCards(card, aiCard);
      const nextPlayed = [...played, { playerCard: card, aiCard, outcome }];
      setPlayed(nextPlayed);

      const handWinner = resolveTrucoTricks(nextPlayed.map(p => p.outcome), true, envidoWinner);
      setBusy(false);

      if (handWinner === 'player') {
        finishHand('player', '¡Se la clavaste! Ganaste la mano de Truco.');
      } else if (handWinner === 'ai') {
        finishHand('ai', 'El rival se quedó con la mano.');
      } else {
        const nextRoundName = nextPlayed.length === 1 ? 'Segunda' : 'Tercera';
        const trickMsg = outcome === 'player'
          ? '¡Ganaste esta baza!'
          : outcome === 'ai'
            ? 'Te ganaron esta baza.'
            : '¡Parda!';
        setCommentary(`${trickMsg} Jugá tu carta para ${nextRoundName}.`);
      }
    }, 380);
    timers.current.push(t);
  };

  const handleCantarTruco = () => {
    if (winner || busy || trucoState !== 'none') return;
    sound.playClick();
    const accepted = shouldAcceptTruco(aiHand, difficulty, bonus);
    if (!accepted) {
      setTrucoState('folded');
      finishHand('player', '«No quiero, me voy al mazo...» ¡Ganaste por intimidación!');
    } else {
      setTrucoState('wanted');
      setCommentary('«¡QUIERO!» Aceptaron el Truco — definilo en la mesa.');
    }
  };

  const handleCantarEnvido = () => {
    if (winner || busy || envidoCalled || played.length > 0) return;
    sound.playClick();
    setEnvidoCalled(true);
    const pPts = envidoScore(deal.playerHand);
    const aPts = envidoScore(deal.aiHand);
    if (!shouldAcceptEnvido(deal.aiHand, difficulty, bonus)) {
      setEnvidoWinner('player');
      setCommentary(`«No quiero». ¡Ganaste el Envido (${pPts})! Tenés ventaja si hay parda.`);
      return;
    }
    if (pPts >= aPts) {
      setEnvidoWinner('player');
      if (pPts >= 31) {
        finishHand('player', `¡${pPts} de mano contra ${aPts}! ¡Ganaste la mesa por Envido!`);
      } else {
        setCommentary(`¡Envido ganado! ${pPts} a ${aPts} — tenés ventaja en las pardas.`);
      }
    } else {
      setEnvidoWinner('ai');
      setCommentary(`¡Envido perdido! ${aPts} a ${pPts} — el rival gana si empatan.`);
    }
  };

  useEffect(() => {
    keyActionRef.current = {
      winner,
      playerHand,
      playCard: handlePlayCard,
      cantarTruco: handleCantarTruco,
      cantarEnvido: handleCantarEnvido,
      onContinue: () => onResult?.(winner === 'player'),
    };
  });

  return (
    <div className="mg-card">
      <div className="text-center mb-3">
        <span className="mg-badge text-amber-300 bg-amber-500/10 border-amber-400/30">
          Truco Argentino {trucoState === 'wanted' ? '· 🔥 ¡QUIERO!' : ''}
        </span>
        <h3 className="text-lg sm:text-xl font-black mt-2 text-white">{title}</h3>
        <p className="text-xs sm:text-sm text-gray-300 mt-1 min-h-[20px]">{commentary}</p>
      </div>

      {/* Opponent face-down cards */}
      <div className="flex justify-center gap-2 mb-3">
        {aiHand.map((_, i) => <SpanishCard key={i} hidden small />)}
      </div>

      {/* Table: 3 tricks */}
      <div className="rounded-2xl bg-[#0a1a10] border border-emerald-500/20 p-3 mb-3">
        <div className="grid grid-cols-3 gap-2 text-center">
          {['Primera', 'Segunda', 'Tercera'].map((label, i) => {
            const p = played[i];
            return (
              <div key={label} className="rounded-xl bg-black/30 border border-white/5 p-2 flex flex-col items-center gap-1.5 min-h-[155px]">
                <span className="text-[10px] font-black uppercase text-gray-400">
                  {label}
                  {p && (
                    <span className={`ml-1 ${p.outcome === 'player' ? 'text-[#22E748]' : p.outcome === 'ai' ? 'text-red-400' : 'text-amber-300'}`}>
                      · {p.outcome === 'player' ? 'Vos' : p.outcome === 'ai' ? 'Rival' : 'Parda'}
                    </span>
                  )}
                </span>
                {p ? (
                  <div className="flex flex-col items-center gap-1.5 animate-pop">
                    <SpanishCard card={p.aiCard} small highlight={p.outcome === 'ai'} />
                    <SpanishCard card={p.playerCard} small highlight={p.outcome === 'player'} />
                  </div>
                ) : (
                  <span className="text-[11px] text-gray-600 my-auto">—</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Player hand */}
      {!winner && (
        <div className="space-y-3">
          <div className="flex justify-center gap-2.5">
            {playerHand.map(card => (
              <SpanishCard
                key={card.id}
                card={card}
                disabled={busy}
                onClick={() => handlePlayCard(card)}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] text-gray-400 font-mono">
              Orden: 1♠ &gt; 1🌿 &gt; 7♠ &gt; 7🪙 &gt; 3 &gt; 2 &gt; 1 &gt; 12 &gt; 11 &gt; 10 &gt; 7 &gt; 6 &gt; 5 &gt; 4
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {!envidoCalled && played.length === 0 && (
                <button
                  type="button"
                  onClick={handleCantarEnvido}
                  disabled={busy}
                  className="px-2.5 py-1.5 rounded-xl bg-sky-400 hover:bg-sky-300 text-black font-black text-xs cursor-pointer transition-all"
                  title="Cantar Envido en Primera (tecla E)"
                >
                  ⚡ Envido ({envidoScore(deal.playerHand)})
                </button>
              )}
              {trucoState === 'none' && playerHand.length > 0 && (
                <button
                  type="button"
                  onClick={handleCantarTruco}
                  disabled={busy}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs cursor-pointer transition-all"
                  title="Cantar Truco (tecla T)"
                >
                  🔥 ¡TRUCO!
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {winner && (
        <div className="text-center pt-2 animate-fadeIn">
          <div className={`text-2xl font-black mb-3 ${winner === 'player' ? 'text-[#22E748]' : 'text-red-400'}`}>
            {winner === 'player' ? '🏆 ¡Ganaste la mano!' : '🃏 Perdiste la mano'}
          </div>
          <button onClick={() => onResult?.(winner === 'player')} className="btn-primary w-full">
            {continueLabel}
          </button>
        </div>
      )}
    </div>
  );
}
