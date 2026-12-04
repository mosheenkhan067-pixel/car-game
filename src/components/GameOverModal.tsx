import { Home, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type { GameStatsSummary } from '../types/game';

interface GameOverModalProps {
  summary: GameStatsSummary;
  onRestart: () => void;
  onMainMenu: () => void;
}

export function GameOverModal({
  summary,
  onRestart,
  onMainMenu,
}: GameOverModalProps) {
  return (
    <div className="overlay-backdrop modal-backdrop">
      <div className="modal-card gameover-card">
        <span className="modal-eyebrow danger">COLLISION DETECTED</span>
        <h2 className="modal-title">RACE OVER</h2>

        {summary.isNewHighScore && (
          <div className="new-record-banner">
            <Sparkles size={16} />
            <span>NEW HIGH SCORE!</span>
          </div>
        )}

        <div className="summary-grid">
          <div className="summary-box highlight">
            <span className="sum-label">FINAL SCORE</span>
            <span className="sum-val">{summary.score.toLocaleString()}</span>
          </div>

          <div className="summary-box">
            <span className="sum-label">DISTANCE</span>
            <span className="sum-val">
              {summary.distanceMeters >= 1000
                ? `${(summary.distanceMeters / 1000).toFixed(2)} km`
                : `${summary.distanceMeters} m`}
            </span>
          </div>

          <div className="summary-box">
            <span className="sum-label">TOP SPEED</span>
            <span className="sum-val">{summary.topSpeedKmh} KM/H</span>
          </div>

          <div className="summary-box">
            <span className="sum-label">NEAR MISSES</span>
            <span className="sum-val">{summary.nearMisses}</span>
          </div>
        </div>

        <div className="hs-footer">
          <Trophy size={16} className="gold-icon" />
          <span>BEST SCORE:</span>
          <strong>{summary.highScore.toLocaleString()}</strong>
          <span className="sep">•</span>
          <span>LEVEL {summary.level}</span>
        </div>

        <div className="modal-btn-stack">
          <button
            type="button"
            className="primary-play-btn full-w"
            onClick={onRestart}
          >
            <RotateCcw size={20} />
            <span>RESTART RACE</span>
          </button>

          <button
            type="button"
            className="secondary-btn full-w"
            onClick={onMainMenu}
          >
            <Home size={18} />
            <span>MAIN MENU</span>
          </button>
        </div>
      </div>
    </div>
  );
}
