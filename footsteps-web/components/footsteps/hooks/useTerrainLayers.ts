'use client';

import { flags } from '@/lib/flags';

import { useEffect, useRef, useState } from 'react';
import { linearOpacity } from '@/lib/linearOpacity';
import { lazy, useLazy } from '@/lib/lazyModule';
import { COORDINATE_SYSTEM, type Layer } from '@deck.gl/core';
import { PathLayer } from '@deck.gl/layers';
import ViewBitmapLayer from '../layers/ViewBitmapLayer';
import IceLayer from '../layers/IceLayer';
import { TERRAIN_YEARS } from '@/lib/constants';
import { dataUrl } from '@/lib/dataFiles';
import { clampTime, drawnYears, shareBetween, terrainBracket } from '@/lib/time';
import { afterFirstView } from '@/lib/firstLoadMarks';
import { seaLevelAt } from '@/lib/climate';
import TerrainReliefLayer, { TERRAIN_DESATURATE, TERRAIN_TINT } from '../layers/TerrainReliefLayer';

import { pastWaterTerrainYear } from '@/lib/pastWater';
import { ICE, iceBounds, iceDraws, iceHandoverAt, iceCoverPixels, loadIceAt, type IceEpoch, type IceMask } from '@/lib/iceSheets';
import {
  DETAIL_MIN_ZOOM,
  DETAIL_REF_URL,
  loadDetailManifest,
  blobPixels,
  type DetailManifest,
} from '@/lib/terrainDetail';
import { loads, once } from '@/lib/loadOnce';
import type { FlatMapLook } from '@/lib/closeUpSteps';
import { LAID_FLAT, OVER_ALL, OVER_ALL_SOLID, SOLID } from '../layers/stacking';

// The colour pyramid's layer loads on first use (lib/lazyModule.ts, docs/ops/first-load.md).
const DETAIL_MODULE = lazy(() => import('../layers/TerrainDetailLayer'));

// One natural-colour Earth per terrain year (footstep-generator/terrain_image.py).
// The two images either side of `time` are drawn as an opaque lower image and the
// upper one at opacity f: an exact cross-fade, no shader needed.
// `?pastwater=1`: the years the past-water scenarios repaint come from /terrain/pastwater/ (terrain_image.py --pastwater); the flag is fixed for the page load.
const pastWaterOn = () => typeof window !== 'undefined' && flags().enabled('pastwater');
// `?ice=1`: the dated ice sheets (lib/iceSheets.ts) as their own layer over the flat terrain and as ice in the close-up ground.
const iceOn = () => typeof window !== 'undefined' && flags().enabled('ice');
/** The overlay picture of each ice patch, made once per patch (id) from its mask. */
const iceBitmaps = loads<number, ImageBitmap>();
const iceBitmap = (m: IceMask) => iceBitmaps.get(m.id, () => createImageBitmap(new ImageData(iceCoverPixels(m), m.width, m.height)));

/** An epoch's ice, ready to draw: its masks (also the close-up's ice) and their overlay pictures. */
type LoadedIce = { bp: number; masks: IceMask[]; bitmaps: ImageBitmap[] };
const loadedIce = new Map<number, LoadedIce>();
function loadIceEpoch(epoch: IceEpoch): Promise<LoadedIce> {
  const year = Math.round((epoch.from_year + epoch.to_year) / 2);
  return loadIceAt(year).then((masks) => Promise.all(masks.map(iceBitmap)).then((bitmaps) => {
    const ice = { bp: epoch.bp, masks, bitmaps };
    loadedIce.set(epoch.bp, ice);
    return ice;
  }));
}
// The past-water Earth images may not be published on this server. The first one asked for answers for all of them, and the
// rest wait on it: one 404 a session at most, not one a year (several years load at once). A missing one falls back to the
// ordinary image, so the terrain never goes blank for the flag. No answer at all (the line dropped) is asked again next time.
const plainUrl = (year: number) => dataUrl('terrain', 'earth', { year });
const pastWaterPublished = loads<'any year', boolean>();
function fetchTerrain(year: number): Promise<Response> {
  if (!pastWaterOn() || !pastWaterTerrainYear(year)) return fetch(plainUrl(year));
  const url = dataUrl('terrain', 'pastWater', { year });
  const orPlain = (r: Response) => (r.ok ? r : fetch(plainUrl(year)));
  let first: Promise<Response> | undefined;
  const published = pastWaterPublished.get('any year', () => (first = fetch(url)).then((r) => r.ok));
  if (first) return first.then(orPlain);
  return published.catch(() => false).then((ok) => (ok ? fetch(url).then(orPlain) : fetch(plainUrl(year))));
}

