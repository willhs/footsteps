'use client';

// The close-up's ground for the year (part of useCloseUp.ts): the era images' colours with the habitat lookup's biomes and
// climate, the sea level, the past water and the ice. Nothing is fetched or decoded until the 3D ground is on screen.
import { useEffect, useMemo, useState } from 'react';
import { flags } from '@/lib/flags';
import { biomeCorrectionKey, withBiomeCorrections } from '@/lib/biomeNotes';
import { clampTime } from '@/lib/time';
import { seaLevelAt } from '@/lib/climate';
import type { Ground, IceCover } from '@/lib/close3d';
import { makeGround } from '@/lib/eraGround';
import { habitatStep, habitatUrl } from '@/lib/habitat';
import { loadLookup } from '@/lib/habitatImages';
import { lakePlaneFor, loadPastWater, pastWaterEpochs, type LakePlane, type PastWaterLayers } from '@/lib/pastWater';
import { iceShareAt } from '@/lib/iceSheets';
import type { TerrainEra } from './useTerrainLayers';

// Era images as pixels, for the ground's colours (decoded only when it is on).
const pixels = new Map<number, Uint8ClampedArray>();
function eraPixels(year: number, bmp: ImageBitmap): Uint8ClampedArray {
  const hit = pixels.get(year);
  if (hit) return hit;
  const canvas = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0);
  const data = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
  pixels.set(year, data);
  return data;
}

export type CloseUpGround = {
  /** Null until the era images and habitat lookup are in. */
  ground: Ground | null;
  /** Changes when `ground` describes a different year. */
  groundKey: string;
  seaLevel: number;
  /** `?pastwater=`, in a scenario's epoch. */
  lake: LakePlane | null;
  /** `?ice=`: the dated ice sheet of the epoch. */
  ice: IceCover | null;
};

/** `era`: the terrain on screen (useTerrainLayers), null until its images are decoded. */
export default function useCloseUpGround(time: number, on: boolean, era: TerrainEra | null): CloseUpGround {
  const ka = habitatStep(Math.round(clampTime(time)));
  const [habitat, setHabitat] = useState<{ ka: number; rgba: Uint8ClampedArray } | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    loadLookup(habitatUrl(ka))
      .then((rgba) => live && setHabitat({ ka, rgba }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [on, ka]);

  // The past-water patches (~105 KB) are fetched only with the flag and the close-up on; the water exists only in its epochs.
  const [lakeLayers, setLakeLayers] = useState<PastWaterLayers | null>(null);
  useEffect(() => {
    if (!on || !flags().enabled('pastwater')) return;
    let live = true;
    loadPastWater().then((layers) => live && setLakeLayers(layers)).catch((error) => console.warn('[terrain] no past water', error));
    return () => {
      live = false;
    };
  }, [on]);
  const epochs = pastWaterEpochs(clampTime(time)).join(',');
  const lakeSea = Math.round(seaLevelAt(clampTime(time)) * 10) / 10;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the water depends on the active epochs (and the sea, for marine ones), not on every tick of `time`
  const lake = useMemo(() => lakePlaneFor(lakeLayers, clampTime(time), lakeSea), [lakeLayers, epochs, lakeSea]);

  const iceShown = era?.ice ?? null;
  const ice = useMemo(() => (iceShown ? { key: `ice${iceShown.bp}`, shareAt: (lon: number, lat: number) => iceShareAt(iceShown.masks, lon, lat) } : null), [iceShown]);

  const shown = era?.shown ?? null;
  const refPixels = era?.refPixels ?? null;
  // Blend weight quantised so the 3D ground is rebuilt at most ~20 times across a terrain step.
  const fq = shown ? Math.round(Math.min(1, Math.max(0, (clampTime(time) - shown.y0) / Math.max(1, shown.y1 - shown.y0))) * 20) / 20 : 0;
  // Sea level to 0.5 m: it only gates the shelf rule in `recolour`, so the ground is not rebuilt every frame of a scrub.
  const seaQ = Math.round(seaLevelAt(clampTime(time)) * 2) / 2;
  // The biome corrections change at a few fixed dates: rebuild the ground when the set that holds changes, not per frame. Any year with
  // the same key gives the same corrections, so the memo may keep the year it was built at.
  const biomeKey = biomeCorrectionKey(clampTime(time));
  const biomeYear = clampTime(time);
  const built = useMemo(() => {
    if (!on || !era || !habitat) return null;
    const { y0, y1 } = era.shown;
    const lo = eraPixels(y0, era.lower);
    const hi = eraPixels(y1, era.upper);
    return {
      key: `${y0}-${y1}-${fq}-${habitat.ka}-${biomeKey}-${refPixels ? `d${seaQ}` : ''}`,
      // Known biases of the biome model (the Green Sahara, the Sahel, the prairie, the mammoth steppe) corrected for the trees and ground cover.
      ground: withBiomeCorrections(makeGround(lo, hi, era.lower.width, era.lower.height, fq, habitat.rgba, refPixels, seaQ), biomeYear),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `era` is a new object each render, its images change with `shown`; biomeYear matters only through biomeKey
  }, [on, shown, habitat, fq, refPixels, seaQ, biomeKey]);

  return { ground: built?.ground ?? null, groundKey: built?.key ?? '', seaLevel: seaLevelAt(clampTime(time)), lake, ice };
}
