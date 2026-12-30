// The 3D figure for a person (`?avatar=3d`, docs/ops/avatar.md): body, build, clothes, hair, ornaments, tool and work,
// from the same looks the SVG portrait draws (lib/avatar.ts `portraitLooks`), the wardrobe (lib/wardrobe/) and
// the role's work (lib/avatarWork.ts). Only the lazy-loaded viewer imports this, so it stays out of the first load.

import type { Person } from '@/components/footsteps/layers/peopleGen';
import type { AtlasRecord } from '@/components/footsteps/hooks/useAnthropology';
import type { State } from './routine';
import { ELDER_FROM } from './ageBands';
import { OTHER_HUMANS } from './otherHumans';
import { hairStylesFrom, personSeed, pick, saysNone, type HairStyle, type Looks } from './avatar';
import { rng } from './rng';
import { rowIsFirm } from './wardrobe/atlas';
import { wardrobeFor, type Dress } from './wardrobe/choose';
import { pieceFiles } from './wardrobe/pieces';
import { regionOf } from './wardrobe/regions';
import type { HairDo, Material, Ornament, Outfit } from './wardrobe/types';
import { LOOPS, routineWork, workFor, type Loop, type Tool } from './avatarWork';
import { wayWord } from '@/components/footsteps/layers/units';

/** The hair meshes in public/avatar/ (footstep-generator/avatar/build.mjs `HAIR`). */
export type HairMesh = 'long' | 'buns' | 'parted' | 'buzzed' | 'buzzed_female';
export type AgeBand = 'child' | 'adult' | 'elder';

/** Everything the 3D viewer needs to build one person; plain data, so it is testable without WebGL. */
export type AvatarSpec = {
  /**
   * Which base body: the pack has an adult man and woman. Children use the man's body, scaled: before puberty bodies differ
   * little by sex, and the woman's mesh is an adult's. Their hair and the card still say girl or boy.
   */
  body: 'male' | 'female';
  ageBand: AgeBand;
  /** Uniform scale against the adult body (about 1.8 m): a growth curve for children, a little shorter for elders. */
  height: number;
  /** Scale of the head bone: children's heads are larger for their size. */
  headScale: number;
  /** Forward bend, radians, spread over the spine and neck after the animation (elders). */
  stoop: number;
  /** Idle playback speed: elders slower, children a little quicker. */
  idleSpeed: number;
  hair: HairMesh;
  /** The hair mesh stands for a head cloth: drawn in the garment colour, not the hair colour. */
  hairIsWrap: boolean;
  /** A small extra shape in the hair colour: two braids, or a knot on the crown. */
  hairExtra: 'braids' | 'topknot' | null;
  beard: boolean;
  skin: string;
  hairColour: string;
  garment: string;
  trim: string;
  /** Beads, pins and torcs. */
  accent: string;
  /** What they wear (lib/wardrobe/) and the piece files it needs (`piece_<name>_<body>.glb`). */
  outfit: Outfit;
  pieces: string[];
  /** The wardrobe row it came from, for the card and tests. */
  wardrobeRow: string;
  ornaments: Ornament[];
  /** Ochre lines on the face. */
  paint: boolean;
  tool: Tool;
  loop: Loop;
  /** Where the idle loop starts (0-1) and how the head turns: so two people side by side do not move in step. */
  phase: number;
  turnSeed: number;
  /** When work and rest alternate. */
  workSeed: number;
  /** Set for other kinds of human: the figure is our own species' body, and the card says so. */
  otherHuman: string | null;
};

/** Standing height in cm for a child of `age`, close to the WHO medians (86 cm at 2, 116 at 6, 150 at 12). */
const childCm = (age: number) => 77 + 6.1 * Math.max(0, age);
const ADULT_CM = 170;
/** From this age a body is full height, and a man may have a beard. */
const GROWN_FROM = 18;
/** Chosen shares, not findings: men with a beard, and people who wear an ornament or paint that their place has. */
const BEARD_SHARE = 0.4;
const WORN_SHARE = 0.6;
const MOST_ORNAMENTS = 2;
/** Torcs and pins are drawn in metal after this year (a chosen date, no source read). */
const METAL_AFTER = -2500;

