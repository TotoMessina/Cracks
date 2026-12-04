import React, { useState } from 'react';
import Flag from './Flag';
import { findClub, getCountryById } from '../data/clubs';
import { getPlayerOverall } from '../game/career';

const POS = { delantero: 'DEL', enganche: 'ENG', defensor: 'DEF', arquero: 'ARQ' };
const POS_NAME = { delantero: 'Delantero', enganche: 'Enganche', defensor: 'Defensor', arquero: 'Arquero' };

function perGame(total, matches) {
  if (!matches) return '0.00';
  return (total / matches).toFixed(2);
}

function CompareRow({ label, mine, theirs, suffix = '' }) {
  const diff = mine - theirs;
  const mineColor = diff > 0 ? 'text-[#22E748]' : diff < 0 ? 'text-gray-300' : 'text-white';
  const theirColor = diff < 0 ? 'text-amber-300' : diff > 0 ? 'text-gray-300' : 'text-white';
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1 border-b border-white/5 last:border-b-0 text-xs">
      <span className={`font-mono font-black text-right ${mineColor}`}>{mine}{suffix}</span>
      <span className="text-[10px] uppercase font-bold text-gray-400 text-center min-w-[78px]">{label}</span>
      <span className={`font-mono font-black text-left ${theirColor}`}>{theirs}{suffix}</span>
    </div>
  );
}

/** Season ranking (Balón de Oro, Botín de Oro...) with you highlighted. */
export function AwardRanking({ title, icon, rank, statLabel, statKey }) {
  if (!rank?.top?.length) return null;
  const rows = [...rank.top.slice(0, 5)];
  const youInTop = rows.some(r => r.isPlayer);
  return (
    <div className="p-3 rounded-xl bg-black/30 border border-white/5">
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-[10px] font-black uppercase text-amber-300">{icon} {title}</span>
        <span className="text-[10px] font-mono text-gray-400">Vos: {rank.playerPos}°</span>
      </div>
      <ol className="space-y-1">
        {rows.map(r => (
          <li key={`${r.pos}-${r.name}`} className={`text-xs px-1.5 py-0.5 rounded ${r.isPlayer ? 'bg-[#22E748]/15 text-white font-black' : r.nemesis ? 'text-red-300 font-bold' : 'text-gray-300'}`}>
            <div className="flex items-center gap-2">
              <span className="font-mono text-gray-500 w-4 text-right">{r.pos}</span>
              <Flag code={r.country} size={10} title={getCountryById(r.country).name} />
              <span className="flex-1 truncate">{r.isPlayer ? `${r.name} (vos)` : r.name}{r.nemesis ? ' 😤' : ''}</span>
              <span className="font-mono text-gray-400 truncate max-w-[30%] hidden sm:inline">{r.clubName}</span>
              {statKey
                ? <span className="font-mono font-bold w-8 text-right">{r[statKey] ?? 0}</span>
                : r.points != null && <span className="font-mono font-bold text-amber-300 w-10 text-right">{r.points}p</span>}
            </div>
            {!statKey && r.meritTag && (
              <div className="text-[10px] text-amber-200/80 pl-7 font-normal truncate">{r.meritTag}</div>
            )}
          </li>
        ))}
        {!youInTop && (
          <li className="flex items-center gap-2 text-xs px-1.5 py-0.5 rounded bg-[#22E748]/10 text-white font-black mt-1">
            <span className="font-mono text-gray-500 w-4 text-right">{rank.playerPos}</span>
            <span className="flex-1">Vos</span>
          </li>
        )}
      </ol>
      {statLabel && <span className="text-[10px] text-gray-500 block mt-1">{statLabel}</span>}
    </div>
  );
}

