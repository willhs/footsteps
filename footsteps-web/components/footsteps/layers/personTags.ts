// Marauder's Map name tags: at the closest zoom each of a handful of people gets a small tag
// ("𒀭𒈾 Anna · potter, 34") beside their newest footprint. IMAGINED, like the people: role and age are drawn
// from a typical population (peopleGen.ts), the name from the sounds of the place and time (lib/names.ts).
// Which people, and where their tags sit, is decided here from plain data; overlays/MapLabels.tsx runs it
// a few times a second and draws them.
import { newestPrint } from '@/lib/gait';
import type { ShownName } from '@/lib/nameBook';
import { nameId, personNamed } from '@/lib/nameId';
import { planOf } from '@/lib/routine';
import { localHourAt } from '@/lib/sunTime';
import { TAG_FONT_PX, TAG_PAD_PX } from './labelStyle';
import { clear, labelParts, labelWidth, type Box, type LabelParts, type MeasureText, type Project, type Projected } from './mapLabels';
import type { Person } from './peopleGen';

/** Tags fade in over this zoom range (flat map; ~0.35 m per pixel at the top at 30°N). */
export const TAG_ZOOM = { from: 16.6, full: 17.4 } as const;
/** At most this many tags at once: the nearest to the view centre that fit. */
export const MAX_TAGS = 150;
/** The gap between the print and the tag, pixels. */
export const TAG_GAP_PX = 13;

/** Tags that would be drawn smaller than this fraction of full size are left out (unreadable). */
export const MIN_TAG_SCALE = 0.75;
const TAG_ROOM_PX = 4 + TAG_PAD_PX[0]; // empty space kept round each tag, outside its pill
const CHAR_PX = 7.4; // average glyph width at TAG_FONT_PX in the UI sans-serif, a little generous; used where nothing can measure (tests)
const MAX_RANGE_M = 700; // people farther than this from the view centre are not considered
const M_PER_DEG_LAT = 111_320;

export const tagText = (p: Pick<Person, 'role' | 'age'>) => `${p.role}, ${p.age}`;

const roughWidth: MeasureText = (text) => text.length * CHAR_PX;

/** 0 to 1: how visible tags are at a zoom. */
export function tagVisibility(zoom: number): number {
  const t = Math.min(1, Math.max(0, (zoom - TAG_ZOOM.from) / (TAG_ZOOM.full - TAG_ZOOM.from)));
  return t * t * (3 - 2 * t);
}

/** `project` for `chooseTags`: a place on the ground to the screen, at the height it is drawn (`zAt`, metres: the close-up's raised ground,
 * where the people stand; 0 on the flat map). `scale` is pixels for a small step of ground there against the same at the view centre's
 * ground (deck.gl draws pixel sizes smaller with distance). Projecting at z = 0 under raised ground put each tag off to the side of its
 * person, toward the view centre, and zoomed in made it look far smaller than it is drawn, so it was dropped. */
export function groundProjector(
  viewport: { project: (xyz: number[]) => number[] },
  centre: [number, number],
  zAt: (lon: number, lat: number) => number,
): Project {
  const D = 1e-5;
  // Pixels for a small step east and north (the longer: a tilt only squashes one way).
  const groundPx = (lon: number, lat: number, z: number) => {
    const [x, y] = viewport.project([lon, lat, z]);
    const [x1, y1] = viewport.project([lon + D, lat, z]);
    const [x2, y2] = viewport.project([lon, lat + D, z]);
    return Math.max(Math.hypot(x1 - x, y1 - y), Math.hypot(x2 - x, y2 - y));
  };
  const centrePx = groundPx(centre[0], centre[1], zAt(centre[0], centre[1]));
  return ([lon, lat]) => {
    const z = zAt(lon, lat);
    const [x, y] = viewport.project([lon, lat, z]);
    return { x, y, scale: groundPx(lon, lat, z) / centrePx };
  };
}

export type Tag = Projected & {
  /** Who the tag is for, the same across zooms and pans (lib/nameId.ts). */
  key: string;
  person: Person;
  parts: LabelParts;
  /** Where the person's newest footprint is now, [lon, lat]. */
  position: [number, number];
};

