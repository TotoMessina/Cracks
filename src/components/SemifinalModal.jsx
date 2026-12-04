import React, { useState } from 'react';
import ClubShield from './ClubShield';
import MinigameArena from './minigames/MinigameArena';
import { getClubById } from '../data/clubs';
import { pickMinigameType, getStatForMinigame, getConditionBonus, adjustMinigame, MINIGAME_LABEL } from '../game/career';
import { traitMinigameBonus } from '../game/traits';
import { sound } from '../utils/audio';

const STANCES = [
  { id: 'atacar', icon: '🔥', label: 'Salir a buscarlo', note: '+6% si tu equipo es favorito; +1% si vas de punto' },
  { id: 'equilibrado', icon: '⚖️', label: 'Planteo equilibrado', note: '+2% parejo sin exponer la defensa' },
  { id: 'contra', icon: '🛡️', label: 'Bloque bajo y contra', note: '+7% si el rival es superior; +1% si sos favorito' },
];

export default function SemifinalModal({ semi, player, index, total, onResolve }) {
  const [stance, setStance] = useState(null);
  const [minigame] = useState(() => pickMinigameType(player));

  const club = player.currentClub;
  const oppClub = semi.opponentClubId ? getClubById(semi.opponentClubId) : null;
  const isFavorite = (club?.reputation || 75) >= (semi.opponentRep || 75);

  const stanceBonus = (id) => {
    if (id === 'atacar') return isFavorite ? 6 : 1;
    if (id === 'contra') return isFavorite ? 1 : 7;
    return 2;
  };

  const cond = getConditionBonus(player.form || 0, player.energy ?? 100);
  const effectiveBonus = cond.total + (stance ? stanceBonus(stance) : 0) + traitMinigameBonus(player, minigame);
  const adjusted = adjustMinigame(player, semi.difficulty || 'normal', effectiveBonus);

  const handleAuto = () => {
    sound.playWhistle();
    const p = Math.max(0.15, Math.min(0.85, (semi.baseWinProb ?? 0.5) + cond.total * 0.004));
    const won = Math.random() < p;
    if (won) sound.playFanfare(); else sound.playCrowdGasp();
    onResolve(won);
  };

  return (
    <div
      className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label={`Semifinal de ${semi.tournament}`}
    >
      <div className="w-full max-w-2xl max-h-[94vh] overflow-y-auto overscroll-contain px-1">
        <div className="scoreboard mb-3">
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-[0.2em]">
            <span className="text-[#F6B40E]">🏟️ Cruce de Semifinal</span>
            {total > 1 && <span className="text-gray-400">Copa {index + 1} de {total}</span>}
          </div>
          <p className="text-xs font-black text-white mt-1">{semi.tournament}</p>
          <div className="flex items-center justify-center gap-4 mt-2.5">
            <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
              <ClubShield club={club} size={42} />
              <span className="text-xs font-black text-white truncate max-w-full">{club?.shortName || club?.name}</span>
            </div>
            <span className="font-display text-3xl text-gray-500">VS</span>
            <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
              <ClubShield club={oppClub} size={42} />
              <span className="text-xs font-black text-gray-200 truncate max-w-full">{oppClub?.shortName || semi.opponent}</span>
            </div>
          </div>
        </div>

        {!stance ? (
          <div className="mg-card space-y-4 animate-pop">
            <div className="text-center">
              <h3 className="text-lg font-black text-white">Minuto 85, serie igualada</h3>
              <p className="text-xs text-gray-400 mt-1">
                Elegí la postura táctica antes de la última jugada ({MINIGAME_LABEL[minigame]}). Si ganás, ¡clasificás a la Final!
              </p>
            </div>

            <div className="space-y-2">
              {STANCES.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => { sound.playWhistle(); setStance(s.id); }}
                  className="w-full p-3 rounded-xl bg-black/40 hover:bg-[#13261b] border border-white/10 hover:border-[#22E748]/50 flex items-center justify-between gap-3 text-left transition-all cursor-pointer"
                >
                  <div>
                    <span className="text-sm font-black text-white block">{s.icon} {s.label}</span>
                    <span className="text-[11px] text-gray-400">{s.note}</span>
                  </div>
                  <span className="text-xs font-mono font-black text-[#22E748] shrink-0">+{stanceBonus(s.id)}%</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAuto}
              className="w-full py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-300 cursor-pointer"
            >
              Simular el cruce rápido
            </button>
          </div>
        ) : (
          <div className="animate-fadeIn">
            <MinigameArena
              type={minigame}
              title={`Semifinal · ${semi.tournament}`}
              strikerName={player.name}
              bonus={adjusted.bonus}
              playerStat={getStatForMinigame(player, minigame)}
              difficulty={adjusted.difficulty}
              continueLabel="Definir pase a la final ➔"
              onResult={(won) => onResolve(won)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
