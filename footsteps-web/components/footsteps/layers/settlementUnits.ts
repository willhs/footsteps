import type { GridData } from '../hooks/gridData';
import { UnitKind, KIND_OF_WAY, groupSize, type Units, type UnitKindValue } from './units';
import type { WayOfLifeValue } from '@/lib/waysOfLife';
import { rng } from '@/lib/rng';
import { foragerUsesClimate, layoutOfPattern, profileAt, type Layout, type SettlementCatalog } from '@/lib/settlements';
import { rasterWorldAt } from '@/lib/worldAt';
import { CAUSE_ICE, CAUSE_WATER, sitesAt, type SiteRanker } from './siteRanking';
import { DISPERSE_POOL, layGroups } from './settlementLayout';
import { NO_SOCIETY, type DwellingTable } from '@/lib/dwellings';
import { NO_EPOCHS, type Epochs } from '@/lib/pastWater';

const slots = [0, 20, 24, 25];
const laidInto = { x: new Float64Array(20), y: new Float64Array(20) }; // layGroups' scratch: at most 20 groups a cell
const limits = [20, 4, 1, 4];
const HAS_GROUP_SEED = 3266489917; // its own stream: the other per-cell draws (places, analogs) keep theirs

/** How many groups a cell of `people` holds when a typical group there is `size` people. Groups follow the people: a cell with too
 * few for one group holds a whole one with probability people / size (a band's range covers many 5′ cells), so counts over an
 * area are right without a floor per cell. The draw is the cell's own, the same every year: more people only ever adds the group,
 * and no neighbour can move it. Until 2026-12-25 every populated cell got a group, which drew 3.9 million people at the glacial
 * maximum as an even carpet of 1.26 million "groups" of about 3. */
export function groupsIn(cellId: number, kind: UnitKindValue, people: number, size: number): number {
  if (kind === UnitKind.Glow) return 1; // a town's glow is the cell
  if (people < size) return rng(cellId * HAS_GROUP_SEED + 5)() < people / size ? 1 : 0;
  return Math.min(limits[kind], Math.max(1, Math.round(people / size)));
}

/** Bounded, deterministic long-tail allocations. Shares represent people assigned
 * to a group, not a census of a real settlement. A cell with at least one group's people keeps its exact count; thinner cells hold
 * a whole group or none (`groupsIn`), which keeps the count over an area, not per cell.
 * Fixed positions and existing ID slots preserve the year morph's contract.
 * With `sites`, a cell's groups sit on its ranked spots (siteRanking.ts: flat, near fresh water, near the year's coast, never in
 * the sea), and a farming cell's groups follow the settlement pattern of the analog each was drawn from (settlementLayout.ts:
 * scattered farmsteads, a tight hamlet, or villages apart); without `sites`, at invented positions that ignore land and water. `epochs`: the
 * exclusions the ranker was loaded with that hold this year (lib/worldAt.ts `exclusionsAt`); the year's raster world says the rest. */
