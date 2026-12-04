import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../../utils/audio';
import { clamp } from './useOscillator';

const SPEED_MS = { normal: 32, medium: 25, hard: 19 };

export default function TackleMinigame({
  title = 'Cruce Defensivo 1v1',
  onResult,
  bonus = 0,
  playerStat = 75,
  difficulty = 'normal',
  continueLabel = 'Continuar ➔',
}) {
  const [phase, setPhase] = useState('ready'); // 'ready' | 'running' | 'done'
  const [attackerPos, setAttackerPos] = useState(0);
  const [won, setWon] = useState(null);
  const [commentary, setCommentary] = useState('El delantero encara hacia el área. ¡Esperá la zona verde para cruzarlo!');

  const statOffset = Math.round((playerStat - 70) * 0.22) + Math.round(bonus * 0.45);
  const halfWidth = clamp(10 + statOffset, 6, 18);
  const zoneMin = Math.max(40, 68 - halfWidth);
  const zoneMax = Math.min(86, 68 + halfWidth);

  const stateRef = useRef({ phase: 'ready', pos: 0, won: null });
  const keyRef = useRef({});

  useEffect(() => {
    stateRef.current.phase = phase;
    stateRef.current.won = won;
  });

  useEffect(() => {
    if (phase !== 'running') return undefined;
    let pos = 0;
    const stepMs = SPEED_MS[difficulty] || SPEED_MS.normal;
    const timer = setInterval(() => {
      pos = Math.min(100, pos + 2);
      stateRef.current.pos = pos;
      setAttackerPos(pos);
      if (pos >= 100) {
        clearInterval(timer);
        setPhase('done');
        setWon(false);
        sound.playBuzzer();
        setCommentary('No saliste a tiempo: el delantero quedó mano a mano y la mandó a guardar.');
      }
    }, stepMs);
    return () => clearInterval(timer);
  }, [phase, difficulty]);

  const handleStart = () => {
    sound.playWhistle();
    stateRef.current.pos = 0;
    setAttackerPos(0);
    setPhase('running');
    setCommentary('¡Arrancó el delantero! Barré cuando entre en la zona verde.');
  };

  const handleTackle = () => {
    if (stateRef.current.phase !== 'running') return;
    const p = stateRef.current.pos;
    sound.playKick();
    setPhase('done');
    if (p >= zoneMin && p <= zoneMax) {
      setWon(true);
      sound.playFanfare();
      confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
      setCommentary('¡Cruce quirúrgico a la pelota! El delantero quedó en el piso y la pelota es tuya.');
    } else if (p < zoneMin) {
      setWon(false);
      sound.playBuzzer();
      setCommentary('Saliste demasiado rápido: amagó con la cintura y te dejó pagando.');
    } else {
      setWon(false);
      sound.playBuzzer();
      setCommentary('¡Llegaste tarde dentro del área! El árbitro cobra penal en contra.');
    }
  };

  useEffect(() => {
    keyRef.current = {
      phase,
      won,
      start: handleStart,
      tackle: handleTackle,
      onContinue: () => onResult?.(won),
    };
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      const k = keyRef.current;
      if (e.code === 'Space' || e.key === 'Enter') {
        e.preventDefault();
        if (k.phase === 'ready') k.start?.();
        else if (k.phase === 'running') k.tackle?.();
        else if (k.phase === 'done') k.onContinue?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="mg-card">
      <div className="text-center mb-4">
        <span className="mg-badge text-emerald-300 bg-emerald-500/10 border-emerald-400/30">Defensa · Cruce 1v1</span>
        <h3 className="text-lg sm:text-xl font-black mt-2 text-white">{title}</h3>
        <p className="text-xs sm:text-sm text-gray-300 mt-1 min-h-[24px]">{commentary}</p>
      </div>

      {/* Pitch corridor */}
      <div className="relative h-24 rounded-2xl bg-gradient-to-r from-[#0a1d11] via-[#0e2918] to-[#1a1012] border border-emerald-500/25 overflow-hidden my-5 flex items-center px-3">
        {/* Clean tackle zone */}
        <div
          className="absolute inset-y-0 bg-[#22E748]/20 border-x-2 border-dashed border-[#22E748]/70 flex items-end justify-center pb-1"
          style={{ left: `${zoneMin}%`, width: `${zoneMax - zoneMin}%` }}
        >
          <span className="text-[9px] font-black uppercase text-[#22E748] tracking-wider">Cruce</span>
        </div>

        {/* Penalty box warning */}
        <div className="absolute inset-y-0 right-0 w-[14%] bg-red-500/15 border-l border-red-400/40 flex items-end justify-center pb-1">
          <span className="text-[9px] font-black uppercase text-red-300">Área</span>
        </div>

        {/* Defender waiting */}
        <div
          className="absolute top-1/2 -translate-y-1/2 text-2xl select-none opacity-80"
          style={{ left: `${Math.round((zoneMin + zoneMax) / 2)}%` }}
          title="Tu posición de cruce"
        >
          🛡️
        </div>

        {/* Sprinting attacker */}
        <div
          className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 text-3xl select-none transition-none"
          style={{ left: `${attackerPos}%` }}
        >
          🏃‍♂️⚽
        </div>
      </div>

      {phase === 'ready' && (
        <button type="button" onClick={handleStart} className="btn-primary w-full">
          ¡Anticipar la jugada! (Espacio)
        </button>
      )}

      {phase === 'running' && (
        <button
          type="button"
          onClick={handleTackle}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#22E748] to-[#16a34a] text-black font-black text-base shadow-lg hover:brightness-110 active:scale-95 transition-all cursor-pointer"
        >
          🦶 ¡BARRER AHORA! (Espacio)
        </button>
      )}

      {phase === 'done' && (
        <div className="text-center pt-2 animate-fadeIn">
          <div className={`text-2xl font-black mb-3 ${won ? 'text-[#22E748]' : 'text-red-400'}`}>
            {won ? '🧱 ¡Impase absoluto!' : '🥅 No pudiste frenarlo'}
          </div>
          <button type="button" onClick={() => onResult?.(won)} className="btn-primary w-full">
            {continueLabel}
          </button>
        </div>
      )}
    </div>
  );
}
