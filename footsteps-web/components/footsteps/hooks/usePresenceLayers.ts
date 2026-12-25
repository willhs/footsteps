'use client';

import { flags } from '@/lib/flags';

// Firelight: people far out drawn as flickering fire sprites (FireLayer),
// in place of the per-cell density glow.
import { useEffect, useMemo, useState } from 'react';
import type { LayersList } from '@deck.gl/core';
import { bracket, drawnYears } from '@/lib/time';
import useCatchUp from './useCatchUp';
import { linearOpacity } from '@/lib/linearOpacity';
import { afterFirstView } from '@/lib/firstLoadMarks';

import { PEOPLE_YEARS, TARGET_YEARS } from '@/lib/constants';
import { loadGridData, loadGridOnly } from './gridLoader';
import FireLayer, { buildFireMarks, fireData, fireVisibleFraction } from '../layers/FireLayer';
import { loadPastWater, pastWaterWetAt, type PastWaterLayers } from '@/lib/pastWater';

/** The data years on screen and their marks. A side may be missing only while its year has no share of the picture (at a data
 * year the other one does not show, and is not waited for). */
type Pair = { y0: number; y1: number; a: Built | null; b: Built | null };

/** How bright the fires stay while the year pair on screen is held from another time (the pair for `time` still building). */
const WAITING_DIM = 0.4;
/** The dim's time constant: a wait under about a tenth of a second barely shows. */
const DIM_TAU_MS = 250;

// Fire marks per data year, kept compact (positions, radius, rank) so every
// year can stay in memory and scrubbing never waits once they are warm.
type Built = { year: number; data: ReturnType<typeof fireData> };
const built = new Map<number, Built>();
const inFlight = new Map<number, Promise<Built>>();
const deviceMemory = typeof navigator !== 'undefined' ? (navigator as { deviceMemory?: number }).deviceMemory : undefined;
/** ~2.4 MB per year: 31 years on a roomy device, a dozen on a small one. The warm-up
 * picks the ones nearest the current time, so it never holds all of PEOPLE_YEARS. */
const MAX_BUILT = deviceMemory !== undefined && deviceMemory < 8 ? 12 : TARGET_YEARS.length;

/** `background`: the warm-up asks for the grid alone, so the one grid worker does not also build the year's settlement units
 * (about a second a year) for years nobody is looking at. A year on screen still starts its full request. */
function marksFor(year: number, background = false): Promise<Built> {
  const hit = built.get(year);
  if (hit) {
    built.delete(year);
    built.set(year, hit);
    return Promise.resolve(hit);
  }
  const pending = inFlight.get(year);
  if (pending) return pending;
  // The grid alone (not the units): the firelight draws before the settlement model is built.
  // Past water (on unless `?pastwater=0`): no fire on a lake; a failed load draws the marks as without it.
  const water: Promise<PastWaterLayers | null> = typeof window !== 'undefined' && flags().enabled('pastwater')
    ? loadPastWater().catch(() => null)
    : Promise.resolve(null);
  const p = Promise.all([background ? loadGridOnly(year) : loadGridData(year), water])
    .then(([grid, lakes]) => {
      const b = { year, data: fireData(buildFireMarks(year, grid, undefined, pastWaterWetAt(lakes, year))) };
      built.set(year, b);
      if (built.size > MAX_BUILT) built.delete(built.keys().next().value!);
      return b;
    })
    .finally(() => inFlight.delete(year));
  inFlight.set(year, p);
  return p;
}

// Background warm-up: build the years nearest the current time one at a time (grid only), yielding between years so
// on-demand loads go first. Only the nearest few: the warm-up used to take every year (28 further years, 67 MiB and a busy
// worker for two minutes on a default visit, docs/ops/first-load.md), and it follows the slider, so scrubbing steps
// land on warm years without a visitor who never scrubs paying for the rest.
/** Years kept warm round the current time, counting the pair on screen: about 1 MiB of image each. */
const WARM_YEARS = 6;
// A year that fails to load is left out from then on: asking again at once got the same answer about ten times a second
// for as long as the page was open (humans_1950.webp, 404 at the edge on 2026-11-29). Going to that year still asks for it.
const warmFailed = new Set<number>();
let warmCenter = 0;
let warming = false;
function warm(center: number) {
  warmCenter = center;
  if (warming) return;
  warming = true;
  const step = () => {
    const next = [...PEOPLE_YEARS]
      .sort((a, b) => Math.abs(a - warmCenter) - Math.abs(b - warmCenter))
      .slice(0, Math.min(WARM_YEARS, MAX_BUILT))
      .find((y) => !built.has(y) && !warmFailed.has(y));
    if (next === undefined || inFlight.size > 0) {
      warming = next !== undefined;
      if (warming) setTimeout(step, 300);
      return;
    }
    marksFor(next, true)
      .catch(() => warmFailed.add(next))
      .finally(() => setTimeout(step, 150));
  };
  setTimeout(step, 500);
}

