import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SoundEngine } from './audio/SoundEngine';
import { GameCanvas } from './components/GameCanvas';
import { GameOverModal } from './components/GameOverModal';
import { HUD } from './components/HUD';
import { MainMenu } from './components/MainMenu';
import { MobileControls } from './components/MobileControls';
import { PauseModal } from './components/PauseModal';
import type { RacingEngine } from './game/RacingEngine';
import type {
  ControlState,
  GameEventToast,
  GamePhase,
  GameStatsSummary,
  HudTelemetry,
} from './types/game';

const INITIAL_CONTROLS: ControlState = {
  left: false,
  right: false,
  accelerate: false,
  brake: false,
  nitro: false,
};

const INITIAL_TELEMETRY: HudTelemetry = {
  speedKmh: 0,
  maxSpeedKmh: 260,
  nitro: 100,
  isNitroActive: false,
  isBraking: false,
  score: 0,
  distanceMeters: 0,
  highScore: 0,
  level: 1,
  nearMisses: 0,
  topSpeedKmh: 0,
  gear: 1,
};

function detectTouchViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth <= 900 ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export function App() {
  const sound = useMemo(() => new SoundEngine(), []);
  const engineRef = useRef<RacingEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('menu');
  const [isMuted, setIsMuted] = useState(false);
  const [controls, setControls] = useState<ControlState>(INITIAL_CONTROLS);
  const [telemetry, setTelemetry] = useState<HudTelemetry>(INITIAL_TELEMETRY);
  const [toasts, setToasts] = useState<GameEventToast[]>([]);
  const [gameOverSummary, setGameOverSummary] =
    useState<GameStatsSummary | null>(null);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() =>
    detectTouchViewport(),
  );

  // Sync touch control visibility on resize for mobile/tablet responsiveness
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth <= 900) {
        setShowTouchControls(true);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      sound.dispose();
    };
  }, [sound]);

  const handleEngineReady = useCallback((engine: RacingEngine | null) => {
    engineRef.current = engine;
  }, []);

  const handleStartGame = useCallback(() => {
    sound.unlock();
    setControls(INITIAL_CONTROLS);
    setToasts([]);
    setGameOverSummary(null);
    setPhase('playing');
    engineRef.current?.startGame();
  }, [sound]);

  const handlePause = useCallback(() => {
    if (phase !== 'playing') return;
    sound.playClick();
    setControls(INITIAL_CONTROLS);
    setPhase('paused');
    engineRef.current?.pauseGame();
  }, [phase, sound]);

  const handleResume = useCallback(() => {
    if (phase !== 'paused') return;
    sound.playClick();
    setPhase('playing');
    engineRef.current?.resumeGame();
  }, [phase, sound]);

  const handleMainMenu = useCallback(() => {
    sound.playClick();
    setControls(INITIAL_CONTROLS);
    setToasts([]);
    setGameOverSummary(null);
    setPhase('menu');
    engineRef.current?.returnToMenu();
  }, [sound]);

  const handleToggleMute = useCallback(() => {
    sound.unlock();
    const muted = sound.toggleMute();
    setIsMuted(muted);
  }, [sound]);

  const handleToast = useCallback((toast: GameEventToast) => {
    setToasts((prev) => [...prev.slice(-2), toast]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== toast.id));
    }, 1800);
  }, []);

  const handleGameOver = useCallback((summary: GameStatsSummary) => {
    setControls(INITIAL_CONTROLS);
    setGameOverSummary(summary);
    setPhase('gameover');
  }, []);

  const handleControlChange = useCallback(
    (key: keyof ControlState, active: boolean) => {
      setControls((prev) => {
        if (prev[key] === active) return prev;
        return { ...prev, [key]: active };
      });
    },
    [],
  );

  // Keyboard bindings
  useEffect(() => {
    const keyMap: Record<string, keyof ControlState> = {
      ArrowLeft: 'left',
      KeyA: 'left',
      ArrowRight: 'right',
      KeyD: 'right',
      ArrowUp: 'accelerate',
      KeyW: 'accelerate',
      ArrowDown: 'brake',
      KeyS: 'brake',
      Space: 'nitro',
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phase === 'playing') {
          e.preventDefault();
          handlePause();
          return;
        }
        if (phase === 'paused') {
          e.preventDefault();
          handleResume();
          return;
        }
      }

      if (e.code === 'Enter' && phase === 'menu') {
        e.preventDefault();
        handleStartGame();
        return;
      }

      const mapped = keyMap[e.code];
      if (mapped) {
        if (e.code === 'Space' || e.code.startsWith('Arrow')) {
          e.preventDefault();
        }
        handleControlChange(mapped, true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const mapped = keyMap[e.code];
      if (mapped) {
        handleControlChange(mapped, false);
      }
    };

    const onWindowBlur = () => {
      setControls(INITIAL_CONTROLS);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
    };
  }, [phase, handlePause, handleResume, handleStartGame, handleControlChange]);

  return (
    <main className="game-root">
      <GameCanvas
        sound={sound}
        controls={controls}
        onEngineReady={handleEngineReady}
        onHudUpdate={setTelemetry}
        onToast={handleToast}
        onGameOver={handleGameOver}
      />

      {phase === 'menu' && (
        <MainMenu
          highScore={telemetry.highScore}
          isMuted={isMuted}
          onPlay={handleStartGame}
          onToggleMute={handleToggleMute}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && (
        <HUD
          telemetry={telemetry}
          toasts={toasts}
          isMuted={isMuted}
          showTouchControls={showTouchControls}
          onPause={handlePause}
          onToggleMute={handleToggleMute}
          onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
        />
      )}

      {phase === 'playing' && showTouchControls && (
        <MobileControls
          controls={controls}
          nitroCharge={telemetry.nitro}
          onControlChange={handleControlChange}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          telemetry={telemetry}
          isMuted={isMuted}
          onResume={handleResume}
          onRestart={handleStartGame}
          onMainMenu={handleMainMenu}
          onToggleMute={handleToggleMute}
        />
      )}

      {phase === 'gameover' && gameOverSummary && (
        <GameOverModal
          summary={gameOverSummary}
          onRestart={handleStartGame}
          onMainMenu={handleMainMenu}
        />
      )}
    </main>
  );
}

export default App;
