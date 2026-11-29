// Turning and tilting without a mouse (docs/ops/mobile.md): a two-finger twist turns the map and nothing turned it back, and
// tilting the close-up was a right-drag only. Which buttons a touch screen needs for the view on screen.

/** The tilt the button gives: where the close-up's own tilt-with-zoom settles (lib/close3d.ts pitchForZoom), inside deck.gl's 60° limit. */
export const TOUCH_TILT_PITCH = 55;

/** Smaller than this, in degrees, the map looks straight and north is up: no button for a hair's turn. */
const LEVEL_DEG = 1;

export type CameraActions = Readonly<{
  /** The map is turned: offer to put north back up. */
  north: boolean;
  /** `tilt` the close-up, `flatten` a tilted map, or neither. */
  tilt: 'tilt' | 'flatten' | null;
}>;

/** `canTilt`: the 3D ground is on screen, the only place a tilt shows anything. */
export function cameraActions(view: { pitch?: number; bearing?: number }, canTilt: boolean): CameraActions {
  const tilted = (view.pitch ?? 0) >= LEVEL_DEG;
  // Bearing may arrive as -180..180 or 0..360: measure the turn from north either way round.
  const turn = Math.abs((((view.bearing ?? 0) % 360) + 540) % 360 - 180);
  return { north: turn >= LEVEL_DEG, tilt: tilted ? 'flatten' : canTilt ? 'tilt' : null };
}
