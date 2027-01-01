'use client';

// The map page: the canvas with its layers, and what is shown over it. It only puts them together and names none of them, so a new
// feature does not touch this file (lib/guards/mapParts.test.ts). Where things go: docs/guides/map-part.md.
import { memo, useCallback, useEffect, useRef } from 'react';
import { FIRST_GLOBE, FIRST_GROUPS, FIRST_PEOPLE, markOnce } from '@/lib/firstLoadMarks';
import useMapLayers from './mapLayers';
import MapOverlays from './mapOverlays';
import useMapState from './mapState/useMapState';
import { MapCanvas } from './views/MapCamera';

interface FootstepsVizProps {
  /** Continuous year; data years are points along it. */
  time: number;
  /** Reports the data years still loading for the current view (null = ready). */
  onLoadingChange?: (loading: [number, number] | null) => void;
}

function FootstepsViz({ time, onLoadingChange }: FootstepsVizProps) {
  // No function made here may use `map`: the build puts the hooks' code inside this function, so a callback a layer keeps would then keep
  // every layer of its render too (scripts/verify-close-up-visits.mjs counts them).
  const map = useMapState(time);
  const { page: { flags }, view: { ctx, camera, pointer }, people, scene, card } = map;
  const layers = useMapLayers(map);

  const loadingKey = people.loading ? people.loading.join() : '';
  useEffect(() => {
    onLoadingChange?.(loadingKey ? (loadingKey.split(',').map(Number) as [number, number]) : null);
  }, [loadingKey, onLoadingChange]);

  // First-load marks (lib/firstLoadMarks.ts): the frame after the Earth, then the year's people, are handed to deck.gl.
  const firstLoad = useRef({ globe: false, people: false, groups: false });
  firstLoad.current = {
    globe: scene.layers.length > 0,
    people: people.firelight.length + people.layers.length > 0,
    groups: people.groupsShown,
  };
  const onAfterRender = useCallback(() => {
    if (firstLoad.current.globe) markOnce(FIRST_GLOBE);
    if (firstLoad.current.people) markOnce(FIRST_PEOPLE);
    if (firstLoad.current.groups) markOnce(FIRST_GROUPS);
  }, []);

  return (
    // data-marks, data-look: how many groups (or cells) the year has, and whether they or the glow are drawn, for the browser checks to
    // wait on (scripts/visual-lib.mjs DRAWN).
    <div className="relative w-full h-full" data-marks={people.marks} data-look={people.blend.units >= 0.5 ? 'groups' : 'glow'} data-zoom={ctx.view.zoom.toFixed(1)}>
      <MapCanvas
        onAfterRender={onAfterRender}
        camera={camera}
        globe={ctx.globe}
        light={scene.light}
        layers={layers}
        containerProps={flags.hover ? pointer.bind : undefined}
        unprojectRef={flags.hover ? pointer.unprojectRef : undefined}
        // Night lights flicker and bands/villages move on the GPU over the terrain; redraw continuously.
        animate
        touch={pointer.touch}
        pixelRatio={flags.pixelRatio}
        onClick={card.onMapClick}
      />
      <MapOverlays map={map} />
    </div>
  );
}

export default memo(FootstepsViz);
