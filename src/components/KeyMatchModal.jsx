import React, { useState } from 'react';
import MinigameArena from './minigames/MinigameArena';
import LiveMatchChronicle from './LiveMatchChronicle';
import ClubShield from './ClubShield';
import Flag from './Flag';
import { getClubById } from '../data/clubs';
import { describeEffects } from '../game/effects';
import { getStatForMinigame, getConditionBonus, adjustMinigame, personaClasicoBonus, getPersonaProfile, MINIGAME_LABEL } from '../game/career';
import { traitMinigameBonus } from '../game/traits';
import { sound } from '../utils/audio';

const KIND_STYLE = {
  clasico: 'text-red-300 bg-red-500/10 border-red-500/40',
  decisivo: 'text-sky-300 bg-sky-500/10 border-sky-500/40',
  copa: 'text-[#F6B40E] bg-[#F6B40E]/10 border-[#F6B40E]/40',
  seleccion: 'text-sky-200 bg-sky-400/10 border-sky-400/40',
  supercup: 'text-amber-200 bg-amber-500/10 border-amber-400/40',
  continental_supercup: 'text-amber-200 bg-amber-500/10 border-amber-400/40',
  intercontinental: 'text-yellow-200 bg-yellow-500/15 border-yellow-400/60',
};

function Stakes({ player, effects, positive }) {
  return (
    <div className="flex flex-wrap gap-1">
      {describeEffects(player, effects).filter(e => e.applies).map(e => (
        <span key={e.key} className={`chip ${positive ? 'chip-up' : 'chip-down'}`}>{e.label} {e.text}</span>
      ))}
    </div>
  );
}

/**
 * Plays one key match: intro screen (play it or auto-simulate) -> minigame -> onDone(won, auto).
 */
