// Shelters (`?shelters=1`): one dwelling per household of a group in view, and dense roof clusters for towns.
// What is drawn is lib/dwellings.ts's `ShelterSpec` (type MODELLED from analogs or digs); where it stands is IMAGINED:
// a camp's or village's dwellings sit where its households do (households.ts, the same places people stand), a town's
// roofs on a jittered sunflower round the town's spot. Everything is a pure function of the groups, so the same
// place always draws the same roofs.
import { MATERIALS, NO_SOCIETY, shelterSpec, townMix, type DwellingTable, type ShapeId, type ShelterSpec } from '@/lib/dwellings';
import { NO_RIVERS, type RiverBanks } from '@/lib/riverBanks';
import { hash2 as hash } from '@/lib/rng';
import { HOUSEHOLD_SPACING_M, ashoreHousehold, facingOf, hearthOf, householdsOf, offsetByMetres } from './households';
import { groupSeed, nominalPeople, peopleDrawn } from './peopleGen';

export { nominalPeople };
import { UnitKind } from './units';

/** One drawn dwelling. `homes` is how many households it stands for: 1 in a camp or village, more in a town. */
export type Shelter = {
  position: [number, number];
  shape: ShapeId;
  rgb: [number, number, number];
  /** Metres: width, depth, height. */
  size: [number, number, number];
  /** Degrees about the vertical. */
  yaw: number;
  spec: ShelterSpec;
  /** Index into the dwelling table, or NO_SOCIETY. */
  society: number;
  homes: number;
  /** The group it belongs to: its kind of unit and head count (a town's people for a town roof). */
  group: { kind: number; people: number };
  /** Where its household's open hearth burns, outside the door (foragers' and herders' camps; households.ts `hearthOf`). Unset: the fire is
   * inside (a village house, a town roof). */
  hearth?: [number, number];
};

/** A group in view, as the unit morph has it at one endpoint. */
export type ShelterGroup = { lon: number; lat: number; kind: number; people: number; society: number; home?: [number, number] };

/** Typical size in metres (width, depth, height) per shape; a household's size and a hash vary it a little. */
export const SHAPE_SIZE: Record<ShapeId, [number, number, number]> = {
  lean: [3.2, 2.4, 1.5],
  dome: [4.5, 4.5, 2.4],
  cone: [4.2, 4.2, 4.6],
  drum: [6, 6, 3.4],
  gable: [7, 5, 4],
  block: [7.5, 6.5, 3],
};

function shelter(
  position: [number, number],
  spec: ShelterSpec,
  seed: number,
  index: number,
  yawBase: number,
  scale: number,
  society: number,
  homes: number,
  group: Shelter['group'],
  facing: number | null = null,
): Shelter {
  const shade = 0.9 + 0.2 * hash(seed, index * 5 + 1);
  const [r, g, b] = MATERIALS[spec.material].rgb;
  const [w, d, h] = SHAPE_SIZE[spec.shape];
  const s = scale * (0.9 + 0.2 * hash(seed, index * 5 + 2));
  return {
    position,
    shape: spec.shape,
    rgb: [Math.min(255, r * shade), Math.min(255, g * shade), Math.min(255, b * shade)],
    size: [w * s, d * s, h * s],
    // The meshes' door side is +y: a yaw of θ - 90° turns it to face θ (degrees anticlockwise from east).
    yaw: facing !== null ? facing - 90 : yawBase + (hash(seed, index * 5 + 3) - 0.5) * 24,
    spec,
    society,
    homes,
    group,
  };
}

/** Dwellings for the bands, camps and villages in view, one per household in the order `peopleGen.ts` fills them (so each
 * stands where its household's people do). `year` is the data year the groups are read at. */
export function sheltersForGroups(groups: readonly ShelterGroup[], year: number, table: DwellingTable | null, banks: RiverBanks = NO_RIVERS): Shelter[] {
  const out: Shelter[] = [];
  for (const g of groups) {
    if (g.kind === UnitKind.Glow) continue;
    if (g.people <= 0) continue;
    const members = nominalPeople(g.kind, g.people);
    const drawn = peopleDrawn(g.kind, members);
    if (!drawn) continue;
    const society = g.society === NO_SOCIETY ? null : (table?.societies[g.society] ?? null);
    const spec = shelterSpec(society, { lon: g.lon, lat: g.lat, year, kind: g.kind });
    const seed = groupSeed(g.lon, g.lat);
    const yawBase = hash(seed, 99) * 180;
    const spacing = g.kind === UnitKind.Village ? HOUSEHOLD_SPACING_M.village : HOUSEHOLD_SPACING_M.camp;
    const camp = g.kind === UnitKind.Band || g.kind === UnitKind.Camp;
    let covered = 0;
    for (const spot of householdsOf(seed, spacing)) {
      if (covered >= drawn) break;
      covered += spot.size;
      const home = ashoreHousehold(g.lon, g.lat, spot, banks);
      // A camp's shelters face its middle with the family's hearth in front of the door (households.ts `hearthOf`).
      const facing = camp ? (facingOf(home, seed) * 180) / Math.PI : null;
      const one = shelter(
        offsetByMetres(g.lon, g.lat, home.x, home.y), spec, seed, home.index, yawBase,
        0.8 + 0.07 * home.size, g.society, 1, { kind: g.kind, people: members }, facing,
      );
      if (camp) one.hearth = offsetByMetres(g.lon, g.lat, ...hearthOf(home, seed));
      out.push(one);
    }
  }
  return out;
}

