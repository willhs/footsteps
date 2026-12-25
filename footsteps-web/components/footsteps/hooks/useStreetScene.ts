// What is round the view close in: the people (and their layers), the dwellings and hearths, the groups the land and herds are
// drawn from, and the village names. All from one data-year pair's morph, through layers/groupsInView.ts.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { LayersList } from '@deck.gl/core';
import { siteClose } from '@/lib/campSiting';
import { drawnGroundZ, groundVersion, subscribeGround } from '@/lib/demTiles';
import type { DwellingTable } from '@/lib/dwellings';
import { hearthsForView, type Hearth } from '@/lib/hearths';
import type { RiverBanks } from '@/lib/riverBanks';
import { loadRivers, type Rivers } from '@/lib/rivers';
import { groupsInView, morphGroupsInView, type GroupsInView, type MorphScene } from '../layers/groupsInView';
import type { Village } from '../layers/mapLabels';
import { newPeopleCache, peopleForMorph, standingPeople, type Person } from '../layers/peopleGen';
import { PeopleLayer, figureBlend, footprintData, routineProps } from '../layers/PeopleLayer';
import { sheltersForGroups, sheltersForTown, type Shelter } from '../layers/shelters';
import { UnitKind } from '../layers/units';
import { viewBounds } from './peopleView';
import type { Region } from './unitRegion';
import type { ViewContext } from './viewContext';

const NO_PEOPLE: readonly Person[] = [];
const NO_SHELTERS: readonly Shelter[] = [];
const NO_VILLAGES: readonly Village[] = [];
const NO_HEARTHS: readonly Hearth[] = [];
const unsited = (lon: number, lat: number): [number, number] => [lon, lat];

/** Steps per data-year pair at which the close-up's dwellings and hearths are rebuilt while scrubbing: each step adds or leaves
 * about 1/40 of the change in homes (a 100-year pair: every 2.5 years). More steps rebuild the instanced homes more often. */
export const SCENE_STAGES = 40;

