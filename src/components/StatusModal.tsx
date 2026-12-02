import type { RunSnapshot } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function PauseModal({ onResume, onRestart, onMainMenu }: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#06080a]/78">
      <section
        role="dialog"
        aria-labelledby="pause-title"
        className="w-full max-w-sm border border-[#2d333b] bg-[#111418] p-6 shadow-2xl"
      >
        <p className="text-xs font-semibold tracking-[0.2em] text-[#d97706] uppercase">
          Simulación Detenida
        </p>
        <h2
          id="pause-title"
          className="mt-1 font-display text-3xl font-bold tracking-wide text-[#f4f1ea]"
        >
          Pausa
        </h2>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 px-4 bg-[#d97706] hover:bg-[#ea580c] text-[#090a0b] font-display text-lg font-bold tracking-wider uppercase transition-colors"
          >
            Reanudar
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 px-4 border border-[#333a44] bg-[#171b20] hover:border-[#d97706] text-[#e5e7eb] font-medium text-sm transition-colors"
          >
            Reiniciar Partida
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 px-4 border border-[#282e35] bg-transparent hover:bg-[#1a1f24] text-[#9ca3af] hover:text-white font-medium text-sm transition-colors"
          >
            Menú Principal
          </button>
        </div>
      </section>
    </div>
  );
}

interface GameOverModalProps {
  run: RunSnapshot;
  onRetry: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({ run, onRetry, onMainMenu }: GameOverModalProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#080607]/84">
      <section
        role="dialog"
        aria-labelledby="gameover-title"
        className="w-full max-w-md border border-[#451a1a] bg-[#111316] p-6 shadow-2xl"
      >
        <p className="text-xs font-semibold tracking-[0.2em] text-[#ef4444] uppercase">
          Fin de la Partida
        </p>
        <h2
          id="gameover-title"
          className="mt-1 font-display text-3xl font-bold tracking-wide text-[#f4f1ea]"
        >
          Caído en Zona Cero
        </h2>

        <div className="mt-5 grid grid-cols-2 gap-3 border-y border-[#23272e] py-4">
          <div>
            <div className="text-xs text-[#9ca3af]">Oleada alcanzada</div>
            <div className="mt-0.5 font-mono text-2xl font-bold text-[#f4f1ea] tabular-nums">
              {run.wave}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9ca3af]">Zombis eliminados</div>
            <div className="mt-0.5 font-mono text-2xl font-bold text-[#f4f1ea] tabular-nums">
              {run.kills}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9ca3af]">Puntuación / Récord</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-[#fbbf24] tabular-nums">
              {run.score} <span className="text-xs text-[#9ca3af]">/ {run.bestScore}</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-[#9ca3af]">Precisión</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-[#e5e7eb] tabular-nums">
              {run.accuracy}%
            </div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onRetry}
            className="flex-1 py-3 px-5 bg-[#d97706] hover:bg-[#ea580c] text-[#090a0b] font-display text-lg font-bold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0"
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="py-3 px-4 border border-[#333a44] bg-[#171b20] hover:border-[#d97706] text-[#e5e7eb] font-medium text-sm transition-colors whitespace-nowrap shrink-0"
          >
            Menú
          </button>
        </div>
      </section>
    </div>
  );
}