/** Roofs drawn for a town of `people`: one per roughly this many households, thinned so a city stays a few hundred. */
/** Most roofs a town stands (raised from 900 on 2026-12-18, when the roofs moved into a packed middle and rows along the lanes). */
export const TOWN_MAX_ROOFS = 2400;

export function townRoofs(people: number): number {
  return Math.max(8, Math.min(TOWN_MAX_ROOFS, Math.round(Math.sqrt(Math.max(0, people)) * 4)));
}

/** How far a town's roofs spread from its spot, metres (lib/townPlan.ts, shared with the town's lanes and people). */
import { clearOfLanes, planSize, townPlan, townRadius, townRoofSpot } from '@/lib/townPlan';
export { townRadius };


export type TownInView = {
  lon: number;
  lat: number;
  people: number;
  /** The head count its plan (lanes, market, radius) is drawn for, the same all through a data-year pair (lib/townPlan.ts
   * `planSize`); `people` alone when unset. */
  planPeople?: number;
  /** A named historical city has no analog: its roofs follow the region's mix (lib/dwellings.ts `townMix`). A glow cell
   * of the settlement model has the society it was drawn from. */
  society?: number;
};

/** A town's roofs: `townRoofs(people)` of them, packed round the market and in rows along the lanes out to `townRadius(people)`
 * (lib/townPlan.ts `townRoofSpot`), each standing for an equal share of the town's households. Each roof is then moved out of the
 * market square and off the lanes (lib/townPlan.ts `clearOfLanes`) by its own half diagonal, so no roof stands in the way whichever
 * way it is turned. A roof that would then be in a river (`banks`) is left out. */
export function sheltersForTown(town: TownInView, year: number, table: DwellingTable | null, banks: RiverBanks = NO_RIVERS): Shelter[] {
  const n = townRoofs(town.people);
  const seed = groupSeed(town.lon, town.lat);
  const homes = Math.max(1, town.people / 4.5 / n);
  const society = town.society === undefined || town.society === NO_SOCIETY ? null : (table?.societies[town.society] ?? null);
  const mix = society ? null : townMix(town.lon, town.lat, year);
  const analog = society ? shelterSpec(society, { lon: town.lon, lat: town.lat, year, kind: UnitKind.Glow }) : null;
  const yawBase = hash(seed, 99) * 180;
  const plan = townPlan(town.lon, town.lat, planSize(town));
  const out: Shelter[] = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = townRoofSpot(plan, n, i, [hash(seed, i * 5 + 11), hash(seed, i * 5 + 12)]);
    let spec: ShelterSpec;
    if (analog) spec = analog;
    else {
      let pick = hash(seed, i * 5 + 13);
      const row = mix!.find(([, , share]) => (pick -= share) <= 0) ?? mix![mix!.length - 1];
      spec = { how: 'town', shape: row[0], material: row[1] };
    }
    const roof = shelter(
      offsetByMetres(town.lon, town.lat, x, y), spec, seed, i, yawBase, 1.1,
      town.society ?? NO_SOCIETY, homes, { kind: UnitKind.Glow, people: town.people },
    );
    const half = Math.hypot(roof.size[0], roof.size[1]) / 2;
    const [cx, cy] = clearOfLanes(plan, x, y, half);
    if (cx !== x || cy !== y) roof.position = offsetByMetres(town.lon, town.lat, cx, cy);
    // A roof that would stand in a river is left out: the town has its water front there.
    if (!banks.inRiver(roof.position[0], roof.position[1], half)) out.push(roof);
  }
  return out;
}

// --- Meshes --------------------------------------------------------------------------------------------------------

type Vec = [number, number, number];

