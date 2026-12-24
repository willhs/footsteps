import { FIGURES } from './figures';
import type { Climate, Region } from './types';


// ---- where and when ------------------------------------------------------------------------------------------------
type Box = [latMin: number, latMax: number, lonMin: number, lonMax: number];
/**
 * First match wins, so the small boxes come before the large ones. Rough culture areas drawn by hand from a general
 * reading, not borders and not from a source: unverified, like every box here.
 */
const REGIONS: [Region, Box[]][] = [
  ['arctic', [[62, 90, -180, 180]]],
  ['nile', [[22, 32, 29, 34]]],
  ['near-east', [[29, 41, 34, 60]]],
  ['mediterranean', [[35, 46, -10, 30]]],
  ['steppe', [[44, 56, 30, 125]]],
  ['europe', [[42, 72, -25, 45]]],
  ['south-asia', [[5, 36, 60, 92]]],
  ['east-asia', [[18, 56, 92, 146]]],
  ['mesoamerica', [[8, 24, -118, -77]]],
  ['andes', [[-35, 5, -82, -60]]],
  ['americas', [[-56, 90, -170, -30]]],
  ['africa', [[-36, 37, -20, 52]]],
  ['oceania', [[-50, 0, 110, 180], [-30, 20, 140, 180], [-30, 20, -180, -120]]],
];

export function regionOf(lat: number, lon: number): Region {
  for (const [id, boxes] of REGIONS) for (const [a, b, c, d] of boxes) if (lat >= a && lat < b && lon >= c && lon < d) return id;
  return 'other';
}

/** Latitude as a stand-in for climate, colder in the last glacial (as lib/footwear.ts does). */
export function climateOf(lat: number, year: number): Climate {
  const a = Math.abs(lat);
  if (a >= FIGURES.coldLatitude.value || (a >= FIGURES.glacialColdLatitude.value && year < FIGURES.glacialEnd.value)) return 'cold';
  return a < FIGURES.hotLatitude.value ? 'hot' : 'mild';
}
