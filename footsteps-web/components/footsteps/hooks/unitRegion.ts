import type { Units } from '../layers/units';
import type { GridData } from './gridData';

/** A lon/lat box in degrees. West/east may run past ±180 on a globe; the slice
 * wraps them. Units are only built for cells inside the current region. */
export type Region = { west: number; south: number; east: number; north: number };

export const WORLD: Region = { west: -180, south: -90, east: 180, north: 90 };

const ID_SLOTS = 32; // units.ts: id = cell * 32 + slot

function lowerBound(ids: Uint32Array, value: number) {
  let lo = 0;
  let hi = ids.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ids[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Column ranges [first, last] covered by west..east, split at the antimeridian. */
function columnRanges(region: Region, width: number): [number, number][] {
  const cellDeg = 360 / width;
  if (region.east - region.west >= 360) return [[0, width - 1]];
  const first = Math.floor((region.west + 180) / cellDeg);
  const last = Math.floor((region.east + 180) / cellDeg);
  const wrap = (c: number) => ((c % width) + width) % width;
  const [a, b] = [wrap(first), wrap(last)];
  // Ascending order keeps the slice sorted by id, which the year morph merges on.
  return a <= b ? [[a, b]] : [[0, b], [a, width - 1]];
}

/** Index runs [start, end, ...] of the entries of `ids` (sorted; `perCell` ids to a row-major cell) whose cell lies in
 * `region`: two binary searches per row and column range, no scan of the whole year. */
function runsIn(ids: Uint32Array, perCell: number, width: number, region: Region) {
  const cellDeg = 360 / width;
  const height = Math.round(width / 2);
  const firstRow = Math.max(0, Math.floor((90 - region.north) / cellDeg));
  const lastRow = Math.min(height - 1, Math.floor((90 - region.south) / cellDeg));
  const columns = columnRanges(region, width);
  const runs: [start: number, end: number][] = [];
  let total = 0;
  for (let row = firstRow; row <= lastRow; row++) {
    for (const [a, b] of columns) {
      const start = lowerBound(ids, (row * width + a) * perCell);
      const end = lowerBound(ids, (row * width + b + 1) * perCell);
      if (end > start) {
        runs.push([start, end]);
        total += end - start;
      }
    }
  }
  return { runs, total };
}

/** The cells of `data` in `region`, in id order: the ones `sliceUnits` keeps the units of. The settlement model places each
 * cell's groups from that cell and its own 0.5° and 5° boxes alone, so these cells get the groups the whole map gives them. */
export function cellsInRegion(data: GridData, region: Region): GridData {
  const { runs, total } = runsIn(data.cellIds, 1, Math.round(360 / data.cellDeg), region);
  const out: GridData = {
    ...data,
    length: total,
    positions: new Float32Array(total * 2),
    people: new Float32Array(total),
    cellIds: new Uint32Array(total),
    ways: new Uint8Array(total),
  };
  let j = 0;
  for (const [start, end] of runs) {
    out.positions.set(data.positions.subarray(start * 2, end * 2), j * 2);
    out.people.set(data.people.subarray(start, end), j);
    out.cellIds.set(data.cellIds.subarray(start, end), j);
    out.ways.set(data.ways.subarray(start, end), j);
    j += end - start;
  }
  return out;
}

/** Copy out the units whose cell lies in `region`, keeping id order (ids are cell * 32 + slot, so sorted by cell). */
export function sliceUnits(units: Units, width: number, region: Region): Units {
  const { runs, total } = runsIn(units.ids, ID_SLOTS, width, region);
  const out: Units = {
    length: total,
    positions: new Float32Array(total * 2),
    people: new Float32Array(total),
    kind: new Uint8Array(total),
    ids: new Uint32Array(total),
    counts: [0, 0, 0, 0],
    ...(units.mobility ? { mobility: new Float32Array(total) } : {}),
    ...(units.society ? { society: new Uint16Array(total) } : {}),
  };
  let j = 0;
  for (const [start, end] of runs) {
    out.positions.set(units.positions.subarray(start * 2, end * 2), j * 2);
    out.people.set(units.people.subarray(start, end), j);
    out.kind.set(units.kind.subarray(start, end), j);
    out.ids.set(units.ids.subarray(start, end), j);
    if (units.mobility) out.mobility!.set(units.mobility.subarray(start, end), j);
    if (units.society) out.society!.set(units.society.subarray(start, end), j);
    j += end - start;
  }
  for (let i = 0; i < total; i++) out.counts[out.kind[i]]++;
  return out;
}
