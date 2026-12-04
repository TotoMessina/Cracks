import React, { useState } from 'react';
import {
  STORE_ITEMS,
  RESIDENCE_LEVELS,
  CLUB_CONTRIBUTION,
  computeStoreFinances,
  computeAnnualTaxes,
  getResidenceLevel,
  getResidenceCosts,
} from '../data/store';
import { getPlayerOverall } from '../game/career';
import { sound } from '../utils/audio';
import {
  ShoppingBag,
  Check,
  Car,
  Truck,
  Home,
  Ship,
  Plane,
  Activity,
  HeartPulse,
  Heart,
  Building,
  Dumbbell,
  Watch,
  Shield,
  Utensils,
  Sparkles,
  Award,
  Briefcase,
  Crown,
  Landmark,
  Sprout,
  Video,
  X,
} from 'lucide-react';

const CATEGORIES = [
  { id: 'all', label: 'Todo' },
  { id: 'salud', label: 'Salud' },
  { id: 'inversiones', label: 'Inversiones' },
  { id: 'proyectos', label: 'Proyectos' },
  { id: 'propiedades', label: 'Propiedades' },
  { id: 'social', label: 'Social & Club' },
  { id: 'lujos', label: 'Autos & Lujos' },
];

const CATEGORY_META = {
  salud: { label: 'Salud & Físico', pill: 'text-emerald-300 bg-emerald-500/10 border-emerald-500/25' },
  inversiones: { label: 'Inversión', pill: 'text-sky-300 bg-sky-500/10 border-sky-500/25' },
  proyectos: { label: 'Post-retiro', pill: 'text-violet-300 bg-violet-500/10 border-violet-500/25' },
  propiedades: { label: 'Propiedad', pill: 'text-amber-300 bg-amber-500/10 border-amber-500/25' },
  social: { label: 'Social', pill: 'text-pink-300 bg-pink-500/10 border-pink-500/25' },
  lujos: { label: 'Lujo', pill: 'text-yellow-300 bg-yellow-500/10 border-yellow-500/25' },
  vehiculos: { label: 'Vehículo', pill: 'text-orange-300 bg-orange-500/10 border-orange-500/25' },
};

const fmtMoney = (n) => {
  const num = Math.round(n || 0);
  const abs = Math.abs(num).toLocaleString('es-AR');
  return num < 0 ? `−$${abs}` : `$${abs}`;
};

