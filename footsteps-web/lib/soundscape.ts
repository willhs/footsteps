// What a place sounds like (`?sound=1`, docs/ops/close-up-alive.md): how loud each voice is, from what the map already knows of the spot.
// The biome, warmth and rain are MODELLED (lib/habitat.ts), today's rivers MEASURED, camps, herds and their places MODELLED or IMAGINED.
// The sounds themselves are IMAGINED: made by lib/soundTextures.ts, not recordings of anywhere.
//
// The shape: a `Scene` is everything that is listened to; `mixFor` turns it into one level per `Voice`, 0 to 1. Pure, so it is tested alone.
import { clamp, smoothstep } from './math';

export const VOICES = ['wind', 'leaves', 'birds', 'crickets', 'water', 'fire', 'knapping', 'pounding', 'hooves'] as const;
export type Voice = (typeof VOICES)[number];
export type Mix = Record<Voice, number>;

/** What the caption calls each. */
export const VOICE_WORDS: Record<Voice, string> = {
  wind: 'wind', leaves: 'leaves', birds: 'birds', crickets: 'crickets', water: 'water',
  fire: 'a fire', knapping: 'stone knapping', pounding: 'grain pounding', hooves: 'a herd',
};

export type Way = 'band' | 'camp' | 'village';
export type Scene = {
  zoom: number;
  /** Sine of the sun's altitude here: above 0 by day. */
  sun: number;
  /** Morning (before local noon). */
  morning: boolean;
  /** Open sea or an ice sheet at the view's centre, else land. */
  surface: 'sea' | 'land' | 'ice';
  /** Mean annual warmth and rain, null where there is no climate. */
  tempC: number | null;
  precipMm: number | null;
  /** The biome's name, null off the land. */
  biome: string | null;
  /** Metres from the view's centre to the nearest group's edge, and how they live; null with none in view. */
  group: { way: Way; metres: number } | null;
  /** Metres to the nearest river or shore, and to the nearest passing wild herd; Infinity when there is none near. */
  waterM: number;
  herdM: number;
};

/** The ground is heard from this zoom, and fully from the second. Above it there is only the wind. */
export const HEARD_ZOOM = { from: 12.5, full: 16.5 } as const;
/** The wind high up, against the wind on the ground. */
const HIGH_WIND = 0.35;
/** Distance at which each is down to half, metres (imagined: chosen so a thing on screen can be heard). */
const HALF_M = { fire: 60, work: 90, water: 90, herd: 140 } as const;
/** Too cold for songbirds and for crickets, mean annual °C, to fully at home there. */
const BIRD_C = [-14, -4] as const;
const CRICKET_C = [6, 14] as const;
/** Rain that carries leaves and birds, mm a year: from bare desert to green country. */
const GREEN_MM = [60, 500] as const;
const WOODED = /forest|wood|taiga|parkland/i;

const falloff = (metres: number, half: number) => (Number.isFinite(metres) ? 1 / (1 + (Math.max(0, metres) / half) ** 2) : 0);

export function mixFor(s: Scene): Mix {
  const near = smoothstep(HEARD_ZOOM.from, HEARD_ZOOM.full, s.zoom);
  const land = s.surface === 'land' ? 1 : 0;
  const day = smoothstep(-0.08, 0.12, s.sun);
  const night = 1 - smoothstep(-0.2, 0.02, s.sun);
  const green = s.precipMm === null ? 0 : smoothstep(GREEN_MM[0], GREEN_MM[1], s.precipMm);
  const wooded = s.biome && WOODED.test(s.biome) ? 1 : 0;
  const warmth = ([from, full]: readonly [number, number]) => (s.tempC === null ? 0 : smoothstep(from, full, s.tempC));
  // The dawn chorus: birds are loudest while the sun is low in the morning.
  const dawn = s.morning ? smoothstep(-0.2, 0, s.sun) * (1 - smoothstep(0.15, 0.45, s.sun)) : 0;
  const work = s.group ? falloff(s.group.metres, HALF_M.work) * day * near : 0;
  const way = s.group?.way;
  return {
    wind: clamp(HIGH_WIND + near * (0.35 - 0.3 * wooded) + (s.surface === 'land' ? 0 : 0.25) + 0.1 * (1 - green) * near, 0, 1),
    leaves: near * land * green * (0.15 + 0.6 * wooded),
    birds: near * land * warmth(BIRD_C) * (0.2 + 0.8 * green) * clamp(0.45 * day + 0.55 * dawn, 0, 1),
    crickets: near * land * warmth(CRICKET_C) * (0.25 + 0.75 * green) * night,
    water: near * falloff(s.waterM, HALF_M.water),
    // A fire carries further on a still night.
    fire: s.group ? near * falloff(s.group.metres, HALF_M.fire) * (0.35 + 0.65 * night) : 0,
    knapping: way === 'band' ? work : 0,
    pounding: way === 'village' ? work : way === 'camp' ? 0.4 * work : 0,
    hooves: near * falloff(s.herdM, HALF_M.herd),
  };
}

/** Quieter than this is not named. */
const NAMED_FROM = 0.12;
const NAMED_MOST = 4;

/** The loudest voices, in words: "Wind, birds, a fire". */
export function heard(mix: Mix): string {
  const words = VOICES.filter((v) => mix[v] >= NAMED_FROM).sort((a, b) => mix[b] - mix[a]).slice(0, NAMED_MOST).map((v) => VOICE_WORDS[v]);
  const line = words.join(', ');
  return line ? line[0].toUpperCase() + line.slice(1) : 'Almost nothing';
}
