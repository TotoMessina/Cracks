import React, { useState } from 'react';
import Flag from './Flag';
import { CLUBS, COUNTRIES, LEAGUES, getClubById } from '../data/clubs';
import {
  DIFFICULTIES,
  getNationalTeamOvr,
  getNationalCallUpThreshold,
  getClubPlayingTimeHint,
  getPositionStats,
} from '../game/career';
import { CHALLENGES, MODIFIERS, challengeStartClub, weeklyChallengePreset } from '../game/challenges';
import { heirDevelopmentBonus } from '../game/personalLife';
import { LEGACY_LIST, isLegacyUnlocked } from '../game/legacy';
import { getLegacyState, unlockLegacyItem } from '../utils/storage';
import LegacyShop from './LegacyShop';
import ClubShield from './ClubShield';
import { sound } from '../utils/audio';
import { User, X } from 'lucide-react';

export default function NewGameModal({ onStartGame, onClose, dynastyParent = null, replacing = null }) {
  const parentClub = dynastyParent?.parentClubId ? getClubById(dynastyParent.parentClubId) : null;
  const [name, setName] = useState(dynastyParent?.childName || (dynastyParent ? `${dynastyParent.parentName} Jr.` : ''));
  const [position, setPosition] = useState('delantero'); // 'delantero', 'enganche', 'defensor', 'arquero'
  const [playstyle, setPlaystyle] = useState('habilidoso'); // 'habilidoso', 'cabulero', 'mixto'
  const [archetype, setArchetype] = useState('normal');
  const [country, setCountry] = useState('ar');
  const [selectedLeagueId, setSelectedLeagueId] = useState(parentClub?.league || 'arg_ascenso');
  const [selectedClubId, setSelectedClubId] = useState(parentClub?.id || 1001); // Chacarita por defecto
  const [gameMode, setGameMode] = useState('standard'); // 'standard', 'ultra', 'sin_reglas'
  const [difficulty, setDifficulty] = useState('normal');
  const [challenge, setChallenge] = useState(dynastyParent ? 'superar_padre' : null);
  const [modifiers, setModifiers] = useState([]);
  const [legacyState, setLegacyState] = useState(() => getLegacyState());
  const [showLegacy, setShowLegacy] = useState(false);

  const effectiveLeagueId = parentClub ? parentClub.league : selectedLeagueId;
  const availableClubs = CLUBS.filter(c => c.league === effectiveLeagueId).sort((a, b) => a.reputation - b.reputation);
  const fixedClub = !parentClub && challenge ? challengeStartClub(challenge, effectiveLeagueId) : null;
  const selectedClub = parentClub || fixedClub || CLUBS.find(c => c.id === selectedClubId) || availableClubs[0];
  const toggleModifier = (id) => setModifiers(m => (m.includes(id) ? m.filter(x => x !== id) : [...m, id]));

  const baseStats = getPositionStats(position, archetype === 'pibe_maravilla' ? 8 : 0);
  const previewStats = { ...baseStats };
  if (archetype === 'pelota_parada') {
    if (previewStats.pegada !== undefined) previewStats.pegada += 8;
    else if (previewStats.definicion !== undefined) { previewStats.definicion += 5; previewStats.potencia += 3; }
  } else if (archetype === 'portero_libero' && position === 'arquero') {
    previewStats.salida += 8;
    previewStats.reflejos += 2;
  }
  const heirBonus = heirDevelopmentBonus(dynastyParent);
  if (heirBonus) {
    Object.keys(previewStats).forEach(k => { previewStats[k] += heirBonus; });
  }
  const statValues = Object.values(previewStats);
  const previewOverall = gameMode === 'sin_reglas'
    ? 99
    : Math.round(statValues.reduce((a, b) => a + b, 0) / statValues.length);

  const selectedCountryObj = COUNTRIES.find(c => c.id === country);
  const ntOvr = getNationalTeamOvr(country);
  const ntReq = getNationalCallUpThreshold(country, {
    age: 16,
    fame: (archetype === 'pibe_maravilla' ? 15 : archetype === 'el_heredero' ? 12 : 2) + (dynastyParent ? 10 : 0),
    archetype,
    overall: previewOverall,
  });

  const playingTimeHint = selectedClub
    ? getClubPlayingTimeHint(
        {
          age: 16,
          stats: gameMode === 'sin_reglas'
            ? Object.fromEntries(Object.keys(previewStats).map(k => [k, 99]))
            : previewStats,
          archetype,
          managerRelationship: modifiers.includes('bench_warmer') ? 40 : 65,
        },
        selectedClub,
      )
    : null;

  const visibleChallenges = Object.values(CHALLENGES).filter(c => {
    if (c.dynastyOnly && !dynastyParent) return false;
    if (c.requiresLegacy && !isLegacyUnlocked(legacyState, c.requiresLegacy)) return false;
    return true;
  });

  const visibleModifiers = Object.values(MODIFIERS).filter(m =>
    !m.requiresLegacy || isLegacyUnlocked(legacyState, m.requiresLegacy),
  );
  const weeklyPreset = !dynastyParent ? weeklyChallengePreset() : null;
  const applyWeeklyPreset = () => {
    if (!weeklyPreset) return;
    sound.playWhistle();
    setPosition(weeklyPreset.position);
    setCountry(weeklyPreset.country);
    setSelectedLeagueId(weeklyPreset.leagueId);
    setSelectedClubId(weeklyPreset.clubId);
    setChallenge(weeklyPreset.challengeId);
    setDifficulty(weeklyPreset.difficulty);
  };

  const handlePositionChange = (nextPos) => {
    sound.playClick();
    setPosition(nextPos);
    if (archetype === 'portero_libero' && nextPos !== 'arquero') {
      setArchetype('normal');
    }
  };

  const handleLeagueChange = (leagueId) => {
    setSelectedLeagueId(leagueId);
    const clubsInLeague = CLUBS.filter(c => c.league === leagueId).sort((a, b) => a.reputation - b.reputation);
    if (clubsInLeague.length > 0) {
      setSelectedClubId(clubsInLeague[0].id);
    }
  };

  const handleStart = (e) => {
    e.preventDefault();
    sound.playWhistle();

    const chDef = challenge ? CHALLENGES[challenge] : null;
    const validChallenge = chDef && (!chDef.fixedClub || fixedClub) ? challenge : null;

    onStartGame({
      name: name.trim() || 'El Pibe',
      position,
      playstyle,
      archetype,
      country,
      initialClubId: Number(selectedClub?.id ?? selectedClubId),
      gameMode,
      difficulty,
      challenge: validChallenge,
      modifiers,
      dynasty: dynastyParent || null,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn">
      <div className="bg-[#0b130e] border border-[#22E748]/40 rounded-3xl max-w-2xl w-full p-5 sm:p-6 md:p-8 shadow-2xl relative max-h-[94vh] overflow-y-auto animate-pop">
        {/* Glow */}
        <div className="absolute top-0 right-1/2 translate-x-1/2 w-96 h-32 bg-[#22E748]/15 blur-3xl pointer-events-none" />

        {onClose && (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="absolute top-5 right-5 p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all cursor-pointer z-10"
            title="Cancelar y volver"
          >
            <X className="w-5 h-5" />
          </button>
        )}

        <div className="text-center mb-6">
          <span className="text-xs uppercase font-black tracking-widest text-[#22E748] bg-[#22E748]/10 px-3 py-1 rounded-full border border-[#22E748]/20">
            {dynastyParent ? `🧬 Dinastía · Generación #${dynastyParent.generation}` : 'Nueva Partida'}
          </span>
          <h2 className="text-2xl md:text-3xl font-black text-white mt-2">
            {dynastyParent ? 'Continuá el Legado Familiar' : 'Creá tu Jugador de Potrero'}
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Elegí tus orígenes, tu puesto en la cancha y tu club de debut para empezar el camino a la estatua.
          </p>
        </div>

        {dynastyParent && (
          <div className="mb-5 p-3.5 rounded-2xl border border-[#F6B40E]/40 bg-[#F6B40E]/10 text-xs text-amber-100 space-y-1">
            <span className="font-black text-[#F6B40E] block">
              👑 Hijo de {dynastyParent.parentName} ({dynastyParent.parentGlory} pts de Gloria)
            </span>
            <p className="text-gray-200 leading-snug">
              Arrancás en <strong>{dynastyParent.parentClubName}</strong> con +10 de Fama familiar.
              {heirBonus > 0 && (
                <span className="text-[#22E748] font-bold"> Tu vínculo familiar te da +{heirBonus} en todos tus atributos iniciales.</span>
              )}
            </p>
          </div>
        )}

        {replacing && (
          <div className="mb-5 p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-200">
            ⚠️ Esto reemplaza la carrera de <strong>{replacing.name}</strong> en la ranura #{replacing.slot}. Si querés conservarla, guardala antes en otra ranura desde "Partidas guardadas".
          </div>
        )}

        {/* Collapsible Roguelike Legacy Shop */}
        <div className="mb-5">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setShowLegacy(s => !s);
            }}
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#F6B40E]/30 bg-[#141a10] hover:border-[#F6B40E]/60 flex items-center justify-between text-xs font-black text-[#F6B40E] cursor-pointer transition-all"
          >
            <span>🏛️ Legado de Potrero ({legacyState.unlocked.length}/{LEGACY_LIST.length} desbloqueados)</span>
            <span className="font-mono">✨ {legacyState.points} pts · {showLegacy ? 'Ocultar ▲' : 'Canjear ▼'}</span>
          </button>
          {showLegacy && (
            <div className="mt-2">
              <LegacyShop
                legacyState={legacyState}
                onUnlock={(id) => setLegacyState(unlockLegacyItem(id).state)}
              />
            </div>
          )}
        </div>

        <form onSubmit={handleStart} className="space-y-5">
          {/* Nombre */}
          <div>
            <label className="text-xs font-black uppercase text-gray-300 block mb-1.5 flex items-center space-x-1">
              <User className="w-3.5 h-3.5 text-[#22E748]" />
              <span>Nombre o Apodo del Futbolista</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-[#121c16] border border-white/10 focus:border-[#22E748] rounded-xl px-4 py-2.5 text-white font-bold text-sm focus:outline-none focus:ring-1 focus:ring-[#22E748]"
              placeholder="Ej: El Pibe Martínez"
            />
          </div>

          {/* Modo de juego */}
          <div>
            <label className="text-xs font-black uppercase text-gray-300 block mb-1.5">
              Modo de Juego
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'standard', label: 'Carrera Completa', desc: 'Desde los 16 hasta el retiro' },
                { id: 'ultra', label: 'Modo Ultra', desc: 'Exprés de 2 años' },
                { id: 'sin_reglas', label: 'Sin Reglas', desc: 'Stats 99 & Sandbox' },
              ].map(m => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => {
                    sound.playClick();
                    setGameMode(m.id);
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    gameMode === m.id
                      ? 'border-[#22E748] bg-[#14261b] text-white'
                      : 'border-white/10 bg-[#0e1712] text-gray-400 hover:border-white/20'
                  }`}
                >
                  <span className="text-xs font-black block text-white">{m.label}</span>
                  <span className="text-[10px] text-gray-400 block">{m.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Dificultad */}
          <div>
            <label className="text-xs font-black uppercase text-gray-300 block mb-1.5">
              Dificultad
            </label>
            <div className="grid grid-cols-3 gap-2">
              {Object.values(DIFFICULTIES).map(d => (
                <button
                  type="button"
                  key={d.id}
                  onClick={() => { sound.playClick(); setDifficulty(d.id); }}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    difficulty === d.id
                      ? d.id === 'leyenda' ? 'border-[#F6B40E] bg-[#F6B40E]/10' : 'border-[#22E748] bg-[#14261b]'
                      : 'border-white/10 bg-[#0e1712] hover:border-white/20'
                  }`}
                  aria-pressed={difficulty === d.id}
                >
                  <span className="text-xs font-black block text-white">{d.icon} {d.label}</span>
                  <span className="text-[10px] text-gray-400 block leading-snug mt-0.5">{d.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Posición en Cancha */}
          <div>
            <label className="text-xs font-black uppercase text-gray-300 block mb-1.5">
              Puesto en Cancha
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { id: 'delantero', num: '9', title: 'Delantero', sub: 'Goleador de área' },
                { id: 'enganche', num: '10', title: 'Enganche', sub: 'Visión y pegada' },
                { id: 'defensor', num: '2', title: 'Defensor', sub: 'Marca y cruces' },
                { id: 'arquero', num: '1', title: 'Arquero', sub: 'Vallas invictas' },
              ].map(p => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => handlePositionChange(p.id)}
                  className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                    position === p.id
                      ? 'border-[#22E748] bg-[#14261b] ring-1 ring-[#22E748]'
                      : 'border-white/10 bg-[#0e1712] hover:border-white/20'
                  }`}
                >
                  <span className="text-2xl font-black text-white font-mono block">
                    {p.num}
                  </span>
                  <span className="text-xs font-black text-white block mt-0.5">
                    {p.title}
                  </span>
                  <span className="text-[10px] text-gray-400 block">{p.sub}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Estilo y Arquetipo */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-black uppercase text-gray-300 block mb-1.5">
                Clase de Jugador (Finales)
              </label>
              <select
                value={playstyle}
                onChange={(e) => setPlaystyle(e.target.value)}
                className="w-full bg-[#121c16] border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#22E748]"
              >
                <option value="habilidoso">⚡ Habilidoso (Timing y puntería)</option>
                <option value="cabulero">🎲 Cabulero (Azar y Cábalas)</option>
                <option value="mixto">⚖️ Mixto (Balanceado)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-black uppercase text-gray-300 block mb-1.5">
                Arquetipo Inicial
              </label>
              <select
                value={archetype}
                onChange={(e) => setArchetype(e.target.value)}
                className="w-full bg-[#121c16] border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#22E748]"
              >
                <option value="normal">👦 De las Inferiores (Normal)</option>
                <option value="pibe_maravilla">⭐ Pibe Maravilla (+8 Stats)</option>
                {isLegacyUnlocked(legacyState, 'el_heredero') && (
                  <option value="el_heredero">👑 El Heredero (+$50k y +10 Fama)</option>
                )}
                {isLegacyUnlocked(legacyState, 'pelota_parada') && (
                  <option value="pelota_parada">🎯 Especialista en Pelota Parada</option>
                )}
                {isLegacyUnlocked(legacyState, 'portero_libero') && position === 'arquero' && (
                  <option value="portero_libero">🧤 Portero Líbero (+8 Salida)</option>
                )}
              </select>
            </div>
          </div>

          {/* Nacionalidad */}
          <div>
            <label className="text-xs font-black uppercase text-gray-300 block mb-1.5">
              Nacionalidad
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 max-h-36 overflow-y-auto pr-1">
              {COUNTRIES.map(c => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => {
                    sound.playClick();
                    setCountry(c.id);
                  }}
                  className={`py-2 px-2 rounded-xl border text-xs font-bold flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                    country === c.id
                      ? 'border-[#22E748] bg-[#14261b] text-white shadow-sm'
                      : 'border-white/10 bg-[#0e1712] text-gray-400 hover:border-white/20'
                  }`}
                >
                  <Flag code={c.id} size={12} title={c.name} />
                  <span className="truncate">{c.name}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              Selección de {selectedCountryObj?.name}: nivel <strong className="text-white font-mono">{ntOvr}</strong> · Mínimo para debutar de pibe (16 años):{' '}
              <strong className="text-[#F6B40E] font-mono">~{ntReq} OVR</strong>
              {ntOvr >= 80 ? ' (muy exigente para juveniles)' : ntOvr <= 73 ? ' (más accesible para jóvenes)' : ''}
            </p>
          </div>

          {/* Liga y Club de Debut */}
          <div className="space-y-3 pt-2 border-t border-white/10">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-black uppercase text-gray-300 block mb-1.5">
                  Liga de Inicio
                </label>
                <select
                  value={effectiveLeagueId}
                  disabled={Boolean(parentClub)}
                  onChange={(e) => handleLeagueChange(e.target.value)}
                  className="w-full bg-[#121c16] border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#22E748] disabled:opacity-60"
                >
                  {LEAGUES.filter(l => l.startingAllowed || l.id === effectiveLeagueId).map(l => (
                    <option key={l.id} value={l.id}>{l.name} · {l.countryName}{l.secondTier ? ' (2ª división)' : ''}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-black uppercase text-gray-300 block mb-1.5">
                  Club donde Debutás
                </label>
                <select
                  value={selectedClub?.id ?? selectedClubId}
                  disabled={Boolean(parentClub || fixedClub)}
                  onChange={(e) => setSelectedClubId(Number(e.target.value))}
                  className="w-full bg-[#121c16] border border-white/10 rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#22E748] disabled:opacity-60"
                >
                  {(selectedClub && !availableClubs.some(c => c.id === selectedClub.id) ? [selectedClub, ...availableClubs] : availableClubs).map(c => (
                    <option key={c.id} value={c.id}>{c.name} · nivel {c.reputation}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Challenges and modifiers */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="text-xs font-black uppercase text-gray-300">Desafío (opcional)</label>
                {weeklyPreset && (
                  <button
                    type="button"
                    onClick={applyWeeklyPreset}
                    className="px-2.5 py-1 rounded-lg bg-[#22E748]/15 hover:bg-[#22E748]/25 border border-[#22E748]/40 text-[10.5px] font-black text-[#22E748] cursor-pointer transition-all"
                    title={`Carga el reto fijo de la semana (${weeklyPreset.clubName} · ${weeklyPreset.position})`}
                  >
                    📅 Reto de la Semana ({weeklyPreset.code})
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => { sound.playClick(); setChallenge(null); }}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${!challenge ? 'border-[#22E748] bg-[#14261b]' : 'border-white/10 bg-[#0e1712] hover:border-white/20'}`}
                  aria-pressed={!challenge}
                >
                  <span className="text-xs font-black block text-white">🎯 Carrera libre</span>
                  <span className="text-[10px] text-gray-400 block leading-snug mt-0.5">Elegís tu club y tus metas.</span>
                </button>
                {visibleChallenges.map(c => {
                  const clubAvailable = !c.fixedClub || (!parentClub && Boolean(challengeStartClub(c.id, effectiveLeagueId)));
                  return (
                    <button
                      type="button"
                      key={c.id}
                      disabled={!clubAvailable}
                      onClick={() => { sound.playClick(); setChallenge(c.id); }}
                      className={`p-2.5 rounded-xl border text-left transition-all ${!clubAvailable ? 'opacity-40 cursor-not-allowed border-white/5' : challenge === c.id ? 'border-[#F6B40E] bg-[#F6B40E]/10 cursor-pointer' : 'border-white/10 bg-[#0e1712] hover:border-white/20 cursor-pointer'}`}
                      aria-pressed={challenge === c.id}
                      title={clubAvailable ? c.desc : (parentClub ? 'No disponible cuando heredás el club familiar' : 'Este país no tiene segunda división en el juego')}
                    >
                      <span className="text-xs font-black block text-white">{c.icon} {c.title}</span>
                      <span className="text-[10px] text-gray-400 block leading-snug mt-0.5">{clubAvailable ? c.desc : 'No disponible para este inicio.'}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {visibleModifiers.map(m => (
                  <button
                    type="button"
                    key={m.id}
                    onClick={() => { sound.playClick(); toggleModifier(m.id); }}
                    className={`px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${modifiers.includes(m.id) ? 'border-red-400 bg-red-500/10' : 'border-white/10 bg-[#0e1712] hover:border-white/20'}`}
                    aria-pressed={modifiers.includes(m.id)}
                  >
                    <span className="text-xs font-black text-white">{modifiers.includes(m.id) ? '☑' : '☐'} {m.icon} {m.title}</span>
                    <span className="text-[10px] text-gray-400 block leading-snug">{m.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Club preview badge */}
            {selectedClub && (
              <div className="bg-[#0e1712] border border-white/5 rounded-xl p-3 flex items-start gap-3">
                <ClubShield club={selectedClub} size={42} />
                <div className="text-xs min-w-0 space-y-0.5">
                  <span className="font-black text-white block">{selectedClub.name}</span>
                  <span className="text-gray-400 block">{selectedClub.city} · {selectedClub.stadium}</span>
                  <span className="text-gray-400 block font-mono text-[11px]">
                    Nivel {selectedClub.level} · Prestigio histórico {selectedClub.prestige}
                  </span>
                  {selectedClub.profile && <span className="text-gray-300 italic block">{selectedClub.profile}</span>}
                  {playingTimeHint && (
                    <span
                      className={`block font-semibold ${
                        playingTimeHint.tier === 'starter'
                          ? 'text-emerald-300'
                          : playingTimeHint.tier === 'rotation'
                            ? 'text-amber-300'
                            : 'text-red-300'
                      }`}
                    >
                      {playingTimeHint.tier === 'starter' ? '✅' : playingTimeHint.tier === 'rotation' ? '⚠️' : '🪑'}{' '}
                      Tu OVR inicial (~{previewOverall}) vs club nivel {selectedClub.reputation}: {playingTimeHint.label}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Submit */}
          <div className="pt-4 flex items-center space-x-3">
            {onClose && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onClose();
                }}
                className="w-1/3 py-4 bg-white/5 hover:bg-white/10 text-gray-300 font-bold text-sm rounded-2xl transition-all cursor-pointer text-center"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              className={`${onClose ? 'w-2/3' : 'w-full'} py-4 bg-gradient-to-r from-[#22E748] to-[#16a34a] text-black font-black text-base rounded-2xl shadow-xl hover:brightness-110 active:scale-98 transition-all cursor-pointer flex items-center justify-center space-x-2`}
            >
              <span>¡Comenzar Mi Carrera Profesional! ➔</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
