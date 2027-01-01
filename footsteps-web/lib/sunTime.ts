// Local sun time: what a sundial would read at a longitude right now (mean solar
// time, UTC + 4 minutes per degree east). The year on the slider has no date or
// hour, so close in the map runs on today's clock: people move in real time and
// this says what time of day it is where you are looking. Within ~16 minutes of a
// true sundial (the equation of time is ignored).

import { clamp } from './math';

/** Hours past local midnight, 0 to 24. */
export function sunHours(lon: number, now: Date): number {
  const utc = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  return (((utc + lon / 15) % 24) + 24) % 24;
}

/** Local sun hour (0 to 24) at a longitude at a sun-clock instant (ms since the epoch): the clock people's days run on.
 * `sunHours` reads the same clock from a Date, to the whole second. */
export function localHourAt(ms: number, lon: number): number {
  return ((((ms / 3_600_000) % 24) + lon / 15) % 24 + 24) % 24;
}

export type SunPosition ={ longitude: number; declination: number };

/** Mean solar position: deliberately omits equation of time, like sunHours.
 * Declination uses NOAA's annual Fourier approximation (radians, day of year):
 * https://www.gml.noaa.gov/grad/solcalc/solareqns.PDF */
export function sunPosition(now: Date): SunPosition {
  const day = (now.getTime() - Date.UTC(now.getUTCFullYear(), 0, 1)) / 86400000;
  const leap = new Date(Date.UTC(now.getUTCFullYear(), 1, 29)).getUTCMonth() === 1;
  const gamma = 2 * Math.PI * (day - 0.5) / (leap ? 366 : 365);
  const declination = 0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
    - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
    - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma);
  return { longitude: 180 - sunHours(0, now) * 15, declination: declination * 180 / Math.PI };
}

/** Sine of the solar altitude: zero is the geometric terminator. */
export function solarAltitude(lon: number, lat: number, sun: SunPosition): number {
  const rad = Math.PI / 180;
  return Math.sin(lat * rad) * Math.sin(sun.declination * rad)
    + Math.cos(lat * rad) * Math.cos(sun.declination * rad) * Math.cos((lon - sun.longitude) * rad);
}

/** Hours between sunrise and sunset at a latitude, for a solar declination in degrees (0 to 24;
 * 0 in polar night, 24 in midnight sun). Geometric: no refraction, upper limb or twilight. */
export function dayLengthHours(lat: number, declination: number): number {
  const rad = Math.PI / 180;
  const c = -Math.tan(lat * rad) * Math.tan(declination * rad);
  return c >= 1 ? 0 : c <= -1 ? 24 : (24 / Math.PI) * Math.acos(c);
}

/** The day lengths people keep, hours: very long and very short days are held to these, because people in the polar zones keep a clock the sun
 * does not give them. */
export const KEPT_DAY_HOURS = { min: 8, max: 16 } as const;

/** The local sun hour of the sunrise people keep their day by (lib/routine.ts waking, lib/hearths.ts rekindling; `FIRE_GLSL` has a twin). */
export function keptSunrise(lat: number, declination: number): number {
  return 12 - clamp(dayLengthHours(lat, declination), KEPT_DAY_HOURS.min, KEPT_DAY_HOURS.max) / 2;
}
