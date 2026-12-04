import React, { useMemo, useState } from 'react';
import {
  Megaphone,
  X,
  Check,
  Lock,
  Sparkles,
  AlertTriangle,
  TrendingUp,
  FileSignature,
} from 'lucide-react';
import {
  SPONSORS,
  SPONSOR_SECTORS,
  SPONSOR_CLAUSES,
  getSponsorAffinity,
  getActiveSponsorIds,
  getActiveSponsors,
  canSignSponsor,
  sponsorFixedPay,
  sponsorGoalBonusPay,
} from '../data/store';
import { getPlayerOverall, getPersonaProfile } from '../game/career';
import { sound } from '../utils/audio';

const fmtMoney = (n) => {
  const num = Math.round(n || 0);
  const abs = Math.abs(num).toLocaleString('es-AR');
  return num < 0 ? `−$${abs}` : `$${abs}`;
};

const SECTOR_ORDER = ['deportivo', 'familiar', 'lujo_tech', 'riesgo'];

function getSectorTip(sectorId, player) {
  const persona = player?.persona || 0;
  const res = player?.stats?.resistencia ?? 70;
  const pot = player?.stats?.potencia ?? player?.stats?.reflejos ?? 70;
  const hasFamily = Boolean(
    player?.personalLife?.partner || player?.family?.partner || player?.personalLife?.children?.length || player?.family?.hasChild,
  );
  if (sectorId === 'deportivo') {
    if (res >= 80 || pot >= 82) return 'Tu físico de élite multiplica tus contratos deportivos.';
    return 'Subí Resistencia/Potencia (80+) o comprá Preparador/Fisio en la Tienda para cobrar hasta +35%.';
  }
  if (sectorId === 'familiar') {
    if (persona <= -40) return 'Cerrado mientras tengas perfil muy polémico (<= −40).';
    if (hasFamily && persona >= 25) return 'Tu hogar estable y buena imagen disparan el caché familiar.';
    return 'Formar pareja/familia y mantener perfil positivo (+25 o más) desbloquea bonos de hasta +40%.';
  }
  if (sectorId === 'lujo_tech') {
    if ((player?.fame || 0) >= 80) return 'Tu estatus de superestrella mundial atrae marcas de lujo (+18%).';
    return 'Alcanzar Fama 80+ o tener bienes de lujo en la Tienda suma +18% de glamour.';
  }
  if (persona <= -20) return 'Tu fama picante te abre puertas antes y paga hasta +30% extra.';
  return 'Paga fortunas con alto riesgo mediático; los perfiles picantes (−20 o menos) cobran extra.';
}

