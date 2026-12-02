import type { SupplyOption } from '../game/types';

interface SupplyModalProps {
  waveCompleted: number;
  scrap: number;
  options: SupplyOption[];
  onBuy: (index: number) => void;
  onNextWave: () => void;
}

export function SupplyModal({
  waveCompleted,
  scrap,
  options,
  onBuy,
  onNextWave,
}: SupplyModalProps) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center p-4 pointer-events-auto bg-[#06080a]/70">
      <section
        role="dialog"
        aria-labelledby="supply-title"
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto border border-[#2d333b] bg-[#111418] p-6 shadow-2xl"
      >
        <div className="flex items-baseline justify-between gap-4 border-b border-[#232830] pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] text-[#d97706] uppercase">
              Oleada {waveCompleted} Superada
            </p>
            <h2
              id="supply-title"
              className="mt-1 font-display text-2xl font-bold tracking-wide text-[#f4f1ea]"
            >
              Puesto de Suministros
            </h2>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[#9ca3af] uppercase tracking-wider">Chatarra</div>
            <div className="font-mono text-xl font-bold text-[#fbbf24] tabular-nums">{scrap}</div>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {options.map((opt, idx) => {
            const affordable = scrap >= opt.cost;
            const disabled = Boolean(opt.purchased || !affordable);
            return (
              <button
                key={`${opt.id}-${idx}`}
                type="button"
                disabled={disabled}
                onClick={() => onBuy(idx)}
                className={`flex flex-col justify-between border p-3.5 text-left transition-colors ${
                  opt.purchased
                    ? 'border-[#1f2937] bg-[#0c0e11] text-[#6b7280]'
                    : affordable
                    ? 'border-[#333a44] bg-[#171b20] text-[#f4f1ea] hover:border-[#d97706]'
                    : 'border-[#232830] bg-[#121519] text-[#6b7280] cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold leading-snug">{opt.title}</span>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                        opt.purchased
                          ? 'text-[#22c55e]'
                          : opt.cost === 0
                          ? 'text-[#4ade80]'
                          : affordable
                          ? 'text-[#fbbf24]'
                          : 'text-[#ef4444]'
                      }`}
                    >
                      {opt.purchased ? 'ADQUIRIDO' : opt.cost === 0 ? 'GRATIS' : `${opt.cost} CH`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#9ca3af]">{opt.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onNextWave();
            }}
            className="px-6 py-2.5 bg-[#d97706] hover:bg-[#ea580c] text-[#090a0b] font-display text-lg font-bold tracking-wider uppercase transition-colors whitespace-nowrap shrink-0"
          >
            Siguiente Oleada
          </button>
        </div>
      </section>
    </div>
  );
}
