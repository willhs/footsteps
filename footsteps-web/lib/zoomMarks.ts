// Zooming in on a mark keeps that mark still on the screen. A pointer is a few pixels off the fire it means, and eight zoom levels
// make a few pixels a thousand: without this the camp at the end of the zoom was off the screen, and had to be hunted for.
// lib/groundController.ts zooms about the mark this finds; hooks/useZoomMarks.ts says what is drawn. Pure: no React, no layers.

type Pos = [number, number];
type Place = [number, number];

/** Marks as drawn: `count` of them, `place(i)` where mark i stands now, `shown(i)` whether it is drawn. `at` holds the places (lon, lat
 * pairs) before the marks slide, at most SLIDE_DEG from where they are drawn, to pass over the far ones quickly. */
export type MarkSet = { count: number; at: ArrayLike<number>; place: (i: number) => Place; shown: (i: number) => boolean };

/** What the search needs of a viewport. */
type Screen = { project: (place: number[]) => number[]; unproject: (pos: number[]) => number[] };

/** A mark this near the pointer is the one meant, CSS pixels: a mark is drawn about 10 px in radius (hooks/peopleView.ts `halo`). */
export const REACH_PX = 24;
/** How far a held mark may move on the screen between two zoom steps (it slides onto its group, and to its river's bank), CSS pixels. */
export const HOLD_PX = 8;
/** The pointer still means the held mark until it has moved this far, CSS pixels. */
export const POINTER_STILL_PX = 4;
/** The furthest a mark slides: across its 5′ cell, or to a river's bank (lib/campSiting.ts RIVER_REACH_M), with room to spare. */
export const SLIDE_DEG = 0.15;
/** Past this zoom the camp is people and homes, and the zoom is about whatever the pointer is on. */
export const MARKS_UNTIL_ZOOM = 14;

/** The drawn mark nearest `pos` within `reach` pixels, or null. */
export function nearestMark(sets: readonly MarkSet[], screen: Screen, pos: Pos, reach: number): Place | null {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => screen.unproject([pos[0] + x * reach, pos[1] + y * reach]));
  const lons = corners.map(([lon]) => lon);
  const lats = corners.map(([, lat]) => lat);
  const slideLon = SLIDE_DEG / Math.max(0.1, Math.cos((lats[0] * Math.PI) / 180)); // a slide in km spans more degrees near the poles
  const [west, east] = [Math.min(...lons) - slideLon, Math.max(...lons) + slideLon];
  const [south, north] = [Math.min(...lats) - SLIDE_DEG, Math.max(...lats) + SLIDE_DEG];
  let best: Place | null = null;
  let bestPx = reach;
  for (const { count, at, place, shown } of sets) {
    for (let i = 0; i < count; i++) {
      const lon = at[i * 2];
      const lat = at[i * 2 + 1];
      if (!(lon >= west && lon <= east && lat >= south && lat <= north) || !shown(i)) continue;
      const drawn = place(i);
      const [x, y] = screen.project(drawn);
      const px = Math.hypot(x - pos[0], y - pos[1]);
      if (px <= bestPx) {
        best = drawn;
        bestPx = px;
      }
    }
  }
  return best;
}

/** Which mark a run of zoom steps is about. The first step takes the mark nearest the pointer; the next ones keep it, so a new mark
 * that appears nearer on the way in does not take over, until the pointer moves away. */
export class ZoomTarget {
  private held: { mark: Place; pointer: Pos } | null = null;

  constructor(private readonly marks: () => readonly MarkSet[]) {}

  find(screen: Screen, pointer: Pos): Place | null {
    const sets = this.marks();
    const { held } = this;
    let mark: Place | null = null;
    if (held && Math.hypot(pointer[0] - held.pointer[0], pointer[1] - held.pointer[1]) <= POINTER_STILL_PX) {
      const [x, y] = screen.project(held.mark);
      if (Math.hypot(x - pointer[0], y - pointer[1]) <= REACH_PX + HOLD_PX) mark = nearestMark(sets, screen, [x, y], HOLD_PX);
    }
    mark ??= nearestMark(sets, screen, pointer, REACH_PX);
    this.held = mark && { mark, pointer };
    return mark;
  }
}
