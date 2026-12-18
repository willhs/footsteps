// The plan of a town or city in the close-up: a market at the town's spot and a few lanes running out from it to the
// fields. Roofs keep off the lanes (layers/shelters.ts), the lanes are drawn on the ground (layers/fields.ts), and the
// town's people live along them and walk them (layers/people.ts, lib/routine.ts).
//
// WHAT IS MEASURED, WHAT IS IMAGINED. How many people a town has is modelled (the cell's urban people, or a named city's
// figures). The plan is IMAGINED: no source gives the street plan of a modelled town, so every town gets the same simple
// shape (Will, 2026-12-17, chose "simple lanes from a central market" over region-and-era street plans). How many people
// are drawn is a drawing choice too: a town shows a thinned crowd, at most TOWN_MAX_DRAWN, and the person card says how
// many of how many.
//
// Everything is a pure function of the town's spot and head count, so a town looks the same every time you look at it.
import { rng } from './rng';

/** How far a town's roofs spread from its spot, metres (12 m × √people, 60 m to 3 km). */
export function townRadius(people: number): number {
  return Math.min(3000, Math.max(60, Math.sqrt(Math.max(0, people)) * 12));
}

/** Most people drawn for one town (a drawing choice: a city of a million would not draw person by person). */
export const TOWN_MAX_DRAWN = 3000;
/** Fewest drawn for a town that has at least that many people (the per-group cap of a village, so a town never looks emptier). */
export const TOWN_MIN_DRAWN = 160;

/** How many people a town of `people` is drawn as: everyone in a small town, then about 12 × √people (so a town of 10,000 shows
 * 1,200 and one of 62,500 or more shows 3,000). Thinned evenly across the town, never only its middle. */
export function townPeopleDrawn(people: number): number {
  if (!(people > 0)) return 0;
  const thinned = Math.max(TOWN_MIN_DRAWN, Math.round(12 * Math.sqrt(people)));
  return Math.max(1, Math.min(Math.round(people), TOWN_MAX_DRAWN, thinned));
}

/** Lanes out of the market: 4 in a town under 5,000, 6 under 50,000, 8 above. */
export function laneCount(people: number): number {
  return people < 5000 ? 4 : people < 50_000 ? 6 : 8;
}

/** Half the width of a lane, metres (imagined: an unpaved street a cart can use). */
export const LANE_HALF_WIDTH_M = 4;
/** Half the side of the market square, metres. */
export function marketHalfSide(people: number): number {
  return Math.min(60, Math.max(12, Math.sqrt(Math.max(0, people)) * 0.4));
}
/** How far a lane runs past the last roofs into the fields, metres. */
export const LANE_INTO_FIELDS_M = 400;

export type TownPlan = {
  lon: number;
  lat: number;
  /** Where the roofs stop, metres from the market. */
  radius: number;
  /** Each lane's bearing out of the market, radians anticlockwise from east (the routine's convention). */
  lanes: number[];
  /** How long each lane is, metres from the market (the town's edge plus a stretch into the fields). */
  laneLength: number;
  market: number;
};

/** The seed a town's plan is drawn from; the same mix as layers/people.ts `groupSeed`, so a town is the same everywhere it is read. */
export const townSeed = (lon: number, lat: number) =>
  (Math.round(lon * 1e4) * 73856093) ^ (Math.round(lat * 1e4) * 19349663);

/** The town's plan. Lanes are spaced evenly round the market from a seeded first bearing, each nudged by up to a sixth of the gap. */
export function townPlan(lon: number, lat: number, people: number): TownPlan {
  const r = rng(townSeed(lon, lat) ^ 0x5f3759df);
  const n = laneCount(people);
  const first = r() * Math.PI * 2;
  const gap = (Math.PI * 2) / n;
  const lanes: number[] = [];
  for (let i = 0; i < n; i++) lanes.push(wrap(first + i * gap + (r() - 0.5) * (gap / 3)));
  const radius = townRadius(people);
  return { lon, lat, radius, lanes, laneLength: radius + LANE_INTO_FIELDS_M, market: marketHalfSide(people) };
}

