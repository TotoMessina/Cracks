import React, { useState } from 'react';
import ClubShield from '../ClubShield';
import { sound } from '../../utils/audio';
import { resolveManagerFinal } from '../../game/manager';
import { CLUBS } from '../../data/clubs';
import { Trophy, Users, Flame } from 'lucide-react';

const TALKS = [
  { id: 'motivar', label: '🔥 Motivar a morir', desc: 'Arenga caliente en el vestuario (+7% empuje ofensivo).' },
  { id: 'tactica', label: '🧠 Ajuste táctico', desc: 'Cerrás líneas y ajustás marcas (ideal ante rivales más fuertes).' },
  { id: 'calma', label: '🧊 Calma y tenencia', desc: 'Bajar un cambio y tenerla (+4% y temple si hay penales).' },
];

const SUBS = [
  { id: 'delantero', label: '⚽ Meter 9 de área', desc: 'Peso en el área rival para el último cuarto.' },
  { id: 'volante', label: '🛡️ Volante de marca', desc: 'Piernas frescas para cortar el medio y salir rápido.' },
  { id: 'extremo', label: '💨 Extremo rápido', desc: 'Desequilibrio por afuera contra defensores cansados.' },
];

/**
 * Interactive tactical final for Manager Mode: halftime talk, substitution, and penalty takers.
 */
export default function ManagerFinalMinigame({ manager, pendingFinal, onDone }) {
  const squad = manager?.squad || [];
  const defaultTakers = [...squad]
    .filter(p => p.role !== 'ARQ')
    .sort((a, b) => (b.att || b.ovr) - (a.att || a.ovr))
    .slice(0, 3)
    .map(p => p.id);

  const [talk, setTalk] = useState('motivar');
  const [sub, setSub] = useState('delantero');
  const [takerIds, setTakerIds] = useState(defaultTakers);
  const [outcome, setOutcome] = useState(null);

  const oppClub = pendingFinal?.opponentClubId
    ? CLUBS.find(c => c.id === pendingFinal.opponentClubId) || null
    : CLUBS.find(c => c.name === pendingFinal?.opponent || c.shortName === pendingFinal?.opponent) || null;

  const toggleTaker = (id) => {
    sound.playClick();
    setTakerIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const handlePlayFinal = () => {
    sound.playWhistle();
    const takers = takerIds.map(id => squad.find(p => p.id === id)).filter(Boolean);
    const res = resolveManagerFinal(manager, pendingFinal, { talk, sub, takers });
    setOutcome(res);
    if (res.won) sound.playTrophy();
    else sound.playBuzzer();
  };

  return (
    <div className="bg-[#0b130e] border-2 border-[#F6B40E]/50 rounded-2xl p-4 sm:p-5 space-y-4 animate-pop">
      <div className="text-center space-y-2 border-b border-white/10 pb-3">
        <span className="text-[10px] font-black uppercase tracking-widest text-[#F6B40E] bg-[#F6B40E]/10 px-3 py-1 rounded-full border border-[#F6B40E]/30">
          🎬 Final en el Banco · {pendingFinal.name}
        </span>
        <div className="flex items-center justify-center gap-4 pt-1">
          <div className="flex items-center gap-2 min-w-0">
            <ClubShield club={manager.club} size={34} />
            <span className="text-sm font-black text-white truncate">{manager.club.shortName}</span>
          </div>
          <span className="font-mono text-gray-400 font-black">VS</span>
          <div className="flex items-center gap-2 min-w-0">
            <ClubShield club={oppClub} size={34} />
            <div className="text-left min-w-0">
              <span className="text-sm font-black text-gray-200 block truncate">{pendingFinal.opponent}</span>
              <span className="text-[10px] font-mono text-gray-400">Poder {pendingFinal.opponentRep}</span>
            </div>
          </div>
        </div>
      </div>

      {!outcome ? (
        <div className="space-y-4">
          {/* 1. Halftime talk */}
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 flex items-center gap-1 mb-1.5">
              <Flame className="w-3.5 h-3.5" /> 1. Charla de entretiempo
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {TALKS.map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { sound.playClick(); setTalk(t.id); }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                    talk === t.id ? 'border-[#22E748] bg-[#13241a]' : 'border-white/10 bg-black/30 hover:border-white/25'
                  }`}
                >
                  <span className="text-xs font-black text-white block">{t.label}</span>
                  <span className="text-[10px] text-gray-400 leading-snug block mt-0.5">{t.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Substitutions */}
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-sky-300 flex items-center gap-1 mb-1.5">
              <Users className="w-3.5 h-3.5" /> 2. Cambio clave (Minuto 70)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SUBS.map(s => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => { sound.playClick(); setSub(s.id); }}
                  className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                    sub === s.id ? 'border-sky-400 bg-sky-950/35' : 'border-white/10 bg-black/30 hover:border-white/25'
                  }`}
                >
                  <span className="text-xs font-black text-white block">{s.label}</span>
                  <span className="text-[10px] text-gray-400 leading-snug block mt-0.5">{s.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 3. Penalty takers */}
          {squad.length > 0 && (
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#22E748] block mb-1.5">
                3. Elegí tus 3 pateadores por si hay penales ({takerIds.length}/3)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {squad.filter(p => p.role !== 'ARQ').map(p => {
                  const chosen = takerIds.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => toggleTaker(p.id)}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-all ${
                        chosen ? 'border-[#22E748] bg-[#22E748]/20 text-white' : 'border-white/10 bg-black/30 text-gray-400 hover:border-white/25'
                      }`}
                    >
                      {chosen ? '✓ ' : ''}{p.name} <span className="font-mono text-[10px] text-amber-300">{p.role} {p.att}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handlePlayFinal}
            className="btn-primary w-full flex items-center justify-center gap-2"
          >
            <Trophy className="w-4 h-4" />
            <span>Dirigir el desenlace de la final ➔</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3 text-center">
          <div className="text-4xl">{outcome.won ? '🏆' : '🥈'}</div>
          <h4 className={`text-xl font-black ${outcome.won ? 'text-[#22E748]' : 'text-red-300'}`}>
            {outcome.won ? '¡CAMPEONES!' : 'Subcampeones'} · {outcome.scoreLine}
            {outcome.shootout && ` (${outcome.shootout.us}-${outcome.shootout.them} pen.)`}
          </h4>
          <p className="text-xs text-gray-200">{outcome.summary}</p>

          {outcome.shootout?.kicks?.length > 0 && (
            <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 space-y-1 text-left">
              <span className="text-[10px] font-black uppercase text-gray-400 block">Tanda de penales</span>
              {outcome.shootout.kicks.map((k, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs font-mono">
                  <span className="text-gray-200">{idx + 1}. {k.kicker}: {k.scored ? '⚽ Gol' : '❌ Erró'}</span>
                  <span className="text-gray-400">Rival: {k.oppScored ? '⚽ Gol' : '🧤 Atajado'}</span>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onDone(outcome)}
            className="btn-primary w-full"
          >
            Continuar ➔
          </button>
        </div>
      )}
    </div>
  );
}
