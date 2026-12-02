import { useEffect, useMemo, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { GameOverModal, PauseModal } from './components/StatusModal';
import { SupplyModal } from './components/SupplyModal';
import { TitleScreen } from './components/TitleScreen';
import { ZombieSurvivalEngine } from './game/engine';
import { createCityMap } from './game/map';
import type { HudSnapshot, RunSnapshot } from './game/types';

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ZombieSurvivalEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [runSnapshot, setRunSnapshot] = useState<RunSnapshot | null>(null);
  const activeMap = useMemo(() => createCityMap(hud?.mapId ?? 'intersection'), [hud?.mapId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new ZombieSurvivalEngine(canvas, {
      onHudUpdate: (snap) => setHud(snap),
      onGameOver: (run) => setRunSnapshot(run),
    });
    engineRef.current = engine;
    engine.start();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startNewGame();
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const state = hud?.state ?? 'title';

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0d0e]">
      {/* Full-bleed Canvas2D Arena */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className={`block h-full w-full ${
          state === 'playing' && hud?.phase === 'wave' ? 'cursor-none' : 'cursor-default'
        }`}
      />

      {/* Title Screen */}
      {state === 'title' && hud && (
        <TitleScreen
          difficulty={hud.difficulty}
          mapId={hud.mapId}
          bestScore={hud.bestScore}
          muted={hud.muted}
          onSelectDifficulty={(d) => engineRef.current?.setDifficulty(d)}
          onSelectMap={(m) => engineRef.current?.setMap(m)}
          onStart={() => {
            setRunSnapshot(null);
            engineRef.current?.startNewGame();
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {/* Active Playing HUD */}
      {(state === 'playing' || state === 'paused') && hud && (
        <GameHud
          hud={hud}
          map={activeMap}
          onSelectWeapon={(w) => engineRef.current?.selectWeapon(w)}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onPause={() => engineRef.current?.pauseGame()}
          onRestart={() => {
            setRunSnapshot(null);
            engineRef.current?.startNewGame();
          }}
        />
      )}

      {/* Inter-wave Supply Cache */}
      {state === 'playing' && hud && hud.phase === 'intermission' && (
        <SupplyModal
          waveCompleted={hud.wave}
          scrap={hud.scrap}
          options={hud.supplyOptions}
          onBuy={(idx) => engineRef.current?.buySupplyOption(idx)}
          onNextWave={() => engineRef.current?.proceedToNextWave()}
        />
      )}

      {/* Pause Modal */}
      {state === 'paused' && (
        <PauseModal
          onResume={() => engineRef.current?.resumeGame()}
          onRestart={() => {
            setRunSnapshot(null);
            engineRef.current?.startNewGame();
          }}
          onMainMenu={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Game Over Modal */}
      {state === 'gameover' && runSnapshot && (
        <GameOverModal
          run={runSnapshot}
          onRetry={() => {
            setRunSnapshot(null);
            engineRef.current?.startNewGame();
          }}
          onMainMenu={() => {
            setRunSnapshot(null);
            engineRef.current?.returnToTitle();
          }}
        />
      )}
    </div>
  );
}
