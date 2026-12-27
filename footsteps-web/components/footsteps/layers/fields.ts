// Fields, gardens and paths (`?fields=1`): what each group's way of life did to the land round it, as low ground-hugging quads the
// close-up drapes on its 3D ground (fieldsDrape.ts). This file says where land goes and how much; fieldShapes.ts its shape; fieldCrops.ts
// what grows on it and its colour. The layout is IMAGINED; how much is farmed follows HYDE's cropland share of the 0.5° cell (MODELLED),
// out to a farmed radius from site-catchment work (CITED):
//   - Chisholm, M. (1962) Rural Settlement and Land Use: most cultivated land lies within about 1 km of the farmstead, little beyond 2-3 km.
//   - Vita-Finzi, C. & Higgs, E. S. (1970) Proc. Prehist. Soc. 36: 1-37: a 5 km (one hour's walk) catchment for farmers.
// Everything is a pure function of the groups in view (seeded by `groupSeed`, as households are), so a place always draws the same land.
import { clearingUse, gardenRgb, isSwidden, LOOKS, stripUse } from './fieldCrops';
import { clearings, disk, farmBlocks, rect, townWays, track, type Corner, type LandPatch, type Owns, type Spot } from './fieldShapes';
import { HEARTH_FROM_HOME_M, HOUSEHOLD_SPACING_M, householdsOf, MEAN_HOUSEHOLD, metresPerDegree, offsetByMetres } from './households';
import { groupSeed } from './peopleGen';
import { WATER_CELL_DEG } from '../hooks/landUseGrid';
import { nominalPeople, townRadius, townRoofs, type TownInView } from './shelters';
import { clearOfLanes, planSize, townPlan, type TownPlan } from '@/lib/townPlan';
import { UnitKind } from './units';
import { hash3 } from '@/lib/rng';

/** A group in view and what the land round it says. `crop`, `grazing`: HYDE shares of its 0.5° cell (0..1). */
export type LandGroup = {
  lon: number;
  lat: number;
  kind: number;
  people: number;
  crop: number;
  grazing: number;
  /** The group's share of its 5′ cell's people (0..1]: the cell's cropland is farmed by its groups in proportion to their people. */
  cellShare: number;
};
export type LandTown = TownInView & { crop: number; cellShare: number };
export type LandContext = {
  /** Crop ids around a place at the year (lib/food.ts `cropsAround`); empty when unknown. */
  crops: (lon: number, lat: number) => readonly string[];
  /** Whether grazing animals had reached a place (lib/waysOfLife.ts `herdsAround`); unset means unknown, and pasture is drawn as before. */
  herds?: (lon: number, lat: number) => boolean;
};

/** Farmed radius, metres (Chisholm 1962; see the header): no field lies further out. Intensity falls off as 1 - (d / R)². */
export const FARM_RADIUS_M = 2000;
/** A farming village farms at least this much per person (m²; 0.5 ha), wherever HYDE records less cropland in its cell: early HYDE cells
 * are often counted farmer by head count alone (lib/waysOfLife.ts SETTLED_MIN_CELL) with almost no cropland, and a village still eats.
 * Imagined floor, inside the 0.2-1 ha per person that Kaplan, Krumhardt & Zimmermann (2009, Quat. Sci. Rev. 28: 3016) use for
 * pre-industrial land use. */
export const SUBSISTENCE_M2_PER_PERSON = 5000;

/** A group's farmed area in m²: the HYDE cropland of its 5′ cell (share × cell area), times the group's share of the cell's people. */
export function farmedArea(crop: number, lat: number, cellShare: number): number {
  const cell = (WATER_CELL_DEG * metresPerDegree(lat)[1]) ** 2 * Math.cos((lat * Math.PI) / 180);
  return Math.max(0, crop) * cell * Math.min(1, Math.max(0, cellShare));
}

