import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { Briefcase, Trophy, Play, X, RotateCcw, AlertTriangle, Star } from 'lucide-react';
import { sound } from '../utils/audio';
import { getManagerCareer, saveManagerCareer, getHallOfFameLegends } from '../utils/storage';
import ClubShield from './ClubShield';
import ManagerFinalMinigame from './minigames/ManagerFinalMinigame';
import {
  DT_STYLES, FORMATIONS, APPROACHES, CABALAS,
  createManager, normalizeManager, simulateManagerSeason, applyManagerSeason,
  finalizeManagerFinals, signWithClub, getDtClubs, getDtLeagues, getPrestige,
  getLeagueLabel, getTactics, squadSummary, generateManagerMarket, signManagerTransfer,
  sellManagerPlayer, swapBenchPlayer, evaluateClubFinances, promoteAcademyProspect,
  loanOutProspect, signNationalTeam, leaveNationalTeam,
} from '../game/manager';
import { CLUBS } from '../data/clubs';

function clearManagerSave() {
  try { localStorage.removeItem('el_idolo_manager_career_v1'); } catch { /* ignore */ }
}

const VERDICT = {
  praised: { text: 'La dirigencia te ama: ¡objetivo cumplido y renovación asegurada!', cls: 'bg-[#22E748]/10 border-[#22E748]/40 text-[#22E748]' },
  ok: { text: 'Temporada dentro de lo esperado. La dirigencia te respalda.', cls: 'bg-white/5 border-white/10 text-gray-300' },
  warning: { text: '⚠️ La dirigencia está preocupada: otra mala temporada y te echan.', cls: 'bg-amber-500/10 border-amber-500/40 text-amber-300' },
  fired: { text: '🚪 ¡Te echaron! (un descenso o dos malas temporadas no se perdonan). Elegí un club nuevo.', cls: 'bg-red-500/10 border-red-500/40 text-red-300' },
};

