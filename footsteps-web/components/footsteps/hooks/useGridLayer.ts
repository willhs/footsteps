import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { drawnGroundZ, groundVersion, subscribeGround } from '@/lib/demTiles';
import type { LayersList } from '@deck.gl/core';
import { blendCities, type AllocatedCity } from '@/lib/settlements';
import type { DwellingTable } from '@/lib/dwellings';
import { hearthsForView, type Hearth } from '@/lib/hearths';
import { siteByWater } from '@/lib/campSiting';
import { loadRivers, type Rivers } from '@/lib/rivers';
import { sheltersForGroups, sheltersForTown, type Shelter, type ShelterGroup, type TownInView } from '../layers/shelters';
import { UnitKind } from '../layers/units';
import { cityLayers as buildCityLayers } from '../layers/cityLayers';
import { PEOPLE_YEARS } from '@/lib/constants';
import type { Village } from '../layers/mapLabels';
import { hash2 } from '@/lib/rng';
import { type GridData, type PointBuffers, type YearGrid } from './gridData';
import { loadGrid, loadGridData, loadUnitMorph, loadViewMorph, prefetchUnitMorph, prefetchViewMorph } from './gridLoader';
import type { MorphPoints } from './unitMorph';
import { WORLD, type Region } from './unitRegion';
import {
  nextRegion,
  viewBlend,
  viewBounds,
  ZOOM,
  type PeopleMode,
  type ViewBlend,
} from './peopleView';
import useYearCrossfade from './useYearCrossfade';
import { DEFAULT_SIZE, DEFAULT_VIEW_CONTEXT, type ViewContext } from './viewContext';
import useHandover from './useHandover';
import useCatchUp from './useCatchUp';
import { bracket } from '@/lib/time';
import GridYearLayer from '../layers/GridYearLayer';
import {
  PeopleLayer,
  figureBlend,
  footprintData,
  peopleForMorph,
  routineProps,
  type MorphGroupInView,
  type Person,
} from '../layers/people';

/** Zoom levels before the groups start to fade in (ZOOM.unitsIn) at which their data starts building, so it is ready on arrival. */
export const UNITS_PREFETCH_ZOOMS = 0.8;

const NO_PEOPLE: readonly Person[] = [];
const NO_SHELTERS: readonly Shelter[] = [];
const NO_VILLAGES: readonly Village[] = [];
/** The groups and towns in view at one data year. */
export type GroupsInView = { year: number; groups: ShelterGroup[]; towns: TownInView[] };
const NO_HEARTHS: readonly Hearth[] = [];

export { gridUrl, type GridData, type YearGrid } from './gridData';
export { loadGrid } from './gridLoader';
export type GridStyle = 'grid' | 'units';
export type GridMode = PeopleMode;
type Scene = {
  year: number;
  fromYear: number;
  data: PointBuffers | MorphPoints;
  style: GridStyle;
  region: Region;
};
/** Steps per data-year pair at which the close-up's dwellings and hearths are rebuilt while scrubbing: each step adds or leaves
 * about 1/40 of the change in homes (a 100-year pair: every 2.5 years). More steps rebuild the instanced homes more often. */
export const SCENE_STAGES = 40;

type SceneSource = { y0: number; y1: number; data: MorphPoints; citiesFrom: AllocatedCity[]; citiesTo: AllocatedCity[] };

/** The named cities inside `bounds` (padded by `pad` degrees) as town groups for the people: `from` their people at the pair's
 * first year, `to` at its second (zero where the city is not there). A city has no analog society. */
export function cityTowns(citiesFrom: readonly AllocatedCity[], citiesTo: readonly AllocatedCity[], bounds: Region, pad = 0.05): MorphGroupInView[] {
  const { west, south, east, north } = bounds;
  const at = new Map<string, MorphGroupInView>();
  const add = (city: AllocatedCity, end: 'from' | 'to') => {
    const [lon, lat] = city.position;
    if (lon < west - pad || lon > east + pad || lat < south - pad || lat > north + pad) return;
    const g = at.get(city.id) ?? { lon, lat, kind: UnitKind.Glow, from: 0, to: 0 };
    g[end] = Math.max(0, city.people);
    at.set(city.id, g);
  };
  for (const city of citiesFrom) add(city, 'from');
  for (const city of citiesTo) add(city, 'to');
  return [...at.values()].filter((g) => g.from > 0 || g.to > 0);
}

