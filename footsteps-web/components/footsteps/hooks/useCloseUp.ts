'use client';

// The close-up scene (what you would see standing there), built in one place: the 3D ground of the year, the sky's light, the
// dwellings, the clearings the trees leave, and the fields, as one finished Close3DLayer. The rules are in lib/closeUp.ts.
// Two hooks, because the people (useGridLayer) are built between them:
//   `useCloseUp`       view + flags → what is on, and what useGridLayer must build for it
//   `useCloseUpScene`  → the finished background: the flat Earth, or the 3D ground with everything standing on it
// The smoke is not part of the layer: it is drawn over every ground tile (useSmokeLayer.ts).
import { useEffect, useMemo, useState } from 'react';
import type { Layer, PickingInfo } from '@deck.gl/core';
import { flags } from '@/lib/flags';
import { lazy, prefetchAfterFirstPeople, useLazy } from '@/lib/lazyModule';
import { closeUpRules, NO_CLOSE_UP_FLAGS, standingOnGround, type CloseUpFlags } from '@/lib/closeUp';
import { loadDwellings, type DwellingTable } from '@/lib/dwellings';
import { parseDwellingLook, PLAIN_LOOK } from '@/lib/dwellingLook';
import { sceneLight } from '@/lib/sky';
import { sunPosition } from '@/lib/sunTime';
import NightExtension from '../layers/NightExtension';
import { shelterHoverOf, type Shelter, type ShelterHover } from '../layers/shelters';
import useCloseUpGround from './useCloseUpGround';
import useLand from './useLand';
import type { GridData } from './gridData';
import type { GroupsInView } from './useGridLayer';
import type { TerrainEra } from './useTerrainLayers';

// The 3D ground's code (mesh layers, glTF loaders) loads on first use (lib/lazyModule.ts, docs/ops/first-load.md).
const CLOSE3D_MODULE = lazy(() => import('../layers/Close3DLayer'));
const NIGHT = new NightExtension();

/** The page's close-up flags, read after mount so the first client render matches the static HTML. */
function useCloseUpFlags(): CloseUpFlags {
  const [read, setRead] = useState(NO_CLOSE_UP_FLAGS);
  useEffect(() => {
    const page = flags();
    setRead({
      close3d: page.enabled('close3d'),
      sky: page.enabled('sky'),
      shelters: page.enabled('shelters'),
      trees: page.enabled('trees'),
      fields: page.enabled('fields'),
      smoke: page.enabled('smoke'),
      ground: page.enabled('ground'),
      weather: page.enabled('weather'),
      rivers: page.enabled('rivers'),
      terrain_tiles: page.enabled('terrain_tiles'),
    });
  }, []);
  return read;
}

export function useCloseUp({ zoom, globe, settlements }: { zoom: number; globe: boolean; settlements: boolean }) {
  const on = useCloseUpFlags();
  const [dwellingLook, setDwellingLook] = useState(PLAIN_LOOK);
  useEffect(() => setDwellingLook(parseDwellingLook(flags().value('dwellings'))), []);
  const rules = closeUpRules(on, { zoom, globe, settlements });
  // The close-up's code is not in the first load; fetch it once the first people are drawn, so zooming in does not wait.
  useEffect(() => (on.close3d ? prefetchAfterFirstPeople(CLOSE3D_MODULE) : undefined), [on.close3d]);
  const [dwellings, setDwellings] = useState<DwellingTable | null>(null);
  useEffect(() => {
    if (on.shelters || on.trees) loadDwellings().then(setDwellings).catch((error) => console.warn('[shelters] failed to load', error));
  }, [on.shelters, on.trees]);
  return {
    flags: on,
    rules,
    /** `?dwellings=` preview options (lib/dwellingLook.ts). */
    dwellingLook,
    /** The dwelling table (for the hover card's words), once loaded. */
    dwellings,
    /** What useGridLayer must build for the close-up. */
    people: {
      dwellings: rules.dwellings ? dwellings : null,
      homes3d: rules.homes3d && !!dwellings,
      onGround: rules.on,
      fields: rules.fields,
      smoke: rules.hearths,
    },
  };
}

export function useCloseUpScene({
  closeUp, time, backdrop, era, now, longitude, latitude, lift, shelters: inViewShelters, inView, grid,
}: {
  closeUp: ReturnType<typeof useCloseUp>;
  time: number;
  /** The flat Earth and the era it shows (useTerrainLayers). */
  backdrop: readonly Layer[];
  era: TerrainEra | null;
  /** The sun clock: night shading, and the close-up's light. */
  now: Date;
  /** Where the light is worked out: one for the view, so round it to keep panning from changing it every frame. */
  longitude: number;
  latitude: number;
  /** Drawn metres the camera is lifted by (useGroundLift.ts). */
  lift: number;
  /** From useGridLayer: the dwellings in view, and the groups and towns for the land round them. */
  shelters: readonly Shelter[];
  inView: GroupsInView | null;
  grid: GridData | null;
}) {
  const { flags: on, rules } = closeUp;
  const code = useLazy(CLOSE3D_MODULE, rules.on);
  const ground = useCloseUpGround(time, rules.on, era);
  const land = useLand({ enabled: rules.fields, inView, grid });
  const light = useMemo(() => (rules.lit ? sceneLight(longitude, latitude, now.getTime()) : null), [rules.lit, longitude, latitude, now]);
  const { shelters, clearings } = useMemo(() => standingOnGround(on, inViewShelters), [on, inViewShelters]);
  // What stands on the 3D ground, in draw order (layers/close3d/features.ts): kept while nothing in it changes, so a render costs nothing.
  const features = useMemo(
    () => code?.closeUpFeatures({ rivers: on.rivers, trees: on.trees, clearings, land, shelters, dwellingLook: closeUp.dwellingLook }) ?? null,
    [code, on.rivers, on.trees, clearings, land, shelters, closeUp.dwellingLook],
  );
  // The dwelling under the cursor is gone when the set changes (a pan, zoom out or scrub): drop its card rather than leave it stale.
  const [shelterHover, setShelterHover] = useState<ShelterHover | null>(null);
  useEffect(() => setShelterHover(null), [inViewShelters]);

  // The Earth and the 3D ground are shaded by night alike (layers/NightExtension.ts).
  const night = { nightSun: sunPosition(now) };
  // Under the close-up the flat Earth shows beyond the 3D tiles: it hazes into the sky like the ground (without `skyLight` the
  // extension does nothing).
  const haze = rules.on && code ? [code.SKY_TINT] : [];
  const layers: Layer[] = backdrop.map((layer) =>
    layer.clone({ ...night, extensions: [NIGHT, ...haze], ...(light && haze.length ? { skyLight: light } : {}) }),
  );
  // Until its code is in (a deep link straight to the close-up), the flat era images stand in, as while the ground decodes.
  // Mounted before the ground is ready, so the elevation tiles stream while the era pixels and habitat lookup decode.
  if (rules.on && era && code && features) {
    const Close3DLayer = code.default;
    layers.push(
      new Close3DLayer({
        id: 'close3d',
        ...night,
        extensions: [NIGHT],
        ...ground,
        colourTiles: on.terrain_tiles,
        detail: on.ground,
        weather: on.weather,
        light,
        groundTop: lift,
        features,
        onHover: (info: PickingInfo) => setShelterHover(shelterHoverOf(info)),
      }),
    );
  }
  return { layers, light, shelterHover, world: ground.world };
}
