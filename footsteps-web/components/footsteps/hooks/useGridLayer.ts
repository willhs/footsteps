import { useEffect, useMemo, useRef, useState } from 'react';
import type { LayersList } from '@deck.gl/core';
import { blendCities } from '@/lib/settlements';
import type { DwellingTable } from '@/lib/dwellings';
import type { Hearth } from '@/lib/hearths';
import { NO_RIVERS, type RiverBanks } from '@/lib/riverBanks';
import type { Shelter } from '../layers/shelters';
import { cityLayers as buildCityLayers } from '../layers/cityLayers';
import { PEOPLE_YEARS } from '@/lib/constants';
import type { Village } from '../layers/mapLabels';
import { anyoneInBox, peoplePerGroup, type GroupsInView, type MorphScene } from '../layers/groupsInView';
import { peoplePerFire } from '@/lib/fires';
import { populationAt } from '@/lib/time';
import type { Person } from '../layers/peopleGen';
import GridYearLayer from '../layers/GridYearLayer';
import { type GridData, type YearGrid } from './gridData';
import { loadGrid, loadGridData } from './gridLoader';
import { afterFirstView } from '@/lib/firstLoadMarks';
import { WORLD, type Region } from './unitRegion';
import {
  ALL_GROUPS_ZOOM,
  brightnessWhenThinned,
  GROUPS_BUILD_ZOOM,
  groupsShown as shareOfGroups,
  nextRegion,
  viewBlend,
  viewBounds,
  type PeopleMode,
  type ViewBlend,
} from './peopleView';
import { DEFAULT_SIZE, DEFAULT_VIEW_CONTEXT, type ViewContext } from './viewContext';
import useGridDots from './useGridDots';
import useHandover from './useHandover';
import useSited from './useSited';
import useStreetScene from './useStreetScene';
import type { DrawnGroups } from './useZoomMarks';
import useUnitMorph from './useUnitMorph';

const regionKey = (r: Region) => `${r.west},${r.south},${r.east},${r.north}`;

/** People drawn from the per-year population images. In `auto` the look follows
 * zoom (see peopleView.ts): firelight (drawn elsewhere, faded by `blend.glow`) far out, unit marks for the
 * cells around the viewport closer in, cross-faded in between.
 *
 * This puts the looks together; each has its owner: the morph between data years (useUnitMorph), what is round the view close
 * in (useStreetScene) and Grid mode's dots (useGridDots). */
