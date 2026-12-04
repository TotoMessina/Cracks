import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { getFreeTimeOptions } from '../game/freeTime';

const formatMoney = amount => `$${amount.toLocaleString('es-AR')}`;

export default function FreeTimeModal({ player, decision, onChoose, onClose }) {
  const dialogRef = useRef(null);
  const [selectedId, setSelectedId] = useState(null);
  const { half, activity } = decision;
  const options = activity ? [] : getFreeTimeOptions(player);
  const selection = options.find(option => option.id === selectedId && !option.reason);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="free-time-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-y-auto overscroll-contain rounded-2xl border border-amber-400/30 bg-[#0b130e] text-white shadow-2xl backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-white/10 bg-[#0b130e] px-4 py-3 sm:px-5">
        <div>
          <h2 id="free-time-title" className="text-xl font-black">Tiempo Libre <span className="text-sm text-amber-300">· {half}ª rueda</span></h2>
          {!activity && <p className="mt-0.5 text-xs text-gray-300">Podés elegir una actividad antes de jugar esta rueda.</p>}
        </div>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="cursor-pointer rounded-lg bg-white/5 p-2 text-gray-200 hover:bg-white/15">
          <X className="h-4 w-4" />
        </button>
      </div>

      {activity ? (
        <div className="space-y-1 px-4 py-5 sm:px-5" aria-label="Actividad elegida">
          <p className="text-sm font-bold text-amber-200">✓ {activity.label}</p>
          {activity.note && <p className="text-xs text-gray-300">{activity.note}</p>}
        </div>
      ) : (
        <form onSubmit={event => { event.preventDefault(); if (selection) onChoose(selection.id); }}>
          <div role="group" aria-label="Actividades" className="grid gap-2 p-4 sm:grid-cols-2 sm:px-5">
            {options.map(option => (
              <label key={option.id} className={`flex items-start gap-2 rounded-xl border p-3 ${option.reason ? 'border-white/10 bg-black/20' : 'cursor-pointer border-white/15 bg-white/[0.03] hover:border-amber-400/60 has-checked:border-amber-400 has-checked:bg-amber-400/10'}`}>
                <input
                  type="radio"
                  name="free-time-activity"
                  value={option.id}
                  checked={selectedId === option.id}
                  disabled={Boolean(option.reason)}
                  onChange={() => setSelectedId(option.id)}
                  aria-labelledby={`free-time-label-${option.id}`}
                  aria-describedby={`free-time-${option.id}`}
                  className="mt-0.5 shrink-0 accent-amber-400"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs font-bold">
                    <span id={`free-time-label-${option.id}`}>{option.label}</span>
                    <span className="shrink-0 font-mono text-amber-200">{option.cost ? formatMoney(option.cost) : 'Gratis'}</span>
                  </span>
                  <span id={`free-time-${option.id}`} className="mt-1 block text-[11px] leading-snug text-gray-300">
                    {option.description}
                    {option.reason && <span className="mt-1 block text-amber-200">{option.reason}</span>}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-white/10 bg-[#0b130e] px-4 py-3 sm:px-5">
            <span className="text-xs text-gray-300">Disponible <strong className="font-mono text-white">{formatMoney(player.money ?? 0)}</strong></span>
            <button type="submit" disabled={!selection} className="cursor-pointer rounded-lg bg-amber-300 px-3 py-2 text-xs font-black text-black hover:bg-amber-200 disabled:cursor-default disabled:opacity-50">
              Confirmar actividad
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
