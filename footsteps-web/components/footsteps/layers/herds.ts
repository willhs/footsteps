// Domestic herds (`?herds=1`): a small flock or herd beside each herders' camp and village in view, seen from above on the close-up
// ground (close3d/herdFeature.ts draws them, HerdLayer.ts moves them). WHICH animals had reached a place by the year is the food
// table's (lib/food.ts, MODELLED); how many there are, what they look like and where they stand are IMAGINED. No wild animals.
// Everything is a pure function of the groups in view (seeded by `groupSeed`, as households are), so a place always has the same herd.
import { corralOf, patchArea, villageCore, type AreaPatch, type Corner, type LandPatch } from './fields';
import { offsetByMetres } from './households';
import { groupSeed, nominalPeople } from './peopleGen';
import type { ShelterGroup } from './shelters';
import { UnitKind } from './units';
import { NO_RIVERS, type RiverBanks } from '@/lib/riverBanks';
import { hash2 } from '@/lib/rng';

type Rgb = readonly [number, number, number];

/** How an animal looks from above. Every figure here is IMAGINED: typical sizes and colours, not a record of any herd. */
export type SpeciesLook = {
  /** Body from chest to rump and across the back, metres; how high the back stands (its shadow). */
  length: number;
  width: number;
  height: number;
  /** Coat colours; each animal takes one. */
  coats: readonly Rgb[];
  /** The head's shade against the coat (1 the same, less darker). */
  head: number;
  /** Shapes, as shares of the body length: how far the neck reaches, how far a horn or antler spreads each side, how long the
   * tail hangs; and the humps on the back (0, 1 or 2). */
  neck: number;
  horns: number;
  tail: number;
  humps: number;
  /** How often a herd is of this animal, against the others that had arrived (imagined). */
  weight: number;
};

/** The animals drawn in herds, by their food-table id (footstep-generator/food/animals.py). Not drawn: donkeys (kept singly, as
 * pack animals), pigs, dogs, poultry and guinea pigs (kept round the house, not herded). */
export const HERD_SPECIES = {
  sheep: { length: 1.1, width: 0.55, height: 0.7, coats: [[224, 216, 198], [200, 184, 154], [124, 100, 76]], head: 0.55, neck: 0.12, horns: 0, tail: 0, humps: 0, weight: 3 },
  goat: { length: 1.0, width: 0.42, height: 0.7, coats: [[92, 72, 56], [172, 152, 130], [54, 46, 42]], head: 0.85, neck: 0.18, horns: 0.2, tail: 0, humps: 0, weight: 2 },
  cattle: { length: 2.0, width: 0.75, height: 1.3, coats: [[132, 84, 54], [74, 54, 40], [184, 150, 112]], head: 0.85, neck: 0.18, horns: 0.24, tail: 0.22, humps: 0, weight: 3 },
  zebu: { length: 1.9, width: 0.7, height: 1.3, coats: [[194, 186, 172], [154, 134, 114]], head: 0.9, neck: 0.18, horns: 0.2, tail: 0.22, humps: 1, weight: 3 },
  water_buffalo: { length: 2.3, width: 0.9, height: 1.4, coats: [[66, 62, 60], [88, 80, 74]], head: 0.9, neck: 0.18, horns: 0.34, tail: 0.18, humps: 0, weight: 1.5 },
  horse: { length: 2.0, width: 0.65, height: 1.45, coats: [[130, 80, 46], [82, 56, 38], [170, 142, 106]], head: 0.8, neck: 0.34, horns: 0, tail: 0.3, humps: 0, weight: 1 },
  dromedary: { length: 2.3, width: 0.8, height: 1.9, coats: [[198, 162, 114], [170, 130, 88]], head: 0.9, neck: 0.4, horns: 0, tail: 0.14, humps: 1, weight: 2 },
  bactrian: { length: 2.4, width: 0.9, height: 1.8, coats: [[150, 112, 76], [112, 84, 60]], head: 0.9, neck: 0.36, horns: 0, tail: 0.14, humps: 2, weight: 2 },
  llama: { length: 1.3, width: 0.5, height: 1.1, coats: [[202, 182, 152], [122, 86, 60], [232, 224, 210]], head: 0.9, neck: 0.42, horns: 0, tail: 0.08, humps: 0, weight: 3 },
  reindeer: { length: 1.7, width: 0.55, height: 1.1, coats: [[130, 110, 92], [170, 154, 134]], head: 0.85, neck: 0.24, horns: 0.36, tail: 0.06, humps: 0, weight: 2 },
} as const satisfies Record<string, SpeciesLook>;

