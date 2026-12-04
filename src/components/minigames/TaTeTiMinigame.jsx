import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../../utils/audio';
import { checkTaTeTiWinner, pickTaTeTiMove } from '../../game/tournamentGames';

export default function TaTeTiMinigame({
  title = 'Duelo de Ta-Te-Ti',
  onResult,
  bonus = 0,
  playerStat = 75,
  difficulty = 'normal',
  continueLabel = 'Continuar ➔',
}) {
  const [board, setBoard] = useState(() => Array(9).fill(null));
  const [phase, setPhase] = useState('player'); // 'player' | 'ai' | 'draw_reset' | 'done'
  const [roundNum, setRoundNum] = useState(1);
  const [winLine, setWinLine] = useState(null);
  const [won, setWon] = useState(null);
  const [commentary, setCommentary] = useState('Tu turno: marcá una X para armar línea de 3.');
  const timers = useRef([]);
  const keyActionRef = useRef({});

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  useEffect(() => {
    const onKey = (e) => {
      const a = keyActionRef.current;
      if (a.done && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        a.onContinue?.();
        return;
      }
      if (e.key >= '1' && e.key <= '9') {
        a.clickCell?.(Number(e.key) - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const finish = (didWin, msg, line = null) => {
    setWinLine(line);
    setWon(didWin);
    setPhase('done');
    setCommentary(msg);
    if (didWin) {
      sound.playFanfare();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
    } else {
      sound.playBuzzer();
    }
  };

  const handleAiTurn = (currentBoard, currentRound) => {
    const t = setTimeout(() => {
      const move = pickTaTeTiMove(currentBoard, 'O', 'X', difficulty);
      if (move < 0) return;
      const next = [...currentBoard];
      next[move] = 'O';
      sound.playClick();
      setBoard(next);

      const res = checkTaTeTiWinner(next);
      if (res?.winner === 'O') {
        finish(false, 'El rival cerró su línea primero.', res.line);
        return;
      }
      if (res?.winner === 'draw') {
        handleDraw(currentRound);
        return;
      }
      setPhase('player');
      setCommentary('Tu turno: elegí dónde poner la X.');
    }, 420);
    timers.current.push(t);
  };

  const handleDraw = (currentRound) => {
    if (currentRound === 1) {
      setPhase('draw_reset');
      setCommentary('¡Tablas! Se juega un desempate rápido...');
      const t = setTimeout(() => {
        const fresh = Array(9).fill(null);
        setRoundNum(2);
        setWinLine(null);
        // Advantage keeps first turn on tiebreak; otherwise rival starts
        if (bonus >= 5) {
          setBoard(fresh);
          setPhase('player');
          setCommentary('Desempate: por tu ventaja arrancás vos con X.');
        } else {
          const aiFirst = pickTaTeTiMove(fresh, 'O', 'X', difficulty);
          if (aiFirst >= 0) fresh[aiFirst] = 'O';
          setBoard(fresh);
          setPhase('player');
          setCommentary('Desempate: el rival abrió. Tu turno con X.');
        }
      }, 950);
      timers.current.push(t);
      return;
    }

    // Second consecutive draw -> decide by tactical edge
    const edgeProb = Math.max(0.25, Math.min(0.85, 0.52 + bonus * 0.015 + (playerStat - 75) * 0.008));
    const tieWon = Math.random() < edgeProb;
    finish(
      tieWon,
      tieWon ? 'Segundo empate: te imponés en el desempate táctico.' : 'Segundo empate: el rival se queda con el desempate.'
    );
  };

  const handleCellClick = (idx) => {
    if (phase !== 'player' || board[idx]) return;
    const next = [...board];
    next[idx] = 'X';
    sound.playClick();
    setBoard(next);

    const res = checkTaTeTiWinner(next);
    if (res?.winner === 'X') {
      finish(true, '¡Ta-Te-Ti! Tres en línea y triunfo limpio.', res.line);
      return;
    }
    if (res?.winner === 'draw') {
      handleDraw(roundNum);
      return;
    }

    setPhase('ai');
    setCommentary('El rival está pensando su jugada...');
    handleAiTurn(next, roundNum);
  };

  useEffect(() => {
    keyActionRef.current = {
      done: phase === 'done',
      clickCell: handleCellClick,
      onContinue: () => onResult?.(won),
    };
  });

  return (
    <div className="mg-card">
      <div className="text-center mb-4">
        <span className="mg-badge text-[#22E748] bg-[#22E748]/10 border-[#22E748]/30">
          Ta-Te-Ti · {roundNum === 1 ? 'Tablero único' : 'Desempate'}
        </span>
        <h3 className="text-lg sm:text-xl font-black mt-2 text-white">{title}</h3>
        <p className="text-xs sm:text-sm text-gray-300 mt-1 min-h-[20px]">{commentary}</p>
      </div>

      <div className="flex items-center justify-center gap-6 text-xs font-bold mb-3">
        <span className="text-[#22E748]">✕ Vos</span>
        <span className="text-gray-500">vs</span>
        <span className="text-red-400">◯ Rival</span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto my-3">
        {board.map((cell, i) => {
          const isWinningCell = winLine?.includes(i);
          return (
            <button
              key={i}
              type="button"
              onClick={() => handleCellClick(i)}
              disabled={phase !== 'player' || Boolean(cell)}
              aria-label={`Casilla ${i + 1}${cell ? `: ${cell}` : ''}`}
              className={`h-20 rounded-2xl border-2 text-3xl font-black transition-all flex items-center justify-center ${
                isWinningCell
                  ? (won ? 'bg-[#22E748]/20 border-[#22E748] scale-[1.03]' : 'bg-red-500/20 border-red-400 scale-[1.03]')
                  : cell
                    ? 'bg-black/50 border-white/15'
                    : phase === 'player'
                      ? 'bg-[#0c1a12] hover:bg-[#13291c] border-white/15 hover:border-[#22E748]/60 cursor-pointer active:scale-95'
                      : 'bg-black/30 border-white/10'
              }`}
            >
              {cell === 'X' && <span className="text-[#22E748] animate-pop">✕</span>}
              {cell === 'O' && <span className="text-red-400 animate-pop">◯</span>}
            </button>
          );
        })}
      </div>

      {phase === 'done' && (
        <div className="text-center pt-3 animate-fadeIn">
          <div className={`text-2xl font-black mb-3 ${won ? 'text-[#22E748]' : 'text-red-400'}`}>
            {won ? '🏆 ¡Ganaste el duelo!' : '❌ Te ganó la partida'}
          </div>
          <button onClick={() => onResult?.(won)} className="btn-primary w-full">
            {continueLabel}
          </button>
        </div>
      )}
    </div>
  );
}
