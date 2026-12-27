// What the page says about the year and the view: whose the counts are, why no one is here, and what is on screen that needs a word.
import { datedNotes } from '@/lib/datedNotes';
import { provenance, tierAt } from '@/lib/provenance';
import useEmptyViewNote from '../hooks/useEmptyViewNote';
import useOtherHumansInView from '../hooks/useOtherHumansInView';
import useScenariosInView from '../hooks/useScenariosInView';
import type { Page } from './usePage';
import type { People } from './usePeople';
import type { View } from './useView';

export default function useNotes({ time, year, flags }: Page, { ctx }: View, { grid, groupsLoading, unresolved, anyGroupIn, otherHumans }: People) {
  // Ice, past lakes and the adjusted spread are named under "How we know this" only while they show on screen.
  const inView = useScenariosInView(year, ctx, flags.pastwater, flags.ice);
  // From 10,000 BCE people are measured (HYDE, later GHS-POP); before that they are the model's (lib/provenance.ts).
  const modelled = tierAt(Math.round(time)) === 'modelled';
  // `?spread=1`: the grid on screen came from the adjusted image (gridData.ts); the labels follow what is drawn, not the flag.
  const { source } = provenance(year, { adjusted: grid?.adjusted === true });
  // An empty view reads as "still loading": say when no one is on screen (hooks/useEmptyViewNote.ts).
  const empty = useEmptyViewNote(groupsLoading ? null : grid, ctx, otherHumans.bands, modelled ? 'model' : source, anyGroupIn);
  return {
    modelled,
    adjusted: source === 'adjusted',
    empty,
    /** Other kinds of human on screen. */
    kindsInView: useOtherHumansInView(otherHumans.marks, ctx),
    dated: datedNotes({ year, on: flags, mode: flags.renderMode === 'grid' ? 'grid' : 'units', grid, unresolved, inView }),
  };
}

export type Notes = ReturnType<typeof useNotes>;