const wrap = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

/** Where a point (metres east, north of the market) stands against the nearest lane: which lane, how far along it from the market
 * (negative behind the market), and how far to its side (always ≥ 0). */
export function nearestLane(plan: TownPlan, x: number, y: number): { lane: number; along: number; across: number } {
  let best = { lane: 0, along: 0, across: Infinity };
  plan.lanes.forEach((bearing, lane) => {
    const ux = Math.cos(bearing);
    const uy = Math.sin(bearing);
    const along = x * ux + y * uy;
    // A lane is a ray from the market, so a point behind it is measured to the market.
    const across = along >= 0 ? Math.abs(-x * uy + y * ux) : Math.hypot(x, y);
    if (across < best.across) best = { lane, along, across };
  });
  return best;
}

/** A point on lane `lane`, `along` metres from the market, `side` metres to its left (negative: right). Metres east, north. */
export function onLane(plan: TownPlan, lane: number, along: number, side = 0): [number, number] {
  const b = plan.lanes[lane];
  return [Math.cos(b) * along - Math.sin(b) * side, Math.sin(b) * along + Math.cos(b) * side];
}

/** Is a point (metres from the market) in the market square or on a lane, with `margin` metres to spare? */
export function inTheWay(plan: TownPlan, x: number, y: number, margin = 0): boolean {
  if (Math.abs(x) <= plan.market + margin && Math.abs(y) <= plan.market + margin) return true;
  const { along, across } = nearestLane(plan, x, y);
  return along >= 0 && along <= plan.laneLength && across <= LANE_HALF_WIDTH_M + margin;
}

/** Move a point out of the market and off any lane, sideways from the lane (or straight out of the square), so a roof `margin`
 * metres across clears it. A point already clear comes back unchanged. */
export function clearOfLanes(plan: TownPlan, x: number, y: number, margin: number): [number, number] {
  let px = x;
  let py = y;
  const edge = plan.market + margin;
  const need = LANE_HALF_WIDTH_M + margin;
  // A push off one lane can land on its neighbour, or back in the square, near the market: repeat until clear.
  for (let k = 0; k < 8; k++) {
    let moved = false;
    // Out of the square: straight out along the bigger axis.
    if (Math.abs(px) <= edge && Math.abs(py) <= edge) {
      if (Math.abs(px) >= Math.abs(py)) px = Math.sign(px || 1) * (edge + 0.01);
      else py = Math.sign(py || 1) * (edge + 0.01);
      moved = true;
    }
    // Off the nearest lane, sideways.
    const { lane, along, across } = nearestLane(plan, px, py);
    if (along >= 0 && along <= plan.laneLength && across < need) {
      const b = plan.lanes[lane];
      const side = -px * Math.sin(b) + py * Math.cos(b) >= 0 ? 1 : -1;
      px += -Math.sin(b) * side * (need - across + 0.01);
      py += Math.cos(b) * side * (need - across + 0.01);
      moved = true;
    }
    if (!moved) break;
  }
  return [px, py];
}

/** Share of a town's roofs packed round the market; the rest line its lanes (`townRoofSpot`). */
export const TOWN_CORE_SHARE = 0.45;
/** Ground per roof in the packed middle, square metres: about 25 m apart, house and yard (imagined). */
const CORE_M2_PER_ROOF = 625;

/** The packed middle's radius, metres, for a town of `roofs` roofs: wide enough for its share at `CORE_M2_PER_ROOF` each, at
 * least twice the market's half side, never past the town's edge. */
export function townCoreRadius(plan: TownPlan, roofs: number): number {
  const core = Math.round(roofs * TOWN_CORE_SHARE);
  return Math.min(plan.radius, Math.max(plan.market * 2, Math.sqrt((core * CORE_M2_PER_ROOF) / Math.PI)));
}

