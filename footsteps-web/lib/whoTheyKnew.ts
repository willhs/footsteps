// "Who they knew" (`?knew=1`, a trial, off until reviewed): when you click a forager band, two soft rings round it on the map
// for the people they would have met, sized by how hunter-gatherer groups nest.
//
// The sizes are cited. Hamilton et al. 2007 (Proc R Soc B 274:2195, doi:10.1098/rspb.2007.0564, Table 1; 1,189 groups in 339
// hunter-gatherer societies from Binford's compilation) give the geometric mean size of each level: family 4.5, dispersed group
// 15.6, aggregated group 53.7, periodic aggregation ("multi-group socio-economic aggregations") 165, and regional population
// ("the total size of regional ethnic units") 839, each level about four times the one below. Hill et al. 2014 (PLoS ONE 9:e102806,
// doi:10.1371/journal.pone.0102806) found Ache and Hadza adults meet adults of other bands often (5-29% a year for a random pair),
// so the regional population is people one actually knew of and met, not a line on a map.
//
// What is NOT known is who belonged to whom. So the rings are a modelling choice: the nearest foragers, counted outward from the
// clicked spot through the year's population cells until each level's size is reached. A ring is that distance, not a border:
// drawn as a faint line only while the band is selected. Foragers only, both for who gets rings and for who is counted: it is
// the only way of life Hamilton's levels describe (a farming cell of thousands next door is not a band's gathering).
import type { GridData } from '@/components/footsteps/hooks/gridData';
import { WayOfLife } from './waysOfLife';

/** Hamilton et al. 2007, Table 1: periodic aggregation, geometric mean (95% CI 152-181). */
export const GATHERING_PEOPLE = 165;
/** Hamilton et al. 2007, Table 1: regional population, geometric mean (95% CI 736-954). Same figure as lib/regionalGroup.ts. */
export const WIDER_WORLD_PEOPLE = 839;
/**
 * Search no further than 64 cells of 5′ (5.3°, about 590 km): the largest regional-group block (lib/regionalGroup.ts).
 * East-west a cell narrows with cos(latitude), so each row searches 1/cos(latitude) times as many columns.
 */
export const MAX_SEARCH_CELLS = 64;
/** A ring that reaches past this would say "they knew people 600 km away": leave it out instead. */
export const MAX_RING_KM = 600;
const EARTH_RADIUS_KM = 6371;

export type KnewRing = {
  /** Which Hamilton level: the periodic gathering or the regional population. */
  level: 'gathering' | 'wider';
  /** Hamilton's size for the level. */
  target: number;
  /** Modelled people inside the ring (at least `target`). */
  people: number;
  /** Ring radius in km from the clicked spot. */
  km: number;
};

export type WhoTheyKnew = { lon: number; lat: number; rings: KnewRing[] };

