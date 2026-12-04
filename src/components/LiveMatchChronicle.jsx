import React, { useState } from 'react';
import { applyLiveMomentChoice, createLiveChronicle } from '../game/matchEngine';
import { sound } from '../utils/audio';

/**
 * Interactive minute-by-minute live match chronicle played before the deciding minigame
 * in key matches and finals. Accumulates live score context and tactical bonus (%).
 */
export default function LiveMatchChronicle({
  kind = 'decisivo',
  position = 'delantero',
  opponentName = 'el rival',
  ctaLabel = 'Ir a la jugada decisiva ➔',
  onComplete,
  onSkip,
}) {
  const [chronicle, setChronicle] = useState(() => createLiveChronicle({ kind, position, opponentName }));
  const current = chronicle.moments[chronicle.index];

  const handleChoose = (optIndex) => {
    const next = applyLiveMomentChoice(chronicle, optIndex);
    if (next.gf > chronicle.gf) sound.playGoal();
    else sound.playClick();
    setChronicle(next);
  };

  return (
    <div className="mg-card space-y-4 animate-pop">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="mg-badge text-emerald-300 bg-emerald-500/10 border-emerald-500/30">
          🎙️ Crónica en vivo · Minuto a minuto
        </span>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-2 py-0.5 rounded bg-black/50 border border-white/10 text-white font-black">
            Parcial: {chronicle.gf} - {chronicle.ga}
          </span>
          <span className="px-2 py-0.5 rounded bg-[#22E748]/15 border border-[#22E748]/40 text-[#22E748] font-black">
            Impulso +{chronicle.bonus}%
          </span>
        </div>
      </div>

      {chronicle.log.length > 0 && (
        <div className="space-y-1.5 text-left">
          {chronicle.log.map((entry, idx) => (
            <div key={idx} className="px-3 py-1.5 rounded-xl bg-black/35 border border-white/10 text-[11px] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-bold text-emerald-300">{entry.headline}</span>
                <span className="block text-gray-300 truncate">{entry.choice} · {entry.note}</span>
              </div>
              <span className="font-mono font-black text-[#22E748] shrink-0">+{entry.bonusDelta}%</span>
            </div>
          ))}
        </div>
      )}

      {!chronicle.done && current ? (
        <div className="p-4 rounded-2xl bg-black/45 border border-emerald-500/30 space-y-3 text-left">
          <div>
            <span className="text-[11px] font-black uppercase tracking-wider text-amber-300 block">
              {current.headline}
            </span>
            <p className="text-sm text-white font-semibold mt-1 leading-relaxed">{current.text}</p>
          </div>
          <div className="space-y-2">
            {current.options.map((opt, idx) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChoose(idx)}
                className="w-full p-3 rounded-xl bg-[#0e1912] hover:bg-[#14271b] border border-white/10 hover:border-[#22E748]/50 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
              >
                <div>
                  <span className="text-xs sm:text-sm font-black text-white block">{opt.label}</span>
                  <span className="text-[11px] text-gray-400">{opt.note}</span>
                </div>
                <span className="text-xs font-mono font-black text-[#22E748] shrink-0">+{opt.bonusDelta}%</span>
              </button>
            ))}
          </div>
          {onSkip && (
            <button
              type="button"
              onClick={() => { sound.playWhistle(); onSkip(chronicle); }}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-bold text-gray-400 cursor-pointer"
            >
              Saltar directo a la jugada decisiva ➔
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3 text-center">
          <p className="text-xs text-gray-300">
            Cerraste la lectura táctica con <strong className="text-[#22E748]">+{chronicle.bonus}%</strong> de impulso para el momento decisivo.
          </p>
          <button
            type="button"
            onClick={() => { sound.playWhistle(); onComplete(chronicle); }}
            className="btn-primary w-full"
          >
            {ctaLabel}
          </button>
        </div>
      )}
    </div>
  );
}
