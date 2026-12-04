import React, { useState } from 'react';
import { FastForward, Trophy, Zap } from 'lucide-react';
import ClubShield from './ClubShield';
import Flag from './Flag';
import MinigameArena from './minigames/MinigameArena';
import { sound } from '../utils/audio';
import {
  adjustMinigame,
  getConditionBonus,
  getStatForMinigame,
  pickMinigameType,
} from '../game/career';
import { traitMinigameBonus } from '../game/traits';
import {
  ROUND_LABELS,
  advanceCareerTournamentKnockout,
  autoSimulateCareerTournamentPhase,
  playCareerTournamentGroupMatch,
  rollCareerKnockoutWin,
} from '../game/careerTournaments';

function TeamBadge({ team, isNational, size = 34 }) {
  if (isNational) return <Flag code={team?.country || team?.id || 'ar'} size={Math.round(size * 0.72)} />;
  return <ClubShield club={team?.club} size={size} />;
}

function swissZoneBadge(pos) {
  if (pos <= 8) return { label: 'Octavos', cls: 'bg-[#22E748]/20 text-[#22E748] border-[#22E748]/40' };
  if (pos <= 16) return { label: '16avos L', cls: 'bg-sky-500/20 text-sky-300 border-sky-400/40' };
  if (pos <= 24) return { label: '16avos V', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/40' };
  return { label: 'Afuera', cls: 'bg-red-500/15 text-red-300 border-red-500/30' };
}

export default function CareerTournamentModal({ tourney, player, halfLabel, onUpdate, onCompletePhase }) {
  const [activeMatchPlay, setActiveMatchPlay] = useState(null);
  const [showFullSwissTable, setShowFullSwissTable] = useState(false);

  if (!tourney) return null;

  const isSwiss = tourney.format === 'swiss_36';
  const isDoubleGroup = tourney.format === 'double_group_4';
  const isGroup = tourney.stage === 'group';
  const isKnockout = ['r32', 'r16', 'quarter', 'semi'].includes(tourney.stage);
  const isWaitingHalf2 = tourney.stage === 'waiting_half2';
  const isFinalReady = tourney.stage === 'final_ready';
  const isElimQual = tourney.stage === 'eliminated_qualifiers';
  const isElim = tourney.stage === 'eliminated';

  const totalDates = tourney.groupSchedule?.length || tourney.groupOpponents?.length || 3;
  const venueBonus = tourney.stage === 'r32'
    ? (tourney.playoffAdvantage === 'home' ? 5 : tourney.playoffAdvantage === 'away' ? -4 : 0)
    : (isGroup && !tourney.isNational ? (tourney.currentIsHome ? 3 : -2) : 0);

  const cond = getConditionBonus(player?.form || 0, player?.energy ?? 100);
  const playBonus = cond.total + venueBonus + (activeMatchPlay ? traitMinigameBonus(player, activeMatchPlay) : 0);
  const adjusted = adjustMinigame(player, tourney.difficulty || 'normal', playBonus);

  const handleGroupSim = () => {
    sound.playClick();
    const next = playCareerTournamentGroupMatch(tourney, player, { playedKeyPlay: false });
    if (next.stage === 'eliminated') sound.playBuzzer();
    else if (next.stage !== 'group') sound.playFanfare();
    onUpdate(next);
  };

  const handleKnockoutSim = () => {
    sound.playWhistle();
    const won = rollCareerKnockoutWin(tourney, player);
    const next = advanceCareerTournamentKnockout(tourney, player, won);
    if (!won) sound.playBuzzer();
    else sound.playFanfare();
    onUpdate(next);
  };

  const handleSkipPhase = () => {
    sound.playWhistle();
    const next = autoSimulateCareerTournamentPhase(tourney, player, {
      allowKnockout: tourney.kind === 'national' || !isGroup,
    });
    if (next.stage === 'eliminated') sound.playBuzzer();
    else sound.playFanfare();
    onUpdate(next);
  };

  const handleMinigameDone = (won) => {
    setActiveMatchPlay(null);
    if (isGroup) {
      const next = playCareerTournamentGroupMatch(tourney, player, { playedKeyPlay: true, wonKeyPlay: won });
      if (next.stage === 'eliminated') sound.playBuzzer();
      else if (next.stage !== 'group') sound.playFanfare();
      else if (won) sound.playGoal();
      onUpdate(next);
      return;
    }
    const next = advanceCareerTournamentKnockout(tourney, player, won);
    if (!won) sound.playBuzzer();
    else sound.playFanfare();
    onUpdate(next);
  };

  const userRank = Math.max(1, (tourney.groupTeams || []).findIndex(r => r.isUser) + 1);
  const visibleSwissRows = isSwiss && !showFullSwissTable
    ? (tourney.groupTeams || []).map((row, idx) => ({ row, idx })).filter(({ row, idx }) => (
        row.isUser || idx < 8 || Math.abs(idx + 1 - userRank) <= 3 || idx === 15 || idx === 23
      ))
    : (tourney.groupTeams || []).map((row, idx) => ({ row, idx }));

  return (
    <div
      className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label={tourney.tournamentName}
    >
      <div className="bg-[#0b130e] border border-amber-400/40 rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto animate-pop space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-amber-300 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-300 block">
                {halfLabel || (tourney.kind === 'national' ? 'Torneo de Selección' : 'Copa Internacional')}
              </span>
              <h2 className="text-lg sm:text-xl font-black text-white leading-tight truncate">
                {tourney.icon} {tourney.tournamentName}
              </h2>
            </div>
          </div>
          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-gray-300 shrink-0">
            {isSwiss && isGroup ? 'Fase de liga (36)' : (ROUND_LABELS[tourney.stage] || tourney.reached)}
          </span>
        </div>

        {/* Eliminated in World Cup Qualifiers */}
        {isElimQual && (
          <div className="p-5 rounded-2xl border border-red-500/30 bg-red-950/20 text-center space-y-3">
            <div className="text-5xl">😔</div>
            <h3 className="text-xl font-black text-white">Sin boleto al Mundial</h3>
            <p className="text-xs text-gray-300">
              {tourney.nationalTeamName} jugó las Eliminatorias ({Math.round((tourney.qualifierChance || 0.4) * 100)}% de chances) pero no logró clasificar a {tourney.tournamentName}.
            </p>
            <button
              type="button"
              onClick={() => { sound.playClick(); onCompletePhase(tourney); }}
              className="btn-primary w-full"
            >
              Continuar temporada con tu club ➔
            </button>
          </div>
        )}

        {/* Active Minigame inside Group or Knockout */}
        {activeMatchPlay && (isGroup || isKnockout) && (
          <MinigameArena
            type={activeMatchPlay}
            title={`${isGroup ? `Fecha ${tourney.matchday + 1}` : ROUND_LABELS[tourney.stage]} vs ${tourney.currentOpponent?.shortName}`}
            strikerName={player?.name}
            playerStat={getStatForMinigame(player, activeMatchPlay)}
            difficulty={adjusted.difficulty}
            bonus={adjusted.bonus}
            continueLabel="Confirmar resultado ➔"
            onResult={handleMinigameDone}
          />
        )}

        {/* Group / League Stage Hub */}
        {!activeMatchPlay && isGroup && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/40 border border-white/10">
              <span className="text-xs font-black text-amber-300">
                {isSwiss ? 'Fase de Liga · 36 equipos' : isDoubleGroup ? 'Fase de Grupos · Ida y vuelta' : 'Fase de Grupos'}
              </span>
              <span className="text-xs font-mono text-gray-300">
                Fecha {tourney.matchday + 1} de {totalDates}
              </span>
            </div>

            {tourney.lastMatchLog && (
              <p className="text-xs font-bold text-[#22E748] bg-[#22E748]/10 border border-[#22E748]/30 rounded-xl px-3 py-2">
                {tourney.lastMatchLog}
              </p>
            )}

            <div className="p-4 rounded-2xl bg-[#0e1912] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                {!tourney.isNational && (
                  <span className={`inline-block text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                    tourney.currentIsHome
                      ? 'bg-[#22E748]/15 border-[#22E748]/40 text-[#22E748]'
                      : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                  }`}>
                    {tourney.currentIsHome ? '🏠 Jugás de Local' : '✈️ Jugás de Visitante'}
                  </span>
                )}
                <div className="flex items-center gap-3 min-w-0">
                  <TeamBadge team={tourney.userTeam} isNational={tourney.isNational} size={36} />
                  <span className="font-black text-white text-sm truncate">{tourney.userTeam.shortName}</span>
                  <span className="text-xs text-gray-500 font-black">VS</span>
                  <TeamBadge team={tourney.currentOpponent} isNational={tourney.isNational} size={36} />
                  <span className="font-black text-gray-200 text-sm truncate">{tourney.currentOpponent?.shortName}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => { sound.playWhistle(); setActiveMatchPlay(pickMinigameType(player)); }}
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

            {/* Standings */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] uppercase font-black text-gray-400 block">
                  {isSwiss
                    ? `Tabla General (tu puesto: ${userRank}° de ${tourney.groupTeams.length})`
                    : 'Tabla del Grupo (clasifican 1° y 2°)'}
                </span>
                {isSwiss && (
                  <button
                    type="button"
                    onClick={() => setShowFullSwissTable(s => !s)}
                    className="text-[10px] font-black text-sky-300 hover:text-white cursor-pointer"
                  >
                    {showFullSwissTable ? 'Ver resumen ▲' : `Ver los ${tourney.groupTeams.length} equipos ▼`}
                  </button>
                )}
              </div>

              {isSwiss && (
                <div className="flex flex-wrap gap-1.5 text-[9.5px]">
                  <span className="px-1.5 py-0.5 rounded bg-[#22E748]/15 text-[#22E748] font-bold">1°–8°: Octavos directo</span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-bold">9°–16°: 16avos Local</span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-bold">17°–24°: 16avos Visitante</span>
                  <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 font-bold">25°–36°: Afuera</span>
                </div>
              )}

              <div className={isSwiss && showFullSwissTable ? 'max-h-64 overflow-y-auto space-y-1 pr-1' : 'space-y-1'}>
                {visibleSwissRows.map(({ row, idx }) => {
                  const pos = idx + 1;
                  const zone = isSwiss ? swissZoneBadge(pos) : null;
                  return (
                    <div
                      key={row.id}
                      className={`flex items-center justify-between px-3 py-1.5 rounded-lg text-xs ${
                        row.isUser
                          ? 'bg-[#22E748]/15 border border-[#22E748]/40 font-black text-white'
                          : isSwiss
                            ? pos <= 8
                              ? 'bg-black/40 border border-[#22E748]/20 text-gray-200'
                              : pos <= 24
                                ? 'bg-black/35 border border-white/10 text-gray-300'
                                : 'bg-black/25 text-gray-500'
                            : idx < 2
                              ? 'bg-black/40 border border-white/10 text-gray-200'
                              : 'bg-black/25 text-gray-400'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate min-w-0">
                        <span className="font-mono w-5 text-gray-500 shrink-0">{pos}°</span>
                        <TeamBadge team={row} isNational={tourney.isNational} size={18} />
                        <span className="truncate">{row.shortName}</span>
                        {zone && (
                          <span className={`text-[9px] px-1.5 py-0.2 rounded border shrink-0 hidden sm:inline ${zone.cls}`}>
                            {zone.label}
                          </span>
                        )}
                      </span>
                      <span className="font-mono font-bold shrink-0">
                        {row.pj} PJ · DG {row.gf - row.ga >= 0 ? `+${row.gf - row.ga}` : row.gf - row.ga} · <strong className="text-[#22E748]">{row.pts} pts</strong>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleSkipPhase}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-gray-400 hover:text-white cursor-pointer flex items-center justify-center gap-1.5"
            >
              <FastForward className="w-3.5 h-3.5" />
              Simular el resto de la {isSwiss ? 'fase de liga' : 'fase previa'}
            </button>
          </div>
        )}

        {/* Knockout Round Hub (r32, r16, quarter, semi) */}
        {!activeMatchPlay && isKnockout && (
          <div className="space-y-4 text-center">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="mg-badge text-amber-300 bg-amber-500/10 border-amber-400/30">
                {ROUND_LABELS[tourney.stage]}
              </span>
              {tourney.stage === 'r32' && tourney.playoffAdvantage && (
                <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border ${
                  tourney.playoffAdvantage === 'home'
                    ? 'bg-[#22E748]/15 border-[#22E748]/40 text-[#22E748]'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                }`}>
                  {tourney.playoffAdvantage === 'home' ? '🏠 Local (9°–16° · +5%)' : '✈️ Visitante (17°–24° · −4%)'}
                </span>
              )}
            </div>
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
              Cruce eliminatorio directo · Jugá tu jugada o simulá el partido.
            </p>

            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                onClick={() => { sound.playWhistle(); setActiveMatchPlay(pickMinigameType(player)); }}
                className="btn-primary flex-1"
              >
                🎮 ¡Jugar el cruce! ➔
              </button>
              <button
                type="button"
                onClick={handleKnockoutSim}
                className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 cursor-pointer"
              >
                ⚡ Simular cruce
              </button>
            </div>
            <button
              type="button"
              onClick={handleSkipPhase}
              className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-gray-400 hover:text-white cursor-pointer flex items-center justify-center gap-1.5"
            >
              <FastForward className="w-3.5 h-3.5" />
              Simular llaves hasta la definición
            </button>
          </div>
        )}

        {/* Group Finished -> Waiting for 2nd Half Knockouts (Continental) */}
        {isWaitingHalf2 && (
          <div className="p-5 rounded-2xl border border-[#22E748]/40 bg-[#112217] text-center space-y-3">
            <div className="text-4xl">✅</div>
            <h3 className="text-xl font-black text-white">¡Clasificaste a las llaves!</h3>
            <p className="text-xs text-gray-200">{tourney.lastMatchLog}</p>
            <p className="text-[11px] text-gray-400">
              Tu próximo cruce (<strong>{tourney.reached}</strong>) se juega en la <strong>2ª mitad del año</strong>.
            </p>
            <div className="space-y-1 text-left">
              {(isSwiss
                ? tourney.groupTeams.filter((r, i) => r.isUser || i < 4)
                : tourney.groupTeams
              ).map((row) => {
                const pos = tourney.groupTeams.findIndex(t => t.id === row.id) + 1;
                return (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between px-3 py-1 rounded text-xs ${
                      row.isUser ? 'bg-[#22E748]/15 text-white font-black' : 'bg-black/30 text-gray-300'
                    }`}
                  >
                    <span className="truncate">{pos}° {row.shortName}</span>
                    <span className="font-mono">{row.pts} pts</span>
                  </div>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => { sound.playFanfare(); onCompletePhase(tourney); }}
              className="btn-primary w-full"
            >
              Seguir la 1ª mitad del año ➔
            </button>
          </div>
        )}

        {/* Phase Complete: Final Ready or Eliminated */}
        {(isFinalReady || isElim) && (
          <div className={`p-5 rounded-2xl border text-center space-y-3 ${
            isFinalReady ? 'border-[#F6B40E]/50 bg-[#F6B40E]/10' : 'border-white/10 bg-black/40'
          }`}>
            <div className="text-5xl">{isFinalReady ? '🏟️' : '😔'}</div>
            <h3 className="text-xl font-black text-white">
              {isFinalReady ? `¡A LA FINAL DE ${tourney.tournamentName.toUpperCase()}!` : `Afuera en ${tourney.reached}`}
            </h3>
            <p className="text-xs text-gray-200">{tourney.lastMatchLog}</p>
            {tourney.log?.length > 0 && (
              <ul className="text-[11px] font-mono text-gray-400 space-y-1 bg-black/30 rounded-xl p-3 text-left max-h-36 overflow-y-auto">
                {tourney.log.map((l, i) => <li key={i}>• {l}</li>)}
              </ul>
            )}
            <button
              type="button"
              onClick={() => { sound.playClick(); onCompletePhase(tourney); }}
              className="btn-primary w-full"
            >
              {isFinalReady ? 'Avanzar hacia la Final ➔' : 'Continuar temporada ➔'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
