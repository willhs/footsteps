// The people's marks as they are drawn now, for zooming in on one (lib/zoomMarks.ts): the far-out fires, then the groups and the named
// cities they lead to.
import { useCallback, useRef } from 'react';
import { MARKS_UNTIL_ZOOM, type MarkSet } from '@/lib/zoomMarks';
import type { MorphScene } from '../layers/groupsInView';
import type { MorphPoints } from './unitMorph';
import { ALL_GROUPS_ZOOM, ZOOM } from './peopleView';

/** The groups' marks as drawn: their pair, places and slide (useSited.ts), and which end of the pair is nearer. */
export type DrawnGroups = { scene: MorphScene; points: MorphPoints; sited: number; progress: number };

function groupMarks({ points, sited, progress }: DrawnGroups, everyGroup: boolean): MarkSet {
  const at = points.attributes.getPosition.value;
  const to = points.attributes.getSited?.value ?? at;
  const crowd = points.attributes.getCrowd.value;
  const people = progress < 0.5 ? points.info.fromPeople : points.info.people;
  return {
    count: points.length,
    at,
    place: (i) => [at[i * 2] + (to[i * 2] - at[i * 2]) * sited, at[i * 2 + 1] + (to[i * 2 + 1] - at[i * 2 + 1]) * sited],
    // Until every group is drawn, only those a fire leads to are sure to be (unitMorph.ts `getCrowd`).
    shown: (i) => people[i] > 0 && (everyGroup || crowd[i * 3 + 2] > 0),
  };
}

function cityMarks({ scene, progress }: DrawnGroups): MarkSet {
  const cities = (progress < 0.5 ? scene.citiesFrom : scene.citiesTo).filter((city) => city.people > 0);
  return { count: cities.length, at: cities.flatMap((city) => city.position), place: (i) => cities[i].position, shown: () => true };
}

/** A stable function that lists the marks on screen at the time it is called. */
export default function useZoomMarks(zoom: number, fires: readonly MarkSet[], groups: DrawnGroups | null): () => readonly MarkSet[] {
  const now = useRef<() => readonly MarkSet[]>(() => []);
  now.current = () => {
    if (zoom > MARKS_UNTIL_ZOOM) return [];
    if (!groups || zoom < ZOOM.unitsIn) return fires;
    return [groupMarks(groups, zoom >= ALL_GROUPS_ZOOM), cityMarks(groups)];
  };
  return useCallback(() => now.current(), []);
}
