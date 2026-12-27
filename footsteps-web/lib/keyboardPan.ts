// How the WASD keys move the map (Shift for faster): the speed eases in and out, so the map glides rather than jumps. Pure arithmetic,
// one frame at a time; the listeners and the frame loop are in components/footsteps/hooks/useGlobeViewState.ts.
// Arrow keys stay with the time slider.

/** The way each key moves the view, on screen: right and down are positive. By `KeyboardEvent.code`, so by place, not by letter. */
const PAN_KEYS: Record<string, readonly [right: number, down: number]> = {
  KeyW: [0, -1],
  KeyA: [-1, 0],
  KeyS: [0, 1],
  KeyD: [1, 0],
};

// Speeds and times are chosen by feel.
export const PAN_PX_PER_S = 650;
export const FAST_FACTOR = 2.5;
/** The time the speed takes to close all but 1/e of the gap to its target. */
const EASE_S = 0.12;
/** With no key held, the map stops once it is slower than this. */
export const REST_PX_PER_S = 5;
/** A longer frame counts as this long, so a stall does not throw the map across the world. */
export const LONGEST_FRAME_S = 0.05;
/** A quick tap still counts as this long a hold, so it gives a visible nudge. */
export const MIN_HOLD_MS = 180;

/** deck.gl's Web Mercator world at zoom 0, pixels across. */
const WORLD_PX = 512;

/** Screen pixels a second: right and down. */
export type PanVelocity = { x: number; y: number };
export const AT_REST: PanVelocity = { x: 0, y: 0 };

type View = { longitude: number; latitude: number; zoom: number };

export const isPanKey = (code: string) => code in PAN_KEYS;

/** The speed the held keys ask for. Two keys at once are no faster than one; opposite keys cancel. */
function targetVelocity(held: ReadonlySet<string>, fast: boolean): PanVelocity {
  let x = 0;
  let y = 0;
  held.forEach((code) => {
    x += PAN_KEYS[code][0];
    y += PAN_KEYS[code][1];
  });
  const length = Math.hypot(x, y) || 1;
  const speed = PAN_PX_PER_S * (fast ? FAST_FACTOR : 1);
  return { x: (x / length) * speed, y: (y / length) * speed };
}

/** The view and velocity one frame of `seconds` later. `resting` means the map has stopped and needs no more frames. */
export function stepPan<V extends View>(
  { view, velocity }: { view: V; velocity: PanVelocity },
  { held, fast }: { held: ReadonlySet<string>; fast: boolean },
  seconds: number,
): { view: V; velocity: PanVelocity; resting: boolean } {
  const dt = Math.min(LONGEST_FRAME_S, seconds);
  const target = targetVelocity(held, fast);
  const eased = 1 - Math.exp(-dt / EASE_S);
  const x = velocity.x + (target.x - velocity.x) * eased;
  const y = velocity.y + (target.y - velocity.y) * eased;
  if (held.size === 0 && Math.hypot(x, y) < REST_PX_PER_S) return { view, velocity: AT_REST, resting: true };

  // Web Mercator: a pixel is the same longitude everywhere, but fewer degrees of latitude towards the poles.
  const degPerPx = 360 / (WORLD_PX * 2 ** view.zoom);
  const cosLat = Math.cos((view.latitude * Math.PI) / 180);
  return {
    view: { ...view, longitude: view.longitude + x * dt * degPerPx, latitude: view.latitude - y * dt * degPerPx * cosLat },
    velocity: { x, y },
    resting: false,
  };
}