export default function useStreetScene({
  scene,
  progress,
  ctx,
  size,
  peopleShare,
  villagesShown,
  households,
  dwellings,
  fields,
  smoke,
  banks,
}: {
  /** The pair whose groups are drawn, or null when no units are (useUnitMorph). */
  scene: MorphScene | null;
  /** 0 at `scene.y0`, 1 at `scene.y1`. */
  progress: number;
  ctx: ViewContext;
  size: { width: number; height: number };
  /** How far the groups have become individual people (hooks/peopleView.ts `ViewBlend.people`); 0 draws none. */
  peopleShare: number;
  /** Village names are wanted and the groups are on screen. */
  villagesShown: boolean;
  households: boolean;
  dwellings: DwellingTable | null;
  fields: boolean;
  smoke: boolean;
  banks: RiverBanks;
}): {
  layers: LayersList;
  people: readonly Person[];
  shelters: readonly Shelter[];
  inView: GroupsInView | null;
  hearths: readonly Hearth[];
  villages: readonly Village[];
} {
  const { view, routineEpoch, onGround, wet } = ctx;
  // Street-level zoom: the bands and villages in view become individual people.
  const peopleOn = peopleShare > 0 && !!scene;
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
  const sited = useCallback((lon: number, lat: number, kind: number) => siteClose(rivers, banks, lon, lat, kind), [rivers, banks]);
  const viewBox = peopleOn ? viewBounds(view, size.width, size.height) : null;
  peopleBox.current = viewBox ? stickyBox(peopleBox.current, viewBox) : null; // idempotent: mutate-in-render
  const bounds = peopleBox.current;
  // Each group's people from the last build, so a pan generates only the groups new to the box (idempotent, as peopleBox).
  const [peopleCache] = useState(newPeopleCache);
  const placed = useMemo(() => {
    if (!(peopleOn && scene && bounds)) {
      peopleCache.groups.clear();
      return null;
    }
    return peopleForMorph(morphGroupsInView(scene, bounds, sited), scene.y1, households ? 'households' : 'hearths', banks, peopleCache);
  }, [peopleOn, scene, bounds, households, sited, banks, peopleCache]);
  // On the close-up ground, only those who stand: judged apart from their placing, so a tile landing does not place them again.
  const people = useMemo(() => (placed && wet ? standingPeople(placed, wet) : placed), [placed, wet]);
  const nearerPart = progress < 0.5 ? 'leaving' : 'entering';
  // Not just the steady ones: at an exact data year the pair runs from the year before, and everyone new that year is drawn.
  const shownPeople = useMemo(() => people ? [...people.steady, ...people[nearerPart]] : NO_PEOPLE, [people, nearerPart]);
  // The groups and towns in view, for the dwellings, the land round them (fields) and hearths (smoke).
  // The land is built at the nearer data year (fields are costly, so rebuilt only when the snapped view box, the scene or the nearer
  // year changes). Dwellings and hearths follow the year in SCENE_STAGES steps per pair instead: each group's and town's head count
  // is blended between the two years, so homes are added or left one household at a time as time moves, where the whole scene used to
  // swap at the half-way point (Will, 2026-12-12: "I'm seeing the step function transition").
  const nearTo = progress >= 0.5;
  const sceneWanted = (dwellings || fields || smoke) && peopleOn && !!scene && !!bounds;
  const inView = useMemo(
    () => (sceneWanted && scene && bounds ? groupsInView(scene, bounds, nearTo ? 1 : 0, nearTo ? scene.y1 : scene.y0, sited) : null),
    [sceneWanted, scene, bounds, nearTo, sited],
  );
  // The villages in view, for their names: from the zoom where they are told apart, before the people appear. Where the
  // people are drawn a village stands where they do (by its river), else at its mark.
  const villageBox = useRef<Region | null>(null);
  const villagesWanted = villagesShown && !!scene;
  villageBox.current = villagesWanted ? stickyBox(villageBox.current, viewBounds(view, size.width, size.height)) : null;
  const named = villageBox.current;
  const villages = useMemo(() => {
    if (!villagesWanted || !scene || !named) return NO_VILLAGES;
    return groupsInView(scene, named, nearTo ? 1 : 0, nearTo ? scene.y1 : scene.y0, peopleOn ? sited : unsited)
      .groups.filter((g) => g.kind === UnitKind.Village)
      .map((g): Village => ({ home: g.home!, position: [g.lon, g.lat] }));
  }, [villagesWanted, scene, named, nearTo, peopleOn, sited]);
  const stage = Math.round(progress * SCENE_STAGES) / SCENE_STAGES;
  const staged = useMemo(
    () => ((dwellings || smoke) && sceneWanted && scene && bounds ? groupsInView(scene, bounds, stage, nearTo ? scene.y1 : scene.y0, sited) : null),
    [dwellings, smoke, sceneWanted, scene, bounds, stage, nearTo, sited],
  );
  const shelters = useMemo(
    () => (dwellings && staged
      ? [...sheltersForGroups(staged.groups, staged.year, dwellings, banks), ...staged.towns.flatMap((town) => sheltersForTown(town, staged.year, dwellings, banks))]
      : NO_SHELTERS),
    [dwellings, staged, banks],
  );
  const hearths = useMemo(
    () => (smoke && staged ? hearthsForView(staged.groups, staged.towns, staged.year, banks) : NO_HEARTHS),
    [smoke, staged, banks],
  );
  // Three layers share the people; only their opacity follows the year fraction, so
  // scrubbing changes uniforms and never rebuilds them. A group's people at both
  // years stay put; the ones that leave or arrive fade out or in.
  const groundVer = useSyncExternalStore(subscribeGround, groundVersion, groundVersion);
  const peopleLayers = useMemo(() => {
    if (!people) return [];
    const routine = routineProps(routineEpoch);
    const groundPos = onGround
      ? { getPosition: (p: unknown): [number, number, number] => { const [lon, lat] = (p as Person).position; return [lon, lat, drawnGroundZ(lon, lat)]; } }
      : {};
    return (['steady', 'leaving', 'entering'] as const).map(
      (part) =>
        new PeopleLayer({
          id: part === 'steady' ? 'people' : `people-${part}`,
          data: footprintData(people[part]),
          ...routine,
          ...groundPos,
          updateTriggers: { ...routine.updateTriggers, getPosition: onGround ? groundVer : 0 },
        }),
    );
  }, [people, routineEpoch, onGround, groundVer]);
  const layers = useMemo(
    () =>
      peopleLayers.map((layer, part) =>
        layer.clone({
          // Prints are drawn in pixels (7.5 px for an adult): full size from zoom 16, smaller further out, so a village's hundreds of
          // people do not merge into one pale patch at zoom 12-14 (before 2026-11-28 they kept 7.5 px down to zoom 11.5).
          radiusScale: Math.min(1, Math.max(0.35, 2 ** ((view.zoom - 16) * 0.6))),
          // Close in the newest print becomes the person seen from above, with a shadow (PeopleLayer.ts FIGURE_ZOOM).
          topdown: figureBlend(view.zoom),
          opacity: peopleShare * (part === 0 ? 1 : part === 1 ? 1 - progress : progress),
          visible: peopleShare > 0 && (part === 0 || (part === 1 ? progress < 1 : progress > 0)),
        }),
      ),
    [peopleLayers, peopleShare, progress, view.zoom],
  );
  return { layers, people: shownPeople, shelters, inView, hearths, villages };
}

/** `prev` while it still holds `view` and is under ten times its area; else `view` grown by half its width and height each way. */
export function stickyBox(prev: Region | null, view: Region): Region {
  const w = view.east - view.west;
  const h = view.north - view.south;
  if (prev && view.west >= prev.west && view.east <= prev.east && view.south >= prev.south && view.north <= prev.north
    && (prev.east - prev.west) * (prev.north - prev.south) <= 10 * w * h) return prev;
  return { west: view.west - w / 2, east: view.east + w / 2, south: Math.max(-90, view.south - h / 2), north: Math.min(90, view.north + h / 2) };
}
