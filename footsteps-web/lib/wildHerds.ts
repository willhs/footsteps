// Wild herds passing the camps (`?wild=1`, docs/ops/close-up-alive.md): a herd of one large animal walks past a group in view.
// WHICH animal can pass is MODELLED: its natural range holds the place and it had not died out (lib/fauna.ts). That a herd came by,
// how big it was, what it looks like and the way it went are IMAGINED.
//
// The shape: a `WildHerd` is an animal, a `Route` (a gently winding line past the group) and its members. Where a member is at a moment is
// `memberAt`, a pure function of the shared animation clock; the vertex shader (layers/WildHerdLayer.ts) runs the same maths.
// Change both together.
import { hash2 } from './rng';
import type { Species } from './fauna';

type Rgb = readonly [number, number, number];

/** How an animal is drawn from above, and how it travels. Every figure is IMAGINED: typical sizes, colours and herds. */
export type WildLook = {
  /** Which of lib/fauna.ts's common names it stands for. */
  match: RegExp;
  /** What the label calls it, where the common name does not read well as a plural. */
  plural?: string;
  /** Body from chest to rump, across the back, and height of the back, metres. */
  length: number;
  width: number;
  height: number;
  coats: readonly Rgb[];
  /** The head's shade against the coat. */
  head: number;
  /** As shares of the body length: neck, head size, tail, horns' and antlers' spread, tusks (an animal with tusks has a trunk). */
  neck: number;
  headSize: number;
  tail?: number;
  horns?: number;
  antlers?: number;
  tusks?: number;
  /** A hump over the shoulders, and dark stripes: 0 or 1. */
  hump?: number;
  stripes?: number;
  /** Animals in a passing herd, least and most. */
  herd: readonly [number, number];
  /** Walking pace, metres a second. */
  pace: number;
  /** How often it is the one that passes, against the others here: the great beasts are what one goes to see. */
  weight: number;
};

const BROWN: readonly Rgb[] = [[92, 64, 44], [74, 52, 38], [110, 78, 52]];
const FAWN: readonly Rgb[] = [[178, 136, 88], [160, 118, 74], [192, 152, 104]];
const GREY: readonly Rgb[] = [[118, 112, 106], [104, 98, 94], [130, 122, 112]];

