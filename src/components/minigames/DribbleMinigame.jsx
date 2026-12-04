import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../../utils/audio';
import { Zap, ShieldAlert } from 'lucide-react';
import { clamp } from './useOscillator';

const TOTAL_MOVES = 3;
const BASE_WINDOW = { normal: 2200, medium: 1750, hard: 1350 };

/**
 * 1v1 Dribble minigame (Delantero / Enganche): scales reaction window with `gambeta`.
 * On each of 3 moves, read which side the defender blocks and dash to the open lane before the timer runs out.
 */
export default function DribbleMinigame({
  title = 'Mano a mano - Gambeta 1v1',
  strikerName = 'El Crack',
  onResult,
  bonus = 0,
  playerStat = 75, // gambeta
  difficulty = 'medium',
  continueLabel = 'Continuar ➔',
}) {
  const [phase, setPhase] = useState('ready'); // ready | reacting | finished
  const [step, setStep] = useState(0);
  const [blockedSide, setBlockedSide] = useState('left'); // defender blocks 'left' | 'right'
  const [moveLog, setMoveLog] = useState([]); // booleans per move
  const [timerPct, setTimerPct] = useState(100);
  const [won, setWon] = useState(false);
  const [commentary, setCommentary] = useState(
    `${strikerName} encara al último defensor en velocidad. Leé qué perfil tapa y salí hacia el lado libre en 3 amagues.`
  );

  const windowMs = Math.round(
    clamp(
      (BASE_WINDOW[difficulty] || BASE_WINDOW.medium)
        + (playerStat - 65) * 20
        + Math.min(450, Math.max(-250, bonus * 16)),
      900,
      3000
    )
  );

  const timerRef = useRef({ raf: null, deadline: null });
  const phaseRef = useRef(phase);
  const stepRef = useRef(step);
  const logRef = useRef(moveLog);
  const blockedRef = useRef(blockedSide);

  useEffect(() => {
    phaseRef.current = phase;
    stepRef.current = step;
    logRef.current = moveLog;
    blockedRef.current = blockedSide;
  }, [phase, step, moveLog, blockedSide]);

  const stopTimer = useCallback(() => {
    if (timerRef.current.raf) cancelAnimationFrame(timerRef.current.raf);
    if (timerRef.current.deadline) clearTimeout(timerRef.current.deadline);
    timerRef.current = { raf: null, deadline: null };
  }, []);

  useEffect(() => () => stopTimer(), [stopTimer]);

  const finishSequence = useCallback((finalLog) => {
    stopTimer();
    const beats = finalLog.filter(Boolean).length;
    const victory = beats >= 2;
    setWon(victory);
    setPhase('finished');
    if (victory) {
      sound.playGoal();
      confetti({ particleCount: 80, spread: 75, origin: { y: 0.6 } });
      setCommentary(
        beats === 3
          ? `¡APILADA MONUMENTAL! ${strikerName} dejó desparramado al marcador con 3 amagues y definió al rincón.`
          : `¡GAMBETA LETAL! Superaste ${beats}/3 cruces y sacaste el remate cruzado a la red.`
      );
    } else {
      sound.playBuzzer();
      sound.playCrowdGasp();
      setCommentary(`¡TE CERRARON EL CAMINO! Apenas pasaste ${beats}/3 amagues y el defensor recuperó la pelota.`);
    }
  }, [stopTimer, strikerName]);

  const launchRef = useRef(null);

  const launchMove = useCallback((nextStep, currentLog) => {
    stopTimer();
    const nextBlocked = Math.random() < 0.5 ? 'left' : 'right';
    setStep(nextStep);
    setBlockedSide(nextBlocked);
    setTimerPct(100);
    setPhase('reacting');
    setCommentary(
      nextBlocked === 'left'
        ? `Amague ${nextStep + 1}/3: ¡El defensor cierra la IZQUIERDA! ¡Salí por la DERECHA!`
        : `Amague ${nextStep + 1}/3: ¡El defensor cierra la DERECHA! ¡Salí por la IZQUIERDA!`
    );

    const started = performance.now();
    const tick = (now) => {
      const elapsed = now - started;
      const pct = Math.max(0, 100 - (elapsed / windowMs) * 100);
      setTimerPct(pct);
      if (elapsed < windowMs) {
        timerRef.current.raf = requestAnimationFrame(tick);
      }
    };
    timerRef.current.raf = requestAnimationFrame(tick);

    timerRef.current.deadline = setTimeout(() => {
      stopTimer();
      sound.playBuzzer();
      const updated = [...currentLog, false];
      setMoveLog(updated);
      if (updated.length >= TOTAL_MOVES) {
        finishSequence(updated);
      } else {
        launchRef.current?.(nextStep + 1, updated);
      }
    }, windowMs);
  }, [stopTimer, windowMs, finishSequence]);

  useEffect(() => {
    launchRef.current = launchMove;
  }, [launchMove]);

  const handleChooseSide = useCallback((dir) => {
    if (phaseRef.current !== 'reacting') return;
    stopTimer();
    const success = dir !== blockedRef.current;
    if (success) sound.playKick(); else sound.playBuzzer();
    const updated = [...logRef.current, success];
    setMoveLog(updated);

    if (updated.length >= TOTAL_MOVES) {
      finishSequence(updated);
    } else {
      launchMove(stepRef.current + 1, updated);
    }
  }, [stopTimer, finishSequence, launchMove]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space' && phaseRef.current === 'ready') {
        e.preventDefault();
        sound.playWhistle();
        launchMove(0, []);
      } else if (phaseRef.current === 'reacting') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          handleChooseSide('left');
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          handleChooseSide('right');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [launchMove, handleChooseSide]);

  const progressSteps = moveLog.filter(Boolean).length;

  return (
    <div className="bg-[#0b130e] border border-[#22E748]/40 rounded-3xl p-4 sm:p-6 md:p-8 shadow-2xl max-w-2xl mx-auto text-center space-y-4">
      <div>
        <span className="text-[11px] uppercase font-black tracking-widest text-[#22E748] bg-[#22E748]/10 px-3 py-1 rounded-full border border-[#22E748]/20">
          Duelo 1v1 · Gambeta
        </span>
        <h3 className="text-lg sm:text-2xl font-black text-white mt-2">{title}</h3>
      </div>

      {/* Pitch Arena */}
      <div className="relative h-56 sm:h-64 rounded-2xl overflow-hidden border-2 border-white/15 bg-gradient-to-b from-[#0f341b] to-[#124a24] p-4 flex flex-col justify-between select-none shadow-inner">
        {/* Top goal line */}
        <div className="mx-auto w-44 h-6 border-2 border-t-0 border-white/50 rounded-b-lg bg-white/[0.04] flex items-center justify-center">
          <span className="text-[9px] font-black uppercase tracking-widest text-white/60">Arco Rival</span>
        </div>

        {/* Defender barrier indicator */}
        <div className="grid grid-cols-2 gap-3 items-center my-auto px-2 sm:px-8">
          <div className={`p-3 rounded-2xl border-2 transition-all ${
            phase === 'reacting' && blockedSide === 'left'
              ? 'border-red-500 bg-red-500/20 scale-95'
              : phase === 'reacting'
                ? 'border-[#22E748] bg-[#22E748]/15 shadow-[0_0_20px_rgba(34,231,72,0.25)]'
                : 'border-white/10 bg-black/20'
          }`}>
            <span className="text-2xl block">{phase === 'reacting' && blockedSide === 'left' ? '🛡️' : '💨'}</span>
            <span className="text-[11px] font-black uppercase text-white block mt-1">
              {phase === 'reacting' && blockedSide === 'left' ? 'Cerrado (Defensor)' : 'Carril Libre'}
            </span>
          </div>

          <div className={`p-3 rounded-2xl border-2 transition-all ${
            phase === 'reacting' && blockedSide === 'right'
              ? 'border-red-500 bg-red-500/20 scale-95'
              : phase === 'reacting'
                ? 'border-[#22E748] bg-[#22E748]/15 shadow-[0_0_20px_rgba(34,231,72,0.25)]'
                : 'border-white/10 bg-black/20'
          }`}>
            <span className="text-2xl block">{phase === 'reacting' && blockedSide === 'right' ? '🛡️' : '💨'}</span>
            <span className="text-[11px] font-black uppercase text-white block mt-1">
              {phase === 'reacting' && blockedSide === 'right' ? 'Cerrado (Defensor)' : 'Carril Libre'}
            </span>
          </div>
        </div>

        {/* Move pips */}
        <div className="flex items-center justify-center gap-2">
          {[0, 1, 2].map(i => (
            <span
              key={i}
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                moveLog[i] === true
                  ? 'bg-[#22E748] text-black border-[#22E748]'
                  : moveLog[i] === false
                    ? 'bg-red-500 text-white border-red-500'
                    : i === step && phase === 'reacting'
                      ? 'border-amber-300 text-amber-200 animate-pulse bg-black/40'
                      : 'border-white/20 text-gray-400 bg-black/30'
              }`}
            >
              Amague {i + 1}
            </span>
          ))}
          <span className="text-[10px] font-mono text-gray-300 ml-1">({progressSteps}/3)</span>
        </div>
      </div>

      {/* Reaction timer bar */}
      {phase === 'reacting' && (
        <div className="space-y-1">
          <div className="w-full h-3 rounded-full bg-black/50 border border-white/15 overflow-hidden">
            <div
              className={`h-full transition-none ${timerPct > 45 ? 'bg-[#22E748]' : timerPct > 20 ? 'bg-amber-400' : 'bg-red-500'}`}
              style={{ width: `${timerPct}%` }}
            />
          </div>
          <span className="text-[10px] font-mono text-gray-400 block">
            Ventana de gambeta: {(windowMs / 1000).toFixed(2)}s · Superá al menos 2 de 3 amagues
          </span>
        </div>
      )}

      {/* Commentary */}
      <div className="p-3 bg-black/40 border border-white/5 rounded-xl text-xs sm:text-sm font-bold text-gray-200">
        {commentary}
      </div>

      {/* Controls */}
      {phase === 'ready' && (
        <button
          type="button"
          onClick={() => {
            sound.playWhistle();
            launchMove(0, []);
          }}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#22E748] to-[#16a34a] text-black font-black text-base shadow-lg hover:brightness-110 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <Zap className="w-5 h-5" />
          <span>¡ENCARAR AL DEFENSOR! (Espacio)</span>
        </button>
      )}

      {phase === 'reacting' && (
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleChooseSide('left')}
            className="py-4 rounded-xl bg-black/50 border-2 border-white/20 hover:border-[#22E748] hover:bg-[#142a1c] text-white font-black text-base cursor-pointer transition-all active:scale-95"
          >
            ⬅️ Salir Izquierda
          </button>
          <button
            type="button"
            onClick={() => handleChooseSide('right')}
            className="py-4 rounded-xl bg-black/50 border-2 border-white/20 hover:border-[#22E748] hover:bg-[#142a1c] text-white font-black text-base cursor-pointer transition-all active:scale-95"
          >
            Salir Derecha ➡️
          </button>
        </div>
      )}

      {phase === 'finished' && (
        <button
          type="button"
          onClick={() => onResult?.(won)}
          className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-sm cursor-pointer transition-all flex items-center justify-center gap-2"
        >
          {!won && <ShieldAlert className="w-4 h-4 text-red-400" />}
          <span>{continueLabel}</span>
        </button>
      )}
    </div>
  );
}