/** A forager camp's trodden ground reaches this far beyond its ring of hearths, metres (imagined). */
const CLEARING_MARGIN_M = 9;
/** The kinds of place that farm land of their own and are joined by tracks. */
const SETTLED: ReadonlySet<number> = new Set([UnitKind.Village, UnitKind.Glow]);
/** Neighbouring groups closer than this are joined by a path. */
const NEIGHBOUR_PATH_M = 4000;
const GARDEN_M: [number, number] = [18, 13];
const MAX_GARDENS = 60;

/** Radius of a village's houses (households.ts' sunflower), metres: fields start beyond it. */
export const villageCore = (homes: number) => (HOUSEHOLD_SPACING_M.village / 1.9) * Math.sqrt(homes) + 30;

/** How far a herders' camp's corral stands from the camp's middle, metres (imagined). */
const CORRAL_AWAY_M = 45;

/** A herders' camp's corral: how far round it is (`ring`, metres, wider for a bigger camp), the way it lies from the camp (`bearing`,
 * radians anticlockwise from east) and its middle. The one place it is worked out: the herds (herds.ts) stand in and beside it. */
export function corralOf(lon: number, lat: number, seed: number, people: number): { ring: number; bearing: number; centre: Corner; away: number } {
  const ring = 18 + 12 * Math.min(1, nominalPeople(UnitKind.Camp, people) / 120);
  const bearing = hash3(seed, 42, 0) * Math.PI * 2;
  const centre = offsetByMetres(lon, lat, Math.cos(bearing) * CORRAL_AWAY_M, Math.sin(bearing) * CORRAL_AWAY_M);
  return { ring, bearing, centre, away: CORRAL_AWAY_M };
}

type Site = Spot & { kind: number };
type Near = { offset: [number, number]; index: number; d: number };

/** Each site's neighbours within `reach` metres, as metre offsets, nearest first. O(n²): a view holds at most a few hundred groups. */
function neighbours(sites: readonly Site[], reach: number): Near[][] {
  return sites.map((s, i) => {
    const near: Near[] = [];
    const [kx, ky] = metresPerDegree(s.lat);
    const reachLat = reach / ky;
    sites.forEach((t, j) => {
      if (i === j || Math.abs(t.lat - s.lat) > reachLat) return;
      const offset: [number, number] = [(t.lon - s.lon) * kx, (t.lat - s.lat) * ky];
      const d = Math.hypot(offset[0], offset[1]);
      if (d < reach) near.push({ offset, index: j, d });
    });
    return near.sort((a, b) => a.d - b.d);
  });
}

/** Where a group's land ends and a neighbour's begins: each point belongs to the nearest group (a Voronoi split), so the fields of two
 * villages never lie on top of each other. `others` are the neighbours' offsets in metres from this group. */
const nearestTo = (others: readonly (readonly [number, number])[]): Owns => (x, y) => {
  const mine = x * x + y * y;
  for (const [ox, oy] of others) if ((x - ox) ** 2 + (y - oy) ** 2 < mine) return false;
  return true;
};

/** A site's farmland: about `area` m² from `inner` to `outerMax` metres out, as strip fields or, in swidden country, forest clearings. */
function farmland(
  out: LandPatch[], site: Site, area: number, inner: number, outerMax: number, owns: Owns, crops: readonly string[], pastured: boolean,
) {
  if (area <= 0) return;
  if (isSwidden(crops, site.lat)) clearings(out, site, area, inner, outerMax, owns, (k) => clearingUse(site.seed, k, crops));
  else farmBlocks(out, site, area, inner, outerMax, owns, (strip) => stripUse(site.seed, strip, crops, pastured));
}

