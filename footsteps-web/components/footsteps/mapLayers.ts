// Everything drawn on the map, bottom to top: the order of this list is the draw order. To add a layer, write its hook or function in
// hooks/ or layers/ and add a row here (docs/guides/map-part.md). A thing that stands on the 3D ground is a tile feature instead
// (layers/close3d/features.ts).
//
// `useLayers` is given what the page knows (mapState/useMapState.ts) and may be a hook: the list never changes, so the hooks run in the
// same order every render. What a layer keeps for itself stays in its hook; it joins MapState only when something else reads it.
import { useMemo } from 'react';
import type { Layer, LayersList } from '@deck.gl/core';
import useSmokeLayer from './hooks/useSmokeLayer';
import { knewRingsLayer } from './layers/knewRings';
import type { MapState } from './mapState/useMapState';

export interface MapLayer {
  name: string;
  useLayers: (map: MapState) => readonly Layer[];
}

export const MAP_LAYERS: readonly MapLayer[] = [
  { name: 'ground', useLayers: ({ scene }) => scene.layers },
  { name: 'other humans, their glow', useLayers: ({ people }) => people.otherHumans.below },
  { name: 'wild herds', useLayers: ({ scene }) => scene.wild.layers },
  { name: 'groups and people', useLayers: ({ people }) => people.layers },
  { name: 'hearth smoke', useLayers: useHearthSmoke },
  { name: 'firelight', useLayers: ({ people }) => people.firelight },
  { name: 'other humans', useLayers: ({ people }) => people.otherHumans.above },
  { name: 'who they knew', useLayers: useKnewRings },
  { name: 'followed day', useLayers: ({ opened }) => opened.followLayers },
];

/** A plain loop, not `flatMap`: a function made here would hold on to `map` (FootstepsViz.tsx says why that matters). */
export default function useMapLayers(map: MapState): LayersList {
  const layers: Layer[] = [];
  for (const layer of MAP_LAYERS) layers.push(...layer.useLayers(map));
  return layers;
}

function useHearthSmoke({ view: { ctx, closeUp, ground }, people }: MapState) {
  return useSmokeLayer({ enabled: closeUp.flags.smoke && !ctx.globe && people.blend.people > 0, hearths: people.hearths, ctx, world: ground.world });
}

function useKnewRings({ card: { knew } }: MapState) {
  return useMemo(() => {
    const rings = knewRingsLayer(knew);
    return rings ? [rings] : [];
  }, [knew]);
}
