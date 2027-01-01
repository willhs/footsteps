import { flags } from '@/lib/flags';
// The clock the sun-time features run on: the real time, unless the URL bends it for checking.
//   ?utc=6.5   start at 06:30 UTC (today's date) instead of now
//   ?warp=60   run this many times faster than real time (60: a day in 24 minutes)
// The stats panel's sun time, the night shading and the daily routine (lib/routine.ts) all read it,
// so a bent clock shows the same hour everywhere. Without either parameter it is `Date.now()`.
//
// The time-of-day dial (components/ui/TimeOfDayDial.tsx) sets it too: `setSolarClockAt` stops the clock at
// the dial's instant and tells every listener (`onSolarClockChange`), so the map redraws as the dial turns.

import { STILL_DAY_UTC_MS } from './still';
import { wrapHour } from './timeOfDay';

/** The fastest `?warp=`: a day a second. Far faster runs past the last date a browser holds, and the map goes black. */
const MAX_WARP = 86_400;

/** `?utc=` (folded into a day) and `?warp=` (held to MAX_WARP), each null when it is missing or not a usable number. */
export function clockIn(params: ReturnType<typeof flags>): { utc: number | null; warp: number | null } {
  const number = (raw: string | null) => {
    const n = raw === null || raw.trim() === '' ? NaN : Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const utc = number(params.value('utc'));
  const warp = number(params.value('warp'));
  return { utc: utc === null ? null : wrapHour(utc), warp: warp === null || warp <= 0 ? null : Math.min(warp, MAX_WARP) };
}

type Bend = { start: number; realStart: number; warp: number };
let bend: Bend | null = null;
let configuredFor: string | ReturnType<typeof flags> | null = null;

/** Read `?utc=` and `?warp=` from a query string. Safe to call again with the same string (the clock
 * keeps running); a different string restarts it. */
export function configureSolarClock(search?: string): void {
  const key = search ?? flags();
  if (configuredFor === key) return;
  configuredFor = key;
  const { utc, warp } = clockIn(flags(search));
  if (flags(search).enabled('still')) {
    // ?still=1 (lib/still.ts): a stopped clock on one fixed day, at ?utc= hours (default noon).
    bend = { start: STILL_DAY_UTC_MS + (utc ?? 12) * 3_600_000, realStart: Date.now(), warp: 0 };
    return;
  }
  if (utc === null && warp === null) {
    bend = null;
    return;
  }
  const real = Date.now();
  const midnight = real - (real % 86_400_000);
  bend = { start: utc === null ? real : midnight + utc * 3_600_000, realStart: real, warp: warp ?? 1 };
}

/** Whether the URL bent the clock so it moves (the page then redraws the sun time every second). A still clock does not move. */
export const solarClockBent = () => bend !== null && bend.warp !== 0;

/** The clock now, in milliseconds since the epoch. */
export function solarNowMs(): number {
  if (!bend) return Date.now();
  return bend.start + (Date.now() - bend.realStart) * bend.warp;
}

// --- the time-of-day dial ---------------------------------------------------------------------------

type Listener = () => void;
const listeners = new Set<Listener>();

/** Call `listener` whenever the dial moves the clock. Returns the unsubscribe. */
export function onSolarClockChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Stop the clock at `ms` (the time-of-day dial), replacing any bend the URL made, and tell the listeners. */
export function setSolarClockAt(ms: number): void {
  if (bend && bend.warp === 0 && bend.start === ms) return;
  bend = { start: ms, realStart: Date.now(), warp: 0 };
  for (const listener of listeners) listener();
}

/** The same without telling anyone: for each frame of a day being played (hooks/useFollowDay.ts), which only the shaders need. */
export function slideSolarClockTo(ms: number): void {
  bend = { start: ms, realStart: Date.now(), warp: 0 };
}

/** Forget the bend (tests). */
export function resetSolarClock(): void {
  bend = null;
  configuredFor = null;
}