function km(lon1: number, lat1: number, lon2: number, lat2: number) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function lowerBound(ids: Uint32Array, length: number, value: number) {
  let lo = 0;
  let hi = length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ids[mid] < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The rings for a forager band clicked at (lon, lat), or null where the cell holds no one or is not foragers. */
export function whoTheyKnew(grid: GridData, lon: number, lat: number): WhoTheyKnew | null {
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return null;
  const width = Math.round(360 / grid.cellDeg);
  const height = Math.round(180 / grid.cellDeg);
  const col = Math.floor((((lon + 180) % 360 + 360) % 360) / grid.cellDeg);
  const row = Math.min(height - 1, Math.floor((90 - lat) / grid.cellDeg));
  const here = lowerBound(grid.cellIds, grid.length, row * width + col);
  if (here >= grid.length || grid.cellIds[here] !== row * width + col || grid.people[here] <= 0) return null;
  if (grid.ways[here] !== WayOfLife.Forager) return null;

  // Every forager cell in reach of the click, with its distance (rows are contiguous id runs: two searches a row).
  const found: [distance: number, people: number][] = [];
  const halfCell = (grid.cellDeg * Math.PI / 180) * EARTH_RADIUS_KM / 2;
  for (let r = Math.max(0, row - MAX_SEARCH_CELLS); r <= Math.min(height - 1, row + MAX_SEARCH_CELLS); r++) {
    const cLat = 90 - (r + 0.5) * grid.cellDeg;
    const reach = Math.min(Math.floor(width / 2), Math.ceil(MAX_SEARCH_CELLS / Math.cos((cLat * Math.PI) / 180)));
    // Half way round each way is the same column twice: stop one short.
    const last = Math.min(reach, width - 1 - reach);
    for (let dc = -reach; dc <= last; ) {
      // Walk one run of columns that does not cross the antimeridian.
      const c0 = ((col + dc) % width + width) % width;
      const run = Math.min(last - dc + 1, width - c0);
      const first = lowerBound(grid.cellIds, grid.length, r * width + c0);
      for (let i = first; i < grid.length && grid.cellIds[i] < r * width + c0 + run; i++) {
        if (grid.people[i] <= 0 || grid.ways[i] !== WayOfLife.Forager) continue;
        const cLon = ((grid.cellIds[i] % width) + 0.5) * grid.cellDeg - 180;
        found.push([km(lon, lat, cLon, cLat), grid.people[i]]);
      }
      dc += run;
    }
  }
  found.sort((a, b) => a[0] - b[0]);

  const rings: KnewRing[] = [];
  const levels = [['gathering', GATHERING_PEOPLE], ['wider', WIDER_WORLD_PEOPLE]] as const;
  let sum = 0;
  let next = 0;
  for (const [distance, people] of found) {
    sum += people;
    while (next < levels.length && sum >= levels[next][1]) {
      // The ring reaches the far side of the last cell it needs, so the counted people sit inside it.
      const ringKm = distance + halfCell;
      if (ringKm <= MAX_RING_KM) rings.push({ level: levels[next][0], target: levels[next][1], people: sum, km: ringKm });
      next++;
    }
    if (next === levels.length) break;
  }
  return rings.length ? { lon, lat, rings } : null;
}

/** The card rounds sizes to the nearest 5 (165, ~840), so the number reads as the estimate it is. */
const SIZE_ROUNDING = 5;
const about = (n: number) => (Math.round(n / SIZE_ROUNDING) * SIZE_ROUNDING).toLocaleString('en-US');

/** The rings to put on the map: one where both sizes are reached at the same distance. */
export function ringsToDraw(knew: WhoTheyKnew): KnewRing[] {
  return knew.rings.filter((ring, i) => ring.km !== knew.rings[i - 1]?.km);
}

/**
 * The card's lines, one per size, with the ring's look named so the card works as the legend. Hamilton's level 5 gathers at
 * "periods usually greater than every year": usually a year or more apart.
 */
export function knewLines(knew: WhoTheyKnew): { icon: 'gathering' | 'spread'; text: string; label: string }[] {
  const oneRing = ringsToDraw(knew).length < knew.rings.length;
  return knew.rings.map((ring) =>
    ring.level === 'gathering'
      ? {
          icon: 'gathering',
          text: `Gathered with ~${about(ring.target)}, usually a year or more apart · ${oneRing ? 'one ring' : 'inner ring'}`,
          label: 'Periodic gathering',
        }
      : {
          icon: 'spread',
          text: `Knew of ~${about(ring.target)} in their wider world · ${oneRing ? 'same ring' : 'outer ring'}`,
          label: 'Wider world',
        },
  );
}

export const KNEW_LABEL = 'Modelled · sizes from recorded foragers';
export const KNEW_NOTES = [
  'Who they knew: hunter-gatherer groups nest, each level about four times the one below. Across 339 recorded societies a family averaged 4.5 people, a gathering of several groups (usually a year or more apart) 165, and a regional population 839 (Hamilton et al. 2007, Proc R Soc B).',
  'Ache and Hadza adults met adults from other bands often, 5-29% of random pairs a year (Hill et al. 2014, PLoS ONE), so the wider world was people they could meet, not strangers.',
  'Which people belonged to the gathering and the wider world is not known. The rings take the nearest foragers on the map until each size is reached; farmers, herders and townspeople are not counted. A ring is a distance, not a border.',
];