export default function useGridLayer({
  year,
  time,
  mode = 'auto',
  ctx = DEFAULT_VIEW_CONTEXT,
  households = false,
  dwellings = null,
  homes3d = false,
  fields = false,
  smoke = false,
  banks = NO_RIVERS,
  nameVillages = false,
  setFeatureCount,
}: {
  year: number;
  /** Continuous year: units morph between the data years either side. */
  time: number;
  mode?: PeopleMode;
  /** The view, screen, globe, routine hour and whether the close-up ground is drawn (viewContext.ts). With the close-up ground,
   * people stand on its drawn height (lib/demTiles.ts drawnGroundZ), where the dwellings and fields are. */
  ctx?: ViewContext;
  /** The settlement model: people stand in households of about 4-5 round their group's spot (layers/households.ts). */
  households?: boolean;
  /** The dwelling table (close-up shelters or trees); the dwellings in view are returned as `shelters` (layers/shelters.ts). Null: none. */
  dwellings?: DwellingTable | null;
  /** The close-up draws 3D dwellings: the households' flat house icons are left out, so the two are not drawn on top
   * of each other (the icons, blended additively, made a cream pancake of every village at zoom 12-14). */
  homes3d?: boolean;
  /** Close-up fields and herds: return the groups in view as `inView` for the land round them (layers/fields.ts) and their
   * animals (layers/herds.ts). */
  fields?: boolean;
  /** Close-up smoke: the hearths in view are returned as `hearths` (lib/hearths.ts). */
  smoke?: boolean;
  /** The drawn rivers' banks (lib/riverBanks.ts): no home, roof, hearth or person's spot is in one. */
  banks?: RiverBanks;
  /** Village names are wanted at this zoom: the villages in view are returned as `villages` (layers/mapLabels.ts). */
  nameVillages?: boolean;
  setFeatureCount: (v: number) => void;
}): {
  layers: LayersList;
  grid: GridData | null;
  /** Past water or ice: groups the model could not place at this year (all lake), or undefined when it did not run. */
  unresolved: YearGrid['units']['unresolved'];
  blend: ViewBlend;
  /** Data years being fetched/decoded for what's on screen, or null when ready. */
  loading: [number, number] | null;
  /** The people on screen: those present at both data years, and those of the nearer year only. What name tags and the
   * featured card are about. */
  people: readonly Person[];
  /** One dwelling per household in view, and roof clusters for towns, at the nearer data year (close-up shelters; else empty). */
  shelters: readonly Shelter[];
  /** The groups and towns in view at the nearer data year (close-up shelters, fields or smoke, people drawn); else null. */
  inView: GroupsInView | null;
  /** One hearth per household in view, where its dwelling would stand (close-up smoke; else empty). */
  hearths: readonly Hearth[];
  /** The villages in view at the nearer data year, where they are drawn (with `nameVillages`; else empty). */
  villages: readonly Village[];
  /** The groups built round the view (from GROUPS_BUILD_ZOOM, before they are drawn): what the far-out fires lead to. */
  scene: MorphScene | null;
  /** The groups' marks as drawn now, or null when none are. */
  drawnGroups: DrawnGroups | null;
  /** The groups of the continuous-time morph are drawn (the `first-groups` load mark). */
  groupsShown: boolean;
  /** Whether a group or town stands in a box, once every group is drawn (ALL_GROUPS_ZOOM) and this place's are built; else null. */
  anyGroupIn: ((box: Region) => boolean) | null;
} {
  const { view, globe } = ctx;
  const size = ctx.size ?? DEFAULT_SIZE;
  const blend = viewBlend(view.zoom, mode);
  const unitsMode = mode !== 'grid';
  const marksOn = !unitsMode || blend.units > 0;
  // Approaching the groups' zoom from the far-out fires: build their data before it is drawn.
  const unitsSoon = unitsMode && view.zoom >= GROUPS_BUILD_ZOOM;
  // Keep the region while it covers the screen; mutate-in-render is idempotent.
  const regionRef = useRef<Region | null>(null);
  regionRef.current =
    !(marksOn || unitsSoon) || !unitsMode
      ? null
      : nextRegion(
          regionRef.current,
          viewBounds(view, size.width, size.height),
          globe ? 0.6 : 0.25,
        );
  const region = regionRef.current ?? WORLD;

  const [grid, setGrid] = useState<YearGrid | null>(null);
  // The year's decoded people arrive well before its whole-map units (which wait behind every view request): the labels that
  // read the grid (the spread note, the estimate panel, hover) take these as soon as the people are drawn.
  const [early, setEarly] = useState<{ year: number; data: GridData } | null>(null);
  useEffect(() => {
    let live = true;
    loadGridData(year)
      .then((data) => {
        if (live) setEarly({ year, data });
      })
      .catch((error) => console.warn('[grid] failed to load the people', year, error));
    return () => {
      live = false;
    };
  }, [year]);
  // Units are one morph between the data years either side of `time`, built from the prefetch zoom on (and kept while
  // there), drawn only once the groups fade in.
  const unitsDrawn = marksOn && unitsMode;
  const morph = useUnitMorph({ wanted: (marksOn || unitsSoon) && unitsMode, time, region });
  const morphScene = morph.scene;
  const { points, share: sitedShare, sited } = useSited(morphScene, view.zoom, banks);
  const morphLayer = useMemo(
    () =>
      morphScene && points
        ? new GridYearLayer({
            id: `units-continuous@${regionKey(morphScene.region)}`,
            data: points,
            units: true,
            morph: true,
            year: morphScene.y1,
            fromYear: morphScene.y0,
            minPx: 1,
            brightness: 1,
            progress: 0,
            pickable: false,
            onReady: () => {},
          })
        : null,
    [morphScene, points],
  );

  useEffect(() => {
    let live = true;
    loadGrid(year)
      .then((snapshot) => {
        if (!live) return;
        setGrid(snapshot);
        setFeatureCount(
          unitsMode ? snapshot.units.length : snapshot.data.length,
        );
        const index = PEOPLE_YEARS.indexOf(year);
        // The neighbouring years, for the next step of the slider: not on screen, so after the first view.
        void afterFirstView().then(() => {
          if (!live) return;
          for (const neighbour of [PEOPLE_YEARS[index - 1], PEOPLE_YEARS[index + 1]]) {
            if (neighbour !== undefined)
              void loadGrid(neighbour).catch((error) => console.warn('[grid] prefetch failed', neighbour, error));
          }
        });
      })
      .catch((error) => {
        if (live) console.warn('[grid] failed to load', year, error);
      });
    return () => {
      live = false;
    };
  }, [year, unitsMode, setFeatureCount]);
  const dots = useGridDots({ year, grid, marksOn, paused: unitsDrawn });

  // The groups take over from the fires only once their data is in: until then the fires stay at full strength (no empty map
  // while it builds), and then the two cross-fade over HANDOVER_MS whatever the zoom is doing.
  const handover = useHandover(!unitsDrawn || !!morphScene);
  const units = blend.units * handover;
  const shownBlend = useMemo(
    () => ({ ...blend, units, glow: 1 - (1 - blend.glow) * handover }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blend.glow, blend.units, blend.minPx, blend.brightness, blend.pickable, blend.people, blend.settle, blend.halo, handover],
  );
  const { minPx, pickable } = blend;
  // The debug `units` mode draws every group at every zoom.
  const groupPeople = useMemo(() => (morphScene ? peoplePerGroup(morphScene) : 0), [morphScene]);
  const shown = mode === 'auto' ? shareOfGroups(view.zoom, groupPeople, peoplePerFire(populationAt(time))) : 1;
  const brightness = brightnessWhenThinned(blend.brightness, shown);
  const everyGroupDrawn = unitsDrawn && morph.built && view.zoom >= ALL_GROUPS_ZOOM;
  // At an end of the pair, or between: all `anyoneInBox` reads, so scrubbing does not ask again every frame.
  const pairShare = morph.progress <= 0 ? 0 : morph.progress >= 1 ? 1 : 0.5;
  const anyGroupIn = useMemo(
    () => (everyGroupDrawn && morphScene ? (box: Region) => anyoneInBox(morphScene, box, pairShare, sited) : null),
    [everyGroupDrawn, morphScene, pairShare, sited],
  );

  const street = useStreetScene({
    scene: unitsDrawn ? morphScene : null,
    progress: morph.progress,
    ctx,
    size,
    peopleShare: blend.people,
    villagesShown: nameVillages && units > 0,
    households,
    dwellings,
    fields,
    smoke,
    banks,
    sited,
  });
  const cityLayers = useMemo(() => {
    if (!unitsMode) return [];
    const cities = (unitsDrawn && morphScene
      ? blendCities(morphScene.citiesFrom, morphScene.citiesTo, morph.progress)
      : grid?.cities ?? []).filter((city) => city.people > 0);
    return cities.length ? buildCityLayers(cities, units, view.zoom) : [];
  }, [grid, unitsMode, units, view.zoom, unitsDrawn, morphScene, morph.progress]);
  // The flat households give way to the close-up's 3D dwellings only once those are built (from street zoom, with the people).
  // Keyed on `homes3d` alone, the groups drew nothing but a faint wash from the close-up's start (zoom 8, CLOSE3D_ZOOM) to street zoom.
  const homesIn3d = homes3d && street.shelters.length > 0;
  const layerList = useMemo(() => {
    if (!unitsDrawn) return dots;
    return [
      ...(morphLayer
        ? [
            morphLayer.clone({
              opacity: units * (1 - blend.people),
              progress: morph.progress,
              minPx,
              brightness,
              pickable,
              settle: blend.settle,
              halo: blend.halo,
              shade: blend.shade,
              homes: homesIn3d ? 0 : 1,
              shown,
              sited: sitedShare,
              visible: units > 0 && blend.people < 1,
            }),
          ]
        : []),
      ...street.layers,
    ];
  }, [unitsDrawn, dots, morphLayer, morph.progress, street.layers, blend.people, units, minPx, brightness, pickable, blend.settle, blend.halo, blend.shade, homesIn3d, shown, sitedShare]);
  return {
    layers: [...layerList, ...cityLayers],
    grid: grid?.year === year ? grid.data : early?.year === year ? early.data : null,
    unresolved: grid?.year === year ? grid.units.unresolved : undefined,
    blend: shownBlend,
    // What the view is waiting on: zoomed in, the unit morph for the visible region.
    loading: unitsDrawn && units > 0 && !morph.built ? morph.years : null,
    people: street.people,
    shelters: street.shelters,
    inView: street.inView,
    hearths: street.hearths,
    villages: street.villages,
    anyGroupIn,
    scene: morphScene,
    drawnGroups: unitsDrawn && morphScene && points ? { scene: morphScene, points, sited: sitedShare, progress: morph.progress } : null,
    groupsShown: unitsDrawn && units > 0 && !!morphScene && morphScene.data.length > 0,
  };
}
