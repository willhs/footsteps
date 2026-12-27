// The year on the page: asks for it, drops the answers for a year already left, and says what stands in until it is in.
import { useEffect, useState } from 'react';
import { PEOPLE_YEARS } from '@/lib/constants';
import { afterFirstView } from '@/lib/firstLoadMarks';
import type { GridData, YearGrid } from './gridData';
import { loadGrid, loadGridData } from './gridLoader';

export default function useYearGrid({ year, unitsMode, setFeatureCount }: {
  year: number;
  /** Count groups (else cells). */
  unitsMode: boolean;
  /** Hears the year's count each time the year is gone to, also when it was in already: the page clears it on every change of year. */
  setFeatureCount: (n: number) => void;
}): {
  /** The last year in whole: the year before's until this one's is. */
  latest: YearGrid | null;
  /** This year's cells, as soon as they are in; null until then, never another year's. */
  cells: GridData | null;
  /** This year whole, or null until it is in. */
  whole: YearGrid | null;
} {
  const [latest, setLatest] = useState<YearGrid | null>(null);
  // The cells arrive well before the whole year (which waits behind every view request): the labels that read them (the spread
  // note, the estimate panel, hover) take these as soon as the people are drawn.
  const [early, setEarly] = useState<{ year: number; cells: GridData } | null>(null);
  useEffect(() => {
    let live = true;
    loadGridData(year).then(
      (cells) => live && setEarly({ year, cells }),
      () => {}, // fails only when the whole year does, which is reported below
    );
    return () => {
      live = false;
    };
  }, [year]);
  useEffect(() => {
    let live = true;
    loadGrid(year)
      .then((snapshot) => {
        if (!live) return;
        setLatest(snapshot);
        setFeatureCount(unitsMode ? snapshot.units.length : snapshot.data.length);
        const index = PEOPLE_YEARS.indexOf(year);
        // The neighbouring years, for the next step of the slider: not on screen, so after the first view.
        void afterFirstView().then(() => {
          if (!live) return;
          for (const neighbour of [PEOPLE_YEARS[index - 1], PEOPLE_YEARS[index + 1]]) {
            if (neighbour !== undefined)
              void loadGrid(neighbour).catch((error) => console.warn('[grid] prefetch failed', neighbour, error));
          }
        });
      })
      .catch((error) => console.warn('[grid] failed to load', year, error));
    return () => {
      live = false;
    };
  }, [year, unitsMode, setFeatureCount]);
  const whole = latest?.year === year ? latest : null;
  return { latest, whole, cells: whole?.data ?? (early?.year === year ? early.cells : null) };
}