export const tagKey = (p: Person) => `${p.kindOfHuman ?? ''}${nameId(personNamed(p))}`;

/** The tags to show for `people` now. `centre` is the view centre [lon, lat], `size` the screen in
 * pixels, `project` maps a place to the screen. `kept` are the tags shown last time: they are
 * considered first, so a tag does not wink out because a stranger came nearer the centre.
 * With `routine` (the daily routine, ?routine=1: its plan hour and the sun clock in ms) a tag follows its
 * person along their day, so people away on a trip are found where the road has taken them.
 * `nameOf` gives a person's imagined name (asked only for tags that may fit), `measureText` the width of its words,
 * and `blocked` is screen already taken (village names). */
export function chooseTags({
  people,
  clock,
  centre,
  size,
  project,
  kept = new Set<string>(),
  max = MAX_TAGS,
  routine,
  nameOf,
  measureText = roughWidth,
  blocked = [],
}: {
  people: readonly Person[];
  clock: number;
  centre: [number, number];
  size: { width: number; height: number };
  project: Project;
  kept?: ReadonlySet<string>;
  max?: number;
  routine?: { epoch: number; ms: number };
  nameOf?: (person: Person) => ShownName;
  measureText?: MeasureText;
  blocked?: readonly Box[];
}): Tag[] {
  const [cLon, cLat] = centre;
  const mPerDegLon = M_PER_DEG_LAT * Math.max(0.2, Math.cos((cLat * Math.PI) / 180));
  const cx = size.width / 2;
  const cy = size.height / 2;
  const candidates: (Projected & { key: string; person: Person; position: [number, number]; rank: number })[] = [];
  for (const person of people) {
    const [lon, lat] = person.position;
    const dx = (lon - cLon) * mPerDegLon;
    const dy = (lat - cLat) * M_PER_DEG_LAT;
    const plan = routine ? planOf(person, routine.epoch) : undefined;
    // A person on a trip can be that far from their spot and still be in view.
    const roam = plan?.away?.kind === 'trip' ? plan.away.dist : 0;
    if (Math.abs(dx) > MAX_RANGE_M + roam || Math.abs(dy) > MAX_RANGE_M + roam) continue;
    const position = newestPrint(
      person.position,
      person.gait,
      clock,
      plan && routine ? { plan, localHour: localHourAt(routine.ms, lon) } : undefined,
      person.lane?.bearing,
    );
    const at = project(position);
    if (at.x < 0 || at.y < 0 || at.x > size.width || at.y > size.height || at.scale < MIN_TAG_SCALE) continue;
    const key = tagKey(person);
    // Nearest the middle of the screen first; people tagged last time come before everyone else.
    candidates.push({ ...at, key, person, position, rank: Math.hypot(at.x - cx, at.y - cy) - (kept.has(key) ? 1e6 : 0) });
  }
  candidates.sort((a, b) => a.rank - b.rank);
  const boxFor = ({ x, y, scale }: Projected, width: number): Box => {
    const gap = TAG_GAP_PX * scale;
    const half = (TAG_FONT_PX / 2) * scale;
    return {
      x0: x + gap - TAG_ROOM_PX,
      x1: x + gap + width * scale + TAG_ROOM_PX,
      y0: y - half - TAG_ROOM_PX,
      y1: y + half + TAG_ROOM_PX,
    };
  };
  const placed: Box[] = [...blocked];
  const out: Tag[] = [];
  for (const { rank: _, ...c } of candidates) {
    if (out.length >= max) break;
    const detail = tagText(c.person);
    // The tag without its name already does not fit: the name need not be worked out.
    if (!clear(boxFor(c, measureText(detail, null)), placed)) continue;
    const parts = labelParts(nameOf?.(c.person) ?? null, detail);
    const box = boxFor(c, labelWidth(parts, measureText));
    if (!clear(box, placed)) continue;
    placed.push(box);
    out.push({ ...c, parts });
  }
  return out;
}
