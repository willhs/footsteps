// The plan of a town or city in the close-up: a market at the town's spot and a few lanes running out from it to the
// fields. Roofs keep off the lanes (layers/shelters.ts), the lanes are drawn on the ground (layers/fields.ts), and the
// town's people live along them and walk them (layers/peopleGen.ts, lib/routine.ts).
//
// WHAT IS MEASURED, WHAT IS IMAGINED. How many people a town has is modelled (the cell's urban people, or a named city's
// figures). The plan is IMAGINED: no source gives the street plan of a modelled town, so every town gets simple lanes from a
// central market (Will, 2026-12-17, chose that over region-and-era street plans), laid out in a form drawn from the town's own
// seed (`TownForm`: lanes all round, one road through, a cross, or a fan on one side) so that no two towns look alike. How many people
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

/** Lanes out of the market, before a town's own form adds or drops one: 4 in a town under 5,000, 6 under 50,000, 8 above. */
export function laneCount(people: number): number {
  return people < 5000 ? 4 : people < 50_000 ? 6 : 8;
}

/** Half the width of a lane, metres (imagined: an unpaved street a cart can use). */
export const LANE_HALF_WIDTH_M = 4;
/** The widest half side a market square is drawn with, metres. */
export const MARKET_HALF_MAX_M = 70;
/** How far the biggest market's corners reach from the town's spot, metres: a town this clear of a river has a dry market whatever
 * its size, so it does not move (and change its whole plan) as it grows. */
export const MARKET_REACH_M = MARKET_HALF_MAX_M * Math.SQRT2;
/** Half the side of the market square, metres, before a town's own scale (`townPlan` draws 0.8 to 1.3 of it, 12 m to 70 m). */
export function marketHalfSide(people: number): number {
  return Math.min(60, Math.max(12, Math.sqrt(Math.max(0, people)) * 0.4));
}
/** How far a through lane runs past the last roofs into the fields, metres. */
export const LANE_INTO_FIELDS_M = 400;
/** How far a side street runs past its last roofs, metres (it stops there: a lane, not a road out). */
export const SIDE_STREET_END_M = 60;

/** The shapes a town's lanes take (all imagined; every one keeps Will's "simple lanes from a central market", 2026-12-17, and
 * differs only in how the lanes are laid round it):
 * - radial: lanes all round the market, unevenly spaced and of uneven length, so the edge is ragged;
 * - street: one straight road through the market, with a few short side streets off it (a long, thin town);
 * - cross: four roads at right angles, maybe with short lanes between them;
 * - fan: lanes only on one side of the market, as if a river, a coast or a hill closed the other (the roofs follow). */
export type TownForm = 'radial' | 'street' | 'cross' | 'fan';
/** How often each form is drawn (a drawing choice). A town of FAN_MAX_PEOPLE or more that draws a fan is radial instead. */
export const TOWN_FORM_ODDS: readonly [TownForm, number][] = [['radial', 0.4], ['street', 0.2], ['cross', 0.2], ['fan', 0.2]];

/** A fan is for a small town only: a city of this many people or more is always laid out all the way round its market (Will,
 * 2026-12-20: Rome drew a fan and read as half a city). */
export const FAN_MAX_PEOPLE = 20_000;

export type TownPlan = {
  lon: number;
  lat: number;
  form: TownForm;
  /** Where the roofs stop at most, metres from the market (`townRadius`); each lane's own `reach` is at most this. */
  radius: number;
  /** Each lane's bearing out of the market, radians anticlockwise from east (the routine's convention). */
  lanes: number[];
  /** Where each lane's roofs stop, metres from the market. */
  reach: number[];
  /** How long each lane is, metres from the market: a through lane runs on into the fields, a side street stops past its roofs. */
  lengths: number[];
  /** The longest lane, metres. */
  laneLength: number;
  /** Half the side of the market square, metres. */
  market: number;
  /** Share of the roofs packed round the market (`townRoofSpot`): a dense middle, or a thin ribbon along the lanes. */
  core: number;
  /** A fan town's sector, [first bearing, span] in radians: its middle's roofs stay inside it. Null for the other forms. */
  sector: [number, number] | null;
};

/** The seed a town's plan is drawn from; the same mix as layers/peopleGen.ts `groupSeed`, so a town is the same everywhere it is read. */
export const townSeed = (lon: number, lat: number) =>
  (Math.round(lon * 1e4) * 73856093) ^ (Math.round(lat * 1e4) * 19349663);

