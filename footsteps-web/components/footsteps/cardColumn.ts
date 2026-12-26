// What the bottom left column shows (docs/design/hud.md "One card at a time"): decided once here from what is clicked, pointed at and
// in frame. overlays/CardColumn.tsx draws the answer, and the page reads it; nobody else weighs one against another.
import type { HoverPoint } from './hooks/useHoverPoint';
import type { OtherHumansHover } from './hooks/useOtherHumansLayer';
import type { ScreenSize } from './hooks/viewContext';
import type { Person } from './layers/peopleGen';
import type { ShelterHover } from './layers/shelters';
import type { Mark, Selection } from './selection';

/** The bottom left corner the card opens in, up from the time bar: pointing there shows no card, which would cover the spot. CSS pixels. */
const CARD_CORNER = { width: 384, height: 420 } as const;
const TIME_BAR_ROOM_PX = 124;

/** A mark under the mouse. */
export type PointedMark = { kind: 'other'; hover: OtherHumansHover } | { kind: 'shelter'; hover: ShelterHover };

export interface ColumnInput {
  time: number;
  /** Groups and people are drawn, not Grid mode's dots: only they can be opened. */
  peopleView: boolean;
  size: ScreenSize | undefined;
  /** What was last clicked or tapped, until it is closed. */
  selection: Selection | null;
  /** Under the mouse now, each from its own hook. */
  pointing: { other: OtherHumansHover | null; shelter: ShelterHover | null; land: HoverPoint | null };
  /** Whoever the follow-a-day trial follows. */
  followed: Person | null;
  /** Someone in frame at street zoom (hooks/useFeaturedPerson.ts). */
  inFrame: Person | null;
}

/** The cards in the column, top to bottom, then what the rest of the page asks about them. */
export interface CardColumn {
  /** Touch screens: the dwelling or site tapped, above its place's card. */
  tapped: Mark | null;
  /** The clicked spot's card: the person's if one was clicked, else the place's. */
  open: Selection | null;
  /** The dwelling or site under the mouse. */
  pointed: PointedMark | null;
  /** The person shown without a click. */
  featured: Person | null;
  /** The land under the mouse, when its card shows. */
  land: HoverPoint | null;

  /** A card is up that the notes and the land's card give way to, and that a phone puts in a sheet. */
  busy: boolean;
  /** A person is open, or waits for Grid mode to end. */
  personOpen: boolean;
  /** A day is being followed: its caption takes the column's place on a small screen. */
  following: boolean;
  /** The land pointed at, its card shown or not: "How we know this" is about the last one. */
  spot: HoverPoint | null;
  /** For components/ui/PhoneSheet.tsx: which card is open, and whether it needs more than its first lines. */
  sheet: { card: string | null; tall: boolean };
}

export function cardColumn({ time, peopleView, size, selection, pointing, followed, inFrame }: ColumnInput): CardColumn {
  /** `at`, unless it is in the corner the card opens in. */
  const clear = <T extends { x: number; y: number }>(at: T | null): T | null =>
    at && size && at.x < CARD_CORNER.width && at.y > size.height - CARD_CORNER.height - TIME_BAR_ROOM_PX ? null : at;

  // A site or band beats a dwelling, and either beats the land under it.
  const other = clear(pointing.other);
  const shelter = other ? null : clear(pointing.shelter);
  const pointed: PointedMark | null = other ? { kind: 'other', hover: other } : shelter ? { kind: 'shelter', hover: shelter } : null;
  const spot = pointed ? null : clear(pointing.land);

  const open = peopleView ? selection : null;
  // No one is featured while something is selected, even in Grid mode, which does not show it.
  const featured = selection ? null : (followed ?? inFrame);
  const busy = open !== null || featured !== null;
  const tapped = selection?.mark?.year === Math.round(time) ? selection.mark : null;
  const personOpen = !!selection?.person;

  return {
    tapped,
    open,
    pointed,
    featured,
    land: busy ? null : spot,
    busy,
    personOpen,
    following: followed !== null,
    spot,
    sheet: {
      card: open && `${open.place.join()}${open.person ? ' person' : ''}`,
      tall: personOpen || tapped !== null,
    },
  };
}
