// How far between two data years the map draws. The one owner of that rule, for everything that morphs or fades between a pair of
// data years (the groups, useUnitMorph.ts; the fires, usePresenceLayers.ts). It was written in both, so a fix had to be too (bb4daa21).
//
// The pair on screen is in one of three states:
//   none                      time passes straight through: nothing drawn, so nothing animated
//   held for the time asked   `fresh`: drawn at the time
//   held from another time    the pair for the time is still loading: drawn at its nearer end, then glides on once that one is in
import { bracket, clampTime, shareBetween } from '@/lib/time';
import useCatchUp from './useCatchUp';

export type HeldPair = {
  y0: number;
  y1: number;
  /** The years that can be drawn, when not the whole pair: one end alone, at a data year whose neighbour is not loaded. */
  ends?: readonly [number, number];
};

export default function usePairProgress(held: HeldPair | null, time: number): {
  /** 0 at `held.y0`, 1 at `held.y1`. */
  progress: number;
  /** `held` is the pair for `time`, and what `time` needs of it is in. */
  fresh: boolean;
} {
  const wanted = bracket(time);
  const [first, last] = held?.ends ?? [held?.y0 ?? 0, held?.y1 ?? 0];
  const at = clampTime(time);
  const fresh = !!held && held.y0 === wanted.y0 && held.y1 === wanted.y1 && at >= first && at <= last;
  const drawn = useCatchUp(held ? Math.min(last, Math.max(first, time)) : time, held ? held.y1 - held.y0 : Infinity);
  return { progress: held ? shareBetween(held.y0, held.y1, drawn) : 0, fresh };
}
