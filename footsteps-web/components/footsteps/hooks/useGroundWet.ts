import { useMemo, useSyncExternalStore } from 'react';
import { groundVersion, subscribeGround, wetAt } from '@/lib/demTiles';
import type { WorldAt } from '@/lib/worldAt';
import type { Wet } from '../layers/households';

/** Whether a point of the drawn close-up ground is under water or ice this year (lib/demTiles.ts `wetAt`); null while that ground is not
 * drawn. A new function when the world or the loaded tiles change, so what was judged by it is judged again. */
export default function useGroundWet(world: WorldAt, onGround: boolean): Wet | null {
  const tiles = useSyncExternalStore(subscribeGround, groundVersion, groundVersion);
  return useMemo(
    () => (onGround ? (lon: number, lat: number) => wetAt(lon, lat, world) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the world by its key; `tiles` changes what wetAt answers
    [onGround, world.key, tiles],
  );
}