/** Flat-shaded triangle soup with outward normals (a normal that points at the mesh centre is flipped). */
function soup(triangles: Vec[][], centre: Vec) {
  const positions: number[] = [];
  const normals: number[] = [];
  for (const [a, b, c] of triangles) {
    const u: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v: Vec = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n: Vec = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const len = Math.hypot(...n) || 1;
    n = [n[0] / len, n[1] / len, n[2] / len];
    const mid: Vec = [(a[0] + b[0] + c[0]) / 3 - centre[0], (a[1] + b[1] + c[1]) / 3 - centre[1], (a[2] + b[2] + c[2]) / 3 - centre[2]];
    if (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] < 0) n = [-n[0], -n[1], -n[2]];
    for (const p of [a, b, c]) {
      positions.push(...p);
      normals.push(...n);
    }
  }
  return {
    attributes: {
      positions: { value: new Float32Array(positions), size: 3 },
      normals: { value: new Float32Array(normals), size: 3 },
    },
  };
}

const quad = (a: Vec, b: Vec, c: Vec, d: Vec): Vec[][] => [[a, b, c], [a, c, d]];

/** A prism over a polygon in the (y, z) plane, extruded along x from -0.5 to 0.5. */
function prism(profile: [number, number][]): Vec[][] {
  const tris: Vec[][] = [];
  const front = profile.map(([y, z]): Vec => [-0.5, y, z]);
  const back = profile.map(([y, z]): Vec => [0.5, y, z]);
  for (let i = 1; i < profile.length - 1; i++) {
    tris.push([front[0], front[i], front[i + 1]], [back[0], back[i], back[i + 1]]);
  }
  for (let i = 0; i < profile.length; i++) {
    const j = (i + 1) % profile.length;
    tris.push(...quad(front[i], front[j], back[j], back[i]));
  }
  return tris;
}

const SEGMENTS = 16;
const ring = (radius: number, z: number, i: number): Vec => {
  const a = (i / SEGMENTS) * Math.PI * 2;
  return [Math.cos(a) * radius, Math.sin(a) * radius, z];
};

/** Unit meshes, base at z 0 and top at z 1, footprint 1 × 1 (round shapes: diameter 1): scaled per dwelling. */
export function shelterMeshes(): Record<ShapeId, ReturnType<typeof soup>> {
  const centre: Vec = [0, 0, 0.5];
  const cone: Vec[][] = [];
  const drum: Vec[][] = [];
  const dome: Vec[][] = [];
  for (let i = 0; i < SEGMENTS; i++) {
    cone.push([ring(0.5, 0, i), ring(0.5, 0, i + 1), [0, 0, 1]], [ring(0.5, 0, i), [0, 0, 0], ring(0.5, 0, i + 1)]);
    drum.push(...quad(ring(0.5, 0, i), ring(0.5, 0, i + 1), ring(0.5, 0.55, i + 1), ring(0.5, 0.55, i)));
    drum.push([ring(0.5, 0.55, i), ring(0.5, 0.55, i + 1), [0, 0, 1]]);
    // Dome: three rings of a hemisphere, flattened to unit height.
    const rings: [number, number][] = [[0.5, 0], [0.43, 0.5], [0.25, 0.87], [0, 1]];
    for (let k = 0; k < rings.length - 1; k++) {
      const [r0, z0] = rings[k];
      const [r1, z1] = rings[k + 1];
      if (r1 === 0) dome.push([ring(r0, z0, i), ring(r0, z0, i + 1), [0, 0, z1]]);
      else dome.push(...quad(ring(r0, z0, i), ring(r0, z0, i + 1), ring(r1, z1, i + 1), ring(r1, z1, i)));
    }
  }
  return {
    // A lean-to: tall at the back (-y), low at the front, closed at the sides.
    lean: soup(prism([[-0.5, 0], [0.5, 0], [0.5, 0.2], [-0.5, 1]]), [0, 0, 0.35]),
    dome: soup(dome, [0, 0, 0.3]),
    cone: soup(cone, [0, 0, 0.3]),
    drum: soup(drum, centre),
    // Gabled box: walls to 0.55, ridge at 1 along x.
    gable: soup(prism([[-0.5, 0], [0.5, 0], [0.5, 0.55], [0, 1], [-0.5, 0.55]]), centre),
    block: soup(prism([[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]), centre),
  };
}

/** The dwelling under the cursor and the pointer's screen position. deck.gl calls a composite layer's own `onHover` for what its
 * sublayers pick (info.object is the picked dwelling), so the handler goes on this layer, not on the meshes. */
export type ShelterHover = { shelter: Shelter; x: number; y: number };

export function shelterHoverOf(info: { object?: unknown; x: number; y: number }): ShelterHover | null {
  const picked = info.object as { shelter?: Shelter } | null | undefined;
  return picked?.shelter ? { shelter: picked.shelter, x: info.x, y: info.y } : null;
}
