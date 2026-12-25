// Grid mode's marks: one dot per HYDE cell, cross-faded between whole data years. (Units do not: they morph continuously,
// useUnitMorph.) A new year is uploaded unseen first, and takes over once its layer says it is ready.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LayersList } from '@deck.gl/core';
import GridYearLayer from '../layers/GridYearLayer';
import type { PointBuffers, YearGrid } from './gridData';
import useYearCrossfade from './useYearCrossfade';

type Dots = { year: number; fromYear: number; data: PointBuffers };

export default function useGridDots({
  year,
  grid,
  marksOn,
  paused,
}: {
  year: number;
  /** The year's decoded grid, once in (it may still be the last year's). */
  grid: YearGrid | null;
  /** False drops the dots held. */
  marksOn: boolean;
  /** True keeps them but prepares nothing: the units are drawn instead. */
  paused: boolean;
}): LayersList {
  const [scene, setScene] = useState<Dots | null>(null);
  const [ready, setReady] = useState<Dots | null>(null);
  const frames = useYearCrossfade(ready, marksOn && !paused);
  const target = useRef(scene);
  target.current = scene?.year === year ? scene : null;
  useEffect(() => {
    if (!marksOn) {
      setReady(null);
      setScene(null);
    }
  }, [marksOn]);

  // Prepare against the year that will actually precede it. A queued request waits for the active fade, so rapid reversal
  // cannot use stale endpoints.
  useEffect(() => {
    if (paused || !marksOn || !grid || grid.year !== year || frames.length === 2 || grid.year === ready?.year) return;
    let live = true;
    const fromYear = ready?.year ?? grid.year;
    Promise.resolve(grid.gridPoints)
      .then((data) => {
        if (live) setScene({ year: grid.year, fromYear, data });
      })
      .catch((error) => {
        if (live) console.warn('[grid] failed to prepare transition', error);
      });
    return () => {
      live = false;
    };
  }, [paused, marksOn, year, grid, ready?.year, frames.length]);

  const first = frames[0]?.snapshot;
  const second = frames[1]?.snapshot;
  const staging = scene !== ready && target.current === scene && frames.length < 2 && scene?.fromYear === (ready?.year ?? scene?.year) ? scene : null;
  const layers = useMemo(
    () =>
      [first, second, staging, ready]
        .filter((snapshot, index, snapshots) => snapshot && snapshots.indexOf(snapshot) === index)
        .flatMap((snapshot) =>
          snapshot
            ? [
                {
                  snapshot,
                  layer: new GridYearLayer({
                    id: `grid-${snapshot.year}`,
                    data: snapshot.data,
                    units: false,
                    morph: false,
                    year: snapshot.year,
                    fromYear: snapshot.fromYear,
                    minPx: 1,
                    brightness: 1,
                    progress: 1,
                    pickable: false,
                    onReady: () => {
                      if (target.current === snapshot) setReady(snapshot);
                    },
                  }),
                },
              ]
            : [],
        ),
    [first, second, staging, ready],
  );
  // `paused` too: a layer deck.gl has dropped must not be handed back to it, so coming off pause clones afresh.
  return useMemo(
    () =>
      layers.map(({ snapshot, layer }) => {
        const frame = frames.find((frame) => frame.snapshot === snapshot);
        return layer.clone({ opacity: frame ? Math.pow(frame.opacity, 2.2) : 0, visible: !!frame });
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layers, frames, paused],
  );
}