export function buildSettlementUnits(
  data: GridData, catalog: SettlementCatalog, year: number, habitat: Uint8ClampedArray | null, sites?: SiteRanker | null,
  dwellings?: DwellingTable | null,
  epochs: Epochs = NO_EPOCHS,
): Units {
  const here = sites ? sitesAt(sites, rasterWorldAt(year, epochs)) : null;
  // By cause too: a cell under both ice and modelled water counts in each, so each note says only what its own layer did.
  const unresolved = { groups: 0, people: 0, ice: { groups: 0, people: 0 }, water: { groups: 0, people: 0 } };
  const per = new Uint8Array(data.length);
  const kinds = new Uint8Array(data.length);
  // Keyed by a number (block row, column, way), not a string: this runs for every cell of a year (hundreds of thousands).
  const profiles = new Map<number, ReturnType<typeof profileAt>>();
  const componentsFor = (i: number, way: number) => {
    const lon = data.positions[i * 2];
    const lat = data.positions[i * 2 + 1];
    // Climate-matched profiles vary per 0.5° habitat cell, regional ones per 5° box.
    const deg = habitat && foragerUsesClimate(catalog, lon, lat, way, year) ? 0.5 : 5;
    const key = ((Math.floor((90 - lat) / deg) * 1024 + Math.floor((lon + 180) / deg)) * 64 + way) * 2 + (deg === 5 ? 1 : 0);
    let profile = profiles.get(key);
    if (!profile) {
      profile = profileAt(catalog, lon, lat, way, year, habitat);
      profiles.set(key, profile);
    }
    return profile.components;
  };
  let total = 0;
  // The first pass's components and their weight per cell, for the second (looked up once, not twice).
  const cellComponents: ReturnType<typeof profileAt>['components'][] = new Array(data.length);
  const cellWeights = new Float64Array(data.length);
  const cellSizes = new Float64Array(data.length); // a typical group's people, by the cell's mix
  for (let i = 0; i < data.length; i++) {
    const way = data.ways[i] as WayOfLifeValue;
    const kind = KIND_OF_WAY[way];
    kinds[i] = kind;
    if (data.people[i] <= 0) continue;
    const components = componentsFor(i, way);
    const weight = components.reduce((sum, c) => sum + c.weight, 0);
    cellComponents[i] = components;
    cellWeights[i] = weight;
    const size = weight ? components.reduce((sum, c) => sum + c.size * c.weight, 0) / weight : groupSize(kind);
    cellSizes[i] = size;
    per[i] = groupsIn(data.cellIds[i], kind, data.people[i], size);
    // A cell that modelled past water or ice leaves with no usable ground: its people stay in the totals, its groups are not drawn (and counted here).
    const spots = here?.excluded(data.cellIds[i]) ? here.spotsFor(data.cellIds[i], 1) : null;
    if (spots?.unresolved) {
      unresolved.groups += per[i];
      unresolved.people += data.people[i];
      for (const [bit, tally] of [[CAUSE_ICE, unresolved.ice], [CAUSE_WATER, unresolved.water]] as const) {
        if (spots.cause! & bit) {
          tally.groups += per[i];
          tally.people += data.people[i];
        }
      }
      per[i] = 0;
      continue;
    }
    total += per[i];
  }
  const out: Units = {
    length: total, positions: new Float32Array(total * 2), people: new Float32Array(total),
    kind: new Uint8Array(total), ids: new Uint32Array(total), counts: [0, 0, 0, 0],
    mobility: new Float32Array(total), society: new Uint16Array(total).fill(NO_SOCIETY),
    ...(epochs.length ? { unresolved } : {}),
  };
  let j = 0;
  for (let i = 0; i < data.length; i++) {
    const count = per[i];
    if (!count) continue;
    const kind = kinds[i] as UnitKindValue;
    const components = cellComponents[i];
    const weight = cellWeights[i];
    const sizes: number[] = [];
    const mobility: number[] = [];
    const layouts: Layout[] = [];
    const societies: number[] = [];
    const rand = rng(data.cellIds[i] * 2246822519 + 7);
    const centres = [rand() - 0.5, rand() - 0.5, rand() - 0.5, rand() - 0.5];
    const choice = rng(data.cellIds[i] * 2654435761);
    for (let c = 0; c < count; c++) {
      let target = choice() * weight;
      const component = components.find((item) => (target -= item.weight) <= 0);
      // Truncated Pareto tail; normalisation below preserves every cell's budget.
      layouts.push(layoutOfPattern(component?.pattern ?? null));
      societies.push((component && dwellings?.index.get(component.society)) ?? NO_SOCIETY);
      sizes.push((component?.size ?? 1) * Math.min(8, (1 - choice()) ** -0.8));
      mobility.push(!component || component.mode === 'settled' ? 0 : component.mode === 'aggregation' ? 0.1
        : component?.moves !== null && component?.moves !== undefined ? Math.min(1, component.moves / 12) : 0.5);
    }
    const sum = sizes.reduce((a, b) => a + b, 0);
    // A thin cell's one group is a whole group, not the cell's few people.
    const cellPeople = kind === UnitKind.Glow ? data.people[i] : Math.max(data.people[i], cellSizes[i]);
    let assigned = 0;
    const spots = here && kind !== UnitKind.Glow ? here.spotsFor(data.cellIds[i], kind === UnitKind.Village ? Math.max(count, DISPERSE_POOL) : count) : null;
    // A city's glow is the cell, so it stays on the cell centre unless the centre is under water.
    const glowSpot = here && kind === UnitKind.Glow && here.isWet(data.cellIds[i], 0, 0) ? here.spotsFor(data.cellIds[i], 1) : null;
    // Only farmers have a layout: bands and camps keep one ranked spot each (every group 'nucleated' is exactly that).
    const laid = spots && kind === UnitKind.Village
      ? layGroups(layouts, spots, (x, y) => here!.isWet(data.cellIds[i], x, y), data.cellIds[i], laidInto) : null;
    for (let c = 0; c < count; c++) {
      if (laid) {
        out.positions[j * 2] = data.positions[i * 2] + laid.x[c] * data.cellDeg;
        out.positions[j * 2 + 1] = data.positions[i * 2 + 1] + laid.y[c] * data.cellDeg;
      } else if (spots || glowSpot) {
        // More groups than dry spots stack on the dry ones, never in the sea.
        const at = spots ?? glowSpot!;
        const s = at.dry ? c % at.dry : 0;
        out.positions[j * 2] = data.positions[i * 2] + at.x[s] * data.cellDeg;
        out.positions[j * 2 + 1] = data.positions[i * 2 + 1] + at.y[s] * data.cellDeg;
      } else {
        const jitter = kind === UnitKind.Glow ? 0 : 0.9;
        const centre = (c % 2) * 2;
        out.positions[j * 2] = data.positions[i * 2] + (centres[centre] * 0.65 + (rand() - 0.5) * 0.3) * data.cellDeg * jitter;
        out.positions[j * 2 + 1] = data.positions[i * 2 + 1] + (centres[centre + 1] * 0.65 + (rand() - 0.5) * 0.3) * data.cellDeg * jitter;
      }
      out.people[j] = c === count - 1 ? Math.max(0, cellPeople - assigned) : cellPeople * sizes[c] / sum;
      assigned += out.people[j];
      out.kind[j] = kind;
      out.mobility![j] = mobility[c];
      out.society![j] = societies[c];
      out.ids[j] = data.cellIds[i] * 32 + slots[kind] + c;
      out.counts[kind]++;
      j++;
    }
  }
  return out;
}
