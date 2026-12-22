// Follow their day (`?follow=1`, docs/ops/close-up-alive.md): one person's day (lib/routine.ts), played from waking to sleep in about a
// minute. The pattern is modelled and this person's day IMAGINED, as the routine says; nothing new is claimed here.
//
// The shape: a day is a list of `Beat`s that join end to end, each a stretch of the day with its own playing time. A fixed speed-up will
// not do: at one speed that shows a day in a minute, a 3 km walk would cross the screen in two seconds. `hourAt` is the only clock, so the
// hour never jumps or runs back.
import { WALK_MS, type DayPlan } from './routine';
import { clamp } from './math';

export type Scene = 'waking' | 'home' | 'out' | 'there' | 'back' | 'play' | 'evening' | 'asleep';

export type Beat = {
  scene: Scene;
  /** Local sun hours, in the plan's own frame (`wake` up to `wake` + 24). */
  from: number;
  to: number;
  /** Playing time. */
  seconds: number;
};

/** Before waking and after bedtime, hours: the camp asleep, the fires low. */
const MARGIN_H = 0.4;
/** The evening starts this long before bed, hours, where the day leaves room for it. */
const EVENING_H = 2.5;
/** Playing times, seconds. A walk takes longer the further it is, so the ground never rushes by. */
const SECONDS = { waking: 4, home: 7, there: 9, play: 16, evening: 11, asleep: 5 } as const;
const WALK_SECONDS = { least: 5, most: 18, perKm: 4.5 } as const;
/** A stretch shorter than this is not worth stopping for, hours. */
const SHORT_H = 0.05;

const walkSeconds = (metres: number) => clamp((metres / 1000) * WALK_SECONDS.perKm, WALK_SECONDS.least, WALK_SECONDS.most);

/** The day as beats, joined end to end from just before waking to just after bedtime. */
export function dayBeats(plan: DayPlan): Beat[] {
  const { wake, bed, away } = plan;
  const evening = Math.max(away ? plan.to : wake, bed - EVENING_H);
  const beats: Beat[] = [];
  let at = wake - MARGIN_H;
  const until = (scene: Scene, to: number, seconds: number) => {
    if (to - at < SHORT_H) return; // the next beat starts from here, so nothing is skipped
    beats.push({ scene, from: at, to, seconds });
    at = to;
  };
  until('waking', wake + MARGIN_H / 2, SECONDS.waking);
  if (away) {
    until('home', plan.from, SECONDS.home);
    if (away.kind === 'play') until('play', plan.to, SECONDS.play);
    else {
      const walk = away.dist / WALK_MS / 3600;
      until('out', plan.from + walk, walkSeconds(away.dist));
      until('there', plan.to - walk, SECONDS.there);
      until('back', plan.to, walkSeconds(away.dist));
    }
  }
  until('home', evening, away ? SECONDS.home : SECONDS.play);
  until('evening', bed, SECONDS.evening);
  until('asleep', bed + MARGIN_H, SECONDS.asleep);
  return beats;
}

export const playSeconds = (beats: readonly Beat[]): number => beats.reduce((sum, b) => sum + b.seconds, 0);

/** The beat playing after `elapsed` seconds and the hour of the day (in the plan's frame), held at the last moment once over. */
export function momentAt(beats: readonly Beat[], elapsed: number): { beat: Beat; hour: number } {
  let left = Math.max(0, elapsed);
  for (const beat of beats) {
    if (left < beat.seconds) return { beat, hour: beat.from + ((beat.to - beat.from) * left) / beat.seconds };
    left -= beat.seconds;
  }
  const beat = beats[beats.length - 1];
  return { beat, hour: beat.to };
}

/** The camera's zoom at home, and the widest it goes on a long walk. */
export const HOME_ZOOM = 17.7;
const FAR_ZOOM = 14.6;
/** On a walk the ground passes at about this many pixels a second, whatever the distance. */
const PASSING_PX_S = 170;
/** Metres per pixel at zoom 0 on the equator (512 px world). */
const M_PER_PX_Z0 = 78_271.5;

/** The zoom for a beat: near at home, wider on a walk the faster its ground passes. */
export function beatZoom(beat: Beat, plan: DayPlan, lat: number): number {
  if (beat.scene !== 'out' && beat.scene !== 'back') return beat.scene === 'there' || beat.scene === 'play' ? HOME_ZOOM - 0.5 : HOME_ZOOM;
  const metresPerSecond = plan.away?.kind === 'trip' ? plan.away.dist / beat.seconds : 0;
  if (!metresPerSecond) return HOME_ZOOM;
  const metresPerPixel = metresPerSecond / PASSING_PX_S;
  return clamp(Math.log2((M_PER_PX_Z0 * Math.cos((lat * Math.PI) / 180)) / metresPerPixel), FAR_ZOOM, HOME_ZOOM);
}

/** How far through the day the playing is, 0 to 1. */
export const progressAt = (beats: readonly Beat[], elapsed: number): number => clamp(elapsed / playSeconds(beats), 0, 1);