/** Kitchen gardens beside the first households of a village (households.ts: the same places its houses stand). */
function villageGardens(out: LandPatch[], site: Site, people: number) {
  const homes = Math.min(MAX_GARDENS, Math.ceil(nominalPeople(site.kind, people) / MEAN_HOUSEHOLD));
  const theta = hash3(site.seed, 21, 0) * Math.PI;
  let n = 0;
  for (const home of householdsOf(site.seed, HOUSEHOLD_SPACING_M.village)) {
    if (n++ >= homes) break;
    const a = hash3(site.seed, home.index, 22) * Math.PI * 2;
    const corners = rect(site, home.x + Math.cos(a) * 14, home.y + Math.sin(a) * 14, GARDEN_M[0], GARDEN_M[1], theta);
    out.push({ kind: 'garden', corners, rgb: gardenRgb(hash3(site.seed, home.index, 23)), wash: false });
  }
  return homes;
}

/** A town's gardens among its roofs: a sunflower out of phase with the roofs' (shelters.ts), kept off the lanes and out of the market
 * square as the roofs are. */
function townGardens(out: LandPatch[], site: Site, plan: TownPlan, people: number) {
  // Kept at the pre-2026-12-18 count (roofs capped at 900): gardens sit between the rows, and more would only crowd them.
  const n = Math.round(Math.min(900, townRoofs(people)) * 0.6);
  const theta = hash3(site.seed, 31, 0) * Math.PI;
  for (let k = 0; k < n; k++) {
    const r = plan.radius * Math.sqrt((k + 0.5) / n);
    // In a fan town only over its open side, as its roofs are (lib/townPlan.ts `sector`).
    const turn = (k * 0.38196601125 + 0.207 + hash3(site.seed, 32, 0)) % 1;
    const a = plan.sector ? plan.sector[0] + turn * plan.sector[1] : turn * Math.PI * 2;
    const w = 14 + 12 * hash3(site.seed, k, 33);
    const [x, y] = clearOfLanes(plan, Math.cos(a) * r, Math.sin(a) * r, Math.hypot(w, w * 0.7) / 2);
    out.push({ kind: 'garden', corners: rect(site, x, y, w, w * 0.7, theta), rgb: gardenRgb(hash3(site.seed, k, 34)), wash: false });
  }
}

/** Each site's own land, by everything it depends on (its inputs and its neighbours'), so a pan or a new view box rebuilds only the sites
 * whose neighbourhood changed. Patches are never mutated, so a cached list is shared. Cleared when it grows past CACHE_MAX. */
const cache = new Map<string, LandPatch[]>();
const CACHE_MAX = 6000;

/** Everything drawn on the land round the groups and towns in view. */
export function landPatches(groups: readonly LandGroup[], towns: readonly LandTown[], ctx: LandContext): LandPatch[] {
  const sites: Site[] = [
    ...groups.map((g) => ({ lon: g.lon, lat: g.lat, seed: groupSeed(g.lon, g.lat), kind: g.kind })),
    ...towns.map((t) => ({ lon: t.lon, lat: t.lat, seed: groupSeed(t.lon, t.lat), kind: UnitKind.Glow })),
  ];
  const near = neighbours(sites, Math.max(2 * (FARM_RADIUS_M + 3000), NEIGHBOUR_PATH_M));
  if (cache.size > CACHE_MAX) cache.clear();
  const out: LandPatch[] = [];
  sites.forEach((site, i) => {
    const g = i < groups.length ? groups[i] : null;
    const town = g ? null : towns[i - groups.length];
    // Only farmers and towns claim land in the Voronoi split, and only a neighbour within twice this site's farmed reach can take any of it.
    const reach = 2 * (town ? townRadius(planSize(town)) + FARM_RADIUS_M : FARM_RADIUS_M);
    const claimants = SETTLED.has(site.kind) ? near[i].filter((n) => n.d < reach && SETTLED.has(sites[n.index].kind)) : [];
    // Tracks to the nearest neighbour (and the second, when it is close); a pair's track is drawn by the site with the smaller seed.
    const joins = near[i].slice(0, 2).filter((n, rank) => n.d <= (rank === 0 ? NEIGHBOUR_PATH_M : NEIGHBOUR_PATH_M * 0.6) && site.seed < sites[n.index].seed);
    const crops = ctx.crops(site.lon, site.lat);
    const pastured = ctx.herds?.(site.lon, site.lat) ?? true;
    const key = [
      site.seed, site.kind, g ? `${Math.round(g.people)}/${g.crop.toFixed(4)}/${g.grazing.toFixed(3)}/${g.cellShare.toFixed(4)}` : `${Math.round(town!.people)}/${town!.crop.toFixed(4)}/${town!.cellShare.toFixed(4)}`,
      crops.join(','), pastured,
      claimants.map((n) => sites[n.index].seed).join(','), joins.map((n) => sites[n.index].seed).join(','),
    ].join('|');
    let mine = cache.get(key);
    if (!mine) {
      mine = siteLand(site, g, town, nearestTo(claimants.map((n) => n.offset)), crops, pastured);
      // Worn tracks only between settled places (villages and towns), which used the same ways for generations. The tracks to the nearest
      // fresh water and between foragers' or herders' camps were dropped on 2026-11-28: a water direction from a 5′ raster's gradient is not
      // a stream you can see, and the straight lines read as invented, not as worn ground (Will).
      if (SETTLED.has(site.kind)) {
        for (const n of joins) if (SETTLED.has(sites[n.index].kind)) track(mine, site, n.offset, 70 + (sites[n.index].seed & 0xffff));
      }
      cache.set(key, mine);
    }
    for (const p of mine) out.push(p);
  });
  return out;
}