/** Natural colours of the materials that are not dyed here: [garments…], [trims…]. */
const NATURAL: Partial<Record<Material, [string[], string[]]>> = {
  fur: [['#6b4c33', '#8a6a48', '#5a4434', '#9c8466'], ['#d8c8ae', '#c4ab88']],
  hide: [['#8a6a48', '#9a7a52', '#7b5a3c', '#a8865e'], ['#5a4030', '#c9a46a']],
  bark: [['#9b6b43', '#b08055', '#8a5a36'], ['#5a3a20', '#d9c7a3']],
  fibre: [['#b39a6e', '#a08458', '#c4ab7c'], ['#7a5c3e', '#5a4030']],
};
const METAL = ['#b5862e', '#c9a14a', '#9a6a3a'];
const SHELL = ['#ece4d4', '#e2d6b8'];

/** The atlas's hair style as a hair-do. */
const FROM_STYLE: Record<HairStyle, HairDo> = { long: 'loose', tied: 'tied', braid: 'braids', short: 'cropped', wrap: 'covered' };

const ORNAMENT_RULES: [RegExp, Ornament][] = [
  [/shell|dentalium|cowrie/i, 'shell-beads'],
  [/bead|tooth|teeth|ivory|faience|necklace|collar/i, 'beads'],
  [/torc|neck ?ring/i, 'torc'],
  [/pin|brooch|fibula/i, 'pin'],
  [/ear/i, 'earrings'],
  [/headband|diadem|fillet|circlet|band/i, 'headband'],
];

/** The item a random number in [0, 1) lands on. */
const at = <T,>(xs: T[], roll: number): T => xs[Math.floor(roll * xs.length)];

export type SpecContext = {
  year: number;
  rec?: AtlasRecord | null;
  /** The routine state now (`?routine=1`), or null for the role's usual work. */
  state?: State | null;
};

/**
 * Every random draw of a figure, in the order they are taken from its one generator. **Do not reorder, add or remove one in the
 * middle:** each draw takes the generator's next number, so every part after it would change on every figure. A new draw goes last.
 * `beard`, `hair` and `accent` are drawn only where the choice is open, and `ornament` once for each one on offer.
 * The steps ask by name; avatarSpec.test.ts checks that they ask in this order, and avatarSpec.pin.test.ts the figures.
 */
export const DRAW_ORDER = ['beard', 'phase', 'turnSeed', 'outfit', 'garment', 'trim', 'hair', 'ornament', 'paint', 'accent', 'work', 'workSeed'] as const;
export type DrawName = (typeof DRAW_ORDER)[number];
/** The next random number in [0, 1), and what it is for. */
export type Draw = (what: DrawName) => number;

/** Sets the figure's generator apart from the SVG portrait's, which starts from the same person's seed. */
const FIGURE_SEED = 0x5bd1e995;
const SEED_RANGE = 2 ** 31;
const seedFrom = (roll: number) => Math.floor(roll * SEED_RANGE);

/** The 3D figure for a person. Deterministic: its draws come from its own generator, so the SVG's are untouched. */
export function avatarSpec(person: Person, looks: Looks, context: SpecContext): AvatarSpec {
  const r = rng(personSeed(person) ^ FIGURE_SEED);
  return figureFrom(() => r(), person, looks, context);
}

