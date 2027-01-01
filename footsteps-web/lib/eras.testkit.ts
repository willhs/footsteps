// The places the walks over every region and year stand on (routineEras.test.ts, thingEras.test.ts).
import { regionOf } from './wardrobe/regions';
import type { Region } from './wardrobe/types';

export const CELLS_ACROSS = 4320; // HYDE's 5′ grid, as the map draws every year
const CELL_DEG = 360 / CELLS_ACROSS;

/** A point as the map holds it: the centre of its 5′ cell. */
export function cellAt(lon: number, lat: number) {
  const row = Math.floor((90 - lat) / CELL_DEG);
  const col = Math.floor((lon + 180) / CELL_DEG);
  return { cell: row * CELLS_ACROSS + col, lon: -180 + (col + 0.5) * CELL_DEG, lat: 90 - (row + 0.5) * CELL_DEG };
}

/** A lattice over the inhabited world, and Rapa Nui, whose farmer-settled cells the lattice steps over. */
export const LATTICE = [
  ...Array.from({ length: 120 }, (_, i) => -178.5 + i * 3).flatMap((lon) => Array.from({ length: 44 }, (_, j) => cellAt(lon, -55.5 + j * 3))),
  cellAt(-109.35, -27.12),
  // The Arctic, past the lattice's north edge.
  cellAt(70, 67.5),
];
export type LatticePoint = (typeof LATTICE)[number];
export const REGION_OF = new Map(LATTICE.map((p) => [p, regionOf(p.lat, p.lon)]));
export const EVERY_REGION: Region[] = [
  'arctic', 'nile', 'near-east', 'mediterranean', 'steppe', 'europe', 'south-asia', 'east-asia', 'mesoamerica', 'andes', 'americas', 'africa', 'oceania', 'other',
];
