import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { Trophy, Play, Zap, X, RotateCcw } from 'lucide-react';
import ClubShield from './ClubShield';
import Flag from './Flag';
import MinigameArena from './minigames/MinigameArena';
import FinalSeries from './FinalSeries';
import { sound } from '../utils/audio';
import { pickMinigameType, getStatForMinigame } from '../game/career';
import {
  QUICK_TOURNAMENTS,
  getTeamsForQuickTournament,
  createQuickTournament,
  playQuickGroupMatch,
  advanceQuickKnockout,
  getQuickCupStats,
  recordQuickCupResult,
} from '../game/quickTournament';

function TeamBadge({ team, isNational, size = 34 }) {
  if (isNational) return <Flag code={team?.country || team?.id || 'ar'} size={Math.round(size * 0.72)} />;
  return <ClubShield club={team?.club} size={size} />;
}

export default function QuickTournamentModal({ onClose }) {
  const [kind, setKind] = useState('mundial');
  const [teamId, setTeamId] = useState(() => getTeamsForQuickTournament('mundial')[0]?.id || 'ar');
  const [position, setPosition] = useState('delantero');
  const [difficulty, setDifficulty] = useState('normal');
  const [tourney, setTourney] = useState(null);
  const [activeMatchPlay, setActiveMatchPlay] = useState(null); // minigameType when playing group or knockout match
  const [cupStats, setCupStats] = useState(() => getQuickCupStats());

  const teams = getTeamsForQuickTournament(kind);

  const handleSelectKind = (nextKind) => {
    sound.playClick();
    setKind(nextKind);
    const list = getTeamsForQuickTournament(nextKind);
    setTeamId(list[0]?.id || '');
  };

  const handleStart = () => {
    sound.playWhistle();
    setActiveMatchPlay(null);
    setTourney(createQuickTournament({ kind, teamId, position, difficulty }));
  };

  const handleGroupSim = () => {
    sound.playClick();
    const next = playQuickGroupMatch(tourney, { playedKeyPlay: false });
    setTourney(next);
    if (next.stage === 'eliminated') {
      sound.playBuzzer();
      setCupStats(recordQuickCupResult(next));
    } else if (next.stage === 'quarter') {
      sound.playFanfare();
    }
  };

  const handleKnockoutSim = () => {
    sound.playWhistle();
    const oppRep = tourney.currentOpponent?.rep || 80;
    const diffAdj = tourney.difficulty === 'leyenda' ? -0.10 : tourney.difficulty === 'facil' ? 0.10 : 0;
    const prob = Math.max(0.2, Math.min(0.82, 0.5 + (tourney.userTeam.rep - oppRep) * 0.018 + diffAdj));
    const won = Math.random() < prob;
    const next = advanceQuickKnockout(tourney, won);
    setTourney(next);
    if (!won) {
      sound.playBuzzer();
      setCupStats(recordQuickCupResult(next));
    } else {
      sound.playFanfare();
    }
  };

  const handleMinigameDone = (won) => {
    setActiveMatchPlay(null);
    if (tourney.stage === 'group') {
      const next = playQuickGroupMatch(tourney, { playedKeyPlay: true, wonKeyPlay: won });
      setTourney(next);
      if (next.stage === 'eliminated') {
        sound.playBuzzer();
        setCupStats(recordQuickCupResult(next));
      } else if (next.stage === 'quarter') {
        sound.playFanfare();
      }
      return;
    }
    const next = advanceQuickKnockout(tourney, won);
    setTourney(next);
    if (!won) {
      sound.playBuzzer();
      setCupStats(recordQuickCupResult(next));
    } else {
      sound.playFanfare();
    }
  };

  const handleFinalFinish = (champion) => {
    const next = advanceQuickKnockout(tourney, champion);
    setTourney(next);
    setCupStats(recordQuickCupResult(next));
    if (champion) {
      sound.playTrophy();
      confetti({ particleCount: 120, spread: 85, origin: { y: 0.55 } });
    } else {
      sound.playBuzzer();
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Torneo Rápido"
    >
      <div className="bg-[#0b130e] border border-amber-400/40 rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto animate-pop space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-300">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white leading-tight">Modo Torneo Rápido</h2>
              <p className="text-[11px] text-gray-400">
                Copa directa en 10 minutos · {cupStats.won} ganados de {cupStats.played} jugados
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Setup */}
        {!tourney && (
          <div className="space-y-4">
            <div>
              <span className="text-[10px] uppercase font-black text-amber-300 block mb-1.5">1. Elegí el torneo</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {QUICK_TOURNAMENTS.map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectKind(t.id)}
                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                      kind === t.id ? 'bg-amber-500/15 border-amber-400 text-white' : 'bg-black/35 border-white/10 text-gray-300 hover:border-white/25'
                    }`}
                  >
                    <span className="text-xl block mb-1">{t.icon}</span>
                    <span className="text-xs font-black block">{t.name}</span>
                    <span className="text-[10px] text-gray-400 block mt-0.5">{t.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[10px] uppercase font-black text-gray-300 block mb-1">2. Elegí tu equipo</span>
                <select
                  value={teamId}
                  onChange={(e) => setTeamId(e.target.value)}
                  className="w-full bg-[#111c15] border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white"
                >
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.flag ? `${t.flag} ` : ''}{t.name} (Poder {t.rep})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-[10px] uppercase font-black text-gray-300 block mb-1">Tu puesto</span>
                  <select
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="w-full bg-[#111c15] border border-white/10 rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                  >
                    <option value="delantero">9 · Delantero</option>
                    <option value="enganche">10 · Enganche</option>
                    <option value="defensor">2 · Defensor</option>
                    <option value="arquero">1 · Arquero</option>
                  </select>
                </label>

                <label className="block">
                  <span className="text-[10px] uppercase font-black text-gray-300 block mb-1">Dificultad</span>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full bg-[#111c15] border border-white/10 rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                  >
                    <option value="facil">🌱 Fácil</option>
                    <option value="normal">⚖️ Normal</option>
                    <option value="leyenda">👑 Leyenda</option>
                  </select>
                </label>
              </div>
            </div>

            {cupStats.trophies?.length > 0 && (
              <div className="p-2.5 rounded-xl bg-black/30 border border-white/5 flex flex-wrap gap-1.5 items-center">
                <span className="text-[10px] font-black uppercase text-amber-300 mr-1">Tus copas rápidas:</span>
                {cupStats.trophies.slice(0, 4).map((t, i) => (
                  <span key={i} className="chip chip-gold">{t}</span>
                ))}
              </div>
            )}

            <button type="button" onClick={handleStart} className="btn-primary w-full flex items-center justify-center gap-2">
              <Play className="w-4 h-4 fill-current" />
              Arrancar {QUICK_TOURNAMENTS.find(t => t.id === kind)?.name} ➔
            </button>
          </div>
        )}

        {/* Active Tournament: Final (Best of 3) */}
        {tourney && tourney.stage === 'final' && (
          <FinalSeries
            final={{
              title: `Final · ${tourney.tournamentName}`,
              teamName: tourney.userTeam.shortName,
              tournament: tourney.tournamentName,
              kind: tourney.isNational ? 'national' : 'continental',
              stage: tourney.isNational ? 'national' : 'club',
              opponent: tourney.currentOpponent?.name,
              opponentName: tourney.currentOpponent?.shortName,
              opponentCountry: tourney.isNational ? tourney.currentOpponent?.country : null,
              difficulty: tourney.difficulty === 'leyenda' ? 'hard' : 'medium',
              bonus: 0,
              condition: { form: 1, energy: 90 },
              queue: [1],
              index: 0,
            }}
            player={tourney.player}
            onFinish={handleFinalFinish}
          />
        )}

        {/* Active Minigame inside Group or Quarter/Semi */}
        {tourney && activeMatchPlay && (tourney.stage === 'group' || tourney.stage === 'quarter' || tourney.stage === 'semi') && (
          <MinigameArena
            type={activeMatchPlay}
            title={`${tourney.stage === 'group' ? `Fecha ${tourney.matchday + 1}` : tourney.stage === 'quarter' ? 'Cuartos de Final' : 'Semifinal'} vs ${tourney.currentOpponent?.shortName}`}
            playerStat={getStatForMinigame(tourney.player, activeMatchPlay)}
            difficulty={tourney.difficulty === 'leyenda' ? 'hard' : 'normal'}
            bonus={tourney.difficulty === 'facil' ? 6 : 0}
            continueLabel="Confirmar resultado ➔"
            onResult={handleMinigameDone}
          />
        )}

        {/* Group Stage Hub */}
        {tourney && !activeMatchPlay && tourney.stage === 'group' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-black/40 border border-white/10">
              <span className="text-xs font-black text-amber-300">{tourney.icon} {tourney.tournamentName} · Fase de Grupos</span>
              <span className="text-xs font-mono text-gray-300">Fecha {tourney.matchday + 1} de 3</span>
            </div>

            {tourney.lastMatchLog && (
              <p className="text-xs font-bold text-[#22E748] bg-[#22E748]/10 border border-[#22E748]/30 rounded-xl px-3 py-2">
                {tourney.lastMatchLog}
              </p>
            )}

            {/* Next match banner */}
            <div className="p-4 rounded-2xl bg-[#0e1912] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <TeamBadge team={tourney.userTeam} isNational={tourney.isNational} size={36} />
                <span className="font-black text-white text-sm">{tourney.userTeam.shortName}</span>
                <span className="text-xs text-gray-500 font-black">VS</span>
                <TeamBadge team={tourney.currentOpponent} isNational={tourney.isNational} size={36} />
                <span className="font-black text-gray-200 text-sm">{tourney.currentOpponent?.shortName}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => { sound.playWhistle(); setActiveMatchPlay(pickMinigameType(tourney.player)); }}
                  className="px-3.5 py-2 rounded-xl bg-[#22E748] hover:brightness-110 text-black font-black text-xs cursor-pointer"
                >
                  🎮 Jugar jugada
                </button>
                <button
                  type="button"
                  onClick={handleGroupSim}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs cursor-pointer flex items-center gap-1"
                >
                  <Zap className="w-3.5 h-3.5 text-amber-400" /> Simular
                </button>
              </div>
            </div>

            {/* Group Standings */}
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-black text-gray-400 block">Tabla del Grupo (clasifican 1° y 2°)</span>
              {tourney.groupTeams.map((row, idx) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs ${
                    row.isUser
                      ? 'bg-[#22E748]/15 border border-[#22E748]/40 font-black text-white'
                      : idx < 2
                        ? 'bg-black/40 border border-white/10 text-gray-200'
                        : 'bg-black/25 text-gray-400'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <span className="font-mono w-4 text-gray-500">{idx + 1}°</span>
                    <TeamBadge team={row} isNational={tourney.isNational} size={20} />
                    <span className="truncate">{row.shortName}</span>
                  </span>
                  <span className="font-mono font-bold shrink-0">
                    {row.pj} PJ · DG {row.gf - row.ga >= 0 ? `+${row.gf - row.ga}` : row.gf - row.ga} · <strong className="text-[#22E748]">{row.pts} pts</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Knockout Quarter / Semi */}
        {tourney && !activeMatchPlay && (tourney.stage === 'quarter' || tourney.stage === 'semi') && (
          <div className="space-y-4 text-center">
            <span className="mg-badge text-amber-300 bg-amber-500/10 border-amber-400/30">
              {tourney.icon} {tourney.tournamentName} · {tourney.stage === 'quarter' ? 'Cuartos de Final' : 'Semifinal'}
            </span>
            {tourney.lastMatchLog && <p className="text-xs font-bold text-[#22E748]">{tourney.lastMatchLog}</p>}
            <div className="flex items-center justify-center gap-5 py-4">
              <div className="flex flex-col items-center gap-1.5">
                <TeamBadge team={tourney.userTeam} isNational={tourney.isNational} size={48} />
                <span className="text-sm font-black text-white">{tourney.userTeam.shortName}</span>
              </div>
              <span className="font-display text-3xl text-gray-500">VS</span>
              <div className="flex flex-col items-center gap-1.5">
                <TeamBadge team={tourney.currentOpponent} isNational={tourney.isNational} size={48} />
                <span className="text-sm font-black text-gray-200">{tourney.currentOpponent?.shortName}</span>
              </div>
            </div>
            <p className="text-xs text-gray-400">
              Mano única eliminatoria · Definilo jugando o simulá el cruce.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => { sound.playWhistle(); setActiveMatchPlay(pickMinigameType(tourney.player)); }}
                className="btn-primary flex-1"
              >
                ¡Jugar el cruce! ➔
              </button>
              <button
                type="button"
                onClick={handleKnockoutSim}
                className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 cursor-pointer"
              >
                Simular rápido
              </button>
            </div>
          </div>
        )}

        {/* Tournament Finished */}
        {tourney && (tourney.stage === 'champion' || tourney.stage === 'eliminated') && (
          <div className={`p-6 rounded-2xl border text-center space-y-4 ${
            tourney.stage === 'champion' ? 'bg-amber-500/10 border-amber-400/50' : 'bg-black/40 border-white/10'
          }`}>
            <div className="text-6xl">{tourney.stage === 'champion' ? '🏆' : '😔'}</div>
            <h3 className={`text-2xl font-black ${tourney.stage === 'champion' ? 'text-gold' : 'text-white'}`}>
              {tourney.stage === 'champion' ? `¡CAMPEÓN DE ${tourney.tournamentName.toUpperCase()}!` : 'Fin del torneo'}
            </h3>
            <p className="text-xs text-gray-300">{tourney.lastMatchLog}</p>
            {tourney.log.length > 0 && (
              <ul className="text-[11px] font-mono text-gray-400 space-y-1 bg-black/30 rounded-xl p-3 text-left max-w-md mx-auto">
                {tourney.log.map((l, i) => <li key={i}>• {l}</li>)}
              </ul>
            )}
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTourney(null)}
                className="btn-primary flex-1 flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" /> Jugar otro torneo
              </button>
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