/** The groups and towns inside `bounds` (padded), each with its people blended `share` (0..1) of the way from the pair's first year
 * to its second. A group or town at neither year is left out. `year` is the year the dwellings' kinds are read for. */
export function groupsInView(
  scene: SceneSource,
  bounds: Region,
  share: number,
  year: number,
  sited: (lon: number, lat: number, kind: number) => [number, number],
): GroupsInView {
  const pad = 0.05;
  const { west, south, east, north } = bounds;
  const within = (lon: number, lat: number) => lon >= west - pad && lon <= east + pad && lat >= south - pad && lat <= north + pad;
  const pos = scene.data.attributes.getPosition.value;
  const { kind, people: to, fromPeople: from, society } = scene.data.info;
  const groups: ShelterGroup[] = [];
  const towns: TownInView[] = [];
  for (let i = 0; i < kind.length; i++) {
    const lon = pos[i * 2];
    const lat = pos[i * 2 + 1];
    if (!within(lon, lat)) continue;
    // A group at both years grows or shrinks by its blended head count. One that arrives or leaves does so whole, at its own moment
    // in the pair (a stable hash of its place), so arrivals are spread over the pair instead of all landing on one step.
    const moment = hash2(Math.round(lon * 1e4), Math.round(lat * 1e4));
    const count = from[i] > 0 && to[i] > 0 ? from[i] + (to[i] - from[i]) * share : to[i] > 0 ? (share > moment ? to[i] : 0) : share < moment ? from[i] : 0;
    if (count <= 0) continue;
    // A town's plan is drawn for the larger of its two years, as its people's (people.ts `peopleForMorph`), so roofs, lanes and people agree.
    if (kind[i] === UnitKind.Glow) towns.push({ lon, lat, people: count, planPeople: Math.max(from[i], to[i]), society: society[i] });
    else {
      const [x, y] = sited(lon, lat, kind[i]);
      groups.push({ lon: x, lat: y, home: [lon, lat], kind: kind[i], people: count, society: society[i] });
    }
  }
  const cityMost = new Map<string, number>();
  for (const city of [...scene.citiesFrom, ...scene.citiesTo]) cityMost.set(city.id, Math.max(cityMost.get(city.id) ?? 0, city.people));
  for (const city of blendCities(scene.citiesFrom, scene.citiesTo, share))
    if (city.people > 0 && within(city.position[0], city.position[1]))
      towns.push({ lon: city.position[0], lat: city.position[1], people: city.people, planPeople: cityMost.get(city.id) });
  return { year, groups, towns };
}

/** The data-year pair next to (y0, y1) on the `heading` side, or null at either end of PEOPLE_YEARS. */
export function neighbourPair(y0: number, y1: number, heading: 1 | -1): [number, number] | null {
  const i = PEOPLE_YEARS.indexOf(heading > 0 ? y1 : y0);
  const j = i + heading;
  if (i < 0 || j < 0 || j >= PEOPLE_YEARS.length) return null;
  return heading > 0 ? [PEOPLE_YEARS[i], PEOPLE_YEARS[j]] : [PEOPLE_YEARS[j], PEOPLE_YEARS[i]];
}

const regionKey = (r: Region) => `${r.west},${r.south},${r.east},${r.north}`;