const TAU = Math.PI * 2;
const between = (r: () => number, lo: number, hi: number) => lo + (hi - lo) * r();

/** The town's plan, drawn from its own seed: its form, how many lanes and where they point, how far each runs, how big the market
 * is and how much of the town is packed round it. Before 2026-12-19 every town had evenly spaced lanes of one length, the same
 * market and the same packed middle, so all towns looked alike. */
/** The head count a town's plan is drawn for: its `planPeople` (the larger of the pair's two years) when it has one, so the people,
 * the roofs and the lanes of a town that grows or shrinks between two data years all stand on the same plan (they blend their head
 * counts differently: 2026-12-19 review). */
export const planSize = (t: { people: number; planPeople?: number }) => t.planPeople ?? t.people;

export function townPlan(lon: number, lat: number, people: number): TownPlan {
  const r = rng(townSeed(lon, lat) ^ 0x5f3759df);
  const radius = townRadius(people);
  const base = laneCount(people);
  let roll = r();
  let form: TownForm = 'radial';
  for (const [f, odds] of TOWN_FORM_ODDS) if ((roll -= odds) < 0) { form = f; break; }
  if (form === 'fan' && people >= FAN_MAX_PEOPLE) form = 'radial';
  const axis = r() * TAU;
  const lanes: number[] = [];
  const reach: number[] = [];
  const lengths: number[] = [];
  const through = (bearing: number, k: number) => {
    lanes.push(wrap(bearing));
    reach.push(radius * k);
    lengths.push(radius * k + LANE_INTO_FIELDS_M);
  };
  const side = (bearing: number, k: number) => {
    lanes.push(wrap(bearing));
    reach.push(radius * k);
    lengths.push(radius * k + SIDE_STREET_END_M);
  };
  let sector: [number, number] | null = null;
  let core: number;
  if (form === 'street') {
    // One road straight through; short side streets off it, alternating sides, the later ones angled.
    through(axis + (r() - 0.5) * 0.08, 1);
    through(axis + Math.PI + (r() - 0.5) * 0.08, between(r, 0.85, 1));
    const sides = Math.min(4, Math.max(2, base - 2));
    for (let k = 0; k < sides; k++) {
      const left = k % 2 === 0 ? 1 : -1;
      const fan = Math.floor(k / 2) * 0.7;
      side(axis + left * (Math.PI / 2 + fan) + (r() - 0.5) * 0.3, between(r, 0.25, 0.5));
    }
    core = between(r, 0.2, 0.35);
  } else if (form === 'cross') {
    for (let k = 0; k < 4; k++) through(axis + (k * Math.PI) / 2 + (r() - 0.5) * 0.16, between(r, 0.85, 1));
    // Short lanes between the roads in a bigger town.
    const extra = Math.max(0, base - 4);
    const start = Math.floor(r() * 4);
    for (let k = 0; k < extra; k++) side(axis + Math.PI / 4 + ((start + k) % 4) * (Math.PI / 2) + (r() - 0.5) * 0.2, between(r, 0.4, 0.65));
    core = between(r, 0.35, 0.5);
  } else if (form === 'fan') {
    // Lanes over 200 to 260 degrees only; the rest is closed (a river, a shore, a hill: imagined, not read from the map).
    const span = between(r, (200 * Math.PI) / 180, (260 * Math.PI) / 180);
    sector = [wrap(axis), span];
    // A lane fewer than the size gives, over the narrower circle, so they are no closer than a radial town's.
    const n = Math.max(3, base - 1);
    const gap = span / n;
    for (let k = 0; k < n; k++) through(axis + (k + 0.5) * gap + (r() - 0.5) * gap * 0.4, between(r, 0.75, 1));
    core = between(r, 0.4, 0.55);
  } else {
    // Radial: a lane more or fewer than the size gives, unevenly spaced (no two closer than 0.4 of an even gap) and of uneven length.
    const n = Math.max(3, base - 1 + Math.floor(r() * 3));
    const gap = TAU / n;
    for (let k = 0; k < n; k++) through(axis + k * gap + (r() - 0.5) * gap * 0.6, between(r, 0.65, 1));
    core = between(r, 0.35, 0.55);
  }
  const market = Math.min(MARKET_HALF_MAX_M, Math.max(12, marketHalfSide(people) * between(r, 0.8, 1.3)));
  return { lon, lat, form, radius, lanes, reach, lengths, laneLength: Math.max(...lengths), market, core, sector };
}

