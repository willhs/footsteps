'use client';

import { useState, useEffect, useRef, useMemo, memo, useCallback } from 'react';
import { FIRST_GLOBE, FIRST_GROUPS, FIRST_PEOPLE, markOnce } from '@/lib/firstLoadMarks';
import { prefetchAfterFirstView, useLazy } from '@/lib/lazyModule';
import useTerrainLayers from '@/components/footsteps/hooks/useTerrainLayers';
import { useCloseUp, useCloseUpScene } from '@/components/footsteps/hooks/useCloseUp';
import type { Layer, LayersList } from '@deck.gl/core';
import SupportingText from '@/components/footsteps/overlays/SupportingText';
import { MapCanvas, useMapCamera } from '@/components/footsteps/views/MapCamera';
import FrameRate from '@/components/ui/FrameRate';
import useGlobeViewState from '@/components/footsteps/hooks/useGlobeViewState';
import VizToggles from '@/components/ui/VizToggles';
import PhoneSheet from '@/components/ui/PhoneSheet';
import CameraButtons from '@/components/ui/CameraButtons';
import { cameraActions } from '@/lib/touchCamera';
import ControlRow from '@/components/ui/ControlRow';
import { personCard } from '@/components/footsteps/layers/personCard';
import type { Person } from '@/components/footsteps/layers/peopleGen';
import { nearestDataYear, populationAt } from '@/lib/time';
import { provenance, tierAt } from '@/lib/provenance';
import useSmokeLayer from '@/components/footsteps/hooks/useSmokeLayer';
import useCloseUpGround from '@/components/footsteps/hooks/useCloseUpGround';
import useGroundWet from '@/components/footsteps/hooks/useGroundWet';
import useWildHerds from '@/components/footsteps/hooks/useWildHerds';

import useGridLayer from '@/components/footsteps/hooks/useGridLayer';
import usePresenceLayers from '@/components/footsteps/hooks/usePresenceLayers';
import useNameBook from '@/components/footsteps/hooks/useNameBook';
import { VILLAGE_ZOOM, villageVisibility } from './layers/mapLabels';
import { tagVisibility } from './layers/personTags';
import MapLabels from './overlays/MapLabels';
import { FOLLOW_DAY, SOUND_BUTTON } from './overlays/aliveLazy';
import GroundingPanel from './overlays/GroundingPanel';
import { AVATAR_3D } from './overlays/avatarLazy';

import { groundingFacts } from './layers/grounding';
import { PEOPLE_MODES, showsGroups, type PeopleMode } from './hooks/peopleView';
import { UnitKind } from './layers/units';
import HoverCard from './overlays/HoverCard';
import { ESTIMATE_PANEL } from './overlays/estimateLazy';
import DataLegend, { TerrainPanel, useLegendNotes } from './overlays/DataLegend';

import FeaturedPerson from './overlays/FeaturedPerson';
import useRegionalGroup from './hooks/useRegionalGroup';
import useLargestSettlement from './hooks/useLargestSettlement';
import useOtherHumansLayer from './hooks/useOtherHumansLayer';
import OtherHumansTooltip from './overlays/OtherHumansTooltip';
import useHoverPoint, { type HoverPoint, type Unproject } from './hooks/useHoverPoint';
import usePublishHeight from './hooks/usePublishHeight';
import usePageFlags from './hooks/usePageFlags';
import useSunDial from './hooks/useSunDial';
import useFeaturedPerson from './hooks/useFeaturedPerson';
import useEmptyViewNote from './hooks/useEmptyViewNote';
import { screenSize, type ViewContext } from './hooks/viewContext';
import { dayRequest, personSelection, selectionFromClick, type Selection } from './selection';
import { epochHour } from '@/lib/routine';
import { DEFAULT_RENDER_MODE } from '@/lib/pageFlags';
import { SettlementNote } from './SettlementNote';
import FirstHints from './FirstHints';

import { pastWaterNote } from '@/lib/pastWater';
import { iceNote } from '@/lib/iceSheets';
import useScenariosInView from './hooks/useScenariosInView';
import { spreadNote } from '@/lib/adjustedSpread';
import TimeOfDayDial from '@/components/ui/TimeOfDayDial';
import FeaturesMenu from '@/components/ui/FeaturesMenu';
import { loadGroups, type GroupTable } from '@/lib/theirGroup';
import { whoTheyKnew } from '@/lib/whoTheyKnew';
import { knewRingsLayer } from './layers/knewRings';


