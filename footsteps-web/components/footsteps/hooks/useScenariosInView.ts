'use client';

import { useEffect, useMemo, useState } from 'react';
import { iceEpochAt, loadIceAt, type IceMask } from '@/lib/iceSheets';
import { loadPastWater, pastWaterEpochs, type PastWaterLayers } from '@/lib/pastWater';
import { globeWindow, maskInBox, maskOnGlobe, showingOnGlobe, showingOnMap } from '@/lib/inView';
import { padRegion, viewBounds } from './peopleView';

/** No margin beyond the screen: how much shows is measured, so what is off screen must not count (Greenland, from Eurasia). */
const NEAR_MARGIN = 0;

type View = Parameters<typeof viewBounds>[0];
type Mask = Parameters<typeof maskInBox>[0];

/** Which past-water epochs and whether the year's ice show enough on screen to be seen. Nothing until their masks load. */
export default function useScenariosInView(
  year: number, view: View, size: { width: number; height: number } | null | undefined, globe: boolean, waterOn: boolean, iceOn: boolean,
): { water: number[]; ice: boolean } {
  const [lakes, setLakes] = useState<PastWaterLayers | null>(null);
  const needLakes = waterOn && pastWaterEpochs(year).length > 0;
  useEffect(() => {
    if (!needLakes) return;
    let live = true;
    loadPastWater().then((layers) => live && setLakes(layers)).catch((error) => console.warn('[note] no past water', error));
    return () => {
      live = false;
    };
  }, [needLakes]);

  const bp = iceEpochAt(year)?.bp ?? null;
  const [ice, setIce] = useState<{ bp: number; masks: IceMask[] } | null>(null);
  useEffect(() => {
    if (!iceOn || bp === null) return;
    let live = true;
    loadIceAt(year).then((masks) => live && setIce({ bp, masks })).catch((error) => console.warn('[note] no ice', error));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the masks depend on the epoch, not on the year
  }, [iceOn, bp]);

  // The flat map is a lon/lat box; the globe is tested on the sphere (a box there would reach round the far side).
  // The key changes only with about a degree of pan or a step of zoom, so small moves scan nothing again.
  const sphere = size && globe ? globeWindow(view, size.width, size.height, NEAR_MARGIN) : null;
  const box = size && !globe ? padRegion(viewBounds(view, size.width, size.height), NEAR_MARGIN) : null;
  // The zoom is in it because how big a mask shows depends on it, not only which box is on screen.
  const areaKey = sphere
    ? ['globe', Math.round(sphere.longitude), Math.round(sphere.latitude), sphere.halfX.toPrecision(2), sphere.halfY.toPrecision(2)].join()
    : box ? [box.west, box.south, box.east, box.north, view.zoom.toFixed(1)].join() : '';
  // Big enough on screen to see (lib/inView.ts), not any one pixel.
  const showing = size ? (globe ? showingOnGlobe(view, size.width, size.height) : showingOnMap(view.zoom, size.width, size.height)) : undefined;
  const seen = (mask: Mask) => (sphere ? maskOnGlobe(mask, sphere, showing) : !!box && maskInBox(mask, box, showing));
  const water = useMemo(
    () => (!needLakes || !lakes ? [] : pastWaterEpochs(year).filter((id) => lakes.epochs.some((e) => e.id === id && seen(e.lake)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `areaKey` stands for `seen`
    [areaKey, year, needLakes, lakes],
  );
  const iceInView = useMemo(
    () => iceOn && ice !== null && ice.bp === bp && ice.masks.some(seen),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `areaKey` stands for `seen`
    [areaKey, bp, iceOn, ice],
  );
  return { water, ice: iceInView };
}
