import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import MinigameArena from './minigames/MinigameArena';
import { getStatForMinigame } from '../game/career';
import { sound } from '../utils/audio';

const CAMP_GAMES = [
  { id: 'truco', icon: '🃏', title: 'Mano de Truco', desc: 'Baraja española, Envido y Truco contra los compañeros.' },
  { id: 'tateti', icon: '❌', title: 'Ta-Te-Ti', desc: 'Duelo rápido de estrategia en la pizarra.' },
  { id: 'memotest', icon: '🧠', title: 'Memotest', desc: 'Encontrá todos los pares antes de fallar.' },
  { id: 'ppt', icon: '✌️', title: 'Piedra, Papel o Tijera', desc: 'Al mejor de 2 puntos con lectura psicológica.' },
];

export default function CampNightModal({ player, onFinish, onClose }) {
  const [selected, setSelected] = useState(null);

  return (
    <div
      className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Noche de Concentración"
    >
      <div className="w-full max-w-2xl max-h-[94vh] overflow-y-auto overscroll-contain px-1">
        {!selected ? (
          <div className="bg-[#0b130e] border border-[#22E748]/40 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 animate-pop">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-[#22E748] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Noche de Concentración
                </span>
                <h3 className="text-xl font-black text-white mt-0.5">Elegí un juego para el plantel</h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Gratis · 1 por semestre. Si ganás sumás <strong className="text-[#22E748]">+4 vestuario, +2 DT y +1 forma</strong> (o +1 🪙). Sin penalización si perdés.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CAMP_GAMES.map(g => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => { sound.playClick(); setSelected(g.id); }}
                  className="p-4 rounded-2xl bg-black/40 hover:bg-[#13261b] border border-white/10 hover:border-[#22E748]/50 text-left transition-all cursor-pointer flex items-start gap-3"
                >
                  <span className="text-2xl shrink-0">{g.icon}</span>
                  <div className="min-w-0">
                    <span className="text-sm font-black text-white block">{g.title}</span>
                    <span className="text-[11px] text-gray-400 leading-snug block mt-0.5">{g.desc}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2 animate-fadeIn">
            <MinigameArena
              type={selected}
              title="Noche de Concentración"
              difficulty="normal"
              playerStat={getStatForMinigame(player, selected)}
              bonus={4}
              continueLabel="Volver a la temporada ➔"
              onResult={(won) => onFinish(won)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