export default function SponsorsModal({ player, onSignSponsor, onClose }) {
  const activeIds = new Set(getActiveSponsorIds(player));
  const activeSponsors = getActiveSponsors(player);
  const playerOvr = getPlayerOverall(player);
  const personaInfo = getPersonaProfile(player?.persona || 0);
  const midSeason = Boolean(player?.seasonInProgress?.results?.length);

  const [selectedSector, setSelectedSector] = useState(() => {
    const open = SECTOR_ORDER.find(sec => !activeSponsors.some(sp => sp.sector === sec));
    return open || 'deportivo';
  });

  const sectorSponsors = useMemo(
    () => SPONSORS.filter(sp => sp.sector === selectedSector),
    [selectedSector],
  );

  const defaultSelectedId = useMemo(() => {
    const signedIds = getActiveSponsorIds(player);
    const signedInSector = sectorSponsors.find(sp => signedIds.includes(sp.id));
    if (signedInSector) return signedInSector.id;
    const unlocked = [...sectorSponsors].reverse().find(sp => canSignSponsor(sp, player).ok);
    return (unlocked || sectorSponsors[0])?.id;
  }, [sectorSponsors, player]);

  const [selectedId, setSelectedId] = useState(defaultSelectedId);
  const [clauseId, setClauseId] = useState('balanceado');

  const currentSponsor = sectorSponsors.find(sp => sp.id === selectedId)
    || sectorSponsors.find(sp => sp.id === defaultSelectedId)
    || sectorSponsors[0];

  const handleSelectSector = (secId) => {
    sound.playClick();
    setSelectedSector(secId);
    const list = SPONSORS.filter(sp => sp.sector === secId);
    const signed = list.find(sp => activeIds.has(sp.id));
    const best = signed || [...list].reverse().find(sp => canSignSponsor(sp, player).ok) || list[0];
    if (best) setSelectedId(best.id);
    setClauseId('balanceado');
  };

  // Projection across all currently active contracts
  const activeFixedTotal = activeSponsors.reduce(
    (sum, sp) => sum + sponsorFixedPay(sp, player?.fame, player),
    0,
  );
  const activePotentialTotal = activeSponsors.reduce(
    (sum, sp) => sum + sponsorFixedPay(sp, player?.fame, player) + sponsorGoalBonusPay(sp, player),
    0,
  );

  const currentCheck = currentSponsor ? canSignSponsor(currentSponsor, player) : { ok: false, reason: 'No disponible' };
  const currentAff = currentSponsor ? (currentCheck.affinity || getSponsorAffinity(currentSponsor, player)) : null;
  const currentSigned = Boolean(currentSponsor && activeIds.has(currentSponsor.id));
  const activeClause = currentSigned
    ? (player?.sponsorClauses?.[currentSponsor.id] || 'balanceado')
    : clauseId;
  const previewFixed = currentSponsor ? sponsorFixedPay(currentSponsor, player?.fame, player, activeClause) : 0;
  const previewBonus = currentSponsor ? sponsorGoalBonusPay(currentSponsor, player, activeClause) : 0;
  const baseFixed = currentSponsor ? sponsorFixedPay(currentSponsor, player?.fame, null, 'balanceado') : 0;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 z-50 animate-fadeIn">
      <div className="bg-[#09110d] border border-sky-400/35 rounded-3xl max-w-5xl w-full shadow-[0_24px_70px_-15px_rgba(0,0,0,0.95)] relative max-h-[92vh] flex flex-col overflow-hidden">
        <div className="season-glow" />

        {/* Header & Commercial Radar Strip */}
        <div className="relative px-4 sm:px-6 pt-4 pb-3.5 border-b border-white/10 bg-black/30 space-y-3 flex-shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/35 flex items-center justify-center text-sky-300 shrink-0">
                <Megaphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg sm:text-2xl font-black text-white tracking-tight truncate">
                    Agencia de Sponsors
                  </h2>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/35 text-sky-200 hidden sm:inline">
                    {activeSponsors.length}/4 rubros cubiertos
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-gray-400 truncate">
                  Negociá un contrato por cada rubro. Tu físico, familia e imagen pública destraban marcas y multiplican tus pagos.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar agencia de sponsors"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="stat-tile flex flex-col justify-center">
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400">Imagen Pública</span>
              <span className="text-xs sm:text-sm font-black text-white truncate">
                {personaInfo.icon} {personaInfo.label}
              </span>
              <span className="text-[10px] text-gray-400 font-mono">Fama {player?.fame || 0} · OVR {playerOvr}</span>
            </div>
            <div className="stat-tile flex flex-col justify-center">
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400">Cartera Activa</span>
              <span className="text-sm sm:text-base font-black font-mono text-sky-300">
                {activeSponsors.length} / 4 rubros
              </span>
              <span className="text-[10px] text-gray-400 truncate">
                {activeSponsors.length ? activeSponsors.map(s => s.icon).join(' ') : 'Sin contratos aún'}
              </span>
            </div>
            <div className="stat-tile flex flex-col justify-center">
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400">Fijo Asegurado</span>
              <span className="text-sm sm:text-base font-black font-mono text-[#22E748]">
                +{fmtMoney(activeFixedTotal)}
              </span>
            </div>
            <div className="stat-tile flex flex-col justify-center">
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400">Potencial c/ Bonos</span>
              <span className="text-sm sm:text-base font-black font-mono text-amber-300">
                +{fmtMoney(activePotentialTotal)}
              </span>
            </div>
          </div>

          {/* 4 Interactive Sector Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {SECTOR_ORDER.map(secId => {
              const sec = SPONSOR_SECTORS[secId];
              const signed = activeSponsors.find(sp => sp.sector === secId);
              const sampleSp = SPONSORS.find(sp => sp.sector === secId);
              const aff = getSponsorAffinity(sampleSp, player);
              const isSelected = selectedSector === secId;
              const unlockedCount = SPONSORS.filter(sp => sp.sector === secId && canSignSponsor(sp, player).ok).length;

              return (
                <button
                  key={secId}
                  type="button"
                  onClick={() => handleSelectSector(secId)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                    isSelected
                      ? 'bg-sky-500/15 border-sky-400/60 shadow-[0_0_20px_rgba(56,189,248,0.12)]'
                      : signed
                        ? 'bg-emerald-500/10 border-emerald-400/35 hover:border-emerald-400/60'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-black text-white truncate">
                      {sec.icon} {sec.label}
                    </span>
                    {signed ? (
                      <span className="text-[9.5px] font-black text-[#22E748] shrink-0">✓ {signed.icon}</span>
                    ) : (
                      <span className="text-[9.5px] font-mono text-gray-400 shrink-0">{unlockedCount}/4</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className={
                      aff.blockedReason
                        ? 'text-red-300 font-bold'
                        : aff.payMult > 1
                          ? 'text-emerald-300 font-bold'
                          : aff.payMult < 1
                            ? 'text-amber-300 font-bold'
                            : 'text-gray-400'
                    }>
                      {aff.blockedReason
                        ? 'Bloqueado'
                        : `${Math.round(aff.payMult * 100)}% caché`}
                    </span>
                    {signed && (
                      <span className="text-[9.5px] text-emerald-200 truncate">{signed.short}</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body: 4 Offers on the left + Live Negotiation Desk on the right */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          {midSeason && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/35 text-[11px] text-amber-200 font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-300" />
              Temporada en curso: podés revisar tus contratos activos y afinidades, pero nuevas firmas abren al iniciar la próxima temporada.
            </div>
          )}

          <div className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-[11px] text-gray-300 flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0 text-sky-300" />
            <span>
              <strong className="text-white">{SPONSOR_SECTORS[selectedSector]?.label}:</strong> {getSectorTip(selectedSector, player)}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
            {/* Left: 4 escalating options in the chosen sector */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {sectorSponsors.map((sp, tierIdx) => {
                const isActive = activeIds.has(sp.id);
                const isSelected = currentSponsor?.id === sp.id;
                const check = canSignSponsor(sp, player);
                const aff = check.affinity || getSponsorAffinity(sp, player);
                const fixed = sponsorFixedPay(sp, player?.fame, player, isActive ? player?.sponsorClauses?.[sp.id] : 'balanceado');
                const bonus = sponsorGoalBonusPay(sp, player, isActive ? player?.sponsorClauses?.[sp.id] : 'balanceado');
                const tierLabels = ['Nivel Inicial', 'Profesional', 'Élite', 'Megacontrato'];

                return (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => { sound.playClick(); setSelectedId(sp.id); setClauseId('balanceado'); }}
                    className={`text-left p-3.5 rounded-2xl border transition-all flex flex-col justify-between gap-2.5 cursor-pointer ${
                      isSelected
                        ? 'border-sky-400 bg-sky-500/10 shadow-[0_0_24px_rgba(56,189,248,0.16)]'
                        : isActive
                          ? 'border-[#22E748]/60 bg-[#102418]'
                          : check.ok
                            ? 'border-white/15 bg-black/35 hover:border-white/30'
                            : 'border-white/10 bg-black/25 opacity-75 hover:opacity-95'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400 block">
                            {tierLabels[tierIdx] || `Nivel ${tierIdx + 1}`}
                          </span>
                          <h4 className="text-sm font-black text-white flex items-center gap-1.5">
                            <span>{sp.icon}</span>
                            <span>{sp.short}</span>
                          </h4>
                        </div>
                        {isActive ? (
                          <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-md bg-[#22E748]/20 text-[#22E748] border border-[#22E748]/40 inline-flex items-center gap-1 shrink-0">
                            <Check className="w-3 h-3" /> Activo
                          </span>
                        ) : !check.ok ? (
                          <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-1" />
                        ) : (
                          <span className="text-[9.5px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-400/35 shrink-0">
                            Disponible
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                        {sp.minOvr > 0 && (
                          <span className={playerOvr >= sp.minOvr ? 'text-gray-400' : 'text-amber-300 font-bold'}>
                            OVR {sp.minOvr}+
                          </span>
                        )}
                        <span className={(player?.fame || 0) >= aff.requiredFame ? 'text-gray-400' : 'text-amber-300 font-bold'}>
                          · Fama {aff.fameDiscount > 0 ? (
                            <>
                              <span className="line-through opacity-50 mr-0.5">{sp.minFame}</span>
                              <span className="text-emerald-300">{aff.requiredFame}+</span>
                            </>
                          ) : `${aff.requiredFame}+`}
                        </span>
                      </div>

                      <p className="text-[11px] font-mono font-bold text-[#22E748]">
                        +{fmtMoney(fixed)} fijo · +{fmtMoney(bonus)} bono
                      </p>
                    </div>

                    <p className="text-[10.5px] text-gray-400 leading-snug line-clamp-2">{sp.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Right: Interactive Negotiation Desk */}
            {currentSponsor && (
              <div className="lg:col-span-5 rounded-2xl border border-white/15 bg-[#0c1611] p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300 block">
                      {SPONSOR_SECTORS[currentSponsor.sector]?.icon} Mesa de Negociación
                    </span>
                    <h3 className="text-base font-black text-white mt-0.5">
                      {currentSponsor.icon} {currentSponsor.name}
                    </h3>
                  </div>
                  {currentAff?.label && (
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                      currentAff.tone === 'good'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35'
                        : currentAff.tone === 'warn'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-400/35'
                          : currentAff.tone === 'bad'
                            ? 'bg-red-500/15 text-red-300 border-red-400/35'
                            : 'bg-white/5 text-gray-300 border-white/10'
                    }`}>
                      {currentAff.label}
                    </span>
                  )}
                </div>

                <p className="text-xs text-gray-300 leading-relaxed">{currentSponsor.desc}</p>

                {/* Breakdown card */}
                <div className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between text-gray-400">
                    <span>Caché estándar (sin afinidad)</span>
                    <span className="font-mono">{fmtMoney(baseFixed)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#22E748] font-bold">
                    <span className="flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5" /> Fijo negociado</span>
                    <span className="font-mono text-sm">+{fmtMoney(previewFixed)}</span>
                  </div>
                  <div className="flex items-center justify-between text-sky-300 font-bold">
                    <span>Bono por objetivo</span>
                    <span className="font-mono text-sm">+{fmtMoney(previewBonus)}</span>
                  </div>
                  <div className="pt-1.5 border-t border-white/10 text-[11px] text-sky-200">
                    🎯 <strong>Meta:</strong> {currentSponsor.goalDesc}
                  </div>
                  {currentSponsor.warning && (
                    <div className="text-[11px] text-amber-300">
                      ⚠️ {currentSponsor.warning}
                    </div>
                  )}
                </div>

                {/* Clause selector */}
                {!currentSigned && (
                  <div className="space-y-1.5">
                    <span className="text-[10.5px] font-black uppercase tracking-wider text-gray-300 block">
                      Elegí tu postura de negociación:
                    </span>
                    <div className="grid grid-cols-1 gap-1.5">
                      {Object.values(SPONSOR_CLAUSES).map(cl => {
                        const selected = clauseId === cl.id;
                        return (
                          <button
                            key={cl.id}
                            type="button"
                            onClick={() => { sound.playClick(); setClauseId(cl.id); }}
                            className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                              selected
                                ? 'bg-sky-500/15 border-sky-400/60 text-white'
                                : 'bg-black/30 border-white/10 text-gray-400 hover:text-white hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-[11px] font-black">
                              <span>{cl.icon} {cl.label}</span>
                              {selected && <span className="text-sky-300 text-[10px]">Elegida</span>}
                            </div>
                            <p className="text-[10px] opacity-85 mt-0.5 leading-snug">{cl.hint}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  disabled={!currentCheck.ok}
                  onClick={() => {
                    if (currentCheck.ok) {
                      sound.playCoin();
                      onSignSponsor(currentSponsor.id, clauseId);
                    }
                  }}
                  className={`w-full py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all ${
                    currentSigned
                      ? 'bg-[#22E748]/15 text-[#22E748] border border-[#22E748]/40'
                      : currentCheck.ok
                        ? 'bg-[#22E748] hover:brightness-110 text-black cursor-pointer shadow-lg'
                        : 'bg-white/5 text-gray-400 border border-white/10 cursor-not-allowed'
                  }`}
                >
                  {currentSigned ? (
                    <>
                      <Check className="w-4 h-4" />
                      Contrato Activo ({SPONSOR_CLAUSES[activeClause]?.label || 'Estándar'})
                    </>
                  ) : currentCheck.ok ? (
                    <>
                      <FileSignature className="w-4 h-4" />
                      Estampar Firma · +{fmtMoney(previewFixed)} fijos
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      {currentCheck.reason}
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-white/10 bg-black/40 flex items-center justify-between gap-2 flex-shrink-0">
          <span className="text-[11px] text-gray-400 hidden sm:inline">
            Los sponsors se liquidan al cierre de la temporada y vencen cada año.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="ml-auto px-5 py-2 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
          >
            Volver a la Carrera
          </button>
        </div>
      </div>
    </div>
  );
}
