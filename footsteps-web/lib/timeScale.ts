// Position and year, the one home for the time bar (components/ui/TimeBar.tsx) and the `?bar=old` navigator: the log
// scale, snapping to moments, key moves, what the slider tells a screen reader, typed years and drags.
//
// The time is a continuous year in [TIME_MIN, TIME_MAX], negative = BCE. Dragging and sliding leave it fractional and the
// labels round it (lib/estimate.ts). Year 0 is one of HYDE's data years and reads "1 CE": the calendar has no year zero.
// Both scales are fixed at runtime: log of years ago, so the deep past is compressed and recent history roomy.
import { NOW } from './constants';
import { spokenTime } from './estimate';
import { momentAt, MOMENTS, type Moment } from './moments';
import { TIME_MAX, TIME_MIN, clampTime } from './time';

export interface TimeScale {
  /** Position of a time, 0 (oldest) to 1 (latest). */
  posAt(time: number): number;
  /** The year at any position, past the ends too (the old navigator's window reaches beyond them). */
  yearAt(pos: number): number;
  /** The year at a position, held to the range. */
  timeAt(pos: number): number;
  /** Years per whole width at `time` (the local slope dt/dpos). */
  yearsPerPos(time: number): number;
}

/** `offset` is added to years ago: larger keeps recent centuries from taking most of the track. */
export function logScale(offset: number): TimeScale {
  const lg = (time: number) => Math.log(NOW - time + offset);
  const lgMin = lg(TIME_MAX); // right end
  const span = lg(TIME_MIN) - lgMin;
  const yearAt = (pos: number) => NOW + offset - Math.exp(lgMin + (1 - pos) * span);
  return {
    posAt: (time) => 1 - (lg(clampTime(time)) - lgMin) / span,
    yearAt,
    timeAt: (pos) => clampTime(yearAt(Math.min(1, Math.max(0, pos)))),
    yearsPerPos: (time) => (NOW - clampTime(time) + offset) * span,
  };
}

/** The time bar's one track. */
export const BAR_SCALE = logScale(400);
/** The old navigator's overview strip, which gives recent centuries more room. */
export const OVERVIEW_SCALE = logScale(30);
export const { posAt, timeAt, yearsPerPos } = BAR_SCALE;

/** How near a moment's marker a pointer must be to mean it, px. A finger is blunter than a mouse. */
export const MOMENT_SNAP_PX = { mouse: 7, touch: 11 };
/** How far a press on a moment may wander and still be a tap, px (touch: Android's 8 dp touch slop). */
export const MOMENT_HOLD_PX = { mouse: 3, touch: 8 };
/** Pressing this close to the needle grabs it without jumping, px. */
export const NEEDLE_GRAB_PX = 16;
const pointerKind = (pointerType: string) => (pointerType === 'mouse' ? 'mouse' : 'touch');

/** The nearest moment whose marker is within reach of `px` on a track `width` wide. */
export function momentNear(scale: TimeScale, px: number, width: number, pointerType: string): Moment | null {
  let best: Moment | null = null;
  let bestD = MOMENT_SNAP_PX[pointerKind(pointerType)];
  for (const m of MOMENTS) {
    const d = Math.abs(scale.posAt(m.year) * width - px);
    if (d < bestD) {
      best = m;
      bestD = d;
    }
  }
  return best;
}

/**
 * Where a press at `px` puts the time, and how far it may wander before it counts as a drag (`hold`, above 0 only on a
 * moment, so a finger's wobble does not slide off it). With a `needle`, a press near it grabs it where it stands, unless a
 * moment's marker beside it is nearer the pointer: that marker was meant.
 */
export function pressAt(
  scale: TimeScale,
  px: number,
  width: number,
  pointerType: string,
  needle: number | null = null,
): { time: number; hold: number } {
  const off = (time: number) => Math.abs(scale.posAt(time) * width - px);
  const moment = momentNear(scale, px, width, pointerType);
  const hold = MOMENT_HOLD_PX[pointerKind(pointerType)];
  if (needle !== null && off(needle) <= NEEDLE_GRAB_PX && !(moment && off(moment.year) < off(needle))) {
    const onItsMoment = !!momentAt(needle) && off(needle) < MOMENT_SNAP_PX[pointerKind(pointerType)];
    return { time: needle, hold: onItsMoment ? hold : 0 };
  }
  if (moment) return { time: clampTime(moment.year), hold };
  return { time: scale.timeAt(px / width), hold: 0 };
}

/** Whether a pointer now at `x`, pressed at `downX`, has still not left the moment it landed on. */
export const stillHeld = (downX: number, x: number, hold: number) => hold > 0 && Math.abs(x - downX) <= hold;

/** A round step (1, 2 or 5 x 10^k years) at least `raw`, and never under a year. */
export function niceStep(raw: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(1, raw)));
  for (const m of [1, 2, 5]) if (m * p >= raw) return m * p;
  return 10 * p;
}

/** Arrow-key step near `time` on the bar: about 0.25% of it, rounded; `big` is 10x. */
export function keyStep(time: number, big: boolean): number {
  return niceStep(yearsPerPos(time) * 0.0025) * (big ? 10 : 1);
}

/** The next multiple of `step` years from `time` in `dir`. */
export function stepBy(time: number, dir: 1 | -1, step: number): number {
  const k = time / step;
  const next = dir > 0 ? Math.floor(k + 1e-9) + 1 : Math.ceil(k - 1e-9) - 1;
  return clampTime(next * step);
}

