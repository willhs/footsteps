'use client';

// The close-up scene (what you would see standing there), built in one place: the 3D ground of the year, the sky's light, the
// dwellings, the clearings the trees leave, and the fields, as one finished Close3DLayer. The rules are in lib/closeUp.ts.
// Two hooks, because the year's ground (useCloseUpGround.ts) and then the people (useGridLayer) are built between them:
//   `useCloseUp`       view + the page's flags → what is on, and what useGridLayer must build for it
//   `useCloseUpScene`  → the finished background: the flat Earth, or the 3D ground with everything standing on it
// The smoke is not part of the layer: it is drawn over every ground tile (useSmokeLayer.ts).
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Layer, PickingInfo } from '@deck.gl/core';
import { lazy, prefetchAfterFirstView, useLazy } from '@/lib/lazyModule';
import { closeUpRules, standingOnGround, type CloseUpFlags } from '@/lib/closeUp';
import { CLOSE_UP_STEPS, moved, stepAt, type CloseUpStep } from '@/lib/closeUpSteps';
import { loadDwellings, type DwellingTable } from '@/lib/dwellings';
import type { DwellingLook } from '@/lib/dwellingLook';
import { NO_RIVERS, riverBanks, type RiverBanks } from '@/lib/riverBanks';
import { loadRivers } from '@/lib/rivers';
import { sceneLight } from '@/lib/sky';
import { sunPosition } from '@/lib/sunTime';
import NightExtension from '../layers/NightExtension';
import { shelterHoverOf, type Shelter, type ShelterHover } from '../layers/shelters';
import type { CloseUpGround } from './useCloseUpGround';
import useHerds from './useHerds';
import useLand from './useLand';
import type { GridData } from './gridData';
import type { PeopleMode } from './peopleView';
import type { GroupsInView } from '../layers/groupsInView';
import type { TerrainEra } from './useTerrainLayers';

// The 3D ground's code (mesh layers, glTF loaders) loads on first use (lib/lazyModule.ts, docs/ops/first-load.md).
const CLOSE3D_MODULE = lazy(() => import('../layers/Close3DLayer'));
const NIGHT = new NightExtension();

/** `flags` and `dwellingLook` are the page's (usePageFlags.ts, read after mount so the first client render matches the static HTML). */
export function useCloseUp({ flags: on, dwellingLook, zoom, globe, settlements, mode, year }: {
  flags: CloseUpFlags;
  dwellingLook: DwellingLook;
  zoom: number;
  globe: boolean;
  settlements: boolean;
  mode: PeopleMode;
  year: number;
}) {
  // One object while nothing in it changes, so what reads it (the stats panel's note) is not redrawn on every pointer move.
  const rules = useMemo(() => closeUpRules(on, { zoom, globe, settlements, mode, year }), [on, zoom, globe, settlements, mode, year]);
  /** The same rules at another zoom (the camera asks whether a view it is moved to will be lit). */
  const rulesAt = useCallback(
    (at: number) => closeUpRules(on, { zoom: at, globe, settlements, mode, year }),
    [on, globe, settlements, mode, year],
  );
  // The close-up's code is not in the first load; fetch it once the first view is drawn, so zooming in does not wait.
  useEffect(() => (on.close3d ? prefetchAfterFirstView(CLOSE3D_MODULE) : undefined), [on.close3d]);
  // Where the view is between the flat map and the 3D ground (lib/closeUpSteps.ts): what is on screen follows from the step alone.
  const code = useLazy(CLOSE3D_MODULE, rules.on);
  const [lastStep, setStep] = useState<CloseUpStep>('flat');
  const step = stepAt(lastStep, { wanted: rules.on, code: code !== null });
  if (step !== lastStep) setStep(step);
  const onCover = useCallback((covered: boolean) => setStep((s) => moved(s, covered ? 'cover' : 'gap')), []);
  const [dwellings, setDwellings] = useState<DwellingTable | null>(null);
  useEffect(() => {
    if (on.shelters || on.trees) loadDwellings().then(setDwellings).catch((error) => console.warn('[shelters] failed to load', error));
  }, [on.shelters, on.trees]);
  // Nothing stands in a drawn river (lib/riverBanks.ts): the same file the rivers are drawn from, so `?rivers=0` places as before.
  const [banks, setBanks] = useState<RiverBanks>(NO_RIVERS);
  const wantBanks = rules.rivers;
  useEffect(() => {
    // A failed load leaves placement as it is; the rivers are not drawn either.
    if (wantBanks) loadRivers().then((r) => setBanks(riverBanks(r))).catch(() => undefined);
  }, [wantBanks]);
  return {
    flags: on,
    rules,
    rulesAt,
    step,
    /** The 3D ground's code while its layer is mounted, else null. */
    scene: CLOSE_UP_STEPS[step].scene ? code : null,
    /** The 3D ground's report on the view's tiles (Close3DLayer `onCover`). */
    onCover,
    /** `?dwellings=` preview options (lib/dwellingLook.ts). */
    dwellingLook,
    /** The dwelling table (for the hover card's words), once loaded. */
    dwellings,
    /** The drawn rivers' banks: NO_RIVERS with `?rivers=0` or until the file is in. */
    banks,
    /** What useGridLayer must build for the close-up. */
    people: {
      dwellings: rules.dwellings ? dwellings : null,
      homes3d: rules.homes3d && !!dwellings,
      // The groups in view (`inView`), for the land round them, their herds and the wild herds passing them.
      fields: rules.fields || rules.herds || rules.wild,
      smoke: rules.hearths,
      banks,
    },
  };
}

