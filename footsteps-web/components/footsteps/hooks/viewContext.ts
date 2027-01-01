// What every map hook needs to know about the view, built once per render in mapState/useView.ts and passed whole, instead of the same five
// arguments to each hook (useGridLayer, useOtherHumansLayer, useScenariosInView, useSmokeLayer, overlays/MapLabels).
import { WebMercatorViewport } from '@deck.gl/core';
import type { Region } from './unitRegion';
import type { Wet } from '../layers/households';

export type ScreenSize = { width: number; height: number };

/** The controller's view: where the map is centred and how far in. Bounds and zoom rules read this, not the drawn camera. */
export type MapView = { longitude: number; latitude: number; zoom: number; pitch?: number; bearing?: number };

/** The view as deck.gl draws it: the close-up adds a pitch cap and lifts the eye over high ground (views/MapCamera.tsx). */
export type CameraView = MapView & { maxPitch?: number; position?: [number, number, number] };

export type ViewContext = Readonly<{
  view: MapView;
  /** The drawn camera; the same as `view` away from the close-up. Only what projects onto the lifted ground needs it (name tags). */
  camera: CameraView;
  /** The window, CSS pixels; undefined where there is no window (the static HTML). */
  size: ScreenSize | undefined;
  /** The 3D globe, not the flat map. */
  globe: boolean;
  /** The daily routine's plan hour (lib/routine.ts `epochHour`), or null when the routine is off. */
  routineEpoch: number | null;
  /** The close-up 3D ground is drawn: people, tags and smoke stand on its drawn height (lib/demTiles.ts). */
  onGround: boolean;
  /** With that ground drawn: whether a point of it is under water or ice this year, so no one is drawn there (layers/households.ts
   * `stands`). A new function when the world or the loaded ground changes. */
  wet?: Wet | null;
}>;

/** A whole-world flat view on a 1440 × 900 screen: what a hook assumes when it is given no view (its own tests). */
export const DEFAULT_SIZE: ScreenSize = { width: 1440, height: 900 };
const WORLD_VIEW: MapView = { longitude: 0, latitude: 0, zoom: 1 };
export const DEFAULT_VIEW_CONTEXT: ViewContext = Object.freeze({
  view: WORLD_VIEW,
  camera: WORLD_VIEW,
  size: DEFAULT_SIZE,
  globe: false,
  routineEpoch: null,
  onGround: false,
});

/** The window's size, read once per render; undefined without a window. */
export function screenSize(): ScreenSize | undefined {
  return typeof window === 'undefined' ? undefined : { width: window.innerWidth, height: window.innerHeight };
}

/** The flat map's lon/lat box on screen (latitudes clamped to ±90), as deck.gl's own viewport bounds it. */
export function screenBox(view: MapView, size: ScreenSize): Region {
  const [west, south, east, north] = new WebMercatorViewport({
    longitude: view.longitude,
    latitude: view.latitude,
    zoom: view.zoom,
    pitch: view.pitch ?? 0,
    bearing: view.bearing ?? 0,
    width: size.width,
    height: size.height,
  }).getBounds();
  return { west, south: Math.max(-90, south), east, north: Math.min(90, north) };
}
