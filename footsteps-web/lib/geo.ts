// Small shared geography: distances, the food model's 5° cells, and finding a cell in the population grid. No imports: the grid
// worker reads it.

export const EARTH_RADIUS_KM = 6371;

/** Great-circle (haversine) distance in km between two lon/lat points. */
export function distanceKm(lon: number, lat: number, x: number, y: number): number {
  const rad = Math.PI / 180;
  const a = Math.sin((y - lat) * rad / 2) ** 2 + Math.cos(lat * rad) * Math.cos(y * rad) * Math.sin((x - lon) * rad / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, a)));
}

/** The "south,west" key of the 5° cell holding a point, as the food model's tables are keyed. */
export function fiveDegreeKey(lon: number, lat: number): string {
  const west = Math.floor(((((lon + 180) % 360) + 360) % 360 - 180) / 5) * 5;
  const south = Math.min(85, Math.floor(lat / 5) * 5);
  return `${south},${west}`;
}

/** The cell of a whole-world `cellDeg` grid holding a point (row 0 = north, column 0 = 180° W). A cell's id is `row * width + col`
 * (gridData.ts). The caller checks the point is finite and on the globe. */
export function gridCellOf(cellDeg: number, lon: number, lat: number) {
  const width = Math.round(360 / cellDeg);
  const height = Math.round(180 / cellDeg);
  const col = Math.floor((((lon + 180) % 360 + 360) % 360) / cellDeg);
  const row = Math.min(height - 1, Math.floor((90 - lat) / cellDeg));
  return { width, height, col, row };
}

/** The first index in the ascending `ids[0..length)` holding `value` or more; `length` when none does. */
export function lowerBound(ids: Uint32Array, value: number, length = ids.length): number {
  let lo = 0;
  let hi = length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ids[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
