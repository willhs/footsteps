// Where the map may go, and which changes of view count as the user zooming or panning. Pure rules: the state and the flags' timers
// are in components/footsteps/hooks/useGlobeViewState.ts.
import type { ViewState } from './parseInitialViewState';

/** A view as deck.gl reports it: a camera that cannot tilt leaves pitch and bearing out. */
export type ReportedView = Omit<ViewState, 'pitch' | 'bearing'> & Partial<Pick<ViewState, 'pitch' | 'bearing'>>;

export const ZOOM_FURTHEST = 0.5;
export const ZOOM_CLOSEST = 20;
/** Degrees: about where the Web Mercator square ends (85.05). */
export const LATITUDE_LIMIT = 85;
const LONGITUDE_LIMIT = 180;
/** Zoomed out past this, east and west are held in so the globe does not slide off the screen. */
export const NARROW_BELOW_ZOOM = 2;
/** The narrower limit, degrees for each level of zoom: it reaches 180 just as `NARROW_BELOW_ZOOM` lifts it. */
const NARROW_DEG_PER_ZOOM = LONGITUDE_LIMIT / NARROW_BELOW_ZOOM;

/** Changes no bigger than these are deck.gl settling, not the user moving the map. */
export const ZOOM_THRESHOLD = 0.01;
export const PAN_THRESHOLD_DEG = 0.1;

const within = (limit: number, value: number) => Math.max(-limit, Math.min(limit, value));

/** How far east or west the map may go at a zoom within the limits, degrees. */
export function longitudeLimit(zoom: number): number {
  return zoom < NARROW_BELOW_ZOOM ? zoom * NARROW_DEG_PER_ZOOM : LONGITUDE_LIMIT;
}

/** The nearest view the map allows; no pitch or bearing means straight down, north up. */
export function limitView(view: ReportedView): ViewState {
  const zoom = Math.max(ZOOM_FURTHEST, Math.min(ZOOM_CLOSEST, view.zoom));
  return {
    longitude: within(longitudeLimit(zoom), view.longitude),
    latitude: within(LATITUDE_LIMIT, view.latitude),
    zoom,
    pitch: view.pitch ?? 0,
    bearing: view.bearing ?? 0,
  };
}

/** Whether going from one view to the next counts as a zoom, a pan, both or neither. While a zoom is on (`zooming`), sideways
 * movement is part of it: zooming towards the pointer moves the centre. */
export function movementBetween(before: ViewState, after: ViewState, zooming: boolean): { zoomed: boolean; panned: boolean } {
  const moved =
    Math.abs(after.longitude - before.longitude) > PAN_THRESHOLD_DEG ||
    Math.abs(after.latitude - before.latitude) > PAN_THRESHOLD_DEG;
  return { zoomed: Math.abs(after.zoom - before.zoom) > ZOOM_THRESHOLD, panned: moved && !zooming };
}