export default function StoreModal({ player, onBuyItem, onChangeResidence, onContributeClub, onClose }) {
  const [category, setCategory] = useState('all');
  const [hideOwned, setHideOwned] = useState(false);
  const [onlyAffordable, setOnlyAffordable] = useState(false);

  const iconMap = {
    Car: <Car className="w-5 h-5 text-amber-400" />,
    Truck: <Truck className="w-5 h-5 text-amber-400" />,
    Home: <Home className="w-5 h-5 text-[#22E748]" />,
    Ship: <Ship className="w-5 h-5 text-cyan-400" />,
    Plane: <Plane className="w-5 h-5 text-purple-400" />,
    Activity: <Activity className="w-5 h-5 text-rose-400" />,
    HeartPulse: <HeartPulse className="w-5 h-5 text-emerald-400" />,
    Heart: <Heart className="w-5 h-5 text-pink-400" />,
    Building: <Building className="w-5 h-5 text-blue-400" />,
    Dumbbell: <Dumbbell className="w-5 h-5 text-yellow-400" />,
    Watch: <Watch className="w-5 h-5 text-amber-300" />,
    Shield: <Shield className="w-5 h-5 text-indigo-400" />,
    Utensils: <Utensils className="w-5 h-5 text-green-400" />,
    Sparkles: <Sparkles className="w-5 h-5 text-amber-300" />,
    Award: <Award className="w-5 h-5 text-[#22E748]" />,
    Briefcase: <Briefcase className="w-5 h-5 text-sky-400" />,
    Crown: <Crown className="w-5 h-5 text-[#F6B40E]" />,
    Sprout: <Sprout className="w-5 h-5 text-emerald-400" />,
    Video: <Video className="w-5 h-5 text-violet-400" />,
  };

  const ownedSet = new Set(player.lifestyle || []);
  const playerOvr = getPlayerOverall(player);
  const currentRes = getResidenceLevel(player);
  const finances = computeStoreFinances(player, () => 0.5);
  const estTax = computeAnnualTaxes(player, (player.salary || 0) + finances.passiveIncome);
  const netFlow = finances.passiveIncome - finances.upkeep - estTax;
  const hasVariableVentures = STORE_ITEMS.some(i => i.variableIncome && ownedSet.has(i.id));

  const filteredItems = STORE_ITEMS.filter(item => {
    if (category !== 'all') {
      if (category === 'lujos') {
        if (item.category !== 'lujos' && item.category !== 'vehiculos') return false;
      } else if (item.category !== category) {
        return false;
      }
    }
    const owned = ownedSet.has(item.id);
    if (hideOwned && owned) return false;
    if (onlyAffordable && (owned || player.money < item.cost || (item.minOvr && playerOvr < item.minOvr))) return false;
    return true;
  }).sort((a, b) => Number(ownedSet.has(a.id)) - Number(ownedSet.has(b.id)) || a.cost - b.cost);

  const clubDone = Boolean(player.seasonBoosts?.clubDonation);
  const canDonate = !clubDone && player.money >= CLUB_CONTRIBUTION.cost && !player.isRetired;

  const handleBuy = (item) => {
    if (!player.isRetired && player.money >= item.cost && !ownedSet.has(item.id) && (!item.minOvr || playerOvr >= item.minOvr)) {
      sound.playCoin();
      onBuyItem(item);
    } else {
      sound.playBuzzer();
    }
  };

  const handleDonate = () => {
    if (canDonate && onContributeClub) {
      sound.playCoin();
      onContributeClub();
    } else {
      sound.playBuzzer();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 z-50 animate-fadeIn">
      <div className="bg-[#09110c] border border-[#22E748]/35 rounded-3xl max-w-5xl w-full shadow-[0_24px_70px_-15px_rgba(0,0,0,0.95)] relative max-h-[92vh] flex flex-col overflow-hidden">
        <div className="season-glow" />

        {/* Header + Financial Dashboard */}
        <div className="relative px-4 sm:px-6 pt-4 pb-3.5 border-b border-white/10 bg-black/30 space-y-3 flex-shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#22E748]/15 border border-[#22E748]/35 flex items-center justify-center text-[#22E748] shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg sm:text-2xl font-black text-white tracking-tight truncate">
                    Tienda de Estilo &amp; Vida
                  </h2>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-gray-300 hidden sm:inline">
                    {ownedSet.size}/{STORE_ITEMS.length} bienes
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-gray-400 truncate">
                  Administrá tu patrimonio entre bienestar familiar, salud, inversiones y proyectos de retiro.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar tienda"
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4-column financial summary strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="stat-tile flex flex-col justify-center">
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400">Tu Patrimonio</span>
              <span className="text-sm sm:text-base font-black font-mono text-[#22E748]">{fmtMoney(player.money)}</span>
            </div>
            <div className="stat-tile flex flex-col justify-center">
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400">Rentas / año</span>
              <span className="text-sm sm:text-base font-black font-mono text-emerald-300">
                +{fmtMoney(finances.passiveIncome)}
                {hasVariableVentures && <span className="text-[10px] text-sky-300 ml-1">±var.</span>}
              </span>
            </div>
            <div className="stat-tile flex flex-col justify-center">
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400">Gastos hogar &amp; mant.</span>
              <span className="text-sm sm:text-base font-black font-mono text-red-300">
                −{fmtMoney(finances.upkeep)}
              </span>
            </div>
            <div className="stat-tile flex flex-col justify-center" title="Balance anual proyectado (sin sueldo) e impuesto estimado">
              <span className="text-[9.5px] uppercase font-bold tracking-wider text-gray-400">Balance e Imp.</span>
              <span className={`text-xs sm:text-sm font-black font-mono ${netFlow >= 0 ? 'text-emerald-200' : 'text-amber-300'}`}>
                {netFlow >= 0 ? `+${fmtMoney(netFlow)}` : `−${fmtMoney(Math.abs(netFlow))}`}
                {estTax > 0 && <span className="text-[10px] text-amber-400 block font-normal">Imp. est. −{fmtMoney(estTax)}</span>}
              </span>
            </div>
          </div>

          {/* Category pills + quick toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => { sound.playClick(); setCategory(c.id); }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer border ${
                    category === c.id
                      ? 'bg-[#22E748] text-black border-[#22E748]'
                      : 'bg-white/5 text-gray-300 border-white/5 hover:bg-white/10 hover:border-white/15'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-[10.5px]">
              <button
                type="button"
                onClick={() => setOnlyAffordable(v => !v)}
                className={`px-2 py-1 rounded-lg border font-bold cursor-pointer transition-all ${
                  onlyAffordable ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                }`}
              >
                💰 Accesibles
              </button>
              <button
                type="button"
                onClick={() => setHideOwned(v => !v)}
                className={`px-2 py-1 rounded-lg border font-bold cursor-pointer transition-all ${
                  hideOwned ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200' : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                }`}
              >
                Ocultar comprados
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* 1) Residence Level Strip */}
          {(category === 'all' || category === 'propiedades' || category === 'proyectos') && (
            <section className="rounded-2xl border border-white/10 bg-[#0d1611] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300">
                    🏡 Nivel de vida y Residencia
                  </h3>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Define tu bienestar base fuera de la cancha; el gasto anual suma vivienda, pareja y colegios.
                  </p>
                </div>
                <span className="text-[11px] font-mono px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 text-gray-200">
                  Actual: <strong className="text-white">{currentRes.name}</strong> · −{fmtMoney(finances.residence.total)}/año
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {RESIDENCE_LEVELS.map(lv => {
                  const costs = getResidenceCosts(player, lv);
                  const isCurrent = currentRes.id === lv.id;
                  const canAffordMove = (player.money ?? 0) >= costs.moveCost;
                  const canSelect = !isCurrent && !player.isRetired && Boolean(onChangeResidence) && canAffordMove;
                  return (
                    <div
                      key={lv.id}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2.5 transition-all ${
                        isCurrent
                          ? 'border-[#22E748]/70 bg-[#122419]'
                          : 'border-white/10 bg-black/35 hover:border-white/20'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-black text-white">{lv.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                            Bienestar {lv.wellbeingTarget}
                          </span>
                        </div>
                        <p className="text-xs font-mono font-bold text-red-300">
                          −{fmtMoney(costs.total)}/año
                        </p>
                        {(costs.familyCost > 0 || costs.schooling > 0) && (
                          <p className="text-[10px] text-gray-400 leading-snug">
                            Vivienda {fmtMoney(costs.housing)}
                            {costs.familyCost > 0 ? ` · Familia ${fmtMoney(costs.familyCost)}` : ''}
                            {costs.schooling > 0 ? ` · Colegios ${fmtMoney(costs.schooling)}` : ''}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!canSelect}
                        onClick={() => { sound.playCoin(); onChangeResidence(lv.id); }}
                        className={`w-full py-1.5 rounded-lg text-[11px] font-black transition-all ${
                          isCurrent
                            ? 'bg-[#22E748]/15 text-[#22E748] border border-[#22E748]/40'
                            : canSelect
                              ? 'bg-[#22E748] hover:brightness-110 text-black cursor-pointer'
                              : 'bg-white/5 text-gray-500 border border-white/5 cursor-not-allowed'
                        }`}
                      >
                        {isCurrent
                          ? '✓ Residencia actual'
                          : !onChangeResidence || player.isRetired
                            ? 'Solo en actividad'
                            : !canAffordMove
                              ? `Falta ${fmtMoney(costs.moveCost - (player.money ?? 0))}`
                              : costs.moveCost > 0
                                ? `Mudarse (${fmtMoney(costs.moveCost)})`
                                : 'Elegir (Sin costo)'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Club Infrastructure Investment */}
          {(category === 'all' || category === 'social') && onContributeClub && (
            <section className="rounded-2xl border border-amber-400/25 bg-[#12160f] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/25 flex items-center justify-center shrink-0">
                  <Landmark className="w-5 h-5 text-amber-400" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-sm font-black text-white">
                    Obras e Inferiores en {player.currentClub?.shortName || 'tu Club'} (1/año)
                  </h3>
                  <p className="text-[11px] text-gray-400 leading-snug">
                    +{CLUB_CONTRIBUTION.idolatry} idolatría, +{CLUB_CONTRIBUTION.dt} DT y +{CLUB_CONTRIBUTION.clubRepDelta} nivel para el club.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDonate}
                disabled={!canDonate}
                className={`px-4 py-2 rounded-xl text-xs font-black shrink-0 transition-all ${
                  canDonate
                    ? 'bg-amber-400 hover:bg-amber-300 text-black cursor-pointer'
                    : 'bg-white/5 text-gray-500 border border-white/10 cursor-not-allowed'
                }`}
              >
                {clubDone ? '✓ Aportado este año' : `Aportar ${fmtMoney(CLUB_CONTRIBUTION.cost)}`}
              </button>
            </section>
          )}

          {/* 4) Catalog Grid */}
          {category !== 'sponsors' && (
            <section className="space-y-3">
              <div className="flex items-center justify-between px-0.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-gray-400">
                  Catálogo de bienes, inversiones y proyectos ({filteredItems.length})
                </h3>
              </div>

              {filteredItems.length === 0 ? (
                <div className="p-8 rounded-2xl border border-white/10 bg-black/25 text-center text-xs text-gray-400">
                  No hay ítems que coincidan con estos filtros.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredItems.map(item => {
                    const isOwned = ownedSet.has(item.id);
                    const enoughOvr = !item.minOvr || playerOvr >= item.minOvr;
                    const canAfford = !player.isRetired && enoughOvr && player.money >= item.cost;
                    const meta = CATEGORY_META[item.category] || CATEGORY_META.lujos;

                    return (
                      <div
                        key={item.id}
                        className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                          isOwned
                            ? 'border-[#22E748]/40 bg-[#0e1b13]'
                            : item.warning
                              ? 'border-amber-500/25 bg-[#12140e] hover:border-amber-400/50'
                              : 'border-white/10 bg-[#0d1611] hover:border-white/25'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-10 h-10 rounded-xl bg-black/45 border border-white/10 flex items-center justify-center shrink-0">
                                {iconMap[item.icon] || <Car className="w-5 h-5 text-white" />}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1 mb-0.5">
                                  <span className={`inline-block text-[9.5px] font-black uppercase px-1.5 py-0.5 rounded border ${meta.pill}`}>
                                    {meta.label}
                                  </span>
                                  {item.minOvr && (
                                    <span className={`inline-block text-[9.5px] font-mono font-bold px-1.5 py-0.5 rounded border ${enoughOvr ? 'text-gray-300 bg-white/5 border-white/10' : 'text-amber-300 bg-amber-500/10 border-amber-500/30'}`}>
                                      OVR {item.minOvr}+
                                    </span>
                                  )}
                                </div>
                                <h4 className="text-sm font-black text-white leading-tight truncate">
                                  {item.name}
                                </h4>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              {isOwned ? (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-lg bg-[#22E748]/15 text-[#22E748] border border-[#22E748]/40 inline-flex items-center gap-1">
                                  <Check className="w-3 h-3" />
                                  Comprado
                                </span>
                              ) : (
                                <span className={`text-sm font-black font-mono block ${canAfford ? 'text-white' : 'text-gray-400'}`}>
                                  {fmtMoney(item.cost)}
                                </span>
                              )}
                              {item.upkeep > 0 && (
                                <span className="text-[10px] font-mono text-red-400 block mt-0.5">−{fmtMoney(item.upkeep)}/año</span>
                              )}
                              {item.passiveIncome > 0 && (
                                <span className="text-[10px] font-mono text-[#22E748] block mt-0.5">+{fmtMoney(item.passiveIncome)}/año</span>
                              )}
                              {item.variableIncome && (
                                <span className="text-[10px] font-mono text-sky-300 block mt-0.5">
                                  {fmtMoney(item.variableIncome.min)} a +{fmtMoney(item.variableIncome.max)}/año
                                </span>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-gray-400 leading-relaxed">
                            {item.description}
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-[#22E748] block leading-snug">
                              ⚡ {item.perk || item.retirementProject?.epilogue}
                            </span>
                            {item.warning && (
                              <span className="text-[10px] font-semibold text-amber-300/95 block mt-0.5 leading-snug">
                                ⚠️ {item.warning}
                              </span>
                            )}
                            {item.retirementProject && (
                              <span className="text-[10px] text-amber-200/80 block mt-0.5">
                                🌅 Post-retiro:
                                {item.retirementProject.budget ? ` +${fmtMoney(item.retirementProject.budget)} presupuesto DT` : ''}
                                {item.retirementProject.prestige ? ` +${item.retirementProject.prestige} prestigio DT` : ''}
                              </span>
                            )}
                          </div>

                          {!isOwned && (
                            <button
                              type="button"
                              onClick={() => handleBuy(item)}
                              disabled={!canAfford}
                              className={`px-3.5 py-1.5 rounded-xl text-xs font-black shrink-0 transition-all ${
                                canAfford
                                  ? 'bg-[#22E748] hover:brightness-110 text-black active:scale-95 cursor-pointer'
                                  : 'bg-white/5 text-gray-500 border border-white/10 cursor-not-allowed'
                              }`}
                            >
                              {!enoughOvr ? `OVR ${item.minOvr}+` : player.money >= item.cost ? 'Comprar' : 'Falta Dinero'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-white/10 bg-black/40 flex items-center justify-between gap-2 flex-shrink-0">
          <span className="text-[11px] text-gray-400 hidden sm:inline">
            Los gastos fijos e ingresos pasivos se liquidan al cierre de cada temporada.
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
