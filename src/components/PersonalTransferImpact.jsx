import React from 'react';
import { getTransferPersonalImpact } from '../game/personalLife';

const CULTURE = {
  continuity: { label: 'Continuidad local', tone: 'bg-emerald-950 text-emerald-200' },
  'shared-language': { label: 'Mismo idioma', tone: 'bg-emerald-950 text-emerald-200' },
  familiar: { label: 'Destino conocido', tone: 'bg-emerald-950 text-emerald-200' },
  adjustment: { label: 'Adaptación cultural', tone: 'bg-sky-950 text-sky-200' },
  shock: { label: 'Choque cultural', tone: 'bg-amber-950 text-amber-200' },
};

const FAMILY = {
  stable: { label: 'Estabilidad familiar', tone: 'bg-emerald-950 text-emerald-200' },
  transition: { label: 'Mudanza familiar', tone: 'bg-sky-950 text-sky-200' },
  shock: { label: 'Choque familiar', tone: 'bg-amber-950 text-amber-200' },
};

export default function PersonalTransferImpact({ player, club, detailed = false }) {
  if (!player?.currentClub || !club) return null;
  const impact = getTransferPersonalImpact(player, club);
  const labels = [CULTURE[impact.culture], FAMILY[impact.family]].filter(Boolean);
  return (
    <div className="mt-1 space-y-0.5">
      <div className="flex flex-wrap gap-1">
        {labels.map(({ label, tone }) => (
          <span key={label} className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${tone}`}>{label}</span>
        ))}
      </div>
      {detailed && impact.countryChanged && (
        <p className="text-[11px] leading-snug text-gray-300">
          {impact.languageName} · Adaptación prevista {impact.score}/100
          {impact.wellbeingLoss > 0 && ` · −${impact.wellbeingLoss} bienestar al mudarte`}
          {impact.partnerLoss > 0 && ` · −${impact.partnerLoss} felicidad de pareja`}
          {impact.childLoss > 0 && ` · hasta −${impact.childLoss} afinidad con tus hijos`}
        </p>
      )}
    </div>
  );
}
