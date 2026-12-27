import {
  prepareYearGrid,
  readYearGrid,
  yearUnits,
  type DecodedYearGrid,
  type GridData,
  type GridOptions,
  type YearGrid,
} from './gridData';
import { buildUnitMorph, type MorphPoints } from './unitMorph';
import type { Units } from '../layers/units';
import { peoplePerFire } from '@/lib/fires';
import type { AllocatedCity } from '@/lib/settlements';
import { sliceUnits, type Region } from './unitRegion';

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
type Pair = { id: string; fromYear: number; toYear: number; region: Region };
type Request =
  /** The page's options, once before any request (gridWorkerClient.ts). */
  | { options: GridOptions }
  | { year: number }
  /** The year's decoded grid alone: no settlement files, no units. For the firelight's background warm-up. */
  | { id: string; year: number; gridOnly: true }
  /** `view`: build only the region's cells from the years' readings, never a whole year (gridLoader sends these to their own worker). */
  | (Pair & { view?: true });
/** `total`: the year's people, whole world: what its fires are shared out by. */
type Endpoint = { units: Units; width: number; total: number };
type ViewEndpoint = Endpoint & { cities: AllocatedCity[] };
// Retain only compact unit endpoints in the worker; render buffers transfer to
// the UI. This cache is independent of the UI's five decoded snapshots.
const units = new Map<number, ViewEndpoint>();
// Years being read, and being built: each is read and built once however many requests want it.
const readings = new Map<number, ReturnType<typeof readYearGrid>>();
const builds = new Map<number, Promise<DecodedYearGrid>>();
/** Read years kept for view requests (gridLoader runs them in a worker of their own, which never builds a whole year and so never
 * lets a reading go): the pair on screen and the next pair ahead. A whole-map build lets its year's reading go as it starts. */
const READINGS_KEPT = 4;
// Fixed per page; past water's epochs and the ice patches are functions of the year, so the year-keyed caches stay right.
let options: GridOptions = {};
function remember(year: number, source: ViewEndpoint) {
  units.delete(year);
  units.set(year, source);
  if (units.size > 4) units.delete(units.keys().next().value!);
}
const widthOf = (data: GridData) => Math.round(360 / data.cellDeg);
/** `first`: the region a view is about to build, so only the site and water images under it are started (none: whole). */
function read(year: number, first?: Region) {
  let reading = readings.get(year);
  if (!reading) {
    reading = readYearGrid(year, options, first);
    readings.set(year, reading);
    reading.ready.catch(() => readings.delete(year)); // the next request reads it again
    // A build under way holds its own reading, so letting the oldest go only means a later request reads it again.
    while (readings.size > READINGS_KEPT) readings.delete(readings.keys().next().value!);
  }
  return reading;
}
function build(year: number): Promise<DecodedYearGrid> {
  let building = builds.get(year);
  if (!building) {
    building = read(year)
      .inputs()
      .then(({ data, settlement }) => {
        readings.delete(year);
        const snapshot = prepareYearGrid(year, data, settlement);
        remember(year, { units: snapshot.units, width: widthOf(data), total: data.total, cities: snapshot.cities ?? [] });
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
  return { units: snapshot.units, width: widthOf(snapshot.data), total: snapshot.data.total };
}
/** One year's groups round `region`: from the built year if it is held, else built for those cells alone. */
async function viewEndpoint(year: number, region: Region): Promise<ViewEndpoint> {
  const cached = units.get(year);
  if (cached) return cached;
  const inputs = await read(year, region).inputs(region);
  const built = yearUnits(inputs, region);
  return { units: built.units, width: widthOf(inputs.data), total: inputs.data.total, cities: built.cities ?? [] };
}
function buffers(arrays: ArrayBufferView[]) {
  return [...new Set(arrays.map((array) => array.buffer))].filter(
    (buffer): buffer is ArrayBuffer => buffer instanceof ArrayBuffer,
  );
}
function morphOf(from: Endpoint, to: Endpoint, pair: Pair) {
  return buildUnitMorph(
    sliceUnits(from.units, from.width, pair.region),
    sliceUnits(to.units, to.width, pair.region),
    options.settlements === true,
    { from: peoplePerFire(from.total), to: peoplePerFire(to.total) },
  );
}
const morphBuffers = (morph: MorphPoints) =>
  buffers([
    ...Object.values(morph.attributes).map((attribute) => attribute.value),
    morph.info.kind,
    morph.info.people,
    morph.info.fromPeople,
    morph.info.society,
    morph.info.ids,
  ]);
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if ('options' in data) {
    options = data.options;
    units.clear();
    readings.clear();
    builds.clear();
    return;
  }
  if ('gridOnly' in data) {
    // A read already under way for the year is joined; otherwise the cells alone are read, so the one worker never
    // builds the year's settlement model (about a second a year) for a caller that wants only the grid.
    const { id, year } = data;
    const cells = readings.get(year)?.data ?? readYearGrid(year, { ...options, settlements: false }).data;
    cells.then(
      (grid) => self.postMessage({ id, grid } satisfies GridReply),
      (error: unknown) => self.postMessage({ id, error: message(error) } satisfies GridReply),
    );
    return;
  }
  if ('id' in data) {
    const fail = (error: unknown) => self.postMessage({ id: data.id, error: message(error) } satisfies GridReply);
    if (data.view) {
      void Promise.all([viewEndpoint(data.fromYear, data.region), viewEndpoint(data.toYear, data.region)])
        .then(([from, to]) => {
          const morph = morphOf(from, to, data);
          const view = { data: morph, citiesFrom: from.cities, citiesTo: to.cities };
          self.postMessage({ id: data.id, view } satisfies GridReply, morphBuffers(morph));
        })
        .catch(fail);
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
