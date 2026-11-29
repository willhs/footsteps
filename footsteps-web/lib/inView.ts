// Whether a past-water or ice mask has anything on screen, so its status note shows only where it says something about the view.
import type { Patch } from './pastWater';

/** A lon/lat box; `west`/`east` may run past ±180 (a view across the date line). */
export type Box = { west: number; south: number; east: number; north: number };

/** The part of the 3D globe on (or near) the screen: the centre, and the screen's half width and height in globe radii. */
export type GlobeWindow = { longitude: number; latitude: number; halfX: number; halfY: number };

const PIXELS_PER_DEGREE = 8640 / 360; // the masks' 2.5′ world grid (row 0 north, column 0 180° W)
const RADIANS = Math.PI / 180;
const GLOBE_UNITS = 256; // deck.gl GlobeViewport: GLOBE_RADIUS, drawn at 2^zoom / (π cos latitude) pixels per unit
const MAX_GLOBE_LATITUDE = 85.051129; // deck.gl clamps the globe's centre here

/** What a globe view shows, plus `margin` of the span beyond each edge. */
export function globeWindow(view: { longitude: number; latitude: number; zoom: number }, width: number, height: number, margin: number): GlobeWindow {
  const latitude = Math.max(-MAX_GLOBE_LATITUDE, Math.min(MAX_GLOBE_LATITUDE, view.latitude));
  const radiusPx = (GLOBE_UNITS * 2 ** view.zoom) / (Math.PI * Math.cos(latitude * RADIANS));
  const half = (span: number) => (span * (0.5 + margin)) / radiusPx;
  return { longitude: view.longitude, latitude, halfX: half(width), halfY: half(height) };
}

/** Whether any wet (or ice) pixel of a mask lies in the box, and passes `within` if given. */
export function maskInBox(mask: Patch & { wet: Uint8Array }, box: Box, within?: (x: number, y: number) => boolean): boolean {
  const top = Math.max(0, Math.floor((90 - box.north) * PIXELS_PER_DEGREE) - mask.y0);
  const bottom = Math.min(mask.height, Math.ceil((90 - box.south) * PIXELS_PER_DEGREE) - mask.y0);
  // The box, and the same box one world east and west, for views across the date line.
  return [-360, 0, 360].some((turn) => {
    const left = Math.max(0, Math.floor((box.west + turn + 180) * PIXELS_PER_DEGREE) - mask.x0);
    const right = Math.min(mask.width, Math.ceil((box.east + turn + 180) * PIXELS_PER_DEGREE) - mask.x0);
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) if (mask.wet[y * mask.width + x] && (!within || within(x + mask.x0, y + mask.y0))) return true;
    return false;
  });
}

const WORLD: Box = { west: -180, south: -90, east: 180, north: 90 };

/** Whether any wet (or ice) pixel of a mask is on the globe's near side and inside the window (seen head on; perspective ignored). */
export function maskOnGlobe(mask: Patch & { wet: Uint8Array }, view: GlobeWindow): boolean {
  const sin0 = Math.sin(view.latitude * RADIANS);
  const cos0 = Math.cos(view.latitude * RADIANS);
  return maskInBox(mask, WORLD, (x, y) => {
    const turn = ((x + 0.5) / PIXELS_PER_DEGREE - 180 - view.longitude) * RADIANS;
    const lat = (90 - (y + 0.5) / PIXELS_PER_DEGREE) * RADIANS;
    const east = Math.cos(lat) * Math.cos(turn);
    return sin0 * Math.sin(lat) + cos0 * east >= 0
      && Math.abs(Math.cos(lat) * Math.sin(turn)) <= view.halfX
      && Math.abs(cos0 * Math.sin(lat) - sin0 * east) <= view.halfY;
  });
}
