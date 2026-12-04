import {
  Flame,
  Gauge,
  Pause,
  Smartphone,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { GameEventToast, HudTelemetry } from '../types/game';

interface HUDProps {
  telemetry: HudTelemetry;
  toasts: GameEventToast[];
  isMuted: boolean;
  showTouchControls: boolean;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleTouchControls: () => void;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${meters} m`;
}

export function HUD({
  telemetry,
  toasts,
  isMuted,
  showTouchControls,
  onPause,
  onToggleMute,
  onToggleTouchControls,
}: HUDProps) {
  const speedRatio = Math.min(1, telemetry.speedKmh / 320);
  // Arc spans 240 degrees (-120deg to +120deg)
  const needleAngle = -120 + speedRatio * 240;
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * (240 / 360);
  const dashOffset = arcLength * (1 - speedRatio);

  return (
    <div className="hud-layer">
      {/* Nitro screen-edge glow */}
      {telemetry.isNitroActive && <div className="nitro-vignette" />}

      {/* Top HUD Bar */}
      <div className="hud-top-bar">
        <div className="hud-stats-group">
          <div className="hud-stat-card">
            <span className="stat-label">SCORE</span>
            <span className="stat-value">
              {telemetry.score.toLocaleString()}
            </span>
          </div>

          <div className="hud-stat-card">
            <span className="stat-label">DISTANCE</span>
            <span className="stat-value">
              {formatDistance(telemetry.distanceMeters)}
            </span>
          </div>

          <div className="hud-stat-card compact">
            <span className="stat-label">LEVEL</span>
            <span className="stat-value accent-cyan">LVL {telemetry.level}</span>
          </div>

          <div className="hud-stat-card compact hide-xs">
            <span className="stat-label">
              <Trophy size={11} /> BEST
            </span>
            <span className="stat-value gold-text">
              {telemetry.highScore.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className={`hud-icon-btn ${showTouchControls ? 'active' : ''}`}
            onClick={onToggleTouchControls}
            aria-label="Toggle touch controls"
            title="Toggle On-Screen Touch Controls"
          >
            <Smartphone size={18} />
          </button>

          <button
            type="button"
            className="hud-icon-btn"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          <button
            type="button"
            className="hud-icon-btn pause-btn"
            onClick={onPause}
            aria-label="Pause game"
            title="Pause (P / Esc)"
          >
            <Pause size={18} />
          </button>
        </div>
      </div>

      {/* Floating event toasts */}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`game-toast tone-${t.tone}`}>
            <span className="toast-title">{t.label}</span>
            {t.sublabel && <span className="toast-sub">{t.sublabel}</span>}
          </div>
        ))}
      </div>

      {/* Bottom Right Telemetry: Speedometer + Nitro */}
      <div
        className={`telemetry-cluster ${
          showTouchControls ? 'with-touch-pad' : ''
        }`}
      >
        {/* Nitro Gauge */}
        <div
          className={`nitro-panel ${
            telemetry.isNitroActive ? 'nitro-firing' : ''
          }`}
        >
          <div className="nitro-header">
            <span className="nitro-title">
              <Flame size={14} /> NITRO
            </span>
            <span className="nitro-pct">{telemetry.nitro}%</span>
          </div>
          <div className="nitro-track">
            <div
              className="nitro-fill"
              style={{ width: `${telemetry.nitro}%` }}
            />
          </div>
          <span className="nitro-hint">
            {telemetry.isNitroActive ? 'BOOST ENGAGED' : 'HOLD SPACE'}
          </span>
        </div>

        {/* Radial Speedometer */}
        <div className="speedometer-card">
          <svg
            viewBox="0 0 140 120"
            className="speedo-svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient
                id="speedGrad"
                x1="0%"
                y1="100%"
                x2="100%"
                y2="0%"
              >
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="55%" stopColor="#818cf8" />
                <stop offset="100%" stopColor="#f43f5e" />
              </linearGradient>
            </defs>

            {/* Background arc */}
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${arcLength} ${circumference}`}
              transform="rotate(150 70 70)"
            />

            {/* Active speed arc */}
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={telemetry.isNitroActive ? '#22d3ee' : 'url(#speedGrad)'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${arcLength} ${circumference}`}
              strokeDashoffset={dashOffset}
              transform="rotate(150 70 70)"
            />

            {/* Needle */}
            <g transform={`rotate(${needleAngle} 70 70)`}>
              <line
                x1="70"
                y1="70"
                x2="70"
                y2="24"
                stroke="#f8fafc"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <circle cx="70" cy="70" r="6" fill="#f43f5e" />
            </g>
          </svg>

          <div className="speedo-readout">
            <span className="speed-number">{telemetry.speedKmh}</span>
            <span className="speed-unit">KM/H</span>
          </div>

          <div className="gear-pill">
            <Gauge size={12} />
            <span>G{telemetry.gear}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
