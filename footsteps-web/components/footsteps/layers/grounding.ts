import type { GridData } from '../hooks/useGridLayer';
import { SETTLED_MIN_CELL, URBAN_MIN_CELL, WayOfLife, type WayOfLifeValue } from '@/lib/waysOfLife';
import { gridCellOf, lowerBound } from '@/lib/geo';
import { provenance, tierAt, type Source, type Tier } from '@/lib/provenance';

/** The model's own cell: its images are 0.5° blocks (gridData.ts decodes each as 6 × 6 cells). */
const MODELLED_CELL_DEG = 0.5;

export type GroundingFacts = {
  year: number;
  cellId: number;
  longitude: number;
  latitude: number;
  people: number;
  neighbourhoodPeople: number;
  densityClass: 'band' | 'village' | 'glow';
  /** How the people in this cell lived (HYDE land use); null for an empty cell. */
  way: WayOfLifeValue | null;
  /** How far to trust the count (lib/provenance.ts `note`). */
  confidence: string;
  /** Measured HYDE cell, or a block of the model, by year (the adjusted spread is said by `adjusted`). */
  evidence: Tier;
  /** Side of the cell the counts describe, in degrees. */
  cellDeg: number;
  /** `?spread=1`: the counts are the climate-adjusted spread (lib/adjustedSpread.ts), a model on HYDE, not HYDE's own cell. */
  adjusted?: true;
  /** Whose counts these are: the year's source, or the adjusted spread when the grid came from it (lib/provenance.ts). */
  source: Source;
};

/** Read decoded head counts, never the illustrative unit sizes/positions.
 * Empty pixels mean zero in the image, not proof of absence of people.
 * Before HYDE the counts are the model's, read per 0.5° block (the size it was made at).
 */
export function groundingFacts(grid: GridData, year: number, lon: number, lat: number): GroundingFacts | null {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || lat < -90 || lat > 90) return null;
  const evidence = tierAt(year);
  const counted = provenance(year, { adjusted: grid.adjusted === true });
  // Cells per side of the unit the counts describe (1 for HYDE).
  const span = evidence === 'modelled' ? Math.round(MODELLED_CELL_DEG / grid.cellDeg) : 1;
  const cellDeg = grid.cellDeg * span;
  const gridWidth = Math.round(360 / grid.cellDeg);
  const { width, height, col, row } = gridCellOf(cellDeg, lon, lat);
  const cellId = row * width + col;
  const indexOf = (id: number) => {
    const at = lowerBound(grid.cellIds, id, grid.length);
    return grid.cellIds[at] === id ? at : -1;
  };
  const lookup = (id: number) => {
    const at = indexOf(id);
    return at < 0 ? 0 : grid.people[at];
  };
  // People in one unit: a cell, or the span × span cells of a modelled block.
  const population = (r: number, c: number) => {
    let sum = 0;
    for (let i = 0; i < span; i++)
      for (let j = 0; j < span; j++) sum += lookup((r * span + i) * gridWidth + c * span + j);
    return sum;
  };
  const people = population(row, col);
  let neighbourhoodPeople = 0;
  for (let r = Math.max(0, row - 1); r <= Math.min(height - 1, row + 1); r++) {
    for (let c = col - 1; c <= col + 1; c++) {
      neighbourhoodPeople += population(r, (c + width) % width);
    }
  }
  const perCell = people / (span * span);
  // A block of the model has no land use of its own: take the way of its fullest cell.
  let way: WayOfLifeValue | null = null;
  let fullest = 0;
  for (let i = 0; i < span; i++)
    for (let j = 0; j < span; j++) {
      const at = indexOf((row * span + i) * gridWidth + col * span + j);
      if (at >= 0 && grid.people[at] > fullest) {
        fullest = grid.people[at];
        way = grid.ways[at] as WayOfLifeValue;
      }
    }
  return {
    year, cellId,
    longitude: -180 + (col + 0.5) * cellDeg,
    latitude: 90 - (row + 0.5) * cellDeg,
    people, neighbourhoodPeople, way,
    // Thresholds are per ~10 km cell: compare a block's share of one. A glow only where the map draws a city (lib/firstCities.ts).
    densityClass: perCell < SETTLED_MIN_CELL ? 'band' : perCell >= URBAN_MIN_CELL && way === WayOfLife.Urban ? 'glow' : 'village',
    evidence, cellDeg,
    ...(grid.adjusted ? { adjusted: true as const } : {}),
    source: counted.source,
    confidence: counted.note,
  };
}