/** The figure, step by step. The steps draw, so their order here is `DRAW_ORDER`. */
export function figureFrom(draw: Draw, person: Person, looks: Looks, { year, rec = null, state = null }: SpecContext): AvatarSpec {
  const [lon, lat] = person.position;
  const build = bodyAndHeight(person, looks);
  const beard = hasBeard(draw, person);
  const phase = draw('phase');
  const turnSeed = seedFrom(draw('turnSeed'));
  const dress = wardrobeFor(
    { year, lat, lon, way: wayWord(person.groupKind), female: person.female, age: person.age, otherHuman: !!person.kindOfHuman, roll: draw('outfit') },
    rec,
  );
  const adorn = atlasAdornment(rec, dress);
  const colours = clothColours(draw, dress, looks, rec);
  const hair = hairFor(draw, dress, looks, adorn, person.female);
  const ornaments = ornamentsAndPaint(draw, dress, looks, adorn, year);
  const work = workNow(draw, person, year, state);
  return {
    ...build,
    ...colours,
    ...hair,
    ...ornaments,
    ...work,
    beard,
    skin: looks.skin,
    hairColour: looks.hair,
    outfit: dress.outfit,
    pieces: pieceFiles(dress.outfit),
    wardrobeRow: dress.row.id,
    phase,
    turnSeed,
    otherHuman: otherHumanName(person),
  };
}

/** The base body, its size and how it stands: by age and sex alone, nothing drawn. */
export function bodyAndHeight(person: Person, looks: Pick<Looks, 'child' | 'elder'>): Pick<AvatarSpec, 'body' | 'ageBand' | 'height' | 'headScale' | 'stoop' | 'idleSpeed'> {
  const grown = Math.min(1, childCm(person.age) / ADULT_CM);
  return {
    body: person.female && !looks.child ? 'female' : 'male',
    ageBand: looks.child ? 'child' : looks.elder ? 'elder' : 'adult',
    height: person.age < GROWN_FROM ? grown : looks.elder ? 0.98 : 1,
    headScale: 1 + 0.6 * (1 - grown),
    stoop: looks.elder ? Math.min(0.4, 0.2 + 0.006 * (person.age - ELDER_FROM)) : 0,
    idleSpeed: looks.elder ? 0.8 : looks.child ? 1.1 : 1,
  };
}

/** Some grown men have one. */
export const hasBeard = (draw: Draw, person: Person): boolean => !person.female && person.age >= GROWN_FROM && draw('beard') < BEARD_SHARE;

const otherHumanName = ({ kindOfHuman }: Person): string | null =>
  kindOfHuman ? (OTHER_HUMANS.find((h) => h.id === kindOfHuman)?.name ?? kindOfHuman) : null;