export default function KeyMatchModal({ event, player, index, total, onDone, autoResolve }) {
  const [phase, setPhase] = useState('intro'); // intro | live | playing | auto
  const [autoWon, setAutoWon] = useState(null);
  const [liveBonus, setLiveBonus] = useState(0);

  const club = player.currentClub;
  const opponentClub = event.opponentClubId ? getClubById(event.opponentClubId) : null;
  const isNational = event.kind === 'seleccion';
  const playerStat = getStatForMinigame(player, event.minigame);
  const cond = getConditionBonus(player.form || 0, player.energy ?? 100);
  const clasicoBonus = event.kind === 'clasico' ? personaClasicoBonus(player) : 0;
  const adjusted = adjustMinigame(player, event.difficulty, cond.total + clasicoBonus + traitMinigameBonus(player, event.minigame) + liveBonus);

  const common = {
    title: `${event.title} · ${event.context}`,
    strikerName: player.name,
    bonus: adjusted.bonus,
    playerStat,
    difficulty: adjusted.difficulty,
    continueLabel: 'Seguir la temporada ➔',
    onResult: (won) => onDone(won, false),
  };

  const handleAuto = () => {
    sound.playWhistle();
    const won = autoResolve(event);
    setAutoWon(won);
    setPhase('auto');
    if (won) sound.playGoal(); else sound.playCrowdGasp();
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn">
      <div className="w-full max-w-2xl max-h-[94vh] overflow-y-auto overscroll-contain px-1">
        {/* Match header */}
        <div className="scoreboard mb-3">
          <div className="flex items-center justify-between gap-2 text-[10px] font-black uppercase tracking-[0.2em]">
            <span className={`px-2 py-0.5 rounded-full border ${KIND_STYLE[event.kind]}`}>{event.label}</span>
            <span className="text-gray-400">Partido clave {index + 1} de {total}</span>
          </div>
          <div className="flex items-center justify-center gap-4 mt-3">
            <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
              {isNational ? <Flag code={player.country} size={30} /> : <ClubShield club={club} size={44} />}
              <span className="text-xs font-black text-white truncate max-w-full">{isNational ? 'Tu Selección' : club.shortName}</span>
            </div>
            <span className="font-display text-3xl text-gray-500">VS</span>
            <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
              {isNational ? <Flag code={event.opponentCountry} size={30} /> : <ClubShield club={opponentClub} size={44} />}
              <span className="text-xs font-black text-white truncate max-w-full">{opponentClub?.shortName || event.opponentName}</span>
            </div>
          </div>
        </div>

        {phase === 'intro' && (
          <div className="mg-card text-center space-y-4 animate-pop">
            {event.nemesis && (
              <span className="inline-block text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-red-500/50 bg-red-500/10 text-red-300">😤 Duelo con tu némesis</span>
            )}
            {clasicoBonus > 0 && (
              <span className="inline-block text-[11px] font-black uppercase px-2 py-0.5 rounded-full border border-orange-500/50 bg-orange-500/10 text-orange-300 ml-1">
                {getPersonaProfile(player.persona).icon} {getPersonaProfile(player.persona).label}: +{clasicoBonus}% en clásicos
              </span>
            )}
            <p className="text-base sm:text-lg font-black text-white">{event.context}</p>
            <p className="text-xs text-gray-400">
              Te toca: <strong className="text-white">{MINIGAME_LABEL[event.minigame]}</strong> · Dificultad{' '}
              <strong className="text-white">{{ normal: 'normal', medium: 'media', hard: 'alta' }[adjusted.difficulty]}</strong>
              {' '}· Tu estado: <strong className={cond.total >= 0 ? 'text-[#22E748]' : 'text-red-400'}>{cond.total > 0 ? '+' : ''}{cond.total}%</strong>
              <span className="text-gray-500"> (forma {cond.form >= 0 ? '+' : ''}{cond.form}%, energía {cond.energy >= 0 ? '+' : ''}{cond.energy}%)</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
              <div className="p-3 rounded-xl bg-[#22E748]/5 border border-[#22E748]/20">
                <span className="text-[10px] font-black uppercase text-[#22E748] block mb-1.5">Si ganás</span>
                <Stakes player={player} effects={event.stakes.win} positive />
                <span className="text-[10px] text-gray-400 block mt-1.5">
                  {event.isTitle
                    ? `🏆 Levantás la ${event.tournament} y la sumás a tu vitrina.`
                    : `+1 ${player.position === 'arquero' ? 'valla invicta' : 'gol'} y más chances de llegar a la final.`}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-red-500/5 border border-red-500/20">
                <span className="text-[10px] font-black uppercase text-red-400 block mb-1.5">Si perdés</span>
                <Stakes player={player} effects={event.stakes.lose} />
                <span className="text-[10px] text-gray-400 block mt-1.5">
                  {event.isTitle ? 'El título se lo lleva el rival.' : 'El equipo pierde confianza para el resto del año.'}
                </span>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button onClick={() => { sound.playWhistle(); setPhase('live'); }} className="btn-primary flex-1">
                🎙️ ¡Lo juego yo! (Minuto a minuto) ➔
              </button>
              <button onClick={handleAuto} className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-sm font-bold text-gray-200 cursor-pointer">
                Simularlo
              </button>
            </div>
          </div>
        )}

        {phase === 'live' && (
          <LiveMatchChronicle
            kind={event.kind}
            position={player.position}
            opponentName={opponentClub?.shortName || event.opponentName || 'el rival'}
            ctaLabel={`Definir en ${MINIGAME_LABEL[event.minigame]} ➔`}
            onComplete={(chronicle) => { setLiveBonus(chronicle.bonus || 0); setPhase('playing'); }}
            onSkip={(chronicle) => { setLiveBonus(chronicle.bonus || 0); setPhase('playing'); }}
          />
        )}

        {phase === 'playing' && (
          <div className="animate-fadeIn">
            <MinigameArena type={event.minigame} {...common} />
          </div>
        )}

        {phase === 'auto' && (
          <div className="mg-card text-center space-y-4 animate-pop">
            <div className="text-5xl">{autoWon ? '🎉' : '😞'}</div>
            <h3 className={`text-2xl font-black ${autoWon ? 'text-[#22E748]' : 'text-red-400'}`}>
              {autoWon ? `¡Ganaron ${event.label === 'Clásico' ? 'el clásico' : 'el partido'}!` : 'Se perdió el partido'}
            </h3>
            <p className="text-sm text-gray-300">
              {autoWon ? 'Respondiste cuando el equipo más lo necesitaba.' : 'No fue tu día. La hinchada te lo va a recordar.'}
            </p>
            <button onClick={() => onDone(autoWon, true)} className="btn-primary w-full">Seguir la temporada ➔</button>
          </div>
        )}
      </div>
    </div>
  );
}
