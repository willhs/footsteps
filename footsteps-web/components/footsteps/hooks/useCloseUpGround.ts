'use client';

// The close-up's ground for the year (part of useCloseUp.ts): the era images' colours with the habitat lookup's biomes and
// climate, and the year's world (lib/worldAt.ts: sea level, past water and ice). Nothing is fetched or decoded until the 3D ground is on screen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { flags } from '@/lib/flags';
import { biomeCorrectionKey, withBiomeCorrections } from '@/lib/biomeNotes';
import { clampTime } from '@/lib/time';
import type { Ground } from '@/lib/close3d';
import { makeGround, type EraImages } from '@/lib/eraGround';
import { fillSea, filledPhoto, type FilledPhoto } from '@/lib/landColours';
import { habitatStep, habitatUrl } from '@/lib/habitat';
import { whenIdle } from '@/lib/lazyModule';
import { loadLookup } from '@/lib/habitatImages';
import { recent } from '@/lib/loadOnce';
import { loadPastWater, pastWaterEpochs, type PastWaterLayers } from '@/lib/pastWater';
import type { RiverBanks } from '@/lib/riverBanks';
import { closeUpSeaLevel, worldAt, type WorldAt } from '@/lib/worldAt';
import type { TerrainEra } from './useTerrainLayers';

/** Era images held as pixels: the two either side of the year, and two more so a step back costs nothing. Each is
 * 2048 × 1024 × 4 = 8.4 MB, and one kept for every year visited came to hundreds of MB. */
const ERA_PIXELS_KEPT = 4;
// Era images as pixels, for the ground's colours (decoded only when it is on).
const pixels = recent<string, Uint8ClampedArray>(ERA_PIXELS_KEPT);
/** An era image's pixels, its sea filled with the land's colours once the reference photo (which tells the sea from lakes) is in. */
function eraPixels(year: number, bmp: ImageBitmap, photo: FilledPhoto | null): Uint8ClampedArray {
  const fill = photo && photo.width === bmp.width && photo.height === bmp.height;
  return pixels.get(`${year}${fill ? ' filled' : ''}`, () => {
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(bmp, 0, 0);
    const rgba = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
    if (fill) fillSea({ rgba, width: bmp.width, height: bmp.height }, photo.lakes);
    return rgba;
  });
}

export type CloseUpGround = {
  /** Null until the era images and habitat lookup are in. */
  ground: Ground | null;
  /** Changes when `ground` describes a different year. */
  groundKey: string;
  /** The year's sea, past water (`?pastwater=`) and ice (`?ice=`): where water and ice are, for everything in the close-up. Never null. */
  world: WorldAt;
};

/** `era`: the terrain on screen (useTerrainLayers), null until its images are decoded. */
export default function useCloseUpGround(time: number, on: boolean, era: TerrainEra | null, banks: RiverBanks): CloseUpGround {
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
  // The one rounding of the year's sea level for the close-up (lib/worldAt.ts SEA_LEVEL_STEP): the world, the ground and the meshes share it.
  const sea = closeUpSeaLevel(clampTime(time));
  const epochs = pastWaterEpochs(clampTime(time)).join(',');
  const iceShown = era?.ice ?? null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the world depends on the sea level, the active epochs and the ice epoch, not on every tick of `time`
  const world = useMemo(() => worldAt(clampTime(time), { pastWater: lakeLayers, ice: iceShown, banks }), [lakeLayers, epochs, sea, iceShown, banks]);

  // What every ground of the close-up reads its colours from: one holder, moved on with the year. deck.gl keeps the first instance of
  // a long-lived layer, and the ground it was given, so a ground with its own images pinned 17 MB for every year a layer was made in.
  const images = useRef<EraImages>({ lower: new Uint8ClampedArray(), upper: new Uint8ClampedArray() }).current;
  const shown = era?.shown ?? null;
  const refPixels = era?.refPixels ?? null;
  // The photo is in from zoom 2.5: fill its sea while the page is idle, so the switch to the 3D ground does not wait for it.
  useEffect(() => {
    if (refPixels) whenIdle(() => filledPhoto(refPixels));
  }, [refPixels]);
  // Blend weight quantised so the 3D ground is rebuilt at most ~20 times across a terrain step.
  const fq = shown ? Math.round(Math.min(1, Math.max(0, (clampTime(time) - shown.y0) / Math.max(1, shown.y1 - shown.y0))) * 20) / 20 : 0;
  // The biome corrections change at a few fixed dates: rebuild the ground when the set that holds changes, not per frame. Any year with
  // the same key gives the same corrections, so the memo may keep the year it was built at.
  const biomeKey = biomeCorrectionKey(clampTime(time));
  const biomeYear = clampTime(time);
  const built = useMemo(() => {
    if (!on || !era || !habitat) return null;
    const { y0, y1 } = era.shown;
    const photo = refPixels && filledPhoto(refPixels);
    images.lower = eraPixels(y0, era.lower, photo);
    images.upper = eraPixels(y1, era.upper, photo);
    return {
      // The sea level gates the shelf rule in `recolour`: the close-up's rounded level, so the ground is rebuilt with the meshes, not every frame.
      key: `${y0}-${y1}-${fq}-${habitat.ka}-${biomeKey}-${refPixels ? `d${sea}` : ''}`,
      // Known biases of the biome model (the Green Sahara, the Sahel, the prairie, the mammoth steppe) corrected for the trees and ground cover.
      ground: withBiomeCorrections(makeGround(images, era.lower.width, era.lower.height, fq, habitat.rgba, photo, sea), biomeYear),
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `era` is a new object each render, its images change with `shown`; biomeYear matters only through biomeKey
  }, [on, shown, habitat, fq, refPixels, sea, biomeKey]);

  return { ground: built?.ground ?? null, groundKey: built?.key ?? '', world };
}