/** Natural materials keep their own colours; cloth takes the atlas palette, else the row's, else the era's (as the SVG). */
export function clothColours(draw: Draw, dress: Pick<Dress, 'outfit' | 'palette'>, looks: Pick<Looks, 'cloth'>, rec: AtlasRecord | null): Pick<AvatarSpec, 'garment' | 'trim'> {
  // Both are drawn whether or not they are used, so what someone wears does not move the draws after these.
  const garmentRoll = draw('garment');
  const trimRoll = draw('trim');
  const natural = NATURAL[dress.outfit.material];
  if (natural) return { garment: at(natural[0], garmentRoll), trim: at(natural[1], trimRoll) };
  const atlasPalette = (rec?.fields.clothing?.value?.palette ?? []).some((x) => /^#[0-9a-f]{6}$/i.test(x));
  if (atlasPalette || !dress.palette) return { garment: looks.cloth.garment, trim: looks.cloth.trim };
  const garment = at(dress.palette, garmentRoll);
  return { garment, trim: at(dress.palette.filter((c) => c !== garment), trimRoll) };
}

type Adornment = NonNullable<NonNullable<AtlasRecord['fields']['hair_adornment']>['value']>;

/** The atlas's hair and ornaments where it has a say (as for clothes): null when its model meets a firm row. */
export function atlasAdornment(rec: AtlasRecord | null, dress: Pick<Dress, 'row'>): Adornment | null {
  const adorn = rec?.fields.hair_adornment;
  if (!adorn?.value || (adorn.source === 'model' && rowIsFirm(dress.row))) return null;
  return adorn.value;
}

/** The hair-do is the atlas's where it names styles, else the row's; what is on the head then has the last word. */
export function hairFor(
  draw: Draw,
  dress: Pick<Dress, 'outfit' | 'hair'>,
  looks: Pick<Looks, 'hairStyle'>,
  adorn: Adornment | null,
  female: boolean,
): Pick<AvatarSpec, 'hair' | 'hairIsWrap' | 'hairExtra'> {
  const { head } = dress.outfit;
  const atlasNames = hairStylesFrom(adorn?.styles ?? []).length > 0;
  let hairDo = atlasNames ? FROM_STYLE[looks.hairStyle] : pick(() => draw('hair'), dress.hair);
  if (head === 'headcloth') hairDo = 'covered';
  // A hood or cap is what covers the head, so the hair under it is hair, never a cloth.
  if (head === 'hood' || head === 'cap') return { hair: shortUnder(female), hairIsWrap: false, hairExtra: null };
  const hairIsWrap = hairDo === 'covered';
  return { hair: hairMesh(hairDo, female), hairIsWrap, hairExtra: hairDo === 'braids' || hairDo === 'topknot' ? hairDo : null };
}

/** The close-cut mesh worn under a hood, a cap, braids or a topknot. */
const shortUnder = (female: boolean): HairMesh => (female ? 'buzzed_female' : 'buzzed');

function hairMesh(hairDo: HairDo, female: boolean): HairMesh {
  switch (hairDo) {
    case 'loose':
      return 'long';
    case 'tied':
    case 'covered':
      return 'buns';
    case 'braids':
    case 'topknot':
      return shortUnder(female);
    case 'cropped':
      return female ? 'buzzed_female' : 'parted';
  }
}

/** Ornaments and paint: the atlas's where it says, else the row's, each worn by most but not all. */
export function ornamentsAndPaint(
  draw: Draw,
  dress: Pick<Dress, 'ornaments' | 'paint'>,
  looks: Pick<Looks, 'cloth'>,
  adorn: Adornment | null,
  year: number,
): Pick<AvatarSpec, 'ornaments' | 'paint' | 'accent'> {
  const named = (adorn?.ornaments ?? []).flatMap((o) => ORNAMENT_RULES.find(([re]) => re.test(o))?.[1] ?? []);
  const pool = [...new Set(named.length ? named : dress.ornaments)];
  // Everything on offer is drawn for before the first two are kept.
  const ornaments = pool.filter(() => draw('ornament') < WORN_SHARE).slice(0, MOST_ORNAMENTS);
  const paintRoll = draw('paint');
  // Not `looks.paint`: that is the atlas's word whether or not it has a say over the row.
  const paint = adorn ? !saysNone(adorn.body_paint) && paintRoll < WORN_SHARE : paintRoll < dress.paint;
  return { ornaments, paint, accent: accentFor(draw, ornaments, looks, year) };
}

/** Metal for torcs and pins once there is metal, shell for shell beads, else the era's accent. */
function accentFor(draw: Draw, ornaments: Ornament[], looks: Pick<Looks, 'cloth'>, year: number): string {
  if (year > METAL_AFTER && ornaments.some((o) => o === 'torc' || o === 'pin')) return at(METAL, draw('accent'));
  if (ornaments.includes('shell-beads')) return at(SHELL, draw('accent'));
  return looks.cloth.accent;
}

/** Tool and loop: the routine's where there is a state, else the role's usual work. */
export function workNow(draw: Draw, person: Person, year: number, state: State | null): Pick<AvatarSpec, 'tool' | 'loop' | 'workSeed'> {
  const [lon, lat] = person.position;
  const query = { role: person.role, year, region: regionOf(lat, lon), female: person.female, roll: draw('work') };
  const { tool, loop } = state ? routineWork(state, query) : workFor(query);
  return { tool, loop, workSeed: seedFrom(draw('workSeed')) };
}

/** The card's caption: what they wear and what they are doing. */
export function avatarCaption(spec: AvatarSpec): string {
  const doing = LOOPS[spec.loop].doing;
  return doing ? `${spec.outfit.label}; ${doing}` : spec.outfit.label;
}

/** The card's line for another kind of human: we do not invent their anatomy. */
export const OTHER_HUMAN_BODY_NOTE = "Illustration of our own species' body; their build differed.";
