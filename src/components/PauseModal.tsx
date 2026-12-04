import { Home, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { HudTelemetry } from '../types/game';

interface PauseModalProps {
  telemetry: HudTelemetry;
  isMuted: boolean;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onToggleMute: () => void;
}

export function PauseModal({
  telemetry,
  isMuted,
  onResume,
  onRestart,
  onMainMenu,
  onToggleMute,
}: PauseModalProps) {
  return (
    <div className="overlay-backdrop modal-backdrop">
      <div className="modal-card">
        <span className="modal-eyebrow">RACE PAUSED</span>
        <h2 className="modal-title">TAKE A BREATHER</h2>

        <div className="modal-mini-stats">
          <div>
            <span className="mini-label">CURRENT SCORE</span>
            <span className="mini-val">{telemetry.score.toLocaleString()}</span>
          </div>
          <div>
            <span className="mini-label">DISTANCE</span>
            <span className="mini-val">{telemetry.distanceMeters} m</span>
          </div>
          <div>
            <span className="mini-label">LEVEL</span>
            <span className="mini-val">LVL {telemetry.level}</span>
          </div>
        </div>

        <div className="modal-btn-stack">
          <button
            type="button"
            className="primary-play-btn full-w"
            onClick={onResume}
          >
            <Play size={20} fill="currentColor" />
            <span>RESUME RACE</span>
          </button>

          <button
            type="button"
            className="secondary-btn full-w"
            onClick={onRestart}
          >
            <RotateCcw size={18} />
            <span>RESTART</span>
          </button>

          <div className="modal-btn-row">
            <button
              type="button"
              className="secondary-btn"
              onClick={onToggleMute}
            >
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              <span>{isMuted ? 'UNMUTE' : 'MUTE'}</span>
            </button>

            <button
              type="button"
              className="secondary-btn"
              onClick={onMainMenu}
            >
              <Home size={18} />
              <span>MAIN MENU</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
