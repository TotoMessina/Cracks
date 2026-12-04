import React, { useState, useMemo } from 'react';
import ClubShield from './ClubShield';
import Flag from './Flag';
import { CLUBS, LEAGUES, getLeague, findClub } from '../data/clubs';
import { marketRating } from '../game/career';
import { getAgent } from '../game/agents';
import { Globe, Search, X } from 'lucide-react';

export default function WorldAtlasModal({ player, onClose }) {
  const [selectedLeague, setSelectedLeague] = useState(() => player?.currentClub?.league || LEAGUES[0]?.id);
  const [query, setQuery] = useState('');

  const rating = player ? marketRating(player) : 70;
  const agent = player ? getAgent(player) : null;
  const homeContinent = player?.currentClub ? getLeague(player.currentClub.league).continent : null;
  const fameBoost = (player?.fame || 0) / 10;

  const isInRange = (club) => {
    if (!player || !agent || club.id === player.currentClub?.id) return false;
    if ((player.currentClub?.rivals || []).includes(club.id)) return false;
    const lg = getLeague(club.league);
    if (lg.salaryMult >= 1.8 && rating < agent.richLevel) return false;
    if (lg.continent !== homeContinent && rating < agent.abroadLevel) return false;
    const maxRep = rating + 10 + fameBoost + agent.reach;
    const minRep = Math.min(player.currentClub.reputation - 6, rating - 8);
    return club.reputation <= maxRep && club.reputation >= minRep;
  };

  const leagueInfo = getLeague(selectedLeague);
  const trimmed = query.trim().toLowerCase();

  const visibleClubs = useMemo(() => {
    const list = trimmed
      ? CLUBS.filter(c =>
        c.name.toLowerCase().includes(trimmed)
        || (c.city || '').toLowerCase().includes(trimmed)
        || (c.stadium || '').toLowerCase().includes(trimmed)
      )
      : CLUBS.filter(c => c.league === selectedLeague);
    return [...list].sort((a, b) => b.reputation - a.reputation);
  }, [selectedLeague, trimmed]);

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 z-50 animate-fadeIn">
      <div className="bg-[#0a120e] border border-[#22E748]/40 rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-white/10 bg-black/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#22E748]/10 border border-[#22E748]/30 grid place-items-center text-[#22E748] shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-white truncate">Atlas del Mundo · {LEAGUES.length} Ligas · {CLUBS.length} Clubes</h2>
              <p className="text-[11px] text-gray-400 truncate">
                Explorá estadios, clásicos, ascensos reales y qué clubes están en tu radar actual ({player ? `Nivel mercado ${rating}` : 'Vista global'}).
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search + League selector */}
        <div className="p-3 sm:p-4 border-b border-white/10 bg-black/20 space-y-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar club, ciudad o estadio entre los 389 equipos..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-black/50 border border-white/10 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none focus:border-[#22E748]"
            />
          </div>

          {!trimmed && (
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {LEAGUES.map(lg => {
                const active = lg.id === selectedLeague;
                const count = CLUBS.filter(c => c.league === lg.id).length;
                return (
                  <button
                    key={lg.id}
                    onClick={() => setSelectedLeague(lg.id)}
                    className={`shrink-0 px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                      active ? 'bg-[#22E748] text-black border-[#22E748]' : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {lg.country && <Flag code={lg.country} size={11} />}
                    <span>{lg.short}</span>
                    <span className={`font-mono text-[10px] ${active ? 'text-black/70' : 'text-gray-500'}`}>({count})</span>
                  </button>
                );
              })}
            </div>
          )}

          {!trimmed && leagueInfo && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
              <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-gray-200 font-bold">{leagueInfo.name}</span>
              <span>💰 Sueldos ×{leagueInfo.salaryMult}</span>
              <span>🥇 {leagueInfo.cup}</span>
              <span>🌎 {leagueInfo.continentalCup?.main || 'Sin copa'}</span>
              {leagueInfo.secondTier && <span className="text-sky-300">⬆️ Segunda división</span>}
            </div>
          )}
        </div>

        {/* Clubs grid */}
        <div className="p-3 sm:p-4 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {visibleClubs.length === 0 ? (
            <p className="md:col-span-2 text-center text-sm text-gray-400 py-8">No se encontraron clubes con ese filtro.</p>
          ) : (
            visibleClubs.map((club, idx) => {
              const isMine = player?.currentClub?.id === club.id;
              const diff = club.reputation - club.baseReputation;
              const radar = isInRange(club);
              const rivalNames = (club.rivals || []).slice(0, 2).map(id => findClub(id)?.shortName).filter(Boolean);
              const clubLeague = getLeague(club.league);

              return (
                <div
                  key={club.id}
                  className={`p-3 rounded-2xl border flex items-center gap-3 ${
                    isMine
                      ? 'border-[#22E748]/60 bg-[#22E748]/10'
                      : radar
                      ? 'border-sky-500/40 bg-sky-950/15'
                      : 'border-white/10 bg-[#0d1611]'
                  }`}
                >
                  <span className="text-[10px] font-mono text-gray-500 w-5 text-right shrink-0">#{idx + 1}</span>
                  <ClubShield club={club} size={36} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs sm:text-sm font-black text-white truncate">{club.name}</span>
                      {isMine && <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-[#22E748] text-black">Tu club</span>}
                      {radar && <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">En tu radar</span>}
                    </div>
                    <p className="text-[10px] text-gray-400 truncate">
                      {trimmed ? `${clubLeague.short} · ` : ''}{club.stadium || 'Estadio'} · {club.city}
                    </p>
                    {rivalNames.length > 0 && (
                      <p className="text-[10px] text-red-300/80 truncate">🔥 Clásico: {rivalNames.join(', ')}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-sm font-black font-mono text-white block">{club.reputation}</span>
                    {diff !== 0 ? (
                      <span className={`text-[10px] font-mono font-bold ${diff > 0 ? 'text-[#22E748]' : 'text-red-400'}`}>
                        {diff > 0 ? `▲+${diff}` : `▼${diff}`}
                      </span>
                    ) : (
                      <span className="text-[9px] text-gray-500 uppercase">Nivel</span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
