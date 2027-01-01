// Hearth smoke and firelight (`?smoke=1`): a thin plume of smoke rises from each household's hearth, drifts with the place's wind,
// and at night (the local sun clock) each hearth casts a warm flickering pool of light on the ground.
//
// The data shape is `Hearth`: one per household (or per roof of a town), standing where the household's dwelling does
// (layers/shelters.ts, which takes them from layers/households.ts `householdsOf`, the order peopleGen.ts fills them in). Everything
// here is pure and a function of the hearth's place, so the same place always smokes the same way. IMAGINED: where a hearth is,
// how it burns and which way the wind blows. Nothing is measured; the note says so.
//
// The motion is not computed here. A plume is a few `Puff`s whose only per-instance data is a seed (phase in the cycle,
// wobble, size, strength) and the place's wind; the vertex shader (layers/SmokeLayer.ts) turns a time uniform into a
// position, size and fade, so a frame costs no CPU work.
import { UnitKind } from '@/components/footsteps/layers/units';
import { HOUSEHOLD_SPACING_M, stands, type Wet } from '@/components/footsteps/layers/households';
import { snowHousesAt } from './dwellings';
import { smoothstep } from './math';
import { NO_RIVERS, type RiverBanks } from './riverBanks';
import { hash2, hash32 } from './rng';
import { WAKE_BEFORE_SUNRISE_H } from './routineFacts';
import { KEPT_DAY_HOURS, keptSunrise } from './sunTime';
import { sheltersForGroups, sheltersForTown, type ShelterGroup, type TownInView } from '@/components/footsteps/layers/shelters';

/** `lamp`: a household of the treeless Inuit Arctic, which burned seal or whale oil in a soapstone lamp (the qulliq) for heat, light and
 * cooking rather than a wood fire: a glow at night, no plume of smoke (Hough 1898, The Lamp of the Eskimo, Report of the US National
 * Museum for 1896). */
export type HearthKind = 'camp' | 'village' | 'town' | 'lamp';

/** One household's hearth (one roof, for a town). */
export type Hearth = {
  lon: number;
  lat: number;
  /** Hash of the place, uint32: the seed for everything below, and the order the cap thins by. */
  seed: number;
  kind: HearthKind;
  /** Households it stands for: 1 in a camp or village, more for a town roof. */
  homes: number;
  /** Where its household's dwelling stands: the hearth and its smoke go with it (households.ts `stands`). */
  home: [number, number];
};

/** The hearths that stand: none under water or ice, nor of a home that is. */
export const standingHearths = (hearths: readonly Hearth[], wet: Wet): Hearth[] => hearths.filter((h) => stands(wet, [h.lon, h.lat], h.home));

/** A hearth with the height it stands at, metres: 0, where the people are drawn (the close-up ground is raised above that; see `Close3DLayer`'s `hearthsStandingOn`). */
export type StandingHearth = Hearth & { z: number };

/** Seconds a puff takes to rise, widen and fade. */
export const PUFF_LIFE_S = 40;
/** Puffs per hearth: a few, staggered through the cycle so the plume is always there. */
export const PUFFS_PER_HEARTH = 4;
/** Most hearths drawn at once (so at most `MAX_HEARTHS * PUFFS_PER_HEARTH` puffs and `MAX_HEARTHS` pools): a city's roofs are thinned to this. */
export const MAX_HEARTHS = 1200;
/** The smoke's strength is capped here (a town's hearth is thicker than a camp's, not unboundedly). */
export const MAX_STRENGTH = 2.5;
/** How far the plume climbs, metres; and how far the wind carries its tip. */
export const PLUME_RISE_M = 90;
export const PLUME_DRIFT_M = 140;
/** The wind: a direction per 0.5° square, drifting by up to this many radians either way over a few minutes. */
export const WIND_SWING_RAD = 0.7;
export const WIND_CELL_DEG = 0.5;

/** Smoke and light fade in over this zoom range: closer than the people (zoom 11.5-12.5), where a plume is a few pixels tall. */
export const SMOKE_ZOOM = { from: 11.5, full: 13 } as const;

/** 0 to 1, smoothly, from `SMOKE_ZOOM.from` to `SMOKE_ZOOM.full`. */
export function smokeOpacity(zoom: number): number {
  const t = Math.min(1, Math.max(0, (zoom - SMOKE_ZOOM.from) / (SMOKE_ZOOM.full - SMOKE_ZOOM.from)));
  return t * t * (3 - 2 * t);
}

/** Close in, a plume is drawn thinner: one family's cooking fire gives a thin wisp, and the puffs (16 m wide at full size) hid the camp under
 * them from zoom ~17. Over this zoom range the smoke fades to SMOKE_CLOSE_SHARE of its strength; the firelight does not. */