/** First match wins. Fauna with no row here (forest, ledge and lone animals, and ones with no sensible picture) never pass. */
export const WILD_LOOKS: readonly WildLook[] = [
  { match: /woolly mammoth/i, length: 4.2, width: 2, height: 3, coats: [[96, 62, 40], [78, 50, 34], [112, 74, 48]], head: 0.88, neck: 0.04, headSize: 0.3, tail: 0.1, tusks: 0.42, hump: 1, herd: [9, 15], pace: 1.3, weight: 6 },
  { match: /pygmy mammoth|dwarf elephant/i, length: 2, width: 0.95, height: 1.5, coats: GREY, head: 0.92, neck: 0.04, headSize: 0.3, tail: 0.12, tusks: 0.25, herd: [7, 12], pace: 1.1, weight: 5 },
  { match: /mammoth|mastodon|gomphothere/i, length: 4.8, width: 2.2, height: 3.4, coats: BROWN, head: 0.9, neck: 0.04, headSize: 0.28, tail: 0.12, tusks: 0.45, herd: [8, 14], pace: 1.3, weight: 6 },
  { match: /elephant|stegodon/i, length: 4.4, width: 2.1, height: 3, coats: GREY, head: 0.92, neck: 0.04, headSize: 0.3, tail: 0.14, tusks: 0.24, herd: [9, 16], pace: 1.3, weight: 5 },
  { match: /^giraffe/i, length: 2.4, width: 0.85, height: 3, coats: [[196, 146, 84], [178, 126, 70]], head: 0.9, neck: 0.75, headSize: 0.14, tail: 0.3, herd: [5, 9], pace: 1.2, weight: 3 },
  { match: /bison|wisent/i, plural: 'Bison', length: 2.6, width: 1.1, height: 1.7, coats: BROWN, head: 0.6, neck: 0.04, headSize: 0.22, tail: 0.12, horns: 0.16, hump: 1, herd: [45, 80], pace: 1.2, weight: 4 },
  { match: /muskox/i, plural: 'Muskoxen', length: 2, width: 1, height: 1.3, coats: [[70, 52, 40], [54, 42, 34]], head: 0.8, neck: 0.03, headSize: 0.2, horns: 0.2, hump: 1, herd: [12, 22], pace: 0.9, weight: 3 },
  { match: /aurochs/i, length: 2.7, width: 0.95, height: 1.7, coats: [[52, 38, 30], [104, 66, 42], [44, 34, 28]], head: 0.9, neck: 0.12, headSize: 0.17, tail: 0.25, horns: 0.3, herd: [14, 26], pace: 1.1, weight: 4 },
  { match: /buffalo|gaur|banteng|kouprey|yak/i, length: 2.4, width: 1, height: 1.5, coats: [[62, 52, 46], [48, 42, 40]], head: 0.85, neck: 0.1, headSize: 0.17, tail: 0.24, horns: 0.3, herd: [25, 50], pace: 1.1, weight: 3 },
  { match: /zebra/i, length: 1.9, width: 0.65, height: 1.3, coats: [[214, 208, 196]], head: 0.8, neck: 0.3, headSize: 0.13, tail: 0.25, stripes: 1, herd: [18, 34], pace: 1.4, weight: 3 },
  { match: /^wild horse/i, length: 1.9, width: 0.62, height: 1.3, coats: [[176, 138, 92], [158, 118, 76], [124, 90, 62]], head: 0.7, neck: 0.32, headSize: 0.13, tail: 0.3, herd: [14, 26], pace: 1.5, weight: 4 },
  { match: /hippidion|horse|wild ass|kiang/i, plural: 'Wild horses and asses', length: 1.8, width: 0.6, height: 1.25, coats: FAWN, head: 0.8, neck: 0.3, headSize: 0.13, tail: 0.28, herd: [12, 24], pace: 1.4, weight: 3 },
  { match: /wildebeest/i, plural: 'Wildebeest', length: 1.8, width: 0.6, height: 1.3, coats: [[88, 82, 82], [104, 94, 88]], head: 0.5, neck: 0.16, headSize: 0.16, tail: 0.26, horns: 0.18, hump: 1, herd: [90, 150], pace: 1.4, weight: 4 },
  { match: /giant deer/i, plural: 'Giant deer', length: 2.4, width: 0.8, height: 1.8, coats: [[128, 90, 60], [146, 104, 70]], head: 0.9, neck: 0.24, headSize: 0.13, antlers: 0.7, herd: [7, 13], pace: 1.2, weight: 4 },
  { match: /reindeer/i, length: 1.7, width: 0.55, height: 1.1, coats: [[140, 122, 106], [172, 158, 140], [118, 100, 86]], head: 0.8, neck: 0.22, headSize: 0.13, antlers: 0.4, herd: [70, 130], pace: 1.4, weight: 4 },
  { match: /wapiti/i, plural: 'Wapiti', length: 2.1, width: 0.65, height: 1.4, coats: [[148, 104, 70], [128, 88, 58]], head: 0.6, neck: 0.24, headSize: 0.13, antlers: 0.5, herd: [16, 32], pace: 1.3, weight: 3 },
  { match: /red deer|white-lipped deer|david's deer/i, length: 1.9, width: 0.6, height: 1.3, coats: [[148, 92, 58], [128, 82, 54]], head: 0.9, neck: 0.24, headSize: 0.13, antlers: 0.4, herd: [14, 28], pace: 1.3, weight: 2 },
  { match: /bactrian camel|western camel/i, length: 2.5, width: 0.9, height: 1.9, coats: [[176, 138, 92], [158, 122, 82]], head: 0.9, neck: 0.4, headSize: 0.12, tail: 0.14, hump: 1, herd: [8, 15], pace: 1.3, weight: 3 },
  { match: /llama|guanaco|vicuna/i, length: 1.4, width: 0.5, height: 1.1, coats: FAWN, head: 0.75, neck: 0.42, headSize: 0.13, tail: 0.1, herd: [14, 28], pace: 1.3, weight: 2 },
  { match: /oryx|addax|hartebeest|sable|kob|damaliscus|eland/i, plural: 'Antelope', length: 1.7, width: 0.55, height: 1.2, coats: FAWN, head: 0.8, neck: 0.24, headSize: 0.13, tail: 0.2, horns: 0.16, herd: [18, 36], pace: 1.4, weight: 2 },
  { match: /pronghorn/i, plural: 'Pronghorn', length: 1.2, width: 0.42, height: 0.9, coats: FAWN, head: 0.8, neck: 0.24, headSize: 0.15, horns: 0.12, herd: [24, 44], pace: 1.5, weight: 2 },
  { match: /saiga|gazelle|springbok|impala|chiru/i, plural: 'Gazelles and antelope', length: 1.1, width: 0.38, height: 0.8, coats: [[206, 166, 116], [190, 148, 98]], head: 0.9, neck: 0.24, headSize: 0.15, tail: 0.1, horns: 0.1, herd: [40, 75], pace: 1.5, weight: 2 },
];

/** Names whose plural is themselves. */
const SAME_PLURAL = /(deer|bison|aurochs|wildebeest|muskoxen)$/i;

/** "Woolly mammoth" to "Woolly mammoths"; a scientific name or a second name is dropped. */
export function herdName(common: string, look: WildLook): string {
  if (look.plural) return look.plural;
  const plain = common.replace(/\s*\(.*\)/, '').split(' / ')[0].trim();
  return SAME_PLURAL.test(plain) ? plain : `${plain}s`;
}

export type WildAnimal = { look: WildLook; name: string };

/** A group's own seed, from where it is drawn (about 10 m): which animal passes it (`hash2(seed, 7000)`) and how. */
export const herdSeed = ({ lon, lat }: { lon: number; lat: number }) => Math.floor(hash2(Math.round(lon * 1e4), Math.round(lat * 1e4)) * 2 ** 31);

/** The animal that passes a place, of the herd animals present there, picked by `u` in [0, 1) by weight; null when none has a look. */
export function passingAnimal(species: readonly Species[], ids: readonly number[], u: number): WildAnimal | null {
  const here = new Map<WildLook, string>();
  for (const id of ids) {
    const s = species[id];
    if (!s || s.role !== 'herd') continue;
    const look = WILD_LOOKS.find((l) => l.match.test(s.common));
    if (look && !here.has(look)) here.set(look, herdName(s.common, look));
  }
  const looks = [...here.keys()].sort((a, b) => WILD_LOOKS.indexOf(a) - WILD_LOOKS.indexOf(b));
  let left = u * looks.reduce((sum, l) => sum + l.weight, 0);
  for (const look of looks) {
    left -= look.weight;
    if (left < 0) return { look, name: here.get(look)! };
  }
  return null;
}

// --- the way past ------------------------------------------------------------------------------------------------------------------

/** A herd walks this far either side of where it passes the group, metres, then comes round again. */
export const ROUTE_HALF_M = 700;
/** The last stretch at each end over which it fades out, metres. */
export const ROUTE_FADE_M = 120;
/** How far the way winds to each side, and over what length, metres. */
export const WIND_M = 16;
export const WIND_LENGTH_M = 150;
/** Room left between the group's edge and the herd, metres. */
export const PASS_CLEAR_M = 70;
/** Bearings tried before giving up on a dry way past. */
const TRIES = 16;
/** The way is looked at this often, metres. */
const LOOK_STEP_M = 70;
const M_PER_DEG_LAT = 111_320;

/** `lon`, `lat`: the point nearest the group. `bearing`: the way they walk, radians anticlockwise from east. */
export type Route = { lon: number; lat: number; bearing: number };

/** Metres (east, north) of a point `along` the way and `side` to its left, from the route's middle. */
export function onRoute(bearing: number, along: number, side: number): [number, number] {
  const off = side + WIND_M * Math.sin(along / WIND_LENGTH_M);
  const [c, s] = [Math.cos(bearing), Math.sin(bearing)];
  return [c * along - s * off, s * along + c * off];
}

const shifted = (lon: number, lat: number, [x, y]: readonly [number, number]): [number, number] => [
  lon + x / (M_PER_DEG_LAT * Math.max(0.2, Math.cos((lat * Math.PI) / 180))),
  lat + y / M_PER_DEG_LAT,
];

/** A way past a group whose edge is `radius` metres out, dry all along (`dry` says so of a place), or null when there is none. */
export function routePast(group: { lon: number; lat: number }, radius: number, seed: number, dry: (lon: number, lat: number) => boolean): Route | null {
  const first = hash2(seed, 7001) * Math.PI * 2;
  for (let k = 0; k < TRIES; k++) {
    const bearing = (first + (k * Math.PI * 2) / TRIES) % (Math.PI * 2);
    const away = radius + PASS_CLEAR_M;
    const [lon, lat] = shifted(group.lon, group.lat, [Math.sin(bearing) * away, -Math.cos(bearing) * away]);
    let clear = true;
    for (let along = -ROUTE_HALF_M; clear && along <= ROUTE_HALF_M; along += LOOK_STEP_M) {
      const at = shifted(lon, lat, onRoute(bearing, along, 0));
      clear = dry(at[0], at[1]);
    }
    if (clear) return { lon, lat, bearing };
  }
  return null;
}

// --- the herd ----------------------------------------------------------------------------------------------------------------------

/** One animal of a herd: metres `back` from the herd's front, and `side` from its edge nearest the group (0 or less: away from it). */
export type Member = { back: number; side: number; size: number; rgb: Rgb; seed: number };
/** `front`: metres along the way of the herd's front at clock 0; it walks on from there at the animal's pace. */
export type WildHerd = { key: string; animal: WildAnimal; route: Route; front: number; members: readonly Member[] };

/** Far out, people are drawn many times their size to be seen. The animals grow with them, at most this much, and their gaps too. */
export const GROW_MAX = 4;

/** Body lengths between animals, along and across the way. */
const GAP_LENGTHS = 1.9;
/** The herd walks about this many abreast, by the square root of its size. */
const ABREAST = 0.7;
/** One in this many is a calf, and a calf's size. */
const CALF_EVERY = 5;
const CALF_SIZE = 0.55;
/** The herd's front is this far short of the group when it is first seen, metres: you arrive as it does. */
export const FIRST_SEEN_M = 40;

/** A herd on its way past, its front FIRST_SEEN_M short of the group at `clock` seconds. */
export function wildHerd(key: string, animal: WildAnimal, route: Route, seed: number, clock: number): WildHerd {
  const { look } = animal;
  const [least, most] = look.herd;
  const n = least + Math.floor(hash2(seed, 7002) * (most - least + 1));
  const gap = GAP_LENGTHS * look.length;
  const abreast = Math.max(1, Math.round(ABREAST * Math.sqrt(n)));
  const members = Array.from({ length: n }, (_, i): Member => {
    const row = Math.floor(i / abreast);
    return {
      back: (row + 0.7 * hash2(seed, 7100 + i)) * gap,
      side: -((i % abreast) + 0.6 * hash2(seed, 7600 + i)) * gap,
      size: i % CALF_EVERY === CALF_EVERY - 1 ? CALF_SIZE : 0.9 + 0.2 * hash2(seed, 8100 + i),
      rgb: look.coats[Math.floor(hash2(seed, 8600 + i) * look.coats.length)],
      seed: hash2(seed, 9100 + i),
    };
  });
  return { key, animal, route, front: -FIRST_SEEN_M - look.pace * clock, members };
}

/** How far along the way (metres, -ROUTE_HALF_M to ROUTE_HALF_M) something that started at `lead` is at `clock`. */
export function alongAt(lead: number, pace: number, clock: number): number {
  const whole = 2 * ROUTE_HALF_M;
  const x = lead + pace * clock + ROUTE_HALF_M;
  return x - whole * Math.floor(x / whole) - ROUTE_HALF_M;
}

/** Where a member is at `clock` seconds, lon/lat, with the animals and their gaps drawn `grow` times their size. KEEP IN SYNC with the vertex shader in layers/WildHerdLayer.ts. */
export function memberAt(herd: WildHerd, m: Member, clock: number, grow = 1): [number, number] {
  const { route, animal, front } = herd;
  return shifted(route.lon, route.lat, onRoute(route.bearing, alongAt(front - m.back * grow, animal.look.pace, clock), m.side * grow));
}