const wrap = (a: number) => ((a % TAU) + TAU) % TAU;

/** Where a point (metres east, north of the market) stands against the nearest lane: which lane, how far along it from the market
 * (negative behind the market), and how far from the lane (always ≥ 0; measured to the market behind it and to its end past it). */
export function nearestLane(plan: TownPlan, x: number, y: number): { lane: number; along: number; across: number } {
  let best = { lane: 0, along: 0, across: Infinity };
  plan.lanes.forEach((bearing, lane) => {
    const ux = Math.cos(bearing);
    const uy = Math.sin(bearing);
    const along = x * ux + y * uy;
    const len = plan.lengths[lane];
    // A lane runs from the market to its end: a point behind it is measured to the market, one past it to its end.
    const across = along < 0 ? Math.hypot(x, y) : along > len ? Math.hypot(x - ux * len, y - uy * len) : Math.abs(-x * uy + y * ux);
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
  const { lane, along, across } = nearestLane(plan, x, y);
  return along >= 0 && along <= plan.lengths[lane] && across <= LANE_HALF_WIDTH_M + margin;
}

/** Move a point out of the market and off any lane, sideways from the lane (or straight out of the square), so a roof `margin`
 * metres across clears it. A point already clear comes back unchanged. */
export function clearOfLanes(plan: TownPlan, x: number, y: number, margin: number): [number, number] {
  let px = x;
  let py = y;
  const edge = plan.market + margin;
  const need = LANE_HALF_WIDTH_M + margin;
  // A push off one lane can land on its neighbour, or back in the square, near the market: repeat until clear.
  for (let k = 0; k < 16; k++) {
    let moved = false;
    // Out of the square: straight out along the bigger axis.
    if (Math.abs(px) <= edge && Math.abs(py) <= edge) {
      if (Math.abs(px) >= Math.abs(py)) px = Math.sign(px || 1) * (edge + 0.01);
      else py = Math.sign(py || 1) * (edge + 0.01);
      moved = true;
    }
    // Off the nearest lane, sideways.
    const { lane, along, across } = nearestLane(plan, px, py);
    if (along >= 0 && along <= plan.lengths[lane] && across < need) {
      const b = plan.lanes[lane];
      const side = -px * Math.sin(b) + py * Math.cos(b) >= 0 ? 1 : -1;
      px += -Math.sin(b) * side * (need - across + 0.01);
      py += Math.cos(b) * side * (need - across + 0.01);
      moved = true;
    }
    if (!moved) break;
  }
  // Rarely, between two lanes closer than a lane and a margin near the market, the pushes swap between them: then go
  // straight out from the market until the lanes have parted (they only part further out).
  if (inTheWay(plan, px, py, margin)) {
    const d = Math.hypot(px, py) || 1;
    const [ux, uy] = [px / d, py / d];
    for (let step = 1; step <= 400 && inTheWay(plan, px, py, margin); step++) {
      px += ux;
      py += uy;
    }
  }
  return [px, py];
}

/** The usual share of a town's roofs packed round the market (each town draws its own, `TownPlan.core`: 0.2 to 0.55). */
export const TOWN_CORE_SHARE = 0.45;
/** Ground per roof in the packed middle, square metres: about 25 m apart, house and yard (imagined). */
const CORE_M2_PER_ROOF = 625;

/** The packed middle's radius, metres, for a town of `roofs` roofs: wide enough for its share (`plan.core`) at `CORE_M2_PER_ROOF`
 * each (over its sector only, in a fan town), at least twice the market's half side, never past the town's edge. */
export function townCoreRadius(plan: TownPlan, roofs: number): number {
  const core = Math.round(roofs * plan.core);
  const angle = plan.sector ? plan.sector[1] : TAU;
  return Math.min(plan.radius, Math.max(plan.market * 2, Math.sqrt((core * CORE_M2_PER_ROOF * 2) / angle)));
}

/** Where roof `i` of `roofs` stands, metres east and north of the market, before it is moved off the lanes: the first `plan.core`
 * share in a sunflower round the market (the packed middle; only over its sector in a fan town), the rest in rows along both sides
 * of the lanes, each lane's rows out to its own `reach`, spaced evenly over all of them, so the town reads as a dense middle with
 * houses along the roads out (imagined; Will chose "simple lanes from a central market", 2026-12-17). `jitter` is two uniform
 * draws in [0, 1). */
export function townRoofSpot(plan: TownPlan, roofs: number, i: number, jitter: [number, number]): [number, number] {
  const core = Math.round(roofs * plan.core);
  const rc = townCoreRadius(plan, roofs);
  const turn = ((townSeed(plan.lon, plan.lat) >>> 0) % 1000) / 1000;
  if (i < core) {
    const spacing = Math.sqrt(CORE_M2_PER_ROOF);
    const r = rc * Math.sqrt((i + 0.5) / core);
    // The golden-angle turn, as a share of a full circle (or of the fan's sector).
    const share = (i * 0.38196601125 + turn) % 1;
    const a = plan.sector ? plan.sector[0] + share * plan.sector[1] : share * TAU;
    return [Math.cos(a) * r + (jitter[0] - 0.5) * spacing * 0.35, Math.sin(a) * r + (jitter[1] - 0.5) * spacing * 0.35];
  }
  // Rows: two a lane (left, right), as long as the lane's roofs run past the middle; one even spacing over them all.
  const spans = plan.reach.map((reach) => Math.max(1, reach - rc));
  const total = 2 * spans.reduce((a, b) => a + b, 0);
  const rest = Math.max(1, roofs - core);
  const step = total / rest;
  let at = (i - core + 0.5) * step;
  let row = 0;
  while (row < spans.length * 2 - 1 && at >= spans[row >> 1]) at -= spans[row++ >> 1];
  const lane = row >> 1;
  const side = row & 1 ? 1 : -1;
  const along = rc + Math.min(spans[lane], Math.max(0, at + (jitter[0] - 0.5) * step * 0.4));
  return onLane(plan, lane, along, side * (LANE_HALF_WIDTH_M + 4 + jitter[1] * 4));
}

/** How far from a lane's middle a town person's doorstep is, metres: inside the lane, by its edge, so nobody stands under a roof
 * (the roofs keep clear of the whole lane, `clearOfLanes`) and their walks along it stay on it. */
export const DOORSTEP_SIDE_M = [1.6, 3.4] as const;

/** Where person `i` of a town lives: at a doorstep on a lane, by its edge. A seeded lane (a longer lane holds more people), a seeded
 * share of the way from the market's edge to where that lane's roofs stop, on a seeded side (so person i's place never depends on
 * how many are drawn). Returns metres east, north of the market, the lane, how far along it they live, and which side. A doorstep
 * that `taken` refuses (in a river) is drawn again, so its person still lives beside a lane; after DOORSTEP_DRAWS the last one
 * stands. */
export function doorstepOf(plan: TownPlan, i: number, taken?: (x: number, y: number) => boolean): { x: number; y: number; lane: number; along: number; side: number } {
  const r = rng((townSeed(plan.lon, plan.lat) ^ 0x2545f491) + i * 2654435761);
  const room = plan.reach.map((reach) => Math.max(1, reach - plan.market));
  const total = room.reduce((a, b) => a + b, 0);
  for (let draw = 1; ; draw++) {
    let pick = r() * total;
    let lane = 0;
    while (lane < room.length - 1 && pick >= room[lane]) pick -= room[lane++];
    const along = plan.market + r() * room[lane];
    const side = (r() < 0.5 ? -1 : 1) * (DOORSTEP_SIDE_M[0] + r() * (DOORSTEP_SIDE_M[1] - DOORSTEP_SIDE_M[0]));
    const [x, y] = onLane(plan, lane, along, side);
    if (draw >= DOORSTEP_DRAWS || !taken?.(x, y)) return { x, y, lane, along, side };
  }
}
/** Most draws for a doorstep that is not taken. */
const DOORSTEP_DRAWS = 24;

/** Where a town person lives against their lane, as the daily routine needs it to walk them along it (lib/routine.ts):
 * the lane's bearing out of the market (radians anticlockwise from east), how far along it they live, where its roofs
 * stop (the town's edge on that lane), the market's half side and the lane's length, all metres. */
export type LaneHome = { bearing: number; along: number; edge: number; market: number; length: number };

/** Person `i`'s doorstep and lane in a town plan: `doorstepOf`, plus the lane as `LaneHome`. */
export function laneHomeOf(plan: TownPlan, i: number, taken?: (x: number, y: number) => boolean): { x: number; y: number; lane: LaneHome } {
  const d = doorstepOf(plan, i, taken);
  return {
    x: d.x,
    y: d.y,
    lane: { bearing: plan.lanes[d.lane], along: d.along, edge: plan.reach[d.lane], market: plan.market, length: plan.lengths[d.lane] },
  };
}
