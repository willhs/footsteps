'use client';

// Everything shown over the map's canvas, back to front, each given what the page knows (mapState/useMapState.ts). A new card is a line in
// cardColumn.ts and a new button a row of mapControls.tsx; a row here is for something that belongs in neither.
import { useEffect } from 'react';
import FrameRate from '@/components/ui/FrameRate';
import MapControls from '@/components/ui/MapControls';
import { prefetchAfterFirstView, useLazy } from '@/lib/lazyModule';
import { MAP_CONTROLS, MAP_PANELS, type MapPart } from './mapControls';
import type { MapState } from './mapState/useMapState';
import { FOLLOW_DAY } from './overlays/aliveLazy';
import CardColumn from './overlays/CardColumn';
import { HOW_WE_KNOW } from './overlays/howWeKnowLazy';
import MapLabels from './overlays/MapLabels';

export const MAP_OVERLAYS: readonly { name: string; Overlay: MapPart }[] = [
  { name: 'names', Overlay: Names },
  { name: 'wild herd labels', Overlay: ({ map }) => map.scene.wild.labels },
  // Here for the Tab key, which follows this list: the controls are at the top of the screen, the cards below them. Their
  // own z-index keeps them in front.
  { name: 'controls', Overlay: Controls },
  { name: 'followed day', Overlay: FollowedDay },
  { name: 'frame rate', Overlay: ({ map }) => (map.page.flags.fps ? <FrameRate /> : null) },
  { name: 'card', Overlay: CardColumn },
];

export default function MapOverlays({ map }: { map: MapState }) {
  return MAP_OVERLAYS.map(({ name, Overlay }) => <Overlay key={name} map={map} />);
}

function Names({ map: { page, view: { ctx }, people } }: { map: MapState }) {
  return (
    <MapLabels
      people={people.walkers}
      villages={people.villages}
      ctx={ctx}
      year={Math.round(page.time)}
      book={people.names}
      personOpacity={people.personTagOpacity}
      villageOpacity={people.villageNameOpacity}
      villagesOnGround={ctx.onGround && people.blend.people >= 0.5}
    />
  );
}

/** A close-up prototype, off until Will picks (docs/ops/close-up-alive.md). */
function FollowedDay({ map: { page, view, opened, people, card } }: { map: MapState }) {
  const code = useLazy(FOLLOW_DAY, page.flags.follow);
  if (!code) return null;
  return (
    <code.default
      ctx={view.ctx}
      camera={view.camera}
      turnDial={view.sun.turnDial}
      target={opened.selection?.person ?? card.column.featured}
      names={people.names}
      year={Math.round(page.time)}
      onLayers={opened.setFollowLayers}
      onFollow={opened.setFollowed}
    />
  );
}

function Controls({ map }: { map: MapState }) {
  const { page } = map;
  useEffect(() => prefetchAfterFirstView(HOW_WE_KNOW), []);
  return (
    <MapControls
      phone={page.phone}
      globe={page.flags.globe}
      onGlobe={page.setGlobe}
      panel={page.panel}
      onPanel={page.setPanel}
      panels={MAP_PANELS.map(({ name, title, width, Icon, Body, phoneMenu, PhoneFace }) => ({
        name, title, width, phoneMenu, icon: <Icon map={map} />, body: <Body map={map} />, phoneFace: PhoneFace && <PhoneFace map={map} />,
      }))}
    >
      {MAP_CONTROLS.map(({ name, Control }) => <Control key={name} map={map} />)}
    </MapControls>
  );
}
