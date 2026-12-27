// Who is in view: the groups and towns inside a box, read from one data-year pair's unit morph. The people, homes, hearths,
// fields, herds and village names round the view are all built from this answer. Pure: no React, no loading.
import type { AllocatedCity } from '@/lib/settlements';
import { hash2 } from '@/lib/rng';
import type { MorphPoints } from '../hooks/unitMorph';
import type { Region } from '../hooks/unitRegion';
import type { MorphGroupInView } from './peopleGen';
import type { ShelterGroup, TownInView } from './shelters';
import { UnitKind } from './units';

/** One data-year pair (y0 earlier, y1 later): the unit morph of a region and the named cities at each end. */
export type MorphScene = {
  y0: number;
  y1: number;
  region: Region;
  data: MorphPoints;
  citiesFrom: AllocatedCity[];
  citiesTo: AllocatedCity[];
};

/** The part of a pair that says who is where (its region says only what was asked for). */
type PairGroups = Omit<MorphScene, 'region'>;

/** The groups and towns in view at one data year. */
export type GroupsInView = { year: number; groups: ShelterGroup[]; towns: TownInView[] };

/** Where a group is drawn, from its mark's place and kind (by its river, or out of one: lib/campSiting.ts). */
export type Sited = (lon: number, lat: number, kind: number) => [number, number];

/** The named cities inside `bounds` (padded by `pad` degrees) as town groups for the people: `from` their people at the pair's
 * first year, `to` at its second (zero where the city is not there). A city has no analog society. */
export function cityTowns(citiesFrom: readonly AllocatedCity[], citiesTo: readonly AllocatedCity[], bounds: Region, pad = 0.05): MorphGroupInView[] {
  const { west, south, east, north } = bounds;
  const at = new Map<string, MorphGroupInView>();
  const add = (city: AllocatedCity, end: 'from' | 'to') => {
    const [lon, lat] = city.position;
    if (lon < west - pad || lon > east + pad || lat < south - pad || lat > north + pad) return;
    const g = at.get(city.id) ?? { lon, lat, kind: UnitKind.Glow, from: 0, to: 0 };
    g[end] = Math.max(0, city.people);
    at.set(city.id, g);
  };
  for (const city of citiesFrom) add(city, 'from');
  for (const city of citiesTo) add(city, 'to');
  return [...at.values()].filter((g) => g.from > 0 || g.to > 0);
}

/** People per group (towns left out) in a pair, at whichever end each group is there; 0 with no groups. */
export function peoplePerGroup({ data }: Pick<MorphScene, 'data'>): number {
  const { kind, people, fromPeople } = data.info;
  let sum = 0;
  let groups = 0;
  for (let i = 0; i < kind.length; i++) {
    if (kind[i] === UnitKind.Glow) continue;
    sum += Math.max(people[i], fromPeople[i]);
    groups++;
  }
  return groups ? sum / groups : 0;
}

/** Whether any group or town stands (`sited`) inside `box`, `share` (0..1) of the way through the pair: at either end, one of only the
 * other year is drawn at no strength. */
export function anyoneInBox(scene: PairGroups, box: Region, share: number, sited: Sited): boolean {
  const inside = (g: MorphGroupInView) => g.lon >= box.west && g.lon <= box.east && g.lat >= box.south && g.lat <= box.north;
  return morphGroupsInView(scene, box, sited).some((g) => inside(g) && ((g.from > 0 && share < 1) || (g.to > 0 && share > 0)));
}

/** Cell groups and named cities inside `bounds` (padded by `pad` degrees), with each cell's people at the pair's two endpoints. */
export function morphGroupsInView(scene: PairGroups, bounds: Region, sited: Sited, pad = 0.05): MorphGroupInView[] {
  const { west, south, east, north } = bounds;
  const pos = scene.data.attributes.getPosition.value;
  const { kind, people: to, fromPeople: from, society } = scene.data.info;
  const groups: MorphGroupInView[] = [];
  for (let i = 0; i < kind.length; i++) {
    const lon = pos[i * 2];
    const lat = pos[i * 2 + 1];
    if (lon < west - pad || lon > east + pad || lat < south - pad || lat > north + pad) continue;
    if (from[i] <= 0 && to[i] <= 0) continue;
    const [x, y] = sited(lon, lat, kind[i]);
    groups.push({ lon: x, lat: y, home: [lon, lat], kind: kind[i], from: from[i], to: to[i], society: society[i] });
  }
  for (const city of cityTowns(scene.citiesFrom, scene.citiesTo, bounds, pad)) {
    const [lon, lat] = sited(city.lon, city.lat, city.kind);
    groups.push({ ...city, lon, lat });
  }
  return groups;
}

/** The groups and towns inside `bounds` (padded), each with its people blended `share` (0..1) of the way from the pair's first year
 * to its second. A group or town at neither year is left out. `year` is the year the dwellings' kinds are read for. */
export function groupsInView(scene: PairGroups, bounds: Region, share: number, year: number, sited: Sited): GroupsInView {
  const groups: ShelterGroup[] = [];
  const towns: TownInView[] = [];
  for (const g of morphGroupsInView(scene, bounds, sited)) {
    let count: number;
    if (g.kind === UnitKind.Glow && !g.home) {
      count = g.from * (1 - share) + g.to * share;
    } else {
      // A group at both years grows or shrinks by its blended head count. One that arrives or leaves does so whole, at its own moment
      // in the pair (a stable hash of its place), so arrivals are spread over the pair instead of all landing on one step.
      const moment = hash2(Math.round(g.home![0] * 1e4), Math.round(g.home![1] * 1e4));
      count = g.from > 0 && g.to > 0 ? g.from + (g.to - g.from) * share : g.to > 0 ? (share > moment ? g.to : 0) : share < moment ? g.from : 0;
    }
    if (count <= 0) continue;
    if (g.kind === UnitKind.Glow) {
      towns.push({ lon: g.lon, lat: g.lat, people: count, planPeople: Math.max(g.from, g.to), ...(g.society !== undefined ? { society: g.society } : {}) });
    } else {
      groups.push({ lon: g.lon, lat: g.lat, home: g.home!, kind: g.kind, people: count, society: g.society! });
    }
  }
  return { year, groups, towns };
}
