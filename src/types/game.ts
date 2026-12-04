export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export interface ControlState {
  left: boolean;
  right: boolean;
  accelerate: boolean;
  brake: boolean;
  nitro: boolean;
}

export interface HudTelemetry {
  speedKmh: number;
  maxSpeedKmh: number;
  nitro: number; // 0 to 100
  isNitroActive: boolean;
  isBraking: boolean;
  score: number;
  distanceMeters: number;
  highScore: number;
  level: number;
  nearMisses: number;
  topSpeedKmh: number;
  gear: number;
}

export interface GameEventToast {
  id: number;
  label: string;
  sublabel?: string;
  tone: 'nitro' | 'score' | 'level' | 'warning';
}

export interface GameStatsSummary {
  score: number;
  distanceMeters: number;
  highScore: number;
  isNewHighScore: boolean;
  topSpeedKmh: number;
  nearMisses: number;
  level: number;
}
