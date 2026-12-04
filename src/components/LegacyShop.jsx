import React from 'react';
import { LEGACY_LIST } from '../game/legacy';
import { sound } from '../utils/audio';

const KIND_LABEL = {
  archetype: 'Arquetipo',
  challenge: 'Desafío',
  modifier: 'Modificador',
};

/** Spend persistent Legacy Points on roguelike archetypes, challenges, and modifiers. */
export default function LegacyShop({ legacyState, onUnlock, pointsAdded = 0 }) {
  const unlocked = new Set(legacyState?.unlocked || []);
  const points = legacyState?.points || 0;

  return (
    <div className="bg-[#0e1712] border border-[#F6B40E]/40 rounded-2xl p-3.5 sm:p-4 text-left space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-[#F6B40E] block">
            🏛️ Legado de Potrero · Roguelike
          </span>
          <p className="text-[11px] text-gray-300">
            Desbloqueos permanentes para tus próximas carreras ({unlocked.size}/{LEGACY_LIST.length}).
            {pointsAdded > 0 && (
              <strong className="text-[#22E748] ml-1">+{pointsAdded} pts por este retiro.</strong>
            )}
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-[#F6B40E]/15 border border-[#F6B40E]/50 text-[#F6B40E] font-mono font-black text-xs shrink-0">
          ✨ {points} pts
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {LEGACY_LIST.map(item => {
          const isUnlocked = unlocked.has(item.id);
          const canBuy = !isUnlocked && points >= item.cost;
          return (
            <div
              key={item.id}
              className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                isUnlocked ? 'border-[#22E748]/40 bg-[#13241a]' : 'border-white/10 bg-black/30'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm">{item.icon}</span>
                  <span className="text-xs font-black text-white truncate">{item.title}</span>
                  <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-white/5 text-gray-400 shrink-0">
                    {KIND_LABEL[item.kind]}
                  </span>
                </div>
                <p className="text-[10px] text-gray-400 leading-snug mt-0.5">{item.desc}</p>
              </div>
              {isUnlocked ? (
                <span className="text-[10px] font-black text-[#22E748] shrink-0">✓ Activo</span>
              ) : (
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => {
                    sound.playCoin();
                    onUnlock?.(item.id);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-black font-mono shrink-0 transition-all ${
                    canBuy
                      ? 'bg-[#F6B40E] hover:brightness-110 text-black cursor-pointer'
                      : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                  }`}
                >
                  {item.cost} pts
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