/** People drawn from the per-year population images. In `auto` the look follows
 * zoom (see peopleView.ts): firelight (drawn elsewhere, faded by `blend.glow`) far out, unit marks for the
 * cells around the viewport closer in, cross-faded in between. */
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
  nameVillages = false,
  setFeatureCount,
}: {
  year: number;
  /** Continuous year: when set, units morph between the data years either side. */
  time?: number;
  mode?: GridMode;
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
  /** Close-up fields: return the groups in view as `inView` for the land round them (layers/fields.ts). */
  fields?: boolean;
  /** Close-up smoke: the hearths in view are returned as `hearths` (lib/hearths.ts). */
  smoke?: boolean;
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
  /** The groups of the continuous-time morph are drawn (the `first-groups` load mark). */
  groupsShown: boolean;
} {
  const { view, globe, routineEpoch, onGround } = ctx;
  const size = ctx.size ?? DEFAULT_SIZE;
  const blend = viewBlend(view.zoom, mode);
  const style: GridStyle = mode === 'grid' ? 'grid' : 'units';
  const marksOn = mode === 'grid' || blend.units > 0;
  // Approaching the groups' zoom from the far-out fires: build their data before it is drawn.
  const unitsSoon = mode !== 'grid' && view.zoom >= ZOOM.unitsIn - UNITS_PREFETCH_ZOOMS;
  // Keep the region while it covers the screen; mutate-in-render is idempotent.
  const regionRef = useRef<Region | null>(null);
  regionRef.current =
    !(marksOn || unitsSoon) || mode === 'grid'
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
  const [scene, setScene] = useState<Scene | null>(null);
  const [ready, setReady] = useState<Scene | null>(null);
  // Continuous time draws units as one morph between the data years either
  // side of `time` (below), so the discrete year cross-fade is off for them.
  const unitsContinuous = time !== undefined && marksOn && style === 'units';
  // The unit morph is built from the prefetch zoom on (and kept while there), drawn only once the groups fade in.
  const morphWanted = time !== undefined && (marksOn || unitsSoon) && style === 'units';
  const frames = useYearCrossfade(ready, marksOn && !unitsContinuous);
  // Continuous time: the data years either side of `time`.
  const { y0, y1, f } = bracket(time ?? year);
  const [morphScene, setMorphScene] = useState<{
    y0: number;
    y1: number;
    region: Region;
    data: MorphPoints;
    citiesFrom: AllocatedCity[];
    citiesTo: AllocatedCity[];
  } | null>(null);
  // Which way time last moved (1 later, -1 earlier): the pair ahead is built before the scrub reaches it.
  const heading = useRef<1 | -1>(1);
  const lastTime = useRef(time ?? year);
  if ((time ?? year) !== lastTime.current) {
    heading.current = (time ?? year) > lastTime.current ? 1 : -1;
    lastTime.current = time ?? year;
  }
  useEffect(() => {
    if (!morphWanted) {
      setMorphScene(null);
      return;
    }
    let live = true;
    let whole = false;
    // First the view's own groups (a first load, or a year not built yet), then the ordinary morph from the whole years.
    loadViewMorph(y0, y1, region)
      ?.then((view) => {
        if (live && !whole) setMorphScene({ y0, y1, region, ...view });
      })
      .catch((error) => console.warn('[grid] failed to build the view', y0, y1, error));
    // The next pair's view too, in the view worker beside this one: the scrub's first sight of that pair.
    const ahead = neighbourPair(y0, y1, heading.current);
    if (ahead) prefetchViewMorph(ahead[0], ahead[1], region);
    Promise.all([loadUnitMorph(y0, y1, region), loadGrid(y0), loadGrid(y1)])
      .then(([data, from, to]) => {
        whole = true;
        if (!live) return;
        setMorphScene({ y0, y1, region, data, citiesFrom: from.cities ?? [], citiesTo: to.cities ?? [] });
        // Then the next pair the way time is moving, so the scrub crosses into it without a wait.
        const next = neighbourPair(y0, y1, heading.current);
        if (next) prefetchUnitMorph(next[0], next[1], region);
      })
      .catch((error) => console.warn('[grid] failed to morph', y0, y1, error));
    return () => {
      live = false;
    };
  }, [morphWanted, y0, y1, region]);
  const morphLayer = useMemo(
    () =>
      morphScene
        ? new GridYearLayer({
            id: `units-continuous@${regionKey(morphScene.region)}`,
            data: morphScene.data,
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
    [morphScene],
  );
  // While the next pair builds, hold the old morph at its nearer end. The drawn time then glides from that end to `time`
  // once the pair lands (useCatchUp), instead of snapping across the gap the wait left.
  const morphFresh = !!morphScene && morphScene.y0 === y0 && morphScene.y1 === y1;
  const morphTarget = morphScene
    ? morphFresh
      ? (time ?? year)
      : Math.min(morphScene.y1, Math.max(morphScene.y0, time ?? year))
    : (time ?? year);
  // With no morph on screen nothing draws the glide, so the time passes straight through (no re-render every frame).
  const morphTime = useCatchUp(morphTarget, morphScene ? morphScene.y1 - morphScene.y0 : Infinity);
  const morphProgress = morphScene && morphScene.y1 > morphScene.y0
    ? Math.min(1, Math.max(0, (morphTime - morphScene.y0) / (morphScene.y1 - morphScene.y0)))
    : 0;
  const target = useRef(scene);
  target.current =
    scene?.year === year && scene.style === style && scene.region === region
      ? scene
      : null;
  useEffect(() => {
    if (!marksOn) {
      setReady(null);
      setScene(null);
    }
  }, [marksOn]);

  useEffect(() => {
    let live = true;
    loadGrid(year)
      .then((snapshot) => {
        if (!live) return;
        setGrid(snapshot);
        setFeatureCount(
          style === 'units' ? snapshot.units.length : snapshot.data.length,
        );
        const index = PEOPLE_YEARS.indexOf(year);
        for (const neighbour of [
          PEOPLE_YEARS[index - 1],
          PEOPLE_YEARS[index + 1],
        ]) {
          if (neighbour !== undefined)
            void loadGrid(neighbour).catch((error) =>
              console.warn('[grid] prefetch failed', neighbour, error),
            );
        }
      })
      .catch((error) => {
        if (live) console.warn('[grid] failed to load', year, error);
      });
    return () => {
      live = false;
    };
  }, [year, style, setFeatureCount]);

  // Prepare a union against the year that will actually precede it. A queued
  // request waits for the active fade, so rapid reversal cannot use stale endpoints.
  useEffect(() => {
    if (unitsContinuous || !marksOn || !grid || grid.year !== year || frames.length === 2)
      return;
    if (
      grid.year === ready?.year &&
      style === ready.style &&
      region === ready.region
    )
      return;
    let live = true;
    const fromYear = ready?.year ?? grid.year;
    const data =
      style === 'units'
        ? loadUnitMorph(fromYear, grid.year, region)
        : Promise.resolve(grid.gridPoints);
    data
      .then((data) => {
        if (live) setScene({ year: grid.year, fromYear, data, style, region });
      })
      .catch((error) => {
        if (live) console.warn('[grid] failed to prepare transition', error);
      });
    return () => {
      live = false;
    };
  }, [
    unitsContinuous,
    marksOn,
    year,
    grid,
    ready?.year,
    ready?.style,
    ready?.region,
    frames.length,
    style,
    region,
  ]);

  const first = frames[0]?.snapshot;
  const second = frames[1]?.snapshot;
  const staging =
    scene !== ready &&
    target.current === scene &&
    frames.length < 2 &&
    scene?.fromYear === (ready?.year ?? scene?.year)
      ? scene
      : null;
  const layers = useMemo(
    () =>
      [first, second, staging, ready]
        .filter(
          (snapshot, index, snapshots) =>
            snapshot && snapshots.indexOf(snapshot) === index,
        )
        .flatMap((snapshot) =>
          snapshot
            ? [
                {
                  snapshot,
                  layer: new GridYearLayer({
                    id: `${snapshot.style}-${snapshot.year}${snapshot.style === 'units' ? `@${regionKey(snapshot.region)}` : ''}`,
                    data: snapshot.data,
                    units: snapshot.style === 'units',
                    morph: snapshot.style === 'units',
                    year: snapshot.year,
                    fromYear: snapshot.fromYear,
                    minPx: 1,
                    brightness: 1,
                    progress: 1,
                    pickable: false,
                    onReady: () => {
                      if (target.current === snapshot) setReady(snapshot);
                    },
                  }),
                },
              ]
            : [],
        ),
    [first, second, staging, ready],
  );

  // The groups take over from the fires only once their data is in: until then the fires stay at full strength (no empty map
  // while it builds), and then the two cross-fade over HANDOVER_MS whatever the zoom is doing.
  const handover = useHandover(!unitsContinuous || !!morphScene);
  const units = blend.units * handover;
  const shownBlend = useMemo(
    () => ({ ...blend, units, glow: 1 - (1 - blend.glow) * handover }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [blend.glow, blend.units, blend.minPx, blend.brightness, blend.pickable, blend.people, blend.settle, blend.halo, handover],
  );
  const { minPx, brightness, pickable } = blend;

  // Street-level zoom: the bands and villages in view become individual people.
  const peopleOn = unitsContinuous && blend.people > 0 && !!morphScene;
  // The box the people, homes, fields and hearths are built for: the view grown by half its size each way, kept while the view
  // stays inside it. Snapping the view to 0.02° rebuilt them (a scan of every group of the year and a re-upload of every
  // footprint) every ~150 px of a pan at street zoom; now only when the view leaves the box, or the box grows far past it.
  const peopleBox = useRef<Region | null>(null);
  // Close in, camps and villages near a mapped river stand on its bank (lib/campSiting.ts): the rivers load with the close-up anyway.
  const [rivers, setRivers] = useState<Rivers | null>(null);
  useEffect(() => {
    if (!peopleOn || rivers) return;
    let live = true;
    loadRivers().then((r) => live && setRivers(r)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [peopleOn, rivers]);
  const sited = (lon: number, lat: number, kind: number): [number, number] =>
    kind === UnitKind.Glow ? [lon, lat] : siteByWater(rivers, lon, lat);
  const viewBox = peopleOn ? viewBounds(view, size.width, size.height) : null;
  peopleBox.current = viewBox ? stickyBox(peopleBox.current, viewBox) : null; // idempotent: mutate-in-render as regionRef above
  const bounds = peopleBox.current;
  const boundsKey = bounds ? [bounds.west, bounds.south, bounds.east, bounds.north].join() : '';
  const people = useMemo(() => {
    if (!peopleOn || !morphScene || !bounds) return null;
    const pad = 0.05;
    const { west, south, east, north } = bounds;
    const pos = morphScene.data.attributes.getPosition.value;
    const { kind, people: to, fromPeople: from, society } = morphScene.data.info;
    const groups: MorphGroupInView[] = [];
    for (let i = 0; i < kind.length; i++) {
      const lon = pos[i * 2];
      const lat = pos[i * 2 + 1];
      if (lon < west - pad || lon > east + pad || lat < south - pad || lat > north + pad) continue;
      if (from[i] > 0 || to[i] > 0) {
        const [x, y] = sited(lon, lat, kind[i]);
        groups.push({ lon: x, lat: y, home: [lon, lat], kind: kind[i], from: from[i], to: to[i], society: society[i] });
      }
    }
    // Named historical cities are towns too: their people at the pair's two years, standing along their lanes like a glow
    // cell's (towns share what the view's cap leaves after the bands, camps and villages: people.ts `allotDrawn`).
    groups.push(...cityTowns(morphScene.citiesFrom, morphScene.citiesTo, bounds, pad));
    return peopleForMorph(groups, morphScene.y1, households ? 'households' : 'hearths');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peopleOn, morphScene, boundsKey, households, rivers]);
  const nearerPart = morphProgress < 0.5 ? 'leaving' : 'entering';
  // Not just the steady ones: at an exact data year the pair runs from the year before, and everyone new that year is drawn.
  const shownPeople = useMemo(() => people ? [...people.steady, ...people[nearerPart]] : NO_PEOPLE, [people, nearerPart]);
  // The groups and towns in view, for the dwellings, the land round them (fields) and hearths (smoke).
  // The land is built at the nearer data year (fields are costly, so rebuilt only when the snapped view box, the scene or the nearer
  // year changes). Dwellings and hearths follow the year in SCENE_STAGES steps per pair instead: each group's and town's head count
  // is blended between the two years, so homes are added or left one household at a time as time moves, where the whole scene used to
  // swap at the half-way point (Will, 2026-12-12: "I'm seeing the step function transition").
  const nearTo = morphProgress >= 0.5;
  const sceneWanted = (dwellings || fields || smoke) && peopleOn && !!morphScene && !!bounds;
  const inView = useMemo(
    () => (sceneWanted ? groupsInView(morphScene!, bounds!, nearTo ? 1 : 0, nearTo ? morphScene!.y1 : morphScene!.y0, sited) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sceneWanted, morphScene, boundsKey, nearTo, rivers],
  );
  // The villages in view, for their names: from the zoom where they are told apart, before the people appear. Where the
  // people are drawn a village stands where they do (by its river), else at its mark.
  const villageBox = useRef<Region | null>(null);
  const villagesWanted = nameVillages && unitsContinuous && units > 0 && !!morphScene;
  villageBox.current = villagesWanted ? stickyBox(villageBox.current, viewBounds(view, size.width, size.height)) : null;
  const named = villageBox.current;
  const namedKey = named ? [named.west, named.south, named.east, named.north].join() : '';
  const villages = useMemo(() => {
    if (!villagesWanted || !morphScene || !named) return NO_VILLAGES;
    const at = peopleOn ? sited : (lon: number, lat: number): [number, number] => [lon, lat];
    return groupsInView(morphScene, named, nearTo ? 1 : 0, nearTo ? morphScene.y1 : morphScene.y0, at)
      .groups.filter((g) => g.kind === UnitKind.Village)
      .map((g): Village => ({ home: g.home!, position: [g.lon, g.lat] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [villagesWanted, morphScene, namedKey, nearTo, peopleOn, rivers]);
  const stage = Math.round(morphProgress * SCENE_STAGES) / SCENE_STAGES;
  const staged = useMemo(
    () => ((dwellings || smoke) && sceneWanted ? groupsInView(morphScene!, bounds!, stage, nearTo ? morphScene!.y1 : morphScene!.y0, sited) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dwellings, smoke, sceneWanted, morphScene, boundsKey, stage, nearTo, rivers],
  );
  const shelters = useMemo(
    () => (dwellings && staged
      ? [...sheltersForGroups(staged.groups, staged.year, dwellings), ...staged.towns.flatMap((town) => sheltersForTown(town, staged.year, dwellings))]
      : NO_SHELTERS),
    [dwellings, staged],
  );
  const hearths = useMemo(
    () => (smoke && staged ? hearthsForView(staged.groups, staged.towns, staged.year) : NO_HEARTHS),
    [smoke, staged],
  );
  // Three layers share the people; only their opacity follows the year fraction, so
  // scrubbing changes uniforms and never rebuilds them. A group's people at both
  // years stay put; the ones that leave or arrive fade out or in.
  const groundVer = useSyncExternalStore(subscribeGround, groundVersion, groundVersion);
  const peopleLayers = useMemo(
    () =>
      people
        ? (['steady', 'leaving', 'entering'] as const).map(
            (part) => {
              const routine = routineProps(routineEpoch);
              return new PeopleLayer({
                id: part === 'steady' ? 'people' : `people-${part}`,
                data: footprintData(people[part]),
                ...routine,
                ...(onGround ? { getPosition: (p: unknown) => { const [lon, lat] = (p as Person).position; return [lon, lat, drawnGroundZ(lon, lat)]; } } : {}),
                updateTriggers: { ...routine.updateTriggers, getPosition: onGround ? groundVer : 0 },
              });
            },
          )
        : [],
    [people, routineEpoch, onGround, groundVer],
  );
  const cityLayers = useMemo(() => {
    const cities = (unitsContinuous && morphScene
      ? blendCities(morphScene.citiesFrom, morphScene.citiesTo, morphProgress)
      : grid?.cities ?? []).filter((city) => city.people > 0);
    if (style !== 'units' || !cities.length) return [];
    return buildCityLayers(cities, units, view.zoom);
  }, [grid, style, units, view.zoom, unitsContinuous, morphScene, morphProgress]);
  // The flat households give way to the close-up's 3D dwellings only once those are built (from street zoom, with the people).
  // Keyed on `homes3d` alone, the groups drew nothing but a faint wash from the close-up's start (zoom 8, CLOSE3D_ZOOM) to street zoom.
  const homesIn3d = homes3d && shelters.length > 0;
  const layerList = useMemo(() => {
    if (unitsContinuous) {
      return [
        ...(morphLayer
          ? [
              morphLayer.clone({
                opacity: units * (1 - blend.people),
                progress: morphProgress,
                minPx,
                brightness,
                pickable,
                settle: blend.settle,
                halo: blend.halo,
                homes: homesIn3d ? 0 : 1,
                visible: units > 0 && blend.people < 1,
              }),
            ]
          : []),
        ...peopleLayers.map((layer, part) =>
          layer.clone({
            // Prints are drawn in pixels (7.5 px for an adult): full size from zoom 16, smaller further out, so a village's hundreds of
            // people do not merge into one pale patch at zoom 12-14 (before 2026-11-28 they kept 7.5 px down to zoom 11.5).
            radiusScale: Math.min(1, Math.max(0.35, 2 ** ((view.zoom - 16) * 0.6))),
            // Close in the newest print becomes the person seen from above, with a shadow (people.ts FIGURE_ZOOM).
            topdown: figureBlend(view.zoom),
            opacity: blend.people * (part === 0 ? 1 : part === 1 ? 1 - morphProgress : morphProgress),
            visible: blend.people > 0 && (part === 0 || (part === 1 ? morphProgress < 1 : morphProgress > 0)),
          }),
        ),
      ];
    }
    const markList = layers.map(({ snapshot, layer }) => {
      const frame = frames.find((frame) => frame.snapshot === snapshot);
      // The incoming union already contains the outgoing marks. Draw it alone;
      // persistent bands retain full alpha while only gains/losses fade.
      const modeChanged = second && first?.style !== second.style;
      const superseded =
        (second?.style === 'units' || modeChanged) && snapshot !== second;
      const eased = frame ? Math.pow(frame.opacity, 2.2) : 0;
      return layer.clone(
        snapshot.style === 'units'
          ? {
              opacity: frame ? units : 0,
              progress: modeChanged ? 1 : eased,
              minPx,
              brightness,
              homes: homesIn3d ? 0 : 1,
              pickable: pickable && frame?.opacity === 1,
              visible: !!frame && !superseded && units > 0,
            }
          : {
              opacity: frame ? (modeChanged ? 1 : eased) : 0,
              visible: !!frame && !superseded,
            },
      );
    });
    return markList;
  }, [
    unitsContinuous,
    morphLayer,
    morphProgress,
    peopleLayers,
    blend.people,
    layers,
    frames,
    first,
    second,
    units,
    minPx,
    brightness,
    pickable,
    homesIn3d,
  ]);
  // What the view is waiting on: zoomed in, the unit morph for the visible region.
  const unitsWaiting =
    unitsContinuous &&
    units > 0 &&
    !(
      morphScene &&
      morphScene.y0 === y0 &&
      morphScene.y1 === y1 &&
      morphScene.region === region
    );
  return {
    layers: [...layerList, ...cityLayers],
    grid: grid?.year === year ? grid.data : early?.year === year ? early.data : null,
    unresolved: grid?.year === year ? grid.units.unresolved : undefined,
    blend: shownBlend,
    loading: unitsWaiting ? [y0, y1] : null,
    people: shownPeople,
    shelters,
    inView,
    hearths,
    villages,
    groupsShown: unitsContinuous && units > 0 && !!morphScene && morphScene.data.length > 0,
  };
}

/** `prev` while it still holds `view` and is under ten times its area; else `view` grown by half its width and height each way. */
export function stickyBox(prev: Region | null, view: Region): Region {
  const w = view.east - view.west;
  const h = view.north - view.south;
  if (prev && view.west >= prev.west && view.east <= prev.east && view.south >= prev.south && view.north <= prev.north
    && (prev.east - prev.west) * (prev.north - prev.south) <= 10 * w * h) return prev;
  return { west: view.west - w / 2, east: view.east + w / 2, south: Math.max(-90, view.south - h / 2), north: Math.min(90, view.north + h / 2) };
}
