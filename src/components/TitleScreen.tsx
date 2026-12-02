import { MAP_CATALOG } from '../game/map';
import type { Difficulty, MapId } from '../game/types';

interface TitleScreenProps {
  difficulty: Difficulty;
  mapId: MapId;
  bestScore: number;
  muted: boolean;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectMap: (m: MapId) => void;
  onStart: () => void;
  onToggleMute: () => void;
}

const DIFFICULTIES: { id: Difficulty; label: string; activeClass: string }[] = [
  { id: 'recruit', label: 'Recluta', activeClass: 'bg-[#1e3a2f] text-[#bbf7d0]' },
  { id: 'normal', label: 'Superviviente', activeClass: 'bg-[#2a3037] text-white' },
  { id: 'hard', label: 'Veterano', activeClass: 'bg-[#78350f] text-[#fef3c7]' },
  { id: 'nightmare', label: 'Pesadilla', activeClass: 'bg-[#7f1d1d] text-white' },
];

export function TitleScreen({
  difficulty,
  mapId,
  bestScore,
  muted,
  onSelectDifficulty,
  onSelectMap,
  onStart,
  onToggleMute,
}: TitleScreenProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none"
      style={{
        background:
          'linear-gradient(95deg, rgba(8,10,12,0.92) 0%, rgba(8,10,12,0.72) 45%, rgba(8,10,12,0.18) 100%)',
      }}
    >
      {/* Top-right sound toggle only */}
      <div className="flex justify-end p-6 pointer-events-auto">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
          className="flex h-10 w-10 items-center justify-center border border-[#2d333b] bg-[#121518]/90 text-[#d4cfc4] transition-colors hover:border-[#d97706] hover:text-white focus-visible:outline-2 focus-visible:outline-[#f59e0b]"
        >
          {muted ? (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>
      </div>

      {/* Left-third negative-space focal lockup */}
      <main className="px-8 sm:px-14 lg:px-20 max-w-3xl pointer-events-auto">
        {/* Custom inline SVG emblem + title lockup */}
        <div className="mb-3 flex items-center gap-3.5">
          <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0" aria-hidden="true">
            <circle cx="24" cy="24" r="20" fill="#14181c" stroke="#d97706" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="10" fill="none" stroke="#ece8df" strokeWidth="1.75" strokeDasharray="4 3" />
            <line x1="24" y1="2" x2="24" y2="12" stroke="#d97706" strokeWidth="2.5" />
            <line x1="24" y1="36" x2="24" y2="46" stroke="#d97706" strokeWidth="2.5" />
            <line x1="2" y1="24" x2="12" y2="24" stroke="#d97706" strokeWidth="2.5" />
            <line x1="36" y1="24" x2="46" y2="24" stroke="#d97706" strokeWidth="2.5" />
            <circle cx="24" cy="24" r="2.8" fill="#ef4444" />
          </svg>
          <span className="text-xs font-medium tracking-[0.24em] text-[#d97706] uppercase">
            Distrito de Cuarentena
          </span>
        </div>

        <h1
          className="font-display text-6xl sm:text-7xl font-bold tracking-tight text-[#f4f1ea] leading-[0.95] hud-text-shadow"
          style={{ textWrap: 'balance' }}
        >
          ZONA CERO
        </h1>

        <p className="mt-3 max-w-md text-sm sm:text-base leading-relaxed text-[#b9b4a9]">
          Resiste oleadas constantes en las calles en ruinas, gestiona munición y mejora tu equipo con chatarra.
        </p>

        {/* Sector / Map selector */}
        <div className="mt-5">
          <div className="mb-1.5 text-[11px] font-semibold tracking-[0.16em] text-[#9ca3af] uppercase">
            Zona de despliegue
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 max-w-xl" role="group" aria-label="Mapa">
            {MAP_CATALOG.map((m) => {
              const active = mapId === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMap(m.id)}
                  className={`border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-[#d97706] bg-[#1a1f24]/95 text-[#f4f1ea]'
                      : 'border-[#2d333b] bg-[#121518]/90 text-[#9ca3af] hover:border-[#4b5563] hover:text-white'
                  }`}
                >
                  <div className="text-sm font-semibold leading-tight whitespace-nowrap">{m.name}</div>
                  <div className="mt-0.5 text-[11px] text-[#8e959e] leading-tight">{m.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Difficulty selector (4 levels) */}
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <div
            className="inline-flex flex-wrap border border-[#2d333b] bg-[#121518]/95 p-1"
            role="group"
            aria-label="Dificultad"
          >
            {DIFFICULTIES.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDifficulty(d.id)}
                className={`px-3.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  difficulty === d.id ? d.activeClass : 'text-[#9ca3af] hover:text-white'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          {bestScore > 0 && (
            <div className="text-sm text-[#a6a195] tabular-nums">
              Récord personal: <span className="font-mono font-bold text-[#f59e0b]">{bestScore}</span>
            </div>
          )}
        </div>

        {/* Primary CTA */}
        <div className="mt-5 flex items-center gap-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-9 py-3.5 bg-[#d97706] hover:bg-[#ea580c] active:translate-y-px text-[#090a0b] font-display text-xl font-bold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fde047]"
          >
            Jugar
          </button>
        </div>
      </main>

      {/* Flat borderless control hints in bottom safe margin */}
      <footer className="px-8 sm:px-14 lg:px-20 pb-6">
        <p className="text-xs sm:text-sm text-[#8e8a80] tracking-wide">
          WASD Mover · Ratón Apuntar y Disparar · R Recargar · Espacio Esquivar · G Granada · 1-4 Armas · Esc Pausa
        </p>
      </footer>
    </div>
  );
}
