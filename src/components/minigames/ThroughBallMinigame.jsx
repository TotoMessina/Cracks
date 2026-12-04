import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../../utils/audio';
import { Sparkles, Target } from 'lucide-react';
import { useOscillator, clamp } from './useOscillator';

const PERIOD = { normal: 1550, medium: 1200, hard: 920 };
const PASS_STYLES = {
  rasante: { label: 'Pase rasante al hueco', tol: 0, tip: 'Ventana equilibrada entre centrales' },
  pinchada: { label: 'Bocha pinchada por arriba', tol: -2, tip: 'Más difícil, supera la línea alta' },
  primera: { label: 'De primera al espacio', tol: 2, tip: 'Mayor margen pero requiere leer el desmarque' },
};

/**
 * Through-Ball minigame (Enganche): time your pass between the two defenders right as the striker times his run onside.
 */
export default function ThroughBallMinigame({
  title = 'Pase Filtrado - Entre Centrales',
  strikerName = 'El 10',
  onResult,
  bonus = 0,
  playerStat = 75, // pegada / gambeta blend
  difficulty = 'medium',
  continueLabel = 'Continuar ➔',
}) {
  const [gameState, setGameState] = useState('aiming'); // aiming | passing | finished
  const [passStyle, setPassStyle] = useState('rasante');
  const [isSuccess, setIsSuccess] = useState(false);
  const [outcomeKind, setOutcomeKind] = useState(null); // goal | offside | intercepted
  const [commentary, setCommentary] = useState(
    `${strikerName} levanta la cabeza. Esperá a que el 9 pique habilitado justo por el callejón central y filtrá la asistencia.`
  );

  const styleMeta = PASS_STYLES[passStyle] || PASS_STYLES.rasante;
  const tolerance = Math.round(
    clamp(
      (difficulty === 'hard' ? 8 : difficulty === 'medium' ? 11 : 14)
        + (playerStat - 60) * 0.14
        + Math.min(10, bonus * 0.5)
        + styleMeta.tol,
      5,
      26
    )
  );

  const [meterPos, meterRef] = useOscillator(gameState === 'aiming', PERIOD[difficulty] || PERIOD.medium);
  const timeoutRef = useRef(null);
  useEffect(() => () => clearTimeout(timeoutRef.current), []);

  const handlePass = () => {
    if (gameState !== 'aiming') return;
    setGameState('passing');
    sound.playKick();

    const snap = meterRef.current;
    const dist = Math.abs(snap - 50);
    const inGap = dist <= tolerance;

    timeoutRef.current = setTimeout(() => {
      let ok = false;
      if (inGap) {
        ok = true;
        setOutcomeKind('goal');
        setCommentary(`¡ASISTENCIA DE ORO DE ${strikerName.toUpperCase()}! La pelota cortó a toda la defensa y el 9 definió solo.`);
        sound.playGoal();
        confetti({ particleCount: 85, spread: 75, origin: { y: 0.6 } });
      } else if (snap < 50 - tolerance) {
        setOutcomeKind('offside');
        setCommentary('🚩 ¡OFFSIDE FINITO! Filtraste una fracción tarde/pronto con el 9 adelantado y el línea levantó la bandera.');
        sound.playBuzzer();
      } else {
        setOutcomeKind('intercepted');
        setCommentary('🛡️ ¡CORTÓ EL CENTRAL! Se cerró el callejón y el defensor rechazó la pelota al lateral.');
        sound.playBuzzer();
      }
      setIsSuccess(ok);
      setGameState('finished');
    }, 750);
  };

  const handlePassRef = useRef(handlePass);
  useEffect(() => {
    handlePassRef.current = handlePass;
  });

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handlePassRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Visual defender positions shift inversely around the center gap
  const spread = Math.max(8, 22 - Math.abs(meterPos - 50) * 0.35);

  return (
    <div className="bg-[#0b130e] border border-[#22E748]/40 rounded-3xl p-4 sm:p-6 md:p-8 shadow-2xl max-w-2xl mx-auto text-center space-y-4">
      <div>
        <span className="text-[11px] uppercase font-black tracking-widest text-amber-300 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20">
          Visión de Enganche · Pase Filtrado
        </span>
        <h3 className="text-lg sm:text-2xl font-black text-white mt-2">{title}</h3>
      </div>

      {/* Tactical pitch view */}
      <div className="relative h-56 sm:h-64 rounded-2xl overflow-hidden border-2 border-white/15 bg-gradient-to-b from-[#0e321a] to-[#134e26] p-4 flex flex-col justify-between select-none">
        {/* Goal area */}
        <div className="mx-auto w-44 h-8 border-2 border-t-0 border-white/45 rounded-b-lg bg-white/[0.04] flex items-center justify-center">
          <span className="text-[10px] font-black uppercase text-white/60">🥅 Área Rival</span>
        </div>

        {/* Striker run indicator */}
        <div
          className="mx-auto transition-transform duration-75"
          style={{ transform: `translateX(${(meterPos - 50) * 1.4}px)` }}
        >
          <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-black border ${
            Math.abs(meterPos - 50) <= tolerance
              ? 'bg-[#22E748]/25 border-[#22E748] text-[#22E748]'
              : 'bg-amber-500/20 border-amber-400/50 text-amber-200'
          }`}>
            🏃 9 Desmarcado
          </span>
        </div>

        {/* Two center-backs opening/closing the passing lane */}
        <div className="relative h-10 flex items-center justify-center">
          <span
            className="absolute px-2 py-1 rounded-lg bg-red-600/80 border border-red-300 text-white text-[10px] font-black"
            style={{ transform: `translateX(-${spread * 3}px)` }}
          >
            🛡️ Central 2
          </span>
          <span className="text-[10px] font-mono text-white/60">
            {outcomeKind === 'goal' ? '⚽➡️' : outcomeKind === 'offside' ? '🚩' : outcomeKind === 'intercepted' ? '💥' : '│'}
          </span>
          <span
            className="absolute px-2 py-1 rounded-lg bg-red-600/80 border border-red-300 text-white text-[10px] font-black"
            style={{ transform: `translateX(${spread * 3}px)` }}
          >
            🛡️ Central 6
          </span>
        </div>

        {/* Playmaker */}
        <div className="text-xs font-black text-sky-300">
          🎯 {strikerName} (con pelota dominada)
        </div>
      </div>

      {/* Style selector + precision bar */}
      {gameState === 'aiming' && (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-1.5">
            {Object.entries(PASS_STYLES).map(([id, meta]) => (
              <button
                key={id}
                type="button"
                onClick={() => { sound.playClick(); setPassStyle(id); }}
                title={meta.tip}
                className={`py-1.5 px-2 rounded-xl border text-[11px] font-black cursor-pointer transition-all ${
                  passStyle === id ? 'border-[#22E748] bg-[#142a1c] text-white' : 'border-white/10 bg-black/30 text-gray-400 hover:border-white/25'
                }`}
              >
                {meta.label}
              </button>
            ))}
          </div>

          <div className="relative h-7 rounded-full bg-black/60 border border-white/15 overflow-hidden">
            {/* Green lane window */}
            <div
              className="absolute top-0 bottom-0 bg-[#22E748]/35 border-x border-[#22E748]"
              style={{ left: `${50 - tolerance}%`, width: `${tolerance * 2}%` }}
            />
            {/* Cursor */}
            <div
              className="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_10px_#fff] rounded-full"
              style={{ left: `calc(${meterPos}% - 3px)` }}
            />
          </div>
          <span className="text-[10px] font-mono text-gray-400 block">
            Soltá el pase cuando el marcador cruce la zona verde (±{tolerance}%)
          </span>
        </div>
      )}

      <div className="p-3 bg-black/40 border border-white/5 rounded-xl text-xs sm:text-sm font-bold text-gray-200">
        {commentary}
      </div>

      {gameState === 'aiming' && (
        <button
          type="button"
          onClick={handlePass}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#22E748] to-[#16a34a] text-black font-black text-base shadow-lg hover:brightness-110 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <Target className="w-5 h-5" />
          <span>¡FILTRAR PASE! (Espacio)</span>
        </button>
      )}

      {gameState === 'finished' && (
        <button
          type="button"
          onClick={() => onResult?.(isSuccess)}
          className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-sm cursor-pointer transition-all flex items-center justify-center gap-2"
        >
          <Sparkles className="w-4 h-4 text-[#22E748]" />
          <span>{continueLabel}</span>
        </button>
      )}
    </div>
  );
}
