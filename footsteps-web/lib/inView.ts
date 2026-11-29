// Whether a past-water or ice mask has anything on screen, so its status note shows only where it says something about the view.
import type { Patch } from './pastWater';

/** A lon/lat box; `west`/`east` may run past ±180 (a view across the date line). */
export type Box = { west: number; south: number; east: number; north: number };

const PIXELS_PER_DEGREE = 8640 / 360; // the masks' 2.5′ world grid (row 0 north, column 0 180° W)

/** Whether any wet (or ice) pixel of a mask lies in the box. */
export function maskInBox(mask: Patch & { wet: Uint8Array }, box: Box): boolean {
  const top = Math.max(0, Math.floor((90 - box.north) * PIXELS_PER_DEGREE) - mask.y0);
  const bottom = Math.min(mask.height, Math.ceil((90 - box.south) * PIXELS_PER_DEGREE) - mask.y0);
  // The box, and the same box one world east and west, for views across the date line.
  return [-360, 0, 360].some((turn) => {
    const left = Math.max(0, Math.floor((box.west + turn + 180) * PIXELS_PER_DEGREE) - mask.x0);
    const right = Math.min(mask.width, Math.ceil((box.east + turn + 180) * PIXELS_PER_DEGREE) - mask.x0);
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) if (mask.wet[y * mask.width + x]) return true;
    return false;
  });
}