import ShelterTooltip from './overlays/ShelterTooltip';
import { shelterHoverOf } from './layers/shelters';

// The look follows zoom ('auto', lib/pageFlags.ts). ?mode=units|grid is a debug override and also reveals the mode button.
const RENDER_MODE_LABEL: Record<PeopleMode, string> = { auto: 'Auto', grid: 'Grid', units: 'Units' };
const UNIT_KIND_LABEL: Record<number, string> = {
  [UnitKind.Band]: 'A forager band',
  [UnitKind.Village]: 'A farming village',
  [UnitKind.Camp]: 'A herding camp',
  [UnitKind.Glow]: 'A town or city',
};

interface FootstepsVizProps {
  /** Continuous year; data years are points along it. */
  time: number;
  /** Reports the data years still loading for the current view (null = ready). */
  onLoadingChange?: (loading: [number, number] | null) => void;
}

function FootstepsViz({ time, onLoadingChange }: FootstepsVizProps) {
  // Views that can only show whole data years use the nearest one; the glow
  // mixes the two data years either side of `time`.
  const year = nearestDataYear(time);

  // Everything the browser alone knows (query string, cookie) is applied after mount (hooks/usePageFlags.ts): the static HTML and the
  // first client render both use the defaults, or React throws hydration error #418. Which flags are on by default: lib/flagRegistry.js.
  const { page, setGlobe, setHumans, setRenderMode } = usePageFlags();
  const { renderMode, settlements, globe: is3DMode, hover: hoverCard } = page;
  // The zoom-chosen view (or `?mode=units`) draws groups and people; `?mode=grid` one dot per cell.
  const peopleView = showsGroups(renderMode);

  const { viewState, onViewStateChange, isZooming, isPanning } =
    useGlobeViewState();
  // The sun clock and the time-of-day dial (hooks/useSunDial.ts). The daily routine's plans (lib/routine.ts) are keyed on the hour of
  // the sun clock, so they are rebuilt once an hour, not every tick.
  const { now, lightLon, lightLat, shownHour, shownPhase, turnDial } = useSunDial(viewState);
  const routineEpoch = page.routine ? epochHour(now.getTime()) : null;
  // `?explain=1` (lib/estimate.ts): a quiet "How is this estimated?" link opens a panel naming the sources, methods and a confidence word.
  const [explainOpen, setExplainOpen] = useState(false);

  const [featureCount, setFeatureCount] = useState<number>(0);

  // Zoomed in, the close-up: the 3D landscape and what stands on it (hooks/useCloseUp.ts, rules in lib/closeUp.ts). Its camera (the
  // lift, the far plane and zooming onto the ground) is views/MapCamera.tsx.
  const closeUp = useCloseUp({
    flags: page.closeUp, dwellingLook: page.dwellingLook, zoom: viewState.zoom, globe: is3DMode, settlements, mode: renderMode, year,
  });
  const close3d = closeUp.rules.on;
  const size = screenSize();
  const camera = useMapCamera({ view: viewState, onViewStateChange, rules: closeUp.rules, rulesAt: closeUp.rulesAt, heightPx: size?.height });
  // The Earth of each era is the only background (the flat "Plain" fill was removed on 2026-11-28).
  const terrain = useTerrainLayers(time, close3d, viewState.zoom, closeUp.covered);
  // The close-up's ground for the year, and where it is water or ice (lib/worldAt.ts): what stands there is judged by it.
  const closeUpGround = useCloseUpGround(time, close3d, terrain.era, closeUp.banks);
  const wet = useGroundWet(closeUpGround.world, close3d);
  // What every map hook needs to know about the view, built once (hooks/viewContext.ts).
  const ctx: ViewContext = { view: viewState, camera: camera.viewState, size, globe: is3DMode, routineEpoch, onGround: close3d, wet };
  // The 3D person (`?avatar=0` off): fetch its code once the first view is up, so a click shows the figure without waiting for it.
  useEffect(() => (page.avatar ? prefetchAfterFirstView(AVATAR_3D) : undefined), [page.avatar]);

  const legendNotes = useLegendNotes();
  const unprojectRef = useRef<Unproject | null>(null);
  const { point: hoverPoint, touch, bind: hoverBind } = useHoverPoint({
    enabled: hoverCard,
    suspended: isZooming || isPanning,
    unprojectRef,
  });

  // `?sheet=1`, on a touch screen (docs/ops/mobile.md): the card column in a bottom sheet, or a side panel on
  // its side. The attribute lets app/globals.css move the time bar and controls clear of it.
  const sheet = page.sheet && touch;
  useEffect(() => {
    if (!sheet) return;
    document.documentElement.dataset.phoneSheet = '';
    return () => void delete document.documentElement.dataset.phoneSheet;
  }, [sheet]);

  // Other kinds of human (Neanderthals, Denisovans, ...): ?humans=0 or the Features menu turns it off.
  const otherHumans = useOtherHumansLayer({ enabled: page.humans, time, ctx, banks: closeUp.banks });

  const [selection, setSelection] = useState<Selection | null>(null);
  const selectedPlace = selection?.place ?? null;
  const selectedGroup = selection?.group ?? null;
  const selectedPerson = selection?.person ?? null;
  // Touch screens cannot hover: the tapped spot is the one the hover card (and its lines) are about.
  const tappedPoint = useMemo(
    () => (touch && hoverCard && selection ? { x: 0, y: 0, lon: selection.place[0], lat: selection.place[1] } : null),
    [touch, hoverCard, selection],
  );
  const lookPoint = touch ? tappedPoint : hoverPoint;
  // `?theirgroup=1` (lib/theirGroup.ts): what was recorded for the analog society of the person's group.
  // Fetched when a person is first opened, not on page load.
  // `?lived=1` (lib/howTheyLived.ts, a trial) adds belief, conflict and trade rows to the same block, from the same table.
  const [groups, setGroups] = useState<GroupTable | null>(null);
  const wantsGroups = !!selectedPerson && (page.theirgroup || page.lived);
  useEffect(() => {
    if (wantsGroups) loadGroups().then(setGroups).catch((error) => console.warn('[their group] failed to load', error));
  }, [wantsGroups]);
  // Imagined names (lib/names.ts) on the map and the cards: ?names=0 turns them off. The library and its sound data load once a name
  // is about to show: close enough for village names, or a person opened.
  const names = useNameBook(page.names && (viewState.zoom >= VILLAGE_ZOOM.from || !!selectedPerson));
  const nameVillages = page.names && !is3DMode && viewState.zoom > VILLAGE_ZOOM.from;
  const { layers: gridLayers, grid, unresolved, blend, loading, people, shelters, inView, hearths, villages, groupsShown, anyGroupIn } = useGridLayer({
    year,
    time,
    mode: renderMode,
    ctx,
    households: settlements,
    ...closeUp.people,
    nameVillages,
    setFeatureCount,
  });

  // `?knew=1` (lib/whoTheyKnew.ts, a trial): rings round a selected forager band for the people they gathered with and knew.
  const knewAt: [number, number] | null = !page.knew
    ? null
    : selectedPerson && !selectedPerson.kindOfHuman && selectedPerson.groupKind === UnitKind.Band
      ? [selectedPerson.position[0], selectedPerson.position[1]]
      : selectedGroup?.kind === UnitKind.Band && selectedPlace
        ? selectedPlace
        : null;
  const knew = useMemo(() => (grid && knewAt ? whoTheyKnew(grid, knewAt[0], knewAt[1]) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [grid, knewAt?.[0], knewAt?.[1]]);
  const knewLayer = useMemo(() => knewRingsLayer(knew), [knew]);

  const { layers: sceneBackground, light, shelterHover } = useCloseUpScene({
    closeUp,
    ground: closeUpGround,
    backdrop: terrain.layers,
    era: terrain.era,
    now,
    longitude: lightLon,
    latitude: lightLat,
    lift: camera.lift,
    shelters,
    inView,
    grid,
  });

  const smokeLayers = useSmokeLayer({ enabled: closeUp.flags.smoke && !is3DMode && blend.people > 0, hearths, ctx, world: closeUpGround.world });

  // Close-up prototypes, off until Will picks (docs/ops/close-up-alive.md).
  const wild = useWildHerds({ enabled: closeUp.rules.wild, inView, ctx, world: closeUpGround.world, time, now });
  const sound = useLazy(SOUND_BUTTON, page.sound);
  const followDay = useLazy(FOLLOW_DAY, page.follow);
  const estimatePanel = useLazy(ESTIMATE_PANEL, explainOpen);
  const [followLayers, setFollowLayers] = useState<Layer[]>([]);
  const [followed, setFollowed] = useState<Person | null>(null);

  // The regional group (the level above a camp, the settlement model only): a hover-card line for the group under the cursor. Close in,
  // where groups can be picked one by one. Its soft tint (nested squares round the cursor) was removed on 2026-11-28: it read as a
  // stray light, not a group.
  const regionOn = settlements && blend.pickable && peopleView;
  // The left column swaps its legend for the hover card while the cursor is on the map; over the column itself
  // (to reach the legend or "About the data") there is no card, so the legend comes back.
  const columnRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<HTMLDivElement | null>(null);
  usePublishHeight(controlsRef, '--ov-controls-h');
  const columnRight = columnRef.current?.getBoundingClientRect().right ?? 0;
  const onMap = (x: number) => x > columnRight + 8;
  // One thing at a time in the column: a hovered site, band or evidence mark beats the place card under it.
  const otherHover = otherHumans.hover && onMap(otherHumans.hover.x) ? otherHumans.hover : null;
  const shelterInfo = closeUp.flags.shelters && !otherHover && shelterHover && shelters.length && onMap(shelterHover.x) ? shelterHover : null;
  const cardPoint = hoverCard && !otherHover && !shelterInfo && hoverPoint && onMap(hoverPoint.x) ? hoverPoint : null;
  const columnBusy = Boolean(cardPoint || otherHover || shelterInfo);
  // The explainer follows the cursor while it is on the map, and keeps the last spot when the cursor leaves for the panel.
  const lastPointRef = useRef<{ lon: number; lat: number } | null>(null);
  if (cardPoint) lastPointRef.current = { lon: cardPoint.lon, lat: cardPoint.lat };
  const hoverRegion = useRegionalGroup(grid, lookPoint, regionOn);
  const hoverLargest = useLargestSettlement(grid, year, lookPoint, settlements && peopleView);
  const placeCard = (point: HoverPoint) => <HoverCard point={point} time={time} year={year} grid={grid} region={hoverRegion} largest={hoverLargest} />;
  // On touch screens the details panel carries what hovering shows: the dwelling or site tapped, else the place card.
  const mark = selection?.mark?.year === Math.round(time) ? selection.mark : null;
  const pointed =
    mark?.kind === 'other' ? (
      <OtherHumansTooltip hover={mark.hover} />
    ) : mark?.kind === 'shelter' ? (
      <ShelterTooltip hover={mark.hover} table={closeUp.dwellings} />
    ) : tappedPoint ? (
      placeCard(tappedPoint)
    ) : null;

  // Name tags beside the walkers at the closest zoom: imagined, like the people (layers/personTags.ts).
  // On by default; ?tags=0 turns them off (to compare frame rates, or for a plain view of the prints).
  // Their walkers (other kinds of human) get tags too.
  const taggedPeople = useMemo(
    () => (otherHumans.people.length ? [...people, ...otherHumans.people] : people),
    [people, otherHumans.people],
  );
  // At street zoom the left column shows someone in frame without a click (hooks/useFeaturedPerson.ts): whoever is followed, while they are.
  const inFrame = useFeaturedPerson(taggedPeople, ctx, peopleView && blend.people >= 0.5 && !is3DMode && !selectedPlace);
  const featured = selectedPlace ? null : followed ?? inFrame;
  // Tags fade in with the drawn camera's zoom (layers/personTags.ts), village names with the view's (layers/mapLabels.ts).
  const personTagOpacity = page.tags && !is3DMode ? tagVisibility(ctx.camera.zoom) * blend.people : 0;
  const villageNameOpacity = villageVisibility(viewState.zoom) * blend.units;

  const { layers: presenceLayers, waiting: presenceWaiting } = usePresenceLayers({
    enabled: renderMode === 'auto',
    time,
    view: viewState,
    far: blend.glow,
  });

  useEffect(() => {
    const url = new URL(window.location.href);
    if (renderMode !== DEFAULT_RENDER_MODE) url.searchParams.set('mode', renderMode);
    else url.searchParams.delete('mode');
    window.history.replaceState(null, '', url);
  }, [renderMode]);

  const waitingOn = loading ?? presenceWaiting;
  const loadingKey = waitingOn ? waitingOn.join() : '';
  useEffect(() => {
    onLoadingChange?.(loadingKey ? (loadingKey.split(',').map(Number) as [number, number]) : null);
  }, [loadingKey, onLoadingChange]);

  // Reset the count when the year changes
  useEffect(() => {
    setFeatureCount(0);
  }, [year]);

  // The past-water and ice notes name only what shows on screen.
  const scenariosInView = useScenariosInView(year, ctx, page.pastwater, page.ice);
  const showGlowLegend = renderMode === 'auto' && blend.units < 0.5;

  // From 10,000 BCE people are measured (HYDE, later GHS-POP); before that they are the model's (lib/provenance.ts).
  const modelled = tierAt(Math.round(time)) === 'modelled';
  // `?spread=1`: the grid on screen came from the adjusted image (gridData.ts); the labels follow what is drawn, not the flag.
  const counted = provenance(year, { adjusted: grid?.adjusted === true });
  const adjusted = counted.source === 'adjusted';

  // An empty view reads as "still loading": say when no one is on screen (hooks/useEmptyViewNote.ts).
  const emptyNote = useEmptyViewNote(loading ? null : grid, ctx, otherHumans.bands, modelled ? 'model' : counted.source, anyGroupIn);
  const layers: LayersList = [
    ...sceneBackground,
    ...otherHumans.below,
    ...wild.layers,
    ...gridLayers,
    ...smokeLayers,
    ...presenceLayers,
    ...otherHumans.above,
    ...(knewLayer ? [knewLayer] : []),
    ...followLayers,
  ] as LayersList;
  // First-load marks (lib/firstLoadMarks.ts): the frame after the Earth, then the year's people, are handed to deck.gl.
  const firstLoad = useRef({ globe: false, people: false, groups: false });
  firstLoad.current = {
    globe: sceneBackground.length > 0,
    people: presenceLayers.length + gridLayers.length > 0,
    groups: groupsShown,
  };
  const onAfterRender = useCallback(() => {
    if (firstLoad.current.globe) markOnce(FIRST_GLOBE);
    if (firstLoad.current.people) markOnce(FIRST_PEOPLE);
    if (firstLoad.current.groups) markOnce(FIRST_GROUPS);
  }, []);

  return (
    <div className="relative w-full h-full">
      <MapCanvas
        onAfterRender={onAfterRender}
        camera={camera}
        globe={is3DMode}
        light={light}
        layers={layers}
        containerProps={hoverCard ? hoverBind : undefined}
        unprojectRef={hoverCard ? unprojectRef : undefined}
        // Night lights flicker and bands/villages move on the GPU over the terrain; redraw continuously.
        animate
        touch={touch}
        pixelRatio={page.pixelRatio}
        onClick={(info) => {
          if (!peopleView) return;
          const picked = selectionFromClick(info, {
            time,
            other: touch ? otherHumans.pick(info) : null,
            shelter: touch && closeUp.flags.shelters ? shelterHoverOf(info) : null,
          });
          if (picked) setSelection(picked);
        }}
      />

      <MapLabels
        people={taggedPeople}
        villages={villages}
        ctx={ctx}
        year={Math.round(time)}
        book={names}
        personOpacity={personTagOpacity}
        villageOpacity={villageNameOpacity}
        villagesOnGround={close3d && blend.people >= 0.5}
      />

      {wild.labels}
      {followDay && (
        <followDay.default ctx={ctx} camera={camera} turnDial={turnDial} target={selectedPerson ?? featured} names={names} year={Math.round(time)} onLayers={setFollowLayers} onFollow={setFollowed} />
      )}

      {page.fps && <FrameRate />}

      {/* Data info overlay */}
      <SupportingText
        dotCount={featureCount}
        countLabel={renderMode === 'grid' ? 'Cells, whole map' : 'Groups, whole map'}
        totalPopulation={populationAt(time)}
        viewState={viewState}
        closeUp={closeUp.rules}
        pastWater={page.pastwater ? pastWaterNote(year, renderMode === 'grid' ? 'grid' : 'units', unresolved, scenariosInView.water) : null}
        ice={page.ice && scenariosInView.ice ? iceNote(year, renderMode === 'grid' ? 'grid' : 'units', unresolved) : null}
        spread={page.spread ? spreadNote(year, grid ? grid.adjusted === true : undefined) : null}
        year={Math.round(time)}
        names={!!names && ((villageNameOpacity > 0 && villages.length > 0) || (personTagOpacity > 0 && taggedPeople.length > 0))}
        now={now}
      />

      {/* Bottom-left stack: details panel above the legend, both above the timeline. (The variables are for the phone sheet.) */}
      <div
        ref={columnRef}
        className={`${followed ? 'max-md:hidden' : ''} ov-column pointer-events-none absolute z-20 flex flex-col justify-end gap-2 sm:w-[360px]`}
        style={{
          left: 'var(--ov-column-left, var(--ov-left))',
          right: 'var(--ov-right)',
          bottom: 'var(--ov-column-bottom, calc(var(--ov-timeline-h) + 8px))',
        }}
      >
        {/* A new visitor's hints (lib/hints.ts): over the column, or centred above the timeline on a wide screen. */}
        <FirstHints time={time} zoom={viewState.zoom} personOpen={!!selectedPerson} someoneOnScreen={featured !== null} />
        <PhoneSheet on={sheet} card={peopleView && selection ? `${selection.place.join()}${selection.person ? ' person' : ''}` : null}>
          {peopleView && selectedPlace && (
            <GroundingPanel
              facts={grid ? groundingFacts(grid, year, ...selectedPlace) : null}
              place={{ lat: selectedPlace[1], lon: selectedPlace[0], year: Math.round(time) }}
              modelled={modelled}
              group={
                selectedGroup && {
                  label: UNIT_KIND_LABEL[selectedGroup.kind] ?? 'A group',
                  people: selectedGroup.people,
                  placed: selectedGroup.kind !== UnitKind.Glow,
                }
              }
              person={selectedPerson ? personCard(selectedPerson, page.routine ? now.getTime() : undefined, groups, { group: page.theirgroup, lived: page.lived }) : null}
              knew={knew}
              names={names}
              portrait={
                selectedPerson
                  ? { person: selectedPerson, year: Math.round(time), lat: selectedPerson.position[1] }
                  : null
              }
              day={selectedPerson && grid ? dayRequest(selectedPerson, selectedPlace, grid, year, time) : null}
              pointed={pointed}
              onClose={() => setSelection(null)}
            />
          )}

          {emptyNote && peopleView && (
            <div className="ov-panel ov-note shrink-0 px-3.5 py-2.5 text-[var(--ov-text-2)]" data-testid="empty-view-note" role="status">
              {emptyNote}
            </div>
          )}
          {/* The settlement model's one-line note, above the hover card. */}
          {settlements && renderMode !== 'grid' && (
            <SettlementNote shelters={closeUp.flags.shelters} smoke={closeUp.flags.smoke} />
          )}
          {/* Hover card, docked here rather than following the cursor; the details panel takes its place while open. */}
          {otherHover && <OtherHumansTooltip hover={otherHover} />}
          {shelterInfo && <ShelterTooltip hover={shelterInfo} table={closeUp.dwellings} />}
          {featured && (
            <FeaturedPerson
              person={featured}
              year={Math.round(time)}
              routineMs={page.routine ? now.getTime() : undefined}
              names={names}
              onOpen={() => setSelection(personSelection(featured))}
            />
          )}
          {cardPoint && !featured && !(peopleView && selectedPlace) && placeCard(cardPoint)}

          {/* Legend: hidden while the details panel or the hover card is up, which need the height. */}
          {peopleView ? (
            !selectedPlace && !columnBusy && !featured && (
              <DataLegend
                notes={legendNotes}
                modelled={modelled}
                counted={counted}
                glow={showGlowLegend}
                pickable={blend.pickable}
                dwellings={closeUp.flags.shelters && shelters.length > 0}
                otherHumans={otherHumans.shown}
                terrainTiles={page.closeUp.terrain_tiles}
              />
            )
          ) : (
            <TerrainPanel terrainTiles={page.closeUp.terrain_tiles} />
          )}
        </PhoneSheet>
      </div>

      {/* Map controls */}
      <div ref={controlsRef} className="ov-controls absolute z-30" style={{ top: 'var(--ov-top)', right: 'var(--ov-clear-right, var(--ov-right))' }}>
        <VizToggles
          is3DMode={is3DMode}
          onModeChange={setGlobe}
        >
          <ControlRow label="Time of day">
            <TimeOfDayDial hour={shownHour} phase={shownPhase} onChange={turnDial} />
          </ControlRow>
          {sound && <sound.default view={viewState} time={time} inView={inView} world={closeUpGround.world} herds={wild.herds} />}
          {/* Without the sheet an open card starts below these controls (upright), so it gets the height back instead. */}
          {touch && !is3DMode && (sheet || !selectedPlace) && (
            <CameraButtons
              actions={cameraActions(camera.viewState, close3d)}
              // As a right-drag would: the lift stays with the view (views/MapCamera.tsx).
              onCamera={(change) => camera.onViewStateChange({ viewState: { ...camera.viewState, ...change }, interactionState: { isRotating: true } })}
            />
          )}
          <FeaturesMenu
            live={{ humans: { on: page.humans, set: setHumans } }}
            viewParams={() => ({
              lat: viewState.latitude.toFixed(4),
              lon: viewState.longitude.toFixed(4),
              zoom: viewState.zoom.toFixed(2),
              year: String(Math.round(time)),
            })}
          />
          {/* A new tab, so the place and year on the map are not lost. A plain link: nothing of /about loads with the map. */}
          <ControlRow label="About">
            <a
              href="/about"
              target="_blank"
              rel="noopener"
              aria-label="About Footsteps and its sources"
              title="About and sources"
              data-testid="about-link"
              className="ov-icon-btn pointer-events-auto border border-[var(--ov-border)] text-[14px] font-semibold"
            >
              ?
            </a>
          </ControlRow>
          {/* Debug only (?mode=): compare the zoom-chosen view with fixed ones */}
          {page.debugModes && (
            <ControlRow label="Mode (debug)">
              <button
                type="button"
                onClick={() =>
                  setRenderMode((m) => PEOPLE_MODES[(PEOPLE_MODES.indexOf(m) + 1) % PEOPLE_MODES.length])
                }
                className="ov-seg-btn border border-[var(--ov-border)]"
                title="Auto: look chosen by zoom. Units: bands, villages and city glow at every zoom. Grid: one dot per HYDE cell."
              >
                {RENDER_MODE_LABEL[renderMode]}
              </button>
            </ControlRow>
          )}
        </VizToggles>
        {/* `?explain=1`: where the numbers come from. Beside the hover card, not instead of it: that says what is here, this says how we know. */}
        {page.explain && (
          <div className="mt-2 flex flex-col items-end gap-2">
            <button
              type="button"
              onClick={() => setExplainOpen((o) => !o)}
              aria-expanded={explainOpen}
              aria-label="How we estimate this"
              title="How we estimate this"
              data-testid="explain-toggle"
              className={`ov-panel pointer-events-auto flex h-8 w-8 items-center justify-center !rounded-full !p-0 text-[14px] font-semibold ${explainOpen ? 'text-[var(--ov-text)]' : 'text-[var(--ov-text-3)]'} hover:text-[var(--ov-text)]`}
            >
              ?
            </button>
            {explainOpen && estimatePanel && (
              <estimatePanel.default
                time={time}
                adjusted={adjusted}
                place={
                  selectedPlace
                    ? { lon: selectedPlace[0], lat: selectedPlace[1] }
                    : lastPointRef.current ?? { lon: viewState.longitude, lat: viewState.latitude }
                }
                onClose={() => setExplainOpen(false)}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(FootstepsViz);
