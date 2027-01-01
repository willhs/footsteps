// Islands HYDE peoples before anyone reached them. HYDE 3.5 spreads each modern country's estimated people over its land at every
// date, so it has people on Iceland from 10,000 BCE, on Galápagos before 1535, on the Canaries, Madagascar, Hawaii and the
// Caribbean before their first settlers (checked on the served grid images, 2026-11-28). Before an island's first settlement
// its cells are left empty (components/footsteps/hooks/gridData.ts); after it, HYDE's people stand.
//
// The islands are in firstSettlement.json, which the climate-adjusted spread (footstep-generator/hyde_climate_spread.py) reads
// too: it moves nobody into or out of a box before its year, so emptying the cells here takes the same people from both images.
// After changing a box or year, regenerate and republish the adjusted images and bump adjustedSpread's version (lib/dataFiles.json);
// docs/ops/hyde-climate-spread.md.
//
// Boxes are drawn tight round the islands so no mainland coast falls inside one. `year` is the first HYDE year that keeps
// people: a calendar year (negative = BCE) at or after the first dated settlement, rounded to the HYDE years.
// The anthropology atlas behind the person cards applies the same boxes (footstep-generator/world_corrections.py); after a change,
// see lib/worldCorrections.test.ts.
import firstSettlements from './firstSettlement.json';
import { smoothstep } from './math';

/** The boxes of the island, abandonment and farmer-island tables are finer than a coarse image's cells: those steps apply only
 * to images at least as fine as the forager model's 0.5° (720 wide); a smaller test image is drawn as it is. */
export const MIN_WORLD_WIDTH = 720;

export type FirstSettlement = {
  name: string;
  /** [west, east, south, north], degrees. */
  box: readonly [number, number, number, number];
  /** First calendar year with people; HYDE's cells in the box are emptied before it. */
  year: number;
  /** The first settlers brought farming, so nobody here is read as a forager (lib/farmerIslands.ts). */
  settled_by_farmers?: boolean;
  source: string;
};

export const FIRST_SETTLEMENTS = firstSettlements as unknown as readonly FirstSettlement[];

/** Places people left for a while: the ice-age north of Europe. The pre-HYDE model (prehistory_population.py) thins west
 * Europe's people to half at the glacial maximum but still has bands right up to the ice in Denmark, north Germany and Britain;
 * the dated record has nobody there. Modelled years in the window are left empty here. */
export type Abandonment = { name: string; box: readonly [number, number, number, number]; from: number; to: number; source: string };

export const ABANDONMENTS: readonly Abandonment[] = [
  {
    name: 'Britain and Ireland at the glacial maximum',
    box: [-11, 2, 49.9, 61],
    from: -24000,
    to: -13000,
    source: 'No human presence in Britain between ~25 and ~15 ka cal BP; recolonised from ~14.7 ka (Jacobi & Higham 2011; Pettitt & White 2012, The British Palaeolithic).',
  },
  {
    name: 'The north European plain at the glacial maximum',
    box: [2, 20, 52, 58],
    from: -23000,
    to: -14000,
    source: 'North of ~52°N between the Rhine and the Vistula, no sites from ~25 to ~16 ka cal BP; Magdalenian and Hamburgian recolonisation from ~16-15 ka (Maier et al. 2016, Quat Int 425:49; Grimm et al. 2020).',
  },
];

/** People thin out over this distance outside an abandoned region, from nobody at its box to the model's count. The dated sites say
 * which side of a rough line was empty, not where the last camp stood; cut off at the box, the crowd ended in straight lines
 * across France and the North Sea. The width is a drawing choice, not a finding. */
export const ABANDONMENT_FADE_KM = 300;
const KM_PER_DEG = 111.195; // a degree of latitude on a sphere of 6,371 km

/** What share (0..1) of the model's people stay in each cell round the regions left empty in `year` (`width` × `height`, as
 * `unsettledCells`): 0 in the boxes, rising to 1 ABANDONMENT_FADE_KM outside them. Null when no region was empty. */
export function abandonmentShares(year: number, width: number, height: number): Float64Array | null {
  const left = ABANDONMENTS.filter((a) => year >= a.from && year < a.to);
  if (!left.length) return null;
  const shares = new Float64Array(width * height).fill(1);
  const deg = 360 / width;
  for (let row = 0; row < height; row++) {
    const lat = 90 - (row + 0.5) * deg;
    const kmPerDegLon = KM_PER_DEG * Math.cos((lat * Math.PI) / 180);
    for (const { box: [west, east, south, north] } of left) {
      const dy = Math.max(south - lat, lat - north, 0) * KM_PER_DEG;
      if (dy >= ABANDONMENT_FADE_KM) continue;
      for (let col = 0; col < width; col++) {
        const lon = -180 + (col + 0.5) * deg;
        const dx = Math.max(west - lon, lon - east, 0) * kmPerDegLon;
        const share = smoothstep(0, ABANDONMENT_FADE_KM, Math.sqrt(dx * dx + dy * dy));
        const i = row * width + col;
        if (share < shares[i]) shares[i] = share;
      }
    }
  }
  return shares;
}

/** Why nobody should be at a point in a year: before its first settlers, or in a window when the region was left, else null. */
export function unsettledAt(lon: number, lat: number, year: number): FirstSettlement | Abandonment | null {
  for (const s of FIRST_SETTLEMENTS) {
    if (year >= s.year) continue;
    const [w, e, south, north] = s.box;
    if (lon >= w && lon <= e && lat >= south && lat <= north) return s;
  }
  for (const a of ABANDONMENTS) {
    if (year < a.from || year >= a.to) continue;
    const [w, e, south, north] = a.box;
    if (lon >= w && lon <= e && lat >= south && lat <= north) return a;
  }
  return null;
}

/** `unsettledAt` for a whole world image at once (`width` × `height`, row 0 north, column 0 at 180° W): 1 where nobody should be
 * at the cell's centre in `year`, or null when no box applies. It walks the boxes' own cells, not the world's: the grid decoder
 * must not ask `unsettledAt` of each populated cell (~1.3 million a year, 90% of the decode and seconds of the first load). */
export function unsettledCells(year: number, width: number, height: number): Uint8Array | null {
  const boxes = [
    ...FIRST_SETTLEMENTS.filter((s) => year < s.year),
    ...ABANDONMENTS.filter((a) => year >= a.from && year < a.to),
  ].map((entry) => entry.box);
  if (!boxes.length) return null;

  const cells = new Uint8Array(width * height);
  markBoxes(cells, boxes, width, height);
  return cells;
}

/** Set to 1 the cells of a whole-world image (row 0 north, column 0 at 180° W) whose centre is in any box, edges included. */
export function markBoxes(cells: Uint8Array, boxes: readonly FirstSettlement['box'][], width: number, height: number): void {
  const deg = 360 / width;
  for (const [west, east, south, north] of boxes) {
    const rowEnd = Math.min(height, Math.ceil((90 - south) / deg));
    const colEnd = Math.min(width, Math.ceil((east + 180) / deg));
    for (let row = Math.max(0, Math.floor((90 - north) / deg)); row < rowEnd; row++) {
      const lat = 90 - (row + 0.5) * deg;
      if (lat < south || lat > north) continue;
      for (let col = Math.max(0, Math.floor((west + 180) / deg)); col < colEnd; col++) {
        const lon = -180 + (col + 0.5) * deg;
        if (lon >= west && lon <= east) cells[row * width + col] = 1;
      }
    }
  }
}
