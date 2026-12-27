'use client';

import { useState, useEffect, useRef, useMemo, memo, useCallback } from 'react';
import { FIRST_GLOBE, FIRST_GROUPS, FIRST_PEOPLE, markOnce } from '@/lib/firstLoadMarks';
import { prefetchAfterFirstView, useLazy } from '@/lib/lazyModule';
import useTerrainLayers from '@/components/footsteps/hooks/useTerrainLayers';
import { useCloseUp, useCloseUpScene } from '@/components/footsteps/hooks/useCloseUp';
import type { Layer, LayersList } from '@deck.gl/core';
import { MapCanvas, useMapCamera } from '@/components/footsteps/views/MapCamera';
import FrameRate from '@/components/ui/FrameRate';
import useGlobeViewState from '@/components/footsteps/hooks/useGlobeViewState';
import MapControls, { type ControlPanel } from '@/components/ui/MapControls';
import usePhone from '@/components/ui/usePhone';
import WhatToDraw from '@/components/ui/WhatToDraw';
import CameraButtons from '@/components/ui/CameraButtons';
import { cameraActions } from '@/lib/touchCamera';
import type { Person } from '@/components/footsteps/layers/peopleGen';
import { nearestDataYear } from '@/lib/time';
import { close3dNote } from '@/lib/close3dNote';
import { CLOSE_UP_STEPS } from '@/lib/closeUpSteps';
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
import { cardColumn } from './cardColumn';
import CardColumn from './overlays/CardColumn';
import MapLabels from './overlays/MapLabels';
import { FOLLOW_DAY, SOUND_BUTTON } from './overlays/aliveLazy';
import { HOW_WE_KNOW } from './overlays/howWeKnowLazy';
import { AVATAR_3D } from './overlays/avatarLazy';

import { PEOPLE_MODES, showsGroups, type PeopleMode } from './hooks/peopleView';
import { UnitKind } from './layers/units';
import useOtherHumansLayer from './hooks/useOtherHumansLayer';
import useHoverPoint, { type Unproject } from './hooks/useHoverPoint';
import usePageFlags, { liveFlag } from './hooks/usePageFlags';
import useOtherHumansInView from './hooks/useOtherHumansInView';
import useSunDial from './hooks/useSunDial';
import useZoomMarks from './hooks/useZoomMarks';
import useFeaturedPerson from './hooks/useFeaturedPerson';
import useEmptyViewNote from './hooks/useEmptyViewNote';
import { screenSize, type ViewContext } from './hooks/viewContext';
import { personSelection, selectionFromClick, type Selection } from './selection';
import { epochHour } from '@/lib/routine';
import { DEFAULT_RENDER_MODE } from '@/lib/pageFlags';
import { datedNotes } from '@/lib/datedNotes';
import useScenariosInView from './hooks/useScenariosInView';
import { whoTheyKnew } from '@/lib/whoTheyKnew';
import { knewRingsLayer } from './layers/knewRings';
import { shelterHoverOf } from './layers/shelters';