export function useCloseUpScene({
  closeUp, ground, backdrop, era, now, longitude, latitude, lift, shelters: inViewShelters, inView, grid,
}: {
  closeUp: ReturnType<typeof useCloseUp>;
  /** The year's ground and world (useCloseUpGround.ts): made before the people, who stand by the same answer. */
  ground: CloseUpGround;
  /** The flat Earth and the era it shows (useTerrainLayers). */
  backdrop: readonly Layer[];
  era: TerrainEra | null;
  /** The sun clock: night shading, and the close-up's light. */
  now: Date;
  /** Where the light is worked out: one for the view, so round it to keep panning from changing it every frame. */
  longitude: number;
  latitude: number;
  /** Drawn metres the camera is lifted by (views/MapCamera.tsx). */
  lift: number;
  /** From useGridLayer: the dwellings in view, and the groups and towns for the land round them. */
  shelters: readonly Shelter[];
  inView: GroupsInView | null;
  grid: GridData | null;
}) {
  const { flags: on, rules, scene } = closeUp;
  const land = useLand({ enabled: rules.fields, inView, grid });
  const herds = useHerds({ enabled: rules.herds, inView, banks: closeUp.banks, land });
  const light = useMemo(() => (rules.lit ? sceneLight(longitude, latitude, now.getTime()) : null), [rules.lit, longitude, latitude, now]);
  const { shelters, clearings } = useMemo(() => standingOnGround(on, inViewShelters), [on, inViewShelters]);
  // What stands on the 3D ground, in draw order (layers/close3d/features.ts): kept while nothing in it changes, so a render costs nothing.
  const features = useMemo(
    () => scene?.closeUpFeatures({ rivers: rules.rivers, trees: on.trees, clearings, land, shelters, dwellingLook: closeUp.dwellingLook, herds }) ?? null,
    [scene, rules.rivers, on.trees, clearings, land, shelters, closeUp.dwellingLook, herds],
  );
  // The dwelling under the cursor is gone when the set changes (a pan, zoom out or scrub): drop its card rather than leave it stale.
  const [shelterHover, setShelterHover] = useState<ShelterHover | null>(null);
  useEffect(() => setShelterHover(null), [inViewShelters]);

  // The Earth and the 3D ground are shaded by night alike (layers/NightExtension.ts).
  const night = { nightSun: sunPosition(now) };
  // Under the close-up the flat Earth shows beyond the 3D tiles: it hazes into the sky like the ground (without `skyLight` the
  // extension does nothing).
  const haze = scene ? [scene.SKY_BACKDROP] : [];
  const layers: Layer[] = backdrop.map((layer) =>
    layer.clone({ ...night, extensions: [NIGHT, ...haze], ...(light && haze.length ? { skyLight: light } : {}) }),
  );
  // Until its code is in (a deep link straight to the close-up), the flat era images stand in, as while the ground decodes.
  // Mounted before the ground is ready, so the elevation tiles stream while the era pixels and habitat lookup decode.
  if (scene && era && features) {
    const Close3DLayer = scene.default;
    layers.push(
      new Close3DLayer({
        id: 'close3d',
        ...night,
        extensions: [NIGHT],
        ...ground,
        colourTiles: on.terrain_tiles,
        detail: rules.ground,
        weather: rules.weather,
        light,
        groundTop: lift,
        features,
        covered: closeUp.step === 'covered',
        onCover: closeUp.onCover,
        onHover: (info: PickingInfo) => setShelterHover(shelterHoverOf(info)),
      }),
    );
  }
  return { layers, light, shelterHover };
}
