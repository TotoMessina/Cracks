import React, { useState } from 'react';
import {
  STORE_ITEMS,
  RESIDENCE_LEVELS,
  CLUB_CONTRIBUTION,
  SPONSORS,
  sponsorFixedPay,
  computeStoreFinances,
  computeAnnualTaxes,
  getResidenceLevel,
  getResidenceCosts,
} from '../data/store';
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
  X
} from 'lucide-react';

const CATEGORIES = [
  { id: 'all', label: 'Todos' },
  { id: 'sponsors', label: '📣 Sponsors' },
  { id: 'salud', label: 'Salud' },
  { id: 'inversiones', label: 'Inversiones' },
  { id: 'proyectos', label: '🌱 Proyectos' },
  { id: 'propiedades', label: 'Propiedades' },
  { id: 'social', label: 'Social & Club' },
  { id: 'lujos', label: 'Autos & Lujos' },
];

export default function StoreModal({ player, onBuyItem, onChangeResidence, onContributeClub, onSignSponsor, onClose }) {
  const [category, setCategory] = useState('all');
  const iconMap = {
    Car: <Car className="w-6 h-6 text-amber-400" />,
    Truck: <Truck className="w-6 h-6 text-amber-400" />,
    Home: <Home className="w-6 h-6 text-[#22E748]" />,
    Ship: <Ship className="w-6 h-6 text-cyan-400" />,
    Plane: <Plane className="w-6 h-6 text-purple-400" />,
    Activity: <Activity className="w-6 h-6 text-rose-400" />,
    HeartPulse: <HeartPulse className="w-6 h-6 text-emerald-400" />,
    Heart: <Heart className="w-6 h-6 text-pink-400" />,
    Building: <Building className="w-6 h-6 text-blue-400" />,
    Dumbbell: <Dumbbell className="w-6 h-6 text-yellow-400" />,
    Watch: <Watch className="w-6 h-6 text-amber-300" />,
    Shield: <Shield className="w-6 h-6 text-indigo-400" />,
    Utensils: <Utensils className="w-6 h-6 text-green-400" />,
    Sparkles: <Sparkles className="w-6 h-6 text-amber-300" />,
    Award: <Award className="w-6 h-6 text-[#22E748]" />,
    Briefcase: <Briefcase className="w-6 h-6 text-sky-400" />,
    Crown: <Crown className="w-6 h-6 text-[#F6B40E]" />,
    Sprout: <Sprout className="w-6 h-6 text-emerald-400" />,
    Video: <Video className="w-6 h-6 text-violet-400" />,
  };

  const currentRes = getResidenceLevel(player);
  const finances = computeStoreFinances(player, () => 0.5);
  const estTax = computeAnnualTaxes(player, (player.salary || 0) + finances.passiveIncome);
  const hasVariableVentures = STORE_ITEMS.some(i => i.variableIncome && player.lifestyle?.includes(i.id));
  const midSeason = Boolean(player.seasonInProgress?.results?.length);
  const activeSponsor = SPONSORS.find(s => s.id === player.sponsor) || null;
  const filteredItems = category === 'sponsors'
    ? []
    : STORE_ITEMS.filter(item => {
      if (category === 'all') return true;
      if (category === 'lujos') return item.category === 'lujos' || item.category === 'vehiculos';
      return item.category === category;
    });
  const clubDone = Boolean(player.seasonBoosts?.clubDonation);
  const canDonate = !clubDone && player.money >= CLUB_CONTRIBUTION.cost && !player.isRetired;

  const handleBuy = (item) => {
    if (player.money >= item.cost && !player.lifestyle?.includes(item.id)) {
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
    <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fadeIn">
      <div className="bg-[#0b130e] border border-[#22E748]/40 rounded-3xl max-w-4xl w-full p-6 md:p-8 shadow-2xl relative max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-[#22E748]/10 border border-[#22E748]/30 rounded-xl text-[#22E748]">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-white">
                Tienda de Estilo & Vida
              </h2>
              <p className="text-xs text-gray-400">
                Invertí tu sueldo acumulado en propiedades, salud y comodidades que potencian tu carrera.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <div className="text-right">
              <span className="text-[10px] text-gray-400 font-bold block uppercase tracking-wider">
                Tu Patrimonio
              </span>
              <span className="text-lg font-black text-emerald-400 font-mono">
                ${(player.money).toLocaleString()}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category tabs & annual balance */}
        <div className="pt-3 pb-1 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map(c => (
              <button
                key={c.id}
                onClick={() => setCategory(c.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  category === c.id ? 'bg-[#22E748] text-black' : 'bg-white/5 text-gray-300 hover:bg-white/10'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
          {(finances.passiveIncome > 0 || finances.upkeep > 0 || estTax > 0 || hasVariableVentures) && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
              {finances.passiveIncome > 0 && <span className="text-[#22E748]">+${finances.passiveIncome.toLocaleString('es-AR')}/año</span>}
              {hasVariableVentures && <span className="text-sky-300">±negocios variables</span>}
              {finances.upkeep > 0 && <span className="text-red-400">−${finances.upkeep.toLocaleString('es-AR')}/año mant.</span>}
              {estTax > 0 && <span className="text-amber-300" title="Impuesto progresivo a ingresos >$1M y patrimonio >$5M">−${estTax.toLocaleString('es-AR')}/año imp. est.</span>}
            </div>
          )}
        </div>

        {/* Store Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-4 overflow-y-auto pr-1">
          {(category === 'all' || category === 'sponsors') && onSignSponsor && (
            <div className="md:col-span-2 p-4 rounded-2xl border border-sky-500/30 bg-sky-950/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-white">📣 Sponsor de la Temporada (1 por año)</h3>
                  <p className="text-xs text-gray-400">
                    {activeSponsor
                      ? `Contrato activo: ${activeSponsor.icon} ${activeSponsor.name}. Cobra al finalizar la temporada.`
                      : midSeason
                        ? 'Los acuerdos comerciales se firman antes de empezar la temporada.'
                        : 'Elegí un sponsor antes de simular la temporada: suma fijo según tu fama + bono por cumplir metas.'}
                  </p>
                </div>
                {activeSponsor && (
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded bg-[#22E748]/20 text-[#22E748] border border-[#22E748]/40">
                    ✓ Activo esta temporada
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {SPONSORS.map(sp => {
                  const isActive = player.sponsor === sp.id;
                  const enoughFame = (player.fame || 0) >= sp.minFame;
                  const canSign = !activeSponsor && !midSeason && !player.isRetired && enoughFame;
                  const fixed = sponsorFixedPay(sp, player.fame);
                  return (
                    <div
                      key={sp.id}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                        isActive ? 'border-[#22E748] bg-[#13241a]' : 'border-white/10 bg-black/35'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black text-white">{sp.icon} {sp.short}</span>
                          <span className="text-[10px] font-mono text-gray-400">Fama {sp.minFame}+</span>
                        </div>
                        <p className="text-[11px] font-mono text-[#22E748] mt-1">
                          +${fixed.toLocaleString('es-AR')} fijo · +${sp.goalBonus.toLocaleString('es-AR')} bono
                        </p>
                        <p className="text-[10px] text-gray-300 mt-1 leading-snug">{sp.desc}</p>
                        <p className="text-[10px] text-sky-300 mt-1 leading-snug">Meta: {sp.goalDesc}</p>
                      </div>
                      <button
                        type="button"
                        disabled={!canSign}
                        onClick={() => { sound.playCoin(); onSignSponsor(sp.id); }}
                        className={`w-full py-1.5 rounded-lg text-[11px] font-black transition-all ${
                          isActive
                            ? 'bg-[#22E748]/20 text-[#22E748] border border-[#22E748]/40'
                            : canSign
                              ? 'bg-[#22E748] hover:bg-[#16a34a] text-black cursor-pointer'
                              : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                        }`}
                      >
                        {isActive ? '✓ Firmado' : !enoughFame ? `Requiere ${sp.minFame} fama` : activeSponsor ? 'Ya tenés sponsor' : midSeason ? 'Entre temporadas' : 'Firmar sponsor'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {(category === 'all' || category === 'social') && onContributeClub && (
            <div className="md:col-span-2 p-4 rounded-2xl border border-amber-500/30 bg-amber-950/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-black/40 rounded-xl border border-amber-500/20 shrink-0">
                  <Landmark className="w-6 h-6 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Invertir en {player.currentClub?.shortName || 'tu Club'} (1 por temporada)</h3>
                  <p className="text-xs text-gray-400">Financiá obras en el predio e inferiores: +{CLUB_CONTRIBUTION.idolatry} idolatría, +{CLUB_CONTRIBUTION.dt} DT y +{CLUB_CONTRIBUTION.clubRepDelta} nivel para tu club.</p>
                </div>
              </div>
              <button
                onClick={handleDonate}
                disabled={!canDonate}
                className={`px-4 py-2 rounded-xl text-xs font-black shrink-0 transition-all ${
                  canDonate ? 'bg-amber-400 hover:bg-amber-300 text-black cursor-pointer' : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                }`}
              >
                {clubDone ? '✓ Aportado este año' : `Aportar $${CLUB_CONTRIBUTION.cost.toLocaleString('es-AR')}`}
              </button>
            </div>
          )}

          {(category === 'all' || category === 'propiedades' || category === 'proyectos') && (
            <div className="md:col-span-2 p-4 rounded-2xl border border-emerald-500/30 bg-emerald-950/15 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-white">🏡 Nivel de vida y Residencia</h3>
                  <p className="text-xs text-gray-400">
                    Define tu bienestar base fuera de la cancha. El costo anual incluye vivienda, familia y colegios según tu hogar.
                  </p>
                </div>
                <span className="text-[11px] font-mono text-emerald-300">
                  Actual: {currentRes.name} (−${finances.residence.total.toLocaleString('es-AR')}/año)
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
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                        isCurrent ? 'border-[#22E748] bg-[#13241a]' : 'border-white/10 bg-black/35'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-black text-white">{lv.name}</span>
                          <span className="text-[10px] font-mono text-emerald-300">Base {lv.wellbeingTarget}</span>
                        </div>
                        <p className="text-[11px] font-mono text-red-300 mt-1">
                          −${costs.total.toLocaleString('es-AR')}/año total
                        </p>
                        {(costs.familyCost > 0 || costs.schooling > 0) && (
                          <p className="text-[10px] text-gray-400 mt-0.5 leading-snug">
                            Vivienda ${costs.housing.toLocaleString('es-AR')}
                            {costs.familyCost > 0 ? ` · Familia $${costs.familyCost.toLocaleString('es-AR')}` : ''}
                            {costs.schooling > 0 ? ` · Colegios $${costs.schooling.toLocaleString('es-AR')}` : ''}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!canSelect}
                        onClick={() => { sound.playCoin(); onChangeResidence(lv.id); }}
                        className={`w-full py-1.5 rounded-lg text-[11px] font-black transition-all ${
                          isCurrent
                            ? 'bg-[#22E748]/20 text-[#22E748] border border-[#22E748]/40'
                            : canSelect
                              ? 'bg-[#22E748] hover:bg-[#16a34a] text-black cursor-pointer'
                              : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                        }`}
                      >
                        {isCurrent
                          ? '✓ Residencia actual'
                          : !onChangeResidence || player.isRetired
                            ? 'Solo en actividad'
                            : !canAffordMove
                              ? `Falta $${(costs.moveCost - (player.money ?? 0)).toLocaleString('es-AR')}`
                              : costs.moveCost > 0
                                ? `Mudarse ($${costs.moveCost.toLocaleString('es-AR')})`
                                : 'Elegir (Sin costo)'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {filteredItems.map(item => {
            const isOwned = player.lifestyle?.includes(item.id);
            const canAfford = player.money >= item.cost;

            return (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                  isOwned
                    ? 'border-emerald-600/50 bg-emerald-950/20'
                    : 'border-white/10 bg-[#0e1712] hover:border-white/20'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between mb-2">
                    <div className="p-2 bg-black/40 rounded-xl border border-white/5">
                      {iconMap[item.icon] || <Car className="w-6 h-6 text-white" />}
                    </div>
                    <div className="text-right">
                      {isOwned ? (
                        <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center space-x-1">
                          <Check className="w-3 h-3 inline mr-1" />
                          Comprado
                        </span>
                      ) : (
                        <span className="text-sm font-black text-white font-mono block">
                          ${item.cost.toLocaleString()}
                        </span>
                      )}
                      {item.upkeep > 0 && (
                        <span className="text-[10px] font-mono text-red-400 block mt-0.5">−${item.upkeep.toLocaleString()}/año mant.</span>
                      )}
                      {item.passiveIncome > 0 && (
                        <span className="text-[10px] font-mono text-[#22E748] block mt-0.5">+${item.passiveIncome.toLocaleString()}/año</span>
                      )}
                      {item.variableIncome && (
                        <span className="text-[10px] font-mono text-sky-300 block mt-0.5">
                          {item.variableIncome.min.toLocaleString()} a +${item.variableIncome.max.toLocaleString()}/año
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="text-base font-black text-white mb-1">
                    {item.name}
                  </h3>
                  <p className="text-xs text-gray-400 mb-3 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-bold text-[#22E748] block">
                      ⚡ {item.perk || item.retirementProject?.epilogue}
                    </span>
                    {item.retirementProject && (
                      <span className="text-[10px] text-amber-200/80 block mt-0.5">
                        🌅 Post-retiro:
                        {item.retirementProject.budget ? ` +$${item.retirementProject.budget.toLocaleString('es-AR')} presupuesto DT` : ''}
                        {item.retirementProject.prestige ? ` +${item.retirementProject.prestige} prestigio DT` : ''}
                      </span>
                    )}
                  </div>

                  {!isOwned && (
                    <button
                      onClick={() => handleBuy(item)}
                      disabled={!canAfford}
                      className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all ${
                        canAfford
                          ? 'bg-[#22E748] hover:bg-[#16a34a] text-black active:scale-95 cursor-pointer'
                          : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                      }`}
                    >
                      {canAfford ? "Comprar" : "Falta Dinero"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Close Button Footer */}
        <div className="pt-4 border-t border-white/10 flex justify-end flex-shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs transition-all"
          >
            Volver a la Carrera
          </button>
        </div>
      </div>
    </div>
  );
}
