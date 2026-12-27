'use client';

// Which other kinds of human have a mark on screen: their purple rings and sparks are the one thing the map explains with a key, and
// only while they are there (Will, 2026-12-25: a key only for what is on the screen).
import { useMemo } from 'react';
import { bandsInView } from '@/lib/emptyView';
import { distanceKm } from '@/lib/geo';
import { screenBox, type ViewContext } from './viewContext';

type Marked = { position: [number, number]; human: { name: string } };

/** On the globe, marks further round than this are on or behind its edge, km: about 70° of the 90° to the horizon. */
const GLOBE_EDGE_KM = 7800;

/** Their names, most marks first; empty when none are in view. */
export default function useOtherHumansInView(marks: readonly Marked[], { camera, size, globe }: ViewContext): string[] {
  const { longitude, latitude, zoom, pitch, bearing } = camera;
  return useMemo(() => {
    if (!marks.length || !size) return [];
    const box = globe ? null : screenBox({ longitude, latitude, zoom, pitch, bearing }, size);
    const count = new Map<string, number>();
    for (const mark of marks) {
      const seen = box ? bandsInView([mark], box) > 0 : distanceKm(longitude, latitude, ...mark.position) < GLOBE_EDGE_KM;
      if (seen) count.set(mark.human.name, (count.get(mark.human.name) ?? 0) + 1);
    }
    return [...count].sort((a, b) => b[1] - a[1]).map(([name]) => name);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the window's numbers, not its object
  }, [marks, longitude, latitude, zoom, pitch, bearing, globe, size?.width, size?.height]);
}
