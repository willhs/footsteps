// The ground and what lives on it besides people: the flat Earth or the 3D close-up, its light, the dwelling pointed at, the wild herds.
import { useCloseUpScene } from '../hooks/useCloseUp';
import useWildHerds from '../hooks/useWildHerds';
import type { Page } from './usePage';
import type { People } from './usePeople';
import type { View } from './useView';

export default function useScene({ time }: Page, { ctx, sun, closeUp, camera, terrain, ground }: View, { shelters, inView, grid }: People) {
  const { layers, light, shelterHover } = useCloseUpScene({
    closeUp,
    ground,
    backdrop: terrain.layers,
    era: terrain.era,
    now: sun.now,
    longitude: sun.lightLon,
    latitude: sun.lightLat,
    lift: camera.lift,
    shelters,
    inView,
    grid,
  });
  const wild = useWildHerds({ enabled: closeUp.rules.wild, inView, ctx, world: ground.world, time, now: sun.now });
  return { layers, light, shelterHover, wild };
}

export type Scene = ReturnType<typeof useScene>;
