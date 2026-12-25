'use client';

// An empty view reads as "still loading": say when no one is on screen (zoomed in, flat map, data loaded; lib/emptyView.ts).
// Checked 400 ms after the view settles, not every frame.
import { useEffect, useState } from 'react';
import { bandsInView, emptyViewNote, peopleInView } from '@/lib/emptyView';
import type { Source } from '@/lib/provenance';
import type { GridData } from './gridData';
import type { Region } from './unitRegion';
import { screenBox, type ViewContext } from './viewContext';

/** From this zoom in an empty screen gets a note. */
const EMPTY_CHECK_FROM_ZOOM = 4;
/** How long the view must stay still before it is checked. */
const SETTLE_MS = 400;

/** `grid`: the year's people once loaded (null while loading); `bands`: other humans' bands drawn now; `source`: whose people these are;
 * `anyGroupIn`: whether a group is drawn in a box (useGridLayer.ts), or null when not known. */
export default function useEmptyViewNote(
  grid: GridData | null,
  ctx: ViewContext,
  bands: readonly { position: [number, number] }[],
  source: Source,
  anyGroupIn: ((box: Region) => boolean) | null = null,
): string | null {
  const [emptyNote, setEmptyNote] = useState<string | null>(null);
  const { camera, globe } = ctx;
  const emptyCheck = !globe && camera.zoom >= EMPTY_CHECK_FROM_ZOOM && grid ? grid : null;
  useEffect(() => {
    if (!emptyCheck) {
      setEmptyNote(null);
      return;
    }
    const timer = window.setTimeout(() => {
      const box = screenBox(camera, { width: window.innerWidth, height: window.innerHeight });
      setEmptyNote(emptyViewNote(peopleInView(emptyCheck, box), bandsInView(bands, box), source, anyGroupIn ? anyGroupIn(box) : null));
    }, SETTLE_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the view's numbers, not its object
  }, [emptyCheck, camera.longitude, camera.latitude, camera.zoom, camera.pitch, camera.bearing, bands, source, anyGroupIn]);
  return emptyNote;
}
