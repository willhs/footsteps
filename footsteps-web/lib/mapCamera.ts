// The flat map's camera in the close-up (components/footsteps/views/MapCamera.tsx), as pure rules: the pitch cap, the far plane and
// the lift that stands the camera over high ground (docs/ops/close-up-scene.md "Camera lift"). Which views are lit is lib/closeUp.ts.
import { SKY_MAX_PITCH, farMultiplier } from './close3d';

type View = { longitude: number; latitude: number; zoom: number; pitch?: number; bearing?: number };

/** Two decimals: the far plane is not rebuilt every frame of a zoom. */
const FAR_ROUNDING = 100;
/** Under this the multiplier is deck.gl's own (1): leave it unset. */
const FAR_UNSET_FROM = 1.01;

/** The far-plane multiplier for a lit close-up at this pitch, or undefined to keep deck.gl's own. With the sky the camera looks out to
 * the horizon; the ground is drawn only as far as the haze leaves it visible. */
export function farPlane(lit: boolean, pitch: number): number | undefined {
  const far = lit ? Math.round(farMultiplier(pitch) * FAR_ROUNDING) / FAR_ROUNDING : undefined;
  return far !== undefined && far < FAR_UNSET_FROM ? far : undefined;
}

/** The lift a view the map moved was moved with, so the camera does not jump. */
export type LiftAnchor = { longitude: number; latitude: number; zoom: number; lift: number };

/** Drawn metres to lift the camera (hooks/useGroundLift.ts gives `full` and `min`): a view the map moved keeps its anchor's lift, a view
 * set any other way (the URL) starts from `full`. Either way never below the camera's clearance; 0 when the close-up is not lit. */
export function keptLift(lit: boolean, ground: { full: number; min: number }, anchor: LiftAnchor | null, view: View): number {
  if (!lit) return 0;
  const anchored = anchor && anchor.longitude === view.longitude && anchor.latitude === view.latitude && anchor.zoom === view.zoom ? anchor.lift : null;
  return Math.max(ground.min, anchored ?? ground.full);
}

/** The view deck.gl draws: on the flat map that may show the close-up, the pitch is always set; lit, the pitch cap is raised to the
 * horizon (deck.gl stops a right-drag at 60°) and the eye is lifted. Elsewhere the view as it is. */
export function drawnView<V extends View>(view: V, { onMap, lit, lift }: { onMap: boolean; lit: boolean; lift: number }): V & { maxPitch?: number; position?: [number, number, number] } {
  if (!onMap) return view;
  return { ...view, pitch: view.pitch ?? 0, ...(lit ? { maxPitch: SKY_MAX_PITCH, position: [0, 0, lift] as [number, number, number] } : {}) };
}

type Interaction = { isDragging?: boolean; isPanning?: boolean; isZooming?: boolean; isRotating?: boolean; inTransition?: boolean };

/** The anchor after a view change. A move made on the map keeps its lift, and so does any change after one (deck sends one more as a
 * drag ends); a change at load or on resize, before the ground lift is known, would pin it at 0. `litThere`: the view moved to is lit. */
export function nextLiftAnchor(
  change: { viewState: View & { position?: number[] }; interactionState?: Interaction },
  litThere: boolean,
  previous: LiftAnchor | null,
  liftNow: number,
): LiftAnchor | null {
  const vs = change.viewState;
  const i = change.interactionState ?? {};
  const moved = Boolean(i.isDragging || i.isPanning || i.isZooming || i.isRotating || i.inTransition) || previous !== null;
  return litThere && moved ? { longitude: vs.longitude, latitude: vs.latitude, zoom: vs.zoom, lift: vs.position?.[2] ?? liftNow } : null;
}
