import { useEffect, useRef, useState } from 'react';
import { stillOn } from '@/lib/still';

/** A move of at most this share of `scale` in one render passes straight through: ordinary scrubbing stays exact. */
export const CATCH_UP_SHARE = 0.1;
/** Larger moves (a year pair landing after a wait, a typed year) close the gap exponentially with this time constant:
 * about 95 % of the way in three of these (≈ 0.35 s), so the map glides to the new time instead of snapping. */
export const CATCH_UP_TAU_MS = 110;
/** Within this share of `scale` the glide ends on the target exactly. */
const SETTLED_SHARE = 0.002;

/**
 * The value to draw for `target`. Follows it directly while it moves in small steps; when it jumps by more than
 * CATCH_UP_SHARE × `scale`, glides there instead (the vision: scrubbing has "no pops"). `?still=1` never glides, so
 * screenshots stay exact.
 */
export default function useCatchUp(target: number, scale: number, tauMs = CATCH_UP_TAU_MS): number {
  const shown = useRef(target);
  const [, redraw] = useState(0);
  const span = Math.max(Math.abs(scale), Number.EPSILON);
  const still = stillOn();
  // Small moves are taken in the render itself, so a scrub never lags a frame.
  if (still || Math.abs(target - shown.current) <= CATCH_UP_SHARE * span) shown.current = target;

  useEffect(() => {
    if (Math.abs(target - shown.current) <= SETTLED_SHARE * span) {
      shown.current = target;
      return;
    }
    let frame = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.max(0, now - last);
      last = now;
      shown.current += (target - shown.current) * (1 - Math.exp(-dt / tauMs));
      if (Math.abs(target - shown.current) <= SETTLED_SHARE * span) shown.current = target;
      redraw((n) => n + 1);
      if (shown.current !== target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, span, tauMs]);

  return shown.current;
}

/** A share (0..1) that eases to where it is sent, for a look that must not switch at once. Not for time between data years: that is
 * usePairProgress.ts, the only caller of `useCatchUp`. */
export const useEasedShare = (target: number, tauMs: number): number => useCatchUp(target, 1, tauMs);