/** Your generation: the nemesis, full stats, clubmates, and head-to-head comparison vs you. */
export default function RivalsPanel({ player }) {
  const allRivals = player.rivals || [];
  const rivals = allRivals.filter(r => !r.retired || r.ballons > 0 || r.nemesis);
  const [filter, setFilter] = useState('all'); // 'all' | 'teammates' | 'pos' | 'ballon'
  const [selectedId, setSelectedId] = useState(null);

  if (!rivals.length) return null;

  const myOvr = getPlayerOverall(player);
  const myClubId = player.currentClub?.id;
  const nemesis = allRivals.find(r => r.nemesis);
  const myBallons = (player.awards || []).filter(a => a.name.startsWith('Balón de Oro')).length;
  const myBoots = (player.awards || []).filter(a => a.name.startsWith('Botín de Oro')).length;
  const duel = player.nemesisDuel || { wins: 0, losses: 0 };

  const statOf = (r) => (r.position === 'arquero' || r.position === 'defensor')
    ? `${r.totalCleanSheets || 0} VI`
    : r.position === 'enganche' ? `${r.totalAssists || 0} A` : `${r.totalGoals || 0} G`;

  const clubMap = new Map();
  rivals.filter(r => !r.retired && r.clubId).forEach(r => {
    const list = clubMap.get(r.clubId) || [];
    list.push(r.name);
    clubMap.set(r.clubId, list);
  });

  const sortedAll = [...rivals].sort((a, b) => (b.ballons - a.ballons) || (b.ovr - a.ovr) || ((b.totalGoals + b.totalAssists + b.totalCleanSheets) - (a.totalGoals + a.totalAssists + a.totalCleanSheets)));
  const filtered = sortedAll.filter(r => {
    if (filter === 'teammates') return !r.retired && r.clubId === myClubId;
    if (filter === 'pos') return r.position === player.position;
    if (filter === 'ballon') return r.ballons > 0 || r.ovr >= 85;
    return true;
  });

  const selected = rivals.find(r => r.id === selectedId) || nemesis || sortedAll[0];
  const selClub = selected?.clubId ? findClub(selected.clubId) : null;
  const selWithYou = Boolean(selected && !selected.retired && selected.clubId === myClubId);
  const selClubPeers = selected?.clubId ? (clubMap.get(selected.clubId) || []).filter(n => n !== selected.name) : [];

  const nemClub = nemesis ? findClub(nemesis.clubId) : null;
  const nemInArchRival = Boolean(nemesis && (player.currentClub?.rivals || []).includes(nemesis.clubId));
  const nemWithYou = Boolean(nemesis && !nemesis.retired && nemesis.clubId === myClubId);
  const nemSameLeague = Boolean(nemClub && nemClub.league === player.currentClub?.league && nemClub.id !== myClubId);
  const recentPress = [...(player.pressFeed || [])].slice(-3).reverse();

  return (
    <div className="bg-black/40 border border-white/10 rounded-2xl p-4 sm:p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-black uppercase tracking-wider text-[#22E748]">Tu generación</h3>
        <span className="text-[10px] font-mono text-gray-400">
          Tocá un rival para compararlo mano a mano
        </span>
      </div>

      {nemesis && (
        <div className="p-3 rounded-xl border border-red-500/40 bg-red-950/20">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[10px] font-black uppercase text-red-300">😤 Tu némesis</span>
            {nemWithYou ? (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-[#22E748]/20 text-[#22E748] border border-[#22E748]/40">🤝 Compañero en {nemClub?.shortName || nemClub?.name}</span>
            ) : nemInArchRival ? (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-red-600/30 text-red-200 border border-red-500/50">💣 En tu clásico rival</span>
            ) : nemSameLeague ? (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-500/40">⚔️ Misma liga (duelo directo)</span>
            ) : null}
          </div>
          <div className="flex items-center gap-2 mt-1">
            <Flag code={nemesis.country} size={14} />
            <span className="text-base font-black text-white">{nemesis.name}</span>
            <span className="text-[10px] text-gray-400 font-mono">{POS[nemesis.position]} · {nemesis.age} años · nivel {nemesis.ovr}{nemesis.retired ? ' · retirado' : ''}</span>
          </div>
          <p className="text-xs text-gray-300 mt-1">
            {nemClub?.name || '—'} · {nemesis.totalMatches || 0} PJ · {statOf(nemesis)} · {nemesis.titles} {nemesis.titles === 1 ? 'título' : 'títulos'} · 🌕 {nemesis.ballons} {nemesis.ballons === 1 ? 'Balón de Oro' : 'Balones de Oro'}
          </p>
          <p className="text-xs font-bold mt-1.5">
            <span className="text-[#22E748]">Vos {myBallons} {myBallons === 1 ? 'Balón' : 'Balones'}</span>
            <span className="text-gray-500"> · </span>
            <span className="text-gray-300">
              En la votación quedaste por encima {duel.wins} {duel.wins === 1 ? 'vez' : 'veces'} y por debajo {duel.losses} {duel.losses === 1 ? 'vez' : 'veces'}
            </span>
          </p>
        </div>
      )}

      {/* Cara a Cara comparison vs selected rival */}
      {selected && (
        <div className="p-3.5 rounded-xl bg-[#0b1510] border border-[#22E748]/30 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div>
              <span className="text-[10px] font-black uppercase text-[#22E748] block">⚖️ Cara a Cara vs Vos</span>
              <p className="text-xs font-black text-white">
                {player.name} ({myOvr}) vs {selected.name} ({selected.ovr})
              </p>
            </div>
            <div className="flex flex-wrap gap-1">
              {selWithYou && (
                <span className="text-[9.5px] font-black px-2 py-0.5 rounded-full bg-[#22E748]/15 text-[#22E748] border border-[#22E748]/40">
                  🤝 Compañero en {selClub?.shortName || selClub?.name}
                </span>
              )}
              {selClubPeers.length > 0 && (
                <span className="text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-500/30">
                  🔗 Juega con {selClubPeers[0]}{selClubPeers.length > 1 ? ` +${selClubPeers.length - 1}` : ''}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[10px] font-black uppercase text-gray-400">
            <span className="text-right text-[#22E748] truncate">{player.name} · {POS[player.position]}</span>
            <span className="text-center">Stat</span>
            <span className="text-left text-amber-300 truncate">{POS[selected.position]} · {selClub?.shortName || '—'}</span>
          </div>

          <div>
            <CompareRow label="OVR actual" mine={myOvr} theirs={selected.ovr} />
            <CompareRow label="Edad" mine={player.age} theirs={selected.age} suffix="a" />
            <CompareRow label="Partidos" mine={player.totalMatches || 0} theirs={selected.totalMatches || 0} />
            <CompareRow label="Goles" mine={player.totalGoals || 0} theirs={selected.totalGoals || 0} />
            <CompareRow label="Asistencias" mine={player.totalAssists || 0} theirs={selected.totalAssists || 0} />
            <CompareRow label="Vallas inv." mine={player.totalCleanSheets || 0} theirs={selected.totalCleanSheets || 0} />
            <CompareRow label="Títulos" mine={(player.trophies || []).length} theirs={selected.titles || 0} />
            <CompareRow label="Balón de Oro" mine={myBallons} theirs={selected.ballons || 0} />
            <CompareRow label="Botín de Oro" mine={myBoots} theirs={selected.boots || 0} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-gray-400 pt-1">
            <span>
              Prom.: vos <strong className="text-white font-mono">{perGame(player.position === 'arquero' || player.position === 'defensor' ? (player.totalCleanSheets || 0) : (player.totalGoals || 0), player.totalMatches)}</strong>/PJ · rival{' '}
              <strong className="text-white font-mono">{perGame(selected.position === 'arquero' || selected.position === 'defensor' ? (selected.totalCleanSheets || 0) : (selected.totalGoals || 0), selected.totalMatches)}</strong>/PJ
            </span>
            <span>
              {POS_NAME[selected.position]} · Pico {selected.peakOvr || selected.ovr} OVR
              {selected.lastSeason ? ` · Última temp: ${selected.lastSeason.matches} PJ, ${selected.position === 'arquero' || selected.position === 'defensor' ? `${selected.lastSeason.cleanSheets} VI` : `${selected.lastSeason.goals}G/${selected.lastSeason.assists}A`}` : ''}
            </span>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'all', label: `Todos (${rivals.length})` },
          { id: 'teammates', label: `Tu club (${rivals.filter(r => !r.retired && r.clubId === myClubId).length})` },
          { id: 'pos', label: `Tu puesto (${POS[player.position]})` },
          { id: 'ballon', label: 'Élite / Balón' },
        ].map(f => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-black cursor-pointer transition-all border ${
              filter === f.id
                ? 'bg-[#22E748]/15 border-[#22E748] text-white'
                : 'bg-black/30 border-white/10 text-gray-400 hover:text-white'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Rivals list */}
      <ol className="space-y-1 max-h-72 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <li className="text-xs text-gray-400 py-3 text-center">Ningún rival coincide con este filtro por ahora.</li>
        ) : filtered.map(r => {
          const isSelected = selected?.id === r.id;
          const isTeammate = !r.retired && r.clubId === myClubId;
          const clubCount = r.clubId && !r.retired ? (clubMap.get(r.clubId)?.length || 0) : 0;
          const clubName = r.retired ? 'retirado' : findClub(r.clubId)?.shortName;
          return (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`w-full flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-lg border text-left cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-[#22E748]/15 border-[#22E748]/60 text-white'
                    : 'bg-white/5 border-transparent hover:border-white/15 text-gray-300'
                }`}
              >
                <Flag code={r.country} size={11} />
                <span className="flex-1 truncate font-bold text-white">
                  {r.name}{r.nemesis ? ' 😤' : ''}
                  {isTeammate && <span className="ml-1 text-[9px] font-black text-[#22E748]">[Tu club]</span>}
                  {!isTeammate && clubCount >= 2 && <span className="ml-1 text-[9px] text-amber-300">[🤝 {clubCount}]</span>}
                </span>
                <span className="font-mono text-gray-400 text-[11px] shrink-0">{POS[r.position]} · {r.age}a · {r.ovr}</span>
                <span className="hidden sm:inline truncate max-w-[24%] text-gray-400 text-[11px]">{clubName}</span>
                <span className="font-mono text-[11px] text-gray-300 w-12 text-right shrink-0">{r.totalMatches || 0} PJ</span>
                <span className="font-mono font-bold w-14 text-right shrink-0 text-[#22E748]">{statOf(r)}</span>
                {r.ballons > 0 && <span className="font-mono text-[11px] text-yellow-300 shrink-0">🌕{r.ballons}</span>}
              </button>
            </li>
          );
        })}
      </ol>

      {recentPress.length > 0 && (
        <div className="pt-3 border-t border-white/10 space-y-1.5">
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 block">🗞️ Últimos titulares de prensa</span>
          {recentPress.map((h, i) => (
            <div key={i} className="p-2 rounded-lg bg-white/5 border border-white/5">
              <div className="flex items-center justify-between text-[9.5px] font-mono text-gray-400">
                <span className="font-black text-[#22E748]">{h.paper} · {h.tag}</span>
                <span>{h.year}</span>
              </div>
              <p className="text-xs font-bold text-white leading-snug mt-0.5">{h.headline}</p>
              {h.storyId && <p className="text-[11px] leading-snug text-gray-300 mt-0.5">{h.sub}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
