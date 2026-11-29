'use client';

import { useEffect, useMemo, useState } from 'react';
import { iceEpochAt, loadIceAt, type IceMask } from '@/lib/iceSheets';
import { loadPastWater, pastWaterEpochs, type PastWaterLayers } from '@/lib/pastWater';
import { maskInBox } from '@/lib/inView';
import { padRegion, viewBounds } from './peopleView';

/** "Near the view": this share of the screen's span beyond each edge still counts (a judgement: a lake just off screen). */
const NEAR_MARGIN = 0.25;

type View = Parameters<typeof viewBounds>[0];

/** Which past-water epochs and whether the year's ice have anything on or near the screen. Nothing until their masks load. */
export default function useScenariosInView(
  year: number, view: View, size: { width: number; height: number } | null | undefined, waterOn: boolean, iceOn: boolean,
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

  // Snapped outward to whole degrees, so small pans keep the same box and nothing is scanned again.
  const box = size ? padRegion(viewBounds(view, size.width, size.height), NEAR_MARGIN) : null;
  const boxKey = box ? [box.west, box.south, box.east, box.north].join() : '';
  const water = useMemo(
    () => (!box || !needLakes || !lakes ? [] : pastWaterEpochs(year).filter((id) => lakes.epochs.some((e) => e.id === id && maskInBox(e.lake, box)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `boxKey` stands for `box`
    [boxKey, year, needLakes, lakes],
  );
  const iceInView = useMemo(
    () => !!box && iceOn && ice !== null && ice.bp === bp && ice.masks.some((m) => maskInBox(m, box)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `boxKey` stands for `box`
    [boxKey, bp, iceOn, ice],
  );
  return { water, ice: iceInView };
}
