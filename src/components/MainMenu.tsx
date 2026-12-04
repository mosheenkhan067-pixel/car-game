import { Play, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';

interface MainMenuProps {
  highScore: number;
  isMuted: boolean;
  onPlay: () => void;
  onToggleMute: () => void;
}

export function MainMenu({
  highScore,
  isMuted,
  onPlay,
  onToggleMute,
}: MainMenuProps) {
  return (
    <div className="overlay-backdrop menu-overlay">
      <div className="menu-top-actions">
        <button
          type="button"
          className="icon-pill-btn"
          onClick={onToggleMute}
          aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
          title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
        >
          {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          <span>{isMuted ? 'MUTED' : 'AUDIO ON'}</span>
        </button>
      </div>

      <div className="menu-card">
        <div className="menu-badge">
          <Zap size={14} />
          <span>3D HIGHWAY RACING</span>
        </div>

        <h1 className="menu-title">
          APEX <span>VELOCITY</span>
        </h1>

        <p className="menu-subtitle">
          Weave through dense highway traffic, dodge roadworks, and ignite
          nitro to shatter speed records.
        </p>

        {highScore > 0 && (
          <div className="menu-highscore">
            <Trophy size={18} className="gold-icon" />
            <span className="hs-label">BEST SCORE</span>
            <span className="hs-value">{highScore.toLocaleString()}</span>
          </div>
        )}

        <button
          type="button"
          className="primary-play-btn"
          onClick={onPlay}
        >
          <Play size={22} fill="currentColor" />
          <span>PLAY NOW</span>
        </button>

        <div className="controls-grid" aria-label="Game controls">
          <div className="control-chip">
            <kbd>A / D</kbd> or <kbd>← / →</kbd>
            <span>Steer</span>
          </div>
          <div className="control-chip">
            <kbd>W / ↑</kbd>
            <span>Accelerate</span>
          </div>
          <div className="control-chip">
            <kbd>S / ↓</kbd>
            <span>Brake</span>
          </div>
          <div className="control-chip">
            <kbd>SPACE</kbd>
            <span>Nitro Boost</span>
          </div>
        </div>
      </div>
    </div>
  );
}