// Dimmed day colours, so people (night lights) stay the brightest thing.
const TINT = TERRAIN_TINT;
const DESATURATE = TERRAIN_DESATURATE;
const COAST_COLOUR: [number, number, number, number] = [255, 255, 255, 46];

const bitmaps = new Map<number, ImageBitmap>();
const loading = loads<number, ImageBitmap>();

function loadTerrain(year: number): Promise<ImageBitmap> {
  return loading.get(year, async () => {
    const response = await fetchTerrain(year);
    if (!response.ok) throw new Error(`terrain ${year}: HTTP ${response.status}`);
    const bitmap = await createImageBitmap(await response.blob()); // a picture, not data: decoded as any image
    bitmaps.set(year, bitmap);
    return bitmap;
  });
}

type Pair = { y0: number; y1: number };

/** The pyramid's manifest and reference photo, loaded once (null until both are in, or when tiles are off). */
type DetailSource = { manifest: DetailManifest; ref: ImageBitmap; refPixels: { rgba: Uint8ClampedArray; width: number; height: number } };
const loadDetailSource = once(async (): Promise<DetailSource> => {
  // The reference photo is fetched once: a bitmap for the flat map's shader and its stored bytes for the close-up 3D ground.
  const refBlob = fetch(DETAIL_REF_URL).then((r) => {
    if (!r.ok) throw new Error(`detail ref: HTTP ${r.status}`);
    return r.blob();
  });
  const [manifest, ref, refPixels] = await Promise.all([loadDetailManifest(), refBlob.then((b) => createImageBitmap(b)), refBlob.then(blobPixels)]);
  return { manifest, ref, refPixels };
});

/** The modern coastline as paths: land-polygon rings, minus the artificial edges
 * Natural Earth adds along the dateline and the south pole. */
const fetchCoastline = once((): Promise<[number, number][][]> =>
  fetch('/world-simple.geojson')
    .then((r) => r.json())
    .then((gj: { features: { geometry: { type: string; coordinates: unknown } }[] }) => {
      const paths: [number, number][][] = [];
      const addRing = (ring: [number, number][]) => {
        let run: [number, number][] = [];
        for (let i = 0; i < ring.length; i++) {
          const [lon, lat] = ring[i];
          const prev = ring[i - 1];
          const edge =
            prev &&
            ((Math.abs(lon) >= 179.99 && Math.abs(prev[0]) >= 179.99) ||
              (lat <= -84.9 && prev[1] <= -84.9));
          if (edge) {
            if (run.length > 1) paths.push(run);
            run = [];
          }
          run.push([lon, lat]);
        }
        if (run.length > 1) paths.push(run);
      };
      for (const f of gj.features) {
        const g = f.geometry;
        const polys =
          g.type === 'Polygon'
            ? [g.coordinates as [number, number][][]]
            : (g.coordinates as [number, number][][][]);
        for (const poly of polys) addRing(poly[0]);
      }
      return paths;
    }),
);

/** The era on screen, for the close-up 3D ground (useCloseUpGround.ts). */
export type TerrainEra = {
  /** The terrain years of the two images. */
  shown: Pair;
  lower: ImageBitmap;
  upper: ImageBitmap;
  /** The colour pyramid's reference photo (`?terrain_tiles=`), or null. */
  refPixels: DetailSource['refPixels'] | null;
  /** The ice of the epoch the year shows (`?ice=`), or null. */
  ice: { bp: number; masks: IceMask[] } | null;
};

