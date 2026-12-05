import {
  prepareYearGrid,
  readYearGrid,
  yearUnits,
  type DecodedYearGrid,
  type GridData,
  type YearGrid,
} from './gridData';
import { buildUnitMorph, type MorphPoints } from './unitMorph';
import type { Units } from '../layers/units';
import type { AllocatedCity } from '@/lib/settlements';
import { sliceUnits, type Region } from './unitRegion';
import { seasonalRegion, seasonalUnits, type Season } from '@/lib/seasons';

declare const self: DedicatedWorkerGlobalScope;
/** The groups of one view ahead of the whole map's: the morph and each year's cities. */
export type ViewMorph = { data: MorphPoints; citiesFrom: AllocatedCity[]; citiesTo: AllocatedCity[] };
export type GridReply =
  | { year: number; snapshot: YearGrid }
  /** The decoded grid ahead of the snapshot (a copy: the worker still builds the units from it). */
  | { year: number; data: GridData }
  | { year: number; error: string }
  | { id: string; morph: MorphPoints }
  | { id: string; view: ViewMorph }
  /** A grid-only request's grid: the cells alone, nothing built or kept in the worker. */
  | { id: string; grid: GridData }
  | { id: string; error: string };
type Pair = { id: string; fromYear: number; toYear: number; region: Region; season: Season };
type Request =
  | { settlements: boolean; sites: boolean; pastWater: boolean; spread: boolean; ice?: boolean }
  | { year: number }
  /** The year's decoded grid alone: no settlement files, no units. For the firelight's background warm-up. */
  | { id: string; year: number; gridOnly: true }
  /** `view`: build only the region's cells, ahead of any whole year still to be built. */
  | (Pair & { view?: true });