type View = { longitude: number; latitude: number; zoom: number };

export default function usePresenceLayers({
  enabled,
  time,
  view,
  /** 0..1: how much the far-out look (glow) is showing; fires fade with it. */
  far,
}: {
  enabled: boolean;
  time: number;
  view: View;
  far: number;
}): { layers: LayersList; waiting: [number, number] | null } {
  const { y0, y1, f } = bracket(time);
  const drawn = drawnYears({ y0, y1, f });
  const needA = drawn.includes(y0);
  const needB = drawn.includes(y1);
  const [pair, setPair] = useState<Pair | null>(null);
  const wanted = enabled;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    // A side that does not show is taken only if already built; the warm-up builds it next.
    const side = (year: number, needed: boolean) => (needed ? marksFor(year) : Promise.resolve(built.get(year) ?? null));
    Promise.all([side(y0, needA), side(y1, needB)])
      .then(([a, b]) => {
        if (!live) return;
        setPair({ y0, y1, a, b });
        void afterFirstView().then(() => live && warm(y0));
      })
      .catch((e) => console.warn('[presence] marks failed', y0, y1, e));
    return () => {
      live = false;
    };
  }, [wanted, y0, y1, needA, needB]);

  // While the next pair builds, hold the old one at its nearer end rather than
  // dropping to nothing.
  const fresh = !!pair && pair.y0 === y0 && pair.y1 === y1 && (!needA || !!pair.a) && (!needB || !!pair.b);
  // The drawn time glides from the held end to `time` once the pair lands (useCatchUp), so the fires never jump across the wait.
  const firesTarget = pair && !fresh ? Math.min(pair.b ? pair.y1 : pair.y0, Math.max(pair.a ? pair.y0 : pair.y1, time)) : time;
  // No pair yet, nothing to glide: the time passes straight through.
  const firesTime = useCatchUp(firesTarget, pair ? pair.y1 - pair.y0 : Infinity);
  const fade = pair && pair.y1 > pair.y0 ? Math.min(1, Math.max(0, (firesTime - pair.y0) / (pair.y1 - pair.y0))) : fresh ? f : 0;
  // Held from another time while this one builds: dimmed, so it reads as waiting rather than as the answer. The dim eases
  // in and out (a short wait barely shows), where it used to switch at once and blink on every crossing of a data year.
  const dim = useCatchUp(fresh ? 1 : WAITING_DIM, 1, DIM_TAU_MS);
  const visibleFraction = fireVisibleFraction(view.zoom);

  const fireLayers = useMemo(
    () =>
      pair
        ? [pair.a, pair.b].map(
            (b) => b && new FireLayer({ id: `fire-${b.year}`, data: b.data as never, visibleFraction: 1 }),
          )
        : [],
    [pair],
  );

  const layers: LayersList = [];
  if (enabled && far > 0)
    fireLayers.forEach((l, i) => {
      if (!l) return;
      // Additive fires: the two years' shares must add to one as drawn, so a fire in both years keeps its brightness
      // (only the year share is linearised; the zoom hand-over and the wait dim keep the look they were tuned with).
      const opacity = far * dim * linearOpacity(i === 0 ? 1 - fade : fade);
      // At a data year one of the pair has opacity 0: not drawn at all (it was ~32,000 fire sprites shaded for nothing).
      layers.push(l.clone({ visibleFraction, opacity, visible: opacity > 0.001 }));
    });
  const waiting: [number, number] | null = wanted && !fresh ? [y0, y1] : null;
  return { layers, waiting };
}
