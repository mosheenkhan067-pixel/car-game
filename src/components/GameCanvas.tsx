import { useEffect, useRef } from 'react';
import { RacingEngine } from '../game/RacingEngine';
import type { SoundEngine } from '../audio/SoundEngine';
import type {
  ControlState,
  GameEventToast,
  GameStatsSummary,
  HudTelemetry,
} from '../types/game';

interface GameCanvasProps {
  sound: SoundEngine;
  controls: ControlState;
  onEngineReady: (engine: RacingEngine | null) => void;
  onHudUpdate: (telemetry: HudTelemetry) => void;
  onToast: (toast: GameEventToast) => void;
  onGameOver: (summary: GameStatsSummary) => void;
}

export function GameCanvas({
  sound,
  controls,
  onEngineReady,
  onHudUpdate,
  onToast,
  onGameOver,
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);

  const callbacksRef = useRef({ onHudUpdate, onToast, onGameOver });

  useEffect(() => {
    callbacksRef.current = { onHudUpdate, onToast, onGameOver };
  }, [onHudUpdate, onToast, onGameOver]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const engine = new RacingEngine(container, sound, {
      onHudUpdate: (t) => callbacksRef.current.onHudUpdate(t),
      onToast: (toast) => callbacksRef.current.onToast(toast),
      onGameOver: (summary) => callbacksRef.current.onGameOver(summary),
    });

    engineRef.current = engine;
    onEngineReady(engine);

    return () => {
      onEngineReady(null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [sound, onEngineReady]);

  useEffect(() => {
    engineRef.current?.setControls(controls);
  }, [controls]);

  return <div ref={containerRef} className="game-canvas-container" />;
}
