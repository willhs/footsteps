'use client';

// At street zoom the left column shows someone in frame without a click: kept while they stay in frame, else the one nearest the middle
// (lib/featuredPerson.ts). Zooming in narrows the frame, so the choice narrows with it.
import { useEffect, useMemo, useRef } from 'react';
import { personKey, pickFeatured, samePerson } from '@/lib/featuredPerson';
import type { Person } from '../layers/peopleGen';
import { screenBox, type ViewContext } from './viewContext';

/** `on`: someone may be featured now (people drawn on the flat map, nothing selected). */
export default function useFeaturedPerson(people: readonly Person[], ctx: ViewContext, on: boolean): Person | null {
  const featuredKey = useRef<string | null>(null);
  const featuredPerson = useRef<Person | null>(null);
  const { camera, size } = ctx;
  const featuredOn = on && !!size && people.length > 0;
  const featured = useMemo(() => {
    if (!featuredOn || !size) return null;
    const pick = pickFeatured(people, screenBox(camera, size), [camera.longitude, camera.latitude], featuredKey.current);
    // The people are rebuilt as the view moves; keep the same object for the same person so the card (and its 3D
    // figure) does not rebuild on every zoom or pan.
    return pick && featuredPerson.current && samePerson(pick, featuredPerson.current) ? featuredPerson.current : pick;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the view's numbers and the screen size, not their objects
  }, [featuredOn, people, camera.longitude, camera.latitude, camera.zoom, camera.pitch, camera.bearing, size?.width, size?.height]);
  useEffect(() => {
    featuredKey.current = featured ? personKey(featured) : null;
    featuredPerson.current = featured;
  }, [featured]);
  return featured;
}
