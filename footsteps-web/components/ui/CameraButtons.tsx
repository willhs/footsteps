'use client';

// Touch screens only: put north back up after a two-finger twist, and tilt the close-up (a right-drag with a mouse).
// Which buttons a view needs is lib/touchCamera.ts.
import { TOUCH_TILT_PITCH, type CameraActions } from '@/lib/touchCamera';

export default function CameraButtons({ actions, onCamera }: { actions: CameraActions; onCamera: (change: { pitch?: number; bearing?: number }) => void }) {
  if (!actions.north && !actions.tilt) return null;
  return (
    <div className="ov-panel ov-rail">
      {actions.north && (
        <button type="button" className="ov-rail-btn" aria-label="Turn north back up" onClick={() => onCamera({ bearing: 0 })} data-testid="camera-north">
          N ↑
        </button>
      )}
      {actions.tilt && (
        <button
          type="button"
          className="ov-rail-btn"
          aria-label={actions.tilt === 'tilt' ? 'Tilt the view' : 'Look straight down'}
          onClick={() => onCamera({ pitch: actions.tilt === 'tilt' ? TOUCH_TILT_PITCH : 0 })}
          data-testid="camera-tilt"
        >
          {actions.tilt === 'tilt' ? 'Tilt' : 'Flat'}
        </button>
      )}
    </div>
  );
}
