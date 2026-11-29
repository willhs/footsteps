// Whether a past-water or ice mask shows on screen, so its status note appears only where it says something about the view.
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

/** How much of a mask must show to count: the screen px² one of its pixels covers (by its row on the world grid), and how many are enough. */
export type Showing = { areaAt: (row: number) => number; atLeast: number };

const ANY_PIXEL: Showing = { areaAt: () => 1, atLeast: 1 };

/**
 * The share of the screen a lake or ice sheet must cover before a note names it: 0.05 %, about 23 × 23 px on a laptop (a
 * judgement: Mega-Chad on a world view counts, the Basin of Mexico's lakes there, a speck, do not).
 */
export const NOTE_MIN_SCREEN_SHARE = 0.0005;

const MERCATOR_TILE = 512; // deck.gl WebMercatorViewport: the world is 512 × 2^zoom px wide
const MIN_COS = Math.cos(85 * RADIANS); // Web Mercator stops near 85°: do not let a polar pixel count for ever more

const cosOfRow = (row: number) => Math.max(MIN_COS, Math.cos((90 - (row + 0.5) / PIXELS_PER_DEGREE) * RADIANS));

const enough = (width: number, height: number) => NOTE_MIN_SCREEN_SHARE * width * height;

/** What counts on the flat map: Mercator stretches a pixel more the nearer the pole. */
export function showingOnMap(zoom: number, width: number, height: number): Showing {
  const side = (MERCATOR_TILE * 2 ** zoom) / 360 / PIXELS_PER_DEGREE; // px across one mask pixel, east to west
  return { areaAt: (row) => (side * side) / cosOfRow(row), atLeast: enough(width, height) };
}

/** What counts on the globe: a pixel covers less ground the nearer the pole (foreshortening ignored). */
export function showingOnGlobe(view: { latitude: number; zoom: number }, width: number, height: number): Showing {
  const latitude = Math.max(-MAX_GLOBE_LATITUDE, Math.min(MAX_GLOBE_LATITUDE, view.latitude));
  const radiusPx = (GLOBE_UNITS * 2 ** view.zoom) / (Math.PI * Math.cos(latitude * RADIANS));
  const side = (radiusPx * RADIANS) / PIXELS_PER_DEGREE;
  return { areaAt: (row) => side * side * cosOfRow(row), atLeast: enough(width, height) };
}

/** Whether enough of a mask's wet (or ice) pixels lie in the box, and pass `within` if given. By default one is enough. */
export function maskInBox(mask: Patch & { wet: Uint8Array }, box: Box, showing: Showing = ANY_PIXEL, within?: (x: number, y: number) => boolean): boolean {
  const top = Math.max(0, Math.floor((90 - box.north) * PIXELS_PER_DEGREE) - mask.y0);
  const bottom = Math.min(mask.height, Math.ceil((90 - box.south) * PIXELS_PER_DEGREE) - mask.y0);
  let area = 0;
  // The box, and the same box one world east and west, for views across the date line.
  return [-360, 0, 360].some((turn) => {
    const left = Math.max(0, Math.floor((box.west + turn + 180) * PIXELS_PER_DEGREE) - mask.x0);
    const right = Math.min(mask.width, Math.ceil((box.east + turn + 180) * PIXELS_PER_DEGREE) - mask.x0);
    for (let y = top; y < bottom; y++) {
      const each = showing.areaAt(y + mask.y0);
      for (let x = left; x < right; x++) {
        if (mask.wet[y * mask.width + x] && (!within || within(x + mask.x0, y + mask.y0)) && (area += each) >= showing.atLeast) return true;
      }
    }
    return false;
  });
}

const WORLD: Box = { west: -180, south: -90, east: 180, north: 90 };

/** Whether enough of a mask is on the globe's near side and inside the window (seen head on; perspective ignored). */
export function maskOnGlobe(mask: Patch & { wet: Uint8Array }, view: GlobeWindow, showing: Showing = ANY_PIXEL): boolean {
  const sin0 = Math.sin(view.latitude * RADIANS);
  const cos0 = Math.cos(view.latitude * RADIANS);
  return maskInBox(mask, WORLD, showing, (x, y) => {
    const turn = ((x + 0.5) / PIXELS_PER_DEGREE - 180 - view.longitude) * RADIANS;
    const lat = (90 - (y + 0.5) / PIXELS_PER_DEGREE) * RADIANS;
    const east = Math.cos(lat) * Math.cos(turn);
    return sin0 * Math.sin(lat) + cos0 * east >= 0
      && Math.abs(Math.cos(lat) * Math.sin(turn)) <= view.halfX
      && Math.abs(cos0 * Math.sin(lat) - sin0 * east) <= view.halfY;
  });
}
