import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AGENTS, AGENT_DIRECTIVES, getAgent, getAgentDirective, canChangeAgent } from '../game/agents';
import { AGENT_SEARCH_PRIORITIES, agentSearchLabel, getAgentSearch } from '../game/agents';
import { CLUBS, LEAGUES, getLeague } from '../data/clubs';
import { hasModifier } from '../game/challenges';
import { canRequestTransfer, discountedClause, getPlayerOverall } from '../game/career';
import { getClubSchemeFit } from '../game/coach';
import { sound } from '../utils/audio';

const searchField = 'w-full rounded-lg border border-white/15 bg-[#0e1712] px-2.5 py-1.5 text-xs text-white disabled:opacity-60';
const normalizeSearchText = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function AgentSearchForm({ player, onSave }) {
  const saved = getAgentSearch(player);
  const [scope, setScope] = useState(saved?.clubId ? 'club' : saved?.leagueId ? 'league' : 'any');
  const [clubId, setClubId] = useState(saved?.clubId || '');
  const [leagueId, setLeagueId] = useState(saved?.leagueId || '');
  const [priority, setPriority] = useState(saved?.priority || '');
  const [query, setQuery] = useState('');
  const marketOpen = Boolean(player.pendingOffers?.length);
  const phrase = normalizeSearchText(query.trim());
  const clubs = scope === 'club' ? CLUBS.filter(club => club.id !== player.currentClub?.id
    && (club.id === clubId || normalizeSearchText(club.name).includes(phrase))) : [];
  const incomplete = (scope === 'club' && !clubId) || (scope === 'league' && !leagueId);
  const canSave = !incomplete && (scope !== 'any' || priority);

  return (
    <form className="pt-2 border-t border-white/10 space-y-2" aria-label="Encargo para el próximo mercado" onSubmit={event => {
      event.preventDefault();
      if (canSave) onSave({ clubId: scope === 'club' ? clubId : null, leagueId: scope === 'league' ? leagueId : null, priority });
    }}>
      <div>
        <h3 className="text-[10px] font-black uppercase tracking-widest text-sky-300">Encargo para el próximo mercado</h3>
        {saved && <p className="text-xs text-white">{agentSearchLabel(saved)}</p>}
        {marketOpen && <p className="text-[11px] text-gray-400">Ya hay ofertas en esta ventana. El cambio se aplica en la próxima.</p>}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-[11px] text-gray-300">Destino
          <select className={searchField} value={scope} onChange={event => setScope(event.target.value)}>
            <option value="any">Cualquier destino</option>
            <option value="club">Un club puntual</option>
            <option value="league">Una liga</option>
          </select>
        </label>
        <label className="space-y-1 text-[11px] text-gray-300">Prioridad
          <select className={searchField} value={priority} onChange={event => setPriority(event.target.value)}>
            <option value="">Sin prioridad adicional</option>
            {Object.entries(AGENT_SEARCH_PRIORITIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      {scope === 'league' && (
        <label className="block space-y-1 text-[11px] text-gray-300">Liga
          <select className={searchField} value={leagueId} onChange={event => setLeagueId(event.target.value)}>
            <option value="">Elegí una liga</option>
            {LEAGUES.map(league => <option key={league.id} value={league.id}>{league.short}</option>)}
          </select>
        </label>
      )}
      {scope === 'club' && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="space-y-1 text-[11px] text-gray-300">Buscar por nombre
            <input className={searchField} type="search" placeholder="Ej. River" value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          <label className="space-y-1 text-[11px] text-gray-300">Club
            <select className={searchField} value={clubId} onChange={event => setClubId(Number(event.target.value) || '')}>
              <option value="">Elegí un club</option>
              {clubs.map(club => <option key={club.id} value={club.id}>{club.name} · {getLeague(club.league).short}</option>)}
            </select>
          </label>
        </div>
      )}
      {scope === 'club' && clubId && (() => {
        const targetClub = CLUBS.find(c => c.id === clubId);
        if (!targetClub) return null;
        const sf = getClubSchemeFit(player, targetClub);
        const ovr = getPlayerOverall(player);
        const blockedByScheme = sf.fit === -1 && ovr < targetClub.reputation + 5;
        return (
          <div className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
            sf.fit > 0
              ? 'bg-emerald-950/50 border-emerald-500/35 text-emerald-200'
              : sf.fit < 0
                ? 'bg-amber-950/60 border-amber-500/45 text-amber-200'
                : 'bg-white/5 border-white/10 text-gray-300'
          }`}>
            <strong>Esquema de {targetClub.shortName}:</strong> {sf.scheme} ({sf.tag}) · {sf.reason}
            {blockedByScheme && ' · Difícil que te fichen salvo superar por +5 el nivel del club.'}
          </div>
        );
      })()}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!canSave} className="rounded-lg bg-sky-300 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 disabled:opacity-50">Guardar encargo</button>
        {saved && <button type="button" className="rounded-lg bg-white/10 px-2.5 py-1.5 text-[11px] font-bold text-white" onClick={() => {
          setScope('any'); setClubId(''); setLeagueId(''); setPriority(''); setQuery(''); onSave(null);
        }}>Quitar encargo</button>}
      </div>
      {player.lastAgentSearchReport && (
        <p className="text-[11px] text-gray-300" role="status">Último mercado · {player.lastAgentSearchReport.label}. {player.lastAgentSearchReport.text}</p>
      )}
    </form>
  );
}

/** Pick who negotiates for you, reverse-scouting directive, and transfer request. */
export default function AgentModal({ player, onChoose, onSetDirective, onSetSearch, onRequestTransfer, onClose }) {
  const soloMode = hasModifier(player, 'solo_agent');
  const current = getAgent(player);
  const canChange = canChangeAgent(player);
  const midSeason = Boolean(player.seasonInProgress?.results?.length);
  const currentDirective = getAgentDirective(player);
  const hasPastClub = (player.clubHistory || []).some(h => h.clubId !== player.currentClub?.id && !h.leftAsRival);
  const canAskTransfer = canRequestTransfer(player);

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 z-50 animate-fadeIn" role="dialog" aria-modal="true" aria-label="Tu representante" onClick={onClose}>
      <div className="sheet animate-slideUp space-y-3" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-[#22E748]">Tu representante</span>
            <h2 className="text-lg font-black text-white leading-tight">{soloMode ? '🤝 Sin representante' : `${current.icon} ${current.name}`}</h2>
            <p className="text-[11px] text-gray-400">
              {soloMode
                ? 'Modificador activo: 0% de comisión en sueldo y primas, pero no recibís ofertas del extranjero.'
                : `Se lleva el ${Math.round(current.commission * 100)}% de tu sueldo, primas y primas por firma.${!canChange ? ' Ya cambiaste de representante esta temporada (o la temporada está en juego).' : ''}`}
            </p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 cursor-pointer" aria-label="Cerrar"><X className="w-4 h-4" /></button>
        </div>

        <div className="space-y-2">
          {Object.values(AGENTS).map(a => {
            const active = a.id === current.id;
            return (
              <button
                key={a.id}
                disabled={active || !canChange}
                onClick={() => { sound.playClick(); onChoose(a.id); }}
                className={`w-full text-left p-3 rounded-xl border transition-all ${
                  active ? 'border-[#22E748] bg-[#14261b]' : canChange ? 'border-white/10 bg-[#0e1712] hover:border-white/30 cursor-pointer' : 'border-white/5 bg-black/20 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-black text-white">{a.icon} {a.short}</span>
                  <span className={`text-xs font-mono font-black ${a.commission >= 0.15 ? 'text-red-300' : a.commission >= 0.1 ? 'text-amber-300' : 'text-[#22E748]'}`}>
                    {Math.round(a.commission * 100)}% comisión
                  </span>
                </div>
                <span className="text-[11px] text-gray-400 block">{a.name}</span>
                <span className="text-[11px] text-gray-300 block mt-1 leading-snug">{a.desc}</span>
                {active && <span className="text-[10px] font-black uppercase text-[#22E748] block mt-1">Es tu representante</span>}
              </button>
            );
          })}
        </div>

        {onSetDirective && (
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-sky-300">Directiva de búsqueda</span>
              <span className="text-[10px] text-gray-400">{midSeason ? 'Solo entre temporadas' : currentDirective.label}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {Object.values(AGENT_DIRECTIVES).map(d => {
                const active = d.id === currentDirective.id;
                const lockedHome = d.id === 'homecoming' && !hasPastClub;
                const disabled = active || midSeason || lockedHome;
                return (
                  <button
                    key={d.id}
                    type="button"
                    disabled={disabled}
                    title={lockedHome ? 'Necesitás haber jugado en otro club antes' : d.desc}
                    onClick={() => onSetDirective(d.id)}
                    className={`p-2 rounded-xl border text-left transition-all ${
                      active
                        ? 'border-sky-400 bg-sky-950/40 text-white'
                        : disabled
                        ? 'border-white/5 bg-black/20 text-gray-500 opacity-60'
                        : 'border-white/10 bg-[#0e1712] text-gray-200 hover:border-white/30 cursor-pointer'
                    }`}
                  >
                    <span className="text-xs font-black block">{d.icon} {d.label}</span>
                    <span className="text-[10px] text-gray-400 leading-snug block mt-0.5">{lockedHome ? 'Jugá en otro club primero' : d.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {onSetSearch && !soloMode && <AgentSearchForm player={player} onSave={onSetSearch} />}

        {onRequestTransfer && (player.contract?.yearsLeft ?? 0) > 0 && !player.loan && (
          <div className="pt-2 border-t border-white/10">
            {player.precontract ? (
              <p className="text-[11px] text-amber-300 font-bold">
                📝 Ya firmaste precontrato con {player.precontract.club.name} para el final de esta temporada.
              </p>
            ) : player.flags?.transferRequested ? (
              <p className="text-[11px] text-emerald-300 font-bold">
                🏷️ Ya pediste el pase: tu club bajó la cláusula para negociar tu salida.
              </p>
            ) : (
              <button
                type="button"
                disabled={!canAskTransfer}
                onClick={onRequestTransfer}
                className={`w-full p-2.5 rounded-xl border text-left transition-all ${
                  canAskTransfer
                    ? 'border-amber-500/40 bg-amber-950/25 hover:border-amber-400 cursor-pointer'
                    : 'border-white/5 bg-black/20 opacity-60'
                }`}
              >
                <span className="text-xs font-black text-amber-300 block">🏷️ Pedir pase (forzar salida ahora)</span>
                <span className="text-[10px] text-gray-300 block mt-0.5">
                  Te quedan {player.contract.yearsLeft} {player.contract.yearsLeft === 1 ? 'año' : 'años'} de contrato. Pedir el pase baja la relación con el DT (-15) e idolatría (-8), pero rebaja tu cláusula a ${discountedClause(player.contract).toLocaleString('es-AR')} y trae ofertas reales.
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
