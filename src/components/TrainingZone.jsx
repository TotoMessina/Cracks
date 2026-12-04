import React, { useState } from 'react';
import MinigameArena from './minigames/MinigameArena';
import { Target, Shuffle, ShieldCheck, Dumbbell, Sparkles, Flame, Zap, Compass, Hand, Grid3x3, Brain, Spade, Scissors } from 'lucide-react';
import { sound } from '../utils/audio';
import { getStatForMinigame, MINIGAME_LABEL, getFinalMode, setFinalMode } from '../game/career';
import { EFFECT_LABELS } from '../game/effects';

const STAT_MINIGAME = {
  definicion: 'penalty',
  potencia: 'header',
  gambeta: 'dribble',
  pegada: 'freekick',
  liderazgo: 'throughball',
  resistencia: 'header',
  reflejos: 'goalkeeper',
  agilidad: 'goalkeeper',
  salida: 'crossclaim',
  mando: 'crossclaim',
  marca: 'tackle',
  cruce: 'tackle',
  juego_aereo: 'header',
};

function readBestStreak() {
  try { return parseInt(localStorage.getItem('el_idolo_training_best_streak') || '0', 10) || 0; } catch { return 0; }
}

export default function TrainingZone({ rewardsLeft = 0, maxRewards = 3, onPracticeResult, onAttributeTraining, playerStat = 75, player = null }) {
  const [activeMinigame, setActiveMinigame] = useState(null);
  const [trainingStat, setTrainingStat] = useState(null); // statKey when doing high-performance session
  const [lastResult, setLastResult] = useState(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(readBestStreak);
  const [finalMode, setFinalModeState] = useState(() => getFinalMode());

  const handleChangeFinalMode = (mode) => {
    sound.playClick();
    setFinalModeState(setFinalMode(mode));
  };

  const statFor = (type) => (player ? getStatForMinigame(player, type) : playerStat);
  const currentEnergy = player?.seasonInProgress?.stage === 'midseason'
    ? (player.seasonInProgress.firstHalf?.midEnergy ?? player.energy ?? 100)
    : (player?.energy ?? 100);
  const attrDone = Boolean(player?.seasonBoosts?.attributeTraining);
  const canTrainAttr = Boolean(player && !player.offseasonStep && !player.isRetired && !attrDone && currentEnergy >= 25 && onAttributeTraining);
  const statKeys = Object.keys(player?.stats || {});
  const attrGain = (player?.age ?? 25) <= 21 ? 2 : 1;

  const minigameForStat = (statKey) => {
    if (player?.position === 'arquero') {
      return statKey === 'salida' || statKey === 'mando' ? 'crossclaim' : 'goalkeeper';
    }
    return STAT_MINIGAME[statKey] || 'penalty';
  };

  const recordPracticeStreak = (won) => {
    const next = won ? streak + 1 : 0;
    setStreak(next);
    if (next > bestStreak) {
      setBestStreak(next);
      try { localStorage.setItem('el_idolo_training_best_streak', String(next)); } catch {}
    }
  };

  const minigamesList = [
    {
      id: 'penalty',
      title: 'Tiro de Penal & Definición',
      desc: 'Practicá el medidor de timing y la colocación del remate contra el arquero.',
      icon: <Target className="w-6 h-6 text-[#22E748]" />,
      badge: 'Habilidad (9 y 10)'
    },
    {
      id: 'freekick',
      title: 'Tiro Libre al Ángulo',
      desc: 'Superá la barrera rival con rosca, potencia y comba hacia las ratoneras.',
      icon: <Sparkles className="w-6 h-6 text-yellow-400" />,
      badge: 'Enganche / Tiro Libre'
    },
    {
      id: 'header',
      title: 'Cabezazo de Área en la Agonía',
      desc: 'Conectá centros con salto perfecto y direccioná el frentazo al gol.',
      icon: <Flame className="w-6 h-6 text-red-400" />,
      badge: 'Goleador / 9 de Área'
    },
    {
      id: 'trile',
      title: 'El Trile / La Cábala',
      desc: 'Entrená la vista y seguí el vaso ganador entre los que se mezclan a toda velocidad.',
      icon: <Shuffle className="w-6 h-6 text-amber-400" />,
      badge: 'Cabulero / Azar'
    },
    {
      id: 'goalkeeper',
      title: 'Atajada Bajo los Tres Palos',
      desc: 'Ponete los guantes del 1 y reaccioná en milisegundos para tapar el tiro a los ángulos.',
      icon: <ShieldCheck className="w-6 h-6 text-cyan-400" />,
      badge: 'Arquero (1)'
    },
    {
      id: 'dribble',
      title: 'Gambeta 1v1 en Velocidad',
      desc: 'Leé al defensor en 3 amagues seguidos y escapá por el carril abierto antes del cruce.',
      icon: <Zap className="w-6 h-6 text-emerald-400" />,
      badge: 'Gambeta (9 y 10)'
    },
    {
      id: 'throughball',
      title: 'Pase Filtrado entre Centrales',
      desc: 'Levantá la cabeza y filtrá la asistencia quirúrgica justo en la carrera habilitada del 9.',
      icon: <Compass className="w-6 h-6 text-sky-400" />,
      badge: 'Enganche (10)'
    },
    {
      id: 'crossclaim',
      title: 'Salida Aérea al Área Chica',
      desc: 'Anticipá centros venenosos: elegí descolgar o despejar de puños en el instante exacto.',
      icon: <Hand className="w-6 h-6 text-teal-400" />,
      badge: 'Salida (1)'
    },
    {
      id: 'tackle',
      title: 'Cruce Defensivo 1v1',
      desc: 'Cronometrá la barrida justa antes de que el 9 entre al área o te deje pagando.',
      icon: <ShieldCheck className="w-6 h-6 text-emerald-300" />,
      badge: 'Defensor (2)'
    },
    {
      id: 'truco',
      title: 'Mano de Truco',
      desc: 'Baraja española, 3 bazas y botón de Truco para apretar al rival en la mesa de la concentración.',
      icon: <Spade className="w-6 h-6 text-amber-300" />,
      badge: 'Torneos · Naipes'
    },
    {
      id: 'tateti',
      title: 'Ta-Te-Ti Táctico',
      desc: 'Armá 3 en línea en la pizarra antes que el rival (con desempate si hay tablas).',
      icon: <Grid3x3 className="w-6 h-6 text-[#22E748]" />,
      badge: 'Torneos · Estrategia'
    },
    {
      id: 'memotest',
      title: 'Memotest del Vestuario',
      desc: 'Encontrá todos los pares de fichas ocultas antes de quedarte sin intentos.',
      icon: <Brain className="w-6 h-6 text-sky-400" />,
      badge: 'Torneos · Memoria'
    },
    {
      id: 'ppt',
      title: 'Piedra, Papel o Tijera',
      desc: 'Duelo clásico al mejor de 3 con intuición psicológica sobre la jugada rival.',
      icon: <Scissors className="w-6 h-6 text-purple-400" />,
      badge: 'Torneos · Duelo'
    }
  ];

  return (
    <div className="panel p-3.5 sm:p-6 space-y-3 sm:space-y-6">
      {/* Header */}
      <div className="border-b border-white/10 pb-3 sm:pb-4">
        <div className="flex items-center space-x-2 text-[#22E748] mb-1">
          <Dumbbell className="w-5 h-5" />
          <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest">
            Entrenamiento libre
          </span>
        </div>
        <h2 className="text-lg sm:text-2xl font-black text-white leading-tight">
          Practicá los minijuegos de las finales
        </h2>
        <p className="hidden sm:block text-xs text-gray-400 mt-1">
          Las finales se definen al mejor de 3 jugadas con estos minijuegos. Practicá todas las veces que quieras.
        </p>
        <div className="mt-2 sm:mt-3 flex flex-wrap items-center gap-2">
          <div className={`inline-flex items-center gap-2 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border text-[11px] sm:text-xs font-bold ${
            rewardsLeft > 0 ? 'bg-amber-500/10 border-amber-500/30 text-amber-300' : 'bg-white/5 border-white/10 text-gray-400'
          }`}>
            🪙 {rewardsLeft > 0
              ? `+2 🪙 por acierto (${rewardsLeft}/${maxRewards} esta temporada)`
              : 'Ya cobraste los premios de práctica de esta temporada'}
          </div>
          {(streak > 0 || bestStreak > 0) && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-white/10 bg-black/30 text-[11px] font-mono text-gray-300">
              🔥 Racha: <strong className="text-[#22E748]">{streak}</strong> · Récord: <strong className="text-amber-300">{bestStreak}</strong>
            </div>
          )}
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-xl border border-white/10 bg-black/30 text-[11px]">
            <span className="text-gray-400 font-bold mr-1">Finales:</span>
            {[
              { id: 'mixto', label: '🎲 Mixto' },
              { id: 'clasicos', label: '🃏 Clásicos' },
              { id: 'futbol', label: '⚽ Fútbol' },
            ].map(m => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleChangeFinalMode(m.id)}
                className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer transition-all ${
                  finalMode === m.id ? 'bg-[#22E748] text-black' : 'text-gray-300 hover:bg-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* High-performance attribute training (1 per season) */}
      {!activeMinigame && player && !player.isRetired && (
        <div className="p-3.5 sm:p-4 rounded-2xl border border-emerald-500/30 bg-[#0b1911] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#22E748] flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Sesión de Alto Rendimiento (1 por temporada)
              </span>
              <p className="text-xs text-gray-300 mt-0.5">
                {attrDone
                  ? '✓ Ya realizaste tu entrenamiento específico de esta temporada.'
                  : player.offseasonStep
                  ? 'Disponible al arrancar la temporada (terminá el receso primero).'
                  : currentEnergy < 25
                  ? `Necesitás al menos 25% de energía para exigirte (tenés ${currentEnergy}%).`
                  : `Elegí un atributo para entrenarlo en dificultad media (−10⚡). Si acertás, ganás +${attrGain} permanente.`}
              </p>
            </div>
            <span className="text-[11px] font-mono font-bold text-gray-400">⚡ {currentEnergy}%</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {statKeys.map(k => {
              const val = player.stats?.[k] ?? 60;
              const maxed = val >= 99;
              const disabled = !canTrainAttr || maxed;
              return (
                <button
                  key={k}
                  disabled={disabled}
                  onClick={() => {
                    sound.playWhistle();
                    setTrainingStat(k);
                    setActiveMinigame(minigameForStat(k));
                  }}
                  className={`px-3 py-2 rounded-xl border text-left transition-all ${
                    disabled
                      ? 'border-white/5 bg-black/20 text-gray-500 cursor-not-allowed'
                      : 'border-[#22E748]/30 bg-black/40 hover:border-[#22E748] hover:bg-[#13261b] cursor-pointer'
                  }`}
                >
                  <span className="text-[10px] font-black uppercase tracking-wider block truncate">{EFFECT_LABELS[k] || k}</span>
                  <span className="text-xs font-mono font-bold text-white">
                    {val} {!disabled && <span className="text-[#22E748]">→ {Math.min(99, val + attrGain)}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* If a minigame is actively running */}
      {activeMinigame ? (
        <div className="space-y-4">
          <button
            onClick={() => {
              sound.playClick();
              setActiveMinigame(null);
              setTrainingStat(null);
            }}
            className="text-xs font-bold text-gray-400 hover:text-white px-3 py-1.5 rounded-lg border border-white/10 hover:border-white/20 transition-all inline-flex items-center space-x-1"
          >
            <span>⬅️ Volver a la Lista de Minijuegos</span>
          </button>

          {(() => {
            const finishMinigame = (won, winMsg, loseMsg) => {
              if (trainingStat) {
                const msg = onAttributeTraining?.(trainingStat, won);
                setLastResult(msg || (won ? winMsg : loseMsg));
                setTrainingStat(null);
                setActiveMinigame(null);
                return;
              }
              recordPracticeStreak(won);
              const reward = onPracticeResult?.(won);
              setLastResult((won ? winMsg : loseMsg) + (reward ? ` ${reward}` : ''));
              setActiveMinigame(null);
            };
            const diff = trainingStat ? 'medium' : 'normal';
            const label = MINIGAME_LABEL[activeMinigame] || activeMinigame;
            const title = activeMinigame === 'trile'
              ? 'Práctica Libre de Trile Cabulero'
              : `${trainingStat ? `Entrenamiento de ${EFFECT_LABELS[trainingStat] || trainingStat}` : 'Práctica Libre'} · ${label}`;
            return (
              <MinigameArena
                type={activeMinigame}
                title={title}
                strikerName={player?.name || 'Práctica'}
                difficulty={diff}
                playerStat={statFor(activeMinigame)}
                onResult={(won) => finishMinigame(won, `¡${label} superado en la práctica!`, `Fallaste en ${label.toLowerCase()}, ¡probá de nuevo!`)}
              />
            );
          })()}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-4">
          {minigamesList.map(item => (
            <button
              key={item.id}
              onClick={() => { sound.playClick(); setActiveMinigame(item.id); }}
              className="bg-[#0e1712] border border-white/10 hover:border-[#22E748]/50 rounded-2xl p-3 sm:p-5 flex items-center sm:items-start gap-3 text-left transition-all cursor-pointer group"
            >
              <div className="p-2 sm:p-2.5 bg-black/40 rounded-xl border border-white/5 shrink-0">{item.icon}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm sm:text-base font-black text-white truncate">{item.title}</h3>
                  <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/5 text-gray-300 border border-white/10 shrink-0">{item.badge}</span>
                </div>
                <p className="text-[11px] sm:text-xs text-gray-400 leading-snug mt-0.5 line-clamp-2">{item.desc}</p>
              </div>
              <span className="text-[#22E748] font-black text-lg shrink-0 group-hover:translate-x-0.5 transition">›</span>
            </button>
          ))}
        </div>
      )}

      {lastResult && !activeMinigame && (
        <div className="p-3 bg-[#122217] border border-[#22E748]/40 rounded-xl text-center text-xs font-bold text-[#22E748]">
          Último entrenamiento: {lastResult}
        </div>
      )}
    </div>
  );
}