type Endpoint = { units: Units; width: number };
type ViewEndpoint = Endpoint & { cities: AllocatedCity[] };
// Retain only compact unit endpoints in the worker; render buffers transfer to
// the UI. This cache is independent of the UI's five decoded snapshots.
const units = new Map<number, ViewEndpoint>();
// Years being read, and being built: each is read and built once however many requests want it.
const readings = new Map<number, ReturnType<typeof readYearGrid>>();
const builds = new Map<number, Promise<DecodedYearGrid>>();
/** Settles when no view request is waiting; null when none is. Whole years are built after that: one takes many seconds and nothing can interrupt it. */
let viewsDone: Promise<unknown> | null = null;
let settlements = false;
let pastWater = false; // `?pastwater=1`: the past-water scenarios keep groups out of their water (lib/pastWater.ts); a year's epochs are a function of the year, so the year-keyed cache below stays right
let ice = false; // `?ice=1`: the year's ice patches keep groups off the ice (lib/iceSheets.ts); a function of the year, so the year-keyed cache stays right
let spread = false; // `?spread=1`: the climate-adjusted HYDE images for the years they cover (lib/adjustedSpread.ts); fixed per page, so the year-keyed caches stay right
let sites = true; // ranked spots inside cells (`?sites=0` keeps the old invented positions, to compare)
function remember(year: number, source: ViewEndpoint) {
  units.delete(year);
  units.set(year, source);
  if (units.size > 4) units.delete(units.keys().next().value!);
}
const widthOf = (data: GridData) => Math.round(360 / data.cellDeg);
function read(year: number) {
  let reading = readings.get(year);
  if (!reading) {
    reading = readYearGrid(year, settlements, sites, pastWater, spread, ice);
    readings.set(year, reading);
    reading.inputs.catch(() => readings.delete(year)); // the next request reads it again
  }
  return reading;
}
function build(year: number): Promise<DecodedYearGrid> {
  let building = builds.get(year);
  if (!building) {
    building = read(year)
      .inputs.then(async ({ data, settlement }) => {
        while (viewsDone) await viewsDone;
        // From here to `remember` is synchronous: no view request can find the year neither read nor built.
        readings.delete(year);
        const snapshot = prepareYearGrid(year, data, settlement);
        remember(year, { units: snapshot.units, width: widthOf(data), cities: snapshot.cities ?? [] });
        return snapshot;
      })
      .finally(() => builds.delete(year));
    builds.set(year, building);
  }
  return building;
}
async function endpoints(year: number): Promise<Endpoint> {
  const cached = units.get(year);
  if (cached) return cached;
  const snapshot = await build(year);
  return { units: snapshot.units, width: widthOf(snapshot.data) };
}
/** One year's groups round `region`: from the built year if it is held, else built for those cells alone. */
async function viewEndpoint(year: number, region: Region): Promise<ViewEndpoint> {
  const cached = units.get(year);
  if (cached) return cached;
  const inputs = await read(year).inputs;
  const built = yearUnits(inputs, region);
  return { units: built.units, width: widthOf(inputs.data), cities: built.cities ?? [] };
}
function buffers(arrays: ArrayBufferView[]) {
  return [...new Set(arrays.map((array) => array.buffer))].filter(
    (buffer): buffer is ArrayBuffer => buffer instanceof ArrayBuffer,
  );
}
const boxOf = ({ region, season }: Pair) => (season === 'off' ? region : seasonalRegion(region));
function morphOf(from: Endpoint, to: Endpoint, pair: Pair) {
  const box = boxOf(pair);
  return buildUnitMorph(
    seasonalUnits(sliceUnits(from.units, from.width, box), from.width, pair.season),
    seasonalUnits(sliceUnits(to.units, to.width, box), to.width, pair.season),
    settlements,
  );
}
const morphBuffers = (morph: MorphPoints) =>
  buffers([
    ...Object.values(morph.attributes).map((attribute) => attribute.value),
    morph.info.kind,
    morph.info.people,
    morph.info.fromPeople,
    morph.info.society,
  ]);
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if ('settlements' in data) {
    settlements = data.settlements;
    sites = data.sites;
    pastWater = data.pastWater;
    spread = data.spread;
    ice = data.ice === true;
    units.clear();
    readings.clear();
    builds.clear();
    return;
  }
  if ('gridOnly' in data) {
    // A read already under way for the year is joined; otherwise the cells alone are read, so the one worker never
    // builds the year's settlement model (about a second a year) for a caller that wants only the grid.
    const { id, year } = data;
    const cells = readings.get(year)?.data ?? readYearGrid(year, false, sites, pastWater, spread, ice).data;
    cells.then(
      (grid) => self.postMessage({ id, grid } satisfies GridReply),
      (error: unknown) => self.postMessage({ id, error: message(error) } satisfies GridReply),
    );
    return;
  }
  if ('id' in data) {
    const fail = (error: unknown) => self.postMessage({ id: data.id, error: message(error) } satisfies GridReply);
    if (data.view) {
      const answered = Promise.all([viewEndpoint(data.fromYear, boxOf(data)), viewEndpoint(data.toYear, boxOf(data))])
        .then(([from, to]) => {
          const morph = morphOf(from, to, data);
          const view = { data: morph, citiesFrom: from.cities, citiesTo: to.cities };
          self.postMessage({ id: data.id, view } satisfies GridReply, morphBuffers(morph));
        })
        .catch(fail);
      // Registered now, in the message's own turn, so a year whose files arrive meanwhile waits for it.
      const waiting: Promise<void> = Promise.all([viewsDone, answered]).then(() => {
        if (viewsDone === waiting) viewsDone = null;
      });
      viewsDone = waiting;
      return;
    }
    void Promise.all([endpoints(data.fromYear), endpoints(data.toYear)])
      .then(([from, to]) => {
        const morph = morphOf(from, to, data);
        self.postMessage({ id: data.id, morph } satisfies GridReply, morphBuffers(morph));
      })
      .catch(fail);
    return;
  }
  const { year } = data;
  // Asked for before `build`, so the copy is taken before the arrays are handed over below.
  read(year).data.then((grid) => self.postMessage({ year, data: grid } satisfies GridReply), () => {});
  build(year)
    .then((snapshot) => {
      const arrays = [
        snapshot.data.positions,
        snapshot.data.people,
        snapshot.data.cellIds,
        snapshot.data.ways,
        snapshot.gridPoints.attributes.getRadius.value,
        snapshot.gridPoints.attributes.getFillColor.value,
      ];
      const publicSnapshot: YearGrid = {
        ...snapshot,
        units: { length: snapshot.units.length, counts: snapshot.units.counts, unresolved: snapshot.units.unresolved },
      };
      self.postMessage(
        { year, snapshot: publicSnapshot } satisfies GridReply,
        buffers(arrays),
      );
    })
    .catch((error: unknown) => self.postMessage({ year, error: message(error) } satisfies GridReply));
};
