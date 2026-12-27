'use client';

// Everything in the map controls, top right (components/ui/MapControls.tsx lays them out; docs/design/hud.md). To add one, write its
// component and add a row here: a panel behind an icon of the strip (MAP_PANELS), or a button of its own under it (MAP_CONTROLS). Each is
// given what the page knows (mapState/useMapState.ts). The order of a list is the order on screen.
import type { ComponentType } from 'react';
import CameraButtons from '@/components/ui/CameraButtons';
import { HelpIcon, LayersIcon, MoonIcon, SunIcon } from '@/components/ui/icons';
import TimeOfDayDial from '@/components/ui/TimeOfDayDial';
import WhatToDraw from '@/components/ui/WhatToDraw';
import { close3dNote } from '@/lib/close3dNote';
import { useLazy } from '@/lib/lazyModule';
import { cameraActions } from '@/lib/touchCamera';
import { PEOPLE_MODES, type PeopleMode } from './hooks/peopleView';
import { liveFlag } from './hooks/usePageFlags';
import type { MapState } from './mapState/useMapState';
import { SOUND_BUTTON } from './overlays/aliveLazy';
import { HOW_WE_KNOW } from './overlays/howWeKnowLazy';

export type MapPart = ComponentType<{ map: MapState }>;

export type PanelName = 'dial' | 'draw' | 'how';

export interface MapPanel {
  name: PanelName;
  title: string;
  /** How wide the panel opens (a Tailwind width class), see components/ui/MapControls.tsx. */
  width: string;
  Icon: MapPart;
  Body: MapPart;
  /** A phone has one button, "Map options", which opens the panel marked `phoneMenu`. The others show there as their `PhoneFace`, or
   * without one as a link. */
  phoneMenu?: boolean;
  PhoneFace?: MapPart;
}

export const MAP_PANELS: readonly MapPanel[] = [
  { name: 'dial', title: 'Time of day', width: 'w-[248px]', Icon: DialIcon, Body: DialPanel, PhoneFace: Dial },
  { name: 'draw', title: 'What to draw', width: 'w-[248px]', Icon: LayersIcon, Body: DrawPanel, phoneMenu: true },
  { name: 'how', title: 'How we know this', width: 'w-[300px]', Icon: HelpIcon, Body: HowPanel },
];

/** Buttons under the strip, each there only when it does something. */
export const MAP_CONTROLS: readonly { name: string; Control: MapPart }[] = [
  { name: 'sound', Control: SoundControl },
  { name: 'camera', Control: CameraControl },
  { name: 'look', Control: LookControl },
];

// --- Panels ---------------------------------------------------------------------------------------------------------------------------
function DialIcon({ map: { view } }: { map: MapState }) {
  return view.sun.shownPhase === 'night' ? <MoonIcon /> : <SunIcon />;
}

function Dial({ map: { view: { sun } } }: { map: MapState }) {
  return <TimeOfDayDial hour={sun.shownHour} phase={sun.shownPhase} onChange={sun.turnDial} />;
}

function DialPanel({ map }: { map: MapState }) {
  return (
    <div className="flex items-center gap-4">
      <Dial map={map} />
      <p className="ov-note">Drag the sun round. People sleep, work and travel by it.</p>
    </div>
  );
}

function DrawPanel({ map: { page, view } }: { map: MapState }) {
  const { latitude, longitude, zoom } = view.ctx.view;
  return (
    <WhatToDraw
      live={{
        isOn: (name) => liveFlag(page.flags, name),
        set: (name, on) => {
          if (name === 'sound') page.setSoundChosen(on);
          page.setLive(name, on);
        },
      }}
      viewParams={() => ({
        lat: latitude.toFixed(4),
        lon: longitude.toFixed(4),
        zoom: zoom.toFixed(2),
        year: String(Math.round(page.time)),
      })}
    />
  );
}

function HowPanel({ map: { page, view: { ctx, closeUp }, people, card, notes } }: { map: MapState }) {
  const code = useLazy(HOW_WE_KNOW, true);
  if (!code) return null;
  const grid = page.flags.renderMode === 'grid';
  const named = (people.villageNameOpacity > 0 && people.villages.length > 0) || (people.personTagOpacity > 0 && people.walkers.length > 0);
  return (
    <code.default
      time={page.time}
      adjusted={notes.adjusted}
      place={card.spot}
      on={{
        settlements: !grid,
        shelters: closeUp.flags.shelters,
        smoke: closeUp.flags.smoke,
        names: !!people.names && named,
        otherHumans: notes.kindsInView.length > 0,
        closeUp: closeUp.rules.on ? close3dNote(closeUp.rules) : null,
        terrainTiles: page.flags.closeUp.terrain_tiles,
        dated: notes.dated,
      }}
      counts={{ zoom: ctx.view.zoom, marks: people.marks, what: grid ? 'cells on the map' : 'groups on the map' }}
    />
  );
}

// --- Buttons --------------------------------------------------------------------------------------------------------------------------
/** A close-up prototype, off until Will picks (docs/ops/close-up-alive.md). */
function SoundControl({ map: { page, view: { ctx, ground }, people, scene } }: { map: MapState }) {
  const code = useLazy(SOUND_BUTTON, page.flags.sound);
  if (!code || !page.flags.sound) return null;
  return (
    <div className="ov-panel ov-rail">
      <code.default startNow={page.soundChosen} view={ctx.view} time={page.time} inView={people.inView} world={ground.world} herds={scene.wild.herds} />
    </div>
  );
}

function CameraControl({ map: { view: { ctx, camera, pointer } } }: { map: MapState }) {
  if (!pointer.touch || ctx.globe) return null;
  return (
    <CameraButtons
      actions={cameraActions(camera.viewState, ctx.onGround)}
      // As a right-drag would: the lift stays with the view (views/MapCamera.tsx).
      onCamera={(change) => camera.onViewStateChange({ viewState: { ...camera.viewState, ...change }, interactionState: { isRotating: true } })}
    />
  );
}

const LOOK_LABEL: Record<PeopleMode, string> = { auto: 'Auto', grid: 'Grid', units: 'Units' };

/** Debug only: `?mode=` compares the zoom-chosen look ('auto') with fixed ones. */
function LookControl({ map: { page } }: { map: MapState }) {
  if (!page.flags.debugModes) return null;
  return (
    <button
      type="button"
      onClick={() => page.setRenderMode((m) => PEOPLE_MODES[(PEOPLE_MODES.indexOf(m) + 1) % PEOPLE_MODES.length])}
      className="ov-panel ov-seg-btn !px-2.5 !py-1"
      title="Auto: look chosen by zoom. Units: bands, villages and city glow at every zoom. Grid: one dot per HYDE cell."
    >
      {LOOK_LABEL[page.flags.renderMode]}
    </button>
  );
}