export const SMOKE_CLOSE_ZOOM = { from: 15, full: 17 } as const;
export const SMOKE_CLOSE_SHARE = 0.25;
export function smokeCloseFade(zoom: number): number {
  const t = Math.min(1, Math.max(0, (zoom - SMOKE_CLOSE_ZOOM.from) / (SMOKE_CLOSE_ZOOM.full - SMOKE_CLOSE_ZOOM.from)));
  return 1 - (1 - SMOKE_CLOSE_SHARE) * t * t * (3 - 2 * t);
}

/** The seed of a place: its position to about a metre. */
export function hearthSeed(lon: number, lat: number): number {
  return hash32(Math.round(lon * 1e5), Math.round(lat * 1e5));
}

const KIND_OF: Record<number, HearthKind> = { [UnitKind.Village]: 'village', [UnitKind.Glow]: 'town' };

/** Where foragers' households lit oil lamps rather than fires: the Inuit range where snow houses stood (lib/dwellings.ts `SNOW_HOUSES`),
 * north of about the tree line (62°N there). South of it, in the forest, people burned wood. */
export const LAMP_MIN_LAT = 62;
export function lampsAt(lon: number, lat: number, year: number, kind: number): boolean {
  return kind === UnitKind.Band && lat >= LAMP_MIN_LAT && snowHousesAt({ lon, lat, year, kind });
}

/** The hearths of the groups and towns in view: one per household, where `sheltersForGroups` / `sheltersForTown` stand a dwelling
 * (they need no dwelling table for the places, so smoke works without `?shelters=1`). The same call as the dwellings, so a roof and its
 * smoke always agree. */
export function hearthsForView(groups: readonly ShelterGroup[], towns: readonly TownInView[], year: number, banks: RiverBanks = NO_RIVERS): Hearth[] {
  const shelters = [...sheltersForGroups(groups, year, null, banks), ...towns.flatMap((town) => sheltersForTown(town, year, null, banks))];
  return capHearths(
    shelters.map((s) => ({
      // An open hearth outside the door where the camp has one (shelters.ts `hearth`), else the fire inside under the roof.
      lon: (s.hearth ?? s.position)[0],
      lat: (s.hearth ?? s.position)[1],
      seed: hearthSeed(s.position[0], s.position[1]),
      kind: lampsAt(s.position[0], s.position[1], year, s.group.kind) ? 'lamp' : KIND_OF[s.group.kind] ?? 'camp',
      homes: s.homes,
      home: s.position,
    })),
  );
}

/** At most `max` hearths, thinned by seed: the same hearths survive a pan or a zoom, and a thinned town stays spread out (the seeds are uniform). */
export function capHearths<T extends { seed: number }>(hearths: readonly T[], max = MAX_HEARTHS): T[] {
  if (hearths.length <= max) return hearths.slice();
  const keep = new Set([...hearths].sort((a, b) => a.seed - b.seed).slice(0, max));
  return hearths.filter((h) => keep.has(h));
}

/** How thick a hearth's smoke is, 1 for a camp's or village's household, more for a town roof (many hearths in one), up to `MAX_STRENGTH`. */
export function strengthOf(h: Pick<Hearth, 'kind' | 'homes'>): number {
  if (h.kind !== 'town') return 1;
  return Math.min(MAX_STRENGTH, 1 + 0.35 * Math.log2(Math.max(1, h.homes)));
}

/** Radius of a hearth's pool of light, metres: half the households' spacing, so a camp's pools just touch in a ring. A town roof is closer. */
/** Radius of a camp fire's pool of light, metres: a small family fire lights the few metres round it. Kept well under half the camp's
 * household spacing (12 m) so each family's fire reads on its own rather than merging into one glow. Imagined. */
export const CAMP_FIRELIGHT_M = 3.5;

/** How a family's fire burns through the night, by local sun time. Ju/'hoansi families eat at their own fires in the late afternoon and
 * evening; after the evening's talk "as the fire faded to coals, people returned to their respective hearths to settle in for the night",
 * and around 2 am some adults get up to stoke it a little against predators (Wiessner 2014, Embers of society, PNAS 111:14027,
 * doi:10.1073/pnas.1404212111, read 2026-12-09). So: full fires in the evening, coals from about bedtime, flames again when people wake
 * (`WAKE_BEFORE_SUNRISE_H`, lib/routineFacts.ts, so the hour moves with latitude and season: full by the mean wake, rekindling over
 * the half hour before). Before 2026-12-09 every family's fire blazed all night, which at dawn read as far more fire than people.
 * Hours are imagined; the pattern is recorded for one people.
 *
 * The evening's two hours are fixed all year, while the routine's bedtime moves with the season: they disagree, left for Will
 * (docs/tasks/0029-footsteps-lib-routine-ts-one-owner/findings.md). */
const REKINDLING_H = 0.5;
export const FIRE_HOURS = {
  embersFrom: 22,
  coalsBy: 23.5,
  rekindleBeforeSunrise: WAKE_BEFORE_SUNRISE_H + REKINDLING_H,
  fullBeforeSunrise: WAKE_BEFORE_SUNRISE_H,
} as const;
/** How bright a bed of coals is, and how far its glow reaches, against a fire in flame. Imagined. */
export const EMBER_LIGHT_SHARE = 0.35;
export const EMBER_REACH_SHARE = 0.5;

