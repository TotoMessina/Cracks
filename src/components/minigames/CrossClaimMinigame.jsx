import React, { useState, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { sound } from '../../utils/audio';
import { ShieldCheck, Hand } from 'lucide-react';
import { clamp } from './useOscillator';

const FLIGHT_DURATION = { normal: 1950, medium: 1550, hard: 1200 };
const CLAIM_ACTIONS = {
  catch: { label: '🤲 Descolgar arriba', tolMod: 0, desc: 'Atrapás seguro en el punto más alto' },
  punch: { label: '🥊 Despejar de puños', tolMod: 3, desc: 'Más alcance aéreo para cortar antes' },
};

/**
 * Cross Claim minigame (Arquero): scales the claim timing window with `salida` + `agilidad`.
 * Choose catch vs punch, start the cross, and rush out when the ball enters the target zone in the six-yard box.
 */
export default function CrossClaimMinigame({
  title = 'Centro al Área Chica - Salida Aérea',
  strikerName = 'El 1',
  onResult,
  bonus = 0,
  playerStat = 75, // salida / agilidad blend
  difficulty = 'medium',
  continueLabel = 'Continuar ➔',
}) {
  const [gameState, setGameState] = useState('waiting'); // waiting | in_flight | finished
  const [actionMode, setActionMode] = useState('catch'); // catch | punch
  const [ballProgress, setBallProgress] = useState(0); // 0..100
  const [keeperOut, setKeeperOut] = useState(false);
  const [saved, setSaved] = useState(false);
  const [commentary, setCommentary] = useState(
    `Centro peligroso al corazón del área chica. Elegí si salís a descolgar o puñetear, lanzá la jugada y cortá el envío.`
  );

  const modeMeta = CLAIM_ACTIONS[actionMode] || CLAIM_ACTIONS.catch;
  const sweetSpot = 66;
  const tolerance = Math.round(
    clamp(
      (difficulty === 'hard' ? 11 : difficulty === 'medium' ? 14 : 17)
        + (playerStat - 60) * 0.16
        + Math.min(10, bonus * 0.5)
        + modeMeta.tolMod,
      8,
      28
    )
  );
  const zoneStart = sweetSpot - tolerance;
  const zoneEnd = Math.min(96, sweetSpot + tolerance);

  const flightMs = FLIGHT_DURATION[difficulty] || FLIGHT_DURATION.medium;
  const rafRef = useRef(null);
  const progressRef = useRef(0);
  const stateRef = useRef(gameState);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  const stopFlight = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  useEffect(() => () => stopFlight(), [stopFlight]);

  const resolveCross = useCallback((caught, reason) => {
    stopFlight();
    setSaved(caught);
    setGameState('finished');
    setCommentary(reason);
    if (caught) {
      sound.playGoal();
      confetti({ particleCount: 70, spread: 70, origin: { y: 0.6 } });
    } else {
      sound.playBuzzer();
      sound.playCrowdGasp();
    }
  }, [stopFlight]);

  const handleStartCross = useCallback(() => {
    if (stateRef.current !== 'waiting') return;
    stopFlight();
    sound.playWhistle();
    setKeeperOut(false);
    setBallProgress(0);
    progressRef.current = 0;
    setGameState('in_flight');
    setCommentary('⚽ ¡Viene el centro al área chica! Salí cuando la pelota entre en la zona verde.');

    const start = performance.now();
    const tick = (now) => {
      const pct = Math.min(100, ((now - start) / flightMs) * 100);
      progressRef.current = pct;
      setBallProgress(pct);
      if (pct >= 100) {
        resolveCross(false, '¡NO SALISTE A TIEMPO! El 9 anticipó en el área chica y cabeceó al gol.');
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [stopFlight, flightMs, resolveCross]);

  const handleClaim = useCallback(() => {
    if (stateRef.current !== 'in_flight') return;
    const p = progressRef.current;
    setKeeperOut(true);
    sound.playKick();

    if (p >= zoneStart && p <= zoneEnd) {
      const perfect = Math.abs(p - sweetSpot) <= Math.round(tolerance * 0.45);
      const actionLabel = actionMode === 'punch' ? 'despejó con dos puños firmes' : 'descolgó la pelota arriba de todos';
      resolveCross(
        true,
        perfect
          ? `¡SALIDA DE MANUAL! ${strikerName} voló en el área y ${actionLabel}. ¡Aplausos de pie!`
          : `¡A TIEMPO! ${strikerName} cortó el centro aéreo justo antes que llegue el delantero.`
      );
    } else if (p < zoneStart) {
      resolveCross(false, '¡SALISTE EN FALSO! Cortaste al vacío demasiado pronto y el cabezazo entró con el arco libre.');
    } else {
      resolveCross(false, '¡TARDE! Llegaste medio segundo después y el atacante ganó de arriba.');
    }
  }, [zoneStart, zoneEnd, tolerance, actionMode, strikerName, resolveCross]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (stateRef.current === 'waiting') handleStartCross();
        else if (stateRef.current === 'in_flight') handleClaim();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStartCross, handleClaim]);

  const arcY = Math.sin((ballProgress / 100) * Math.PI) * 58;

  return (
    <div className="bg-[#0b130e] border border-[#22E748]/40 rounded-3xl p-4 sm:p-6 md:p-8 shadow-2xl max-w-2xl mx-auto text-center space-y-4">
      <div>
        <span className="text-[11px] uppercase font-black tracking-widest text-cyan-300 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/20">
          Arquero · Salida Aérea
        </span>
        <h3 className="text-lg sm:text-2xl font-black text-white mt-2">{title}</h3>
      </div>

      {/* Box view */}
      <div className="relative h-56 sm:h-64 rounded-2xl overflow-hidden border-2 border-white/15 bg-gradient-to-b from-[#0d1c2b] via-[#103824] to-[#135229] p-4 flex flex-col justify-between select-none">
        {/* Sky / arc trajectory */}
        <div className="relative flex-1 flex items-end justify-between px-3">
          <div className="text-[11px] font-black text-red-300">🚩 Centrador</div>

          {/* Sweet spot box */}
          <div
            className="absolute bottom-2 h-16 rounded-xl border-2 border-dashed border-[#22E748]/60 bg-[#22E748]/10 flex items-end justify-center pb-1"
            style={{ left: `${zoneStart}%`, width: `${zoneEnd - zoneStart}%` }}
          >
            <span className="text-[9px] font-black text-[#22E748] uppercase">Zona Corte</span>
          </div>

          {/* Flying ball */}
          {gameState !== 'waiting' && (
            <div
              className="absolute text-2xl transition-none pointer-events-none"
              style={{
                left: `calc(${ballProgress}% - 12px)`,
                bottom: `${18 + arcY}px`,
              }}
            >
              ⚽
            </div>
          )}

          {/* Keeper silhouette */}
          <div className={`mx-auto transition-transform duration-200 ${keeperOut ? '-translate-y-7 scale-110' : ''}`}>
            <span className="text-2xl block">{actionMode === 'punch' ? '🥊' : '🧤'}</span>
            <span className="text-[10px] font-black text-cyan-200">{strikerName}</span>
          </div>

          <div className="text-[11px] font-black text-red-300">🏃 9 Rival</div>
        </div>

        {/* Timing track */}
        <div className="relative h-5 rounded-full bg-black/60 border border-white/15 overflow-hidden">
          <div
            className="absolute top-0 bottom-0 bg-[#22E748]/35 border-x border-[#22E748]"
            style={{ left: `${zoneStart}%`, width: `${zoneEnd - zoneStart}%` }}
          />
          <div
            className="absolute top-0 bottom-0 w-1.5 bg-white shadow-[0_0_8px_#fff] rounded-full"
            style={{ left: `calc(${ballProgress}% - 3px)` }}
          />
        </div>
      </div>

      {/* Mode toggle before cross */}
      {gameState === 'waiting' && (
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(CLAIM_ACTIONS).map(([id, meta]) => (
            <button
              key={id}
              type="button"
              onClick={() => { sound.playClick(); setActionMode(id); }}
              className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                actionMode === id ? 'border-cyan-400 bg-cyan-950/35 text-white' : 'border-white/10 bg-black/30 text-gray-300 hover:border-white/25'
              }`}
            >
              <span className="text-xs font-black block">{meta.label}</span>
              <span className="text-[10px] text-gray-400 block">{meta.desc}</span>
            </button>
          ))}
        </div>
      )}

      <div className="p-3 bg-black/40 border border-white/5 rounded-xl text-xs sm:text-sm font-bold text-gray-200">
        {commentary}
      </div>

      {gameState === 'waiting' && (
        <button
          type="button"
          onClick={handleStartCross}
          className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#22E748] to-[#16a34a] text-black font-black text-base shadow-lg hover:brightness-110 active:scale-98 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <Hand className="w-5 h-5" />
          <span>¡PEDIR EL CENTRO! (Espacio)</span>
        </button>
      )}

      {gameState === 'in_flight' && (
        <button
          type="button"
          onClick={handleClaim}
          className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-500 text-black font-black text-base shadow-lg hover:brightness-110 active:scale-98 transition-all cursor-pointer animate-pulse"
        >
          🧤 ¡SALIR A CORTAR AHORA! (Espacio)
        </button>
      )}

      {gameState === 'finished' && (
        <button
          type="button"
          onClick={() => onResult?.(saved)}
          className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-black text-sm cursor-pointer transition-all flex items-center justify-center gap-2"
        >
          <ShieldCheck className="w-4 h-4 text-[#22E748]" />
          <span>{continueLabel}</span>
        </button>
      )}
    </div>
  );
}
