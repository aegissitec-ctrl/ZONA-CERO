import type { CityMapData } from '../game/map';
import { WEAPON_ORDER, WEAPONS } from '../game/rules';
import type { HudSnapshot, WeaponId } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  map: CityMapData;
  onSelectWeapon: (id: WeaponId) => void;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
}

export function GameHud({
  hud,
  map,
  onSelectWeapon,
  onToggleMute,
  onPause,
  onRestart,
}: GameHudProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const ghostPct = Math.max(hpPct, Math.min(100, (hud.ghostHp / Math.max(1, hud.maxHp)) * 100));
  const fullCharges = Math.floor(hud.stamina);
  const partialCharge = hud.stamina - fullCharges;

  const hpStatusLabel = hud.hp <= hud.maxHp * 0.25 ? 'CRÍTICO' : hud.hp <= hud.maxHp * 0.55 ? 'HERIDO' : 'ESTABLE';

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* TOP PERIMETER ROW */}
      <div className="flex items-start justify-between gap-4">
        {/* Top-Left: Vitality Bar + Stamina Pips + Scrap */}
        <div className="flex flex-col gap-2 min-w-[230px] max-w-[270px] bg-[#0e1114]/85 border border-[#282e35] px-3.5 py-2.5 shadow-lg">
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex items-center gap-2">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" fill="#14181c" stroke="#090a0b" strokeWidth="2" />
                <path d="M10 7h4v3h3v4h-3v3h-4v-3H7v-4h3V7z" fill="#ef4444" />
              </svg>
              <span className="text-[11px] font-semibold tracking-wider text-[#9ca3af] uppercase">
                Salud · {hpStatusLabel}
              </span>
            </div>
            <span className="font-mono text-sm font-bold text-[#f4f1ea] tabular-nums">
              {hud.hp}/{hud.maxHp}
            </span>
          </div>

          {/* Continuous health bar with trailing damage ghost bar */}
          <div className="relative h-2.5 w-full bg-[#1a1f24] overflow-hidden border border-[#090a0b]">
            <div
              className="absolute inset-0 origin-left bg-[#fca5a5]/60"
              style={{ transform: `scaleX(${ghostPct / 100})` }}
            />
            <div
              className="absolute inset-0 origin-left"
              style={{
                transform: `scaleX(${hpPct / 100})`,
                backgroundColor: hud.hp <= hud.maxHp * 0.25 ? '#ef4444' : hud.hp <= hud.maxHp * 0.55 ? '#f59e0b' : '#22c55e',
              }}
            />
          </div>

          {/* Stamina dash pips & Scrap counter */}
          <div className="flex items-center justify-between gap-3 pt-0.5">
            <div className="flex items-center gap-1.5" aria-label={`Energía de esquiva ${fullCharges} de ${hud.maxStamina}`}>
              <span className="text-[10px] font-semibold tracking-wider text-[#8e959e] uppercase mr-1">
                Esquiva
              </span>
              {Array.from({ length: hud.maxStamina }).map((_, idx) => {
                const isFull = idx < fullCharges;
                const isCharging = idx === fullCharges;
                return (
                  <div
                    key={idx}
                    className="relative h-2 w-7 bg-[#1a1f24] border border-[#090a0b] overflow-hidden"
                  >
                    {isFull && <div className="h-full w-full bg-[#38bdf8]" />}
                    {isCharging && (
                      <div
                        className="h-full w-full origin-left bg-[#0284c7]/70"
                        style={{ transform: `scaleX(${Math.max(0, Math.min(1, partialCharge))})` }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#fbbf24] tabular-nums">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="12" cy="12" r="7" fill="#f59e0b" stroke="#090a0b" strokeWidth="2" />
                <circle cx="12" cy="12" r="2.5" fill="#181b1e" />
              </svg>
              <span data-testid="scrap-value">{hud.scrap}</span>
            </div>
          </div>
        </div>

        {/* Top-Center: Compact Wave Readout */}
        <div className="flex flex-col items-center">
          <div className="bg-[#0e1114]/88 border border-[#282e35] px-5 py-2 shadow-lg text-center">
            <div className="flex items-baseline justify-center gap-3">
              <span className="font-display text-2xl font-bold tracking-wide text-[#f4f1ea] tabular-nums">
                OLEADA <span data-testid="wave-number">{hud.wave}</span>
              </span>
              <span className="text-[#4b5563]" aria-hidden="true">·</span>
              <span className="font-mono text-sm font-bold text-[#f59e0b] tabular-nums">
                {hud.phase === 'intermission'
                  ? 'Suministros'
                  : `${hud.zombiesRemaining} restantes`}
              </span>
            </div>
          </div>

          {hud.announcement && (
            <div className="mt-3 px-5 py-1.5 bg-[#090b0c]/90 border border-[#d97706]/60 font-display text-lg tracking-[0.18em] text-[#fde68a] uppercase hud-text-shadow">
              {hud.announcement}
            </div>
          )}
        </div>

        {/* Top-Right: Score + Combo + Compact Utility Buttons */}
        <div className="flex items-start gap-2.5">
          <div className="bg-[#0e1114]/85 border border-[#282e35] px-3.5 py-2 shadow-lg text-right">
            <div className="text-[10px] font-semibold tracking-wider text-[#9ca3af] uppercase">
              Puntos {hud.combo > 1 ? `· x${hud.combo}` : ''}
            </div>
            <div
              data-testid="score-value"
              className="font-mono text-xl font-bold leading-tight text-[#f4f1ea] tabular-nums"
            >
              {hud.score}
            </div>
          </div>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              tabIndex={-1}
              aria-label={hud.muted ? 'Activar sonido [M]' : 'Silenciar [M]'}
              title={hud.muted ? 'Activar sonido [M]' : 'Silenciar [M]'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-10 w-10 items-center justify-center border border-[#282e35] bg-[#0e1114]/88 text-[#d4cfc4] hover:border-[#d97706] hover:text-white transition-colors"
            >
              {hud.muted ? (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 5L6 9H2v6h4l5 4V5z" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
              )}
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pausa [P]"
              title="Pausa [P]"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-10 w-10 items-center justify-center border border-[#282e35] bg-[#0e1114]/88 text-[#d4cfc4] hover:border-[#d97706] hover:text-white transition-colors"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
                <rect x="6" y="4" width="4" height="16" />
                <rect x="14" y="4" width="4" height="16" />
              </svg>
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="Reiniciar partida"
              title="Reiniciar partida"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="flex h-10 w-10 items-center justify-center border border-[#282e35] bg-[#0e1114]/88 text-[#d4cfc4] hover:border-[#d97706] hover:text-white transition-colors"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* BOTTOM PERIMETER ROW */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Weapons Hotbar + Grenades */}
        <div className="flex flex-wrap items-end gap-2 pointer-events-auto">
          {WEAPON_ORDER.map((wId) => {
            const def = WEAPONS[wId];
            const slot = hud.weapons[wId];
            const isActive = hud.activeWeapon === wId;
            return (
              <button
                key={wId}
                type="button"
                tabIndex={-1}
                disabled={!slot.unlocked}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectWeapon(wId);
                }}
                className={`flex flex-col items-start px-3 py-2 border text-left transition-colors min-w-[130px] ${
                  !slot.unlocked
                    ? 'bg-[#0b0d0f]/75 border-[#1f2429] text-[#525861] cursor-not-allowed'
                    : isActive
                    ? 'bg-[#1a1f24]/95 border-[#d97706] text-[#f4f1ea] shadow-lg'
                    : 'bg-[#0e1114]/85 border-[#282e35] text-[#a6a195] hover:border-[#4b5563] hover:text-white'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold text-[#d97706]">[{def.key}]</span>
                  <span className="font-mono text-xs font-bold tabular-nums">
                    {!slot.unlocked
                      ? 'BLOQ.'
                      : isActive && hud.isReloading
                      ? 'RECARGA'
                      : def.unlimitedReserve
                      ? `${slot.mag}/∞`
                      : `${slot.mag}/${slot.reserve}`}
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-semibold leading-tight whitespace-nowrap">
                  {def.name}
                </div>
                <div className="text-[10px] text-[#7c838d] leading-tight whitespace-nowrap">
                  {def.role}
                </div>
              </button>
            );
          })}

          {/* Grenade Stock Indicator */}
          <div className="flex flex-col items-start px-3 py-2 border border-[#282e35] bg-[#0e1114]/85 text-[#d4cfc4] min-w-[92px]">
            <div className="flex w-full items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold text-[#84cc16]">[G]</span>
              <span className="font-mono text-xs font-bold tabular-nums">
                {hud.grenades}/{hud.maxGrenades}
              </span>
            </div>
            <div className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold leading-tight">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
                <circle cx="12" cy="14" r="6" fill="#65a30d" stroke="#090a0b" strokeWidth="2" />
                <rect x="9" y="5" width="6" height="3" fill="#e5e7eb" />
              </svg>
              <span>Granada</span>
            </div>
            <div className="text-[10px] text-[#7c838d] leading-tight whitespace-nowrap">
              Explosivo área
            </div>
          </div>
        </div>

        {/* Bottom-Right: Compact Radar Minimap projecting real city geometry */}
        <div className="hidden sm:block bg-[#0e1114]/88 border border-[#282e35] p-1.5 shadow-lg">
          <svg
            viewBox={`0 0 ${map.width} ${map.height}`}
            className="w-36 h-[104px] block bg-[#14171a]"
            aria-label="Radar de la ciudad"
          >
            {/* Real buildings and major structures */}
            {map.obstacles.map((o) =>
              o.kind === 'building' || o.kind === 'monument' || o.kind === 'truck_trailer' ? (
                <rect
                  key={o.id}
                  x={o.x}
                  y={o.y}
                  width={o.w}
                  height={o.h}
                  fill={o.kind === 'building' ? '#2d333b' : '#404854'}
                />
              ) : null
            )}
            {/* Zombies & pickups */}
            {hud.blips.map((b, idx) => (
              <circle
                key={idx}
                cx={b.x}
                cy={b.y}
                r={b.kind === 'brute' ? 36 : b.kind === 'pickup' ? 24 : 20}
                fill={
                  b.kind === 'pickup'
                    ? '#4ade80'
                    : b.kind === 'brute'
                    ? '#f97316'
                    : '#ef4444'
                }
              />
            ))}
            {/* Player position */}
            <circle cx={hud.playerX} cy={hud.playerY} r={34} fill="#fde047" />
          </svg>
        </div>
      </div>
    </div>
  );
}