export default function ManagerModeModal({ initialDtName = 'El Míster', legacy = null, onClose }) {
  const effectiveLegacy = legacy || (() => {
    const hof = getHallOfFameLegends()[0];
    if (!hof) return null;
    const club = CLUBS.find(c => c.name === hof.finalClub);
    return {
      clubId: club?.id || null,
      clubName: hof.finalClub || null,
      fame: hof.hasStatue ? 80 : 40,
      hasStatue: Boolean(hof.hasStatue),
      playerName: hof.name,
      trophiesCount: hof.trophiesCount || 0,
      coachingCourse: Boolean(hof.coachingCourse),
      projectBudget: hof.projectBudget || 0,
      projectPrestige: hof.projectPrestige || 0,
      youthAcademy: Boolean(hof.youthAcademy),
      projectNames: hof.projectNames || [],
    };
  })();

  const [manager, setManager] = useState(() => normalizeManager(getManagerCareer()));
  const [hubTab, setHubTab] = useState('temporada'); // 'temporada' | 'plantel' | 'mercado'
  const [setup, setSetup] = useState(() => ({
    name: `DT ${effectiveLegacy?.playerName || initialDtName}`,
    style: 'lirico',
    cabala: 'traje_negro',
    clubId: effectiveLegacy?.clubId && getDtClubs().some(c => c.id === effectiveLegacy.clubId) ? effectiveLegacy.clubId : 1001,
  }));
  const [setupLeague, setSetupLeague] = useState(() => {
    const legacyClub = effectiveLegacy?.clubId ? getDtClubs().find(c => c.id === effectiveLegacy.clubId) : null;
    return legacyClub?.league || 'arg_ascenso';
  });
  const [isSimulating, setIsSimulating] = useState(false);
  const [seasonLog, setSeasonLog] = useState(null);
  const [pendingFinalState, setPendingFinalState] = useState(null); // { result, index, outcomes }
  const [marketNotice, setMarketNotice] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const commit = (next) => {
    setManager(next);
    if (next) saveManagerCareer(next);
  };

  const clubs = [...getDtClubs(setupLeague)].sort((a, b) => b.reputation - a.reputation);
  const startPrestige = getPrestige(createManager({ clubId: 1001, legacy: effectiveLegacy }));

  const handleStart = () => {
    sound.playWhistle();
    commit(createManager({ ...setup, legacy: effectiveLegacy }));
  };

  const finishSeasonResult = (result) => {
    const next = applyManagerSeason(manager, result);
    commit(next);
    setSeasonLog(result);
    setPendingFinalState(null);
    if (result.titles.length) {
      sound.playFanfare();
      confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
    } else if (result.verdict === 'fired') {
      sound.playBuzzer();
    }
  };

  const handleSimulate = () => {
    if (!manager || isSimulating || manager.fired || pendingFinalState) return;
    sound.playWhistle();
    setIsSimulating(true);
    setSeasonLog(null);
    setMarketNotice(null);
    timerRef.current = setTimeout(() => {
      const result = simulateManagerSeason(manager, { deferFinals: true });
      setIsSimulating(false);
      if (result.pendingFinals?.length > 0) {
        setPendingFinalState({ result, index: 0, outcomes: [] });
        return;
      }
      finishSeasonResult(result);
    }, 900);
  };

  const handleFinalOutcome = (outcome) => {
    if (!pendingFinalState) return;
    const outcomes = [...pendingFinalState.outcomes, outcome];
    const nextIdx = pendingFinalState.index + 1;
    if (nextIdx < pendingFinalState.result.pendingFinals.length) {
      setPendingFinalState({ ...pendingFinalState, index: nextIdx, outcomes });
      return;
    }
    const resolved = finalizeManagerFinals(manager, pendingFinalState.result, outcomes);
    finishSeasonResult(resolved);
  };

  const handleSignPlayer = (targetId) => {
    const res = signManagerTransfer(manager, targetId);
    if (!res.ok) {
      sound.playBuzzer();
      return;
    }
    sound.playCoin();
    commit(res.manager);
    setMarketNotice(`✅ Llegó ${res.signed.name} (${res.signed.role} ${res.signed.ovr}) en lugar de ${res.replaced.name}.`);
  };

  const handleSellPlayer = (offerId, withResaleClause = false) => {
    const res = sellManagerPlayer(manager, offerId, { withResaleClause });
    if (!res.ok) return;
    sound.playCoin();
    commit(res.manager);
    setMarketNotice(
      `💰 Vendiste a ${res.sold.name} por $${res.amount.toLocaleString('es-AR')}${withResaleClause ? ' (+20% de futura venta)' : ''}. Subió ${res.promoted.name} desde el banco.`,
    );
  };

  const handlePromoteProspect = (prospectId) => {
    const res = promoteAcademyProspect(manager, prospectId);
    if (!res.ok) return;
    sound.playWhistle();
    commit(res.manager);
  };

  const handleLoanProspect = (prospectId) => {
    const res = loanOutProspect(manager, prospectId);
    if (!res.ok) return;
    sound.playClick();
    commit(res.manager);
  };

  const handleSignNational = (countryId) => {
    sound.playTrophy();
    commit(signNationalTeam(manager, countryId));
  };

  const handleLeaveNational = () => {
    sound.playClick();
    commit(leaveNationalTeam(manager));
  };

  const handleSwapBench = (benchPlayer) => {
    const sameRole = (manager.squad || []).filter(p => p.role === benchPlayer.role).sort((a, b) => a.ovr - b.ovr);
    const starter = sameRole[0] || [...(manager.squad || [])].sort((a, b) => a.ovr - b.ovr)[0];
    if (!starter) return;
    const res = swapBenchPlayer(manager, starter.id, benchPlayer.id);
    if (!res.ok) return;
    sound.playClick();
    commit(res.manager);
  };

  const handleRefreshMarket = () => {
    const cost = 150000;
    if (!manager || (manager.budget || 0) < cost) {
      sound.playBuzzer();
      return;
    }
    sound.playClick();
    commit({
      ...manager,
      budget: manager.budget - cost,
      marketTargets: generateManagerMarket(manager),
    });
    setMarketNotice('🔎 Ojeadores enviaron 4 nuevos objetivos al mercado.');
  };

  const handleSign = (clubId) => {
    sound.playTrophy();
    commit(signWithClub(manager, clubId));
    setSeasonLog(null);
  };

  const handleReset = () => {
    sound.playClick();
    clearManagerSave();
    setManager(null);
    setSeasonLog(null);
    setConfirmReset(false);
  };

  const updateTactic = (key, value) => commit({ ...manager, [key]: value });

  const tactics = manager ? getTactics(manager) : null;
  const finances = manager ? evaluateClubFinances(manager) : null;

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn">
      <div className="bg-[#0a120e] border-2 border-[#22E748]/40 rounded-3xl max-w-3xl w-full max-h-[94vh] flex flex-col shadow-[0_0_50px_rgba(34,231,72,0.2)] overflow-hidden animate-pop">
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-black/40">
          <div className="flex items-center gap-3">
            <div className="logo-badge"><Briefcase className="w-5 h-5 text-black" /></div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-[#22E748]">Del césped al banco</span>
              <h2 className="font-display text-2xl sm:text-3xl text-white leading-none">Modo DT</h2>
            </div>
          </div>
          <button onClick={() => { sound.playClick(); onClose(); }} className="icon-btn" aria-label="Cerrar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {!manager ? (
            /* ---------- SETUP ---------- */
            <div className="space-y-5">
              {effectiveLegacy && (
                <div className="p-3 rounded-xl border border-[#F6B40E]/40 bg-[#F6B40E]/10 text-xs text-amber-200 flex gap-2">
                  <Star className="w-4 h-4 flex-shrink-0 text-[#F6B40E]" />
                  <span>
                    Tu carrera como jugador pesa: arrancás con más prestigio
                    {effectiveLegacy.clubName ? <> y en <strong>{effectiveLegacy.clubName}</strong> {effectiveLegacy.hasStatue ? `conservan el monumento de ${effectiveLegacy.playerName || 'tu leyenda'}` : 'la hinchada te banca'} (+3 de poder dirigiendo ahí)</> : null}.
                    {effectiveLegacy.coachingCourse && <span className="mt-1 block">El curso de DT te da +3 de prestigio durante tus primeras dos temporadas.</span>}
                    {(effectiveLegacy.projectBudget > 0 || effectiveLegacy.projectPrestige > 0 || effectiveLegacy.youthAcademy) && (
                      <span className="mt-1 block">
                        Proyectos post-retiro:
                        {effectiveLegacy.projectBudget > 0 ? ` +$${effectiveLegacy.projectBudget.toLocaleString('es-AR')} de presupuesto` : ''}
                        {effectiveLegacy.projectPrestige > 0 ? ` +${effectiveLegacy.projectPrestige} de prestigio` : ''}
                        {effectiveLegacy.youthAcademy ? ' · juvenil con +2 OVR en el plantel' : ''}.
                      </span>
                    )}
                  </span>
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1.5 uppercase tracking-wide">Nombre del entrenador</label>
                <input
                  type="text"
                  value={setup.name}
                  onChange={(e) => setSetup(s => ({ ...s, name: e.target.value }))}
                  className="w-full bg-black/50 border border-white/20 rounded-xl px-4 py-2.5 text-white font-bold text-sm focus:border-[#22E748] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-2 uppercase tracking-wide">Filosofía de juego</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DT_STYLES.map(st => (
                    <button
                      key={st.id}
                      onClick={() => { sound.playClick(); setSetup(s => ({ ...s, style: st.id })); }}
                      className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${setup.style === st.id ? 'bg-[#122619] border-[#22E748]' : 'bg-black/30 border-white/10 hover:border-white/20'}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-black text-white">{st.title}</h4>
                        <span className="text-[10px] font-bold text-[#22E748] bg-[#22E748]/10 px-2 py-0.5 rounded">{st.badge}</span>
                      </div>
                      <p className="text-xs text-gray-400 mt-1">{st.desc}</p>
                      <p className="text-[10px] font-mono text-gray-500 mt-1">ATQ {st.att >= 0 ? '+' : ''}{st.att} · DEF {st.def >= 0 ? '+' : ''}{st.def}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-2 uppercase tracking-wide">Cábala del banco</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CABALAS.map(c => (
                    <button
                      key={c.id}
                      onClick={() => { sound.playClick(); setSetup(s => ({ ...s, cabala: c.id })); }}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${setup.cabala === c.id ? 'bg-[#122619] border-[#22E748]' : 'bg-black/30 border-white/10 hover:border-white/20'}`}
                    >
                      <span className="text-xs font-black text-white block">{c.name}</span>
                      <span className="text-[11px] text-gray-400">{c.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1 uppercase tracking-wide">Club para debutar</label>
                <p className="text-[11px] text-gray-500 mb-2">Tu prestigio inicial ({startPrestige}) define qué clubes te ofrecen el cargo.</p>
                <select
                  value={setupLeague}
                  onChange={(e) => setSetupLeague(e.target.value)}
                  className="w-full mb-2 bg-[#0a120e] border border-white/10 rounded-lg p-2 text-xs font-bold text-white"
                >
                  {getDtLeagues().map(l => <option key={l.id} value={l.id}>{l.name} ({l.countryName})</option>)}
                </select>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                  {clubs.map(club => {
                    const locked = club.reputation > startPrestige + 4 && club.id !== effectiveLegacy?.clubId;
                    const selected = setup.clubId === club.id;
                    return (
                      <button
                        key={club.id}
                        disabled={locked}
                        onClick={() => { sound.playClick(); setSetup(s => ({ ...s, clubId: club.id })); }}
                        className={`p-2 rounded-xl border flex items-center gap-2 text-left transition-all ${
                          selected ? 'bg-[#122619] border-[#22E748]' : locked ? 'bg-black/20 border-white/5 opacity-40' : 'bg-black/30 border-white/10 hover:border-white/20 cursor-pointer'
                        }`}
                        title={locked ? 'Necesitás más prestigio' : ''}
                      >
                        <ClubShield club={club} size={28} />
                        <span className="min-w-0">
                          <span className="text-xs font-bold text-white block truncate">{club.shortName}</span>
                          <span className="text-[10px] text-gray-400 font-mono">{club.reputation} · {getLeagueLabel(club.league)}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button onClick={handleStart} className="btn-primary w-full">Asumir el cargo ➔</button>
            </div>
          ) : (
            /* ---------- HUB ---------- */
            <div className="space-y-5">
              <div className="panel p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <ClubShield club={manager.club} size={48} />
                  <div className="min-w-0">
                    <span className="text-[10px] font-black text-[#22E748] uppercase tracking-wider">
                      {manager.club.name} · {getLeagueLabel(manager.club.league)} · Año {manager.seasons + 1}
                    </span>
                    <h3 className="text-xl font-black text-white truncate">{manager.name}</h3>
                    <p className="text-[11px] text-gray-400">
                      Prestigio {getPrestige(manager)}{manager.qualifiedFor?.name ? ` · Juega la ${manager.qualifiedFor.name}` : ''}
                      {manager.strikes > 0 && <span className="text-amber-400"> · Cargo en peligro</span>}
                    </p>
                  </div>
                </div>
                <div className="sm:text-right flex-shrink-0">
                  <span className="text-xs font-black uppercase text-amber-400 block">🏆 {manager.titles} títulos</span>
                  <span className="text-[11px] text-gray-400 font-mono">
                    {manager.matches} PJ · {manager.wins}G {manager.draws}E {manager.losses}P
                  </span>
                </div>
              </div>

              {/* Tactics — they all affect the simulation */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <label className="bg-black/40 border border-white/10 rounded-xl p-3 block">
                  <span className="text-[10px] text-gray-400 uppercase font-black block mb-1">Esquema</span>
                  <select value={manager.formation} onChange={(e) => updateTactic('formation', e.target.value)} className="w-full bg-[#0a120e] border border-white/10 rounded-lg p-2 text-xs font-bold text-white">
                    {Object.entries(FORMATIONS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
                  </select>
                </label>
                <label className="bg-black/40 border border-white/10 rounded-xl p-3 block">
                  <span className="text-[10px] text-gray-400 uppercase font-black block mb-1">Postura</span>
                  <select value={manager.approach} onChange={(e) => updateTactic('approach', e.target.value)} className="w-full bg-[#0a120e] border border-white/10 rounded-lg p-2 text-xs font-bold text-white">
                    {Object.entries(APPROACHES).map(([k, a]) => <option key={k} value={k}>{a.label}</option>)}
                  </select>
                </label>
                <div className="bg-black/40 border border-white/10 rounded-xl p-3">
                  <span className="text-[10px] text-gray-400 uppercase font-black block mb-1">Balance táctico</span>
                  <div className="flex gap-1.5 flex-wrap">
                    <span className={`chip ${tactics.att >= 0 ? 'chip-up' : 'chip-down'}`}>ATQ {tactics.att >= 0 ? '+' : ''}{tactics.att}</span>
                    <span className={`chip ${tactics.def >= 0 ? 'chip-up' : 'chip-down'}`}>DEF {tactics.def >= 0 ? '+' : ''}{tactics.def}</span>
                    {tactics.squadBonus !== 0 && <span className={`chip ${tactics.squadBonus > 0 ? 'chip-up' : 'chip-down'}`}>Plantel {tactics.squadBonus > 0 ? `+${tactics.squadBonus}` : tactics.squadBonus}</span>}
                    {tactics.legacyHome > 0 && <span className="chip chip-gold">🗽 Monumento +3</span>}
                    {manager.legacy?.isClubOwner && <span className="chip chip-gold">🏛️ Presidente-DT</span>}
                    {manager.nationalTeam && (
                      <span className="chip bg-sky-500/15 border-sky-400/40 text-sky-200 inline-flex items-center gap-1.5">
                        {manager.nationalTeam.flag} {manager.nationalTeam.name} ({manager.nationalTeam.teamOvr})
                        <button type="button" onClick={handleLeaveNational} className="text-[9px] text-red-300 hover:text-white underline cursor-pointer ml-1">
                          Dejar
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Hub Tabs: Season | Squad (11) | Transfer Market */}
              <div className="segmented">
                {[
                  { id: 'temporada', label: '🏟️ Temporada' },
                  { id: 'plantel', label: `👥 Plantel (OVR ${squadSummary(manager.squad).avgOvr})` },
                  { id: 'mercado', label: `💸 Fichajes ($${((manager.budget || 0) / 1000000).toLocaleString('es-AR', { maximumFractionDigits: 1 })}M)` },
                ].map(t => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => { sound.playClick(); setHubTab(t.id); }}
                    className={hubTab === t.id ? 'is-active' : ''}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {pendingFinalState ? (
                <ManagerFinalMinigame
                  key={pendingFinalState.index}
                  manager={manager}
                  pendingFinal={pendingFinalState.result.pendingFinals[pendingFinalState.index]}
                  onDone={handleFinalOutcome}
                />
              ) : hubTab === 'plantel' ? (
                <div className="space-y-3 animate-fadeIn">
                  {manager.legacy?.hasStatue && manager.legacy.clubId === manager.club.id && (
                    <div className="p-3 rounded-xl border border-[#F6B40E]/40 bg-[#F6B40E]/10 text-xs text-amber-200 flex items-center gap-2">
                      <span className="text-xl">🗽</span>
                      <span>
                        <strong>Monumento en el club:</strong> la estatua de <strong>{manager.legacy.playerName || 'tu leyenda'}</strong> ({manager.legacy.trophiesCount || 0} títulos) vigila la entrada del estadio.
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="stat-tile"><span className="text-[9px] uppercase text-gray-400 font-bold block">OVR Promedio</span><span className="text-lg font-black font-mono text-[#22E748]">{squadSummary(manager.squad).avgOvr}</span></div>
                    <div className="stat-tile"><span className="text-[9px] uppercase text-gray-400 font-bold block">Ataque XI</span><span className="text-lg font-black font-mono text-white">{squadSummary(manager.squad).avgAtt}</span></div>
                    <div className="stat-tile"><span className="text-[9px] uppercase text-gray-400 font-bold block">Defensa XI</span><span className="text-lg font-black font-mono text-white">{squadSummary(manager.squad).avgDef}</span></div>
                  </div>
                  <div className="space-y-1.5">
                    {(manager.squad || []).map(p => (
                      <div key={p.id} className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${p.isHeir ? 'bg-violet-950/30 border-violet-400/40' : 'bg-black/35 border-white/10'}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[10px] font-black font-mono px-1.5 py-0.5 rounded bg-white/10 text-[#22E748] w-9 text-center shrink-0">{p.role}</span>
                          <span className="font-bold text-white truncate">{p.name}</span>
                          {p.isHeir && <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-400/30 shrink-0">🧬 Heredero</span>}
                          <span className="text-[10px] text-gray-400 font-mono shrink-0">{p.age}a</span>
                        </div>
                        <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
                          <span className="text-gray-400">ATQ {p.att} · DEF {p.def}</span>
                          <span className="font-black text-[#22E748] px-1.5 py-0.5 rounded bg-[#22E748]/10">{p.ovr}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  {(manager.bench || []).length > 0 && (
                    <div className="pt-2 space-y-1.5">
                      <span className="text-[10px] uppercase font-black text-gray-400 block">Banco de suplentes ({manager.bench.length})</span>
                      {manager.bench.map(b => (
                        <div key={b.id} className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-black/25 border border-white/5 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-black font-mono px-1.5 py-0.5 rounded bg-white/5 text-sky-300 w-9 text-center shrink-0">{b.role}</span>
                            <span className="font-bold text-gray-200 truncate">{b.name}</span>
                            <span className="text-[10px] text-gray-500 font-mono shrink-0">{b.age}a</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-[11px] font-black text-sky-300">{b.ovr}</span>
                            <button
                              type="button"
                              onClick={() => handleSwapBench(b)}
                              className="px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-[10px] font-bold text-gray-200 cursor-pointer"
                              title="Subirlo al 11 titular por el de menor OVR en su puesto"
                            >
                              ↑ Titular
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {(manager.academyProspects?.length > 0 || manager.loanedOut?.length > 0) && (
                    <div className="pt-2 space-y-2 border-t border-white/10">
                      <span className="text-[10px] uppercase font-black text-emerald-300 block">
                        🌱 Inferiores y Préstamos ({manager.academyProspects?.length || 0} pibes · {manager.loanedOut?.length || 0} a préstamo)
                      </span>
                      {(manager.academyProspects || []).map(p => (
                        <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-emerald-950/20 border border-emerald-500/20 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[10px] font-black font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 w-9 text-center shrink-0">{p.role}</span>
                            <span className="font-bold text-white truncate">{p.name}</span>
                            <span className="text-[10px] text-gray-400 font-mono">{p.age}a · Pot {p.potential}</span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono text-[11px] font-black text-[#22E748]">{p.ovr}</span>
                            <button
                              type="button"
                              onClick={() => handlePromoteProspect(p.id)}
                              className="px-2 py-0.5 rounded-lg bg-[#22E748]/20 hover:bg-[#22E748]/30 border border-[#22E748]/40 text-[10px] font-bold text-[#22E748] cursor-pointer"
                            >
                              ↑ Banco
                            </button>
                            <button
                              type="button"
                              onClick={() => handleLoanProspect(p.id)}
                              className="px-2 py-0.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[10px] font-bold text-sky-200 cursor-pointer"
                              title="Cederlo 1 año para que vuelva con +3 a +5 OVR"
                            >
                              ✈️ Préstamo
                            </button>
                          </div>
                        </div>
                      ))}
                      {(manager.loanedOut || []).map(p => (
                        <div key={p.id} className="flex items-center justify-between gap-2 px-3 py-1 rounded-xl bg-sky-950/20 border border-sky-500/20 text-[11px]">
                          <span className="text-sky-200 font-semibold truncate">✈️ {p.name} ({p.role} {p.ovr}) → a préstamo en {p.loanClub}</span>
                          <span className="text-gray-400 font-mono shrink-0">Vuelve próximo año</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : hubTab === 'mercado' ? (
                <div className="space-y-3 animate-fadeIn">
                  <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] uppercase font-black text-emerald-300 block">Presupuesto de fichajes</span>
                        <span className="text-lg font-black font-mono text-[#22E748]">${(manager.budget || 0).toLocaleString('es-AR')}</span>
                      </div>
                      <button
                        type="button"
                        disabled={(manager.budget || 0) < 150000}
                        onClick={handleRefreshMarket}
                        className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 disabled:opacity-40 text-[11px] font-bold text-gray-200 cursor-pointer"
                      >
                        🔎 Renovar ojeo ($150 mil)
                      </button>
                    </div>
                    {finances && (
                      <div className="pt-2 border-t border-white/10 flex flex-wrap gap-3 text-[10px] font-mono text-gray-300">
                        <span>Ingresos: <strong className="text-emerald-300">+${finances.revenue.toLocaleString('es-AR')}/año</strong></span>
                        <span>Salarios: <strong className="text-red-300">−${finances.wageBill.toLocaleString('es-AR')}/año</strong></span>
                        <span>Balance: <strong className={finances.netBalance >= 0 ? 'text-[#22E748]' : 'text-amber-300'}>{finances.netBalance >= 0 ? '+' : '−'}${Math.abs(finances.netBalance).toLocaleString('es-AR')}</strong></span>
                        {finances.resaleCount > 0 && (
                          <span className="text-amber-200">📈 {finances.resaleCount} cláusula(s) futura venta (~+${finances.potentialResaleValue.toLocaleString('es-AR')})</span>
                        )}
                      </div>
                    )}
                  </div>
                  {marketNotice && (
                    <p className="text-xs font-bold text-[#22E748] bg-[#22E748]/10 border border-[#22E748]/30 rounded-xl px-3 py-2">{marketNotice}</p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(manager.marketTargets || []).map(t => {
                      const sameRole = (manager.squad || []).filter(p => p.role === t.role).sort((a, b) => a.ovr - b.ovr);
                      const weakest = sameRole[0];
                      const canBuy = (manager.budget || 0) >= t.price && !manager.fired;
                      return (
                        <div key={t.id} className="p-3 rounded-xl bg-black/35 border border-white/10 flex flex-col justify-between gap-2">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-black text-white truncate">{t.name}</span>
                              <span className="text-[10px] font-black font-mono px-1.5 py-0.5 rounded bg-[#22E748]/15 text-[#22E748]">{t.role} {t.ovr}</span>
                            </div>
                            <span className="text-[10px] text-gray-400 block mt-0.5">{t.age} años · {t.fromClub} · ATQ {t.att} / DEF {t.def}</span>
                            {weakest && (
                              <span className="text-[10px] text-sky-300 block mt-1">
                                Reemplaza a {weakest.name} ({weakest.ovr} → {t.ovr})
                              </span>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                            <span className="text-xs font-mono font-black text-amber-300">${t.price.toLocaleString('es-AR')}</span>
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => handleSignPlayer(t.id)}
                              className={`px-3 py-1 rounded-lg text-[11px] font-black ${
                                canBuy ? 'bg-[#22E748] hover:brightness-110 text-black cursor-pointer' : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                              }`}
                            >
                              Fichar
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {(manager.marketTargets || []).length === 0 && (
                      <p className="text-xs text-gray-400 col-span-2 text-center py-4">Ya fichaste a todos los objetivos de esta ventana.</p>
                    )}
                  </div>
                  {(manager.saleOffers || []).length > 0 && (
                    <div className="pt-2 space-y-2">
                      <span className="text-[10px] uppercase font-black text-amber-300 block">Ofertas recibidas por tus figuras</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {manager.saleOffers.map(o => (
                          <div key={o.id} className="p-3 rounded-xl bg-amber-950/15 border border-amber-400/30 space-y-2">
                            <div className="min-w-0">
                              <span className="text-xs font-black text-white block truncate">{o.playerName} ({o.role} {o.ovr})</span>
                              <span className="text-[10px] text-gray-400 block truncate">{o.buyerName} ofrece ${o.amount.toLocaleString('es-AR')}</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                disabled={manager.fired}
                                onClick={() => handleSellPlayer(o.id, false)}
                                className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-black font-black text-[10.5px] cursor-pointer"
                              >
                                Vender 100%
                              </button>
                              <button
                                type="button"
                                disabled={manager.fired}
                                onClick={() => handleSellPlayer(o.id, true)}
                                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-amber-200 font-bold text-[10.5px] cursor-pointer"
                                title="Cobrás 85% ahora y retenés 20% de futura venta para el próximo año"
                              >
                                85% + 20% futura venta
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
              {manager.fired ? (
                <div className="p-4 rounded-2xl border border-red-500/40 bg-red-500/10 text-center text-sm text-red-200 font-bold flex items-center justify-center gap-2">
                  <AlertTriangle className="w-4 h-4" /> Te echaron de {manager.club.name}. Elegí una de las ofertas de abajo.
                </div>
              ) : (
                <button onClick={handleSimulate} disabled={isSimulating} className={`play-btn w-full ${isSimulating ? 'play-btn-disabled' : ''}`}>
                  <Play className={`w-5 h-5 ${isSimulating ? 'animate-spin' : 'fill-current'}`} />
                  {isSimulating ? 'Dirigiendo desde el banco…' : `Dirigir temporada ${2026 + manager.seasons}`}
                </button>
              )}

              {seasonLog && (
                <div className="recap-card space-y-3 animate-fadeIn">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#22E748]">Balance {seasonLog.year}</span>
                      <h4 className="text-lg font-black text-white">
                        {seasonLog.isChampion ? '¡Campeón de la liga! 🏆' : `${seasonLog.position}° de ${seasonLog.table.length}`}
                      </h4>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-black text-white font-mono">{seasonLog.points} pts</span>
                      <span className="text-[11px] text-gray-400 block font-mono">
                        {seasonLog.w}G {seasonLog.d}E {seasonLog.l}P · {seasonLog.gf}-{seasonLog.ga}
                      </span>
                    </div>
                  </div>

                  {seasonLog.relegated && (
                    <div className="p-3 rounded-xl border text-xs font-black text-center bg-red-950/40 border-red-500/50 text-red-200">⬇️ ¡DESCENSO! El club se va a segunda.</div>
                  )}
                  {seasonLog.promoted && (
                    <div className="p-3 rounded-xl border text-xs font-black text-center bg-emerald-950/40 border-[#22E748]/50 text-[#22E748]">🎖️ ¡ASCENSO! {seasonLog.playoff ? 'Ganaste el reducido.' : 'Ascenso directo.'}</div>
                  )}
                  {seasonLog.domestic && (
                    <div className={`p-3 rounded-xl border text-xs font-bold text-center ${seasonLog.domestic.won ? 'bg-amber-500/15 border-amber-400/40 text-amber-300' : 'bg-white/5 border-white/10 text-gray-300'}`}>
                      {seasonLog.domestic.won
                        ? `🏆 ¡GANASTE LA ${seasonLog.domestic.name.toUpperCase()}!`
                        : `${seasonLog.domestic.name}: ${seasonLog.domestic.reached === 'Final' ? 'perdiste la final' : `afuera en ${seasonLog.domestic.reached.toLowerCase()}`}${seasonLog.domestic.eliminatedBy ? ` (${seasonLog.domestic.eliminatedBy})` : ''}.`}
                    </div>
                  )}
                  {seasonLog.cup && (
                    <div className={`p-3 rounded-xl border text-xs font-bold text-center ${seasonLog.cup.won ? 'bg-amber-500/15 border-amber-400/40 text-amber-300' : 'bg-white/5 border-white/10 text-gray-300'}`}>
                      {seasonLog.cup.won
                        ? `🏆 ¡GANASTE LA ${seasonLog.cup.name.toUpperCase()}!`
                        : `${seasonLog.cup.name}: ${seasonLog.cup.reached === 'Final' ? 'perdiste la final' : `afuera en ${seasonLog.cup.reached.toLowerCase()}`}${seasonLog.cup.eliminatedBy ? ` (${seasonLog.cup.eliminatedBy})` : ''}.`}
                    </div>
                  )}
                  {seasonLog.national && (
                    <div className={`p-3 rounded-xl border text-xs font-bold text-center ${seasonLog.national.won ? 'bg-sky-500/20 border-sky-400/50 text-sky-200' : 'bg-sky-950/30 border-sky-500/30 text-sky-200'}`}>
                      {seasonLog.national.flag} {seasonLog.national.name} · {seasonLog.national.tournamentName}:{' '}
                      {seasonLog.national.won
                        ? '🏆 ¡CAMPEÓN INTERNACIONAL!'
                        : `${seasonLog.national.reached}${seasonLog.national.eliminatedBy ? ` (ante ${seasonLog.national.eliminatedBy})` : ''}`}
                    </div>
                  )}

                  <div className={`p-3 rounded-xl border text-xs font-bold ${VERDICT[seasonLog.verdict].cls}`}>
                    {VERDICT[seasonLog.verdict].text}
                  </div>

                  <ol className="space-y-1">
                    {seasonLog.table.slice(0, 5).concat(seasonLog.position > 5 ? [seasonLog.table[seasonLog.position - 1]] : []).map(t => {
                      const pos = seasonLog.table.indexOf(t) + 1;
                      return (
                        <li key={t.name} className={`flex items-center gap-2 px-2 py-1 rounded-lg text-xs ${t.isUs ? 'bg-[#22E748]/15 border border-[#22E748]/50 text-white font-black' : 'text-gray-300'}`}>
                          <span className="font-mono text-gray-500 w-5 text-right">{pos}</span>
                          <span className="flex-1 truncate">{t.name}</span>
                          <span className="font-mono font-bold">{t.points}</span>
                        </li>
                      );
                    })}
                  </ol>

                  {seasonLog.incidents.length > 0 && (
                    <div className="space-y-1">
                      {seasonLog.incidents.map((inc, i) => (
                        <p key={i} className="text-xs text-gray-300 italic bg-white/5 p-2 rounded-lg">💬 {inc}</p>
                      ))}
                    </div>
                  )}

                  {seasonLog.worldNews?.length > 0 && (
                    <div className="space-y-1">
                      {seasonLog.worldNews.map(n => (
                        <p key={n.clubId} className="text-xs text-gray-300 bg-white/5 p-2 rounded-lg flex justify-between gap-2">
                          <span>{n.icon} {n.text}</span>
                          <span className={`font-mono font-bold ${n.to > n.from ? 'text-[#22E748]' : 'text-red-400'}`}>{n.from}→{n.to}</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {manager.pendingOffers?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase text-sky-300">
                    {manager.fired ? 'Clubes que te quieren' : 'Te llegaron ofertas (podés quedarte)'}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {manager.pendingOffers.map(club => (
                      <button
                        key={club.id}
                        onClick={() => handleSign(club.id)}
                        className="p-3 rounded-xl border border-white/10 bg-black/30 hover:border-sky-400/60 flex items-center gap-3 text-left cursor-pointer"
                      >
                        <ClubShield club={club} size={34} />
                        <span className="min-w-0 flex-1">
                          <span className="text-sm font-black text-white block truncate">{club.name}</span>
                          <span className="text-[10px] text-gray-400 font-mono">
                            Poder {club.reputation} · {getLeagueLabel(club.league)}{club.id === manager.legacy?.clubId ? ' · ⭐ tu club' : ''}
                          </span>
                        </span>
                        <span className="text-xs font-black text-sky-300">Firmar ➔</span>
                      </button>
                    ))}
                  </div>
                  {!manager.fired && (
                    <button onClick={() => commit({ ...manager, pendingOffers: null })} className="text-xs text-gray-400 hover:text-white underline cursor-pointer">
                      Rechazar todas y seguir en {manager.club.shortName}
                    </button>
                  )}
                </div>
              )}

              {manager.nationalOffers?.length > 0 && !manager.nationalTeam && !manager.fired && (
                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase text-sky-300">
                    🌍 Selecciones que te buscan como DT (doble cargo)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {manager.nationalOffers.map(nt => (
                      <button
                        key={nt.countryId}
                        type="button"
                        onClick={() => handleSignNational(nt.countryId)}
                        className="p-3 rounded-xl border border-sky-500/30 bg-sky-950/20 hover:border-sky-400 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <span className="text-sm font-black text-white block truncate">{nt.flag} {nt.name}</span>
                          <span className="text-[10px] text-gray-400 font-mono">Nivel selección {nt.teamOvr}</span>
                        </div>
                        <span className="text-xs font-black text-sky-300 shrink-0">Asumir ➔</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {manager.trophyNames.length > 0 && (
                <div className="bg-black/30 border border-white/5 rounded-2xl p-4">
                  <h4 className="text-xs font-black uppercase text-amber-400 mb-2 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" /> Palmarés como DT
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {manager.trophyNames.map((t, i) => <span key={i} className="chip chip-gold">🏆 {t}</span>)}
                  </div>
                </div>
              )}

              {manager.history.length > 0 && (
                <details className="bg-black/30 border border-white/5 rounded-2xl p-4" open={manager.history.length <= 3}>
                  <summary className="text-xs font-black uppercase text-gray-300 cursor-pointer flex items-center justify-between">
                    <span>Historial año a año ({manager.history.length})</span>
                    <span className="text-[10px] font-mono text-gray-500">{manager.wins}G · {manager.draws}E · {manager.losses}P</span>
                  </summary>
                  <ul className="mt-2.5 space-y-1.5 text-xs">
                    {manager.history.map((h, i) => (
                      <li key={i} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-black/35 border border-white/5">
                        <span className="text-white font-bold truncate">
                          <span className="font-mono text-gray-400 mr-1.5">{h.year}</span>
                          {h.club}
                        </span>
                        <span className="text-[11px] font-mono text-gray-300 shrink-0">
                          {h.position ? `${h.position}° · ` : ''}{h.points} pts
                          {h.wins !== undefined ? ` (${h.wins}-${h.draws}-${h.losses})` : ''}
                          {h.isChampion ? ' 🏆' : ''}
                          {h.cup?.won ? ' 🌎🏆' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-white/10 bg-black/40 flex items-center justify-between gap-2 text-xs text-gray-400">
          {manager ? (
            confirmReset ? (
              <span className="flex items-center gap-2 flex-wrap">
                ¿Borrar la carrera de DT?
                <button onClick={handleReset} className="px-3 py-1 rounded-lg bg-red-500 text-white font-black cursor-pointer">Sí, borrar</button>
                <button onClick={() => setConfirmReset(false)} className="px-3 py-1 rounded-lg bg-white/10 font-bold cursor-pointer">No</button>
              </span>
            ) : (
              <button onClick={() => setConfirmReset(true)} className="text-gray-500 hover:text-red-400 flex items-center gap-1 cursor-pointer">
                <RotateCcw className="w-3.5 h-3.5" /> Reiniciar carrera DT
              </button>
            )
          ) : (
            <span>Armá tu idea y convertite en DT leyenda.</span>
          )}
          <button onClick={() => { sound.playClick(); onClose(); }} className="px-5 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl cursor-pointer">
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