/** Where roof `i` of `roofs` stands, metres east and north of the market, before it is moved off the lanes: the first
 * `TOWN_CORE_SHARE` in a sunflower round the market (the packed middle), the rest in rows along both sides of the lanes out to
 * the town's edge, evenly spaced, so the town reads as a dense middle with houses along the roads out (imagined; Will chose
 * "simple lanes from a central market", 2026-12-17). Before 2026-12-18 all roofs were a sunflower over the whole radius: a
 * city of 450,000 had one roof per ~3 ha and read as woodland at street zoom. `jitter` is two uniform draws in [0, 1). */
export function townRoofSpot(plan: TownPlan, roofs: number, i: number, jitter: [number, number]): [number, number] {
  const core = Math.round(roofs * TOWN_CORE_SHARE);
  const rc = townCoreRadius(plan, roofs);
  if (i < core) {
    const spacing = Math.sqrt(CORE_M2_PER_ROOF);
    const r = rc * Math.sqrt((i + 0.5) / core);
    const a = i * 2.399963229728653 + ((townSeed(plan.lon, plan.lat) >>> 0) % 1000) * 0.0062832;
    return [Math.cos(a) * r + (jitter[0] - 0.5) * spacing * 0.35, Math.sin(a) * r + (jitter[1] - 0.5) * spacing * 0.35];
  }
  const j = i - core;
  const rows = plan.lanes.length * 2;
  const perRow = Math.max(1, Math.ceil((roofs - core) / rows));
  const row = j % rows;
  const k = Math.floor(j / rows);
  const lane = row >> 1;
  const side = row & 1 ? 1 : -1;
  const span = Math.max(0, plan.radius - rc);
  const along = rc + ((k + 0.5) / perRow) * span + (jitter[0] - 0.5) * (span / perRow) * 0.4;
  return onLane(plan, lane, along, side * (LANE_HALF_WIDTH_M + 4 + jitter[1] * 4));
}

/** Where person `i` of a town lives: beside a lane, at a doorstep. Lane i mod lanes, a seeded share of the way from the market's
 * edge to the town's edge (so person i's place never depends on how many are drawn), on a seeded side, just off the lane.
 * Returns metres east, north of the market, the lane, how far along it they live, and which side. */
export function doorstepOf(plan: TownPlan, i: number): { x: number; y: number; lane: number; along: number; side: number } {
  const r = rng((townSeed(plan.lon, plan.lat) ^ 0x2545f491) + i * 2654435761);
  const lane = i % plan.lanes.length;
  // Uniform along the lane: a lane's frontage is the same all the way out (the town's middle is busier because lanes meet there).
  const along = plan.market + r() * Math.max(1, plan.radius - plan.market);
  const side = (r() < 0.5 ? -1 : 1) * (LANE_HALF_WIDTH_M + 0.5 + r() * 2.5);
  const [x, y] = onLane(plan, lane, along, side);
  return { x, y, lane, along, side };
}

/** Where a town person lives against their lane, as the daily routine needs it to walk them along it (lib/routine.ts):
 * the lane's bearing out of the market (radians anticlockwise from east), how far along it they live, where the roofs
 * stop (the town's edge), the market's half side and the lane's length, all metres. */
export type LaneHome = { bearing: number; along: number; edge: number; market: number; length: number };

/** Person `i`'s doorstep and lane in a town plan: `doorstepOf`, plus the lane as `LaneHome`. */
export function laneHomeOf(plan: TownPlan, i: number): { x: number; y: number; lane: LaneHome } {
  const d = doorstepOf(plan, i);
  return {
    x: d.x,
    y: d.y,
    lane: { bearing: plan.lanes[d.lane], along: d.along, edge: plan.radius, market: plan.market, length: plan.laneLength },
  };
}
