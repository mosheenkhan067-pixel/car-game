import {
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  Flame,
  OctagonAlert,
} from 'lucide-react';
import type { ControlState } from '../types/game';

interface MobileControlsProps {
  controls: ControlState;
  nitroCharge: number;
  onControlChange: (key: keyof ControlState, active: boolean) => void;
}

export function MobileControls({
  controls,
  nitroCharge,
  onControlChange,
}: MobileControlsProps) {
  const bindTouch = (key: keyof ControlState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      onControlChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onControlChange(key, false);
    },
    onPointerCancel: () => onControlChange(key, false),
    onLostPointerCapture: () => onControlChange(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  return (
    <div className="mobile-controls-layer">
      {/* Steering Pad */}
      <div className="touch-steer-group">
        <button
          type="button"
          className={`touch-btn steer-btn ${controls.left ? 'pressed' : ''}`}
          aria-label="Steer Left"
          {...bindTouch('left')}
        >
          <ChevronLeft size={34} />
        </button>
        <button
          type="button"
          className={`touch-btn steer-btn ${controls.right ? 'pressed' : ''}`}
          aria-label="Steer Right"
          {...bindTouch('right')}
        >
          <ChevronRight size={34} />
        </button>
      </div>

      {/* Pedals & Nitro */}
      <div className="touch-pedal-group">
        <button
          type="button"
          className={`touch-btn nitro-touch-btn ${
            controls.nitro ? 'pressed' : ''
          } ${nitroCharge <= 2 ? 'depleted' : ''}`}
          aria-label="Nitro Boost"
          {...bindTouch('nitro')}
        >
          <Flame size={22} />
          <span>NITRO</span>
        </button>

        <div className="touch-gas-brake-row">
          <button
            type="button"
            className={`touch-btn brake-btn ${controls.brake ? 'pressed' : ''}`}
            aria-label="Brake"
            {...bindTouch('brake')}
          >
            <OctagonAlert size={22} />
            <span>BRAKE</span>
          </button>

          <button
            type="button"
            className={`touch-btn gas-btn ${
              controls.accelerate ? 'pressed' : ''
            }`}
            aria-label="Accelerate"
            {...bindTouch('accelerate')}
          >
            <ChevronsUp size={28} />
            <span>GAS</span>
          </button>
        </div>
      </div>
    </div>
  );
}
