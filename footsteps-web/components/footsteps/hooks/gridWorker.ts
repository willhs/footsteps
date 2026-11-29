import {
  decodeYearGrid,
  type DecodedYearGrid,
  type GridData,
  type YearGrid,
} from './gridData';
import { buildUnitMorph, type MorphPoints } from './unitMorph';
import type { Units } from '../layers/units';
import { sliceUnits, type Region } from './unitRegion';
import { seasonalRegion, seasonalUnits, type Season } from '@/lib/seasons';

declare const self: DedicatedWorkerGlobalScope;
export type GridReply =
  | { year: number; snapshot: YearGrid }
  /** The decoded grid ahead of the snapshot (a copy: the worker still builds the units from it). */
  | { year: number; data: GridData }
  | { year: number; error: string }
  | { id: string; morph: MorphPoints }
  | { id: string; error: string };
type Request =
  | { settlements: boolean; sites: boolean; pastWater: boolean; spread: boolean; ice?: boolean }
  | { year: number }
  | { id: string; fromYear: number; toYear: number; region: Region; season: Season };
type Endpoint = { units: Units; width: number };
// Retain only compact unit endpoints in the worker; render buffers transfer to
// the UI. This cache is independent of the UI's five decoded snapshots.
const units = new Map<number, Endpoint>();
let settlements = false;
let pastWater = false; // `?pastwater=1`: the past-water scenarios keep groups out of their water (lib/pastWater.ts); a year's epochs are a function of the year, so the year-keyed cache below stays right
let ice = false; // `?ice=1`: the year's ice patches keep groups off the ice (lib/iceSheets.ts); a function of the year, so the year-keyed cache stays right
let spread = false; // `?spread=1`: the climate-adjusted HYDE images for the years they cover (lib/adjustedSpread.ts); fixed per page, so the year-keyed caches stay right
let sites = true; // ranked spots inside cells (`?sites=0` keeps the old invented positions, to compare)
function remember(year: number, source: Endpoint) {
  units.delete(year);
  units.set(year, source);
  if (units.size > 4) units.delete(units.keys().next().value!);
}
function endpoint(snapshot: DecodedYearGrid): Endpoint {
  return {
    units: snapshot.units,
    width: Math.round(360 / snapshot.data.cellDeg),
  };
}
async function endpoints(year: number): Promise<Endpoint> {
  const cached = units.get(year);
  if (cached) return cached;
  const snapshot = await decodeYearGrid(year, settlements, sites, pastWater, spread, ice);
  remember(year, endpoint(snapshot));
  return endpoint(snapshot);
}
function buffers(arrays: ArrayBufferView[]) {
  return [...new Set(arrays.map((array) => array.buffer))].filter(
    (buffer): buffer is ArrayBuffer => buffer instanceof ArrayBuffer,
  );
}
self.onmessage = ({ data }: MessageEvent<Request>) => {
  if ('settlements' in data) {
    settlements = data.settlements;
    sites = data.sites;
    pastWater = data.pastWater;
    spread = data.spread;
    ice = data.ice === true;
    units.clear();
    return;
  }
  if ('id' in data) {
    console.log(`[t] morph-request ${data.fromYear} ${data.toYear} ${Math.round(performance.now())}`);
    void Promise.all([endpoints(data.fromYear), endpoints(data.toYear)])
      .then(([from, to]) => {
        const region = data.season === 'off' ? data.region : seasonalRegion(data.region);
        const morph = buildUnitMorph(
          seasonalUnits(sliceUnits(from.units, from.width, region), from.width, data.season),
          seasonalUnits(sliceUnits(to.units, to.width, region), to.width, data.season),
          settlements,
        );
        console.log(`[t] morph-done ${data.fromYear} ${data.toYear} ${Math.round(performance.now())} ${morph.length}`);
        self.postMessage(
          { id: data.id, morph } satisfies GridReply,
          buffers([
            ...Object.values(morph.attributes).map(
              (attribute) => attribute.value,
            ),
            morph.info.kind,
            morph.info.people,
            morph.info.fromPeople,
            morph.info.society,
          ]),
        );
      })
      .catch((error: unknown) =>
        self.postMessage({
          id: data.id,
          error: error instanceof Error ? error.message : String(error),
        } satisfies GridReply),
      );
    return;
  }
  const { year } = data;
  console.log(`[t] ${year} request ${Math.round(performance.now())}`);
  void decodeYearGrid(year, settlements, sites, pastWater, spread, ice, (grid) => self.postMessage({ year, data: grid } satisfies GridReply))
    .then((snapshot) => {
      console.log(`[t] ${year} full ${Math.round(performance.now())}`);
      remember(year, endpoint(snapshot));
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
    .catch((error: unknown) =>
      self.postMessage({
        year,
        error: error instanceof Error ? error.message : String(error),
      } satisfies GridReply),
    );
};
