import React, { useState, useEffect, useRef } from 'react';
import {
  Trophy, Dumbbell, ShoppingBag, BookOpen, Volume2, VolumeX, Play, RotateCcw,
  Coins, Save, Crown, Award, Briefcase, Globe, Menu, Megaphone, Download, WifiOff, RefreshCw,
} from 'lucide-react';
import { getActiveSponsorIds, SPONSOR_SECTORS } from '../data/store';
import { getPwaState, subscribePwa, triggerPwaInstall, applyPwaUpdate } from '../utils/pwa';
import { sound } from '../utils/audio';

const TABS = [
  { id: 'carrera', label: 'Carrera', Icon: Play },
  { id: 'vitrina', label: 'Palmarés', Icon: Trophy },
  { id: 'entrenamiento', label: 'Entrenar', Icon: Dumbbell },
];

function IconButton({ onClick, title, children, accent = 'hover:text-white', className = '' }) {
  return (
    <button
      onClick={() => { sound.playClick(); onClick(); }}
      className={`icon-btn ${accent} ${className}`}
      title={title}
      aria-label={title}
    >
      {children}
    </button>
  );
}

export default function AppHeader({
  player,
  activeTab,
  onTab,
  activeSlot,
  isMuted,
  onToggleSound,
  onOpen, // (modalName) => void
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [volume, setVolume] = useState(() => sound.getVolume());
  const [pwa, setPwa] = useState(() => getPwaState());
  const [iosTipOpen, setIosTipOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => subscribePwa(setPwa), []);

  const handleSelectVolume = (nextVol) => {
    const applied = sound.setVolume(nextVol);
    setVolume(applied);
    if ((applied === 0) !== isMuted) onToggleSound?.();
    if (applied > 0) sound.playClick();
  };

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menuOpen]);

  const secondary = [
    { id: 'quickCup', label: 'Torneo Rápido', hint: 'Copa o Mundial en 10 min', Icon: Trophy, color: 'text-amber-300' },
    { id: 'manager', label: 'Modo DT', hint: 'Dirigí clubes tras el retiro', Icon: Briefcase, color: 'text-sky-400' },
    { id: 'world', label: 'Atlas del Mundo', hint: 'Ligas, clubes y rankings', Icon: Globe, color: 'text-emerald-300' },
    { id: 'hall', label: 'Salón de la Fama', hint: 'Tus carreras históricas', Icon: Crown, color: 'text-yellow-400' },
    { id: 'achievements', label: 'Logros', hint: 'Hitos desbloqueados', Icon: Award, color: 'text-[#22E748]' },
    { id: 'guide', label: 'Guía del juego', hint: 'Cómo funcionan las mecánicas', Icon: BookOpen, color: 'text-gray-300' },
  ];

  return (
    <>
      <header className="app-header sticky top-0 z-40 px-3 sm:px-4 py-2.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <button className="flex items-center gap-2.5 cursor-pointer min-w-0" onClick={() => onTab('carrera')} aria-label="Ir a la carrera">
            <div className="logo-badge">⚽</div>
            <div className="text-left leading-none">
              <span className="block font-display text-xl sm:text-2xl text-white tracking-wide">EL ÍDOLO</span>
              <span className="hidden sm:block text-[9px] uppercase tracking-[0.25em] text-[#22E748] font-bold">Carrera de fútbol</span>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/5">
            {TABS.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => { sound.playClick(); onTab(id); }}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === id ? 'bg-[#22E748] text-black shadow-md' : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1.5">
            {!pwa.isOnline && (
              <span
                className="flex items-center gap-1 px-2 py-1 rounded-xl bg-amber-500/15 border border-amber-400/35 text-amber-200 text-[10px] font-black"
                title="Sin conexión: tus partidas se guardan localmente en el dispositivo"
              >
                <WifiOff className="w-3 h-3" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}

            {pwa.updateReady && (
              <button
                type="button"
                onClick={() => { sound.playClick(); applyPwaUpdate(); }}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#22E748] text-black text-xs font-black hover:brightness-110 transition-all cursor-pointer"
                title="Hay una nueva versión lista sin perder tu partida"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Actualizar</span>
              </button>
            )}

            {pwa.canInstall && !pwa.isInstalled && (
              <button
                type="button"
                onClick={() => { sound.playClick(); triggerPwaInstall(); }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs font-black text-emerald-200 transition-all cursor-pointer"
                title="Instalar El Ídolo como aplicación"
                aria-label="Instalar App"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Instalar</span>
              </button>
            )}

            <div className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 font-mono text-xs font-black" title="Monedas de Potrero">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span>{player?.coins ?? 0}</span>
            </div>

            <button
              onClick={() => { sound.playClick(); onOpen('sponsors'); }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 hover:text-sky-300 transition-all cursor-pointer"
              title="Agencia de Sponsors por Rubro"
              aria-label="Sponsors"
            >
              <Megaphone className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Sponsors</span>
              {player && (
                <span className="text-[10px] font-mono font-black px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-400/25">
                  {getActiveSponsorIds(player).length}/{Object.keys(SPONSOR_SECTORS).length}
                </span>
              )}
            </button>

            <button
              onClick={() => { sound.playClick(); onOpen('store'); }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-gray-200 hover:text-[#22E748] transition-all cursor-pointer"
              title="Tienda de Estilo & Vida"
              aria-label="Tienda"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#22E748]" />
              <span className="hidden sm:inline">Tienda</span>
            </button>

            <IconButton onClick={() => onOpen('saves')} title={`Partidas guardadas (ranura #${activeSlot})`} accent="hover:text-amber-400">
              <Save className="w-4 h-4" />
            </IconButton>

            <IconButton onClick={onToggleSound} title={isMuted ? 'Activar sonido' : 'Silenciar'}>
              {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-[#22E748]" />}
            </IconButton>

            <div className="relative" ref={menuRef}>
              <button
                onClick={() => { sound.playClick(); setMenuOpen(o => !o); }}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  menuOpen
                    ? 'bg-white/15 border-white/25 text-white'
                    : 'bg-white/5 hover:bg-white/10 border-white/10 text-gray-200'
                }`}
                title="Más modos y opciones"
                aria-label="Más opciones"
                aria-expanded={menuOpen}
              >
                <Menu className="w-4 h-4" />
                <span className="hidden sm:inline">Más</span>
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-[#0c1610] border border-white/15 shadow-2xl p-1.5 animate-pop origin-top-right z-50">
                  {secondary.map(({ id, label, hint, Icon, color }) => (
                    <button
                      key={id}
                      onClick={() => { sound.playClick(); setMenuOpen(false); onOpen(id); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${color}`} />
                      <div className="min-w-0">
                        <span className="block text-xs font-bold text-white leading-tight">{label}</span>
                        <span className="block text-[10px] text-gray-400 leading-tight truncate">{hint}</span>
                      </div>
                    </button>
                  ))}
                  <div className="my-1 border-t border-white/10" />
                  <div className="px-3 py-1.5 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-gray-400">Volumen</span>
                    <div className="flex items-center gap-1">
                      {[
                        { label: '0%', val: 0 },
                        { label: '50%', val: 0.5 },
                        { label: '100%', val: 1 },
                      ].map(opt => {
                        const active = isMuted ? opt.val === 0 : Math.abs(volume - opt.val) < 0.25 && opt.val > 0;
                        return (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => handleSelectVolume(opt.val)}
                            className={`px-2 py-0.5 rounded text-[10px] font-black cursor-pointer transition-colors ${
                              active ? 'bg-[#22E748] text-black' : 'bg-white/5 text-gray-300 hover:bg-white/15'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="my-1 border-t border-white/10" />
                  {!pwa.isInstalled && (pwa.canInstall || pwa.isIos) && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          if (pwa.canInstall) {
                            setMenuOpen(false);
                            triggerPwaInstall();
                          } else {
                            setIosTipOpen(v => !v);
                          }
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-emerald-500/10 transition-colors cursor-pointer"
                      >
                        <Download className="w-4 h-4 shrink-0 text-[#22E748]" />
                        <div className="min-w-0">
                          <span className="block text-xs font-bold text-emerald-200 leading-tight">Instalar App</span>
                          <span className="block text-[10px] text-gray-400 leading-tight">Jugá sin internet en pantalla completa</span>
                        </div>
                      </button>
                      {iosTipOpen && pwa.isIos && (
                        <p className="px-3 pb-2 text-[10px] text-emerald-200/90 leading-snug">
                          En iPhone/iPad: tocá <strong>Compartir</strong> y elegí <strong>Agregar a inicio</strong>.
                        </p>
                      )}
                      <div className="my-1 border-t border-white/10" />
                    </>
                  )}
                  <button
                    onClick={() => { sound.playClick(); setMenuOpen(false); onOpen('newGame'); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left hover:bg-red-500/10 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0 text-red-400" />
                    <span className="text-xs font-bold text-red-300">Nueva carrera</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bottom-nav">
        <div className="grid grid-cols-3">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => { sound.playClick(); onTab(id); }}
              className={`py-2.5 flex flex-col items-center gap-0.5 text-[11px] font-bold cursor-pointer ${activeTab === id ? 'text-[#22E748]' : 'text-gray-400'}`}
            >
              <Icon className="w-5 h-5" />
              {label}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