/** The flat Earth at continuous `time`, and the era it shows (null, with no layers, until its images are decoded).
 * `look`: how much of it the close-up's step leaves (lib/closeUpSteps.ts). As the `backdrop` it has no colour tiles, relief, ice or coastline:
 * dropped before the 3D ground covers the view, they left a dark blur on screen until it was in. */
export default function useTerrainLayers(time: number, look: FlatMapLook = 'whole', zoom = 0): { layers: Layer[]; era: TerrainEra | null } {
  const pair = terrainBracket(time);
  const { y0, y1 } = pair;
  // The image(s) that show: at a data year one, which stands for both ends of the pair until time leaves that year.
  const [d0, d1 = d0] = drawnYears(pair);
  // The ice the year shows: the nearest epoch, and near a window edge the next one handing over (iceHandoverAt). Each epoch's
  // masks and overlay pictures load once; until a wanted epoch is in, the ice last drawn stays (never a blank frame).
  const handover = iceOn() ? iceHandoverAt(clampTime(time)) : null;
  const iceBp = handover?.epoch.bp ?? null;
  const otherBp = handover?.other?.bp ?? null;
  const [, iceArrived] = useState(0);
  const lastIce = useRef<LoadedIce | null>(null);
  useEffect(() => {
    let live = true;
    for (const bp of [iceBp, otherBp]) {
      if (bp === null || loadedIce.has(bp)) continue;
      const epoch = ICE.epochs.find((e) => e.bp === bp)!;
      loadIceEpoch(epoch)
        .then(() => live && iceArrived((n) => n + 1))
        .catch((error) => console.warn('[terrain] no ice', error));
    }
    return () => {
      live = false;
    };
  }, [iceBp, otherBp]);
  const nearIce = iceBp === null ? null : loadedIce.get(iceBp) ?? lastIce.current;
  if (iceBp !== null && loadedIce.has(iceBp)) lastIce.current = loadedIce.get(iceBp)!;
  const iceShown = iceBp === null ? null : nearIce;
  const otherIce = otherBp === null ? null : loadedIce.get(otherBp) ?? null;
  // The pair on screen: the wanted one once both images are decoded, until then
  // the last complete pair (never a blank frame while scrubbing).
  const [shown, setShown] = useState<Pair | null>(null);
  const [coast, setCoast] = useState<[number, number][][]>([]);
  // The colour pyramid (lib/terrainDetail.ts): only with ?terrain_tiles=1 (off until reviewed). Read after mount (static export).
  const [detail, setDetail] = useState<DetailSource | null>(null);
  // Not before the view wants it: the layer draws nothing below DETAIL_MIN_ZOOM - 0.5 (the default view is zoom 1.5), so the manifest,
  // the reference photo (~285 KiB) and the layer's chunk wait until the first zoom in (or the close-up, which reads the photo). Once asked, kept.
  const [detailWanted, setDetailWanted] = useState(false);
  if (!detailWanted && (look !== 'whole' || zoom >= DETAIL_MIN_ZOOM - 0.5)) setDetailWanted(true);
  useEffect(() => {
    if (!detailWanted || !flags().enabled('terrain_tiles')) return;
    let live = true;
    loadDetailSource()
      .then((d) => live && setDetail(d))
      .catch((err) => console.warn('[terrain] detail tiles unavailable', err));
    return () => {
      live = false;
    };
  }, [detailWanted]);

  useEffect(() => {
    let live = true;
    Promise.all([loadTerrain(d0), loadTerrain(d1)])
      .then(() => live && setShown({ y0: d0, y1: d1 }))
      .catch(() => {});
    // Warm the pair's other year and the neighbours so steady scrubbing rarely waits; after the first view, so these pictures,
    // none of them on screen, do not share the line with it.
    void afterFirstView().then(() => {
      if (!live) return;
      const i = TERRAIN_YEARS.indexOf(y0);
      for (const y of [y0, y1, TERRAIN_YEARS[i - 1], TERRAIN_YEARS[i + 2]]) if (y !== undefined) loadTerrain(y).catch(() => {});
    });
    return () => {
      live = false;
    };
  }, [y0, y1, d0, d1]);

  useEffect(() => {
    // The modern coastline (Natural Earth 110m) is off: its long straight segments read as solid lines close in,
    // and in the Ice Age it sits inland. `?coast=1` draws it.
    if (flags().enabled('coast')) fetchCoastline().then(setCoast, () => {});
  }, []);

  const detailModule = useLazy(DETAIL_MODULE, !!detail && look !== 'backdrop');
  const lower = shown && bitmaps.get(shown.y0);
  const upper = shown && bitmaps.get(shown.y1);
  if (!shown || !lower || !upper) return { layers: [], era: null };
  const era: TerrainEra = { shown, lower, upper, refPixels: detail?.refPixels ?? null, ice: iceShown };
  const f = shareBetween(shown.y0, shown.y1, clampTime(time));

  const common = {
    bounds: [-180, -90, 180, 90] as [number, number, number, number],
    _imageCoordinateSystem: COORDINATE_SYSTEM.LNGLAT,
    pickable: false,
    desaturate: DESATURATE,
    tintColor: TINT,
  };
  // Ids by year: a year's texture is uploaded once and survives role changes.
  const layers: Layer[] = [
    new ViewBitmapLayer({
      ...common,
      id: `terrain-${shown.y0}`,
      image: lower,
      // Under the 3D ground the flat map is only a backdrop: it must not hide water below z = 0.
      parameters: look === 'whole' ? SOLID : LAID_FLAT,
    }),
  ];
  if (f > 0.002 && upper !== lower) {
    layers.push(
      new ViewBitmapLayer({
        ...common,
        id: `terrain-${shown.y1}`,
        image: upper,
        opacity: linearOpacity(f), // an even dissolve across the step, not most of it in the first tenth
        parameters: LAID_FLAT,
      }),
    );
  }
  // Once the close-up covers the view nothing else flat: its ground takes the pyramid's colour and the ice itself, and flat tiles would only be hidden.
  if (look === 'backdrop') return { layers, era };
  if (detail && detailModule) {
    const TerrainDetailLayer = detailModule.default;
    layers.push(
      new TerrainDetailLayer({
        id: 'terrain-detail',
        lower,
        upper,
        ref: detail.ref,
        manifest: detail.manifest,
        progress: f,
        seaLevel: seaLevelAt(clampTime(time)),
        parameters: LAID_FLAT,
      }),
    );
  }
  layers.push(new TerrainReliefLayer({ id: 'terrain-relief', lower, upper, progress: f, seaLevel: seaLevelAt(clampTime(time)) }));
  // Over the relief, under people: white ice with a thin blue-grey rim (layers/IceLayer.ts), one picture per patch. Near a window edge both epochs
  // are drawn, the older below: the one handing over rises to full by the edge while the other stays full, then the roles
  // swap, so ice in both is never dimmed and the margin moves as a dissolve, not a jump.
  for (const [ice, opacity] of iceDraws(iceShown, otherIce, handover?.share ?? 0))
    ice.masks.forEach((m, i) => {
      layers.push(new IceLayer({
        id: `ice-${m.id}`,
        image: ice.bitmaps[i],
        bounds: iceBounds(m),
        opacity: linearOpacity(opacity),
        _imageCoordinateSystem: COORDINATE_SYSTEM.LNGLAT,
        pickable: false,
        parameters: OVER_ALL,
      }));
    });
  if (coast.length) {
    layers.push(
      new PathLayer<[number, number][]>({
        id: 'modern-coastline',
        data: coast,
        getPath: (d) => d,
        getColor: COAST_COLOUR,
        getWidth: 0.8,
        widthUnits: 'pixels',
        pickable: false,
        coordinateSystem: COORDINATE_SYSTEM.LNGLAT,
        // Over the terrain (same depth) and never hidden by it.
        parameters: OVER_ALL_SOLID,
      }),
    );
  }
  return { layers, era };
}
