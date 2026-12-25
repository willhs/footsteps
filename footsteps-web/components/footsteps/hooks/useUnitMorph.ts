// Continuous time: units are one morph between the data years either side of `time`. This loads that pair for the region on
// screen (the view's own groups first), builds the next pair ahead of the scrub, and says how far along the drawn time is.
import { useEffect, useRef, useState } from 'react';
import { PEOPLE_YEARS } from '@/lib/constants';
import { bracket } from '@/lib/time';
import { afterFirstView } from '@/lib/firstLoadMarks';
import type { MorphScene } from '../layers/groupsInView';
import { loadGrid, loadUnitMorph, loadViewMorph, prefetchUnitMorph, prefetchViewMorph } from './gridLoader';
import type { Region } from './unitRegion';
import useCatchUp from './useCatchUp';

/** The data-year pair next to (y0, y1) on the `heading` side, or null at either end of PEOPLE_YEARS. */
export function neighbourPair(y0: number, y1: number, heading: 1 | -1): [number, number] | null {
  const i = PEOPLE_YEARS.indexOf(heading > 0 ? y1 : y0);
  const j = i + heading;
  if (i < 0 || j < 0 || j >= PEOPLE_YEARS.length) return null;
  return heading > 0 ? [PEOPLE_YEARS[i], PEOPLE_YEARS[j]] : [PEOPLE_YEARS[j], PEOPLE_YEARS[i]];
}

export default function useUnitMorph({ wanted, time, region }: { wanted: boolean; time: number; region: Region }): {
  /** The pair last built: while the next one builds, still the old one. Null when not wanted or not yet built. */
  scene: MorphScene | null;
  /** 0 at `scene.y0`, 1 at `scene.y1`. */
  progress: number;
  /** The data years either side of `time`. */
  years: [number, number];
  /** `scene` is the pair and region asked for. */
  built: boolean;
} {
  const { y0, y1 } = bracket(time);
  const [scene, setScene] = useState<MorphScene | null>(null);
  // Which way time last moved (1 later, -1 earlier): the pair ahead is built before the scrub reaches it.
  const heading = useRef<1 | -1>(1);
  const lastTime = useRef(time);
  if (time !== lastTime.current) {
    heading.current = time > lastTime.current ? 1 : -1;
    lastTime.current = time;
  }
  useEffect(() => {
    if (!wanted) {
      setScene(null);
      return;
    }
    let live = true;
    let whole = false;
    // First the view's own groups (a first load, or a year not built yet), then the ordinary morph from the whole years.
    const first = loadViewMorph(y0, y1, region);
    first
      ?.then((view) => {
        if (live && !whole) setScene({ y0, y1, region, ...view });
      })
      .catch((error) => console.warn('[grid] failed to build the view', y0, y1, error));
    // The next pair's view too, in the view worker: the scrub's first sight of that pair. Asked once this one is in and the
    // first view is complete, so its year's images (about 2 MB) do not share the line with the ones the screen is waiting for.
    const ahead = neighbourPair(y0, y1, heading.current);
    const prefetch = () => void afterFirstView().then(() => {
      if (live && ahead) prefetchViewMorph(ahead[0], ahead[1], region);
    });
    if (first) void first.then(prefetch, prefetch);
    else prefetch();
    Promise.all([loadUnitMorph(y0, y1, region), loadGrid(y0), loadGrid(y1)])
      .then(([data, from, to]) => {
        whole = true;
        if (!live) return;
        setScene({ y0, y1, region, data, citiesFrom: from.cities ?? [], citiesTo: to.cities ?? [] });
        // Then the next pair the way time is moving, so the scrub crosses into it without a wait.
        const next = neighbourPair(y0, y1, heading.current);
        if (next) prefetchUnitMorph(next[0], next[1], region);
      })
      .catch((error) => console.warn('[grid] failed to morph', y0, y1, error));
    return () => {
      live = false;
    };
  }, [wanted, y0, y1, region]);
  // While the next pair builds, hold the old morph at its nearer end. The drawn time then glides from that end to `time`
  // once the pair lands (useCatchUp), instead of snapping across the gap the wait left.
  const fresh = !!scene && scene.y0 === y0 && scene.y1 === y1;
  const target = scene && !fresh ? Math.min(scene.y1, Math.max(scene.y0, time)) : time;
  // With no morph on screen nothing draws the glide, so the time passes straight through (no re-render every frame).
  const drawn = useCatchUp(target, scene ? scene.y1 - scene.y0 : Infinity);
  const progress = scene && scene.y1 > scene.y0 ? Math.min(1, Math.max(0, (drawn - scene.y0) / (scene.y1 - scene.y0))) : 0;
  return { scene, progress, years: [y0, y1], built: fresh && scene.region === region };
}