/** The bar's next round year from `time` in `dir`. */
export function stepTime(time: number, dir: 1 | -1, big: boolean): number {
  // Take the step from the side we are moving into, so steps stay even across scale changes.
  return stepBy(time, dir, keyStep(dir > 0 ? time : time - 1, big));
}

type Modifiers = { altKey: boolean; ctrlKey: boolean; metaKey: boolean };
/** A key with Alt, Ctrl or Cmd is the browser's (Back, zoom), not the slider's. */
export const isShortcut = (e: Modifiers) => e.altKey || e.ctrlKey || e.metaKey;

/** Where a slider key takes the time, or null when the key is not one of the slider's. `step` is how far arrows go. */
export function keyTime(
  e: Modifiers & { key: string; shiftKey: boolean },
  time: number,
  step: (time: number, dir: 1 | -1, big: boolean) => number = stepTime,
): number | null {
  if (isShortcut(e)) return null;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') return step(time, -1, e.shiftKey);
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') return step(time, 1, e.shiftKey);
  if (e.key === 'PageDown') return step(time, -1, true);
  if (e.key === 'PageUp') return step(time, 1, true);
  if (e.key === 'Home') return TIME_MIN;
  if (e.key === 'End') return TIME_MAX;
  return null;
}

/** What a time slider tells a screen reader: its name, limits and the year in words. */
export function sliderAria(time: number) {
  return {
    'aria-label': 'Time',
    'aria-valuemin': TIME_MIN,
    'aria-valuemax': TIME_MAX,
    'aria-valuenow': Math.round(time),
    'aria-valuetext': spokenTime(time),
  };
}

/**
 * A typed year to a slider year, or null. Accepts "1347", "1347 CE", "AD 800",
 * "-500", "500 BC", "10,000 BCE", "12k BCE", "12000 years ago", "50 ka".
 */
export function parseYear(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/,/g, '').replace(/\s+/g, ' ');
  const m = s.match(/^(ad |ce )?(-)?(\d+(?:\.\d+)?)\s*(k|ka)?\s*(bce|bc|ce|ad|years ago|yrs ago|ago|ya)?$/);
  if (!m) return null;
  const [, pre, minus, num, kilo, suffix] = m;
  let n = Number(num) * (kilo ? 1000 : 1);
  if (!Number.isFinite(n)) return null;
  const ago = suffix === 'years ago' || suffix === 'yrs ago' || suffix === 'ago' || suffix === 'ya' || kilo === 'ka';
  let year: number;
  if (ago) {
    if (pre || minus) return null;
    year = NOW - n;
  } else {
    const bce = suffix === 'bce' || suffix === 'bc';
    if (bce && (pre || minus)) return null;
    if (minus) n = -n;
    year = bce ? -n : n;
  }
  return clampTime(Math.round(year));
}

/**
 * A drag along the bar. On the bar the needle stays under the finger (rough seek).
 * Sliding the finger up or down off the bar, while still dragging, slows the needle
 * to a fixed fraction of the finger: a visible, chosen mode rather than one guessed
 * from speed. Back on the bar, the needle eases back under the finger as it moves.
 */
export type Drag = { pos: number; x: number; gain: number; hold: number };

/** Speed levels by distance (px) off the bar: 1:1 on it, then 1/4, then 1/16. */
export const SCRUB_LEVELS = [
  { from: 0, gain: 1, label: '' },
  { from: 40, gain: 1 / 4, label: '¼ speed' },
  { from: 110, gain: 1 / 16, label: '1/16 speed' },
] as const;

export function scrubLevel(offBar: number) {
  let level: (typeof SCRUB_LEVELS)[number] = SCRUB_LEVELS[0];
  for (const l of SCRUB_LEVELS) if (offBar >= l.from) level = l;
  return level;
}

/** `hold`: from `pressAt`, how far the pointer may wander before the needle moves. */
export function dragStart(time: number, x: number, hold = 0): Drag {
  return { pos: posAt(time), x, gain: 1, hold };
}

/**
 * Next drag state for the pointer at `x` (px), `offBar` px above or below the bar;
 * `fingerPos` is the finger's x on the bar (0..1).
 */
export function dragMove(d: Drag, x: number, offBar: number, width: number, fingerPos: number): Drag {
  if (stillHeld(d.x, x, d.hold)) return d;
  const dx = x - d.x;
  const { gain } = scrubLevel(offBar);
  let pos = d.pos + (dx / Math.max(1, width)) * gain;
  if (gain === 1) {
    // Ease back under the finger over ~60px of movement (no jump after fine work).
    pos += (fingerPos - pos) * Math.min(1, Math.abs(dx) / 60);
  }
  return { pos: Math.min(1, Math.max(0, pos)), x, gain, hold: 0 };
}

/** Wheel/trackpad nudge, as a fraction of the bar per pixel of scroll. */
export const WHEEL_GAIN = 0.12;

/** The few labels under the bar. */
export const BAR_LABELS: { time: number; text: string }[] = [
  { time: -100000, text: '100k BCE' },
  { time: -50000, text: '50k' },
  { time: -20000, text: '20k' },
  { time: -10000, text: '10k' },
  { time: 0, text: '0' },
  { time: 1000, text: '1000' },
  { time: TIME_MAX, text: 'Today' },
].filter((l) => l.time >= TIME_MIN && l.time <= TIME_MAX);
