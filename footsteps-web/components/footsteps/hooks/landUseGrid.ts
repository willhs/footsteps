// HYDE's land-use images, for code that loads with the page. gridData.ts reads them in the worker with every correction table, so
// the page must not import a value from it (scripts/first-load-budget.mjs).
import { dataUrl } from '@/lib/dataFiles';

/** HYDE land use for a year: same 4320 × 2160 cells; R = cropland share, G = grazing share
 * (0–255 = 0–1). Written by `grid_image.py --landuse` (docs/ops/grid-images.md). */
export function landUseUrl(year: number) {
  return dataUrl('hydeGrids', 'landUse', { year });
}

/** Degrees per 5′ grid cell (the water-distance and land-use images). Here, not in layers/fields.ts, so the hook that reads them need not load that module. */
export const WATER_CELL_DEG = 1 / 12;