/** One site's own land: what its way of life does round it. */
function siteLand(site: Site, g: LandGroup | null, town: LandTown | null, owns: Owns, crops: readonly string[], pastured: boolean): LandPatch[] {
  const out: LandPatch[] = [];
  if (site.kind === UnitKind.Village && g) {
    const homes = villageGardens(out, site, g.people);
    const area = Math.max(farmedArea(g.crop, g.lat, g.cellShare), nominalPeople(g.kind, g.people) * SUBSISTENCE_M2_PER_PERSON);
    farmland(out, site, area, villageCore(homes), FARM_RADIUS_M, owns, crops, pastured);
  } else if (site.kind === UnitKind.Glow && town) {
    // Gardens among the roofs, then a ring of fields beyond the last roof, and last the square and lanes, so they lie over the fields they
    // cross.
    const plan = townPlan(town.lon, town.lat, planSize(town));
    townGardens(out, site, plan, town.people);
    farmland(out, site, farmedArea(town.crop, town.lat, town.cellShare), plan.radius + 40, plan.radius + FARM_RADIUS_M, owns, crops, pastured);
    townWays(out, site, plan);
  } else if (site.kind === UnitKind.Camp && g) {
    // Grazed, paler grass round the camp (out further where more of the cell is grazed), and a corral ring a little off its centre.
    const grazed = 200 + 600 * Math.min(1, Math.max(0, g.grazing));
    disk(out, site, 'grazed', LOOKS.grazed, true, 0, grazed, 24, 0.3, 41);
    const { ring, centre: [lon, lat] } = corralOf(site.lon, site.lat, site.seed, g.people);
    disk(out, { lon, lat, seed: site.seed }, 'corral', LOOKS.corral, false, ring - 5, ring, 14, 0.04, 43);
  } else if (site.kind === UnitKind.Band && g) {
    // Foragers plant nothing: a trodden clearing round the hearths.
    // As wide as the ring of shelters and the hearths in front of them, and a margin where people come and go (households.ts).
    const homes = Math.ceil(nominalPeople(g.kind, g.people) / MEAN_HOUSEHOLD);
    const ring = (HOUSEHOLD_SPACING_M.camp / 1.9) * Math.sqrt(homes) + HOUSEHOLD_SPACING_M.camp * 0.15;
    disk(out, site, 'clearing', LOOKS.clearing, false, 0, ring + HEARTH_FROM_HOME_M + CLEARING_MARGIN_M, 10, 0.2, 51);
  }
  return out;
}
