'use client';

// The sun clock and the time-of-day dial (lib/timeOfDay.ts). The dial sets one sun for the whole Earth: its hour, at the place the view
// was centred on when it was set (the start view, or wherever the dial was last turned). Panning and zooming then never move the sun or
// the night side; the dial just reads the local hour at the new centre. It starts in daytime, or at `?hour=`.
import { useCallback, useEffect, useState } from 'react';
import { openingHour, openingSunSide, readCamera } from '@/lib/address';
import { flags } from '@/lib/flags';
import { setSolarClockAt } from '@/lib/solarClock';
import { localHourAt, sunHours } from '@/lib/sunTime';
import { dialSunInstant, SIDE_LATITUDE, skyPhase, sunSide, type DialSun } from '@/lib/timeOfDay';
import useSolarClock from './useSolarClock';

/** The light is worked out for the view's centre rounded to a tenth of a degree, so panning does not rebuild it every frame. */
const LIGHT_STEPS_PER_DEG = 10;
const roundToLightStep = (deg: number) => Math.round(deg * LIGHT_STEPS_PER_DEG) / LIGHT_STEPS_PER_DEG;

export default function useSunDial(view: { longitude: number; latitude: number }) {
  const now = useSolarClock();
  // Null while a URL clock (`?utc=`, `?warp=`) runs, until the dial is first turned.
  const [dialSun, setDialSun] = useState<DialSun | null>(null);
  useEffect(() => {
    const start = readCamera(flags());
    const hour = openingHour(flags());
    setDialSun(hour === null ? null : { hour, lon: start.longitude, lat: SIDE_LATITUDE[openingSunSide(flags())] });
  }, []);
  useEffect(() => {
    if (dialSun) setSolarClockAt(dialSunInstant(dialSun));
  }, [dialSun]);
  // One light for the view, from its centre.
  const lightLon = roundToLightStep(view.longitude);
  const lightLat = roundToLightStep(view.latitude);
  // What the dial shows: the local sun hour at the view's centre now. Turning it re-anchors the sun at this centre.
  const turnDial = useCallback(
    (hour: number) => setDialSun((sun) => ({ hour, lon: lightLon, lat: sun?.lat ?? lightLat })),
    [lightLon, lightLat],
  );
  return {
    /** The sun clock's instant. */
    now,
    lightLon,
    lightLat,
    /** The dial's local sun hour and sky phase at the view's centre. */
    shownHour: sunHours(lightLon, now),
    shownPhase: skyPhase(now.getTime(), lightLon, lightLat),
    turnDial,
    /** The dial's local sun hour at the view's centre, for the address (hooks/useSharedAddress.ts); null while the address runs the clock. */
    linkHour: dialSun && localHourAt(dialSunInstant(dialSun), view.longitude),
    /** The hemisphere whose day that sun is on, which the centre's latitude may no longer say. */
    linkSun: dialSun && sunSide(dialSun.lat),
  };
}