// The look follows zoom ('auto', lib/pageFlags.ts). ?mode=units|grid is a debug override and also reveals the mode button.
const RENDER_MODE_LABEL: Record<PeopleMode, string> = { auto: 'Auto', grid: 'Grid', units: 'Units' };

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
  const { page, setGlobe, setLive, setRenderMode } = usePageFlags();
  const { renderMode, settlements, globe: is3DMode, hover: hoverCard } = page;
  // The zoom-chosen view (or `?mode=units`) draws groups and people; `?mode=grid` one dot per cell.
  const peopleView = showsGroups(renderMode);

  const { viewState, onViewStateChange, isZooming, isPanning } =
    useGlobeViewState();
  // The sun clock and the time-of-day dial (hooks/useSunDial.ts). The daily routine's plans (lib/routine.ts) are keyed on the hour of
  // the sun clock, so they are rebuilt once an hour, not every tick.
  const { now, lightLon, lightLat, shownHour, shownPhase, turnDial } = useSunDial(viewState);
  const routineEpoch = page.routine ? epochHour(now.getTime()) : null;
  // The open panel of the map controls: the dial, "What to draw" or "How we know this" (components/ui/MapControls.tsx).
  const [panel, setPanel] = useState<ControlPanel | null>(null);
  const phone = usePhone();
  // Sound switched on in the menu starts at once; an address with `?sound=1` waits for its button (overlays/SoundButton.tsx).
  const [soundChosen, setSoundChosen] = useState(false);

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
  const terrain = useTerrainLayers(time, CLOSE_UP_STEPS[closeUp.step].flatMap, viewState.zoom);
  // The close-up's ground for the year, and where it is water or ice (lib/worldAt.ts): what stands there is judged by it.
  const closeUpGround = useCloseUpGround(time, close3d, terrain.era, closeUp.banks);
  const wet = useGroundWet(closeUpGround.world, close3d);
  // What every map hook needs to know about the view, built once (hooks/viewContext.ts).
  const ctx: ViewContext = { view: viewState, camera: camera.viewState, size, globe: is3DMode, routineEpoch, onGround: close3d, wet };
  // The 3D person (`?avatar=0` off): fetch its code once the first view is up, so a click shows the figure without waiting for it.
  useEffect(() => (page.avatar ? prefetchAfterFirstView(AVATAR_3D) : undefined), [page.avatar]);
  useEffect(() => prefetchAfterFirstView(HOW_WE_KNOW), []);
  const howWeKnow = useLazy(HOW_WE_KNOW, panel === 'how');

  const unprojectRef = useRef<Unproject | null>(null);
  const { point: hoverPoint, touch, bind: hoverBind } = useHoverPoint({
    enabled: hoverCard,
    suspended: isZooming || isPanning,
    unprojectRef,
  });

  // Other kinds of human (Neanderthals, Denisovans, ...): ?humans=0 or the Features menu turns it off.
  const otherHumans = useOtherHumansLayer({ enabled: page.humans, time, ctx, banks: closeUp.banks });

  const [selection, setSelection] = useState<Selection | null>(null);
  // Escape puts away the last thing opened: a panel of the controls, else the card.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (panel) setPanel(null);
      else setSelection(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel]);
  const selectedPlace = selection?.place ?? null;
  const selectedGroup = selection?.group ?? null;
  const selectedPerson = selection?.person ?? null;
  // Imagined names (lib/names.ts) on the map and the cards: ?names=0 turns them off. The library and its sound data load once a name
  // is about to show: close enough for village names, or a person opened.
  const names = useNameBook(page.names && (viewState.zoom >= VILLAGE_ZOOM.from || !!selectedPerson));
  const nameVillages = page.names && !is3DMode && viewState.zoom > VILLAGE_ZOOM.from;
  const { layers: gridLayers, grid, unresolved, blend, loading, people, shelters, inView, hearths, villages, groupsShown, anyGroupIn, scene, drawnGroups } = useGridLayer({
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
  const [followLayers, setFollowLayers] = useState<Layer[]>([]);
  const [followed, setFollowed] = useState<Person | null>(null);

  // Name tags beside the walkers at the closest zoom: imagined, like the people (layers/personTags.ts).
  // On by default; ?tags=0 turns them off (to compare frame rates, or for a plain view of the prints).
  // Their walkers (other kinds of human) get tags too.
  const taggedPeople = useMemo(
    () => (otherHumans.people.length ? [...people, ...otherHumans.people] : people),
    [people, otherHumans.people],
  );
  // At street zoom the left column shows someone in frame without a click (hooks/useFeaturedPerson.ts): whoever is followed, while they are.
  const inFrame = useFeaturedPerson(taggedPeople, ctx, peopleView && blend.people >= 0.5 && !is3DMode && !selectedPlace);
  // What the bottom left column shows, and what the rest of the page needs to know of it (cardColumn.ts).
  const column = cardColumn({
    time,
    peopleView,
    size,
    selection,
    pointing: {
      other: otherHumans.hover,
      // The last dwelling pointed at may outlive the dwellings.
      shelter: closeUp.flags.shelters && shelters.length ? shelterHover : null,
      land: hoverPoint,
    },
    followed,
    inFrame,
  });
  // "How we know this" is about the spot under the cursor, and keeps the last one when the cursor leaves for the panel.
  const lastPointRef = useRef<{ lon: number; lat: number } | null>(null);
  if (column.spot) lastPointRef.current = { lon: column.spot.lon, lat: column.spot.lat };
  // Tags fade in with the drawn camera's zoom (layers/personTags.ts), village names with the view's (layers/mapLabels.ts).
  const personTagOpacity = page.tags && !is3DMode ? tagVisibility(ctx.camera.zoom) * blend.people : 0;
  const villageNameOpacity = villageVisibility(viewState.zoom) * blend.units;

  const { layers: presenceLayers, marks: fireMarks, waiting: presenceWaiting } = usePresenceLayers({
    enabled: renderMode === 'auto',
    time,
    view: viewState,
    far: blend.glow,
    scene,
  });
  const zoomMarks = useZoomMarks(viewState.zoom, fireMarks, drawnGroups);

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

  // Ice, past lakes and the adjusted spread are named under "How we know this" only while they show on screen.
  const scenariosInView = useScenariosInView(year, ctx, page.pastwater, page.ice);

  // From 10,000 BCE people are measured (HYDE, later GHS-POP); before that they are the model's (lib/provenance.ts).
  const modelled = tierAt(Math.round(time)) === 'modelled';
  // `?spread=1`: the grid on screen came from the adjusted image (gridData.ts); the labels follow what is drawn, not the flag.
  const counted = provenance(year, { adjusted: grid?.adjusted === true });
  const adjusted = counted.source === 'adjusted';

  // An empty view reads as "still loading": say when no one is on screen (hooks/useEmptyViewNote.ts).
  const emptyNote = useEmptyViewNote(loading ? null : grid, ctx, otherHumans.bands, modelled ? 'model' : counted.source, anyGroupIn);
  const humansInView = useOtherHumansInView(otherHumans.marks, ctx);
  const dated = datedNotes({ year, on: page, mode: renderMode === 'grid' ? 'grid' : 'units', grid, unresolved, inView: scenariosInView });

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
    // data-marks, data-look: how many groups (or cells) the year has, and whether they or the glow are drawn, for the browser checks to
    // wait on (scripts/visual-lib.mjs DRAWN).
    <div className="relative w-full h-full" data-marks={featureCount} data-look={blend.units >= 0.5 ? 'groups' : 'glow'} data-zoom={viewState.zoom.toFixed(1)}>
      <MapCanvas
        onAfterRender={onAfterRender}
        camera={camera}
        globe={is3DMode}
        light={light}
        layers={layers}
        containerProps={hoverCard ? hoverBind : undefined}
        unprojectRef={hoverCard ? unprojectRef : undefined}
        marks={zoomMarks}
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
        <followDay.default ctx={ctx} camera={camera} turnDial={turnDial} target={selectedPerson ?? column.featured} names={names} year={Math.round(time)} onLayers={setFollowLayers} onFollow={setFollowed} />
      )}

      {page.fps && <FrameRate />}

      <CardColumn
        column={column}
        page={page}
        touch={touch}
        time={time}
        year={year}
        grid={grid}
        zoom={viewState.zoom}
        nowMs={now.getTime()}
        modelled={modelled}
        // Close in, where groups can be picked one by one, a place names its regional group.
        model={{ region: settlements && blend.pickable && peopleView, largest: settlements && peopleView }}
        dwellings={closeUp.dwellings}
        names={names}
        knew={knew}
        kindsInView={humansInView}
        emptyNote={peopleView ? emptyNote : null}
        onOpenPerson={(person) => setSelection(personSelection(person))}
        onClose={() => setSelection(null)}
        onHow={() => setPanel('how')}
      />

      <MapControls
        phone={phone}
        globe={is3DMode}
        onGlobe={setGlobe}
        dial={{ hour: shownHour, phase: shownPhase, onChange: turnDial }}
        panel={panel}
        onPanel={setPanel}
        draw={
          <WhatToDraw
            live={{
              isOn: (name) => liveFlag(page, name),
              set: (name, on) => {
                if (name === 'sound') setSoundChosen(on);
                setLive(name, on);
              },
            }}
            viewParams={() => ({
              lat: viewState.latitude.toFixed(4),
              lon: viewState.longitude.toFixed(4),
              zoom: viewState.zoom.toFixed(2),
              year: String(Math.round(time)),
            })}
          />
        }
        how={
          howWeKnow && <howWeKnow.default
            time={time}
            adjusted={adjusted}
            place={
              selectedPlace
                ? { lon: selectedPlace[0], lat: selectedPlace[1] }
                : lastPointRef.current ?? { lon: viewState.longitude, lat: viewState.latitude }
            }
            on={{
              settlements: settlements && renderMode !== 'grid',
              shelters: closeUp.flags.shelters,
              smoke: closeUp.flags.smoke,
              names: !!names && ((villageNameOpacity > 0 && villages.length > 0) || (personTagOpacity > 0 && taggedPeople.length > 0)),
              otherHumans: humansInView.length > 0,
              closeUp: close3d ? close3dNote(closeUp.rules) : null,
              terrainTiles: page.closeUp.terrain_tiles,
              dated,
            }}
            counts={{ zoom: viewState.zoom, marks: featureCount, what: renderMode === 'grid' ? 'cells on the map' : 'groups on the map' }}
          />
        }
      >
        {sound && page.sound && (
          <div className="ov-panel ov-rail">
            <sound.default startNow={soundChosen} view={viewState} time={time} inView={inView} world={closeUpGround.world} herds={wild.herds} />
          </div>
        )}
        {touch && !is3DMode && (
          <CameraButtons
            actions={cameraActions(camera.viewState, close3d)}
            // As a right-drag would: the lift stays with the view (views/MapCamera.tsx).
            onCamera={(change) => camera.onViewStateChange({ viewState: { ...camera.viewState, ...change }, interactionState: { isRotating: true } })}
          />
        )}
        {/* Debug only (?mode=): compare the zoom-chosen view with fixed ones */}
        {page.debugModes && (
          <button
            type="button"
            onClick={() => setRenderMode((m) => PEOPLE_MODES[(PEOPLE_MODES.indexOf(m) + 1) % PEOPLE_MODES.length])}
            className="ov-panel ov-seg-btn !px-2.5 !py-1"
            title="Auto: look chosen by zoom. Units: bands, villages and city glow at every zoom. Grid: one dot per HYDE cell."
          >
            {RENDER_MODE_LABEL[renderMode]}
          </button>
        )}
      </MapControls>
    </div>
  );
}

export default memo(FootstepsViz);