export type HerdSpecies = keyof typeof HERD_SPECIES;

/** One animal where it grazes: it wanders a loop of ROAM_M round `position` (HerdLayer.ts). */
export type Animal = {
  species: HerdSpecies;
  position: [number, number];
  rgb: Rgb;
  /** Radians anticlockwise from east: how its loop is turned. */
  heading: number;
  /** [0, 1): where on its loop it is, and when it grazes. */
  seed: number;
};

/** The herds in view; `key` changes with the animals, so a tile stands them again only then. */
export type HerdSet = { key: string; animals: readonly Animal[] };

export type HerdContext = {
  /** The domestic animals that had reached a place (lib/waysOfLife.ts `animalsAround`). */
  animalsAt: (lon: number, lat: number) => readonly string[];
  /** The drawn rivers' banks: no animal stands in one. */
  banks?: RiverBanks;
  /** The land drawn round the groups (fields.ts), when it is (`?fields=`): a village's herd grazes a resting or pasture strip of it. */
  land?: readonly LandPatch[];
};

/** No more animals than this in one view (whole herds; imagined budget, far under the people drawn at the same zoom). */
export const MAX_ANIMALS = 600;
/** Animals in a herd, least and most (imagined: a herders' camp keeps far more than a farming village grazes by its houses). */
export const HERD_SIZE = { camp: [12, 20], village: [4, 9] } as const;
/** An animal wanders this far from its spot, metres (HerdLayer.ts's loop). */
export const ROAM_M = 2.5;
/** Kept this far from a river's water, metres: the wander and the animal as it is drawn. */
const RIVER_CLEAR_M = ROAM_M + 5;
/** Share of a camp's herd that stands inside the corral; the rest graze beyond it. */
const PENNED_SHARE = 0.3;
/** Kept this far inside the corral's ring, and the grazing herd this far beyond it, metres. */
const PEN_MARGIN_M = 6;
const BEYOND_CORRAL_M = 8;
/** Grazing animals stand about this far apart, metres. */
const SPACING_M = 6.5;
/** How far a spot is shaken off the even pattern, metres. */
const JITTER_M = 1.5;
const GOLDEN_ANGLE = 2.399963229728653;
/** People per household (households.ts), for a village's size. */
const MEAN_HOUSEHOLD = 4.5;
/** A village's herd grazes the nearest strip of pasture or fallow this close to its middle, metres. */
const GRAZING_REACH_M = 700;
/** A smaller piece of land holds no herd (a swidden clearing is drawn as thin wedges). */
const GRAZING_MIN_M2 = 2000;
/** Animals keep this share of a strip's width and length in from its edges. */
const STRIP_INSET = 0.12;

/** The animal a place's herd is of: one of those that had arrived, picked by `u` in [0, 1) by weight; null when none is herded. */
export function herdSpecies(arrived: readonly string[], u: number): HerdSpecies | null {
  const herded = arrived.filter((id): id is HerdSpecies => Object.prototype.hasOwnProperty.call(HERD_SPECIES, id));
  let left = u * herded.reduce((sum, id) => sum + HERD_SPECIES[id].weight, 0);
  for (const id of herded) {
    left -= HERD_SPECIES[id].weight;
    if (left < 0) return id;
  }
  return null;
}