/** 1 for coals, 0 for a fire in flame, at a local sun hour (0-24), a latitude and a solar declination (degrees). `FIRE_GLSL` is the same
 * function for the shader: change both. */
export function emberShareAt(hour: number, lat: number, declination: number): number {
  const h = ((hour % 24) + 24) % 24;
  // Hours after noon, so the night is one stretch: 22 h is 10, 5 h is 17.
  const n = (h - 12 + 24) % 24;
  const { embersFrom, coalsBy, rekindleBeforeSunrise, fullBeforeSunrise } = FIRE_HOURS;
  const sunrise = keptSunrise(lat, declination) + 12; // hours after noon
  return smoothstep(embersFrom - 12, coalsBy - 12, n) * (1 - smoothstep(sunrise - rekindleBeforeSunrise, sunrise - fullBeforeSunrise, n));
}

/** GLSL twin of `emberShareAt` (smoothstep is the same curve; `keptSunrise` inlined, the declination in radians as the uniform holds it). */
export const FIRE_GLSL = `
  float emberShare(float hour, float lat, float declination) {
    float n = mod(hour - 12.0 + 24.0, 24.0);
    float c = -tan(radians(lat)) * tan(declination);
    float dayHours = clamp(${(24 / Math.PI).toFixed(6)} * acos(clamp(c, -1.0, 1.0)), ${KEPT_DAY_HOURS.min.toFixed(1)}, ${KEPT_DAY_HOURS.max.toFixed(1)});
    float sunrise = 24.0 - 0.5 * dayHours; // hours after noon
    return smoothstep(${(FIRE_HOURS.embersFrom - 12).toFixed(2)}, ${(FIRE_HOURS.coalsBy - 12).toFixed(2)}, n)
      * (1.0 - smoothstep(sunrise - ${FIRE_HOURS.rekindleBeforeSunrise.toFixed(2)}, sunrise - ${FIRE_HOURS.fullBeforeSunrise.toFixed(2)}, n));
  }`;

export function poolRadiusOf(h: Pick<Hearth, 'kind'>): number {
  if (h.kind === 'lamp') return 8; // a lamp's glow through a snow-house wall
  if (h.kind === 'camp') return CAMP_FIRELIGHT_M;
  return h.kind === 'town' ? 12 : 0.5 * HOUSEHOLD_SPACING_M[h.kind];
}

/** One place's wind: the direction it blows toward (radians, 0 = east) and the phase of its slow swing. One per `WIND_CELL_DEG` square, so
 * a camp's hearths share a wind and neighbouring regions do not. Imagined: no wind is recorded for the past. */
export function windAt(lon: number, lat: number): { angle: number; phase: number } {
  const x = Math.floor(lon / WIND_CELL_DEG);
  const y = Math.floor(lat / WIND_CELL_DEG);
  return { angle: hash2(x, y) * Math.PI * 2, phase: hash2(y + 7919, x - 104729) * Math.PI * 2 };
}

/** One puff of a plume, as the shader reads it. */
export type Puff = {
  position: [number, number, number];
  /** Where in the cycle it starts, 0 to 1 (the shader adds time/`PUFF_LIFE_S`). */
  phase: number;
  /** Sideways wobble phase, radians. */
  wobble: number;
  /** Size factor around 1. */
  size: number;
  strength: number;
  /** The place's wind: direction and swing phase (`windAt`). */
  wind: [number, number];
};

/** The plume of one hearth: `PUFFS_PER_HEARTH` puffs spaced evenly through the cycle, the whole set shifted by a per-hearth offset so
 * neighbouring hearths do not breathe together. A function of the hearth's seed and index alone. */
export function puffsOf(h: StandingHearth): Puff[] {
  if (h.kind === 'lamp') return [];
  const offset = hash2(h.seed, 1);
  const wind = windAt(h.lon, h.lat);
  const strength = strengthOf(h);
  const puffs: Puff[] = [];
  for (let k = 0; k < PUFFS_PER_HEARTH; k++) {
    puffs.push({
      position: [h.lon, h.lat, h.z],
      phase: (offset + (k + 0.3 * (hash2(h.seed, 10 + k) - 0.5)) / PUFFS_PER_HEARTH) % 1,
      wobble: hash2(h.seed, 20 + k) * Math.PI * 2,
      size: 0.8 + 0.4 * hash2(h.seed, 30 + k),
      strength,
      wind: [wind.angle, wind.phase],
    });
  }
  return puffs;
}

/** One pool of light: where, how wide, and a seed for its flicker. */
export type Pool = { position: [number, number, number]; radius: number; seed: number };

export function poolOf(h: StandingHearth): Pool {
  return { position: [h.lon, h.lat, h.z], radius: poolRadiusOf(h), seed: hash2(h.seed, 2) };
}
