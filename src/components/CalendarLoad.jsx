import React from 'react';

const COMPETITIONS = {
  league: 'Liga',
  cup: 'Copa local',
  continental: 'Copa internacional',
  national: 'Selección',
  supercups: 'Supercopas',
};

export default function CalendarLoad({ condition, previous, fatigue = condition?.fatigue, recovery, limitedAppearances = 0, energy = condition?.endEnergy }) {
  if (!condition && !recovery && !fatigue) return null;
  const load = Object.entries(COMPETITIONS).map(([key, label]) => ({
    label,
    minutes: (condition?.load.byCompetition[key] || 0) + (previous?.load.byCompetition[key] || 0),
  })).filter(item => item.minutes > 0);
  const level = fatigue >= 30 ? 'alta' : fatigue >= 12 ? 'media' : 'baja';
  const tone = fatigue >= 30 ? 'text-red-300' : fatigue >= 12 ? 'text-amber-300' : 'text-emerald-300';
  return (
    <section aria-label="Carga del calendario" className="rounded-xl border border-white/10 bg-black/25 p-2.5 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <strong className="text-white">Carga del calendario</strong>
        <span className={tone}>Fatiga {level}{Number.isFinite(energy) ? ` · Energía ${energy}%` : ''}</span>
      </div>
      {load.length > 0 && (
        <dl aria-label="Minutos estimados por competición" className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-gray-300">
          {load.map(({ label, minutes }) => (
            <div key={label} className="flex gap-1">
              <dt>{label}</dt>
              <dd className="font-mono text-white">≈{minutes.toLocaleString('es-AR')} min</dd>
            </div>
          ))}
        </dl>
      )}
      {limitedAppearances > 0 && <p className="text-[10px] text-sky-200">Vuelta gradual en {limitedAppearances} fechas.</p>}
      {recovery && (
        <p className="text-[10px] text-sky-200">
          {recovery.out > 0 ? `Rehabilitación · ${recovery.out} fechas afuera` : 'Alta médica · vuelta gradual'}
          {recovery.ramp > 0 ? ` · ${recovery.ramp} fechas con carga limitada` : ''}
        </p>
      )}
    </section>
  );
}