/** Spot `k` of `n` in a disk of radius `radius`, metres from its middle: an even sunflower. */
function spot(k: number, n: number, radius: number, phase: number): [number, number] {
  const r = radius * Math.sqrt((k + 0.5) / n);
  const a = phase + k * GOLDEN_ANGLE;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

/** A strip a herd may graze: its corners and middle. */
type Strip = { corners: AreaPatch['corners']; middle: Corner };

/** The pasture and resting strips of the land, big enough to hold a herd. */
function grazingStrips(land: readonly LandPatch[]): Strip[] {
  const out: Strip[] = [];
  for (const p of land) {
    if ((p.kind !== 'pasture' && p.kind !== 'fallow') || patchArea(p) < GRAZING_MIN_M2) continue;
    const { corners } = p;
    out.push({ corners, middle: [corners.reduce((a, c) => a + c[0], 0) / 4, corners.reduce((a, c) => a + c[1], 0) / 4] });
  }
  return out;
}

/** The strip nearest a spot, within GRAZING_REACH_M. */
function nearestStrip(strips: readonly Strip[], lon: number, lat: number): Strip | null {
  const east = Math.cos((lat * Math.PI) / 180);
  let best: Strip | null = null;
  let bestD = GRAZING_REACH_M / 111_320;
  for (const strip of strips) {
    const d = Math.hypot((strip.middle[0] - lon) * east, strip.middle[1] - lat);
    if (d < bestD) [best, bestD] = [strip, d];
  }
  return best;
}

/** `n` spots spread evenly over a strip (the plastic-number sequence), in from its edges. */
function onStrip({ corners: [a, b, c, d] }: Strip, n: number, phase: number): [number, number][] {
  const inset = (u: number) => STRIP_INSET + (u % 1) * (1 - 2 * STRIP_INSET);
  return Array.from({ length: n }, (_, k) => {
    const [u, v] = [inset(phase + k * 0.7548776662), inset(phase + k * 0.5698402910)];
    const at = (i: 0 | 1) => (a[i] * (1 - u) + b[i] * u) * (1 - v) + (d[i] * (1 - u) + c[i] * u) * v;
    return [at(0), at(1)];
  });
}

/** Where a group's `n` animals stand, lon/lat. A herders' camp: a few in the corral, the rest grazing just beyond it. A village: on a
 * pasture or fallow strip of its land, or with none, together just past its houses. */
function places(group: ShelterGroup, seed: number, n: number, strips: readonly Strip[]): [number, number][] {
  const { lon, lat, kind, people } = group;
  const phase = hash2(seed, 902) * Math.PI * 2;
  const out: [number, number][] = [];
  const disk = (centre: [number, number], count: number, radius: number) => {
    for (let k = 0; k < count; k++) {
      const [x, y] = spot(k, count, radius, phase);
      const i = out.length;
      out.push(offsetByMetres(centre[0], centre[1], x + (hash2(seed, 1000 + i) - 0.5) * 2 * JITTER_M, y + (hash2(seed, 2000 + i) - 0.5) * 2 * JITTER_M));
    }
  };
  if (kind === UnitKind.Camp) {
    const corral = corralOf(lon, lat, seed, people);
    const penned = Math.round(n * PENNED_SHARE);
    disk(corral.centre, penned, corral.ring - PEN_MARGIN_M);
    const radius = SPACING_M * Math.sqrt((n - penned) / 2);
    const away = corral.away + corral.ring + BEYOND_CORRAL_M + radius;
    disk(offsetByMetres(lon, lat, Math.cos(corral.bearing) * away, Math.sin(corral.bearing) * away), n - penned, radius);
  } else {
    const strip = nearestStrip(strips, lon, lat);
    if (strip) return onStrip(strip, n, hash2(seed, 904));
    const radius = SPACING_M * Math.sqrt(n / 2);
    const away = villageCore(Math.ceil(nominalPeople(kind, people) / MEAN_HOUSEHOLD)) + radius;
    const bearing = hash2(seed, 903) * Math.PI * 2;
    disk(offsetByMetres(lon, lat, Math.cos(bearing) * away, Math.sin(bearing) * away), n, radius);
  }
  return out;
}

/** The herds of the camps and villages in view. Foragers keep none, and towns' animals are not drawn. Whole herds, in an order that
 * does not depend on the camera's, up to MAX_ANIMALS. */
export function herdsForGroups(groups: readonly ShelterGroup[], { animalsAt, banks = NO_RIVERS, land = [] }: HerdContext): Animal[] {
  const strips = grazingStrips(land);
  const herding = groups
    .filter((g) => g.kind === UnitKind.Camp || g.kind === UnitKind.Village)
    .map((group) => ({ group, seed: groupSeed(group.lon, group.lat) }))
    .sort((a, b) => a.seed - b.seed);
  const out: Animal[] = [];
  for (const { group, seed } of herding) {
    const species = herdSpecies(animalsAt(group.lon, group.lat), hash2(seed, 900));
    if (!species) continue;
    const [least, most] = group.kind === UnitKind.Camp ? HERD_SIZE.camp : HERD_SIZE.village;
    const n = least + Math.floor(hash2(seed, 901) * (most - least + 1));
    if (out.length + n > MAX_ANIMALS) break;
    const { coats } = HERD_SPECIES[species];
    places(group, seed, n, strips).forEach((position, i) => {
      if (banks.inRiver(position[0], position[1], RIVER_CLEAR_M)) return;
      out.push({
        species,
        position,
        rgb: coats[Math.floor(hash2(seed, 3000 + i) * coats.length)],
        heading: hash2(seed, 4000 + i) * Math.PI * 2,
        seed: hash2(seed, 5000 + i),
      });
    });
  }
  return out;
}
